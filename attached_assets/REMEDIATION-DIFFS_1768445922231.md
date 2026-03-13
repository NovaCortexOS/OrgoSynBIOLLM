# Remediation Diffs for Agent

## DIFF 1: csn2/gate/polymerase.ts — MANDATORY_CHECKPOINTS

```diff
- const MANDATORY_CHECKPOINTS = new Set([
-   CheckpointType.MODE_CHECK,
-   CheckpointType.TIER_CHECK,
- ]);
+ // MANDATORY checkpoints that CANNOT be disabled - these enforce sacred boundary
+ const MANDATORY_CHECKPOINTS: Set<CheckpointType> = new Set([
+   CheckpointType.MODE_CHECK,
+   CheckpointType.TIER_CHECK,
+   CheckpointType.TOKEN_CHECK,
+   CheckpointType.SCOPE_CHECK,
+ ]);
```

---

## DIFF 2: csn2/gate/polymerase.ts — Add BindingError Class

Add this AFTER the imports, BEFORE any other code:

```typescript
// =============================================================================
// BINDING ERROR - SACRED BOUNDARY VIOLATION
// =============================================================================

/**
 * BindingError - thrown when sacred boundary is violated
 * This error BLOCKS execution, not just logs
 */
export class BindingError extends Error {
  readonly operation: string;
  readonly subsystem: SubsystemClass;
  readonly requiredTier: GovernanceTier;
  readonly receiptId?: UniqueId;
  readonly timestamp: EpochMs;
  
  constructor(
    message: string,
    operation: string,
    subsystem: SubsystemClass,
    requiredTier: GovernanceTier,
    receiptId?: UniqueId
  ) {
    super(message);
    this.name = 'BindingError';
    this.operation = operation;
    this.subsystem = subsystem;
    this.requiredTier = requiredTier;
    this.receiptId = receiptId;
    this.timestamp = Date.now();
  }
}
```

---

## DIFF 3: csn2/gate/polymerase.ts — Add SACRED_OPERATIONS Set

Add this AFTER MANDATORY_CHECKPOINTS:

```typescript
// Sacred operations that require TGA1 authorization - violations THROW, not log
const SACRED_OPERATIONS: Set<string> = new Set([
  'CONSTITUTION_MODIFY',
  'HOX_MODIFY',
  'WORM_MANIPULATE',
  'TGA1_IDENTITY_CHANGE',
  'EMERGENCY_OVERRIDE',
  'BOUNDARY_MODIFY',
  'SYSTEM_SHUTDOWN',
  'QUARANTINE_SUBSYSTEM',
  'QUARANTINE_RELEASE',
  'SYSTEM_HALT',
]);
```

---

## DIFF 4: csn2/gate/polymerase.ts — Modify passGate() to Throw BindingError

Find the section in `passGate()` where the decision is created and returned. Replace the return statement section:

```diff
  const decision: GateDecision = {
    requestId: request.requestId,
    granted,
    checkpoints,
    failedAt,
    denialReason,
    atpConsumed,
    decidedAt: Date.now(),
  };
  
  // Emit to WORM
+ let wormReceiptId: UniqueId | undefined;
  if (isWORMInitialized()) {
    const receipt = await emitReceipt(
      granted ? WORMEventType.AUTH_GRANTED : WORMEventType.AUTH_DENIED,
      request.tier,
      SubsystemClass.GOVERNANCE,
      {
        // ... existing fields ...
      }
    );
    decision.wormReceiptId = receipt.receiptId;
+   wormReceiptId = receipt.receiptId;
  }
  
  // Store decision
  addDecision(decision);
  
+ // CRITICAL: If this is a sacred operation and it was DENIED, THROW BindingError
+ // This ensures the caller cannot proceed without TGA1 authorization
+ const isSacred = SACRED_OPERATIONS.has(request.operation) ||
+   request.tier === GovernanceTier.TIER_III;
+ 
+ if (isSacred && !granted) {
+   throw new BindingError(
+     `Sacred operation blocked: ${request.operation} - ${denialReason}`,
+     request.operation,
+     request.requestingSubsystem,
+     request.tier,
+     wormReceiptId
+   );
+ }
  
  return decision;
```

---

## DIFF 5: csn2/gate/index.ts — Export BindingError

```diff
  export {
    // Types
    CheckpointType,
    CheckpointResult,
    AuthToken,
    GateRequest,
    GateDecision,
    
+   // Error
+   BindingError,
    
    // Initialization
    initGate,
    resetGate,
    isGateInitialized,
    // ... rest unchanged
  } from './polymerase';
```

---

## DIFF 6: csn3/cascade/manager.ts — Callback-Based TGA1 Authorization

Replace the simple string check with proper callback-based authorization:

```diff
+ // Gate authorization callback (injected from CSN-2)
+ let gateAuthCallback: ((
+   cascadeType: CascadeType, 
+   source: SubsystemClass
+ ) => Promise<{ authorized: boolean; reason?: string }>) | null = null;
+ 
+ /**
+  * Set gate authorization callback - REQUIRED for TGA1 cascades
+  */
+ export function setGateAuthCallback(
+   callback: (
+     cascadeType: CascadeType, 
+     source: SubsystemClass
+   ) => Promise<{ authorized: boolean; reason?: string }>
+ ): void {
+   gateAuthCallback = callback;
+ }

  const TGA1_REQUIRED_CASCADES = new Set([CascadeType.QUARANTINE, CascadeType.SHUTDOWN]);

  export async function startCascade(
    type: CascadeType,
    source: SubsystemClass,
-   authorization?: string
+   options?: {
+     correlationId?: UniqueId;
+     payload?: Record<string, unknown>;
+   }
  ): Promise<CytokineCascade> {
    if (!initialized) throw new Error('Cascade manager not initialized');
    
-   if (TGA1_REQUIRED_CASCADES.has(type) && !authorization?.includes('TGA1')) {
-     throw new Error(`Cascade ${type} requires TGA1 authorization`);
-   }
+   // CRITICAL: Check TGA1 authorization for protected cascades
+   if (TGA1_REQUIRED_CASCADES.has(type)) {
+     if (!gateAuthCallback) {
+       // Fail-closed: no gate callback means no TGA1-required cascades
+       throw new Error(
+         `Cannot start ${type} cascade: Gate authorization not configured (fail-closed)`
+       );
+     }
+     
+     const authResult = await gateAuthCallback(type, source);
+     
+     if (!authResult.authorized) {
+       // Emit WORM receipt for denied cascade
+       if (isWORMInitialized()) {
+         await emitReceipt(
+           WORMEventType.GATE_TOKEN_DENIED,
+           GovernanceTier.TIER_III,
+           source,
+           {
+             evidenceHash: await sha256(`cascade-denied:${type}:${source}`),
+             description: `Cascade authorization denied: ${type} - ${authResult.reason}`,
+             cascadeType: type,
+             source,
+             reason: authResult.reason,
+           }
+         );
+       }
+       
+       throw new Error(
+         `${type} cascade blocked: TGA1 authorization denied - ${authResult.reason}`
+       );
+     }
+   }
    
    // spiral detection follows...
```

---

## DIFF 7: csn3/cascade/index.ts — Export setGateAuthCallback

```diff
  export {
    // Types
    CascadeDefinition,
    
    // Initialization
    initCascadeManager,
    resetCascadeManager,
    isCascadeManagerInitialized,
+   setGateAuthCallback,
    
    // Cascade operations
    startCascade,
    abortCascade,
    // ... rest unchanged
  } from './manager';
```

---

## Verification Commands After Remediation

After applying these diffs, run these commands to verify:

```bash
# 1. Verify MANDATORY_CHECKPOINTS has 4 entries
grep -A 6 "MANDATORY_CHECKPOINTS" csn2/gate/polymerase.ts

# 2. Verify BindingError is in polymerase.ts
grep -n "class BindingError" csn2/gate/polymerase.ts

# 3. Verify SACRED_OPERATIONS has 10 entries
grep -A 12 "SACRED_OPERATIONS" csn2/gate/polymerase.ts

# 4. Verify passGate throws BindingError
grep -A 5 "throw new BindingError" csn2/gate/polymerase.ts

# 5. Verify setGateAuthCallback exists
grep -n "setGateAuthCallback" csn3/cascade/manager.ts

# 6. Verify fail-closed check
grep "Gate authorization not configured" csn3/cascade/manager.ts

# 7. TypeScript compilation
npx tsc --noEmit --skipLibCheck
```

---

## Summary of Required Changes

| File | Change | Lines Affected |
|------|--------|----------------|
| `csn2/gate/polymerase.ts` | Add TOKEN_CHECK, SCOPE_CHECK to MANDATORY_CHECKPOINTS | ~4 |
| `csn2/gate/polymerase.ts` | Add BindingError class | ~25 |
| `csn2/gate/polymerase.ts` | Add SACRED_OPERATIONS set | ~12 |
| `csn2/gate/polymerase.ts` | Modify passGate() to throw BindingError | ~15 |
| `csn2/gate/index.ts` | Export BindingError | ~1 |
| `csn3/cascade/manager.ts` | Add gateAuthCallback + setGateAuthCallback() | ~20 |
| `csn3/cascade/manager.ts` | Replace string check with callback + WORM receipt | ~30 |
| `csn3/cascade/index.ts` | Export setGateAuthCallback | ~1 |

**Total: ~108 lines changed across 5 files**

---

## Why These Changes Matter

| Divergence | Risk | Fix |
|------------|------|-----|
| Only 2 mandatory checkpoints | TOKEN_CHECK/SCOPE_CHECK can be disabled, bypassing auth | Add all 4 to set |
| BindingError in wrong file | Gate doesn't actually block, just logs | Move to polymerase.ts, throw in passGate() |
| String-based TGA1 check | `"contains TGA1"` is trivially bypassable | Cryptographic callback verification |
| No WORM receipt on cascade denial | Unauthorized attempts go unaudited | Add GATE_TOKEN_DENIED emission |
| No fail-closed on missing callback | System could allow TGA1 cascades without verifier | Throw if callback not configured |
