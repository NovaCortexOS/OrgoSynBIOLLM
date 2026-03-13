/**
 * Constitutional Manifest (C.4.1)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  createEpochMs,
  createHash256,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { sha256, generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';

export enum ComponentType {
  CONSTITUTION = 'CONSTITUTION',
  HOX_DIRECTIVES = 'HOX_DIRECTIVES',
  CODE_BUNDLE = 'CODE_BUNDLE',
  CONFIG = 'CONFIG',
  SCHEMA = 'SCHEMA',
  EM_PARAMETERS = 'EM_PARAMETERS',
  ATP_RULES = 'ATP_RULES',
  CAPABILITIES = 'CAPABILITIES',
  DEPENDENCIES = 'DEPENDENCIES',
}

export interface ManifestComponent {
  id: string;
  name: string;
  type: ComponentType;
  hash: Hash256;
  version: string;
  lastVerifiedAt: EpochMs;
  path?: string;
  critical: boolean;
}

export interface ConstitutionalManifest {
  manifestId: UniqueId;
  version: string;
  createdAt: EpochMs;
  updatedAt: EpochMs;
  ratifiedBy: string;
  ratifiedAt: EpochMs;
  components: ManifestComponent[];
  masterHash: Hash256;
  tga1Signature: string;
  canonicalHash: Hash256;
}

export interface ManifestVerificationResult {
  valid: boolean;
  verifiedAt: EpochMs;
  computedMasterHash: Hash256;
  expectedCanonicalHash: Hash256;
  masterHashMatch: boolean;
  failedComponents: Array<{
    componentId: string;
    expectedHash: Hash256;
    actualHash: Hash256;
    reason: string;
  }>;
  passedComponents: string[];
}

let currentManifest: ConstitutionalManifest | null = null;
let manifestInitialized = false;
let lastVerificationResult: ManifestVerificationResult | null = null;
const componentHashProviders: Map<string, () => Promise<Hash256>> = new Map();

async function computeMasterHash(components: ManifestComponent[]): Promise<Hash256> {
  const sorted = [...components].sort((a, b) => a.id.localeCompare(b.id));
  const hashInput = sorted.map(c => `${c.id}:${c.hash}`).join('|');
  return sha256(hashInput);
}

export async function initManifest(config: {
  version: string;
  tga1Id: string;
  canonicalHash: Hash256;
  tga1Signature: string;
  components: Array<{
    id: string;
    name: string;
    type: ComponentType;
    hash: Hash256;
    version: string;
    path?: string;
    critical: boolean;
  }>;
}): Promise<ConstitutionalManifest> {
  if (manifestInitialized && currentManifest) {
    return currentManifest;
  }

  const now = createEpochMs(Date.now());
  const components: ManifestComponent[] = config.components.map(c => ({
    ...c,
    lastVerifiedAt: now,
  }));

  const masterHash = await computeMasterHash(components);

  currentManifest = {
    manifestId: generateId('manifest'),
    version: config.version,
    createdAt: now,
    updatedAt: now,
    ratifiedBy: config.tga1Id,
    ratifiedAt: now,
    components,
    masterHash,
    tga1Signature: config.tga1Signature,
    canonicalHash: config.canonicalHash,
  };

  manifestInitialized = true;

  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      WORMEventType.MANIFEST_LOADED,
      {
        eventType: WORMEventType.MANIFEST_LOADED,
        message: 'Constitutional Manifest initialized',
        data: {
          manifestId: currentManifest.manifestId,
          version: config.version,
          componentCount: components.length,
        },
      } as GenericPayload,
      GovernanceTier.TIER_I
    );
  }

  return currentManifest;
}

export function isManifestInitialized(): boolean {
  return manifestInitialized;
}

export function registerHashProvider(
  componentId: string,
  provider: () => Promise<Hash256>
): void {
  componentHashProviders.set(componentId, provider);
}

export async function verifyManifest(): Promise<ManifestVerificationResult> {
  if (!manifestInitialized || !currentManifest) {
    throw new Error('Manifest not initialized');
  }

  const now = createEpochMs(Date.now());
  const failedComponents: ManifestVerificationResult['failedComponents'] = [];
  const passedComponents: string[] = [];

  for (const component of currentManifest.components) {
    const provider = componentHashProviders.get(component.id);
    if (!provider) {
      passedComponents.push(component.id);
      continue;
    }

    try {
      const actualHash = await provider();
      if (actualHash !== component.hash) {
        failedComponents.push({
          componentId: component.id,
          expectedHash: component.hash,
          actualHash,
          reason: `Hash mismatch`,
        });
      } else {
        passedComponents.push(component.id);
        component.lastVerifiedAt = now;
      }
    } catch (error) {
      failedComponents.push({
        componentId: component.id,
        expectedHash: component.hash,
        actualHash: createHash256('ERROR'),
        reason: `Provider error: ${(error as Error).message}`,
      });
    }
  }

  const computedMasterHash = await computeMasterHash(currentManifest.components);
  const masterHashMatch = computedMasterHash === currentManifest.canonicalHash;

  const result: ManifestVerificationResult = {
    valid: failedComponents.length === 0 && masterHashMatch,
    verifiedAt: now,
    computedMasterHash,
    expectedCanonicalHash: currentManifest.canonicalHash,
    masterHashMatch,
    failedComponents,
    passedComponents,
  };

  lastVerificationResult = result;

  const csn1 = getCSN1();
  if (csn1) {
    await csn1.emit(
      result.valid ? WORMEventType.MANIFEST_VERIFIED : WORMEventType.MANIFEST_FAILED,
      {
        eventType: result.valid ? WORMEventType.MANIFEST_VERIFIED : WORMEventType.MANIFEST_FAILED,
        message: result.valid ? 'Manifest verification passed' : 'Manifest verification failed',
        data: {
          valid: result.valid,
          failedCount: failedComponents.length,
          passedCount: passedComponents.length,
        },
      } as GenericPayload,
      result.valid ? GovernanceTier.TIER_I : GovernanceTier.TIER_II
    );
  }

  return result;
}

export async function verifyComponent(componentId: string): Promise<{
  valid: boolean;
  expectedHash: Hash256;
  actualHash: Hash256;
  reason?: string;
}> {
  if (!currentManifest) {
    throw new Error('Manifest not initialized');
  }

  const component = currentManifest.components.find(c => c.id === componentId);
  if (!component) {
    throw new Error(`Component not found: ${componentId}`);
  }

  const provider = componentHashProviders.get(componentId);
  if (!provider) {
    return {
      valid: true,
      expectedHash: component.hash,
      actualHash: component.hash,
      reason: 'No hash provider registered',
    };
  }

  try {
    const actualHash = await provider();
    const valid = actualHash === component.hash;
    return { valid, expectedHash: component.hash, actualHash, reason: valid ? undefined : 'Hash mismatch' };
  } catch (error) {
    return {
      valid: false,
      expectedHash: component.hash,
      actualHash: createHash256('ERROR'),
      reason: `Provider error: ${(error as Error).message}`,
    };
  }
}

export async function checkCanonical(): Promise<boolean> {
  if (!currentManifest) return false;
  const computedMasterHash = await computeMasterHash(currentManifest.components);
  return computedMasterHash === currentManifest.canonicalHash;
}

export function getComponent(componentId: string): ManifestComponent | undefined {
  return currentManifest?.components.find(c => c.id === componentId);
}

export function getComponentsByType(type: ComponentType): ManifestComponent[] {
  return currentManifest?.components.filter(c => c.type === type) || [];
}

export function getCriticalComponents(): ManifestComponent[] {
  return currentManifest?.components.filter(c => c.critical) || [];
}

export function getManifest(): ConstitutionalManifest | null {
  return currentManifest;
}

export function getMasterHash(): Hash256 | undefined {
  return currentManifest?.masterHash;
}

export function getCanonicalHash(): Hash256 | undefined {
  return currentManifest?.canonicalHash;
}

export function getLastVerificationResult(): ManifestVerificationResult | null {
  return lastVerificationResult;
}

export function getManifestSummary(): {
  initialized: boolean;
  componentCount: number;
  criticalCount: number;
  lastVerified: EpochMs | null;
} {
  return {
    initialized: manifestInitialized,
    componentCount: currentManifest?.components.length || 0,
    criticalCount: getCriticalComponents().length,
    lastVerified: lastVerificationResult?.verifiedAt || null,
  };
}

export function resetManifest(): void {
  currentManifest = null;
  manifestInitialized = false;
  lastVerificationResult = null;
  componentHashProviders.clear();
}
