/**
 * MutS Scanner (C.4.2)
 * BioLLM Single-Node Governance Layer — CSN-2
 * 
 * MutS (Mismatch Repair Protein S) performs background drift detection.
 * Named after the biological DNA repair mechanism.
 * 
 * Scan Types:
 * - FULL_SCAN: Verify all components (60s interval)
 * - QUICK_SCAN: Verify critical hashes only (5s interval)
 * - INVARIANT_CHECK: Check runtime invariants (1s interval)
 * - EM_SCAN: Check EM/Lorenz state bounds (continuous)
 * 
 * When drift is detected, MutS:
 * 1. Records the mismatch in WORM
 * 2. Assesses severity
 * 3. Determines if self-repairable
 * 4. Notifies MutL coordinator
 * 
 * @module csn2/muts/scanner
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  MismatchType,
  MismatchSeverity,
  HealthState,
  generateId,
  nowMs,
  mismatchDefaultSeverity,
  isWithinSacredBoundary,
} from '../../csn1/types';

import {
  WORMEventType,
  emitReceipt,
  emitMismatch,
  isInitialized as isWORMInitialized,
} from '../../csn1/worm';

import { sha256 } from '../../csn1/worm/crypto';

import {
  verifyManifest,
  verifyComponent,
  getCriticalComponents,
  isManifestInitialized,
  ManifestVerificationResult,
} from '../manifest';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Scan types with different frequencies and depths
 */
export enum ScanType {
  /** Full verification of all components */
  FULL_SCAN = 'FULL_SCAN',
  
  /** Quick check of critical hashes only */
  QUICK_SCAN = 'QUICK_SCAN',
  
  /** Runtime invariant verification */
  INVARIANT_CHECK = 'INVARIANT_CHECK',
  
  /** EM/Lorenz state bounds check */
  EM_SCAN = 'EM_SCAN',
}

/**
 * Mismatch record from MutS detection
 */
export interface MutSMismatch {
  /** Unique identifier */
  mismatchId: UniqueId;
  
  /** Type of mismatch */
  type: MismatchType;
  
  /** Severity assessment */
  severity: MismatchSeverity;
  
  /** When detected */
  detectedAt: EpochMs;
  
  /** Which scan found it */
  detectedBy: ScanType;
  
  /** Target that mismatched */
  target: {
    path: string;
    component?: string;
    expectedValue?: unknown;
    actualValue?: unknown;
    expectedHash?: Hash256;
    actualHash?: Hash256;
  };
  
  /** Whether MutL can self-repair */
  selfRepairable: boolean;
  
  /** Suggested repair action */
  suggestedAction?: string;
  
  /** WORM receipt ID */
  wormReceiptId?: UniqueId;
  
  /** Whether MutL has been notified */
  mutlNotified: boolean;
  
  /** Current status */
  status: 'DETECTED' | 'NOTIFIED' | 'REPAIRING' | 'REPAIRED' | 'ESCALATED' | 'UNRESOLVED';
}

/**
 * Scan result
 */
export interface ScanResult {
  /** Scan identifier */
  scanId: UniqueId;
  
  /** Type of scan */
  scanType: ScanType;
  
  /** When scan started */
  startedAt: EpochMs;
  
  /** When scan completed */
  completedAt: EpochMs;
  
  /** Duration in milliseconds */
  durationMs: number;
  
  /** Number of items checked */
  itemsChecked: number;
  
  /** Number of mismatches found */
  mismatchesFound: number;
  
  /** The mismatches */
  mismatches: MutSMismatch[];
  
  /** Overall scan passed */
  passed: boolean;
}

/**
 * EM state for bounds checking
 */
export interface EMState {
  x: number;
  y: number;
  z: number;
  alpha: number;
  stabilityScore: number;
  cognitiveMode: string;
}

/**
 * EM bounds configuration
 */
export interface EMBounds {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  zMin: number;
  zMax: number;
  alphaMax: number;
  stabilityMin: number;
}

/**
 * Invariant definition
 */
export interface Invariant {
  id: string;
  name: string;
  description: string;
  check: () => Promise<boolean>;
  severity: MismatchSeverity;
  selfRepairable: boolean;
  repairAction?: string;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * MutS Scanner configuration
 */
export interface MutSConfig {
  /** Full scan interval (ms) */
  fullScanIntervalMs: number;
  
  /** Quick scan interval (ms) */
  quickScanIntervalMs: number;
  
  /** Invariant check interval (ms) */
  invariantCheckIntervalMs: number;
  
  /** EM scan interval (ms) */
  emScanIntervalMs: number;
  
  /** Maximum mismatches before HALT */
  maxMismatchesBeforeHalt: number;
  
  /** EM bounds */
  emBounds: EMBounds;
}

const DEFAULT_CONFIG: MutSConfig = {
  fullScanIntervalMs: 60000,      // 1 minute
  quickScanIntervalMs: 5000,      // 5 seconds
  invariantCheckIntervalMs: 1000, // 1 second
  emScanIntervalMs: 100,          // 100ms (continuous)
  maxMismatchesBeforeHalt: 5,
  emBounds: {
    xMin: -50,
    xMax: 50,
    yMin: -50,
    yMax: 50,
    zMin: 0,
    zMax: 100,
    alphaMax: 0.15, // HOX limit
    stabilityMin: 0.2,
  },
};

// =============================================================================
// STATE
// =============================================================================

let config: MutSConfig = { ...DEFAULT_CONFIG };
let initialized = false;
let scanning = false;

// Scan intervals
let fullScanInterval: ReturnType<typeof setInterval> | null = null;
let quickScanInterval: ReturnType<typeof setInterval> | null = null;
let invariantCheckInterval: ReturnType<typeof setInterval> | null = null;
let emScanInterval: ReturnType<typeof setInterval> | null = null;

// Mismatch tracking
let activeMismatches: Map<UniqueId, MutSMismatch> = new Map();
let mismatchHistory: MutSMismatch[] = [];
let totalMismatchCount = 0;

// Invariants
const invariants: Map<string, Invariant> = new Map();

// EM state provider (injected)
let emStateProvider: (() => EMState) | null = null;

// MutL notification callback
let mutlNotifyCallback: ((mismatch: MutSMismatch) => Promise<void>) | null = null;

// Scan history
let scanHistory: ScanResult[] = [];
const MAX_SCAN_HISTORY = 100;

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize MutS Scanner
 */
export function initMutS(
  userConfig: Partial<MutSConfig> = {},
  callbacks?: {
    emStateProvider?: () => EMState;
    mutlNotify?: (mismatch: MutSMismatch) => Promise<void>;
  }
): void {
  if (initialized) {
    throw new Error('MutS Scanner already initialized');
  }
  
  config = { ...DEFAULT_CONFIG, ...userConfig };
  
  if (callbacks?.emStateProvider) {
    emStateProvider = callbacks.emStateProvider;
  }
  
  if (callbacks?.mutlNotify) {
    mutlNotifyCallback = callbacks.mutlNotify;
  }
  
  initialized = true;
}

/**
 * Start scanning
 */
export function startScanning(): void {
  if (!initialized) {
    throw new Error('MutS Scanner not initialized');
  }
  
  if (scanning) {
    return;
  }
  
  scanning = true;
  
  // Start scan intervals
  fullScanInterval = setInterval(runFullScan, config.fullScanIntervalMs);
  quickScanInterval = setInterval(runQuickScan, config.quickScanIntervalMs);
  invariantCheckInterval = setInterval(runInvariantCheck, config.invariantCheckIntervalMs);
  
  if (emStateProvider) {
    emScanInterval = setInterval(runEMScan, config.emScanIntervalMs);
  }
  
  // Run initial scans
  setTimeout(runQuickScan, 100);
}

/**
 * Stop scanning
 */
export function stopScanning(): void {
  if (fullScanInterval) clearInterval(fullScanInterval);
  if (quickScanInterval) clearInterval(quickScanInterval);
  if (invariantCheckInterval) clearInterval(invariantCheckInterval);
  if (emScanInterval) clearInterval(emScanInterval);
  
  fullScanInterval = null;
  quickScanInterval = null;
  invariantCheckInterval = null;
  emScanInterval = null;
  scanning = false;
}

// =============================================================================
// SCAN OPERATIONS
// =============================================================================

/**
 * Run a full scan (all components)
 */
export async function runFullScan(): Promise<ScanResult> {
  const scanId = generateId();
  const startedAt = nowMs();
  const mismatches: MutSMismatch[] = [];
  let itemsChecked = 0;
  
  // Emit scan start
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.MUTS_SCAN_START,
      GovernanceTier.TIER_I,
      SubsystemClass.SECURITY,
      {
        evidenceHash: await sha256(`scan:${scanId}:full`),
        description: 'MutS full scan started',
        scanId,
        scanType: ScanType.FULL_SCAN,
      }
    );
  }
  
  // Verify manifest
  if (isManifestInitialized()) {
    const manifestResult = await verifyManifest();
    itemsChecked += manifestResult.passedComponents.length + manifestResult.failedComponents.length;
    
    // Convert failed components to mismatches
    for (const failed of manifestResult.failedComponents) {
      const mismatch = await createMismatch(
        MismatchType.CONFIG_DRIFT, // Could be more specific based on component type
        ScanType.FULL_SCAN,
        {
          path: `manifest.${failed.componentId}`,
          component: failed.componentId,
          expectedHash: failed.expectedHash,
          actualHash: failed.actualHash,
        },
        failed.reason
      );
      mismatches.push(mismatch);
    }
  }
  
  // Check all invariants
  for (const invariant of invariants.values()) {
    itemsChecked++;
    try {
      const passed = await invariant.check();
      if (!passed) {
        const mismatch = await createMismatch(
          MismatchType.INVARIANT_VIOLATION,
          ScanType.FULL_SCAN,
          {
            path: `invariant.${invariant.id}`,
            expectedValue: true,
            actualValue: false,
          },
          `Invariant failed: ${invariant.name}`,
          invariant.severity,
          invariant.selfRepairable,
          invariant.repairAction
        );
        mismatches.push(mismatch);
      }
    } catch (error) {
      const mismatch = await createMismatch(
        MismatchType.INVARIANT_VIOLATION,
        ScanType.FULL_SCAN,
        {
          path: `invariant.${invariant.id}`,
          expectedValue: 'no error',
          actualValue: (error as Error).message,
        },
        `Invariant check error: ${(error as Error).message}`,
        MismatchSeverity.HIGH,
        false
      );
      mismatches.push(mismatch);
    }
  }
  
  const completedAt = nowMs();
  
  const result: ScanResult = {
    scanId,
    scanType: ScanType.FULL_SCAN,
    startedAt,
    completedAt,
    durationMs: completedAt - startedAt,
    itemsChecked,
    mismatchesFound: mismatches.length,
    mismatches,
    passed: mismatches.length === 0,
  };
  
  // Store result
  addScanResult(result);
  
  // Emit scan complete
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.MUTS_SCAN_COMPLETE,
      GovernanceTier.TIER_I,
      SubsystemClass.SECURITY,
      {
        evidenceHash: await sha256(`scan:${scanId}:complete:${mismatches.length}`),
        description: `MutS full scan completed: ${mismatches.length} mismatches`,
        scanId,
        itemsChecked,
        mismatchesFound: mismatches.length,
        passed: result.passed,
      }
    );
  }
  
  return result;
}

/**
 * Run a quick scan (critical components only)
 */
export async function runQuickScan(): Promise<ScanResult> {
  const scanId = generateId();
  const startedAt = nowMs();
  const mismatches: MutSMismatch[] = [];
  let itemsChecked = 0;
  
  // Check critical components only
  if (isManifestInitialized()) {
    const criticalComponents = getCriticalComponents();
    
    for (const component of criticalComponents) {
      itemsChecked++;
      const result = await verifyComponent(component.id);
      
      if (!result.valid) {
        const severity = MismatchSeverity.CRITICAL; // Critical components = critical severity
        const mismatch = await createMismatch(
          getComponentMismatchType(component.id),
          ScanType.QUICK_SCAN,
          {
            path: `manifest.${component.id}`,
            component: component.id,
            expectedHash: result.expectedHash,
            actualHash: result.actualHash,
          },
          result.reason || 'Critical component drift',
          severity,
          false // Critical components are not self-repairable
        );
        mismatches.push(mismatch);
      }
    }
  }
  
  const completedAt = nowMs();
  
  const result: ScanResult = {
    scanId,
    scanType: ScanType.QUICK_SCAN,
    startedAt,
    completedAt,
    durationMs: completedAt - startedAt,
    itemsChecked,
    mismatchesFound: mismatches.length,
    mismatches,
    passed: mismatches.length === 0,
  };
  
  addScanResult(result);
  return result;
}

/**
 * Run invariant check
 */
export async function runInvariantCheck(): Promise<ScanResult> {
  const scanId = generateId();
  const startedAt = nowMs();
  const mismatches: MutSMismatch[] = [];
  let itemsChecked = 0;
  
  for (const invariant of invariants.values()) {
    itemsChecked++;
    try {
      const passed = await invariant.check();
      if (!passed) {
        const mismatch = await createMismatch(
          MismatchType.INVARIANT_VIOLATION,
          ScanType.INVARIANT_CHECK,
          {
            path: `invariant.${invariant.id}`,
            expectedValue: true,
            actualValue: false,
          },
          `Invariant failed: ${invariant.name}`,
          invariant.severity,
          invariant.selfRepairable,
          invariant.repairAction
        );
        mismatches.push(mismatch);
      }
    } catch (error) {
      // Invariant check threw - this is itself a violation
      const mismatch = await createMismatch(
        MismatchType.INVARIANT_VIOLATION,
        ScanType.INVARIANT_CHECK,
        {
          path: `invariant.${invariant.id}`,
        },
        `Invariant error: ${(error as Error).message}`,
        MismatchSeverity.HIGH,
        false
      );
      mismatches.push(mismatch);
    }
  }
  
  const completedAt = nowMs();
  
  const result: ScanResult = {
    scanId,
    scanType: ScanType.INVARIANT_CHECK,
    startedAt,
    completedAt,
    durationMs: completedAt - startedAt,
    itemsChecked,
    mismatchesFound: mismatches.length,
    mismatches,
    passed: mismatches.length === 0,
  };
  
  addScanResult(result);
  return result;
}

/**
 * Run EM state bounds check
 */
export async function runEMScan(): Promise<ScanResult> {
  const scanId = generateId();
  const startedAt = nowMs();
  const mismatches: MutSMismatch[] = [];
  
  if (!emStateProvider) {
    return {
      scanId,
      scanType: ScanType.EM_SCAN,
      startedAt,
      completedAt: nowMs(),
      durationMs: 0,
      itemsChecked: 0,
      mismatchesFound: 0,
      mismatches: [],
      passed: true,
    };
  }
  
  const emState = emStateProvider();
  const bounds = config.emBounds;
  
  // Check x bounds
  if (emState.x < bounds.xMin || emState.x > bounds.xMax) {
    const mismatch = await createMismatch(
      MismatchType.EM_DRIFT,
      ScanType.EM_SCAN,
      {
        path: 'em.x',
        expectedValue: `[${bounds.xMin}, ${bounds.xMax}]`,
        actualValue: emState.x,
      },
      `EM x out of bounds: ${emState.x}`,
      MismatchSeverity.HIGH,
      true,
      'DAMP_EM_COUPLING'
    );
    mismatches.push(mismatch);
  }
  
  // Check y bounds
  if (emState.y < bounds.yMin || emState.y > bounds.yMax) {
    const mismatch = await createMismatch(
      MismatchType.EM_DRIFT,
      ScanType.EM_SCAN,
      {
        path: 'em.y',
        expectedValue: `[${bounds.yMin}, ${bounds.yMax}]`,
        actualValue: emState.y,
      },
      `EM y out of bounds: ${emState.y}`,
      MismatchSeverity.HIGH,
      true,
      'DAMP_EM_COUPLING'
    );
    mismatches.push(mismatch);
  }
  
  // Check z bounds
  if (emState.z < bounds.zMin || emState.z > bounds.zMax) {
    const mismatch = await createMismatch(
      MismatchType.EM_DRIFT,
      ScanType.EM_SCAN,
      {
        path: 'em.z',
        expectedValue: `[${bounds.zMin}, ${bounds.zMax}]`,
        actualValue: emState.z,
      },
      `EM z out of bounds: ${emState.z}`,
      MismatchSeverity.HIGH,
      true,
      'DAMP_EM_COUPLING'
    );
    mismatches.push(mismatch);
  }
  
  // Check alpha (coupling) - HOX enforced
  if (emState.alpha > bounds.alphaMax) {
    const mismatch = await createMismatch(
      MismatchType.EM_DRIFT,
      ScanType.EM_SCAN,
      {
        path: 'em.alpha',
        expectedValue: `<= ${bounds.alphaMax}`,
        actualValue: emState.alpha,
      },
      `EM alpha exceeds HOX limit: ${emState.alpha} > ${bounds.alphaMax}`,
      MismatchSeverity.CRITICAL,
      true,
      'DAMP_EM_COUPLING'
    );
    mismatches.push(mismatch);
  }
  
  // Check stability score
  if (emState.stabilityScore < bounds.stabilityMin) {
    const mismatch = await createMismatch(
      MismatchType.LORENZ_DIVERGENCE,
      ScanType.EM_SCAN,
      {
        path: 'em.stabilityScore',
        expectedValue: `>= ${bounds.stabilityMin}`,
        actualValue: emState.stabilityScore,
      },
      `Lorenz stability below threshold: ${emState.stabilityScore}`,
      MismatchSeverity.CRITICAL,
      true,
      'FORCE_CONSOLIDATE'
    );
    mismatches.push(mismatch);
  }
  
  const completedAt = nowMs();
  
  const result: ScanResult = {
    scanId,
    scanType: ScanType.EM_SCAN,
    startedAt,
    completedAt,
    durationMs: completedAt - startedAt,
    itemsChecked: 5, // x, y, z, alpha, stability
    mismatchesFound: mismatches.length,
    mismatches,
    passed: mismatches.length === 0,
  };
  
  // Don't store EM scans in history (too frequent)
  // But do track mismatches
  
  return result;
}

// =============================================================================
// MISMATCH MANAGEMENT
// =============================================================================

/**
 * Create and register a mismatch
 */
async function createMismatch(
  type: MismatchType,
  detectedBy: ScanType,
  target: MutSMismatch['target'],
  reason: string,
  severity?: MismatchSeverity,
  selfRepairable?: boolean,
  suggestedAction?: string
): Promise<MutSMismatch> {
  const mismatchId = generateId();
  const now = nowMs();
  
  // Determine severity
  const actualSeverity = severity ?? mismatchDefaultSeverity(type);
  
  // Determine if self-repairable
  const actualSelfRepairable = selfRepairable ?? determineSelfRepairable(type, suggestedAction);
  
  const mismatch: MutSMismatch = {
    mismatchId,
    type,
    severity: actualSeverity,
    detectedAt: now,
    detectedBy,
    target,
    selfRepairable: actualSelfRepairable,
    suggestedAction,
    mutlNotified: false,
    status: 'DETECTED',
  };
  
  // Store mismatch
  activeMismatches.set(mismatchId, mismatch);
  totalMismatchCount++;
  
  // Emit to WORM
  if (isWORMInitialized()) {
    const receipt = await emitMismatch(
      mismatchId,
      type,
      actualSeverity,
      target,
      actualSelfRepairable,
      SubsystemClass.SECURITY
    );
    mismatch.wormReceiptId = receipt.receiptId;
  }
  
  // Notify MutL
  if (mutlNotifyCallback) {
    try {
      await mutlNotifyCallback(mismatch);
      mismatch.mutlNotified = true;
      mismatch.status = 'NOTIFIED';
    } catch (error) {
      console.error('Failed to notify MutL:', error);
    }
  }
  
  return mismatch;
}

/**
 * Update mismatch status
 */
export function updateMismatchStatus(
  mismatchId: UniqueId,
  status: MutSMismatch['status']
): void {
  const mismatch = activeMismatches.get(mismatchId);
  if (mismatch) {
    mismatch.status = status;
    
    // Move to history if resolved
    if (status === 'REPAIRED' || status === 'ESCALATED' || status === 'UNRESOLVED') {
      activeMismatches.delete(mismatchId);
      mismatchHistory.push(mismatch);
    }
  }
}

/**
 * Determine if a mismatch type is self-repairable
 */
function determineSelfRepairable(type: MismatchType, action?: string): boolean {
  if (action) {
    return isWithinSacredBoundary(action);
  }
  
  switch (type) {
    case MismatchType.CONFIG_DRIFT:
      return true; // Can reload config
    case MismatchType.EM_DRIFT:
      return true; // Can damp coupling
    case MismatchType.LORENZ_DIVERGENCE:
      return true; // Can force consolidate
    case MismatchType.INVARIANT_VIOLATION:
      return false; // Depends on invariant
    case MismatchType.CODE_DRIFT:
    case MismatchType.CONSTITUTIONAL_DRIFT:
    case MismatchType.HOX_DRIFT:
      return false; // Requires TGA1
    default:
      return false;
  }
}

/**
 * Get mismatch type for a component
 */
function getComponentMismatchType(componentId: string): MismatchType {
  if (componentId.includes('constitution')) {
    return MismatchType.CONSTITUTIONAL_DRIFT;
  }
  if (componentId.includes('hox')) {
    return MismatchType.HOX_DRIFT;
  }
  if (componentId.includes('code')) {
    return MismatchType.CODE_DRIFT;
  }
  return MismatchType.CONFIG_DRIFT;
}

// =============================================================================
// INVARIANT REGISTRATION
// =============================================================================

/**
 * Register an invariant for checking
 */
export function registerInvariant(invariant: Invariant): void {
  invariants.set(invariant.id, invariant);
}

/**
 * Unregister an invariant
 */
export function unregisterInvariant(invariantId: string): void {
  invariants.delete(invariantId);
}

/**
 * Get all registered invariants
 */
export function getInvariants(): Invariant[] {
  return Array.from(invariants.values());
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get active mismatches
 */
export function getActiveMismatches(): MutSMismatch[] {
  return Array.from(activeMismatches.values());
}

/**
 * Get mismatch by ID
 */
export function getMismatch(mismatchId: UniqueId): MutSMismatch | undefined {
  return activeMismatches.get(mismatchId) || 
         mismatchHistory.find(m => m.mismatchId === mismatchId);
}

/**
 * Get mismatch history
 */
export function getMismatchHistory(): MutSMismatch[] {
  return [...mismatchHistory];
}

/**
 * Get scan history
 */
export function getScanHistory(): ScanResult[] {
  return [...scanHistory];
}

/**
 * Get MutS status
 */
export function getMutSStatus(): {
  initialized: boolean;
  scanning: boolean;
  activeMismatchCount: number;
  totalMismatchCount: number;
  lastFullScan: ScanResult | undefined;
  lastQuickScan: ScanResult | undefined;
} {
  const fullScans = scanHistory.filter(s => s.scanType === ScanType.FULL_SCAN);
  const quickScans = scanHistory.filter(s => s.scanType === ScanType.QUICK_SCAN);
  
  return {
    initialized,
    scanning,
    activeMismatchCount: activeMismatches.size,
    totalMismatchCount,
    lastFullScan: fullScans[fullScans.length - 1],
    lastQuickScan: quickScans[quickScans.length - 1],
  };
}

/**
 * Check if scanning
 */
export function isScanning(): boolean {
  return scanning;
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Add scan result to history
 */
function addScanResult(result: ScanResult): void {
  scanHistory.push(result);
  
  // Trim history
  if (scanHistory.length > MAX_SCAN_HISTORY) {
    scanHistory = scanHistory.slice(-MAX_SCAN_HISTORY);
  }
}

/**
 * Set EM state provider
 */
export function setEMStateProvider(provider: () => EMState): void {
  emStateProvider = provider;
}

/**
 * Set MutL notify callback
 */
export function setMutLNotifyCallback(callback: (mismatch: MutSMismatch) => Promise<void>): void {
  mutlNotifyCallback = callback;
}
