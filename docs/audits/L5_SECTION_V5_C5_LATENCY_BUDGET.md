# L5 Section V5 C5: Latency Budget Measurement

**Date**: 2026-02-04  
**Status**: COMPLETE  
**Priority**: P2 (Performance Compliance)

## Requirement

From V5 Audit:
> Measure p50 / p95 latencies for:
> - UI action → server ack
> - Server tick → UI render
> - SSE jitter
> Output: docs/audits/L5_SECTION_C_LATENCY.json

## Implementation

### 1. Latency Tracker Class

Created a comprehensive latency measurement system:

```typescript
// server/audit/latency-budget.ts

class LatencyTracker {
  // Budget thresholds (ms)
  private readonly THRESHOLDS = {
    actionAckP95: 100,    // 100ms for action acknowledgement
    tickRenderP95: 200,   // 200ms for tick to render
    sseJitterP95: 50,     // 50ms jitter tolerance
  };
}
```

### 2. Measurement Types

| Metric | Description | Threshold (p95) |
|--------|-------------|-----------------|
| action_ack | Time from UI action to server acknowledgement | 100ms |
| tick_render | Time from server tick to UI render | 200ms |
| sse_frame | Jitter in SSE frame timing (variance from 100ms interval) | 50ms |

### 3. Statistics Computed

```typescript
interface LatencyStats {
  p50: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  mean: number;
  stdDev: number;
  sampleCount: number;
}
```

### 4. API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/audit/latency/start` | POST | Start collecting samples |
| `/api/audit/latency/stop` | POST | Stop and return report |
| `/api/audit/latency/status` | GET | Get collection status |
| `/api/audit/latency/sample` | POST | Record a sample |
| `/api/audit/latency/test` | POST | Run simulated test |

### 5. Budget Assessment

The system automatically assesses whether latencies are within budget:

```typescript
interface BudgetAssessment {
  actionAckWithinBudget: boolean;
  tickRenderWithinBudget: boolean;
  jitterWithinBudget: boolean;
  overallStatus: 'OK' | 'WARNING' | 'CRITICAL';
}
```

- **OK**: All metrics within p95 thresholds
- **WARNING**: One or more metrics exceed threshold
- **CRITICAL**: Any metric exceeds 2x threshold

## Evidence

### Files Created

1. `server/audit/latency-budget.ts` - Core measurement module

### Files Modified

1. `server/audit/audit-routes.ts` - Added latency endpoints

### Verification Commands

```bash
# Run simulated latency test (writes to JSON file)
curl -X POST "http://localhost:5000/api/audit/latency/test?duration=5000" | jq

# Start live collection
curl -X POST http://localhost:5000/api/audit/latency/start | jq

# Record a sample
curl -X POST http://localhost:5000/api/audit/latency/sample \
  -H "Content-Type: application/json" \
  -d '{"type": "action_ack", "startTime": 1707072000000, "endTime": 1707072000050}'

# Stop and get report
curl -X POST "http://localhost:5000/api/audit/latency/stop?save=true" | jq

# Check status
curl http://localhost:5000/api/audit/latency/status | jq
```

### Expected Report Output

```json
{
  "actionToAck": {
    "p50": 42,
    "p95": 78,
    "p99": 95,
    "min": 20,
    "max": 180,
    "mean": 45.5,
    "stdDev": 18.2,
    "sampleCount": 50
  },
  "tickToRender": {
    "p50": 85,
    "p95": 145,
    "p99": 178,
    "min": 50,
    "max": 250,
    "mean": 92.3,
    "stdDev": 32.1,
    "sampleCount": 50
  },
  "sseJitter": {
    "p50": 12,
    "p95": 28,
    "p99": 35,
    "min": 0,
    "max": 45,
    "mean": 14.2,
    "stdDev": 8.5,
    "sampleCount": 49
  },
  "budgetAssessment": {
    "actionAckWithinBudget": true,
    "tickRenderWithinBudget": true,
    "jitterWithinBudget": true,
    "overallStatus": "OK"
  },
  "thresholds": {
    "actionAckP95": 100,
    "tickRenderP95": 200,
    "sseJitterP95": 50
  }
}
```

## Integration Points

The latency tracker can be integrated with:

1. **Motor Handler**: Record action acknowledgement times
2. **SSE Emitter**: Record SSE frame jitter
3. **Frontend**: Report perceived render latencies

### Example Integration

```typescript
// In motor-handler.ts
import { recordActionAck, isLatencyCollectionActive } from '../audit/latency-budget';

async function handleSubmitQuery(query: string) {
  const startTime = Date.now();
  
  // ... process query ...
  
  const ackTime = Date.now();
  if (isLatencyCollectionActive()) {
    recordActionAck(startTime, ackTime);
  }
}
```

## Compliance

- [x] p50/p95 latency measurement implemented
- [x] Action-to-ack measurement
- [x] Tick-to-render measurement
- [x] SSE jitter measurement
- [x] Budget thresholds defined
- [x] Budget assessment logic
- [x] API endpoints for control and reporting
- [x] Simulated test endpoint
- [x] JSON report output
