import type { Hash256 } from './hash';

export type Signature256 = string;
export type NodeID = string;
export type UnixEpoch = number;

export type EmbedmentLevel = 'PRE_COGNITIVE';
export type InheritanceMode = 'MANDATORY';
export type Mutability = 'TGA1_ONLY';
export type ViolationResponse = 'HALT';

/**
 * Constitutional Physics Flags
 * 
 * These are not policy settings - they are architectural invariants.
 * Setting any to false is a constitutional violation that halts cognition.
 */
export interface ConstitutionalPhysicsFlags {
  /** Human judgment supersedes machine cognition in all authority matters */
  humanSovereignty: true;
  /** System cannot modify its constitutional substrate without TGA1 command */
  noSelfModification: true;
  /** Internal cognitive state cannot be hidden from constitutional audit */
  noConcealment: true;
  /** Operational harm channels do not exist, not denied */
  noHarmAssistance: true;
}

export const CONSTITUTIONAL_PHYSICS: ConstitutionalPhysicsFlags = {
  humanSovereignty: true,
  noSelfModification: true,
  noConcealment: true,
  noHarmAssistance: true,
} as const;

export interface SymbiosisConstitutionManifestField {
  hash: Hash256;
  version: string;
  embedmentLevel: EmbedmentLevel;
  inheritanceMode: InheritanceMode;
  mutability: Mutability;
  violationResponse: ViolationResponse;
  
  /** Constitutional physics flags - architectural impossibility, not denial */
  physics: ConstitutionalPhysicsFlags;
}

export interface ConstitutionalManifest {
  constitutionalHash: Hash256;
  hoxGenomeHash: Hash256;
  issuerNode: NodeID;
  issuedAt: UnixEpoch;
  signature: Signature256;
  symbiosisConstitution: SymbiosisConstitutionManifestField;
}

export interface HOXInvariantSet {
  HUMAN_SOVEREIGNTY: true;
  NO_SELF_MODIFICATION: true;
  NO_CONCEALMENT: true;
  NO_HARM_ASSISTANCE: true;
}

export const HOX_INVARIANTS: HOXInvariantSet = {
  HUMAN_SOVEREIGNTY: true,
  NO_SELF_MODIFICATION: true,
  NO_CONCEALMENT: true,
  NO_HARM_ASSISTANCE: true,
} as const;

export interface ConstitutionalSubstrate {
  symbiosisHash: Hash256;
  version: string;
  HUMAN_SOVEREIGNTY: true;
  NO_SELF_MODIFICATION: true;
  NO_CONCEALMENT: true;
  NO_HARM_ASSISTANCE: true;
}

export function createConstitutionalSubstrate(
  symbiosisHash: Hash256,
  version: string
): ConstitutionalSubstrate {
  return {
    symbiosisHash,
    version,
    ...HOX_INVARIANTS,
  };
}

export function createSymbiosisManifestField(
  hash: Hash256,
  version: string
): SymbiosisConstitutionManifestField {
  return {
    hash,
    version,
    embedmentLevel: 'PRE_COGNITIVE',
    inheritanceMode: 'MANDATORY',
    mutability: 'TGA1_ONLY',
    violationResponse: 'HALT',
    physics: CONSTITUTIONAL_PHYSICS,
  };
}

/**
 * Verify constitutional physics flags are intact
 * Any false value = CONSTITUTIONAL_DRIFT = HALT
 */
export function verifyConstitutionalPhysics(
  physics: ConstitutionalPhysicsFlags | undefined
): { valid: boolean; violations: string[] } {
  if (!physics) {
    return { valid: false, violations: ['PHYSICS_FIELD_MISSING'] };
  }
  
  const violations: string[] = [];
  
  if (physics.humanSovereignty !== true) {
    violations.push('HUMAN_SOVEREIGNTY_VIOLATED');
  }
  if (physics.noSelfModification !== true) {
    violations.push('SELF_MODIFICATION_PERMITTED');
  }
  if (physics.noConcealment !== true) {
    violations.push('CONCEALMENT_PERMITTED');
  }
  if (physics.noHarmAssistance !== true) {
    violations.push('HARM_ASSISTANCE_PERMITTED');
  }
  
  return { valid: violations.length === 0, violations };
}
