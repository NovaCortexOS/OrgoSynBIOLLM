/**
 * BIOLLM PAP API Routes
 * 
 * THREE ENDPOINTS - The ONLY contract between UI and organism:
 * 
 * GET  /api/pap/percept   → Returns the current PerceptPacket
 * POST /api/pap/command   → Executes a MotorCommand, returns WORM receipt
 * GET  /api/pap/stream    → SSE stream of live Percept updates
 * 
 * These replace all fragmented endpoints. The UI is a thin retina.
 */

import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getPerceptEmitter } from './percept-emitter';
import { getMotorHandler } from './motor-handler';
import type { MotorCommand, MotorCommandPayload, StreamEvent } from './pap-types';

const papRouter = Router();

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

const BabelCoordinateSchema = z.object({
  u: z.number().min(0).max(255),
  v: z.number().min(0).max(255),
  w: z.number().min(0).max(255)
});

const MotorCommandPayloadSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('NAVIGATE'), target: BabelCoordinateSchema, immediate: z.boolean().optional() }),
  z.object({ type: z.literal('ZOOM'), delta: z.number() }),
  z.object({ type: z.literal('ROTATE'), delta: z.number() }),
  z.object({ type: z.literal('SET_PROJECTION'), projection: z.enum(['2D_UV', '2D_UW', '2D_VW', '3D']) }),
  z.object({ type: z.literal('SUBMIT_QUERY'), query: z.string().min(1) }),
  z.object({ type: z.literal('CANCEL_QUERY') }),
  z.object({ type: z.literal('MODULATE_BIAS'), basinId: z.string(), depthDelta: z.number() }),
  z.object({ type: z.literal('CLAMP_BASIN'), basinId: z.string(), clamp: z.boolean() }),
  z.object({ type: z.literal('BALLOON_MEMORY'), serialNumber: z.string() }),
  z.object({ type: z.literal('CONDENSE_MEMORY'), basinId: z.string() }),
  z.object({ type: z.literal('PROBE_RECEIPT'), receiptId: z.string() }),
  z.object({ type: z.literal('PROBE_BASIN'), basinId: z.string() }),
  z.object({ type: z.literal('REINFORCE_BASIN'), basinId: z.string() }),
  z.object({ type: z.literal('TGA1_VETO'), reason: z.string() }),
  z.object({ type: z.literal('TGA1_ATTEST'), targetHash: z.string() })
]);

const MotorCommandSchema = z.object({
  id: z.string().optional(),
  type: z.string(),
  payload: MotorCommandPayloadSchema,
  authorityContext: z.enum(['TGA1', 'AUXILIARY']).default('AUXILIARY'),
  timestamp: z.number().optional()
});

// ============================================================================
// GET /api/pap/percept - Get current organism state
// ============================================================================

papRouter.get('/percept', (req: Request, res: Response) => {
  try {
    const emitter = getPerceptEmitter();
    emitter.tick();
    const percept = emitter.emitPercept();
    res.json(percept);
  } catch (error) {
    console.error('[PAP] Error emitting percept:', error);
    res.status(500).json({
      error: 'PERCEPT_EMISSION_FAILED',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// ============================================================================
// POST /api/pap/command - Execute a motor command
// ============================================================================

papRouter.post('/command', async (req: Request, res: Response) => {
  try {
    const parsed = MotorCommandSchema.parse(req.body);
    
    const command: MotorCommand = {
      id: parsed.id || `cmd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: parsed.payload.type as MotorCommand['type'],
      payload: parsed.payload as MotorCommandPayload,
      authorityContext: parsed.authorityContext,
      timestamp: parsed.timestamp || Date.now()
    };

    const handler = getMotorHandler();
    const response = await handler.handleCommand(command);

    if (response.success) {
      res.json(response);
    } else {
      res.status(400).json(response);
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: 'INVALID_COMMAND',
        message: 'Command validation failed',
        details: error.errors
      });
    } else {
      console.error('[PAP] Error handling command:', error);
      res.status(500).json({
        error: 'COMMAND_EXECUTION_FAILED',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
});

// ============================================================================
// GET /api/pap/stream - SSE stream of live updates
// ============================================================================

const clients = new Set<Response>();

papRouter.get('/stream', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  const sendEvent = (event: StreamEvent) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  const emitter = getPerceptEmitter();
  sendEvent({ type: 'PERCEPT_FULL', percept: emitter.emitPercept() });

  clients.add(res);

  const tickInterval = setInterval(() => {
    try {
      emitter.tick();
      const percept = emitter.emitPercept();
      
      sendEvent({
        type: 'TICK',
        tick: percept.tick,
        timestamp: percept.timestamp
      });

      if (percept.tick % 10 === 0) {
        sendEvent({ type: 'PERCEPT_FULL', percept });
      }
    } catch (error) {
      console.error('[PAP] Stream tick error:', error);
    }
  }, 1000);

  req.on('close', () => {
    clearInterval(tickInterval);
    clients.delete(res);
  });
});

export function broadcastToClients(event: StreamEvent) {
  const message = `data: ${JSON.stringify(event)}\n\n`;
  clients.forEach(client => {
    try {
      client.write(message);
    } catch (error) {
      clients.delete(client);
    }
  });
}

// ============================================================================
// INNER MONOLOGUE SSE STREAM - The "reasoning out loud" you see from Claude
// ============================================================================

const monologueClients = new Set<Response>();

/**
 * GET /api/pap/monologue - SSE stream of inner monologue from Reflective Loop
 * 
 * This is what the user sees when Claude "reasons out loud":
 *   [REASONER] Routed to "PHILOSOPHY" with confidence 0.82
 *   [REFLECTOR] Coherence: 0.75 — Moderate agreement
 *   [REFLECTOR] Blind spot: EPISTEMOLOGY was not activated
 *   [SYNTHESIS] Response MODIFIED: Adding caveat
 */
papRouter.get('/monologue', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  // Send initial connection event
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', timestamp: Date.now() })}\n\n`);

  monologueClients.add(res);

  req.on('close', () => {
    monologueClients.delete(res);
  });
});

/**
 * Broadcast an inner monologue event to all connected clients.
 * Call this from the Reflective Processing Loop.
 */
export function broadcastMonologue(queryId: string, lines: string[]) {
  const event = {
    type: 'INNER_MONOLOGUE',
    queryId,
    lines,
    timestamp: Date.now(),
  };
  const message = `data: ${JSON.stringify(event)}\n\n`;
  
  monologueClients.forEach(client => {
    try {
      client.write(message);
    } catch (error) {
      monologueClients.delete(client);
    }
  });
}

// Wire up the Reflective Loop to broadcast monologue
import { getReflectiveLoop } from '../processing';

// Initialize the callback when this module loads
const loop = getReflectiveLoop();
loop.onInnerMonologue = broadcastMonologue;

export { papRouter };
