# BioLLM Governance Gap Closure — Agent Directive

## Overview

This directive guides implementation of critical security gap closures across CSN-1, CSN-2, and CSN-3. Changes exceed 20 files, so implementation is organized into **3 batches**.

---

## BATCH 1: CSN-1 Types + CSN-2 Core (Priority: CRITICAL)

### Files to Modify (8 files)

| File | Change Type | Priority |
|------|-------------|----------|
| `csn1/types/worm.ts` | MODIFY | CRITICAL |
| `csn2/gate/polymerase.ts` | MODIFY | CRITICAL |
| `csn2/gate/index.ts` | MODIFY | CRITICAL |
| `csn2/atp/manager.ts` | MODIFY | HIGH |
| `csn2/atp/index.ts` | MODIFY | HIGH |
| `csn2/index.ts` | MODIFY | HIGH |

---

### 1.1 — Extend WORM Event Types
**File:** `csn1/types/worm.ts`

Add these event types to `WORMEventType` enum:

```typescript
// Lockdown events
LOCKDOWN_INITIATED = 'LOCKDOWN_INITIATED',
LOCKDOWN_CHALLENGE_ISSUED = 'LOCKDOWN_CHALLENGE_ISSUED',
LOCKDOWN_CONFIRMED = 'LOCKDOWN_CONFIRMED',
LOCKDOWN_SEALED = 'LOCKDOWN_SEALED',
CHAIN_LOCKDOWN = 'CHAIN_LOCKDOWN',

// Gate events
GATE_TOKEN_ISSUED = 'GATE_TOKEN_ISSUED',
GATE_TOKEN_DENIED = 'GATE_TOKEN_DENIED',
BOUNDARY_VIOLATION_BLOCKED = 'BOUNDARY_VIOLATION_BLOCKED',

// ATP events
ATP_BUDGET_GRANTED = 'ATP_BUDGET_GRANTED',
ATP_BUDGET_DENIED = 'ATP_BUDGET_DENIED',
ATP_2FA_TAX = 'ATP_2FA_TAX',

// Drift events
CONSTITUTIONAL_DRIFT = 'CONSTITUTIONAL_DRIFT',
CODE_DRIFT = 'CODE_DRIFT',
HOX_DRIFT = 'HOX_DRIFT',
CHAIN_VERIFICATION_FAILED = 'CHAIN_VERIFICATION_FAILED',

// Repair events
MUTL_REPAIR_APPLIED = 'MUTL_REPAIR_APPLIED',
REPAIR_ESCALATION_REQUIRED = 'REPAIR_ESCALATION_REQUIRED',

// Cascade events
CASCADE_RECOVERY_FAILURE = 'CASCADE_RECOVERY_FAILURE',
GRADIENT_DECAY = 'GRADIENT_DECAY',
SIGNAL_SYNAPTIC = 'SIGNAL_SYNAPTIC',
```

---

### 1.2 — Fix Polymerase Gate (Sacred Boundary Enforcement)
**File:** `csn2/gate/polymerase.ts`

#### A) Add BindingError class (after imports)
```typescript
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
    this.timestamp = nowMs();
  }
}
```

#### B) Add mandatory checkpoints (in STATE section)
```typescript
// MANDATORY checkpoints that CANNOT be disabled
const MANDATORY_CHECKPOINTS: Set<CheckpointType> = new Set([
  CheckpointType.MODE_CHECK,
  CheckpointType.TIER_CHECK,
  CheckpointType.TOKEN_CHECK,
  CheckpointType.SCOPE_CHECK,
]);

// Sacred operations requiring TGA1 authorization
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

#### C) Add resetGate function
```typescript
export function resetGate(): void {
  gateDecisions = [];
  validTokens = new Map();
  enabledCheckpoints = new Set(Object.values(CheckpointType));
  initialized = false;
}
```

#### D) Fix setCheckpointEnabled to block mandatory disabling
```typescript
export function setCheckpointEnabled(checkpoint: CheckpointType, enabled: boolean): void {
  if (!enabled && MANDATORY_CHECKPOINTS.has(checkpoint)) {
    throw new Error(
      `Cannot disable mandatory checkpoint: ${checkpoint}. ` +
      `Mandatory checkpoints enforce sacred boundaries.`
    );
  }
  
  if (enabled) {
    enabledCheckpoints.add(checkpoint);
  } else {
    enabledCheckpoints.delete(checkpoint);
  }
}
```

#### E) Modify passGate to THROW BindingError on sacred denial
In `passGate()`, after creating the decision and emitting WORM receipt:

```typescript
// CRITICAL: If sacred operation DENIED, THROW BindingError
const isSacred = SACRED_OPERATIONS.has(request.operation) ||
  request.tier === GovernanceTier.TIER_III;

if (isSacred && !granted) {
  throw new BindingError(
    `Sacred operation blocked: ${request.operation} - ${denialReason}`,
    request.operation,
    request.requestingSubsystem,
    request.tier,
    decision.wormReceiptId
  );
}
```

---

### 1.3 — Fix ATP Manager
**File:** `csn2/atp/manager.ts`

#### A) Add resetATP function
```typescript
export function resetATP(): void {
  stopRegeneration();
  config = { ...DEFAULT_CONFIG };
  operationCosts = { ...DEFAULT_OPERATION_COSTS };
  globalPool = 0;
  globalConsumed = 0;
  subsystemBudgets = new Map();
  transactionHistory = [];
  exhaustionEvents = [];
  activeExhaustions = new Map();
  feverCallback = null;
  initialized = false;
}
```

#### B) Add WORM receipt to successful ATP grant
In `requestATP()`, after `addTransaction(transaction)`:

```typescript
if (isWORMInitialized()) {
  await emitReceipt(
    WORMEventType.ATP_BUDGET_GRANTED,
    GovernanceTier.TIER_I,
    SubsystemClass.GOVERNANCE,
    {
      evidenceHash: await sha256(`atp-granted:${transactionId}:${cost}`),
      description: `ATP granted: ${operationType} (${cost} units)`,
      transactionId,
      subsystem,
      operationType,
      cost,
      budgetBefore,
      budgetAfter: budget.available,
    }
  );
}
```

#### C) Add WORM receipt to recordTransaction (denial)
Make `recordTransaction` async and add:

```typescript
if (isWORMInitialized()) {
  await emitReceipt(
    WORMEventType.ATP_BUDGET_DENIED,
    GovernanceTier.TIER_I,
    SubsystemClass.GOVERNANCE,
    {
      evidenceHash: await sha256(`atp-denied:${transactionId}:${reason}`),
      description: `ATP denied: ${operationType} - ${reason}`,
      transactionId,
      subsystem,
      operationType,
      cost,
      reason,
      budgetAvailable: budget.available,
      budgetQuota: budget.quota,
    }
  );
}
```

---

### 1.4 — Update Index Exports

**File:** `csn2/gate/index.ts` — Add exports:
```typescript
export { BindingError, resetGate } from './polymerase';
```

**File:** `csn2/atp/index.ts` — Add export:
```typescript
export { resetATP } from './manager';
```

**File:** `csn2/index.ts` — Add:
```typescript
import { resetATP } from './atp';
import { resetGate, BindingError } from './gate';

export function resetCSN2(): void {
  shutdownCSN2();
  resetGate();
  resetATP();
}
```

---

## BATCH 2: CSN-3 Core Components (Priority: HIGH)

### Files to Modify (8 files)

| File | Change Type | Priority |
|------|-------------|----------|
| `csn3/cascade/manager.ts` | MODIFY | CRITICAL |
| `csn3/cascade/index.ts` | MODIFY | HIGH |
| `csn3/fever/response.ts` | MODIFY | HIGH |
| `csn3/fever/index.ts` | MODIFY | MEDIUM |
| `csn3/emitter/broadcaster.ts` | MODIFY | HIGH |
| `csn3/emitter/index.ts` | MODIFY | MEDIUM |
| `csn3/chemotaxis/gradient.ts` | MODIFY | HIGH |
| `csn3/chemotaxis/index.ts` | MODIFY | MEDIUM |

---

### 2.1 — Fix Cascade Manager (TGA1 Authorization + Cross-Cascade Spiral)
**File:** `csn3/cascade/manager.ts`

#### A) Add gate authorization callback
```typescript
let gateAuthCallback: ((cascadeType: CascadeType, source: SubsystemClass) => 
  Promise<{ authorized: boolean; reason?: string }>) | null = null;

export function setGateAuthCallback(
  callback: (cascadeType: CascadeType, source: SubsystemClass) => 
    Promise<{ authorized: boolean; reason?: string }>
): void {
  gateAuthCallback = callback;
}

const TGA1_REQUIRED_CASCADES: CascadeType[] = [
  CascadeType.QUARANTINE,
  CascadeType.SHUTDOWN,
];
```

#### B) Add resetCascadeManager
```typescript
export function resetCascadeManager(): void {
  for (const [_, entry] of activeCascades) {
    if (entry.timeoutId) clearTimeout(entry.timeoutId);
  }
  activeCascades = new Map();
  cascadeHistory = [];
  recentCascadeStarts = [];
  stats = { totalStarted: 0, totalCompleted: 0, totalAborted: 0, totalTimedOut: 0 };
  initialized = false;
}
```

#### C) Add TGA1 check to startCascade
At beginning of `startCascade()`, after definition lookup:

```typescript
if (TGA1_REQUIRED_CASCADES.includes(type)) {
  if (!gateAuthCallback) {
    throw new Error(`Cannot start ${type} cascade: Gate authorization not configured (fail-closed)`);
  }
  
  const authResult = await gateAuthCallback(type, source);
  
  if (!authResult.authorized) {
    if (isWORMInitialized()) {
      await emitReceipt(
        WORMEventType.GATE_TOKEN_DENIED,
        GovernanceTier.TIER_III,
        source,
        {
          evidenceHash: await sha256(`cascade-denied:${type}:${source}`),
          description: `Cascade authorization denied: ${type} - ${authResult.reason}`,
          cascadeType: type,
          source,
          reason: authResult.reason,
        }
      );
    }
    throw new Error(`${type} cascade blocked: TGA1 authorization denied - ${authResult.reason}`);
  }
}
```

#### D) Add cross-cascade spiral detection
Replace `detectSpiral()` with:

```typescript
const DANGEROUS_SEQUENCES: CascadeType[][] = [
  [CascadeType.INFLAMMATORY, CascadeType.FEVER, CascadeType.INFLAMMATORY],
  [CascadeType.QUARANTINE, CascadeType.SHUTDOWN, CascadeType.QUARANTINE],
  [CascadeType.FEVER, CascadeType.RESOLUTION, CascadeType.FEVER, CascadeType.RESOLUTION],
];

function detectSpiral(type: CascadeType): boolean {
  cleanupSpiralTracking();
  
  // Same-type threshold
  if (recentCascadeStarts.filter(r => r.type === type).length >= SPIRAL_THRESHOLD) {
    return true;
  }
  
  // Total cascade threshold
  if (recentCascadeStarts.length >= SPIRAL_THRESHOLD * 2) {
    return true;
  }
  
  // Dangerous sequences
  const recentTypes = recentCascadeStarts
    .sort((a, b) => a.startedAt - b.startedAt)
    .map(r => r.type);
  recentTypes.push(type);
  
  for (const dangerous of DANGEROUS_SEQUENCES) {
    if (recentTypes.length >= dangerous.length) {
      const tail = recentTypes.slice(-dangerous.length);
      if (tail.every((t, i) => t === dangerous[i])) return true;
    }
  }
  
  // Ping-pong (A-B-A-B)
  if (recentCascadeStarts.length >= 3) {
    const recent = recentCascadeStarts.slice(-3).map(r => r.type);
    if (recent[0] === recent[2] && recent[0] !== recent[1] && recent[1] === type) {
      return true;
    }
  }
  
  return false;
}
```

---

### 2.2 — Add Reset Functions to Other CSN-3 Components

**File:** `csn3/fever/response.ts` — Add:
```typescript
export function resetFeverResponse(): void {
  stopFeverMonitoring();
  config = { ...DEFAULT_CONFIG };
  feverState = { level: 0, mode: FeverMode.NORMAL, startedAt: null, peakLevel: 0, peakAt: null, triggers: [], breaking: false };
  feverHistory = [];
  skeletonModeCallback = null;
  feverChangeCallback = null;
  initialized = false;
}
```

**File:** `csn3/emitter/broadcaster.ts` — Add:
```typescript
export function resetBroadcaster(): void {
  stopBroadcasting();
  config = { ...DEFAULT_CONFIG };
  signalQueue = [];
  receptors = new Map();
  bindingHistory = [];
  totalSignalsEmitted = 0;
  totalSignalsDelivered = 0;
  totalSignalsExpired = 0;
  totalSignalsFailed = 0;
  broadcasting = false;
  initialized = false;
}
```

**File:** `csn3/chemotaxis/gradient.ts` — Add:
```typescript
export function resetChemotaxis(): void {
  stopGradientUpdates();
  config = { ...DEFAULT_CONFIG };
  gradients = new Map();
  gradientHistory = [];
  initialized = false;
}
```

Also make `removeGradient` async and add WORM receipt for DECAY:
```typescript
export async function removeGradient(gradientId: UniqueId, reason: 'DECAY' | 'MANUAL' | 'MERGED' = 'MANUAL'): Promise<boolean> {
  // ... existing logic ...
  
  if (reason === 'DECAY' && isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.GRADIENT_DECAY,
      GovernanceTier.TIER_I,
      SubsystemClass.IMMUNE,
      {
        evidenceHash: await sha256(`gradient-decay:${gradientId}`),
        description: `Chemotactic gradient decayed: ${gradient.threatType}`,
        gradientId,
        threatType: gradient.threatType,
        source: gradient.source,
        finalStrength: gradient.strength,
      }
    );
  }
  return true;
}
```

---

### 2.3 — Update CSN-3 Index Exports

**File:** `csn3/cascade/index.ts` — Add:
```typescript
export { resetCascadeManager, setGateAuthCallback } from './manager';
```

**File:** `csn3/fever/index.ts` — Add:
```typescript
export { resetFeverResponse } from './response';
```

**File:** `csn3/emitter/index.ts` — Add:
```typescript
export { resetBroadcaster } from './broadcaster';
```

**File:** `csn3/chemotaxis/index.ts` — Add:
```typescript
export { resetChemotaxis } from './gradient';
```

---

## BATCH 3: NEW Hardening Module (Priority: HIGH)

### New Files to Create (7 files)

| File | Description |
|------|-------------|
| `csn3/hardening/index.ts` | Module exports |
| `csn3/hardening/sacred-boundary.ts` | Fail-closed enforcement |
| `csn3/hardening/lockdown.ts` | Multi-2FA + failsafe door |
| `csn3/hardening/idempotent.ts` | Coordinated reset |
| `csn3/hardening/spiral-detection.ts` | Cross-cascade storm prevention |
| `csn3/hardening/gated-emitter.ts` | Signal gate enforcement |
| `csn3/hardening/test.ts` | Test suite |

These files coordinate the gap closures into a unified hardening layer. See the provided zip file for full implementations.

---

## Verification Checklist

After implementation, verify:

- [ ] `setCheckpointEnabled(MODE_CHECK, false)` throws error
- [ ] `passGate()` throws `BindingError` on denied CONSTITUTION_MODIFY
- [ ] `startCascade(SHUTDOWN, ...)` fails without gate callback
- [ ] `startCascade(INFLAMMATORY, ...)` 5x in 10s triggers spiral detection
- [ ] INFLAMMATORY→FEVER→INFLAMMATORY sequence blocked
- [ ] `resetCSN2()` allows re-initialization without restart
- [ ] ATP denial emits `ATP_BUDGET_DENIED` WORM receipt
- [ ] Gradient decay emits `GRADIENT_DECAY` WORM receipt

---

## Summary of Critical Security Fixes

| Vulnerability | Fix | Location |
|---------------|-----|----------|
| Sacred operations return false instead of blocking | Throw `BindingError` | `gate/polymerase.ts` |
| Mandatory checkpoints can be disabled | `MANDATORY_CHECKPOINTS` set | `gate/polymerase.ts` |
| SHUTDOWN/QUARANTINE no TGA1 check | `TGA1_REQUIRED_CASCADES` | `cascade/manager.ts` |
| Same-type-only spiral detection | Cross-cascade + ping-pong | `cascade/manager.ts` |
| Re-init throws instead of reset | `resetXxx()` functions | All components |
| ATP grant/deny unaudited | WORM receipts added | `atp/manager.ts` |
| Gradient decay unaudited | WORM receipt added | `chemotaxis/gradient.ts` |
