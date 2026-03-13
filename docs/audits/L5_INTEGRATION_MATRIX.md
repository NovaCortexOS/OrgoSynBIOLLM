# L5 INTEGRATION MATRIX — BioLLM
## Audit Date: 2026-02-18

---

## Methodology

Each chain traced from definition to consumer with exact file:line citations.
No trust in comments or commit messages -- only import chains and call sites.

---

## Chain 1: Ensemble -> Meta Score

| Link | Symbol | File:Line | Evidence |
|------|--------|-----------|----------|
| Definition | computeEnsembleMetaScores() | server/biollm/processing/ensemble-meta-score.ts:205 | Returns Map<string, number> |
| Import | import { computeEnsembleMetaScores } | server/biollm/processing/reflective-routes.ts:15 | Static import |
| Call | metaScores = computeEnsembleMetaScores(validBasins) | server/biollm/processing/reflective-routes.ts:593 | Inside routeToBasins() |
| Extract | metaBasinScore = metaScores.get(basin.id) ?? 0 | server/biollm/processing/reflective-routes.ts:623 | Per-basin extraction |
| Pass | scoredBasins includes metaBasinScore | server/biollm/processing/reflective-routes.ts:648 | Array element |
| Consume | probabilityEngine.processQuery(scoredBasins) | server/biollm/processing/reflective-routes.ts:709 | Passed to field |
| Use | (b.metaBasinScore or 0) * weights.meta | server/biollm/processing/probability-field.ts:217 | Logit computation |

**VERDICT: CLOSED**

---

## Chain 2: Gates Binding (Fail-Closed)

| Link | Symbol | File:Line | Evidence |
|------|--------|-----------|----------|
| Definition | evaluateAllGates() | server/biollm/csn1/gates/gate-evaluators.ts:529 | Returns M0EvaluationResult |
| Import | import { evaluateAllGates } | server/biollm/processing/reflective-routes.ts:17 | Static import |
| Import | import { GateSeverity } | server/biollm/processing/reflective-routes.ts:18 | Severity enum |
| Call | gateEvaluation = evaluateAllGates(gateMetrics, tick, tick) | server/biollm/processing/reflective-routes.ts:292 | Inside processReflectiveQuery() |
| Check | hasCriticalFailure = maxSeverity === CRITICAL or AGONY | server/biollm/processing/reflective-routes.ts:295-296 | Boolean check |
| Block | if (hasCriticalFailure) return GATE_BLOCKED | server/biollm/processing/reflective-routes.ts:304-339 | Early return |
| HTTP | 503 Service Unavailable on GATE_BLOCKED | server/biollm/processing/reflective-routes.ts:144-153 | Fail-closed response |

**VERDICT: CLOSED**

---

## Chain 3: Trajectory Q->A->B

| Link | Symbol | File:Line | Evidence |
|------|--------|-----------|----------|
| Definition | recordTrajectory(entry) | server/biollm/processing/trajectory-recorder.ts:168 | Accepts TrajectoryEntry |
| Return pass | computeReturnPass(winnerId, vec16d, allBasins, modeGains) | server/biollm/processing/trajectory-recorder.ts:98 | Returns ReturnPassResult with B |
| Call return | computeReturnPass() called inside recordTrajectory() | server/biollm/processing/trajectory-recorder.ts:199-201 | Produces B |
| DB insert | db.insert(organismTrajectories).values(batch) | server/biollm/processing/trajectory-recorder.ts:330 | Includes returnWinnerBasinId, deltaBA |
| Call site 1 | recordTrajectory() from introspective-cycling | server/biollm/learning/introspective-cycling.ts:351 | With phase info |
| Call site 2 | recordTrajectory() from intra-learning-bridge | server/biollm/sx1/intra-learning-bridge.ts:1112 | DMN source, no phase |

**VERDICT: CLOSED**

---

## Chain 4: i-Rotation

| Link | Symbol | File:Line | Evidence |
|------|--------|-----------|----------|
| Phase map | PHASE_ROTATION (THESIS->ELENCHUS->APORIA->...) | server/biollm/genetics/socratic-phase-regimes.ts:20-26 | 5-phase rotation |
| Mode gains | getReturnPassModeGains(forwardPhase) | server/biollm/genetics/socratic-phase-regimes.ts:40-44 | Returns ModeGainVector |
| Call | getReturnPassModeGains(entry.phase) | server/biollm/processing/trajectory-recorder.ts:194-196 | Conditional on phase |
| Pass | returnModeGains passed to computeReturnPass() | server/biollm/processing/trajectory-recorder.ts:200 | 4th argument |
| Use | score = rbfScore * (1 + modeBoost * 0.3) | server/biollm/processing/trajectory-recorder.ts:118-121 | Mode-modulated scoring |

**VERDICT: CLOSED** (conditional: only when entry.phase is provided)

---

## Chain 5: Live effectiveMass

| Link | Symbol | File:Line | Evidence |
|------|--------|-----------|----------|
| Definition | effectiveMass on NeuralBasin | server/biollm/organism/basin/neural-basin.ts:112 | Interface field |
| Growth | basin.effectiveMass += 0.01 (capped at 50.0) | server/biollm/organism/basin/neural-basin.ts:299 | In activateBasin() |
| Live read | basinEngine = getGlobalBasinEngine() | server/biollm/organism/cube/semantic-tower-grid.ts:859 | Engine reference |
| Live lookup | liveBasin = basinEngine.getBasin(id) | server/biollm/organism/cube/semantic-tower-grid.ts:863 | Live mass |
| Fallback | baseMass = liveBasin.effectiveMass or stale | server/biollm/organism/cube/semantic-tower-grid.ts:864 | Graceful degradation |
| Fatigue | effectiveMass = fatigueTracker.getEffectiveMass(id, baseMass) | server/biollm/organism/cube/semantic-tower-grid.ts:865 | LTD modulation |
| Orbital | basinAttractors[].mass = baseMass | server/biollm/organism/cube/semantic-tower-grid.ts:869 | Passed to navigator |

**VERDICT: CLOSED**

---

## Chain 6: Coherence Propagation

| Link | Symbol | File:Line | Evidence |
|------|--------|-----------|----------|
| State | selfCoherence: number = 0.5 | server/biollm/learning/self-awareness.ts:218 | Initialized |
| Update method | updateCoherenceFromDialogue() | server/biollm/learning/self-awareness.ts:658-741 | V4 C2 method |
| Socratic call | selfEngine.updateCoherenceFromDialogue({tightening, jsd, ...}) | server/biollm/learning/socratic-dialogue-engine.ts:921-937 | After dialogue |
| Introspective | selfCoherence += coherenceContribution | server/biollm/learning/self-awareness.ts:460 | processIntrospectiveQuery() |
| Decay | selfCoherence -= decay | server/biollm/learning/self-awareness.ts:640 | decayCoherence() |
| API | engine.getSelfCoherence() | server/routes/learning-routes.ts:232 | GET /api/learning/self-awareness/status |

**VERDICT: CLOSED**

---

## Chain 7: Heartbeat Tick Cycle

| Link | Symbol | File:Line | Evidence |
|------|--------|-----------|----------|
| Definition | startGlobalHeartbeat() | server/biollm/organism/heartbeat/organism-heartbeat.ts:1553 | Exported function |
| Boot call | startGlobalHeartbeat() | server/index.ts:616 | Dynamic import + call |
| Interval | setInterval(pulse, HEARTBEAT_INTERVAL_MS) | server/biollm/organism/heartbeat/organism-heartbeat.ts:171-186 | 10Hz loop |
| Subsystems | 24+ subsystem ticks in pulse() | server/biollm/organism/heartbeat/organism-heartbeat.ts:263-396 | Full list below |

### Subsystem Ticks in pulse()

| Line | Subsystem | Interval |
|------|-----------|----------|
| 276 | Trajectory Buffer | Every tick |
| 279 | Lorenz Evolution | Every tick |
| 282 | Fatigue Decay | Every tick |
| 286 | Basin Drift | Every tick |
| 290 | Sleep Pressure | Every tick |
| 293 | Consolidation Check | Every tick |
| 302 | River Processing | RIVER_PROCESS_INTERVAL |
| 307 | Learning Loop | Every tick |
| 312 | Socratic Training | Every tick |
| 317 | Socratic Controller | SOCRATIC_CONTROLLER_INTERVAL |
| 321 | Pollination | Every tick |
| 325 | Geological Shift | GEOLOGICAL_CHECK_INTERVAL |
| 331 | Arborization | Every 50 ticks |
| 337 | Bilateral Bridge | Every 50 ticks |
| 343 | Genetic Expression | Every 100 ticks |
| 355 | Immune Disposal | Every 200 ticks |
| 361 | Counsel Diagnostics | Every 100 ticks |
| 366 | Counsel VM | Every tick |
| 369 | WORM Checkpoint | CHECKPOINT_INTERVAL_TICKS |
| 375 | Developmental Checkpoint | Every 500 ticks |
| 382 | Telemetry Update | Every tick |
| 388 | DMN Broadcast | Every 3 ticks |
| 393 | SX1 Witness | Every 10 ticks |

**VERDICT: CLOSED**

---

## Summary

| Chain | Status | Notes |
|-------|--------|-------|
| 1. Ensemble -> Meta Score | CLOSED | Flows through to probability field logit |
| 2. Gates Binding | CLOSED | Fail-closed on CRITICAL/AGONY -> 503 |
| 3. Trajectory Q->A->B | CLOSED | Return pass produces B, persists to DB |
| 4. i-Rotation | CLOSED | Conditional on phase; mode-modulated return pass |
| 5. Live effectiveMass | CLOSED | Reads from live BasinFormationEngine |
| 6. Coherence Propagation | CLOSED | Socratic -> SelfAwareness -> API |
| 7. Heartbeat | CLOSED | 24+ subsystem ticks at 10Hz |

All 7 critical integration chains verified CLOSED with file:line evidence.
