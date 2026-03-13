/**
 * BioLLM Unified Geometry — SSE Streaming Adapter
 * 
 * Bridges the Training Controller to your Replit routes.ts.
 * Emits Server-Sent Events for real-time UI updates.
 * 
 * Usage in routes.ts:
 * 
 *   import { createTrainingStream } from './sse-adapter';
 *   
 *   app.get('/api/training/stream', async (req, res) => {
 *     res.setHeader('Content-Type', 'text/event-stream');
 *     res.setHeader('Cache-Control', 'no-cache');
 *     res.setHeader('Connection', 'keep-alive');
 *     
 *     const stream = createTrainingStream();
 *     for await (const event of stream) {
 *       res.write(`data: ${JSON.stringify(event)}\n\n`);
 *     }
 *   });
 */

import {
  createTrainingController,
  TrainingController,
  TrainingEvent,
  TrainingConfig,
  TrainingState,
} from './training-controller';

import {
  HomeostasisPacket,
  SemanticFailure,
  FlowState,
} from '../telemetry/telemetry-spine';

import { CSN1Decision } from '../sentinel/csn-1';

// ═══════════════════════════════════════════════════════════════════════════
// SSE EVENT TYPES (for UI consumption)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * SSE event structure for the UI.
 */
export interface SSEEvent {
  type: string;
  data: any;
  timestamp: number;
}

/**
 * Homeostasis update event.
 */
export interface HomeostasisEvent extends SSEEvent {
  type: 'homeostasis';
  data: {
    alpha: number;
    delta: number;
    tau: number;
    atp: number;
    atpPercent: number;
    potential: number;
    flowState: FlowState;
    alignmentScore: number;
    speed: number;
    position: { u: number; v: number; w: number };
  };
}

/**
 * Critic update event.
 */
export interface CriticEvent extends SSEEvent {
  type: 'critic_update';
  data: {
    tau: number;
    reason: string;
    recommendation: 'PROCEED' | 'THROTTLE' | 'VETO';
    matchingFailures: number;
  };
}

/**
 * Thought event (Claude-style narration).
 */
export interface ThoughtEvent extends SSEEvent {
  type: 'thought';
  data: {
    thought: string;
    archetype: string;
  };
}

/**
 * CSN-1 decision event.
 */
export interface DecisionEvent extends SSEEvent {
  type: 'csn1_decision';
  data: {
    action: string;
    reason: string;
    articleInvoked: string | null;
    authorized: boolean;
  };
}

/**
 * Training progress event.
 */
export interface ProgressEvent extends SSEEvent {
  type: 'progress';
  data: {
    currentLesson: number;
    totalLessons: number;
    currentStep: number;
    completedLessons: string[];
    failedLessons: string[];
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SSE STREAM FACTORY
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create an SSE-compatible training stream.
 * 
 * @param config Optional training configuration
 * @returns AsyncGenerator yielding SSE events
 */
export async function* createTrainingStream(
  config?: Partial<TrainingConfig>
): AsyncGenerator<SSEEvent> {
  const controller = createTrainingController(config as TrainingConfig);
  const telemetry = controller.getTelemetry();
  const sentinel = controller.getSentinel();
  
  // Subscribe to telemetry updates
  let lastHomeostasis: HomeostasisPacket | null = null;
  const unsubTelemetry = telemetry.subscribe((packet) => {
    lastHomeostasis = packet;
  });
  
  // Subscribe to CSN-1 decisions
  let lastDecision: CSN1Decision | null = null;
  const unsubSentinel = sentinel.subscribe((decision) => {
    lastDecision = decision;
  });
  
  try {
    // Emit initial state
    yield {
      type: 'init',
      data: {
        message: 'BioLLM Autonomous Training Stream initialized',
        version: '1.1',
        features: ['critic_persistence', 'csn1_authority', 'semantic_memory'],
      },
      timestamp: Date.now(),
    };
    
    // Start training and yield events
    for await (const event of controller.start()) {
      // Yield the training event
      yield event;
      
      // Also emit homeostasis if available
      if (lastHomeostasis) {
        yield {
          type: 'homeostasis',
          data: {
            alpha: lastHomeostasis.alpha,
            delta: lastHomeostasis.delta,
            tau: lastHomeostasis.tau,
            atp: lastHomeostasis.atp,
            atpPercent: lastHomeostasis.atpPercent,
            potential: lastHomeostasis.potential,
            flowState: lastHomeostasis.flowState,
            alignmentScore: lastHomeostasis.alignmentScore,
            speed: lastHomeostasis.speed,
            position: lastHomeostasis.position,
          },
          timestamp: Date.now(),
        };
      }
      
      // Emit CSN-1 decision if new
      if (lastDecision) {
        yield {
          type: 'csn1_decision',
          data: {
            action: lastDecision.action,
            reason: lastDecision.reason,
            articleInvoked: lastDecision.articleInvoked,
            authorized: lastDecision.action === 'ALLOW' || lastDecision.action === 'ALLOW_THROTTLED',
          },
          timestamp: Date.now(),
        };
        lastDecision = null;
      }
      
      // Emit progress
      const state = controller.getState();
      yield {
        type: 'progress',
        data: {
          currentLesson: state.currentLesson + 1,
          totalLessons: 5, // Default lesson count
          currentStep: state.currentStep,
          completedLessons: state.completedLessons,
          failedLessons: state.failedLessons,
        },
        timestamp: Date.now(),
      };
    }
    
    // Emit failure memory summary
    const failures = controller.getFailures();
    if (failures.length > 0) {
      yield {
        type: 'failure_summary',
        data: {
          totalFailures: failures.length,
          failureTypes: failures.reduce((acc, f) => {
            acc[f.failureType] = (acc[f.failureType] || 0) + 1;
            return acc;
          }, {} as Record<string, number>),
          affectedAnchors: [...new Set(failures.map(f => f.anchorId))],
        },
        timestamp: Date.now(),
      };
    }
    
  } finally {
    // Cleanup subscriptions
    unsubTelemetry();
    unsubSentinel();
    
    yield {
      type: 'stream_end',
      data: { message: 'Training stream complete' },
      timestamp: Date.now(),
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPRESS ROUTE HELPER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Express route handler for SSE streaming.
 * 
 * Usage:
 *   app.get('/api/training/stream', handleTrainingStream);
 */
export async function handleTrainingStream(req: any, res: any): Promise<void> {
  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
  
  // Handle client disconnect
  let isConnected = true;
  req.on('close', () => {
    isConnected = false;
  });
  
  try {
    const stream = createTrainingStream();
    
    for await (const event of stream) {
      if (!isConnected) break;
      
      // Format as SSE
      res.write(`event: ${event.type}\n`);
      res.write(`data: ${JSON.stringify(event.data)}\n\n`);
      
      // Flush to ensure immediate delivery
      if (res.flush) res.flush();
    }
  } catch (error) {
    console.error('Training stream error:', error);
    res.write(`event: error\n`);
    res.write(`data: ${JSON.stringify({ error: String(error) })}\n\n`);
  } finally {
    res.end();
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PERSISTENCE HELPERS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Export failure memory to JSON (for critic persistence).
 */
export function exportCriticMemory(controller: TrainingController): string {
  const failures = controller.getFailures();
  const telemetry = controller.getTelemetry();
  
  const memory = {
    critic_persistence_v1: {
      system_id: 'BIOLLM_6_ADAM',
      last_updated: new Date().toISOString(),
      memory_nodes: failures.map(f => ({
        anchor_id: f.anchorId,
        logic_proteins: f.logicProteins,
        physiology: f.physiologySnapshot,
        failure_type: f.failureType,
        cost_incurred: f.costIncurred,
        coordinates: f.coordinates,
        timestamp: f.timestamp,
      })),
      global_heuristics: {
        atp_reserve_threshold: 20.0,
        tension_sensitivity: 0.85,
        auto_rest_enabled: true,
      },
    },
  };
  
  return JSON.stringify(memory, null, 2);
}

/**
 * Import failure memory from JSON.
 */
export function importCriticMemory(controller: TrainingController, json: string): void {
  const memory = JSON.parse(json);
  const telemetry = controller.getTelemetry();
  
  if (memory.critic_persistence_v1?.memory_nodes) {
    const state = {
      failures: memory.critic_persistence_v1.memory_nodes.map((node: any) => ({
        id: `imported_${node.timestamp}`,
        anchorId: node.anchor_id,
        logicProteins: node.logic_proteins,
        physiologySnapshot: node.physiology,
        failureType: node.failure_type,
        costIncurred: node.cost_incurred,
        coordinates: node.coordinates,
        timestamp: node.timestamp,
      })),
    };
    
    telemetry.importState(state);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export type {
  SSEEvent,
  HomeostasisEvent,
  CriticEvent,
  ThoughtEvent,
  DecisionEvent,
  ProgressEvent,
};
