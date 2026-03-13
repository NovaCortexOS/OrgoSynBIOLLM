# L5 Integration Matrix — PHA(5555)BIOLLM(5)

**Date**: 2026-01-29

---

## Module Connectivity Matrix

### Core → Subsystem Connections

| From | To | Connection Type | Evidence |
|------|-----|-----------------|----------|
| `index.ts` | `routes.ts` | registerRoutes() | Line 259 |
| `index.ts` | `constitutional/gate` | preCognitiveBootstrapGate() | Line 200 |
| `index.ts` | `memory/worm` | ensureGenesis() | Line 236 |
| `index.ts` | `sx1` | initializeSX1() | Line 247 |
| `routes.ts` | `sx1/sx1-routes` | app.use('/api/sx1') | Line 39 |
| `routes.ts` | `pap/pap-routes` | PAP endpoints | Imported |
| `heartbeat` | `sx1-feedback` | getLastSomaticState() | Line 66 |
| `heartbeat` | `dmn-broadcaster` | generateDMNActivity() | Line 65 |
| `heartbeat` | `sx1/witness` | createWitnessReceipt() | Line 67 |
| `percept-emitter` | `sx1-telemetry-bridge` | processTelemetryForSX1() | Line ~562 |
| `motor-handler` | `sx1-motor-integration` | injectProprioception() | Line 70 |
| `motor-handler` | `sx1-motor-integration` | handleAutonomicAction() | Line 71 |

---

## Chromosome → Module Mapping

| CHR | ATLAS Contract | Runtime Module | Call Evidence |
|-----|----------------|----------------|---------------|
| CHR1 | Metabolism | `csn2/atp/manager.ts` | ATP ops |
| CHR2 | Navigation | `organism/navigation/` | Geodesic routing |
| CHR3 | Memory | `memory/worm/worm-service.ts` | emitReceipt() |
| CHR4 | Constitution | `constitutional/gate/bootstrap-gate.ts` | preCognitiveBootstrapGate() |
| CHR5 | Reproduction | `evolution/reproduction.ts` | Genetic crossover |
| CHR6 | Repair | `csn2/mutl/coordinator.ts` | Mutation repair |
| CHR7 | Communication | `csn3/emitter/broadcaster.ts` | Event broadcast |
| CHR8 | Integrity | `csn1/integrity/service.ts` | Hash verification |
| CHR9 | Sensory | `sx1/proprioceptive-nerve.ts` | sampleProprioception() |
| CHR10 | Motor | `pap/motor-handler.ts` | handleSubmitQuery() |
| CHR11 | Temporal | `organism/temporal/tick-clock.ts` | Tick management |
| CHR12 | Spatial | `organism/chr12/geodesic-engine.ts` | Geodesic computation |

---

## SSE Stream Matrix

| Stream | Producer | Consumer | Data Type |
|--------|----------|----------|-----------|
| `/api/dmn/stream` | `dmn-broadcaster.ts` | `useDMNStream.ts` | DMNActivityPacket |
| `/api/pap/percept` | `percept-emitter.ts` | `usePAPStream.ts` | PerceptPacket |
| `/api/autonomous-training/stream` | `training_sse.ts` | `AutonomousTrainingDashboard` | TrainingUpdate |
| `/api/sx1/witness/stream` | `sx1-routes.ts` | (not consumed) | WitnessReceipt |

---

## WORM Receipt Flow

```
Query → motor-handler.ts
         ↓
    grid.processQuery()
         ↓
    crystallizeThought()
         ↓
    buildReceipt() → worm-service.ts
         ↓
    emitReceipt() → chain.push()
         ↓
    WORM chain persisted
```

---

## SX1 Data Flow

```
heartbeat (10Hz)
    │
    ├── percept-emitter.ts
    │       │
    │       └── processTelemetryForSX1()
    │               │
    │               └── buildSomaticState()
    │                       │
    │                       └── lastSomaticState = state
    │
    └── organism-heartbeat.ts
            │
            ├── getLastSomaticState()
            │
            ├── generateDMNActivity()
            │       │
            │       └── broadcastDMN() → SSE clients
            │
            └── witnessHeartbeatState() (every 10 ticks)
                    │
                    └── createWitnessReceipt()
```

---

## UI Component Dependencies

| Component | Hooks Used | Data Source |
|-----------|------------|-------------|
| CognitionOverlay | useDMNStream, useMotorCommands | DMN stream, PAP |
| ThoughtStream | (props from parent) | DMNActivityPacket[] |
| CognitiveHUD | (props from parent) | SomaticState |
| SomaticHalo | (props from parent) | stress, coherence |
| ManifoldCanvas | usePAPStream | PerceptPacket |
| TelemetryDashboard | use-telemetry | Various telemetry |

---

## Integration Health

| Integration | Status | Evidence |
|-------------|--------|----------|
| SX1 → Heartbeat | ✅ | witnessHeartbeatState() called |
| DMN → SSE | ✅ | broadcastDMN() active |
| Motor → SX1 | ✅ | injectProprioception() imported |
| WORM → Memory | ✅ | emitReceipt() chain |
| UI → SSE | ✅ | useDMNStream connected |
| Compile | ❌ | 6 TypeScript errors |
