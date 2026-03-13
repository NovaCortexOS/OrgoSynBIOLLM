# L5 Section C0.1: instanceId/deployId Surfacing

**Date**: 2026-02-04  
**Status**: COMPLETE  
**Priority**: P0 (Topology Identity)

## Requirement

From V5 Audit:
> What is the runtime instanceId (stable across process lifetime) and deployId (Git SHA / Railway build id)?
> Does every API response include {instanceId, deployId} at least in headers or a truth frame?
> Prove by returning deployId and displaying it in the UI overlay.

## Implementation

### 1. SystemTruthFrame Extended

Added `instanceId` and `deployId` fields to the SystemTruthFrame interface:

```typescript
// server/biollm/pap/pap-types.ts
export interface SystemTruthFrame {
  /** Unique instance identifier (stable across process lifetime) - V5 C0.1 */
  instanceId: string;
  /** Deployment identifier (Git SHA or Railway build ID) - V5 C0.1 */
  deployId: string;
  // ... existing fields
}
```

### 2. SubsystemTracker Identity Generation

The SubsystemTracker singleton now generates and stores identity on construction:

```typescript
// server/biollm/pap/subsystem-tracker.ts

function generateInstanceId(): string {
  // Format: BIOLLM-{timestamp}-{random}
  const timestamp = Date.now().toString(36);
  const random = randomBytes(4).toString('hex');
  return `BIOLLM-${timestamp}-${random}`;
}

function detectDeployId(): string {
  // Priority: RAILWAY_GIT_COMMIT_SHA > GIT_COMMIT > RENDER_GIT_COMMIT > 
  //           REPL_ID > VERCEL_GIT_COMMIT_SHA > npm_package_version > fallback
}
```

### 3. API Response Headers

All API responses now include identity headers via middleware:

```typescript
// server/index.ts
app.use(async (_req, res, next) => {
  res.setHeader('X-BioLLM-Instance-ID', getInstanceId());
  res.setHeader('X-BioLLM-Deploy-ID', getDeployId());
  res.setHeader('X-BioLLM-Uptime-MS', getUptime().toString());
  next();
});
```

### 4. UI Overlay Display

The TruthOverlay component now displays identity prominently:

- **Full view**: Dedicated "Organism Identity" section with instanceId and deployId
- **Collapsed view**: deployId shown alongside tick for at-a-glance identity verification

## Evidence

### Files Modified

1. `server/biollm/pap/pap-types.ts` - SystemTruthFrame interface
2. `server/biollm/pap/subsystem-tracker.ts` - Identity generation and exports
3. `server/biollm/pap/percept-emitter.ts` - truthFrame population
4. `server/index.ts` - API header middleware
5. `client/src/pap/pap-types.ts` - Client-side interface
6. `client/src/components/ui/truth-overlay.tsx` - UI display

### Verification Commands

```bash
# Check API headers
curl -I http://localhost:5000/api/health | grep X-BioLLM

# Verify instanceId format (should be BIOLLM-{base36timestamp}-{hex})
grep -r "instanceId" server/biollm/pap/

# Verify deployId detection
grep -r "RAILWAY_GIT_COMMIT_SHA\|GIT_COMMIT" server/
```

### Expected Output

API responses will include:
```
X-BioLLM-Instance-ID: BIOLLM-m1abc2d-8f3e2a1b
X-BioLLM-Deploy-ID: a1b2c3d4e5f6
X-BioLLM-Uptime-MS: 123456
```

UI overlay will display:
```
Organism Identity
  instanceId: BIOLLM-m1abc2d...
  deployId: a1b2c3d4e5f6
```

## Hard Fail Conditions Addressed

The V5 audit defined:
> Hard fail condition: UI cannot prove, on-screen, which instance and which WORM backend it's observing.

This implementation directly addresses this by:
1. Making instance/deploy identity visible in every API response header
2. Displaying identity prominently in the UI truth overlay
3. Including identity in every SSE percept packet via truthFrame

## Compliance

- [x] instanceId stable across process lifetime
- [x] deployId derived from environment (Git SHA, Railway, Replit, etc.)
- [x] Every API response includes identity headers
- [x] TruthFrame includes identity in every percept packet
- [x] UI displays identity prominently (full and collapsed views)
