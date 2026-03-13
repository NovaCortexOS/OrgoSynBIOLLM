# L5 Section V5 D4: L5Harness Class with All Probes

**Date**: 2026-02-04  
**Status**: COMPLETE  
**Priority**: P1 (CI/Operator Tooling)

## Requirement

From V5 Audit:
> Implement the L5Harness class with various probes for CI and local operator use.

## Implementation

### L5Harness Class Structure

```typescript
// server/audit/l5-harness.ts

export class L5Harness {
  private results: ProbeResult[] = [];

  async run(): Promise<HarnessReport> {
    // P0 Probes (Critical)
    await this.probeTopologyIdentity();
    await this.probeTruthFramesAcrossStreams();
    await this.probeWORMChainIntegrity();

    // P1 Probes (Governance & Coherence)
    await this.probeGatesBinding();
    await this.probeCoherenceClosedLoop();
    await this.probeHeartbeatHealth();

    // P2 Probes (Ensemble & Scoring)
    await this.probeEnsembleMetaScore();
    await this.probeATPSystem();

    // P3 Probes (Performance & Determinism)
    await this.probeDeterminismReplay();
    await this.probeLatencyBudget();

    return { summary, results };
  }
}
```

### Probe Priority Levels

| Priority | Description | Probes |
|----------|-------------|--------|
| P0 | Critical topology/integrity | TopologyIdentity, TruthFrames, WORMChain |
| P1 | Governance/coherence | GatesBinding, CoherenceClosedLoop, HeartbeatHealth |
| P2 | Ensemble/scoring | EnsembleMetaScore, ATPSystem |
| P3 | Performance/determinism | DeterminismReplay, LatencyBudget |

### ProbeResult Interface

```typescript
interface ProbeResult {
  id: string;                    // Unique probe identifier
  name: string;                  // Human-readable name
  verdict: 'PASS' | 'FAIL' | 'PARTIAL';
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  evidence: Record<string, any>; // Evidence supporting verdict
  remediation?: string[];        // Fix suggestions if not PASS
  durationMs: number;            // Probe execution time
}
```

### HarnessReport Interface

```typescript
interface HarnessReport {
  summary: {
    pass: number;
    fail: number;
    partial: number;
    p0Failures: string[];    // Critical failures
    p1Failures: string[];    // Important failures
    totalDurationMs: number;
    timestamp: string;
  };
  results: ProbeResult[];
  instanceId: string;
  deployId: string;
}
```

## Probe Implementations

### P0: Topology Identity
- Verifies `instanceId` and `deployId` are set
- Checks format compliance
- Evidence: ID values, format validation

### P0: Truth Frames Across Streams
- Verifies subsystem status includes required systems
- Checks SystemTruthFrame structure
- Evidence: Subsystem statuses, truth frame fields

### P0: WORM Chain Integrity
- Verifies genesis receipt exists
- Checks chain integrity status
- Runs diagnosis for breaks
- Evidence: Chain status, break count, break types

### P1: Gates Binding
- Verifies evaluateAllGates function exists
- Checks module exports
- Evidence: Module existence, function availability

### P1: Coherence Closed Loop
- Verifies SelfAwarenessEngine initialized
- Checks updateCoherenceFromDialogue method
- Evidence: Initialization state, coherence value, loop count

### P1: Heartbeat Health
- Verifies heartbeat is running
- Evidence: Running state

### P2: Ensemble Meta Score
- Verifies ensemble scoring module exists
- Checks voteRatio integration
- Evidence: Module existence, function availability

### P2: ATP System
- Verifies ATP Manager initialized
- Checks regeneration is active
- Evidence: Initialization state, ATP status

### P3: Determinism Replay
- Runs determinism self-test
- Verifies same events produce same hashes
- Evidence: Proven status, event count, mismatches

### P3: Latency Budget
- Runs simulated latency test
- Checks p50/p95 within thresholds
- Evidence: Latency stats, budget assessment

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/audit/harness/run` | POST | Run full harness |
| `/api/audit/harness/status` | GET | Get last report |

## Usage

### CI Integration

```bash
# Run harness and check for P0/P1 failures
curl -X POST http://localhost:5000/api/audit/harness/run | jq '.report.summary'

# Expected output:
{
  "pass": 8,
  "fail": 0,
  "partial": 2,
  "p0Failures": [],
  "p1Failures": [],
  "totalDurationMs": 3542,
  "timestamp": "2026-02-04T..."
}
```

### Local Operator

```bash
# Full harness with detailed results
curl -X POST http://localhost:5000/api/audit/harness/run | jq

# Check specific probe results
curl -X POST http://localhost:5000/api/audit/harness/run | jq '.report.results[] | select(.verdict != "PASS")'
```

### Programmatic Use

```typescript
import { runL5Audit, getL5Harness } from './server/audit/l5-harness';

// Run full audit
const report = await runL5Audit();

// Check for critical failures
if (report.summary.p0Failures.length > 0) {
  console.error('P0 FAILURES:', report.summary.p0Failures);
  process.exit(1);
}
```

## Evidence

### Files Created

1. `server/audit/l5-harness.ts` - L5Harness class with all probes

### Files Modified

1. `server/audit/audit-routes.ts` - Added harness API endpoints
2. `server/audit/determinism-replay.ts` - Added harness-compatible test function

### Report Output Location

`docs/audits/L5_HARNESS_REPORT.json`

## Compliance

- [x] L5Harness class implemented
- [x] All 10 probes implemented across P0-P3
- [x] ProbeResult interface matches V5 spec
- [x] Summary includes pass/fail/partial counts
- [x] P0/P1 failure lists generated
- [x] API endpoints for CI and operator use
- [x] Report written to JSON file
- [x] Audit documentation created
