/* ============================================================
   SENTINEL-X: API ROUTES
   GET-only API - zero authority enforcement
   ============================================================ */

import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { GENESIS_MANIFEST, validateManifest, verifyManifestOrThrow, enforceZeroAuthorityDeps } from "./core/genesis-manifest";
import { startPolling, getMeshStatus, getMeshHistorySnapshots, getRegistryInfo, getConstitutionalAnchors, invalidateRegistryCache, getRegistryCacheStatus } from "./observers/mesh-observer";
import { 
  NODE_REGISTRY, 
  getRegistryMetadata, 
  getEnhancedRegistryMetadata,
  getDeployedNodes,
  getMonitoringTargets,
  getGNodes,
  getConstitutionalNodes,
  getCognitiveNodes,
  generateFullEvidencePacket,
} from "./governance/node-registry";
import { startWORMPolling, getWORMStatus, getWORMHistory } from "./observers/worm-observer";
import { configureLLM, isLLMEnabled } from "./analyzers/llm-analyzer";
import { configureTGA1Reporter, testTGA1Connection, getReportStats } from "./reporters/tga1-reporter";
import { getStoreStats, getAnomalies, getUnacknowledgedAnomalies } from "./core/ephemeral-store";
import { NodeClass, SENTINEL_X_NODE_ID, SENTINEL_X_VERSION, AlertCategory } from "@shared/schema";
import whisperRoutes, { initializeWhisperStream } from "./routes/whisper-routes";

function mapAnomalyTypeToCategory(anomalyType: string): typeof AlertCategory[keyof typeof AlertCategory] {
  const typeMap: Record<string, typeof AlertCategory[keyof typeof AlertCategory]> = {
    'NODE_DOWN': AlertCategory.NODE_UNREACHABLE,
    'NODE_DEGRADED': AlertCategory.NODE_DEGRADED,
    'CONSTITUTIONAL_DRIFT': AlertCategory.CONSTITUTIONAL_DRIFT,
    'INTEGRITY_FAILURE': AlertCategory.WORM_CHAIN_BROKEN,
    'WORM_UNREACHABLE': AlertCategory.NODE_UNREACHABLE,
    'CHAIN_GAP': AlertCategory.WORM_CHAIN_BROKEN,
  };
  return typeMap[anomalyType] || AlertCategory.BEHAVIORAL_ANOMALY;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  SENTINEL-X: AI Surveillance Node');
  console.log('  NovaCortexOS Observability & Intelligence Layer');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`  Version: ${SENTINEL_X_VERSION}`);
  console.log('  Protocol: SENTINEL_v2');
  console.log(`  Ring Level: 0 (OBSERVER)`);
  console.log('  Authority: ZERO');
  console.log('  Lineage: POST_CONSTITUTIONAL_SCRATCH_BUILD');
  console.log('  Mathematical Role: REMAINDER_TERM_EPSILON');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('');
  console.log('  "The watcher that cannot act.');
  console.log('   The eye that cannot command.');
  console.log('   The witness that cannot lie.');
  console.log('   The remainder that completes."');
  console.log('');
  console.log('═══════════════════════════════════════════════════════════════');
  
  try {
    verifyManifestOrThrow();
  } catch (error) {
    console.error("FATAL: Genesis manifest validation failed", error);
  }
  
  enforceZeroAuthorityDeps();

  configureLLM({ apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY });
  configureTGA1Reporter({ endpoint: process.env.TGA1_ENDPOINT || process.env.TGA1_URL });
  
  console.log('[SENTINEL-X] Testing TGA1 connectivity...');
  const tga1Test = await testTGA1Connection();
  if (tga1Test.reachable) {
    console.log(`[SENTINEL-X] TGA1 reachable (${tga1Test.responseTimeMs}ms)`);
  } else {
    console.warn(`[SENTINEL-X] TGA1 unreachable: ${tga1Test.error}`);
    console.warn('[SENTINEL-X] Will retry on first report');
  }
  
  startPolling(30000);
  startWORMPolling(60000);
  
  app.use('/api/whisper', whisperRoutes);
  initializeWhisperStream();
  console.log('[WHISPER] Sovereign Whisper routes mounted at /api/whisper');

  app.get(api.health.get.path, async (req, res) => {
    const stats = getStoreStats();
    const manifestValidation = validateManifest();
    
    res.json({
      ok: manifestValidation.valid,
      nodeId: SENTINEL_X_NODE_ID,
      version: SENTINEL_X_VERSION,
      ringLevel: 0,
      authority: "ZERO",
      lineage: "POST_CONSTITUTIONAL_SCRATCH_BUILD",
      uptimeMs: stats.uptimeMs,
      nodesObserved: stats.nodesObserved,
      totalObservations: stats.totalObservations,
      unacknowledgedAlerts: stats.unacknowledgedAlerts,
      llmEnabled: isLLMEnabled(),
      manifestValid: manifestValidation.valid,
      manifestViolations: manifestValidation.failures,
      ts: Date.now(),
    });
  });

  app.get(api.manifest.get.path, async (req, res) => {
    const validation = validateManifest();
    
    res.json({
      ok: validation.valid,
      manifest: GENESIS_MANIFEST,
      validation: {
        valid: validation.valid,
        failures: validation.failures,
        authorityFlags: validation.authorityFlags,
        constitutionalBinding: validation.constitutionalBinding,
        ringLevel: validation.ringLevel,
        reportingPath: validation.reportingPath,
        checkedAt: validation.checkedAt,
      },
      ts: Date.now(),
    });
  });

  app.get('/api/status', async (req, res) => {
    const stats = getStoreStats();
    const manifestValidation = validateManifest();
    const reportStats = getReportStats();
    const tga1Connection = await testTGA1Connection();
    
    res.json({
      ok: manifestValidation.valid,
      node: {
        nodeId: SENTINEL_X_NODE_ID,
        nodeClass: 'OBSERVER',
        nodeType: 'SURVEILLANCE',
        version: SENTINEL_X_VERSION,
        ringLevel: 0,
        mathematicalRole: 'REMAINDER_TERM_EPSILON',
      },
      manifest: {
        valid: manifestValidation.valid,
        failures: manifestValidation.failures,
        authorityFlagsChecked: manifestValidation.authorityFlags.flagsChecked,
        allAuthorityZero: manifestValidation.authorityFlags.allZero,
      },
      observations: {
        total: stats.totalObservations,
        meshSnapshots: stats.meshSnapshots || 0,
        wormSnapshots: stats.wormSnapshots || 0,
        anomaliesDetected: stats.anomaliesDetected || 0,
        lastObservationAt: stats.lastObservationAt || null,
      },
      reporting: {
        tga1Reachable: tga1Connection.reachable,
        totalReports: reportStats.totalReports,
        successfulReports: reportStats.successfulReports,
        failedReports: reportStats.failedReports,
        lastReportAt: reportStats.lastReportAt,
      },
      uptime: stats.uptimeMs,
      ts: Date.now(),
    });
  });

  app.get(api.nodes.list.path, async (req, res) => {
    const nodes = await storage.getLatestObservations();
    res.json({
      ok: true,
      count: nodes.length,
      nodes,
      ts: Date.now()
    });
  });

  app.get('/api/mesh', async (req, res) => {
    const snapshot = getMeshStatus();
    
    if (!snapshot) {
      res.json({
        ok: false,
        message: 'No mesh observations yet',
        ts: Date.now(),
      });
      return;
    }
    
    res.json({
      ok: true,
      snapshot,
      ts: Date.now(),
    });
  });

  app.get('/api/mesh/history', (req, res) => {
    const limit = parseInt(req.query.limit as string || '10', 10);
    const history = getMeshHistorySnapshots(Math.min(limit, 100));
    
    res.json({
      ok: true,
      count: history.length,
      history,
      ts: Date.now(),
    });
  });

  app.get('/api/nodes/config', (req, res) => {
    const nodes = getDeployedNodes();
    res.json({
      ok: true,
      count: nodes.length,
      nodes: nodes.map((n: any) => ({
        nodeId: n.nodeId,
        url: n.baseUrl,
        nodeClass: n.class,
      })),
      ts: Date.now(),
    });
  });

  app.get('/api/nodes/registry', (req, res) => {
    const metadata = getEnhancedRegistryMetadata();
    res.json({
      ok: true,
      metadata,
      nodes: NODE_REGISTRY,
      ts: Date.now(),
    });
  });

  app.get('/api/nodes/registry/metadata', (req, res) => {
    const metadata = getEnhancedRegistryMetadata();
    res.json({
      ok: true,
      ...metadata,
      ts: Date.now(),
    });
  });

  app.get('/api/nodes/monitoring-targets', (req, res) => {
    const registryInfo = getRegistryInfo();
    const targets = getMonitoringTargets();
    
    res.json({
      ok: true,
      registryVersion: registryInfo.version,
      count: targets.length,
      nodes: targets.map(n => ({
        nodeId: n.nodeId,
        baseUrl: n.baseUrl,
        healthPath: n.healthPath,
        wormPath: n.wormPath,
        priority: n.priority,
        class: n.class,
      })),
      ts: Date.now(),
    });
  });

  app.get('/api/nodes/g-nodes', (req, res) => {
    const gNodes = getGNodes();
    res.json({
      ok: true,
      count: gNodes.length,
      nodes: gNodes,
      ts: Date.now(),
    });
  });

  app.get('/api/nodes/constitutional', (req, res) => {
    const constitutionalNodes = getConstitutionalNodes();
    res.json({
      ok: true,
      count: constitutionalNodes.length,
      nodes: constitutionalNodes,
      ts: Date.now(),
    });
  });

  app.get('/api/nodes/cognitive', (req, res) => {
    const cognitiveNodes = getCognitiveNodes();
    res.json({
      ok: true,
      count: cognitiveNodes.length,
      nodes: cognitiveNodes,
      ts: Date.now(),
    });
  });

  app.get('/api/nodes/deployed', (req, res) => {
    const deployedNodes = getDeployedNodes();
    res.json({
      ok: true,
      count: deployedNodes.length,
      nodes: deployedNodes,
      ts: Date.now(),
    });
  });

  app.get('/api/nodes/evidence-packet', (req, res) => {
    const packet = generateFullEvidencePacket();
    res.setHeader('Content-Type', 'text/plain');
    res.send(packet);
  });

  app.get('/api/nodes/by-id/:nodeId', (req, res) => {
    const node = NODE_REGISTRY.find(n => n.nodeId === req.params.nodeId);
    if (!node) {
      res.status(404).json({
        ok: false,
        error: 'NODE_NOT_FOUND',
        message: `Node ${req.params.nodeId} not found in registry`,
        ts: Date.now(),
      });
      return;
    }
    res.json({
      ok: true,
      node,
      ts: Date.now(),
    });
  });

  app.get(api.nodes.get.path, async (req, res) => {
    const obs = await storage.getObservation(req.params.nodeId);
    if (!obs) {
      return res.status(404).json({ ok: false, error: "Node not found", nodeId: req.params.nodeId, ts: Date.now() });
    }
    res.json({ ok: true, nodeId: req.params.nodeId, observation: obs, ts: Date.now() });
  });

  app.get(api.worm.list.path, async (req, res) => {
    const snapshot = getWORMStatus();
    
    if (!snapshot) {
      res.json({
        ok: true,
        count: 0,
        chains: [],
        ts: Date.now(),
      });
      return;
    }
    
    res.json({
      ok: true,
      count: snapshot.nodes.length,
      chains: snapshot.nodes,
      ts: Date.now()
    });
  });

  app.get('/api/worm/history', (req, res) => {
    const limit = parseInt(req.query.limit as string || '10', 10);
    const history = getWORMHistory(Math.min(limit, 100));
    
    res.json({
      ok: true,
      count: history.length,
      history,
      ts: Date.now(),
    });
  });

  app.get(api.worm.get.path, async (req, res) => {
    const chain = await storage.getWormChain(req.params.nodeId);
    if (!chain) {
      return res.status(404).json({ ok: false, error: "Chain not found", nodeId: req.params.nodeId, ts: Date.now() });
    }
    res.json({ ok: true, nodeId: req.params.nodeId, chain, ts: Date.now() });
  });

  app.get('/api/anomalies', (req, res) => {
    const limit = parseInt(req.query.limit as string || '50', 10);
    const severity = req.query.severity as string;
    
    let anomalies = getAnomalies(Math.min(limit, 500));
    
    if (severity && ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(severity)) {
      anomalies = anomalies.filter(a => a.severity === severity);
    }
    
    res.json({
      ok: true,
      count: anomalies.length,
      anomalies,
      ts: Date.now(),
    });
  });

  app.get(api.alerts.list.path, async (req, res) => {
    const anomalies = getAnomalies(100);
    const alerts = anomalies
      .filter(a => a.severity === 'HIGH' || a.severity === 'CRITICAL')
      .map(a => ({
        alertId: a.anomalyId.replace('ANOM-', 'ALERT-').replace('WORM-ANOM-', 'WALERT-'),
        category: mapAnomalyTypeToCategory(a.type),
        severity: a.severity,
        title: a.type,
        description: a.description,
        affectedNodes: a.affectedNodes,
        evidence: a.data || {},
        detectedAt: a.detectedAt,
        acknowledged: a.acknowledged,
      }));
    
    res.json({
      ok: true,
      count: alerts.length,
      alerts,
      ts: Date.now()
    });
  });

  app.get('/api/stats', (req, res) => {
    const stats = getStoreStats();
    const reportStats = getReportStats();
    
    res.json({
      ok: true,
      observations: stats,
      reporting: reportStats,
      ts: Date.now(),
    });
  });

  app.get('/api/constitutional-anchors', (req, res) => {
    const anchors = getConstitutionalAnchors();
    res.json({
      ok: true,
      anchors,
      ts: Date.now(),
    });
  });

  app.get('/api/registry/cache', (req, res) => {
    const cacheStatus = getRegistryCacheStatus();
    res.json({
      ok: true,
      ...cacheStatus,
      ts: Date.now(),
    });
  });

  app.get('/api/registry/cache/invalidate', (req, res) => {
    invalidateRegistryCache();
    res.json({
      ok: true,
      message: 'Registry cache invalidated. Will refresh on next poll cycle.',
      ts: Date.now(),
    });
  });

  app.all('*', (req, res, next) => {
    if (req.method !== 'GET') {
      console.warn(`[SENTINEL-X] Blocked ${req.method} request to ${req.path}`);
      
      res.status(405).json({
        ok: false,
        error: "METHOD_NOT_ALLOWED",
        message: "Sentinel-X has zero authority. Only GET requests are permitted.",
        allowedMethods: ['GET'],
        nodeId: SENTINEL_X_NODE_ID,
        authority: 'ZERO',
        ts: Date.now()
      });
      return;
    }
    next();
  });

  return httpServer;
}
