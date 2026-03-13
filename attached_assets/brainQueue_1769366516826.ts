/**
 * Brain Queue - Concurrency Protection
 * =====================================
 * 
 * Prevents overload when multiple users hit local models.
 * - Per-brain concurrency limits
 * - Request queuing with timeout
 * - Back-pressure signaling
 * 
 * @module server/oracle/brainQueue
 */

import { BRAIN_REGISTRY } from './brainTypes';

interface QueuedRequest {
  id: string;
  brainId: string;
  resolve: () => void;
  reject: (error: Error) => void;
  enqueuedAt: number;
  timeoutMs: number;
  timeoutId?: ReturnType<typeof setTimeout>;
}

interface BrainQueueConfig {
  maxConcurrentPerBrain: Record<string, number>;
  defaultMaxConcurrent: number;
  maxQueueDepth: number;
  defaultTimeoutMs: number;
}

const DEFAULT_QUEUE_CONFIG: BrainQueueConfig = {
  maxConcurrentPerBrain: {
    'qwen-32b': 2,
    'llama-70b': 1,
    'llama-8b': 4,
    'mixtral-8x7b': 3,
    'deepseek-coder': 2,
    'claude-sonnet': 10,
    'claude-3.5-sonnet': 10,
    'gpt-4o': 10,
    'gemini-pro': 10,
  },
  defaultMaxConcurrent: 2,
  maxQueueDepth: 20,
  defaultTimeoutMs: 60000,
};

export class BrainQueue {
  private config: BrainQueueConfig;
  private activeRequests: Map<string, number> = new Map();
  private queues: Map<string, QueuedRequest[]> = new Map();
  private requestIdCounter = 0;
  
  constructor(config?: Partial<BrainQueueConfig>) {
    this.config = { ...DEFAULT_QUEUE_CONFIG, ...config };
  }
  
  private getMaxConcurrent(brainId: string): number {
    return this.config.maxConcurrentPerBrain[brainId] ?? this.config.defaultMaxConcurrent;
  }
  
  private getActiveCount(brainId: string): number {
    return this.activeRequests.get(brainId) ?? 0;
  }
  
  private getQueue(brainId: string): QueuedRequest[] {
    if (!this.queues.has(brainId)) {
      this.queues.set(brainId, []);
    }
    return this.queues.get(brainId)!;
  }
  
  async waitForSlot(brainId: string, timeoutMs?: number): Promise<void> {
    const maxConcurrent = this.getMaxConcurrent(brainId);
    const activeCount = this.getActiveCount(brainId);
    
    if (activeCount < maxConcurrent) {
      this.activeRequests.set(brainId, activeCount + 1);
      return;
    }
    
    const queue = this.getQueue(brainId);
    if (queue.length >= this.config.maxQueueDepth) {
      throw new Error(`Brain queue full for ${brainId}. Try again later.`);
    }
    
    const timeout = timeoutMs ?? this.config.defaultTimeoutMs;
    
    return new Promise((resolve, reject) => {
      const requestId = `req_${++this.requestIdCounter}`;
      
      const request: QueuedRequest = {
        id: requestId,
        brainId,
        resolve: () => {
          this.activeRequests.set(brainId, this.getActiveCount(brainId) + 1);
          resolve();
        },
        reject,
        enqueuedAt: Date.now(),
        timeoutMs: timeout,
      };
      
      queue.push(request);
      
      request.timeoutId = setTimeout(() => {
        const idx = queue.findIndex(r => r.id === requestId);
        if (idx !== -1) {
          queue.splice(idx, 1);
          reject(new Error(`Queue timeout for ${brainId} after ${timeout}ms`));
        }
      }, timeout);
    });
  }
  
  release(brainId: string): void {
    const activeCount = this.getActiveCount(brainId);
    if (activeCount > 0) {
      this.activeRequests.set(brainId, activeCount - 1);
    }
    
    const queue = this.getQueue(brainId);
    if (queue.length > 0 && this.getActiveCount(brainId) < this.getMaxConcurrent(brainId)) {
      const next = queue.shift()!;
      if (next.timeoutId) {
        clearTimeout(next.timeoutId);
      }
      next.resolve();
    }
  }
  
  getStatus(): Record<string, { active: number; queued: number; maxConcurrent: number }> {
    const status: Record<string, { active: number; queued: number; maxConcurrent: number }> = {};
    
    for (const brainId of Object.keys(BRAIN_REGISTRY)) {
      status[brainId] = {
        active: this.getActiveCount(brainId),
        queued: this.getQueue(brainId).length,
        maxConcurrent: this.getMaxConcurrent(brainId),
      };
    }
    
    return status;
  }
  
  getQueuePosition(brainId: string): number {
    return this.getQueue(brainId).length;
  }
}

let queueInstance: BrainQueue | null = null;

export function getBrainQueue(): BrainQueue {
  if (!queueInstance) {
    queueInstance = new BrainQueue();
  }
  return queueInstance;
}
