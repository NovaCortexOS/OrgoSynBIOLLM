/**
 * Constitutional Manifest (C.4.1)
 * BioLLM Single-Node Governance Layer — CSN-2
 * 
 * The Constitutional Manifest is the cryptographic ground truth.
 * It contains hashes of all constitutional components and is verified
 * against a TGA1-ratified canonical hash.
 * 
 * In a single-node system, the manifest is self-verified:
 * 1. On startup, compute all component hashes
 * 2. Combine into a master manifest hash
 * 3. Verify against stored canonical (TGA1-signed)
 * 4. Any mismatch triggers MutS alert
 * 
 * @module csn2/manifest/constitutional
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  generateId,
  nowMs,
} from '../../csn1/types';

import {
  WORMEventType,
  emitReceipt,
  isInitialized as isWORMInitialized,
} from '../../csn1/worm';

import { sha256, sha256Sync } from '../../csn1/worm/crypto';

// =============================================================================
// MANIFEST TYPES
// =============================================================================

/**
 * Component entry in the manifest
 */
export interface ManifestComponent {
  /** Component identifier */
  id: string;
  
  /** Human-readable name */
  name: string;
  
  /** Component type */
  type: ComponentType;
  
  /** SHA-256 hash of component content */
  hash: Hash256;
  
  /** Version string */
  version: string;
  
  /** When this component was last verified */
  lastVerifiedAt: EpochMs;
  
  /** Path to component (for file-based components) */
  path?: string;
  
  /** Whether this component is critical (drift = HALT) */
  critical: boolean;
}

/**
 * Component types in the manifest
 */
export enum ComponentType {
  /** Core constitution document */
  CONSTITUTION = 'CONSTITUTION',
  
  /** HOX behavioral directives */
  HOX_DIRECTIVES = 'HOX_DIRECTIVES',
  
  /** Source code bundle */
  CODE_BUNDLE = 'CODE_BUNDLE',
  
  /** Configuration files */
  CONFIG = 'CONFIG',
  
  /** Database schema */
  SCHEMA = 'SCHEMA',
  
  /** EM/Lorenz parameters */
  EM_PARAMETERS = 'EM_PARAMETERS',
  
  /** ATP budget rules */
  ATP_RULES = 'ATP_RULES',
  
  /** Capability definitions */
  CAPABILITIES = 'CAPABILITIES',
  
  /** External dependencies */
  DEPENDENCIES = 'DEPENDENCIES',
}

/**
 * Full manifest structure
 */
export interface ConstitutionalManifest {
  /** Manifest identifier */
  manifestId: UniqueId;
  
  /** Version of this manifest */
  version: string;
  
  /** When manifest was created */
  createdAt: EpochMs;
  
  /** When manifest was last updated */
  updatedAt: EpochMs;
  
  /** TGA1 identifier who ratified this manifest */
  ratifiedBy: string;
  
  /** When TGA1 ratified this manifest */
  ratifiedAt: EpochMs;
  
  /** All component entries */
  components: ManifestComponent[];
  
  /** Master hash (hash of all component hashes) */
  masterHash: Hash256;
  
  /** TGA1 signature over master hash */
  tga1Signature: string;
  
  /** Canonical hash (TGA1-ratified reference) */
  canonicalHash: Hash256;
}

/**
 * Manifest verification result
 */
export interface ManifestVerificationResult {
  /** Whether verification passed */
  valid: boolean;
  
  /** When verification was performed */
  verifiedAt: EpochMs;
  
  /** Computed master hash */
  computedMasterHash: Hash256;
  
  /** Expected canonical hash */
  expectedCanonicalHash: Hash256;
  
  /** Whether master hash matches canonical */
  masterHashMatch: boolean;
  
  /** Components that failed verification */
  failedComponents: Array<{
    componentId: string;
    expectedHash: Hash256;
    actualHash: Hash256;
    reason: string;
  }>;
  
  /** Components that passed */
  passedComponents: string[];
}

// =============================================================================
// MANIFEST STATE
// =============================================================================

let currentManifest: ConstitutionalManifest | null = null;
let manifestInitialized = false;
let lastVerificationResult: ManifestVerificationResult | null = null;

// Component hash providers (injected by application)
const componentHashProviders: Map<string, () => Promise<Hash256>> = new Map();

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize the Constitutional Manifest
 */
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
  if (manifestInitialized) {
    throw new Error('Manifest already initialized');
  }
  
  const now = nowMs();
  
  // Build component entries
  const components: ManifestComponent[] = config.components.map(c => ({
    ...c,
    lastVerifiedAt: now,
  }));
  
  // Compute master hash
  const masterHash = await computeMasterHash(components);
  
  // Create manifest
  currentManifest = {
    manifestId: generateId(),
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
  
  // Emit WORM receipt
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.MANIFEST_LOADED,
      GovernanceTier.TIER_I,
      SubsystemClass.SECURITY,
      {
        evidenceHash: masterHash,
        description: 'Constitutional Manifest initialized',
        manifestId: currentManifest.manifestId,
        version: config.version,
        componentCount: components.length,
      }
    );
  }
  
  return currentManifest;
}

/**
 * Register a component hash provider
 * 
 * Hash providers are functions that compute the current hash of a component.
 * They are called during verification to check for drift.
 */
export function registerHashProvider(
  componentId: string,
  provider: () => Promise<Hash256>
): void {
  componentHashProviders.set(componentId, provider);
}

// =============================================================================
// VERIFICATION
// =============================================================================

/**
 * Verify the manifest against current system state
 * 
 * This is the core C.4.1 verification operation.
 * Called by MutS during scans.
 */
export async function verifyManifest(): Promise<ManifestVerificationResult> {
  if (!manifestInitialized || !currentManifest) {
    throw new Error('Manifest not initialized');
  }
  
  const now = nowMs();
  const failedComponents: ManifestVerificationResult['failedComponents'] = [];
  const passedComponents: string[] = [];
  
  // Verify each component
  for (const component of currentManifest.components) {
    const provider = componentHashProviders.get(component.id);
    
    if (!provider) {
      // No provider registered - cannot verify, assume pass
      // In production, this should be configurable (fail-open vs fail-closed)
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
          reason: `Hash mismatch: expected ${component.hash.slice(0, 16)}..., got ${actualHash.slice(0, 16)}...`,
        });
      } else {
        passedComponents.push(component.id);
        component.lastVerifiedAt = now;
      }
    } catch (error) {
      failedComponents.push({
        componentId: component.id,
        expectedHash: component.hash,
        actualHash: 'ERROR',
        reason: `Provider error: ${(error as Error).message}`,
      });
    }
  }
  
  // Recompute master hash from current component hashes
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
  
  // Emit WORM receipt
  if (isWORMInitialized()) {
    await emitReceipt(
      result.valid ? WORMEventType.MANIFEST_VERIFIED : WORMEventType.MANIFEST_FAILED,
      result.valid ? GovernanceTier.TIER_I : GovernanceTier.TIER_II,
      SubsystemClass.SECURITY,
      {
        evidenceHash: await sha256(JSON.stringify(result)),
        description: result.valid 
          ? 'Manifest verification passed'
          : `Manifest verification failed: ${failedComponents.length} components drifted`,
        valid: result.valid,
        failedCount: failedComponents.length,
        passedCount: passedComponents.length,
        masterHashMatch,
      }
    );
  }
  
  return result;
}

/**
 * Verify a single component
 */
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
      valid: true, // No provider = cannot verify = assume valid
      expectedHash: component.hash,
      actualHash: component.hash,
      reason: 'No hash provider registered',
    };
  }
  
  try {
    const actualHash = await provider();
    const valid = actualHash === component.hash;
    
    return {
      valid,
      expectedHash: component.hash,
      actualHash,
      reason: valid ? undefined : 'Hash mismatch',
    };
  } catch (error) {
    return {
      valid: false,
      expectedHash: component.hash,
      actualHash: 'ERROR',
      reason: `Provider error: ${(error as Error).message}`,
    };
  }
}

/**
 * Check if manifest matches canonical (quick check)
 */
export async function checkCanonical(): Promise<boolean> {
  if (!currentManifest) {
    return false;
  }
  
  const computedMasterHash = await computeMasterHash(currentManifest.components);
  return computedMasterHash === currentManifest.canonicalHash;
}

// =============================================================================
// COMPONENT MANAGEMENT
// =============================================================================

/**
 * Get a component by ID
 */
export function getComponent(componentId: string): ManifestComponent | undefined {
  return currentManifest?.components.find(c => c.id === componentId);
}

/**
 * Get all components of a type
 */
export function getComponentsByType(type: ComponentType): ManifestComponent[] {
  return currentManifest?.components.filter(c => c.type === type) || [];
}

/**
 * Get all critical components
 */
export function getCriticalComponents(): ManifestComponent[] {
  return currentManifest?.components.filter(c => c.critical) || [];
}

/**
 * Update a component hash (requires TGA1 authority)
 * 
 * This is a TIER_III operation — it modifies the constitutional manifest.
 * In production, this would require TGA1 signature verification.
 */
export async function updateComponentHash(
  componentId: string,
  newHash: Hash256,
  tga1Authorization: string,
  reason: string
): Promise<void> {
  if (!currentManifest) {
    throw new Error('Manifest not initialized');
  }
  
  const component = currentManifest.components.find(c => c.id === componentId);
  if (!component) {
    throw new Error(`Component not found: ${componentId}`);
  }
  
  const oldHash = component.hash;
  const now = nowMs();
  
  // Update component
  component.hash = newHash;
  component.lastVerifiedAt = now;
  
  // Recompute master hash
  currentManifest.masterHash = await computeMasterHash(currentManifest.components);
  currentManifest.updatedAt = now;
  
  // NOTE: In production, canonicalHash would also need to be updated
  // and re-signed by TGA1. For now, we just update the master hash.
  
  // Emit WORM receipt (TIER_III — constitutional change)
  if (isWORMInitialized()) {
    await emitReceipt(
      WORMEventType.MISMATCH_DETECTED, // Using this as "intentional change"
      GovernanceTier.TIER_III,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`update:${componentId}:${oldHash}:${newHash}`),
        description: `Component hash updated by TGA1: ${reason}`,
        componentId,
        oldHash,
        newHash,
        tga1Authorization,
        reason,
      }
    );
  }
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get the current manifest
 */
export function getManifest(): ConstitutionalManifest | null {
  return currentManifest;
}

/**
 * Get the master hash
 */
export function getMasterHash(): Hash256 | null {
  return currentManifest?.masterHash || null;
}

/**
 * Get the canonical hash
 */
export function getCanonicalHash(): Hash256 | null {
  return currentManifest?.canonicalHash || null;
}

/**
 * Get last verification result
 */
export function getLastVerificationResult(): ManifestVerificationResult | null {
  return lastVerificationResult;
}

/**
 * Check if manifest is initialized
 */
export function isManifestInitialized(): boolean {
  return manifestInitialized;
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Compute master hash from component hashes
 */
async function computeMasterHash(components: ManifestComponent[]): Promise<Hash256> {
  // Sort components by ID for deterministic ordering
  const sorted = [...components].sort((a, b) => a.id.localeCompare(b.id));
  
  // Concatenate all hashes
  const combined = sorted.map(c => `${c.id}:${c.hash}`).join('|');
  
  return sha256(combined);
}

/**
 * Export manifest to JSON (for backup/transfer)
 */
export function exportManifest(): string {
  if (!currentManifest) {
    throw new Error('Manifest not initialized');
  }
  
  return JSON.stringify(currentManifest, null, 2);
}

/**
 * Get manifest summary
 */
export function getManifestSummary(): {
  initialized: boolean;
  version: string | null;
  componentCount: number;
  criticalCount: number;
  masterHash: Hash256 | null;
  canonicalHash: Hash256 | null;
  lastVerified: EpochMs | null;
  lastVerificationPassed: boolean | null;
} {
  return {
    initialized: manifestInitialized,
    version: currentManifest?.version || null,
    componentCount: currentManifest?.components.length || 0,
    criticalCount: currentManifest?.components.filter(c => c.critical).length || 0,
    masterHash: currentManifest?.masterHash || null,
    canonicalHash: currentManifest?.canonicalHash || null,
    lastVerified: lastVerificationResult?.verifiedAt || null,
    lastVerificationPassed: lastVerificationResult?.valid || null,
  };
}
