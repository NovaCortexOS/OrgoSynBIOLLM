/**
 * BioLLM Telemetry API Routes
 * 
 * This file provides the backend wiring between the Telemetry Spine
 * and the frontend dashboard via REST endpoints and SSE streaming.
 * 
 * Endpoints:
 * - GET  /api/biollm/telemetry/status          - Overall telemetry status
 * - GET  /api/biollm/telemetry/events          - Query event store
 * - GET  /api/biollm/telemetry/homeostasis     - Current HomeostasisPacket
 * - GET  /api/biollm/telemetry/lorenz          - Lorenz attractor state
 * - GET  /api/biollm/telemetry/probes          - All fluorescent probes
 * - GET  /api/biollm/telemetry/chromosome/:id  - Chromosome visualization
 * - GET  /api/biollm/telemetry/mesh-metrics    - Mesh metrics snapshot
 * - GET  /api/biollm/telemetry/node-health     - Node health data
 * - GET  /api/biollm/telemetry/worm-receipts   - Recent WORM receipts
 * - GET  /api/biollm/telemetry/anomalies       - Detected anomalies
 * - GET  /api/biollm/telemetry/stream          - SSE event stream
 * 
 * Integration:
 * Import this file in your Express app and register the router:
 * 
 *   import telemetryRoutes from './routes/telemetry-routes';
 *   app.use('/api/biollm/telemetry', telemetryRoutes);
 */

import { Router, Request, Response } from 'express';

// Import from the Telemetry Spine
import {
  // Core spine access
  getStatus,
  getEvents,
  getCurrentHomeostasis,
  getLorenzTelemetry,
  getNavigationLog,
  getWORMReceipts,
  
  // Fluorescent tracker
  getAllProbes,
  getProbeHistory,
  getChromosomeVisualization,
  getExpressionTrends,
  
  // Telemetry adapter
  getMeshMetrics,
  getNodeHealth,
  getDetectedAnomalies,
  getModulatedLorenzParams,
  getModulatedResistance,
  getModulatedCurvatureThreshold,
  getModulatedE2Strictness,
  
  // Subscription for SSE
  subscribe,
  unsubscribe,
  
  // Types
  type TelemetrySSEEvent,
  type EventQueryParams,
} from '../telemetry';

const router = Router();

// =============================================================================
// REST ENDPOINTS
// =============================================================================

/**
 * GET /status
 * Returns overall telemetry spine status
 */
router.get('/status', (_req: Request, res: Response) => {
  try {
    const status = getStatus();
    res.json(status);
  } catch (error) {
    console.error('[Telemetry API] Status error:', error);
    res.status(500).json({ error: 'Failed to retrieve telemetry status' });
  }
});

/**
 * GET /events
 * Query event store with optional filters
 * 
 * Query params:
 * - nodeId: string - Filter by node ID
 * - eventType: string - Filter by event type
 * - category: string - Filter by category (lifecycle, governance, cognition, security, performance)
 * - severity: string - Filter by severity (info, warning, critical, fatal)
 * - startTime: number - Filter events after this timestamp
 * - endTime: number - Filter events before this timestamp
 * - traceId: string - Filter by trace ID
 * - limit: number - Max events to return (default 100)
 */
router.get('/events', (req: Request, res: Response) => {
  try {
    const params: EventQueryParams = {};
    
    if (req.query.nodeId) params.nodeId = String(req.query.nodeId);
    if (req.query.eventType) params.eventType = String(req.query.eventType);
    if (req.query.category) params.category = String(req.query.category) as any;
    if (req.query.severity) params.severity = String(req.query.severity) as any;
    if (req.query.traceId) params.traceId = String(req.query.traceId);
    if (req.query.startTime) params.timeRange = { 
      start: Number(req.query.startTime), 
      end: req.query.endTime ? Number(req.query.endTime) : Date.now() 
    };
    
    const limit = req.query.limit ? Math.min(Number(req.query.limit), 1000) : 100;
    const events = getEvents(params).slice(0, limit);
    
    res.json(events);
  } catch (error) {
    console.error('[Telemetry API] Events error:', error);
    res.status(500).json({ error: 'Failed to retrieve events' });
  }
});

/**
 * GET /homeostasis
 * Returns current HomeostasisPacket
 */
router.get('/homeostasis', (_req: Request, res: Response) => {
  try {
    const packet = getCurrentHomeostasis();
    
    if (!packet) {
      res.json({
        metabolicPressure: 0,
        stressIndex: 0,
        coherenceIndex: 1,
        temporalDilation: 1,
        inhibitionSignal: 0,
        timestamp: Date.now(),
        sourceMetrics: null,
      });
      return;
    }
    
    res.json(packet);
  } catch (error) {
    console.error('[Telemetry API] Homeostasis error:', error);
    res.status(500).json({ error: 'Failed to retrieve homeostasis' });
  }
});

/**
 * GET /lorenz
 * Returns Lorenz attractor state and telemetry
 */
router.get('/lorenz', (_req: Request, res: Response) => {
  try {
    const telemetry = getLorenzTelemetry();
    const modulatedParams = getModulatedLorenzParams();
    
    res.json({
      currentState: telemetry.currentState,
      params: modulatedParams || {
        sigma: 10,
        rho: 28,
        beta: 8/3,
        dt: 0.01,
      },
      stats: {
        minX: telemetry.minX,
        maxX: telemetry.maxX,
        minY: telemetry.minY,
        maxY: telemetry.maxY,
        minZ: telemetry.minZ,
        maxZ: telemetry.maxZ,
        stepCount: telemetry.stepCount,
        leftWingTime: telemetry.leftWingTime,
        rightWingTime: telemetry.rightWingTime,
      },
      trajectory: telemetry.trajectory?.slice(-100) || [],
    });
  } catch (error) {
    console.error('[Telemetry API] Lorenz error:', error);
    res.status(500).json({ error: 'Failed to retrieve Lorenz state' });
  }
});

/**
 * GET /probes
 * Returns all fluorescent probe data
 */
router.get('/probes', (_req: Request, res: Response) => {
  try {
    const probes = getAllProbes();
    res.json(probes);
  } catch (error) {
    console.error('[Telemetry API] Probes error:', error);
    res.status(500).json({ error: 'Failed to retrieve probes' });
  }
});

/**
 * GET /probes/:geneId
 * Returns probe data and history for a specific gene
 */
router.get('/probes/:geneId', (req: Request, res: Response) => {
  try {
    const { geneId } = req.params;
    const probes = getAllProbes();
    const probe = probes.find(p => p.geneId === geneId);
    
    if (!probe) {
      res.status(404).json({ error: `Probe not found for gene: ${geneId}` });
      return;
    }
    
    const history = getProbeHistory(geneId);
    const trends = getExpressionTrends();
    const trend = trends.find(t => t.geneId === geneId);
    
    res.json({
      probe,
      history,
      trend,
    });
  } catch (error) {
    console.error('[Telemetry API] Probe detail error:', error);
    res.status(500).json({ error: 'Failed to retrieve probe details' });
  }
});

/**
 * GET /chromosome/:id
 * Returns chromosome visualization data
 */
router.get('/chromosome/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const visualization = getChromosomeVisualization(id as any);
    
    if (!visualization) {
      res.status(404).json({ error: `Chromosome not found: ${id}` });
      return;
    }
    
    res.json(visualization);
  } catch (error) {
    console.error('[Telemetry API] Chromosome error:', error);
    res.status(500).json({ error: 'Failed to retrieve chromosome data' });
  }
});

/**
 * GET /mesh-metrics
 * Returns current mesh metrics snapshot
 */
router.get('/mesh-metrics', (_req: Request, res: Response) => {
  try {
    const metrics = getMeshMetrics();
    res.json(metrics);
  } catch (error) {
    console.error('[Telemetry API] Mesh metrics error:', error);
    res.status(500).json({ error: 'Failed to retrieve mesh metrics' });
  }
});

/**
 * GET /node-health
 * Returns all node health data
 */
router.get('/node-health', (_req: Request, res: Response) => {
  try {
    const health = getNodeHealth();
    res.json(health);
  } catch (error) {
    console.error('[Telemetry API] Node health error:', error);
    res.status(500).json({ error: 'Failed to retrieve node health' });
  }
});

/**
 * GET /worm-receipts
 * Returns recent WORM receipts
 */
router.get('/worm-receipts', (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? Math.min(Number(req.query.limit), 100) : 50;
    const receipts = getWORMReceipts().slice(0, limit);
    res.json(receipts);
  } catch (error) {
    console.error('[Telemetry API] WORM receipts error:', error);
    res.status(500).json({ error: 'Failed to retrieve WORM receipts' });
  }
});

/**
 * GET /anomalies
 * Returns detected anomalies
 */
router.get('/anomalies', (_req: Request, res: Response) => {
  try {
    const anomalies = getDetectedAnomalies();
    res.json(anomalies);
  } catch (error) {
    console.error('[Telemetry API] Anomalies error:', error);
    res.status(500).json({ error: 'Failed to retrieve anomalies' });
  }
});

/**
 * GET /navigation-log
 * Returns recent navigation queries
 */
router.get('/navigation-log', (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? Math.min(Number(req.query.limit), 500) : 100;
    const log = getNavigationLog().slice(0, limit);
    res.json(log);
  } catch (error) {
    console.error('[Telemetry API] Navigation log error:', error);
    res.status(500).json({ error: 'Failed to retrieve navigation log' });
  }
});

/**
 * GET /modulation
 * Returns all physics modulation parameters
 */
router.get('/modulation', (_req: Request, res: Response) => {
  try {
    res.json({
      lorenzParams: getModulatedLorenzParams(),
      resistance: getModulatedResistance(),
      curvatureThreshold: getModulatedCurvatureThreshold(),
      e2Strictness: getModulatedE2Strictness(),
    });
  } catch (error) {
    console.error('[Telemetry API] Modulation error:', error);
    res.status(500).json({ error: 'Failed to retrieve modulation parameters' });
  }
});

// =============================================================================
// SERVER-SENT EVENTS (SSE) STREAMING
// =============================================================================

/**
 * GET /stream
 * SSE endpoint for real-time telemetry updates
 * 
 * Event types:
 * - organism_state: Organism state changes
 * - lorenz_step: Lorenz attractor updates
 * - probe_update: Fluorescent probe intensity changes
 * - worm_receipt: New WORM receipt emitted
 * - protein_crystallized: Protein crystallization events
 * - navigation_query: Navigation queries
 * - homeostasis: HomeostasisPacket updates
 * - anomaly_detected: Anomaly detection events
 */
router.get('/stream', (req: Request, res: Response) => {
  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
  
  // Send initial connection message
  res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: Date.now() })}\n\n`);
  
  // Create subscriber callback
  const subscriberId = `sse-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  
  const handleEvent = (event: TelemetrySSEEvent) => {
    try {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    } catch (error) {
      console.error(`[Telemetry SSE] Write error for ${subscriberId}:`, error);
    }
  };
  
  // Subscribe to telemetry events
  subscribe(subscriberId, handleEvent);
  console.log(`[Telemetry SSE] Client connected: ${subscriberId}`);
  
  // Heartbeat to keep connection alive (every 30s)
  const heartbeatInterval = setInterval(() => {
    try {
      res.write(`data: ${JSON.stringify({ type: 'heartbeat', timestamp: Date.now() })}\n\n`);
    } catch (error) {
      clearInterval(heartbeatInterval);
    }
  }, 30000);
  
  // Handle client disconnect
  req.on('close', () => {
    clearInterval(heartbeatInterval);
    unsubscribe(subscriberId);
    console.log(`[Telemetry SSE] Client disconnected: ${subscriberId}`);
  });
});

// =============================================================================
// EXPORT
// =============================================================================

export default router;

// =============================================================================
// INTEGRATION EXAMPLE
// =============================================================================

/**
 * To integrate this router into your Express app:
 * 
 * ```typescript
 * // In server/index.ts or server/app.ts
 * 
 * import express from 'express';
 * import telemetryRoutes from './routes/telemetry-routes';
 * 
 * const app = express();
 * 
 * // Parse JSON bodies
 * app.use(express.json());
 * 
 * // Register telemetry routes
 * app.use('/api/biollm/telemetry', telemetryRoutes);
 * 
 * // Start server
 * app.listen(3000, () => {
 *   console.log('Server running on port 3000');
 *   console.log('Telemetry dashboard: /api/biollm/telemetry/stream');
 * });
 * ```
 * 
 * For the frontend, ensure you serve the TelemetryDashboard component
 * at a route like /telemetry:
 * 
 * ```typescript
 * // In your React router
 * import TelemetryDashboard from './components/TelemetryDashboard';
 * 
 * <Route path="/telemetry" element={<TelemetryDashboard />} />
 * ```
 */
