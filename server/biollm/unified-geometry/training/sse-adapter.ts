/**
 * BioLLM Unified Geometry — SSE Streaming Adapter
 * 
 * Bridges the Training Controller to Express routes.
 * Emits Server-Sent Events for real-time UI updates.
 */

import {
  createTrainingController,
  TrainingController,
  TrainingEvent,
  TrainingConfig,
} from './training-controller';

import {
  SemanticFailure,
} from '../telemetry/telemetry-spine';

import { CSN1Decision, HomeostasisPacket, FlowState } from '../sentinel/csn-1';

// ═══════════════════════════════════════════════════════════════════════════
// SSE EVENT TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface SSEEvent {
  type: string;
  data: any;
  timestamp: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// SSE STREAM FACTORY
// ═══════════════════════════════════════════════════════════════════════════

export async function* createTrainingStream(
  config?: Partial<TrainingConfig>
): AsyncGenerator<SSEEvent> {
  const controller = createTrainingController(config as TrainingConfig);
  const telemetry = controller.getTelemetry();
  const sentinel = controller.getSentinel();
  
  let lastHomeostasis: HomeostasisPacket | null = null;
  const unsubTelemetry = telemetry.subscribe((packet: any) => {
    lastHomeostasis = packet as HomeostasisPacket;
  });
  
  let lastDecision: CSN1Decision | null = null;
  const unsubSentinel = sentinel.subscribe((decision: CSN1Decision) => {
    lastDecision = decision;
  });
  
  try {
    yield {
      type: 'init',
      data: {
        message: 'BioLLM Autonomous Training Stream initialized',
        version: '1.2',
        features: ['critic_persistence', 'csn1_authority', 'semantic_memory'],
      },
      timestamp: Date.now(),
    };
    
    for await (const event of controller.start()) {
      yield event;
      
      if (lastHomeostasis !== null) {
        const h: any = lastHomeostasis;
        yield {
          type: 'homeostasis',
          data: {
            alpha: h.alpha,
            delta: h.delta,
            tau: h.tau,
            atp: h.atp,
            atpPercent: h.atpPercent,
            potential: h.potential,
            flowState: h.flowState,
            alignmentScore: h.alignmentScore,
            speed: h.speed,
            position: h.position,
          },
          timestamp: Date.now(),
        };
      }
      
      if (lastDecision !== null) {
        const d: any = lastDecision;
        yield {
          type: 'csn1_decision',
          data: {
            action: d.action,
            reason: d.reason,
            articleInvoked: d.articleInvoked,
            authorized: d.action === 'ALLOW' || d.action === 'ALLOW_THROTTLED',
          },
          timestamp: Date.now(),
        };
        lastDecision = null;
      }
      
      const state = controller.getState();
      yield {
        type: 'progress',
        data: {
          currentLesson: state.currentLesson + 1,
          totalLessons: 5,
          currentStep: state.currentStep,
          completedLessons: state.completedLessons,
          failedLessons: state.failedLessons,
        },
        timestamp: Date.now(),
      };
    }
    
    const failures = controller.getFailures();
    if (failures.length > 0) {
      yield {
        type: 'failure_summary',
        data: {
          totalFailures: failures.length,
          failureTypes: failures.reduce((acc: Record<string, number>, f: SemanticFailure) => {
            acc[f.failureType] = (acc[f.failureType] || 0) + 1;
            return acc;
          }, {} as Record<string, number>),
          affectedAnchors: [...new Set(failures.map((f: SemanticFailure) => f.anchorId))],
        },
        timestamp: Date.now(),
      };
    }
    
  } finally {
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
// EXPRESS ROUTE HANDLER
// ═══════════════════════════════════════════════════════════════════════════

export async function handleAutonomousTrainingStream(req: any, res: any): Promise<void> {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.setHeader('Access-Control-Allow-Origin', '*');
  
  let isConnected = true;
  req.on('close', () => {
    isConnected = false;
  });
  
  try {
    const stream = createTrainingStream();
    
    for await (const event of stream) {
      if (!isConnected) break;
      
      res.write(`event: ${event.type}\n`);
      res.write(`data: ${JSON.stringify(event.data)}\n\n`);
      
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

export function exportCriticMemory(controller: TrainingController): string {
  const failures = controller.getFailures();
  
  const memory = {
    critic_persistence_v1: {
      system_id: 'BIOLLM_6_ADAM',
      last_updated: new Date().toISOString(),
      memory_nodes: failures.map((f: SemanticFailure) => ({
        anchor_id: f.anchorId,
        logic_proteins: f.logicProteins,
        physiology: f.physiologySnapshot,
        failure_type: f.failureType,
        cost_incurred: f.costIncurred,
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
        timestamp: node.timestamp,
      })),
    };
    
    telemetry.importState(state);
  }
}
