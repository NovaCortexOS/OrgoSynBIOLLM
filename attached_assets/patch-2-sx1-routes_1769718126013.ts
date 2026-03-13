/**
 * PATCH 2: SX1 Route Mounting
 * 
 * PURPOSE: Mount the SX1 HTTP endpoints so the UI can access somatic state.
 * This gives external visibility into the organism's proprioceptive awareness.
 * 
 * LOCATION: Add these routes to your main routes.ts or app.ts
 * 
 * ENDPOINTS:
 *   GET /api/somatic         - Full somatic state
 *   GET /api/somatic/summary - Condensed dashboard view
 *   GET /api/somatic/ledger  - Witness receipt chain (audit)
 *   GET /api/somatic/stats   - Chain statistics
 */

import type { Request, Response, Router } from 'express';
import {
  // Feedback system
  getLastSomaticState,
  
  // Witness ledger
  getRecentReceipts,
  getChainStats,
  verifyChain,
  exportLedger,
  
  // Types
  type SomaticState,
  type ChainStats,
} from './sx1'; // Adjust path to your SX1 module location

// ============================================================================
// RESPONSE TYPES
// ============================================================================

interface SomaticResponse {
  success: boolean;
  timestamp: number;
  data: SomaticState | null;
  message?: string;
}

interface SomaticSummary {
  hasState: boolean;
  tick: number | null;
  age: number | null; // ms since last update
  
  // Routing
  winner: string | null;
  routingStatus: string;
  candidateCount: number;
  
  // Health
  stressLevel: string;
  stress: number;
  cognitiveLoad: string;
  coherence: number;
  entropy: number;
  
  // Recommendations
  recommendations: {
    needsClarification: boolean;
    shouldDampen: boolean;
    shouldAllowMore: boolean;
  };
  
  // Witness chain
  witnessChainLength: number;
  chainValid: boolean;
}

interface LedgerResponse {
  success: boolean;
  chainLength: number;
  chainValid: boolean;
  recentReceipts: unknown[];
  stats: ChainStats;
}

// ============================================================================
// HANDLERS
// ============================================================================

/**
 * GET /api/somatic - Full somatic state
 */
export function handleGetSomatic(_req: Request, res: Response): void {
  const state = getLastSomaticState();
  
  const response: SomaticResponse = state
    ? {
        success: true,
        timestamp: Date.now(),
        data: state,
      }
    : {
        success: false,
        timestamp: Date.now(),
        data: null,
        message: 'No somatic state available. Process a telemetry snapshot first.',
      };
  
  res.json(response);
}

/**
 * GET /api/somatic/summary - Condensed dashboard view
 */
export function handleGetSomaticSummary(_req: Request, res: Response): void {
  const state = getLastSomaticState();
  const chainStats = getChainStats();
  const chainIntegrity = verifyChain();
  
  if (!state) {
    res.json({
      hasState: false,
      tick: null,
      age: null,
      winner: null,
      routingStatus: 'UNKNOWN',
      candidateCount: 0,
      stressLevel: 'unknown',
      stress: 0,
      cognitiveLoad: 'unknown',
      coherence: 0,
      entropy: 0,
      recommendations: {
        needsClarification: false,
        shouldDampen: false,
        shouldAllowMore: false,
      },
      witnessChainLength: chainStats.totalReceipts,
      chainValid: chainIntegrity.valid,
    } satisfies SomaticSummary);
    return;
  }
  
  const summary: SomaticSummary = {
    hasState: true,
    tick: state.tick,
    age: Date.now() - state.timestamp,
    
    winner: state.winner,
    routingStatus: state.routingStatus,
    candidateCount: state.candidateCount,
    
    stressLevel: state.stressLevel,
    stress: state.stress,
    cognitiveLoad: state.cognitiveLoad,
    coherence: state.coherence,
    entropy: state.entropy,
    
    recommendations: {
      needsClarification: state.needsClarification,
      shouldDampen: state.shouldDampen,
      shouldAllowMore: state.shouldAllowMore,
    },
    
    witnessChainLength: chainStats.totalReceipts,
    chainValid: chainIntegrity.valid,
  };
  
  res.json(summary);
}

/**
 * GET /api/somatic/ledger - Witness receipt chain
 */
export function handleGetSomaticLedger(req: Request, res: Response): void {
  const count = parseInt(req.query.count as string) || 20;
  const recentReceipts = getRecentReceipts(Math.min(count, 100));
  const stats = getChainStats();
  const integrity = verifyChain();
  
  const response: LedgerResponse = {
    success: true,
    chainLength: stats.totalReceipts,
    chainValid: integrity.valid,
    recentReceipts: [...recentReceipts],
    stats,
  };
  
  res.json(response);
}

/**
 * GET /api/somatic/ledger/export - Full ledger export (audit)
 */
export function handleExportLedger(_req: Request, res: Response): void {
  const ledger = exportLedger();
  res.json(ledger);
}

/**
 * GET /api/somatic/stats - Chain statistics
 */
export function handleGetSomaticStats(_req: Request, res: Response): void {
  const stats = getChainStats();
  const integrity = verifyChain();
  
  res.json({
    ...stats,
    chainIntegrity: integrity,
  });
}

// ============================================================================
// ROUTE REGISTRATION
// ============================================================================

/**
 * registerSX1Routes - Register all SX1 endpoints on an Express app/router
 * 
 * @example
 * ```typescript
 * import express from 'express';
 * import { registerSX1Routes } from './sx1-routes';
 * 
 * const app = express();
 * registerSX1Routes(app);
 * // or
 * const router = express.Router();
 * registerSX1Routes(router);
 * app.use('/api', router);
 * ```
 */
export function registerSX1Routes(app: Router | { get: (path: string, handler: (req: Request, res: Response) => void) => void }): void {
  app.get('/somatic', handleGetSomatic);
  app.get('/somatic/summary', handleGetSomaticSummary);
  app.get('/somatic/ledger', handleGetSomaticLedger);
  app.get('/somatic/ledger/export', handleExportLedger);
  app.get('/somatic/stats', handleGetSomaticStats);
  
  console.log('[SX1] Routes mounted:');
  console.log('[SX1]   GET /somatic');
  console.log('[SX1]   GET /somatic/summary');
  console.log('[SX1]   GET /somatic/ledger');
  console.log('[SX1]   GET /somatic/ledger/export');
  console.log('[SX1]   GET /somatic/stats');
}

// ============================================================================
// INLINE REGISTRATION (Alternative)
// ============================================================================

/**
 * If you prefer to add routes inline in your existing routes file,
 * copy this block:
 * 
 * ```typescript
 * // In routes.ts or app.ts:
 * import { 
 *   handleGetSomatic, 
 *   handleGetSomaticSummary, 
 *   handleGetSomaticLedger,
 *   handleExportLedger,
 *   handleGetSomaticStats 
 * } from './sx1-routes';
 * 
 * app.get('/api/somatic', handleGetSomatic);
 * app.get('/api/somatic/summary', handleGetSomaticSummary);
 * app.get('/api/somatic/ledger', handleGetSomaticLedger);
 * app.get('/api/somatic/ledger/export', handleExportLedger);
 * app.get('/api/somatic/stats', handleGetSomaticStats);
 * ```
 */
