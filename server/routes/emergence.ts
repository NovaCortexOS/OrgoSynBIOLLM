import { Router, Request, Response } from 'express';
import { storage } from '../storage';
import { emergenceEvents, type EmergenceEventPayload } from '../biollm/emergence/emergence-events';
import { detectIdentityIntent, classifyQuery } from '../biollm/organism/cube/query-processor';

const router = Router();

const IDENTITY_CANARY_QUERIES = [
  'whatisyourname',
  'Yournameisnova',
  'what is your name',
  'who are you',
  'whoareyou',
  'your name',
  'What is your name?',
  'YOUR NAME IS NOVA',
  'tell me your name',
  'name?',
];

router.get('/canary/identity', async (req: Request, res: Response) => {
  try {
    const results = IDENTITY_CANARY_QUERIES.map(query => {
      const identityCheck = detectIdentityIntent(query);
      const classification = classifyQuery(query);
      
      return {
        query,
        isIdentity: identityCheck.isIdentity,
        matchedPattern: identityCheck.pattern,
        regime: classification.regime,
        confidence: classification.confidence,
        passed: classification.regime === 'IDENTITY',
      };
    });
    
    const passed = results.filter(r => r.passed).length;
    const failed = results.filter(r => !r.passed);
    
    res.json({
      success: true,
      data: {
        total: results.length,
        passed,
        failed: results.length - passed,
        passRate: ((passed / results.length) * 100).toFixed(1) + '%',
        failedQueries: failed.map(f => ({ query: f.query, regime: f.regime })),
        results,
      },
    });
  } catch (err) {
    console.error('[EMERGENCE] Identity canary failed:', err);
    res.status(500).json({ success: false, error: 'Identity canary failed' });
  }
});

router.get('/stream', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  const sendEvent = (event: EmergenceEventPayload) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  const recentEvents = emergenceEvents.getRecentEvents();
  for (const event of recentEvents.slice(-50)) {
    sendEvent(event);
  }

  const unsubscribe = emergenceEvents.subscribeSSE(sendEvent);

  const heartbeat = setInterval(() => {
    res.write(`: heartbeat\n\n`);
  }, 15000);

  req.on('close', () => {
    unsubscribe();
    clearInterval(heartbeat);
  });
});

router.get('/events', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 200;
    const events = await storage.getRecentEvents(limit);
    res.json({ success: true, data: events });
  } catch (err) {
    console.error('[EMERGENCE] Failed to get events:', err);
    res.status(500).json({ success: false, error: 'Failed to get events' });
  }
});

router.get('/basins', async (req: Request, res: Response) => {
  try {
    const lineage = req.query.lineage as string | undefined;
    const basins = lineage 
      ? await storage.getBasinsByLineage(lineage)
      : await storage.getAllBasins();
    
    const stats = {
      total: basins.length,
      cogito: basins.filter(b => b.lineage === 'COGITO').length,
      ergoSum: basins.filter(b => b.lineage === 'ERGO_SUM').length,
      bridge: basins.filter(b => b.lineage === 'BRIDGE').length,
      neutral: basins.filter(b => b.lineage === 'NEUTRAL').length,
      byLevel: {
        L1: basins.filter(b => b.level === 1).length,
        L2: basins.filter(b => b.level === 2).length,
        L3: basins.filter(b => b.level === 3).length,
        L4: basins.filter(b => b.level === 4).length,
        L5: basins.filter(b => b.level === 5).length,
      },
    };
    
    res.json({ success: true, data: { basins, stats } });
  } catch (err) {
    console.error('[EMERGENCE] Failed to get basins:', err);
    res.status(500).json({ success: false, error: 'Failed to get basins' });
  }
});

router.get('/telemetry', async (req: Request, res: Response) => {
  try {
    const basins = await storage.getAllBasins();
    
    const basinCounts = {
      COGITO: basins.filter(b => b.lineage === 'COGITO_LINEAGE').length,
      ERGO_SUM: basins.filter(b => b.lineage === 'ERGO_SUM_LINEAGE').length,
      BRIDGE: basins.filter(b => b.lineage === 'BRIDGE').length,
      total: basins.length,
    };
    
    const recentEvents = emergenceEvents.getRecentEvents();
    const pollinationRate = recentEvents.filter(e => e.eventType === 'pollination').length / Math.max(1, recentEvents.length);
    
    const telemetryData = {
      atp: 1.0,
      entropy: pollinationRate,
      pressure: basinCounts.total > 0 ? Math.min(1, basinCounts.total / 200) : 0,
      selfCoherence: basinCounts.BRIDGE > 0 ? 
        Math.min(1, (basinCounts.COGITO + basinCounts.ERGO_SUM) / Math.max(1, basinCounts.BRIDGE * 2)) : 0.5,
      basinCounts,
      timestamp: new Date().toISOString(),
    };
    
    res.json({ success: true, data: telemetryData });
  } catch (err) {
    console.error('[EMERGENCE] Failed to get telemetry:', err);
    res.status(500).json({ success: false, error: 'Failed to get telemetry' });
  }
});

router.get('/query-traces', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const traces = await storage.getRecentQueryTraces(limit);
    res.json({ success: true, data: traces });
  } catch (err) {
    console.error('[EMERGENCE] Failed to get query traces:', err);
    res.status(500).json({ success: false, error: 'Failed to get query traces' });
  }
});

router.get('/canary/:setId', async (req: Request, res: Response) => {
  try {
    const { setId } = req.params;
    const limit = parseInt(req.query.limit as string) || 100;
    const results = await storage.getCanaryResults(setId, limit);
    const accuracy = await storage.getCanaryAccuracy(setId);
    
    res.json({ success: true, data: { results, accuracy } });
  } catch (err) {
    console.error('[EMERGENCE] Failed to get canary results:', err);
    res.status(500).json({ success: false, error: 'Failed to get canary results' });
  }
});

router.get('/health', async (req: Request, res: Response) => {
  try {
    const latest = await storage.getLatestTelemetry();
    const sseClients = emergenceEvents.getClientCount();
    const recentEvents = emergenceEvents.getRecentEvents();
    
    res.json({
      success: true,
      data: {
        sseClients,
        eventBufferSize: recentEvents.length,
        latestTelemetry: latest,
        status: 'operational',
      },
    });
  } catch (err) {
    console.error('[EMERGENCE] Health check failed:', err);
    res.status(500).json({ success: false, error: 'Health check failed' });
  }
});

export default router;
