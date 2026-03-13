/**
 * MutS Scanner (C.4.2)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  MismatchType,
  MismatchSeverity,
  mismatchDefaultSeverity,
  isWithinSacredBoundary,
  createEpochMs,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { sha256, generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';
import {
  verifyManifest,
  verifyComponent,
  getCriticalComponents,
  isManifestInitialized,
} from '../manifest';

export enum ScanType {
  FULL_SCAN = 'FULL_SCAN',
  QUICK_SCAN = 'QUICK_SCAN',
  INVARIANT_CHECK = 'INVARIANT_CHECK',
  EM_SCAN = 'EM_SCAN',
}

export interface MutSMismatch {
  mismatchId: UniqueId;
  type: MismatchType;
  severity: MismatchSeverity;
  detectedAt: EpochMs;
  detectedBy: ScanType;
  target: {
    path: string;
    component?: string;
    expectedValue?: unknown;
    actualValue?: unknown;
    expectedHash?: Hash256;
    actualHash?: Hash256;
  };
  selfRepairable: boolean;
  suggestedAction?: string;
  wormReceiptId?: UniqueId;
  mutlNotified: boolean;
  status: 'DETECTED' | 'NOTIFIED' | 'REPAIRING' | 'REPAIRED' | 'ESCALATED' | 'UNRESOLVED';
}

export interface ScanResult {
  scanId: UniqueId;
  scanType: ScanType;
  startedAt: EpochMs;
  completedAt: EpochMs;
  durationMs: number;
  itemsChecked: number;
  mismatchesFound: number;
  mismatches: MutSMismatch[];
  passed: boolean;
}

export interface EMState {
  x: number;
  y: number;
  z: number;
  alpha: number;
  stabilityScore: number;
  cognitiveMode: string;
}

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

export interface Invariant {
  id: string;
  name: string;
  description: string;
  check: () => Promise<boolean>;
  severity: MismatchSeverity;
  selfRepairable: boolean;
  repairAction?: string;
}

export interface MutSConfig {
  fullScanIntervalMs: number;
  quickScanIntervalMs: number;
  invariantCheckIntervalMs: number;
  emScanIntervalMs: number;
  maxMismatchesBeforeHalt: number;
  emBounds: EMBounds;
}

const DEFAULT_CONFIG: MutSConfig = {
  fullScanIntervalMs: 60000,
  quickScanIntervalMs: 5000,
  invariantCheckIntervalMs: 1000,
  emScanIntervalMs: 100,
  maxMismatchesBeforeHalt: 5,
  emBounds: {
    xMin: -50,
    xMax: 50,
    yMin: -50,
    yMax: 50,
    zMin: 0,
    zMax: 100,
    alphaMax: 0.15,
    stabilityMin: 0.2,
  },
};

let config: MutSConfig = { ...DEFAULT_CONFIG };
let initialized = false;
let scanning = false;
let fullScanInterval: ReturnType<typeof setInterval> | null = null;
let quickScanInterval: ReturnType<typeof setInterval> | null = null;
let invariantCheckInterval: ReturnType<typeof setInterval> | null = null;
let emScanInterval: ReturnType<typeof setInterval> | null = null;
let activeMismatches: Map<UniqueId, MutSMismatch> = new Map();
let mismatchHistory: MutSMismatch[] = [];
let totalMismatchCount = 0;
const invariants: Map<string, Invariant> = new Map();
let emStateProvider: (() => EMState) | null = null;
let mutlNotifyCallback: ((mismatch: MutSMismatch) => Promise<void>) | null = null;
let scanHistory: ScanResult[] = [];
const MAX_SCAN_HISTORY = 100;

export function initMutS(
  userConfig: Partial<MutSConfig> = {},
  callbacks?: {
    emStateProvider?: () => EMState;
    mutlNotify?: (mismatch: MutSMismatch) => Promise<void>;
  }
): void {
  if (initialized) {
    return;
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

export function startScanning(): void {
  if (!initialized) throw new Error('MutS Scanner not initialized');
  if (scanning) return;

  scanning = true;

  fullScanInterval = setInterval(() => { runFullScan().catch(console.error); }, config.fullScanIntervalMs);
  quickScanInterval = setInterval(() => { runQuickScan().catch(console.error); }, config.quickScanIntervalMs);
  invariantCheckInterval = setInterval(() => { runInvariantCheck().catch(console.error); }, config.invariantCheckIntervalMs);

  if (emStateProvider) {
    emScanInterval = setInterval(() => { runEMScan().catch(console.error); }, config.emScanIntervalMs);
  }

  setTimeout(() => { runQuickScan().catch(console.error); }, 100);
}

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

export function isScanning(): boolean {
  return scanning;
}

async function createMismatch(
  type: MismatchType,
  detectedBy: ScanType,
  target: MutSMismatch['target'],
  reason: string,
  severity?: MismatchSeverity,
  selfRepairable?: boolean,
  suggestedAction?: string
): Promise<MutSMismatch> {
  const mismatch: MutSMismatch = {
    mismatchId: generateId('muts_mm'),
    type,
    severity: severity ?? mismatchDefaultSeverity(type),
    detectedAt: createEpochMs(Date.now()),
    detectedBy,
    target,
    selfRepairable: selfRepairable ?? isWithinSacredBoundary(suggestedAction || ''),
    suggestedAction,
    mutlNotified: false,
    status: 'DETECTED',
  };

  activeMismatches.set(mismatch.mismatchId, mismatch);
  mismatchHistory.push(mismatch);
  totalMismatchCount++;

  const csn1 = getCSN1();
  if (csn1) {
    const result = await csn1.emit(
      WORMEventType.MISMATCH_DETECTED,
      { eventType: WORMEventType.MISMATCH_DETECTED, message: reason, data: { type, target: target.path, severity: mismatch.severity } } as GenericPayload,
      mismatch.severity === MismatchSeverity.CRITICAL ? GovernanceTier.TIER_II : GovernanceTier.TIER_I
    );
    if (result.receipt) {
      mismatch.wormReceiptId = result.receipt.id;
    }
  }

  if (mutlNotifyCallback) {
    mismatch.status = 'NOTIFIED';
    mismatch.mutlNotified = true;
    await mutlNotifyCallback(mismatch);
  }

  return mismatch;
}

function addScanResult(result: ScanResult): void {
  scanHistory.push(result);
  if (scanHistory.length > MAX_SCAN_HISTORY) {
    scanHistory.shift();
  }
}

export async function runFullScan(): Promise<ScanResult> {
  const scanId = generateId('scan');
  const startedAt = createEpochMs(Date.now());
  const mismatches: MutSMismatch[] = [];
  let itemsChecked = 0;

  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.MUTS_SCAN_START,
      { eventType: WORMEventType.MUTS_SCAN_START, message: 'MutS full scan started', data: { scanId, scanType: ScanType.FULL_SCAN } } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }

  if (isManifestInitialized()) {
    const manifestResult = await verifyManifest();
    itemsChecked += manifestResult.passedComponents.length + manifestResult.failedComponents.length;

    for (const failed of manifestResult.failedComponents) {
      const mismatch = await createMismatch(
        MismatchType.CONFIG_DRIFT,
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

  for (const invariant of invariants.values()) {
    itemsChecked++;
    try {
      const passed = await invariant.check();
      if (!passed) {
        const mismatch = await createMismatch(
          MismatchType.INVARIANT_VIOLATION,
          ScanType.FULL_SCAN,
          { path: `invariant.${invariant.id}`, expectedValue: true, actualValue: false },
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
        { path: `invariant.${invariant.id}`, expectedValue: 'no error', actualValue: (error as Error).message },
        `Invariant check error: ${(error as Error).message}`,
        MismatchSeverity.HIGH,
        false
      );
      mismatches.push(mismatch);
    }
  }

  const completedAt = createEpochMs(Date.now());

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

  addScanResult(result);

  if (csn1) {
    await csn1.emit(
      WORMEventType.MUTS_SCAN_COMPLETE,
      { eventType: WORMEventType.MUTS_SCAN_COMPLETE, message: `MutS full scan completed: ${mismatches.length} mismatches`, data: { scanId, itemsChecked, mismatchesFound: mismatches.length, passed: result.passed } } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }

  return result;
}

export async function runQuickScan(): Promise<ScanResult> {
  const scanId = generateId('scan');
  const startedAt = createEpochMs(Date.now());
  const mismatches: MutSMismatch[] = [];
  let itemsChecked = 0;

  if (isManifestInitialized()) {
    const criticalComponents = getCriticalComponents();
    for (const component of criticalComponents) {
      itemsChecked++;
      const result = await verifyComponent(component.id);
      if (!result.valid) {
        const mismatch = await createMismatch(
          MismatchType.CONFIG_DRIFT,
          ScanType.QUICK_SCAN,
          { path: `manifest.${component.id}`, component: component.id, expectedHash: result.expectedHash, actualHash: result.actualHash },
          result.reason || 'Critical component drift',
          MismatchSeverity.CRITICAL,
          false
        );
        mismatches.push(mismatch);
      }
    }
  }

  const completedAt = createEpochMs(Date.now());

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

export async function runInvariantCheck(): Promise<ScanResult> {
  const scanId = generateId('scan');
  const startedAt = createEpochMs(Date.now());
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
          { path: `invariant.${invariant.id}`, expectedValue: true, actualValue: false },
          `Invariant failed: ${invariant.name}`,
          invariant.severity,
          invariant.selfRepairable,
          invariant.repairAction
        );
        mismatches.push(mismatch);
      }
    } catch {
      // Skip errors in invariant checks during quick runs
    }
  }

  const completedAt = createEpochMs(Date.now());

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

export async function runEMScan(): Promise<ScanResult> {
  const scanId = generateId('scan');
  const startedAt = createEpochMs(Date.now());
  const mismatches: MutSMismatch[] = [];
  let itemsChecked = 0;

  if (emStateProvider) {
    const state = emStateProvider();
    const bounds = config.emBounds;

    const checks: Array<{ param: string; value: number; min?: number; max?: number }> = [
      { param: 'x', value: state.x, min: bounds.xMin, max: bounds.xMax },
      { param: 'y', value: state.y, min: bounds.yMin, max: bounds.yMax },
      { param: 'z', value: state.z, min: bounds.zMin, max: bounds.zMax },
      { param: 'alpha', value: state.alpha, max: bounds.alphaMax },
      { param: 'stabilityScore', value: state.stabilityScore, min: bounds.stabilityMin },
    ];

    for (const check of checks) {
      itemsChecked++;
      let outOfBounds = false;

      if (check.min !== undefined && check.value < check.min) outOfBounds = true;
      if (check.max !== undefined && check.value > check.max) outOfBounds = true;

      if (outOfBounds) {
        const mismatch = await createMismatch(
          MismatchType.EM_DRIFT,
          ScanType.EM_SCAN,
          { path: `em.${check.param}`, expectedValue: `[${check.min ?? '-∞'}, ${check.max ?? '∞'}]`, actualValue: check.value },
          `EM parameter ${check.param} out of bounds`,
          MismatchSeverity.HIGH,
          true,
          'DAMP_EM_COUPLING'
        );
        mismatches.push(mismatch);
      }
    }
  }

  const completedAt = createEpochMs(Date.now());

  const result: ScanResult = {
    scanId,
    scanType: ScanType.EM_SCAN,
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

export function updateMismatchStatus(mismatchId: UniqueId, status: MutSMismatch['status']): void {
  const mismatch = activeMismatches.get(mismatchId);
  if (mismatch) {
    mismatch.status = status;
    if (status === 'REPAIRED' || status === 'ESCALATED') {
      activeMismatches.delete(mismatchId);
    }
  }
}

export function getActiveMismatches(): MutSMismatch[] {
  return Array.from(activeMismatches.values());
}

export function getMismatch(mismatchId: UniqueId): MutSMismatch | undefined {
  return activeMismatches.get(mismatchId) || mismatchHistory.find(m => m.mismatchId === mismatchId);
}

export function getMismatchHistory(): MutSMismatch[] {
  return [...mismatchHistory];
}

export function registerInvariant(invariant: Invariant): void {
  invariants.set(invariant.id, invariant);
}

export function unregisterInvariant(invariantId: string): void {
  invariants.delete(invariantId);
}

export function getInvariants(): Invariant[] {
  return Array.from(invariants.values());
}

export function getScanHistory(): ScanResult[] {
  return [...scanHistory];
}

export function getMutSStatus(): {
  initialized: boolean;
  scanning: boolean;
  activeMismatchCount: number;
  totalMismatchCount: number;
  invariantCount: number;
  scanCount: number;
} {
  return {
    initialized,
    scanning,
    activeMismatchCount: activeMismatches.size,
    totalMismatchCount,
    invariantCount: invariants.size,
    scanCount: scanHistory.length,
  };
}

export function setEMStateProvider(provider: () => EMState): void {
  emStateProvider = provider;
}

export function setMutLNotifyCallback(callback: (mismatch: MutSMismatch) => Promise<void>): void {
  mutlNotifyCallback = callback;
}

export function resetMutS(): void {
  stopScanning();
  initialized = false;
  activeMismatches.clear();
  mismatchHistory = [];
  totalMismatchCount = 0;
  invariants.clear();
  scanHistory = [];
  emStateProvider = null;
  mutlNotifyCallback = null;
  config = { ...DEFAULT_CONFIG };
}
