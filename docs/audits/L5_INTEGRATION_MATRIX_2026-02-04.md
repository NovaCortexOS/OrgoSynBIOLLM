# L5 INTEGRATION MATRIX
## Call-Sites, Invocation Proof, Runtime Traces
## Audit Date: 2026-02-04T17:38:00Z

---

## BOOT SEQUENCE INVOCATION CHAIN

```
server/index.ts:236 (IIFE)
  ├─ initializeConstitutionalSubstrate() [L240]
  │   ├─ preCognitiveBootstrapGate(bootContext) [L226]
  │   └─ markGatePassed() [L227]
  │
  ├─ storage.markOrphanedSessionsAsStalled() [L256]
  │
  ├─ ensureGenesis() [L267] → WORM chain anchor
  │
  ├─ initializeSX1() [L277] → Proprioceptive witness
  │
  ├─ initializeGastricSystem() [L293] → Knowledge digestion
  │
  ├─ registerRoutes(httpServer, app) [L299]
  │
  ├─ startGlobalHeartbeat() [L302] ← P1 FIX APPLIED
  │
  └─ doListen() [L328] → Server port binding
```

---

## HEARTBEAT INVOCATION CHAIN

```
organism-heartbeat.ts:1234 startGlobalHeartbeat()
  └─ getOrganismHeartbeat().start() [L1235]
      └─ OrganismHeartbeat.start() [L162]
          └─ setInterval(pulse, 100ms) [L173]
              └─ pulse() [L243] — 10Hz loop
                  ├─ evolveLorenz() [L252]
                  ├─ decayFatigueContinuously() [L255]
                  ├─ applyBasinDrift() [L259]
                  ├─ accumulateSleepPressure() [L263]
                  ├─ decayPressureField() [L269]
                  ├─ processRiverArticle() [L275]
                  ├─ processLearningTick() [L279]
                  ├─ processSocraticTrainingTick() [L285]
                  ├─ processSocraticControllerTick() [L289]
                  ├─ processPollinationTick() [L294]
                  ├─ processGeologicalShiftTick() [L298]
                  ├─ processArborizationTick() [L304]
                  ├─ emitCheckpoint() [L309]
                  ├─ updateTelemetry() [L313]
                  ├─ broadcastDMNActivity() [L319]
                  └─ witnessHeartbeatState() [L325]
```

---

## SOCRATIC WIRING CALL GRAPH

```
socratic-wiring.ts:228 initializeSocraticDialogue()
  │
  ├─ initializeSocraticEngine(config) [L285]
  │
  └─ engine.wire({...}) [L288]
      ├─ processQuery → processQueryThroughPipeline() [L60]
      │   └─ processReflectiveQuery({...}) [L95]
      │       ├─ Gravitational routing
      │       ├─ Probability field creation
      │       ├─ Reflector shaping
      │       ├─ Field collapse
      │       ├─ Hebbian learning
      │       └─ Arborization check
      │
      ├─ getSelfAwarenessStatus() [L165]
      │   └─ getSelfAwarenessEngine().getSelfCoherence()
      │
      └─ getProbabilityFieldStats() [L192]
          └─ getProbabilityFieldEngine().getStats()
```

---

## LEARNING LOOP WIRING (13 Dependencies)

```
socratic-wiring.ts:343 wireLearningLoop()
  │
  └─ loop.wire({...}) [L362]
      │
      ├─ conductDialogue [L364]
      │   └─ socraticEngine.conductDialogue(thesis)
      │
      ├─ updateHebbianWeight [L370]
      │   ├─ setCorridorTick(currentTick)
      │   ├─ updateCorridorWeight(basinA, basinB, delta, tick)
      │   └─ saveCorridorWeights()
      │
      ├─ emitLearningEvent [L379]
      │   └─ writeWORMReceiptAsync(type, data, tick)
      │
      ├─ accelerateConvergence [L388]
      │   └─ selfAwarenessEngine.strengthenMutualAttraction(boost)
      │
      ├─ getBasinList [L397]
      │   └─ basinEngine.getAllBasins()
      │
      ├─ getSelfStatus [L406]
      │   └─ selfAwarenessEngine.getStatus()
      │
      ├─ getFieldStats [L416]
      │   └─ getProbabilityFieldStats()
      │
      ├─ persistState [L421]
      │   └─ fs.writeFileSync('data/learning/socratic-loop-state.json')
      │
      ├─ checkATP [L440]
      │   └─ atpStore.getBalance() >= cost
      │
      ├─ spendATP [L450]
      │   └─ atpStore.debit(cost)
      │
      ├─ getCorridorWeight [L455]
      │   └─ getCorridorWeight(basinA, basinB, tick)
      │
      ├─ getBasinCenter [L460]
      │   └─ basinEngine.getBasin(id).center
      │
      └─ expressionController [L472]
          └─ getExpressionController()
```

---

## PAP ROUTES INVOCATION

```
server/biollm/pap/pap-routes.ts:papRouter
  │
  └─ GET /api/pap/percept [L25]
      └─ perceptEmitter.emit() [L30]
          ├─ getHeartbeatState()
          ├─ getSomaticState()
          ├─ getTelemetry()
          ├─ getRegions()
          ├─ getWORMChainHead()
          └─ getL5Observers()
```

**Runtime Proof**:
```json
GET /api/pap/percept 200 in 12ms
{
  "tick": 1,
  "timestamp": 1770226724597,
  "stateHash": "1fe3e948",
  "receiptChainHead": "genesis",
  "telemetry": {...},
  "somaticState": {...}
}
```

---

## WORM CHAIN INVOCATION

```
server/biollm/memory/worm/worm-service.ts
  │
  ├─ ensureGenesis() [L50] — Called at boot
  │   └─ appendReceipt('GENESIS', {...})
  │
  ├─ writeWORMReceiptAsync(type, data, tick) [L80]
  │   └─ appendReceipt(type, {data, tick, timestamp})
  │
  └─ appendReceipt(type, payload) [L100]
      ├─ computeHash(prevHash + JSON.stringify(payload))
      ├─ chain.push({type, payload, hash, prevHash})
      └─ persistToFile()
```

**Runtime Proof**:
```log
[WORM] Appended receipt: SYMBIOSIS_CONSTITUTION_ANCHORED
[WORM] Appended receipt: CONSTITUTIONAL_DRIFT
[WORM-DB] Genesis already exists: a832065ede439f5f...
```

---

## COGITO↔ERGO_SUM RECURSIVE BONDING

```
server/biollm/learning/recursive-bonding.ts
  │
  └─ strengthenRecursiveBonds() [called every 3 ticks]
      ├─ getBasinDistance(COGITO, ERGO_SUM)
      ├─ applyMutualAttraction(factor)
      └─ checkForBridgeBasins()
```

**Runtime Proof (Convergence Sequence)**:
```log
distance = 0.9505 → 0.9315 → 0.9129 → 0.8946 → 0.8768
→ 0.6608 → 0.6475 → 0.6346 → 0.6219 → 0.6095
→ 0.5973 → 0.5853 → 0.5736 → 0.5622 → 0.5509
→ 0.5399 → 0.5291 → 0.5185 → 0.5081 → 0.4980 → 0.4880
```

**Convergence Rate**: 48.7% distance reduction in ~30 seconds

---

## PLASTICITY GATE INVOCATION

```
server/biollm/constitutional/plasticity-gate.ts
  │
  └─ evaluatePlasticity(action, context) [L50]
      ├─ computePlasticityScore(context)
      ├─ checkEpochBudget(action)
      ├─ checkCooldown()
      └─ writeWORMReceipt('CONSTITUTIONAL_DRIFT')
```

**Runtime Proof**:
```log
[PLASTICITY] BASIN_CREATE: ALLOWED - Plasticity allowed (score: 89.1%)
[PLASTICITY GATE] Basin basin_seed_1_1770226673966 approved (plasticity: 89.1%)
[EPOCH BUDGET] BASIN_CREATE recorded (epoch 20488, total mutations: 1)
```

---

## L5 ORBITAL PROPAGATION

```
server/biollm/processing/orbital-propagation.ts
  │
  └─ propagateWave(query, entryDirection) [L100]
      ├─ getEntryTower(query, direction)
      ├─ for step in 1..maxSteps:
      │   ├─ computeGravitationalPull(currentTower)
      │   ├─ computeKuramoroPhaseSync(neighbors)
      │   └─ updateEnergy(step)
      └─ return {orbit, steps, energyLoss, captured}
```

**Runtime Proof**:
```log
[SemanticTowerGrid] L5 Orbital: 8 steps, orbit=ORBIT, energy_loss=1.95, captured=none
[SemanticTowerGrid] L5 Orbital: 8 steps, orbit=ORBIT, energy_loss=2.67, captured=none
[SemanticTowerGrid] L5 Orbital: 8 steps, orbit=ORBIT, energy_loss=2.34, captured=none
```

---

## INTRA-LEARNING INVOCATION

```
server/biollm/sx1/intra-learning-bridge.ts
  │
  └─ processThoughtForLearning(dmnPacket, somaticState) [L30]
      ├─ routeThroughManifold(thought)
      ├─ computeConfidence(result)
      ├─ if confidence > 0.7: REINFORCE
      ├─ elif confidence < 0.3: CANDIDATE_PROPOSAL
      └─ else: NO_MATCH
```

**Runtime Proof**:
```log
[INTRA-LEARN] DMN→Learning: "Mapping nearby basins......" → conf=0% → NO_MATCH
[INTRA-LEARN] DMN→Learning: "Following associative trails....." → conf=93% → REINFORCE
[INTRA-LEARN/CLUSTER] Proposing candidate basin at (127, 127, 127) with 5 failures
```

---

## ROUTE REGISTRATION MATRIX

| Route | Handler | File | Line | Status |
|-------|---------|------|------|--------|
| `GET /api/pap/percept` | papRouter | pap-routes.ts | 25 | ✅ PROVEN |
| `GET /api/heartbeat/health` | heartbeatHandler | routes.ts | 8495 | ✅ PROVEN |
| `POST /api/reflective/process` | reflectiveRouter | routes.ts | ~2000 | ✅ WIRED |
| `GET /api/ingest/*` | ingestRouter | learning/ingest.ts | - | ✅ REGISTERED |
| `GET /api/librarian/*` | librarianRouter | librarian/routes.ts | - | ✅ REGISTERED |
| `GET /api/basin/stats` | - | - | - | ❌ MISSING |
| `GET /api/worm/recent` | - | - | - | ❌ MISSING |

---

*Generated by L5 Integration Analysis*
