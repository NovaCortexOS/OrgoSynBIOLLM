# L5 Evidence Gathering Summary

**Date**: 2026-02-04
**Status**: Evidence Collected - GAPS IDENTIFIED

---

## 1. Harness Report

**Endpoint**: `POST /api/audit/harness/run`
**File**: `docs/audits/L5_HARNESS_REPORT_EVIDENCE.json`

### Summary
| Category | Pass | Fail | Partial |
|----------|------|------|---------|
| P0 (Critical) | 0 | 0 | 3 |
| P1 (Governance) | 1 | 2 | 0 |
| P2 (Ensemble) | 0 | 2 | 0 |
| P3 (Performance) | 2 | 0 | 0 |
| **Total** | **3** | **4** | **3** |

### Probe Results
```
[P0] ◐ TOPOLOGY_IDENTITY: PARTIAL
[P0] ◐ TRUTH_FRAMES: PARTIAL  
[P0] ◐ WORM_CHAIN_INTEGRITY: PARTIAL (1012 breaks detected)
[P1] ✗ GATES_BINDING: FAIL
[P1] ✗ COHERENCE_CLOSED_LOOP: FAIL
[P1] ✓ HEARTBEAT_HEALTH: PASS
[P2] ✗ ENSEMBLE_META_SCORE: FAIL
[P2] ✗ ATP_SYSTEM: FAIL
[P3] ✓ DETERMINISM_REPLAY: PASS
[P3] ✓ LATENCY_BUDGET: PASS
```

---

## 2. Determinism Proof

### Self-Test (Synthetic Events)
**Endpoint**: `POST /api/audit/determinism/test`
**Result**: **PASS**

```json
{
  "deterministic": true,
  "proof": {
    "proven": true,
    "eventCount": 5,
    "originalSequenceHash": "875b347cc1dc2c313b63161fa3dbf876637534bd8f65ef0944d9dbba6acc09ee",
    "replaySequenceHash": "875b347cc1dc2c313b63161fa3dbf876637534bd8f65ef0944d9dbba6acc09ee",
    "stateHashesMatch": true,
    "winnersMatch": true,
    "receiptChainHeadsMatch": true
  }
}
```

### Two-Run Comparison
- Run 1 hash: `875b347cc1dc2c313b63161fa3dbf876637534bd8f65ef0944d9dbba6acc09ee`
- Run 2 hash: `875b347cc1dc2c313b63161fa3dbf876637534bd8f65ef0944d9dbba6acc09ee`
- **MATCH**: Identical sequences confirmed

---

## 3. Negative Control

**Endpoint**: `POST /api/audit/determinism/negative-control`
**Result**: **HARNESS VALIDATED**

```json
{
  "harnessValidated": true,
  "testResult": {
    "proven": false,
    "eventCount": 5,
    "mismatchCount": 3,
    "stateHashMatch": false,
    "receiptChainMatch": false,
    "perturbationType": "RANDOM_SCORE_INJECTION_AT_BASIN_MATCH"
  },
  "message": "NEGATIVE CONTROL PASSED: Harness correctly detected non-determinism (proven: false)"
}
```

**Interpretation**: The harness is a **REAL INSTRUMENT** - it correctly detects injected perturbations and returns `proven: false` when non-determinism is present.

---

## 4. Gate Failure Test

### Current Gate State
**Endpoint**: `GET /api/introspection/gates/evaluate`

```json
{
  "gates": [
    {"gate": "COHERENCE", "status": "FAIL", "severity": "AGONY", "message": "Coherence 0.000 below threshold 0.95"},
    {"gate": "SELECTION_BALANCE", "status": "FAIL", "severity": "WARNING"}
  ],
  "maxSeverity": "AGONY",
  "passCount": 5,
  "failCount": 2
}
```

### Fail-Closed Verification
**Test**: Send query while AGONY gate active
**Expected**: 503 Service Unavailable
**Actual**: **200 OK - Query processed normally**

```json
{
  "success": true,
  "queryId": "rpl_1770244205311_aad0rx",
  "synthesis": {"selectedBasinId": "ERGO_SUM_ROOT", "confidence": 0.3017}
}
```

### GAP IDENTIFIED: FAIL-CLOSED NOT ENFORCING

The gate evaluation shows AGONY severity, but queries are still being processed. The fail-closed mechanism in `/api/reflective/process` is **NOT WORKING**.

**Root Cause Investigation**:
- Gate evaluation code exists at lines 77-123 of `reflective-routes.ts`
- No `[REFLECTIVE/GATES]` logs appearing in server output
- Either the code is not executing or an error is being caught silently

---

## 5. Latency Report (Real Traffic)

**Endpoint**: `POST /api/audit/latency/stop`
**File**: `docs/audits/L5_SECTION_C_LATENCY.json`

```json
{
  "actionToAck": {
    "p50": 21,
    "p95": 34,
    "min": 18,
    "max": 34,
    "mean": 23.3,
    "sampleCount": 10
  },
  "budgetAssessment": {
    "actionAckWithinBudget": true,
    "overallStatus": "OK"
  },
  "thresholds": {
    "actionAckP95": 100
  }
}
```

**Result**: **PASS** - p95 of 34ms well within 100ms budget, from REAL traffic (not simulated).

---

## Critical Gaps Identified

### GAP-1: Fail-Closed Not Enforcing (CRITICAL)
- **Location**: `server/biollm/processing/reflective-routes.ts` lines 77-123
- **Symptom**: Queries processed despite AGONY gate status
- **Impact**: Gates are evaluating but governance is not enforced
- **Remediation**: Debug why gate evaluation code isn't executing; verify imports and error handling

### GAP-2: Real Event Capture Not Wired (P2)
- **Location**: `/api/reflective/process` endpoint vs `processReflectiveQuery()` function
- **Symptom**: Event capture count = 0 when routing queries through API
- **Impact**: Real routing events not captured for determinism replay
- **Remediation**: Either wire event capture into POST endpoint or have it call `processReflectiveQuery()`

### GAP-3: Self-Awareness Engine Not Initialized (P1)
- **Evidence**: `isInitialized: false`, `selfCoherence: 0`
- **Impact**: Coherence gate always fails, but fail-closed doesn't trigger
- **Remediation**: Call `initializeSelfAwareness()` during server startup

---

## Verdict

| Artifact | Status | Evidence |
|----------|--------|----------|
| Harness Report | CAPTURED | 3 PASS, 4 FAIL, 3 PARTIAL |
| Determinism Proof | PASS | Hashes match across runs |
| Negative Control | PASS | Harness detects perturbation |
| Gate Failure Demo | **FAIL** | Gates evaluate but don't enforce |
| Latency Report | PASS | p95=34ms, real traffic |

**Overall Assessment**: Evidence gathering complete. **CRITICAL GAP** in gate enforcement must be fixed before Railway deployment. The fail-closed mechanism is not working despite gates evaluating correctly.
