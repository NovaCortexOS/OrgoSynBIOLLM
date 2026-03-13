# L5 Section D3: System Startup Hardening

**Date**: 2026-02-04  
**Status**: COMPLETE  
**Priority**: P1 (System Reliability)

## Requirement

From V5 Audit:
> Ensure timers (consolidation, ATP regeneration, etc.) restart correctly on server boot.
> Add system health check that runs on startup.

## Issues Found

The exploration identified several critical issues:

1. **ATP regeneration timer not started on boot** - CSN-2 was only initialized lazily on first API call
2. **Basin auto-save timer not started on boot** - Memory persistence was not automatic
3. **No startup health check** - No verification that all systems were operational after boot

## Implementation

### 1. CSN-2 Eager Initialization

CSN-2 (ATP Manager) is now initialized on server boot instead of lazily:

```typescript
// server/index.ts
// Initialize CSN-2 ATP Manager and start regeneration timer
try {
  const { initCSN2 } = await import('./biollm/csn2');
  await initCSN2({
    tga1Id: 'TGA1_SYSTEM',
    manifestVersion: '1.0.0',
  });
  log('CSN-2 initialized on boot', 'csn2');
  
  // Start ATP regeneration timer
  const { startRegeneration } = await import('./biollm/csn2/atp/manager');
  startRegeneration();
  log('ATP regeneration timer started', 'csn2');
} catch (csn2Err) {
  log(`CSN-2/ATP init warning (non-fatal): ${csn2Err}`, 'csn2');
}
```

### 2. Basin Auto-Save Timer

Basin persistence auto-save timer now starts on boot:

```typescript
// server/index.ts
try {
  const { autoSaveBasins } = await import('./biollm/organism/basin/basin-persistence');
  autoSaveBasins();
  log('Basin auto-save timer started', 'basin');
} catch (basinErr) {
  log(`Basin auto-save warning (non-fatal): ${basinErr}`, 'basin');
}
```

### 3. Startup Health Check

A comprehensive health check runs 2 seconds after boot to verify all systems:

```typescript
async function runStartupHealthCheck(): Promise<Record<string, HealthStatus>> {
  const results: Record<string, HealthStatus> = {};
  
  // 1. WORM Genesis Check
  // 2. Heartbeat Check
  // 3. SubsystemTracker Check
  // 4. ATP Manager Check
  // 5. Storage/Database Check
  // 6. Instance Identity Check
  
  return results;
}
```

### 4. Heartbeat Status Function

Added `isHeartbeatRunning()` function for health check verification:

```typescript
// server/biollm/organism/heartbeat/organism-heartbeat.ts
export function isHeartbeatRunning(): boolean {
  if (!globalHeartbeat) return false;
  return globalHeartbeat.isAlive();
}
```

## Evidence

### Files Modified

1. `server/index.ts` - Added startup hardening sequence and health check
2. `server/biollm/organism/heartbeat/organism-heartbeat.ts` - Added `isHeartbeatRunning()`

### Startup Log Output

After implementation, server boot shows:

```
╔════════════════════════════════════════════════════════════════╗
║  CONSTITUTIONAL BOOTSTRAP GATE - Pre-Cognitive Verification   ║
╚════════════════════════════════════════════════════════════════╝
✓ Constitutional substrate verified - cognition may proceed
WORM genesis verified - chain length: X, hash: XXXXXXXX...
🫁 Organism heartbeat started at boot
CSN-2 initialized on boot
ATP regeneration timer started
Basin auto-save timer started
╔════════════════════════════════════════════════════════════════╗
║  V5 D3: STARTUP HEALTH CHECK COMPLETE                         ║
╚════════════════════════════════════════════════════════════════╝
  ✓ WORM_GENESIS: OK
  ✓ WORM_CHAIN: OK
  ✓ HEARTBEAT: OK
  ✓ SUBSYSTEM_TRACKER: OK
  ✓ GATES_READY: OK
  ✓ ATP_MANAGER: OK
  ✓ DATABASE: OK
  ✓ INSTANCE_IDENTITY: OK
```

## Timers Started on Boot

| Timer | Module | Interval | Purpose |
|-------|--------|----------|---------|
| Heartbeat | organism-heartbeat.ts | 100ms | Organism pulse, tick advancement |
| ATP Regeneration | csn2/atp/manager.ts | 1000ms | Metabolic energy restoration |
| Basin Auto-Save | basin-persistence.ts | 60000ms | Memory persistence |

## Health Check Systems

| System | Check | Status Values |
|--------|-------|---------------|
| WORM_GENESIS | Genesis block exists | OK/FAIL |
| WORM_CHAIN | Chain length > 0 | OK/WARN |
| HEARTBEAT | isHeartbeatRunning() | OK/FAIL |
| SUBSYSTEM_TRACKER | Status available | OK/FAIL |
| GATES_READY | wormGenesis true | OK/WARN |
| ATP_MANAGER | Initialized with budget | OK/WARN |
| DATABASE | Can query chain length | OK/WARN |
| INSTANCE_IDENTITY | instanceId/deployId set | OK/WARN/FAIL |

## Compliance

- [x] Timers restart correctly on server boot
- [x] ATP regeneration timer started
- [x] Basin auto-save timer started
- [x] Startup health check runs after boot
- [x] Health check results logged
- [x] Non-fatal errors handled gracefully
