# L5 Section V5 C4: Determinism Replay Harness

**Date**: 2026-02-04  
**Status**: COMPLETE  
**Priority**: P2 (Audit Compliance)

## Requirement

From V5 Audit:
> Replay the same event log twice; identical hashes + winners.
> Output: docs/audits/L5_SECTION_C_DETERMINISM_REPLAY.json

## Implementation

### 1. Event Capture System

Created a comprehensive event capture and replay system:

```typescript
// server/audit/determinism-replay.ts

export interface ReplayEvent {
  type: string;
  timestamp: number;
  tick: number;
  payload: Record<string, unknown>;
  hash: string;
}

export interface ReplaySession {
  sessionId: string;
  events: ReplayEvent[];
  initialStateHash: string;
  finalStateHash: string;
  winners: string[];
  receiptChainHead: string;
  startTime: number;
  endTime: number;
}
```

### 2. Capture Functions

```typescript
// Start capturing
startEventCapture(initialStateHash: string): string

// Record events
captureEvent(type: string, tick: number, payload: Record<string, unknown>): void

// Record winners
captureWinner(winnerId: string): void

// End capture
endEventCapture(finalStateHash: string, receiptChainHead: string): ReplaySession
```

### 3. Replay Engine

```typescript
// Replay and verify
replaySession(original: ReplaySession): Promise<ReplayResult>

// Generate proof
generateDeterminismProof(result: ReplayResult): DeterminismProof
```

### 4. API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/audit/determinism/capture/start` | POST | Start event capture |
| `/api/audit/determinism/capture/event` | POST | Record an event |
| `/api/audit/determinism/capture/winner` | POST | Record a winner |
| `/api/audit/determinism/capture/end` | POST | End capture |
| `/api/audit/determinism/capture/status` | GET | Get capture status |
| `/api/audit/determinism/replay/:sessionId` | POST | Replay a session |
| `/api/audit/determinism/test` | POST | Run self-test |

### 5. Self-Test

The `/api/audit/determinism/test` endpoint runs a complete determinism verification:

1. Creates synthetic test events
2. Captures them to a session
3. Replays the session
4. Verifies all hashes match
5. Writes proof to `docs/audits/L5_SECTION_C_DETERMINISM_REPLAY.json`

## Determinism Proof Schema

```typescript
interface DeterminismProof {
  proven: boolean;
  eventCount: number;
  originalSequenceHash: string;
  replaySequenceHash: string;
  stateHashesMatch: boolean;
  winnersMatch: boolean;
  receiptChainHeadsMatch: boolean;
  timestamp: number;
  sessionId: string;
}
```

## Evidence

### Files Created

1. `server/audit/determinism-replay.ts` - Core replay engine
2. `server/audit/audit-routes.ts` - API endpoints

### Files Modified

1. `server/routes.ts` - Registered audit router

### Verification Commands

```bash
# Run determinism self-test (writes proof to JSON file)
curl -X POST http://localhost:5000/api/audit/determinism/test | jq

# Check capture status
curl http://localhost:5000/api/audit/determinism/capture/status | jq
```

### Expected Self-Test Output

```json
{
  "success": true,
  "deterministic": true,
  "proof": {
    "proven": true,
    "eventCount": 5,
    "originalSequenceHash": "abc123...",
    "replaySequenceHash": "abc123...",
    "stateHashesMatch": true,
    "winnersMatch": true,
    "receiptChainHeadsMatch": true,
    "timestamp": 1707072000000,
    "sessionId": "replay_xxx_yyy"
  },
  "proofPath": "/path/to/L5_SECTION_C_DETERMINISM_REPLAY.json"
}
```

## Verification Process

1. **Capture Phase**: Record all events with their hashes during processing
2. **Replay Phase**: Re-process the same events with frozen inputs
3. **Verification**: Compare:
   - Event hashes (must be identical)
   - Sequence hash (order-sensitive)
   - Final state hash
   - Receipt chain head
   - Winner IDs

## Key Insight from V5 Audit

> The cost of determinism in a learning system: A learning system is non-deterministic by design: run the same input today and tomorrow and you should get different outputs because the system has changed. The determinism probe should test "determinism within a single session given frozen state," not "determinism across sessions."

This implementation correctly tests determinism **within a frozen state** by:
- Capturing events at specific ticks
- Not modifying state between capture and replay
- Verifying hash identity, not output identity

## Compliance

- [x] Event capture system implemented
- [x] Replay engine implemented
- [x] Hash verification for all events
- [x] Winner verification
- [x] State hash verification
- [x] Receipt chain head verification
- [x] API endpoints for testing
- [x] Self-test endpoint
- [x] Proof JSON output
