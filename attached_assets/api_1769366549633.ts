/**
 * NOVA ORACLE TRUTH API
 * 
 * Express handlers for oracle state endpoints.
 * 
 * Endpoints:
 *   GET /api/oracle/state    — Complete oracle state
 *   GET /api/oracle/health   — Health summary only
 *   GET /api/oracle/reasoning — Reasoning state only
 */

import { Router, Request, Response } from 'express';
import { OracleStateAggregator, getGlobalOracleAggregator } from './aggregator.js';

export function createOracleTruthRouter(aggregator?: OracleStateAggregator): Router {
  const router = Router();
  const agg = aggregator ?? getGlobalOracleAggregator();
  
  router.get('/state', (_req: Request, res: Response) => {
    try {
      const state = agg.getState();
      res.json(state);
    } catch (error) {
      console.error('[ORACLE-TRUTH] Error getting state:', error);
      res.status(500).json({ 
        error: 'Failed to get oracle state',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
  
  router.get('/health', (_req: Request, res: Response) => {
    try {
      const health = agg.getHealth();
      res.json(health);
    } catch (error) {
      console.error('[ORACLE-TRUTH] Error getting health:', error);
      res.status(500).json({ 
        error: 'Failed to get oracle health',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
  
  router.get('/reasoning', (_req: Request, res: Response) => {
    try {
      const reasoning = agg.getReasoningState();
      res.json(reasoning);
    } catch (error) {
      console.error('[ORACLE-TRUTH] Error getting reasoning:', error);
      res.status(500).json({ 
        error: 'Failed to get reasoning state',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
  
  return router;
}
