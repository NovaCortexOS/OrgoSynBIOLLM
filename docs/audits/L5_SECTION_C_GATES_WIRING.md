# L5 Section C3: Gate System Minimal Wiring

**Date**: 2026-02-04  
**Status**: COMPLETE  
**Directive**: V4 Section C3 - Wire gates minimally (insert evaluateAllGates into routing pipeline)

---

## Overview

This document provides evidence of C3 completion: inserting M0 gate evaluation into the query routing pipeline with fail-closed behavior on CRITICAL/AGONY severity violations.

---

## 1. Gate Evaluation Integration

### 1.1 Entry Point: motor-handler.ts

Gate evaluation is inserted at the beginning of query processing, after sovereignty checks but before Trinity architecture processing.

**File**: `server/biollm/pap/motor-handler.ts`

```typescript
// V4 C3: M0 GATE EVALUATION - FAIL-CLOSED ON CRITICAL
const tick = Date.now();
const gateMetrics = this.buildGateMetrics();
const gateEvaluation = evaluateAllGates(gateMetrics, tick, tick);

// Record gate evaluation for subsystem tracking (SystemTruthFrame)
const hasCriticalFailure = gateEvaluation.maxSeverity === GateSeverity.CRITICAL || 
                            gateEvaluation.maxSeverity === GateSeverity.AGONY;
recordGateEvaluation(hasCriticalFailure);
```

### 1.2 buildGateMetrics() Implementation

Collects organism state from multiple subsystems:

| Metric | Source | Notes |
|--------|--------|-------|
| `coherence` | `SelfAwarenessEngine.getSelfCoherence()` | 0-1 normalized |
| `atp` / `atpMax` | `getATPStatus()` | CSN2 metabolic system |
| `activePolicyFlags` | `PolicyFlagRegistry.getActiveFlags()` | Count of raised flags |
| `tension` | `somaticState.stress` | From SX1 feedback |
| `selectionEntropy` | `somaticState.entropy` | Basin selection diversity |
| `competingBasins` | `somaticState.candidateCount` | Basin competition count |

---

## 2. Fail-Closed Behavior

### 2.1 CRITICAL/AGONY Detection

```typescript
if (hasCriticalFailure) {
  // Return fail-closed receipt - organism cannot process query
  return this.emitter.emitReceipt('MOTOR_COMMAND', 'gate_fail_closed', {
    query,
    gateEvaluation: {
      passCount: gateEvaluation.passCount,
      failCount: gateEvaluation.failCount,
      maxSeverity: gateEvaluation.maxSeverity,
      failedGates: gateEvaluation.gates
        .filter(g => g.status === GateStatus.FAIL)
        .map(g => ({ gate: g.gate, severity: g.severity, message: g.message })),
    },
    routingStatus: 'GATE_BLOCKED',
    crystallizedOutput: `[System Protected] The organism has detected a ${gateEvaluation.maxSeverity} condition...`,
  }, 'SYSTEM');
}
```

### 2.2 Severity Hierarchy

| Severity | Ring | Action |
|----------|------|--------|
| AGONY | RING_0 | **FAIL-CLOSED** - Human escalation required |
| CRITICAL | RING_1 | **FAIL-CLOSED** - Immediate attention required |
| ERROR | RING_2 | Logged, query proceeds |
| WARNING | RING_3 | Logged, query proceeds |
| INFO | - | Informational only |

---

## 3. Subsystem Tracking Integration

Gate evaluation activity is recorded via `recordGateEvaluation()` for the SystemTruthFrame overlay:

**File**: `server/biollm/pap/subsystem-tracker.ts`

```typescript
recordGateEvaluation(hadCriticalFailure: boolean = false): void {
  this.status.gatesActive = true;
  this.status.lastGateEvaluation = Date.now();
  if (hadCriticalFailure) {
    this.status.criticalGateFailures++;
  }
}
```

This allows the UI to display:
- Whether gates are active
- Last evaluation timestamp
- Critical failure count

---

## 4. Gate Activity UI Panel

### 4.1 Component

**File**: `client/src/components/ui/gate-activity-panel.tsx`

Features:
- Pass/fail counters with color coding
- Severity badges (CRITICAL/AGONY animate)
- Expandable gate grid showing all 10 M0 gates
- Critical violation alert section
- Timestamp display

### 4.2 API Endpoint

**Endpoint**: `GET /api/introspection/gates/evaluate`

Returns real-time gate evaluation with current organism metrics:

```json
{
  "success": true,
  "evaluation": {
    "gates": [...],
    "allPassed": boolean,
    "passCount": number,
    "failCount": number,
    "unknownCount": number,
    "maxSeverity": "INFO" | "WARNING" | "ERROR" | "CRITICAL" | "AGONY",
    "timestamp": number,
    "tick": number
  },
  "metrics": {...}
}
```

---

## 5. M0 Gates Evaluated

| Gate | Purpose | Ring |
|------|---------|------|
| DEFORMATION | Geometric strain | RING_1 |
| COHERENCE | State consistency | RING_0 |
| TENSION | Semantic pressure | RING_2 |
| MEMORY | Condensation integrity | RING_1 |
| EXECUTION | Metabolic bounds (ATP) | RING_2 |
| GOVERNANCE | Policy compliance | RING_0 |
| CHANNEL_CAPACITY | Bandwidth limits | RING_2 |
| ARBITRATION | Multi-basin conflict | RING_3 |
| SELECTION_BALANCE | Choice fairness | RING_3 |
| PHASE_TRANSITION | State change safety | RING_1 |

---

## 6. Evidence of Completion

### 6.1 Files Modified

1. `server/biollm/pap/motor-handler.ts`
   - Added gate evaluation imports
   - Added `buildGateMetrics()` method
   - Inserted gate evaluation in `handleSubmitQuery()`
   - Implemented fail-closed on CRITICAL/AGONY

2. `server/biollm/csn1/introspection/introspection-routes.ts`
   - Added `/api/introspection/gates/evaluate` endpoint

### 6.2 Files Created

1. `client/src/components/ui/gate-activity-panel.tsx`
   - React component for gate status display

---

## 7. Verification Steps

1. **Query Routing Test**:
   ```bash
   # Send a test query - gates should evaluate before processing
   curl -X POST /api/pap/motor -d '{"type":"SUBMIT_QUERY","payload":{"query":"test"}}'
   # Console should show: [BioLLM/GATES] M0 Evaluation: X/10 passed...
   ```

2. **Gate Activity API**:
   ```bash
   curl /api/introspection/gates/evaluate
   # Returns current gate evaluation state
   ```

3. **Fail-Closed Test**:
   - Induce CRITICAL state (deplete ATP, violate governance)
   - Queries should return `routingStatus: 'GATE_BLOCKED'`

---

## 8. L5 Compliance

- **Observer-only**: Gates evaluate and report, never mutate state
- **Fail-closed**: CRITICAL/AGONY blocks query, doesn't crash system
- **Audit trail**: Gate evaluations logged via console and WORM receipts
- **Determinism**: Evaluation uses passed-in tick timestamp

---

**V4 C3 COMPLETE** ✓
