/**
 * CSN-2 Dynamical Sentinel
 * =========================
 * 
 * Stage 2 of the 7-Stage Biological Seal
 * 
 * Adds runtime governance to CSN-1's structural foundation:
 * - Constitutional Manifest (C.4.1) - Cryptographic ground truth
 * - MutS Scanner (C.4.2) - Background drift detection
 * - MutL Coordinator (C.4.3) - Repair orchestration
 * - ATP Manager (C.4.4) - Cognitive budget
 * - HOX Checker (C.4.5) - Behavioral constraints
 * - Polymerase Gate - 11-point execution checkpoint
 */

export * from './manifest';
export { 
  ScanType,
  initMutS, 
  startScanning,
  stopScanning,
  isScanning,
  runFullScan,
  runQuickScan,
  runInvariantCheck,
  runEMScan,
  updateMismatchStatus,
  getActiveMismatches,
  getMismatch,
  getMismatchHistory,
  registerInvariant,
  unregisterInvariant,
  getInvariants,
  getScanHistory,
  getMutSStatus,
  setEMStateProvider,
  setMutLNotifyCallback,
  resetMutS,
} from './muts';
export type { MutSMismatch, ScanResult, EMState, EMBounds, Invariant, MutSConfig } from './muts';
export * from './mutl';
export * from './atp';
export * from './hox';
export * from './gate';

export { SubsystemClass, GovernanceTier, AuthScope } from '../csn1/types/primitives';

import { SubsystemClass, GovernanceTier, AuthScope, createHash256 } from '../csn1/types/primitives';
import { getCSN1 } from '../csn1';
import { sha256 } from '../csn1/crypto';

import { initManifest, resetManifest, ComponentType } from './manifest';
import { initMutS, resetMutS, setMutLNotifyCallback, EMState } from './muts';
import { initMutL, resetMutL, handleMismatch } from './mutl';
import { initATP, resetATP } from './atp';
import { initHOX, resetHOX } from './hox';
import { initGate, resetGate } from './gate';

export interface CSN2Config {
  tga1Id: string;
  manifestVersion?: string;
  atpPoolSize?: number;
  emStateProvider?: () => EMState;
}

let csn2Initialized = false;

export async function initCSN2(config: CSN2Config): Promise<void> {
  if (csn2Initialized) {
    return;
  }

  const csn1 = getCSN1();
  if (!csn1) {
    throw new Error('CSN-1 must be initialized before CSN-2');
  }

  const constitutionHash = await sha256('biollm:constitution:v1');
  const codeHash = await sha256('biollm:code:v1');
  const canonicalHash = await sha256(`${constitutionHash}:${codeHash}`);

  await initManifest({
    version: config.manifestVersion || '1.0.0',
    tga1Id: config.tga1Id,
    canonicalHash: createHash256(canonicalHash),
    tga1Signature: 'tga1-signature-placeholder',
    components: [
      {
        id: 'constitution',
        name: 'BioLLM Constitution',
        type: ComponentType.CONSTITUTION,
        hash: createHash256(constitutionHash),
        version: '1.0.0',
        critical: true,
      },
      {
        id: 'code',
        name: 'BioLLM Code Bundle',
        type: ComponentType.CODE_BUNDLE,
        hash: createHash256(codeHash),
        version: '1.0.0',
        critical: true,
      },
    ],
  });

  initATP({
    globalPoolSize: config.atpPoolSize || 1000,
  });

  await initHOX(config.tga1Id);

  initMutL();

  initMutS({}, {
    emStateProvider: config.emStateProvider,
    mutlNotify: handleMismatch,
  });

  setMutLNotifyCallback(handleMismatch);

  initGate();

  csn2Initialized = true;
}

export function isCSN2Initialized(): boolean {
  return csn2Initialized;
}

export function shutdownCSN2(): void {
  resetGate();
  resetMutS();
  resetMutL();
  resetATP();
  resetHOX();
  resetManifest();
  csn2Initialized = false;
}

export function getCSN2Status(): {
  initialized: boolean;
  components: {
    manifest: boolean;
    muts: boolean;
    mutl: boolean;
    atp: boolean;
    hox: boolean;
    gate: boolean;
  };
} {
  return {
    initialized: csn2Initialized,
    components: {
      manifest: csn2Initialized,
      muts: csn2Initialized,
      mutl: csn2Initialized,
      atp: csn2Initialized,
      hox: csn2Initialized,
      gate: csn2Initialized,
    },
  };
}
