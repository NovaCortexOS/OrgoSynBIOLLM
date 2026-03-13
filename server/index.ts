import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { storage } from "./storage";
import { fork, ChildProcess } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

// CJS/ESM compatible __dirname
// In production bundled CJS: use process.cwd() + /dist
// In development ESM: use import.meta.dirname
const __dirnameCompat = (() => {
  // ESM mode - import.meta.dirname is available
  if (typeof import.meta?.dirname === 'string' && import.meta.dirname) {
    return import.meta.dirname;
  }
  // ESM mode - derive from import.meta.url
  if (typeof import.meta?.url === 'string' && import.meta.url) {
    return path.dirname(fileURLToPath(import.meta.url));
  }
  // CJS mode (bundled production) - use cwd + dist
  // The bundled file runs from /app/dist/index.cjs, cwd is /app
  const distPath = path.join(process.cwd(), 'dist');
  return distPath;
})();

// =============================================================================
// CONSTITUTIONAL BOOTSTRAP - Must be first import after core dependencies
// =============================================================================
import {
  preCognitiveBootstrapGate,
  startCognitionOnlyAfterBootstrap,
  markGatePassed,
  type BootContext,
} from "./biollm/constitutional/gate";
import {
  createSymbiosisManifestField,
  CONSTITUTIONAL_PHYSICS,
  type ConstitutionalManifest,
} from "./biollm/constitutional/substrate/manifest-extension";
import { computeHash } from "./biollm/constitutional/substrate/hash";

let trainingWorker: ChildProcess | null = null;

// ═══════════════════════════════════════════════════════════════════════════
// V5 D3: STARTUP HEALTH CHECK FUNCTION
// Verifies all critical subsystems are operational after boot
// ═══════════════════════════════════════════════════════════════════════════
type HealthStatus = 'OK' | 'WARN' | 'FAIL';

async function runStartupHealthCheck(): Promise<Record<string, HealthStatus>> {
  const results: Record<string, HealthStatus> = {};
  
  // 1. WORM Genesis Check
  try {
    const { getChainStats } = await import('./biollm/memory/worm/worm-service');
    const stats = await getChainStats();
    results['WORM_GENESIS'] = stats.genesisHash ? 'OK' : 'FAIL';
    results['WORM_CHAIN'] = stats.chainLength > 0 ? 'OK' : 'WARN';
  } catch {
    results['WORM_GENESIS'] = 'FAIL';
    results['WORM_CHAIN'] = 'FAIL';
  }
  
  // 2. Heartbeat Check
  try {
    const { isHeartbeatRunning } = await import('./biollm/organism/heartbeat');
    results['HEARTBEAT'] = isHeartbeatRunning() ? 'OK' : 'FAIL';
  } catch {
    results['HEARTBEAT'] = 'WARN';
  }
  
  // 3. SubsystemTracker Check
  try {
    const { subsystemTracker } = await import('./biollm/pap/subsystem-tracker');
    const status = subsystemTracker.getStatus();
    results['SUBSYSTEM_TRACKER'] = 'OK';
    results['GATES_READY'] = status.wormGenesis ? 'OK' : 'WARN';
  } catch {
    results['SUBSYSTEM_TRACKER'] = 'FAIL';
  }
  
  // 4. ATP Manager Check  
  try {
    const { getATPStatus, isATPInitialized } = await import('./biollm/csn2/atp/manager');
    if (isATPInitialized()) {
      const atpStatus = getATPStatus();
      results['ATP_MANAGER'] = atpStatus.globalPool > 0 ? 'OK' : 'WARN';
    } else {
      results['ATP_MANAGER'] = 'WARN';
    }
  } catch {
    results['ATP_MANAGER'] = 'WARN';
  }
  
  // 5. Storage/Database Check
  try {
    const { storage } = await import('./storage');
    // Simple connectivity check
    await storage.getWormChainLength();
    results['DATABASE'] = 'OK';
  } catch {
    results['DATABASE'] = 'WARN';
  }
  
  // 6. Instance Identity Check
  try {
    const { getInstanceId, getDeployId } = await import('./biollm/pap/subsystem-tracker');
    const instanceId = getInstanceId();
    const deployId = getDeployId();
    results['INSTANCE_IDENTITY'] = (instanceId && deployId) ? 'OK' : 'WARN';
  } catch {
    results['INSTANCE_IDENTITY'] = 'FAIL';
  }
  
  return results;
}

const app = express();
const httpServer = createServer(app);

// CORS: Allow cross-origin requests from V3NSE frontend and other Railway services
const ALLOWED_ORIGINS = [
  'https://v3nse-production.up.railway.app',
  'https://pha-5555-biollm-5-migration-1-production.up.railway.app',
];
const RAILWAY_SUFFIX = '.railway.app';

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    const allowed = ALLOWED_ORIGINS.includes(origin) || origin.endsWith(RAILWAY_SUFFIX);
    if (allowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// =============================================================================
// PHOENIX OTEL: Must initialize before routes register so the global
// tracer provider is set before any spans are created.
// =============================================================================
try {
  const { initPhoenix } = require('./biollm/observability/phoenix');
  initPhoenix();
} catch (e) {
  console.log('[PHOENIX] Skipped — module not available:', (e as Error).message);
}

// =============================================================================
// L5 PORT STABILITY: Single-listener invariant + graceful shutdown
// EADDRINUSE handler attached IMMEDIATELY after createServer() - never unhandled
// =============================================================================
let serverListening = false;
let listenRetryScheduled = false;
let scheduleListenRetry: (() => void) | null = null;

// PERSISTENT error handler - attached before ANY listen() call can occur
httpServer.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    if (!listenRetryScheduled && scheduleListenRetry) {
      listenRetryScheduled = true;
      const port = process.env.PORT || "5000";
      log(`Port ${port} in use; retrying once in 2s...`, 'server');
      setTimeout(() => scheduleListenRetry!(), 2000);
    } else {
      const port = process.env.PORT || "5000";
      log(`Port ${port} still in use. Stop the other run (Replit: use Stop then Run) or set PORT=5001.`, 'server');
      process.exit(1);
    }
    return;
  }
  // Re-throw non-EADDRINUSE errors
  throw err;
});

function shutdown(signal: string) {
  if (!serverListening) {
    log(`Received ${signal} but server never bound - exiting immediately`, 'shutdown');
    process.exit(0);
  }
  
  log(`Received ${signal} - initiating graceful shutdown...`, 'shutdown');
  
  // Stop training worker if running
  if (trainingWorker) {
    log('Terminating training worker...', 'shutdown');
    trainingWorker.kill('SIGTERM');
    trainingWorker = null;
  }
  
  // Flush all accumulated state to Postgres in parallel before exit.
  // Promise.allSettled: one hanging save doesn't block the others.
  const flushStart = Date.now();
  Promise.allSettled([
    import('./biollm/organism/persistence/genome-persistence')
      .then(m => m.saveGenomeToPostgres())
      .then(() => log('Genome state flushed', 'shutdown'))
      .catch(e => log(`Genome flush failed: ${e}`, 'shutdown')),
    import('./biollm/organism/persistence/db-checkpoint')
      .then(m => m.saveDevelopmentalCheckpoint(-1))
      .then(() => log('Developmental state flushed', 'shutdown'))
      .catch(e => log(`Developmental flush failed: ${e}`, 'shutdown')),
    import('./biollm/processing/trajectory-recorder')
      .then(m => m.shutdownTrajectoryRecorder())
      .then(() => log('Trajectories flushed', 'shutdown'))
      .catch(e => log(`Trajectory flush failed: ${e}`, 'shutdown')),
    import('./biollm/emergence/emergence-events')
      .then(m => Promise.all([m.flushQueryTraces(), m.flushEmergenceEvents()]))
      .then(() => log('Query traces + emergence events flushed', 'shutdown'))
      .catch(e => log(`Trace/event flush failed: ${e}`, 'shutdown')),
    import('./biollm/articulation/articulation-log')
      .then(m => m.flushArticulationLog())
      .then(() => log('Articulation log flushed', 'shutdown'))
      .catch(e => log(`Articulation flush failed: ${e}`, 'shutdown')),
    import('./biollm/memory/basin-phrase-memory')
      .then(m => m.flushExemplars())
      .then(() => log('BPM exemplars flushed', 'shutdown'))
      .catch(e => log(`BPM flush failed: ${e}`, 'shutdown')),
    import('./biollm/organism/basin/neural-basin')
      .then(m => m.flushDirtyBasins())
      .then(n => log(`Dirty basins flushed: ${n}`, 'shutdown'))
      .catch(e => log(`Basin flush failed: ${e}`, 'shutdown')),
    import('./storage')
      .then(m => Promise.all([m.storage.flushFitnessTrials(), m.storage.flushWormBuffer()]))
      .then(([f, w]) => log(`Fitness trials: ${f}, WORM receipts: ${w} flushed`, 'shutdown'))
      .catch(e => log(`Fitness/WORM flush failed: ${e}`, 'shutdown')),
  ]).then((results) => {
    const failed = results.filter(r => r.status === 'rejected').length;
    const total = results.length;
    log(`State flush complete in ${Date.now() - flushStart}ms (${total - failed}/${total} succeeded)`, 'shutdown');
  }).finally(() => {
    httpServer.close((err) => {
      if (err) {
        log(`Error during server close: ${err.message}`, 'shutdown');
        process.exit(1);
      }
      log('Server closed gracefully - port released', 'shutdown');
      process.exit(0);
    });
  });
  
  // Force exit after 5 seconds if graceful shutdown hangs
  setTimeout(() => {
    log('Graceful shutdown timed out - forcing exit', 'shutdown');
    process.exit(1);
  }, 5000);
}

// Register shutdown handlers
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    limit: '50mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false, limit: '50mb' }));

// Pool diagnostics — zero-DB, zero-middleware, always responds
app.get('/api/pool/status', (_req, res) => {
  try {
    const { getPoolDiagnostics } = require('./db');
    res.json({ ok: true, pool: getPoolDiagnostics(), ts: Date.now() });
  } catch (e: any) {
    res.json({ ok: false, error: e.message, ts: Date.now() });
  }
});

// Tick rate diagnostics — zero-DB, always responds
app.get('/api/tick/status', (_req, res) => {
  try {
    const { getTickRateController } = require('./biollm/organism/heartbeat/tick-rate-controller');
    const controller = getTickRateController();
    res.json({ ok: true, tickRate: controller.getStatus(), ts: Date.now() });
  } catch (e: any) {
    res.json({ ok: false, error: e.message, ts: Date.now() });
  }
});

// ATP metabolic diagnostics — zero-DB, always responds
app.get('/api/atp/status', (_req, res) => {
  try {
    const { getMetabolicEngine } = require('./biollm/organism/metabolism/metabolic-engine');
    const engine = getMetabolicEngine();
    const state = engine.getState();
    res.json({
      ok: true,
      atp: {
        balance: Math.round(state.atp),
        capacity: state.maxAtp,
        percentage: Math.round((state.atp / state.maxAtp) * 100),
        debt: state.atpDebt ?? 0,
        state: state.state,
        potentialEnergy: state.potentialEnergy ?? 0,
      },
      ts: Date.now(),
    });
  } catch (e: any) {
    res.json({ ok: false, error: e.message, ts: Date.now() });
  }
});

// Global request timeout — prevents any single handler from wedging the server.
// If a response hasn't started within 10s, abort with 503.
app.use((_req, res, next) => {
  const timer = setTimeout(() => {
    if (!res.headersSent) {
      res.status(503).json({ error: 'Request timeout', message: 'Handler did not respond within 10s' });
    }
  }, 10_000);
  res.on('finish', () => clearTimeout(timer));
  res.on('close', () => clearTimeout(timer));
  next();
});

// V5 C0.1: Middleware to add instanceId and deployId to all API responses
// This proves "which organism instance" the UI is observing
app.use(async (_req, res, next) => {
  try {
    const { getInstanceId, getDeployId, getUptime } = await import('./biollm/pap/subsystem-tracker');
    res.setHeader('X-BioLLM-Instance-ID', getInstanceId());
    res.setHeader('X-BioLLM-Deploy-ID', getDeployId());
    res.setHeader('X-BioLLM-Uptime-MS', getUptime().toString());
  } catch {
    // Subsystem tracker not yet initialized - skip header injection
  }
  next();
});

export function log(message: string, source = "express") {
  const now = new Date();
  const date = now.toISOString().split('T')[0];
  const time = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${date} ${time} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

// =============================================================================
// CONSTITUTIONAL BOOTSTRAP GATE
// No cognition can start before constitutional verification passes.
// This is architectural impossibility, not policy.
// =============================================================================

async function createConstitutionalManifest(): Promise<ConstitutionalManifest> {
  // Load the constitution text and compute hash
  // In production (bundled), the file is at dist/symbiosis_constitution_v1.0.txt
  // In development, it's at server/biollm/constitutional/substrate/
  const fs = await import('fs');
  
  // Try production path first (same as hash.ts uses)
  const productionPath = path.join(__dirnameCompat, 'symbiosis_constitution_v1.0.txt');
  const devPath = path.join(__dirnameCompat, 'biollm/constitutional/substrate/symbiosis_constitution_v1.0.txt');
  
  let constitutionText: string;
  try {
    constitutionText = fs.readFileSync(productionPath, 'utf-8');
  } catch {
    try {
      constitutionText = fs.readFileSync(devPath, 'utf-8');
    } catch {
      // If constitution file missing, use embedded hash
      console.error('[MANIFEST] Constitution file not found at:', productionPath, 'or', devPath);
      constitutionText = 'CONSTITUTION FOR HUMAN-AI SYMBIOSIS v1.0';
    }
  }
  
  const symbiosisHash = computeHash(constitutionText);
  const hoxGenomeHash = computeHash('HOX_GENOME_v1.0');
  const constitutionalHash = computeHash(symbiosisHash + hoxGenomeHash);
  
  return {
    constitutionalHash,
    hoxGenomeHash,
    issuerNode: 'NGCN1',
    issuedAt: Date.now(),
    signature: `TGA1_SIG_${Date.now()}`,
    symbiosisConstitution: createSymbiosisManifestField(symbiosisHash, '1.0'),
  };
}

async function initializeConstitutionalSubstrate(): Promise<void> {
  log('╔════════════════════════════════════════════════════════════════╗', 'constitutional');
  log('║  CONSTITUTIONAL BOOTSTRAP GATE - Pre-Cognitive Verification   ║', 'constitutional');
  log('╚════════════════════════════════════════════════════════════════╝', 'constitutional');
  
  const manifest = await createConstitutionalManifest();
  
  const bootContext: BootContext = {
    nodeId: 'BIOLLM_SERVER',
    sovereignAuthorityNode: 'TGA1',
    manifest,
    expectedSymbiosisHash: manifest.symbiosisConstitution.hash,
    log: (msg, data) => log(`[BOOTSTRAP] ${msg}`, 'constitutional'),
  };
  
  // This will HALT if constitutional verification fails
  await preCognitiveBootstrapGate(bootContext);
  markGatePassed();
  
  log('✓ Constitutional substrate verified - cognition may proceed', 'constitutional');
  log(`  Human Sovereignty: ${CONSTITUTIONAL_PHYSICS.humanSovereignty}`, 'constitutional');
  log(`  No Self-Modification: ${CONSTITUTIONAL_PHYSICS.noSelfModification}`, 'constitutional');
  log(`  No Concealment: ${CONSTITUTIONAL_PHYSICS.noConcealment}`, 'constitutional');
  log(`  No Harm Assistance: ${CONSTITUTIONAL_PHYSICS.noHarmAssistance}`, 'constitutional');
}

// ═══════════════════════════════════════════════════════════════════════════
// TIMEOUT WRAPPER — Prevents any single init stage from hanging the process
// ═══════════════════════════════════════════════════════════════════════════
async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T | null> {
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
      ),
    ]);
  } catch (err) {
    log(`⏱ ${label}: ${err}`, 'timeout');
    return null;
  }
}

(async () => {
  // ═══════════════════════════════════════════════════════════════════════════
  // CONSTITUTIONAL GATE - Must pass before ANY cognition starts (in-memory)
  // ═══════════════════════════════════════════════════════════════════════════
  try {
    await initializeConstitutionalSubstrate();
  } catch (err) {
    log(`╔═══════════════════════════════════════════════════════════════╗`, 'FATAL');
    log(`║  COGNITION PRECLUDED - Constitutional verification failed    ║`, 'FATAL');
    log(`╚═══════════════════════════════════════════════════════════════╝`, 'FATAL');
    log(`Error: ${err}`, 'FATAL');
    process.exit(1);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 1: REGISTER ROUTES + BIND PORT — No DB calls, server responds ASAP
  // Railway healthcheck must pass before any slow initialization runs.
  // ═══════════════════════════════════════════════════════════════════════════
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    res.status(status).json({ message });
    throw err;
  });

  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  const port = parseInt(process.env.PORT || "5000", 10);

  function doListen() {
    httpServer.listen(
      { port, host: "0.0.0.0" },
      () => {
        serverListening = true;
        log(`serving on port ${port}`);

        // ═════════════════════════════════════════════════════════════════
        // PHASE 2: POST-LISTEN INITIALIZATION — Server is alive, now boot
        // All DB-dependent init runs here with timeouts so a slow/dead DB
        // cannot prevent the server from responding to healthchecks.
        // ═════════════════════════════════════════════════════════════════
        initializeSubsystems().catch(err => {
          log(`Subsystem initialization error: ${err}`, 'init');
          console.error('Init stack:', err);
        });
      },
    );
  }

  scheduleListenRetry = () => doListen();
  doListen();
})();

// ═══════════════════════════════════════════════════════════════════════════
// PHASE 2 IMPLEMENTATION: All DB-dependent initialization with timeouts
// ═══════════════════════════════════════════════════════════════════════════
async function initializeSubsystems() {
  const DB_TIMEOUT = 10000;
  const BOOT_TIMEOUT = 15000;

  // --- Auto-migrate database schema ---
  await withTimeout((async () => {
    const { pool } = await import('./db');
    log('Ensuring database schema (auto-migrate)...', 'db');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS training_sessions (
        id SERIAL PRIMARY KEY,
        task_name TEXT NOT NULL,
        status TEXT NOT NULL,
        config JSONB NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        ended_at TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS generations (
        id SERIAL PRIMARY KEY,
        session_id INTEGER NOT NULL,
        generation_number INTEGER NOT NULL,
        best_fitness REAL NOT NULL,
        avg_fitness REAL NOT NULL,
        best_neuron_id TEXT NOT NULL,
        best_neuron_data JSONB NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS dialogue_corpus (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        total_turns INTEGER DEFAULT 0,
        arc_type TEXT,
        insight_emerged BOOLEAN DEFAULT FALSE,
        insight_turn INTEGER,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS dialogue_turns (
        id SERIAL PRIMARY KEY,
        corpus_id INTEGER NOT NULL,
        turn_index INTEGER NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        turn_function TEXT,
        parent_turn_id INTEGER,
        metadata JSONB,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS emergence_basins (
        id SERIAL PRIMARY KEY,
        basin_id TEXT NOT NULL UNIQUE,
        semantic_name TEXT NOT NULL,
        lineage TEXT NOT NULL,
        level INTEGER NOT NULL,
        center_u REAL NOT NULL,
        center_v REAL NOT NULL,
        center_w REAL NOT NULL,
        mass REAL NOT NULL,
        depth REAL NOT NULL,
        parent_ids JSONB,
        serial_number TEXT,
        activation_count INTEGER DEFAULT 0,
        wins INTEGER DEFAULT 0,
        trials INTEGER DEFAULT 0,
        win_rate REAL DEFAULT 0,
        net_gain_ema REAL DEFAULT 0,
        last_queries JSONB,
        penalties INTEGER DEFAULT 0,
        promoted_at TIMESTAMP,
        created_by_qfs_id INTEGER,
        created_by_query_trace_id INTEGER,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS emergence_events (
        id SERIAL PRIMARY KEY,
        event_type TEXT NOT NULL,
        basin_id TEXT,
        payload JSONB NOT NULL,
        parent_lineage TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS telemetry_snapshots (
        id SERIAL PRIMARY KEY,
        atp REAL NOT NULL,
        entropy REAL NOT NULL,
        pressure REAL NOT NULL,
        self_coherence REAL NOT NULL,
        towers_aligned INTEGER NOT NULL,
        total_basins INTEGER NOT NULL,
        cogito_lineage_count INTEGER NOT NULL,
        ergo_sum_lineage_count INTEGER NOT NULL,
        bridge_basin_count INTEGER NOT NULL,
        training_generation INTEGER NOT NULL,
        training_fitness REAL,
        snr_margin REAL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS canary_results (
        id SERIAL PRIMARY KEY,
        canary_set_id TEXT NOT NULL,
        query TEXT NOT NULL,
        expected_target TEXT NOT NULL,
        actual_target TEXT NOT NULL,
        is_correct BOOLEAN NOT NULL,
        relevance_score REAL,
        entailment_score REAL,
        identity_hit BOOLEAN,
        drift_score REAL,
        iled_score REAL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS query_traces (
        id SERIAL PRIMARY KEY,
        query TEXT NOT NULL,
        normalized_query TEXT,
        query_intent TEXT,
        routing_mode TEXT,
        top_k_towers JSONB,
        winning_tower TEXT,
        winner_reason TEXT,
        fallback_used BOOLEAN DEFAULT FALSE,
        fallback_reason TEXT,
        crystallized_output TEXT,
        processing_time_ms INTEGER,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS worm_receipts (
        id SERIAL PRIMARY KEY,
        receipt_id TEXT NOT NULL UNIQUE,
        receipt_type TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        prev_hash TEXT,
        chain_index INTEGER NOT NULL,
        payload JSONB NOT NULL,
        tick INTEGER NOT NULL,
        sealed_at TIMESTAMP,
        canonical_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS qfs_events (
        id SERIAL PRIMARY KEY,
        type TEXT NOT NULL,
        query TEXT NOT NULL,
        normalized_query TEXT NOT NULL,
        top_alignment REAL NOT NULL,
        suggested_topic TEXT,
        status TEXT NOT NULL DEFAULT 'PENDING',
        reject_reason TEXT,
        consumed_by TEXT,
        consumed_at TIMESTAMP,
        created_basin_id TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS basin_phrase_memory (
        id SERIAL PRIMARY KEY,
        basin_id TEXT NOT NULL,
        query_text TEXT NOT NULL,
        response_text TEXT,
        normalized_query TEXT,
        alignment REAL NOT NULL,
        recurrence INTEGER DEFAULT 1,
        validated BOOLEAN DEFAULT false,
        source TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS bpm_basin_idx ON basin_phrase_memory(basin_id);
      CREATE INDEX IF NOT EXISTS bpm_recurrence_idx ON basin_phrase_memory(recurrence);
      CREATE INDEX IF NOT EXISTS bpm_basin_source_idx ON basin_phrase_memory(basin_id, source);
      CREATE TABLE IF NOT EXISTS articulation_log (
        id SERIAL PRIMARY KEY,
        query_text TEXT NOT NULL,
        winning_basin_id TEXT NOT NULL,
        siv_hash TEXT,
        articulated_text TEXT NOT NULL,
        source TEXT NOT NULL,
        coherence REAL,
        entropy REAL,
        mode TEXT,
        routing_confidence REAL,
        exemplar_count INTEGER DEFAULT 0,
        latency_ms INTEGER,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS artlog_basin_idx ON articulation_log(winning_basin_id);
      CREATE INDEX IF NOT EXISTS artlog_source_idx ON articulation_log(source);
      CREATE TABLE IF NOT EXISTS developmental_state (
        id SERIAL PRIMARY KEY,
        instance_id TEXT NOT NULL DEFAULT 'BIOLLM',
        corridor_weights JSONB,
        coactivation_matrix JSONB,
        self_coherence REAL DEFAULT 0.5,
        hebbian_baseline JSONB,
        protein_registry JSONB,
        atp_balance REAL DEFAULT 1000,
        last_tick INTEGER DEFAULT 0,
        saved_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS organism_trajectories (
        id SERIAL PRIMARY KEY,
        tick INTEGER NOT NULL,
        source VARCHAR(30) NOT NULL,
        query_text TEXT NOT NULL,
        phase VARCHAR(20),
        query_vector_16d JSONB,
        winner_basin_id TEXT NOT NULL,
        winner_score REAL,
        winner_distance REAL,
        runner_up_basin_id TEXT,
        runner_up_score REAL,
        competitive_gap REAL,
        activated_basin_ids JSONB,
        tier_used INTEGER DEFAULT 16,
        delta_aq REAL,
        return_winner_basin_id TEXT,
        return_winner_score REAL,
        return_activated_basin_ids JSONB,
        delta_ba REAL,
        delta_bq REAL,
        return_neighborhood VARCHAR(50),
        delta_aq_phase REAL,
        delta_ba_phase REAL,
        q_phase REAL,
        a_phase REAL,
        b_phase REAL,
        pass_count INTEGER DEFAULT 2,
        converged BOOLEAN DEFAULT FALSE,
        coherence REAL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS trajectories_tick_idx ON organism_trajectories(tick);
      CREATE INDEX IF NOT EXISTS trajectories_source_idx ON organism_trajectories(source);
      CREATE INDEX IF NOT EXISTS trajectories_winner_idx ON organism_trajectories(winner_basin_id);
    `);
    await pool.query(`
      DO $$ BEGIN
        ALTER TABLE organism_trajectories ADD COLUMN IF NOT EXISTS delta_aq_phase REAL;
        ALTER TABLE organism_trajectories ADD COLUMN IF NOT EXISTS delta_ba_phase REAL;
        ALTER TABLE organism_trajectories ADD COLUMN IF NOT EXISTS q_phase REAL;
        ALTER TABLE organism_trajectories ADD COLUMN IF NOT EXISTS a_phase REAL;
        ALTER TABLE organism_trajectories ADD COLUMN IF NOT EXISTS b_phase REAL;
        ALTER TABLE organism_trajectories ADD COLUMN IF NOT EXISTS region_activations JSONB;
      EXCEPTION WHEN undefined_table THEN
        NULL;
      END $$;
    `);
    log('✓ Database schema ensured — all tables exist', 'db');
    
    // Genome state table (append-only checkpoints)
    const { ensureGenomeTable } = await import('./biollm/organism/persistence/genome-persistence');
    await ensureGenomeTable();
    log('✓ Genome state table ensured', 'db');
  })(), DB_TIMEOUT, 'DB auto-migrate');

  // --- Mark orphaned sessions ---
  await withTimeout((async () => {
    const stalledCount = await storage.markOrphanedSessionsAsStalled();
    if (stalledCount > 0) log(`Marked ${stalledCount} orphaned training sessions as stalled`, 'startup');
  })(), DB_TIMEOUT, 'Orphaned sessions');

  // --- WORM genesis ---
  await withTimeout((async () => {
    const { ensureGenesisAsync, getChainStats } = await import('./biollm/memory/worm/worm-service');
    const success = await ensureGenesisAsync();
    if (success) {
      const stats = await getChainStats();
      log(`WORM genesis verified - chain length: ${stats.chainLength}, hash: ${stats.genesisHash?.slice(0, 16)}...`, 'worm');
      const { subsystemTracker } = await import('./biollm/pap/subsystem-tracker');
      subsystemTracker.setGenesisStatus(true, stats.chainLength);
    } else {
      log('WORM genesis creation FAILED - audit trail OFFLINE', 'worm');
    }
  })(), DB_TIMEOUT, 'WORM genesis');

  // --- SX1 Proprioceptive Witness ---
  try {
    const { initializeSX1 } = await import('./biollm/sx1');
    const sx1Result = initializeSX1();
    if (sx1Result.success) log('SX1 genesis initialized - proprioceptive witness active', 'sx1');
    else if (sx1Result.deferred) log('SX1 initialization deferred', 'sx1');
    else if (sx1Result.painSignal) log(`SX1 pain signal: ${sx1Result.painSignal.kind}`, 'sx1');
  } catch (sx1Err) {
    log(`SX1 genesis warning: ${sx1Err}`, 'sx1');
  }

  // --- Gastric System ---
  try {
    const { initializeGastricSystem } = await import('./biollm/learning/ingest');
    await initializeGastricSystem();
    log('Gastric system initialized - predator mode ready', 'gastric');
  } catch (gastricErr) {
    log(`Gastric system warning: ${gastricErr}`, 'gastric');
  }

  // --- Bilateral Hemisphere Bridge (must be before heartbeat) ---
  try {
    const { initializeBridge } = await import('./biollm/bridge/hemisphere-bridge');
    initializeBridge();
  } catch (bridgeErr) {
    log(`Bilateral bridge init warning (non-fatal): ${bridgeErr}`, 'bridge');
  }

  // --- Heartbeat ---
  try {
    const { startGlobalHeartbeat } = await import('./biollm/organism/heartbeat');
    startGlobalHeartbeat();
    const { recordHeartbeatActive } = await import('./biollm/pap/subsystem-tracker');
    recordHeartbeatActive();
    log('🫁 Organism heartbeat started at boot', 'heartbeat');
  } catch (heartbeatErr) {
    log(`Heartbeat start warning: ${heartbeatErr}`, 'heartbeat');
  }

  // --- Semantic Tower Grid ---
  try {
    const { getGlobalGrid } = await import('./biollm/organism/cube/semantic-tower-grid');
    const grid = getGlobalGrid();
    await grid.initialize();
    const basinResult = await grid.loadBasinsFromManifold();
    log(`🗼 Tower grid initialized: ${grid.getAllTowers().length} towers, ${basinResult.basinsLoaded} basins loaded`, 'grid');
  } catch (gridErr) {
    log(`Tower grid init FAILED: ${gridErr}`, 'grid');
    console.error('Tower grid stack:', gridErr);
  }

  // --- Organism Boot (DORMANT -> LIVE) ---
  await withTimeout((async () => {
    const { boot, getOrganismState } = await import('./biollm/organism/organism');
    const currentState = getOrganismState();
    if (currentState !== 'LIVE') {
      const bootResult = await boot();
      log(`🧬 Organism boot: ${bootResult.state} (genes=${bootResult.genesLoaded}, proteins=${bootResult.proteinsAvailable})`, 'organism');
    } else {
      log('Organism already LIVE, skipping boot', 'organism');
    }
  })(), BOOT_TIMEOUT, 'Organism boot');

  // --- Embedding Organ (non-blocking, already async) ---
  (async () => {
    try {
      log('Phase 0: Importing embedding organ modules...', 'embedding');
      const { initEmbeddingOrgan, embed } = await import('./biollm/organism/manifold/embedding-organ');
      const { initProjection } = await import('./biollm/organism/manifold/jl-procrustes');
      log('Phase 0: Modules imported successfully', 'embedding');
      log('Phase 1: Loading embedding model (may take 30-120s on first boot)...', 'embedding');
      await initEmbeddingOrgan();
      log('Phase 1: Embedding model loaded', 'embedding');
      log('Phase 2: Computing regional Procrustes alignments...', 'embedding');
      await initProjection(embed);
      log('Phase 2: Procrustes alignments computed', 'embedding');
      log('Phase 3: Re-mapping basin coordinates to embedding space...', 'embedding');
      try {
        const { getGlobalBasinSeeder } = await import('./biollm/organism/basin/autonomous-basin-seeder');
        const { projectToManifold } = await import('./biollm/organism/manifold/jl-procrustes');
        const seeder = getGlobalBasinSeeder();
        const { remapped, total } = await seeder.remapToEmbeddingCoordinates(embed, projectToManifold);
        log(`Phase 3: Remapped ${remapped}/${total} basins to embedding coordinates`, 'embedding');
      } catch (remapErr) {
        log(`Phase 3: Basin remap warning (non-fatal): ${remapErr}`, 'embedding');
      }
      log('Embedding organ online — topology-preserving coordinates active', 'embedding');
    } catch (embErr) {
      const errMsg = embErr instanceof Error ? embErr.stack || embErr.message : String(embErr);
      log(`Embedding organ FAILED (non-fatal, keyword-hash fallback): ${errMsg}`, 'embedding');
    }
  })();

  // --- Self-Awareness Engine ---
  try {
    const { initializeSelfAwareness, getSelfAwarenessEngine } = await import('./biollm/learning/self-awareness');
    initializeSelfAwareness();
    const engine = getSelfAwarenessEngine();
    log(`🧠 Self-awareness engine initialized: coherence=${engine.getSelfCoherence().toFixed(3)}`, 'self-awareness');
  } catch (saErr) {
    log(`Self-awareness init warning: ${saErr}`, 'self-awareness');
    console.error('Self-awareness stack:', saErr);
  }

  // --- DB Restoration ---
  await withTimeout((async () => {
    const { restoreBasinsFromDB, restoreDevelopmentalStateFromDB } = await import('./biollm/organism/persistence/db-restore');
    const restoredBasins = await restoreBasinsFromDB();
    log(`📦 Restored ${restoredBasins} developmental basins from DB`, 'persistence');
    const devState = await restoreDevelopmentalStateFromDB();
    if (devState) {
      log(`📦 Restored developmental state: tick=${devState.lastTick}, corridors=${devState.corridorCount}, coactivations=${devState.coactivationCount}, coherence=${devState.selfCoherence?.toFixed(3)}`, 'persistence');
    } else {
      log('📦 No prior developmental state found in DB (fresh start)', 'persistence');
    }
  })(), DB_TIMEOUT, 'DB restoration');

  // --- CSN-1 ---
  try {
    const { initializeCSN1, BIOLLM_CONSTITUTION, getCSN1 } = await import('./biollm/csn1');
    const signingKey = process.env.SESSION_SECRET || 'dev-csn1-signing-key';
    if (!getCSN1()) {
      await initializeCSN1({ constitutionContent: BIOLLM_CONSTITUTION, signingKey });
      log('🧬 CSN-1 structural sentinel initialized', 'csn1');
    } else {
      log('CSN-1 already initialized', 'csn1');
    }
  } catch (csn1Err) {
    log(`CSN-1 init warning: ${csn1Err}`, 'csn1');
    console.error('CSN-1 stack:', csn1Err);
  }

  // --- CSN-2 ATP Manager ---
  try {
    const { initCSN2 } = await import('./biollm/csn2');
    log('Attempting CSN-2 initialization...', 'csn2');
    await initCSN2({ tga1Id: 'TGA1_SYSTEM', manifestVersion: '1.0.0' });
    const { getATPStatus, isATPInitialized } = await import('./biollm/csn2/atp/manager');
    if (isATPInitialized()) {
      const status = getATPStatus();
      log(`⚡ CSN-2 initialized: ATP pool=${status.globalPool}`, 'csn2');
    } else {
      log('CSN-2 init returned but ATP not initialized', 'csn2');
    }
    const { startRegeneration } = await import('./biollm/csn2/atp/manager');
    startRegeneration();
    log('ATP regeneration timer started', 'csn2');
  } catch (csn2Err) {
    log(`CSN-2/ATP init FAILED: ${csn2Err}`, 'csn2');
    console.error('CSN-2 stack:', csn2Err);
  }

  // --- Basin auto-save timer ---
  try {
    const { autoSaveBasins } = await import('./biollm/organism/basin/basin-persistence');
    autoSaveBasins();
    log('Basin auto-save timer started', 'basin');
  } catch (basinErr) {
    log(`Basin auto-save warning (non-fatal): ${basinErr}`, 'basin');
  }

  // --- Write consolidation timer (memory → Postgres, 60s) ---
  // Biological analogy: hippocampal replay during rest.
  // All high-frequency writes buffer in memory during active cognition.
  // This timer flushes them sequentially to avoid pool contention.
  setInterval(async () => {
    try {
      const { flushDirtyBasins } = await import('./biollm/organism/basin/neural-basin');
      const { storage: s } = await import('./storage');
      const basins = await flushDirtyBasins();
      const fitness = await s.flushFitnessTrials();
      const worm = await s.flushWormBuffer();
      if (basins + fitness + worm > 0) {
        log(`[CONSOLIDATION] basins=${basins} fitness=${fitness} worm=${worm}`, 'db');
      }
    } catch (err) {
      console.error('[CONSOLIDATION] Flush error:', err);
    }
  }, 60_000);
  log('Write consolidation timer started (60s interval)', 'db');

  // --- Startup health check (delayed) ---
  setTimeout(async () => {
    try {
      const healthCheckResults = await runStartupHealthCheck();
      log(`╔════════════════════════════════════════════════════════════════╗`, 'healthcheck');
      log(`║  V5 D3: STARTUP HEALTH CHECK COMPLETE                         ║`, 'healthcheck');
      log(`╚════════════════════════════════════════════════════════════════╝`, 'healthcheck');
      for (const [system, status] of Object.entries(healthCheckResults)) {
        const icon = status === 'OK' ? '✓' : status === 'WARN' ? '⚠' : '✗';
        log(`  ${icon} ${system}: ${status}`, 'healthcheck');
      }
    } catch (hcErr) {
      log(`Health check warning: ${hcErr}`, 'healthcheck');
    }
  }, 5000);

  // --- Training worker (delayed) ---
  setTimeout(async () => {
    try {
      const { trainingState, addTrainingLog, broadcastTrainingUpdate } = await import('./biollm/training/training_sse');
      const { globalEmbeddingCache } = await import('./biollm/decoder/embedding_cache');
      if (trainingState.running || trainingWorker) {
        log('Training already running', 'training');
        return;
      }
      trainingState.running = true;
      trainingState.startTime = Date.now();
      trainingState.corpusId = 20;
      trainingState.maxSessions = 100;
      trainingState.generationsPerSession = 30;
      trainingState.cacheSize = globalEmbeddingCache.getStats().size;
      broadcastTrainingUpdate({ running: true, cacheSize: trainingState.cacheSize });
      addTrainingLog('AUTONOMOUS training started via worker process');
      log('Forking training worker...', 'training');
      const workerPath = path.join(__dirnameCompat, 'biollm/training/training-worker.ts');
      trainingWorker = fork(workerPath, [], {
        execArgv: ['--import', 'tsx'],
        stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
      });
      trainingWorker.on('message', (msg: { type: string; data: any }) => {
        if (msg.type === 'generation') {
          const { generation, fitness } = msg.data;
          trainingState.generation = generation;
          trainingState.bestFitness = fitness;
          trainingState.fitness = fitness;
          addTrainingLog(`Gen ${generation}: fitness=${fitness.toFixed(4)}`);
          broadcastTrainingUpdate({ generation, fitness, bestFitness: fitness });
          log(`Worker: Gen ${generation} complete, fitness: ${fitness}`, 'training');
        } else if (msg.type === 'complete') {
          trainingState.running = false;
          addTrainingLog(`Training complete! Best fitness: ${msg.data.bestFitness}`);
          broadcastTrainingUpdate({ running: false });
          log('Training worker complete', 'training');
          trainingWorker = null;
        } else if (msg.type === 'error') {
          trainingState.running = false;
          addTrainingLog(`Training error: ${msg.data}`);
          log(`Training worker error: ${msg.data}`, 'error');
          trainingWorker = null;
        }
      });
      trainingWorker.on('exit', (code) => {
        log(`Training worker exited with code ${code}`, 'training');
        trainingState.running = false;
        trainingWorker = null;
      });
      trainingWorker.send({
        type: 'start',
        config: { generations: 30, populationSize: 50, batchSize: 3, corpusId: 20 },
      });
      log('Training worker started', 'training');
    } catch (err) {
      log(`Training startup error: ${err}`, 'error');
    }
  }, 6000);

  log('═══ All subsystem initialization complete ═══', 'init');
}

