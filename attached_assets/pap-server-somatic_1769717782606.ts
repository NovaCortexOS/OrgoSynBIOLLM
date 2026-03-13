/**
 * PAP Server - Somatic API Handler
 * 
 * Provides HTTP endpoints for SX1 somatic state access.
 * This allows any app that mounts PAP to expose winner, coherence,
 * entropy, orbit, stress, etc., without parsing console logs.
 */

import { getLastSomaticState, SomaticState } from '../sx1';

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

export interface SomaticResponse {
  success: boolean;
  timestamp: number;
  data: SomaticState | null;
  message?: string;
}

export interface SomaticSummary {
  hasState: boolean;
  winner: string | null;
  routingStatus: string;
  stressLevel: string;
  cognitiveLoad: string;
  coherence: number;
  entropy: number;
  candidateCount: number;
  recommendations: {
    needsClarification: boolean;
    shouldDampen: boolean;
    shouldAllowMore: boolean;
  };
}

// ============================================================================
// HANDLERS
// ============================================================================

/**
 * handleGetSomatic - Handler for GET /api/somatic
 * 
 * Returns the current somatic state. Used by UI to display
 * body awareness metrics without parsing console output.
 */
export function handleGetSomatic(): SomaticResponse {
  const state = getLastSomaticState();
  
  if (!state) {
    return {
      success: false,
      timestamp: Date.now(),
      data: null,
      message: 'No somatic state available yet. Process a telemetry snapshot first.',
    };
  }
  
  return {
    success: true,
    timestamp: Date.now(),
    data: state,
  };
}

/**
 * handleGetSomaticSummary - Handler for GET /api/somatic/summary
 * 
 * Returns a condensed summary of somatic state, optimized for
 * dashboard display and quick status checks.
 */
export function handleGetSomaticSummary(): SomaticSummary {
  const state = getLastSomaticState();
  
  if (!state) {
    return {
      hasState: false,
      winner: null,
      routingStatus: 'UNKNOWN',
      stressLevel: 'unknown',
      cognitiveLoad: 'unknown',
      coherence: 0,
      entropy: 0,
      candidateCount: 0,
      recommendations: {
        needsClarification: false,
        shouldDampen: false,
        shouldAllowMore: false,
      },
    };
  }
  
  return {
    hasState: true,
    winner: state.winner,
    routingStatus: state.routingStatus,
    stressLevel: state.stressLevel,
    cognitiveLoad: state.cognitiveLoad,
    coherence: state.coherence,
    entropy: state.entropy,
    candidateCount: state.candidateCount,
    recommendations: {
      needsClarification: state.needsClarification,
      shouldDampen: state.shouldDampen,
      shouldAllowMore: state.shouldAllowMore,
    },
  };
}

// ============================================================================
// EXPRESS ROUTER FACTORY
// ============================================================================

/**
 * Creates an Express router for somatic endpoints.
 * 
 * Usage:
 * ```typescript
 * import express from 'express';
 * import { createSomaticRouter } from './pap-server-somatic';
 * 
 * const app = express();
 * app.use('/api', createSomaticRouter());
 * ```
 */
export function createSomaticRouter() {
  // Note: This assumes Express-like router interface
  // Actual implementation depends on your server framework
  
  return {
    routes: [
      {
        method: 'GET',
        path: '/somatic',
        handler: (_req: unknown, res: { json: (data: unknown) => void }) => {
          res.json(handleGetSomatic());
        },
      },
      {
        method: 'GET',
        path: '/somatic/summary',
        handler: (_req: unknown, res: { json: (data: unknown) => void }) => {
          res.json(handleGetSomaticSummary());
        },
      },
    ],
    
    // Express-style route registration helper
    register(app: { get: (path: string, handler: (req: unknown, res: unknown) => void) => void }) {
      app.get('/somatic', (req, res) => {
        (res as { json: (data: unknown) => void }).json(handleGetSomatic());
      });
      app.get('/somatic/summary', (req, res) => {
        (res as { json: (data: unknown) => void }).json(handleGetSomaticSummary());
      });
    },
  };
}

// ============================================================================
// STANDALONE SERVER EXAMPLE
// ============================================================================

/**
 * Example of how to mount somatic endpoints in an Express app:
 * 
 * ```typescript
 * import express from 'express';
 * import { handleGetSomatic, handleGetSomaticSummary } from './pap-server-somatic';
 * 
 * const app = express();
 * 
 * app.get('/api/somatic', (req, res) => {
 *   res.json(handleGetSomatic());
 * });
 * 
 * app.get('/api/somatic/summary', (req, res) => {
 *   res.json(handleGetSomaticSummary());
 * });
 * 
 * app.listen(3000);
 * ```
 */
