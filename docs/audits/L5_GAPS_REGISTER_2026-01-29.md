# L5 Gaps Register — PHA(5555)BIOLLM(5)

**Date**: 2026-01-29  
**Severity**: P0 = blocker, P1 = high, P2 = medium, P3 = low

---

## GAP-001: authorityContext Undefined (P0)

**File**: `server/biollm/pap/motor-handler.ts:565`  
**Error**: `Cannot find name 'authorityContext'`

**Impact**: CLARIFY early return won't compile — breaks query flow interruption

**Root Cause**: Variable used but never declared in scope

**Fix**:
```typescript
// Add at line ~540 in handleSubmitQuery():
const authorityContext = 'TGA1';  // Default authority
```

---

## GAP-002: WORMReceipt Type Mismatch (P0)

**File**: `server/biollm/pap/motor-handler.ts:560`  
**Error**: `type` property not in WORMReceipt

**Impact**: Return type doesn't match interface — compile failure

**Root Cause**: The CLARIFY return object has different shape than WORMReceipt

**Fix**: Either:
1. Update WORMReceipt type to include optional `type` field
2. Or return a proper WORMReceipt structure:
```typescript
return {
  type: 'QUERY_RESULT',
  timestamp: Date.now(),
  hash: computeHash(JSON.stringify({ query, clarification: true })),
  evidence: {
    crystallizedOutput: clarificationPrompt,
    routingStatus: 'CLARIFICATION_NEEDED',
    // ...
  }
};
```

---

## GAP-003: sx1Action Missing from PerceptPacket (P1)

**File**: `client/src/components/overlays/RegionOverlay.tsx:581`  
**Error**: `sx1Action` does not exist on PerceptPacket

**Impact**: UI can't display autonomic actions

**Root Cause**: Type not updated when sx1Action was added

**Fix**: Update `client/src/pap/pap-types.ts`:
```typescript
export interface PerceptPacket {
  // ... existing fields
  sx1Action?: string | null;
}
```

---

## GAP-004: sampledAt Not in ProprioceptiveVector (P1)

**File**: `server/biollm/organism/heartbeat/organism-heartbeat.ts:338`  
**Error**: `sampledAt` not in ProprioceptiveVector

**Impact**: Witness receipts won't compile

**Root Cause**: Field added to object but not to type

**Fix**: Either remove `sampledAt` from object literal, or add to type:
```typescript
// In sx1-types.ts ProprioceptiveVector:
sampledAt?: number;
```

---

## GAP-005: SomaticState Not Exported (P1)

**File**: `server/biollm/sx1/dmn-broadcaster.ts:14`  
**Error**: SomaticState not exported from sx1-feedback

**Impact**: DMN broadcaster can't type-check somatic state

**Root Cause**: Type defined but not exported

**Fix**: In `sx1-feedback.ts`:
```typescript
export interface SomaticState {
  // ... fields
}
```

Or re-export from sx1-types.ts where it may already exist.

---

## GAP-006: PainSignal.type Missing (P2)

**File**: `server/index.ts:253`  
**Error**: `type` does not exist on PainSignal

**Impact**: Boot logging fails

**Root Cause**: PainSignal type doesn't have `type` field

**Fix**: Update logging to use correct field:
```typescript
// Instead of:
log(`SX1 pain signal: ${sx1Result.painSignal.type}`, 'sx1');
// Use:
log(`SX1 pain signal: ${JSON.stringify(sx1Result.painSignal)}`, 'sx1');
```

---

## Fix Priority Order

1. **GAP-001** + **GAP-002**: Fix together (both in motor-handler CLARIFY return)
2. **GAP-005**: Export SomaticState
3. **GAP-003**: Add sx1Action to client PerceptPacket
4. **GAP-004**: Fix ProprioceptiveVector type
5. **GAP-006**: Fix PainSignal logging

---

## Estimated Fix Time

| Gap | Complexity | Time |
|-----|------------|------|
| GAP-001 | Trivial | 2 min |
| GAP-002 | Medium | 10 min |
| GAP-003 | Trivial | 2 min |
| GAP-004 | Trivial | 2 min |
| GAP-005 | Trivial | 2 min |
| GAP-006 | Trivial | 2 min |
| **Total** | | **~20 min** |

---

**Status**: OPEN  
**Assigned**: Awaiting implementation
