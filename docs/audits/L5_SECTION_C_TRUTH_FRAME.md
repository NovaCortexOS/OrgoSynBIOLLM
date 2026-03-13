# L5 Section C: System Truth Frame Implementation

**Audit Date**: 2026-02-04
**Directive**: V4 C0 - Create a single "System Truth Frame" schema

## Overview

The System Truth Frame provides operator-grade truth metadata for all physiological streams.
This is the canonical schema that the UI overlay consumes to display live system state.

## Schema Definition

### SystemTruthFrame Interface

```typescript
interface SystemTruthFrame {
  tickId: number;           // Current organism tick (monotonic)
  timestamp: number;        // Frame timestamp (epoch ms)
  stateHash: string;        // Hash of canonical state snapshot
  receiptChainHead: string; // Head of WORM receipt chain
  chainIndex: number;       // Position in WORM chain (0 = genesis)
  deltaMs: number;          // Time since last frame (ms)
  subsystems: SubsystemStatus;
  truthQuality: 'FULL' | 'DEGRADED' | 'OFFLINE';
}
```

### SubsystemStatus Interface

```typescript
interface SubsystemStatus {
  gatesActive: boolean;           // evaluateAllGates() being called
  ensembleActive: boolean;        // metaBasinScore computed
  socraticV2Active: boolean;      // Old controller (deprecated)
  socraticV3Active: boolean;      // New engine (canonical)
  wormGenesis: boolean;           // Genesis block exists
  coherencePropagation: boolean;  // tightening → selfCoherence wired
  lastGateEvaluation: number;     // Timestamp (0 if never)
  lastEnsembleComputation: number;
  lastSocraticDialogue: number;
  criticalGateFailures: number;   // Count in current session
}
```

## Implementation Files

| File | Purpose |
|------|---------|
| `server/biollm/pap/pap-types.ts` | Type definitions |
| `server/biollm/pap/subsystem-tracker.ts` | Singleton status tracker |
| `server/biollm/pap/percept-emitter.ts` | Truth frame generation |
| `client/src/pap/pap-types.ts` | Client-side type definitions |
| `client/src/components/ui/truth-overlay.tsx` | UI overlay component |

## Truth Quality Logic

- **FULL**: All subsystems wired and active
- **DEGRADED**: Some subsystems inactive (gates, ensemble, coherence propagation)
- **OFFLINE**: WORM genesis missing

## Subsystem Registration

Components register activity via:

```typescript
import { recordGateEvaluation } from './pap/subsystem-tracker';
import { recordEnsembleComputation } from './pap/subsystem-tracker';
import { recordSocraticV3Dialogue } from './pap/subsystem-tracker';
import { recordCoherencePropagation } from './pap/subsystem-tracker';
```

## UI Overlay Features

1. **Collapsed Mode**: Minimal badge showing truth quality + tick
2. **Expanded Mode**: Full truth frame display
3. **Indicators**:
   - Green pulse: Active subsystem
   - Gray: Inactive subsystem
   - Orange: Deprecated subsystem (V2 Socratic)
   - Red pulse: Critical gate failures

## Verification

To verify the implementation:

1. Start the server: `npm run dev`
2. Open `/manifold` or `/introspection`
3. Check for TruthOverlay component in top-right
4. Verify subsystem indicators match actual activity

## Next Steps (V4 C1-C5)

- C1: Fix dual Socratic fracture (migrate UI to V3 engine)
- C2: Wire coherence propagation
- C3: Wire gates minimally
- C4: Wire ensemble meta score
- C5: DB/WORM genesis hardening
