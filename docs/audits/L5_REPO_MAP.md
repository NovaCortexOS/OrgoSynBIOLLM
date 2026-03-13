# L5 REPO MAP — BioLLM
## Audit Date: 2026-02-18

---

## 1. Top-Level Domains

| Directory | Purpose | File Count |
|-----------|---------|------------|
| server/ | Express server, BioLLM organism, all backend logic | 602 .ts files |
| client/src/ | React frontend (Vite), UI components, pages | 102 .ts/.tsx files |
| shared/ | Drizzle ORM schema, shared route types | 2 files |
| docs/audits/ | L5 audit artifacts, harness reports, gap registers | 38 files |
| docs/architecture/ | Canonical architecture spec (NovaCortexOS v4.2) | 1 file |

---

## 2. Runtime Entry and Boot Sequence

Entry: server/index.ts (923 lines) -- async IIFE.

| Step | Call | File:Line |
|------|------|-----------|
| 1 | preCognitiveBootstrapGate(bootContext) | server/index.ts:325 |
| 2 | markGatePassed() | server/index.ts:326 |
| 3 | pool.query(CREATE TABLE IF NOT EXISTS ...) | server/index.ts:364-520 |
| 4 | ALTER TABLE organism_trajectories (phase angles) | server/index.ts:523-533 |
| 5 | storage.markOrphanedSessionsAsStalled() | server/index.ts:544 |
| 6 | ensureGenesisAsync() | server/index.ts:556 |
| 7 | initializeSX1() | server/index.ts:575 |
| 8 | initializeGastricSystem() | server/index.ts:590 |
| 9 | registerRoutes(httpServer, app) | server/index.ts:596 |
| 10 | initializeBridge() | server/index.ts:606 |
| 11 | startGlobalHeartbeat() | server/index.ts:616 |
| 12 | grid.initialize() | server/index.ts:632 |
| 13 | initEmbeddingOrgan() + initProjection(embed) | server/index.ts:653-658 |
| 14 | seeder.remapToEmbeddingCoordinates() | server/index.ts:669 |
| 15 | initializeSelfAwareness() | server/index.ts:689 |
| 16 | restoreBasinsFromDB() | server/index.ts:705 |
| 17 | restoreDevelopmentalStateFromDB() | server/index.ts:709 |
| 18 | initializeCSN1() | server/index.ts:731 |
| 19 | initCSN2() + startRegeneration() | server/index.ts:748-764 |
| 20 | autoSaveBasins() | server/index.ts:774 |
| 21 | runStartupHealthCheck() (2s delay) | server/index.ts:783 |
| 22 | serveStatic(app) or setupVite() | server/index.ts:808-812 |
| 23 | httpServer.listen(port, "0.0.0.0") | server/index.ts:824 |
| 24 | fork(workerPath) (3s delay) | server/index.ts:858 |

---

## 3. Route Registration

server/routes.ts (9541 lines) -- 200+ endpoints.

### Router Mounts

| Mount | Router | Source |
|-------|--------|--------|
| /api/pap | papRouter | server/biollm/pap/pap-routes.ts |
| /api/sx1 | sx1Router | server/biollm/sx1/sx1-routes.ts |
| /api/introspection | introspectionRouter | server/biollm/csn1/introspection/introspection-routes.ts |
| /api/learning | learningRoutes | server/routes/learning-routes.ts |
| /api/poggio | poggioRouter | server/routes/poggio-routes.ts |
| /api/emergence | emergenceRouter | server/routes/emergence.ts |
| /api/reflective | reflectiveRouter | server/biollm/processing/reflective-routes.ts |
| /api/audit | auditRouter | server/audit/audit-routes.ts |

### Key Standalone Endpoints

- GET /api/heartbeat/health -- organism health
- GET /api/trajectory/stats -- trajectory recorder stats + DFT
- GET /api/connectome/status -- connectome ensemble state
- GET /api/mode/status -- mode layer state
- GET /api/chromatin/unfold-stats -- chromatin statistics
- GET /api/grid/stats, GET /api/grid/basins, POST /api/grid/query
- GET /api/bridge/status, POST /api/bridge/receive
- GET /api/counsel/status -- Counsel VM state

---

## 4. Primary Execution Pathways

### External Query
```
POST /api/grid/query -> SemanticTowerGrid.processQuery()
  -> OrbitalNavigator.evolveTrajectory() [reads live effectiveMass]
  -> ProbabilityFieldEngine.processQueryAsync()
  -> basin capture/orbit/escape classification
```

### Reflective Processing
```
POST /api/reflective/process -> processReflectiveQuery()
  -> evaluateAllGates() [fail-closed on CRITICAL]
  -> computeEnsembleMetaScores()
  -> ProbabilityFieldEngine.processQuery() [dual voice]
  -> ReflectiveLoop.process()
```

### Heartbeat Tick (10Hz)
```
OrganismHeartbeat.pulse() [every 100ms]
  -> evolveLorenz(), decayFatigue(), applyBasinDrift()
  -> processLearningTick(), processSocraticTrainingTick()
  -> processPollinationTick(), processGeologicalShiftTick()
  -> emitCheckpoint(), witnessHeartbeatState()
```

### Trajectory Persistence
```
recordTrajectory() [trajectory-recorder.ts]
  -> Forward: Q routes to A
  -> computeReturnPass(A.vec16d, modeGains) [i-Rotation]
  -> deltaBA, phase angles, converged
  -> Buffer -> flush to organism_trajectories
```

---

## 5. File Existence: 37/39 Verified

2 files relocated (not missing):
- connectome-regions: server/biollm/organism/mode-layer/connectome-registry.ts
- connectome-ensemble: server/biollm/organism/mode-layer/ensemble-engine.ts

---

## 6. Potential Dead Zones

| Directory | Concern |
|-----------|---------|
| server/biollm/evolution/ | Not imported in boot sequence |
| server/biollm/physics/curvature/ | May be legacy |
| server/biollm/self/ | Unclear invocation path |
| server/biollm/csn3/ | Not imported in boot sequence |
| server/biollm/ingress/ | Unclear if active |

---

## 7. Database Tables (shared/schema.ts)

| Table | Purpose |
|-------|---------|
| training_sessions | Training session records |
| generations | Generation records with fitness |
| dialogue_corpus | Dialogue corpus metadata |
| dialogue_turns | Individual dialogue turns |
| emergence_basins | Persisted basins with fitness ledger |
| emergence_events | Event log |
| telemetry_snapshots | Periodic health snapshots |
| canary_results | Canary test results |
| query_traces | Query routing traces |
| worm_receipts | WORM audit trail |
| qfs_events | Query Failure Signal events |
| developmental_state | Single-row organism state |
| organism_trajectories | Q->A->B trajectory records with phase angles |
