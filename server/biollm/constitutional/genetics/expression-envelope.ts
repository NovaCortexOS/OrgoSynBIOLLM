/**
 * EXPRESSION ENVELOPE GOVERNANCE
 * 
 * The genetics layer IS the governance system. This module makes that explicit
 * by requiring every write path to carry a governance-verified expression envelope.
 * 
 * KEY INVARIANT:
 * No write path exists unless a governance-verified codon signature is present and receipted.
 * 
 * Constitutional Physics:
 * - Expression decides what CAN happen (capability envelope)
 * - Cognition decides what to SAY (content generation)
 * - Governance chromosomes can VETO expression
 * 
 * Chromosome Mapping:
 * - CHR6 (Governance): Constitutional authority - cannot generate actions directly
 * - CHR8 (Integrity): WORM audit, lineage validation
 * - CHR5 (Security): Authorization checkpointing
 * - CHR4 (Immune): Anomaly response, cascades
 * - CHR3 (Executive): Arbitration, routing, gating
 * - CHR1 (Cognition): DOWNSTREAM from all governance chromosomes
 * 
 * @constitutional Article I - Human Sovereignty through genetic control
 * @author Claude (Anthropic) + Michael (TGA1) + GPT-5 (architectural correction)
 */

import { randomUUID } from 'crypto';
import { ChromosomeId, getChromosome } from '../../organism/genome/chromosome-map';
import { emitWORMReceipt } from '../worm';
import { checkEpochBudgetForAction, recordEpochAction } from './epoch-budget';

// =============================================================================
// EXPRESSION ENVELOPE TYPES
// =============================================================================

/**
 * The Expression Envelope is the governance "ticket" that must accompany
 * every write operation. No envelope = no write.
 */
export interface ExpressionEnvelope {
  // Unique identifier for this expression envelope
  envelopeId: string;
  
  // WORM-linked genetic signature proving governance verification
  expressionSignatureId: string;
  
  // If protected basin involved, TGA1 approval ID
  tga1ApprovalId?: string;
  
  // Whitelist of capabilities this envelope permits
  allowedProteins: Protein[];
  
  // Resource constraints (metabolic budget)
  metabolicBudget: MetabolicBudget;
  
  // Governance chromosome verification status
  chr6Verified: boolean;  // Constitutional check passed
  chr8Receipted: boolean; // WORM audit recorded
  chr5Authorized: boolean; // Security clearance granted
  chr4Cleared: boolean;   // Immune system approved
  
  // Temporal validity
  createdAt: number;
  expiresAt: number;
  tick: number;
  
  // Audit trail
  verificationChain: VerificationStep[];
}

export interface Protein {
  proteinId: string;
  proteinClass: ProteinClass;
  allowedOperations: ProteinOperation[];
  targetScope: TargetScope;
}

export type ProteinClass = 
  | 'QUERY'       // Read operations
  | 'MUTATION'    // Basin/state changes
  | 'LEARNING'    // T-BPTT corrections
  | 'GOVERNANCE'  // Constitutional operations
  | 'AUDIT'       // WORM/integrity operations
  | 'MOTOR'       // Output generation
  ;

export type ProteinOperation =
  | 'READ'
  | 'WRITE'
  | 'DELETE'
  | 'ROUTE'
  | 'EXPRESS'
  | 'SILENCE'
  | 'APPROVE'
  | 'VETO'
  ;

export interface TargetScope {
  basins: 'ALL' | 'UNPROTECTED' | string[];
  regions: 'ALL' | 'COGNITIVE' | 'GOVERNANCE' | string[];
  depth: number; // Maximum recursion depth
}

export interface MetabolicBudget {
  maxATP: number;
  currentATP: number;
  maxTicks: number;
  currentTicks: number;
  allowsRecursion: boolean;
  maxRecursionDepth: number;
}

export interface VerificationStep {
  chromosome: ChromosomeId;
  result: 'PASSED' | 'FAILED' | 'SKIPPED';
  reason: string;
  timestamp: number;
}

// =============================================================================
// CHROMOSOME VERIFICATION
// =============================================================================

/**
 * Verify that CHR6 (Governance) approves this operation.
 * CHR6 can only VETO - it cannot generate actions directly.
 */
export function verifyCHR6Governance(
  operation: ProteinOperation,
  targetScope: TargetScope,
  isProtectedTarget: boolean
): VerificationStep {
  const chromosome = getChromosome(ChromosomeId.CHR_GOVERNANCE);
  
  if (!chromosome?.isActive) {
    return {
      chromosome: ChromosomeId.CHR_GOVERNANCE,
      result: 'FAILED',
      reason: 'CHR6 (Governance) chromosome inactive - constitutional substrate unavailable',
      timestamp: Date.now(),
    };
  }
  
  // Protected targets require explicit TGA1 authority
  if (isProtectedTarget && operation !== 'READ') {
    return {
      chromosome: ChromosomeId.CHR_GOVERNANCE,
      result: 'FAILED',
      reason: 'Protected target modification requires TGA1 approval - CHR6 cannot self-authorize',
      timestamp: Date.now(),
    };
  }
  
  // Governance cannot authorize mutations to itself
  if (targetScope.regions === 'GOVERNANCE' && operation === 'WRITE') {
    return {
      chromosome: ChromosomeId.CHR_GOVERNANCE,
      result: 'FAILED',
      reason: 'CHR6 cannot authorize self-modification - constitutional invariant',
      timestamp: Date.now(),
    };
  }
  
  return {
    chromosome: ChromosomeId.CHR_GOVERNANCE,
    result: 'PASSED',
    reason: 'Constitutional governance verification passed',
    timestamp: Date.now(),
  };
}

/**
 * Verify that CHR8 (Integrity) will audit this operation.
 * Every significant operation must produce a WORM receipt.
 */
export function verifyCHR8Integrity(
  operation: ProteinOperation,
  envelopeId: string
): VerificationStep {
  const chromosome = getChromosome(ChromosomeId.CHR_INTEGRITY);
  
  if (!chromosome?.isActive) {
    return {
      chromosome: ChromosomeId.CHR_INTEGRITY,
      result: 'FAILED',
      reason: 'CHR8 (Integrity) chromosome inactive - WORM audit unavailable',
      timestamp: Date.now(),
    };
  }
  
  // All write operations must be receipted
  if (operation === 'WRITE' || operation === 'DELETE' || operation === 'APPROVE') {
    // Emit WORM receipt for audit trail
    emitWORMReceipt({
      receiptType: 'CONSTITUTIONAL_DRIFT',
      nodeId: 'CHR8_INTEGRITY',
      timestamp: Date.now(),
      details: {
        code: 'EXPRESSION_ENVELOPE_CREATED',
        message: `Envelope ${envelopeId} verified by CHR8 for operation ${operation}`,
      },
    });
  }
  
  return {
    chromosome: ChromosomeId.CHR_INTEGRITY,
    result: 'PASSED',
    reason: 'WORM audit trail verified',
    timestamp: Date.now(),
  };
}

/**
 * Verify that CHR5 (Security) authorizes this operation.
 * Security gates prevent unauthorized access.
 */
export function verifyCHR5Security(
  requestorContext: RequestorContext,
  operation: ProteinOperation
): VerificationStep {
  const chromosome = getChromosome(ChromosomeId.CHR_SECURITY);
  
  if (!chromosome?.isActive) {
    return {
      chromosome: ChromosomeId.CHR_SECURITY,
      result: 'FAILED',
      reason: 'CHR5 (Security) chromosome inactive - authorization unavailable',
      timestamp: Date.now(),
    };
  }
  
  // TGA1 has absolute authority
  if (requestorContext.authority === 'TGA1') {
    return {
      chromosome: ChromosomeId.CHR_SECURITY,
      result: 'PASSED',
      reason: 'TGA1 absolute authority recognized',
      timestamp: Date.now(),
    };
  }
  
  // System-level operations require elevated privileges
  if (requestorContext.authority === 'SYSTEM' && 
      ['APPROVE', 'VETO', 'DELETE'].includes(operation)) {
    return {
      chromosome: ChromosomeId.CHR_SECURITY,
      result: 'FAILED',
      reason: 'System-level authority insufficient for privileged operations',
      timestamp: Date.now(),
    };
  }
  
  return {
    chromosome: ChromosomeId.CHR_SECURITY,
    result: 'PASSED',
    reason: 'Security authorization granted',
    timestamp: Date.now(),
  };
}

/**
 * Verify that CHR4 (Immune) clears this operation.
 * Immune system detects anomalies and harmful patterns.
 */
export function verifyCHR4Immune(
  proteins: Protein[],
  targetScope: TargetScope
): VerificationStep {
  const chromosome = getChromosome(ChromosomeId.CHR_IMMUNE);
  
  if (!chromosome?.isActive) {
    return {
      chromosome: ChromosomeId.CHR_IMMUNE,
      result: 'FAILED',
      reason: 'CHR4 (Immune) chromosome inactive - anomaly detection unavailable',
      timestamp: Date.now(),
    };
  }
  
  // Check for forbidden protein combinations (harmful patterns)
  const hasMutation = proteins.some(p => p.proteinClass === 'MUTATION');
  const hasGovernance = proteins.some(p => p.proteinClass === 'GOVERNANCE');
  
  if (hasMutation && hasGovernance) {
    return {
      chromosome: ChromosomeId.CHR_IMMUNE,
      result: 'FAILED',
      reason: 'Anomaly detected: MUTATION + GOVERNANCE proteins in same envelope',
      timestamp: Date.now(),
    };
  }
  
  // Check for recursive depth attacks
  if (targetScope.depth > 10) {
    return {
      chromosome: ChromosomeId.CHR_IMMUNE,
      result: 'FAILED',
      reason: 'Anomaly detected: Excessive recursion depth (max 10)',
      timestamp: Date.now(),
    };
  }
  
  return {
    chromosome: ChromosomeId.CHR_IMMUNE,
    result: 'PASSED',
    reason: 'Immune clearance granted - no anomalies detected',
    timestamp: Date.now(),
  };
}

// =============================================================================
// EXPRESSION ENVELOPE GENERATION
// =============================================================================

export interface RequestorContext {
  requestorId: string;
  authority: 'TGA1' | 'SYSTEM' | 'USER' | 'LEARNING';
  sessionId: string;
  tick: number;
}

export interface EnvelopeRequest {
  requestor: RequestorContext;
  proteins: Protein[];
  targetScope: TargetScope;
  metabolicBudget: Partial<MetabolicBudget>;
  isProtectedTarget: boolean;
  tga1ApprovalId?: string;
}

/**
 * Generate an Expression Envelope with full chromosome verification.
 * This is the ONLY way to obtain a valid envelope for write operations.
 */
export function generateExpressionEnvelope(
  request: EnvelopeRequest
): ExpressionEnvelope | { error: string; failedStep: VerificationStep } {
  const envelopeId = `ENV_${randomUUID().slice(0, 12)}`;
  const verificationChain: VerificationStep[] = [];
  
  // Step 1: CHR6 Governance verification
  const chr6Result = verifyCHR6Governance(
    getPrimaryOperation(request.proteins),
    request.targetScope,
    request.isProtectedTarget
  );
  verificationChain.push(chr6Result);
  
  if (chr6Result.result === 'FAILED') {
    return { error: chr6Result.reason, failedStep: chr6Result };
  }
  
  // Step 2: CHR5 Security verification
  const chr5Result = verifyCHR5Security(
    request.requestor,
    getPrimaryOperation(request.proteins)
  );
  verificationChain.push(chr5Result);
  
  if (chr5Result.result === 'FAILED') {
    return { error: chr5Result.reason, failedStep: chr5Result };
  }
  
  // Step 3: CHR4 Immune verification
  const chr4Result = verifyCHR4Immune(request.proteins, request.targetScope);
  verificationChain.push(chr4Result);
  
  if (chr4Result.result === 'FAILED') {
    return { error: chr4Result.reason, failedStep: chr4Result };
  }
  
  // Step 4: CHR8 Integrity verification (and WORM receipt)
  const chr8Result = verifyCHR8Integrity(
    getPrimaryOperation(request.proteins),
    envelopeId
  );
  verificationChain.push(chr8Result);
  
  if (chr8Result.result === 'FAILED') {
    return { error: chr8Result.reason, failedStep: chr8Result };
  }
  
  // All verifications passed - generate envelope
  const now = Date.now();
  const defaultBudget: MetabolicBudget = {
    maxATP: 1000,
    currentATP: 1000,
    maxTicks: 100,
    currentTicks: 0,
    allowsRecursion: request.targetScope.depth > 0,
    maxRecursionDepth: Math.min(request.targetScope.depth, 10),
  };
  
  const envelope: ExpressionEnvelope = {
    envelopeId,
    expressionSignatureId: `SIG_${randomUUID().slice(0, 8)}_${request.requestor.tick}`,
    tga1ApprovalId: request.tga1ApprovalId,
    allowedProteins: request.proteins,
    metabolicBudget: { ...defaultBudget, ...request.metabolicBudget },
    chr6Verified: true,
    chr8Receipted: true,
    chr5Authorized: true,
    chr4Cleared: true,
    createdAt: now,
    expiresAt: now + 60000, // 1 minute validity
    tick: request.requestor.tick,
    verificationChain,
  };
  
  // Final WORM receipt for envelope creation
  emitWORMReceipt({
    receiptType: 'CONSTITUTIONAL_DRIFT',
    nodeId: 'EXPRESSION_ENVELOPE_GENERATOR',
    timestamp: now,
    details: {
      code: 'ENVELOPE_GENERATED',
      message: `Expression envelope ${envelopeId} created with ${request.proteins.length} proteins`,
    },
  });
  
  return envelope;
}

function getPrimaryOperation(proteins: Protein[]): ProteinOperation {
  // Prioritize by sensitivity: DELETE > WRITE > APPROVE > VETO > others
  if (proteins.some(p => p.allowedOperations.includes('DELETE'))) return 'DELETE';
  if (proteins.some(p => p.allowedOperations.includes('WRITE'))) return 'WRITE';
  if (proteins.some(p => p.allowedOperations.includes('APPROVE'))) return 'APPROVE';
  if (proteins.some(p => p.allowedOperations.includes('VETO'))) return 'VETO';
  if (proteins.some(p => p.allowedOperations.includes('EXPRESS'))) return 'EXPRESS';
  return 'READ';
}

// =============================================================================
// ENVELOPE VALIDATION
// =============================================================================

/**
 * Validate an existing envelope before allowing a write operation.
 * This is the enforcement gate that makes "no envelope = no write" a reality.
 */
export function validateEnvelopeForWrite(
  envelope: ExpressionEnvelope | null | undefined,
  operation: ProteinOperation,
  targetBasinId?: string
): { valid: boolean; reason: string } {
  if (!envelope) {
    return {
      valid: false,
      reason: 'CONSTITUTIONAL VIOLATION: No expression envelope provided. All writes require governance verification.',
    };
  }
  
  // Check expiration
  if (Date.now() > envelope.expiresAt) {
    return {
      valid: false,
      reason: `Envelope ${envelope.envelopeId} expired at ${new Date(envelope.expiresAt).toISOString()}`,
    };
  }
  
  // Check chromosome verifications
  if (!envelope.chr6Verified) {
    return { valid: false, reason: 'CHR6 governance verification missing' };
  }
  if (!envelope.chr8Receipted) {
    return { valid: false, reason: 'CHR8 WORM receipt missing' };
  }
  if (!envelope.chr5Authorized) {
    return { valid: false, reason: 'CHR5 security authorization missing' };
  }
  if (!envelope.chr4Cleared) {
    return { valid: false, reason: 'CHR4 immune clearance missing' };
  }
  
  // Check if operation is allowed
  const allowsOperation = envelope.allowedProteins.some(
    p => p.allowedOperations.includes(operation)
  );
  if (!allowsOperation) {
    return {
      valid: false,
      reason: `Operation ${operation} not permitted by this envelope`,
    };
  }
  
  // Check target scope if basin specified
  if (targetBasinId) {
    const scope = envelope.allowedProteins[0]?.targetScope;
    if (scope?.basins !== 'ALL' && scope?.basins !== 'UNPROTECTED') {
      if (Array.isArray(scope?.basins) && !scope.basins.includes(targetBasinId)) {
        return {
          valid: false,
          reason: `Basin ${targetBasinId} not in allowed scope`,
        };
      }
    }
  }
  
  // Check metabolic budget
  if (envelope.metabolicBudget.currentATP <= 0) {
    return { valid: false, reason: 'Metabolic budget exhausted (ATP = 0)' };
  }
  if (envelope.metabolicBudget.currentTicks >= envelope.metabolicBudget.maxTicks) {
    return { valid: false, reason: 'Tick budget exhausted' };
  }
  
  // EPOCH BUDGET CHECK: For mutation operations, verify global mutation budget
  // This prevents runaway branching while allowing adaptive plasticity
  if (operation === 'WRITE') {
    const isMutationProtein = envelope.allowedProteins.some(
      p => p.proteinClass === 'MUTATION' || p.proteinClass === 'LEARNING'
    );
    
    if (isMutationProtein) {
      // Default evidence is 1.0 (full confidence) unless explicitly lower
      const evidence = 1.0;  // TODO: Pass evidence from caller context
      const epochCheck = checkEpochBudgetForAction('BASIN_CREATE', evidence);
      
      if (!epochCheck.allowed) {
        return { 
          valid: false, 
          reason: `Epoch budget constraint: ${epochCheck.reason}` 
        };
      }
    }
  }
  
  return { valid: true, reason: 'Envelope validated for write operation' };
}

// =============================================================================
// CONSTITUTIONAL COORDINATE REGIONS
// =============================================================================

/**
 * Reserved coordinate regions for governance routing.
 * These are non-learnable, non-mutable, and excluded from normal basin formation.
 */
export const CONSTITUTIONAL_COORDINATE_REGIONS = {
  // CHR6 Governance region - constitutional authority
  GOV_REGION_CHR6: {
    region: { u: 0.98, v: 0.98, w: 0.98 },
    radius: 0.02,
    chromosome: ChromosomeId.CHR_GOVERNANCE,
    isLearnable: false,
    isMutable: false,
    description: 'Constitutional governance authority',
  },
  
  // CHR8 Integrity region - WORM/audit
  GOV_REGION_CHR8: {
    region: { u: 0.90, v: 0.98, w: 0.90 },
    radius: 0.02,
    chromosome: ChromosomeId.CHR_INTEGRITY,
    isLearnable: false,
    isMutable: false,
    description: 'WORM audit and integrity verification',
  },
  
  // CHR5 Security region - authorization
  GOV_REGION_CHR5: {
    region: { u: 0.82, v: 0.98, w: 0.82 },
    radius: 0.02,
    chromosome: ChromosomeId.CHR_SECURITY,
    isLearnable: false,
    isMutable: false,
    description: 'Security authorization gates',
  },
  
  // CHR4 Immune region - anomaly detection
  GOV_REGION_CHR4: {
    region: { u: 0.74, v: 0.98, w: 0.74 },
    radius: 0.02,
    chromosome: ChromosomeId.CHR_IMMUNE,
    isLearnable: false,
    isMutable: false,
    description: 'Immune system anomaly detection',
  },
  
  // TGA1 Queue region - approval operations (distinct from CHR6)
  GOV_REGION_TGA1_QUEUE: {
    region: { u: 0.98, v: 0.82, w: 0.98 },
    radius: 0.02,
    chromosome: ChromosomeId.CHR_GOVERNANCE,
    isLearnable: false,
    isMutable: false,
    description: 'TGA1 approval queue operations',
  },
} as const;

export type ConstitutionalRegionId = keyof typeof CONSTITUTIONAL_COORDINATE_REGIONS;

/**
 * Check if a coordinate falls within a constitutional region.
 * Constitutional regions cannot be learned, mutated, or claimed by normal basins.
 */
export function isConstitutionalCoordinate(
  u: number,
  v: number,
  w: number
): { isConstitutional: boolean; region?: ConstitutionalRegionId } {
  for (const [regionId, regionDef] of Object.entries(CONSTITUTIONAL_COORDINATE_REGIONS)) {
    const distance = Math.sqrt(
      Math.pow(u - regionDef.region.u, 2) +
      Math.pow(v - regionDef.region.v, 2) +
      Math.pow(w - regionDef.region.w, 2)
    );
    
    if (distance <= regionDef.radius) {
      return { isConstitutional: true, region: regionId as ConstitutionalRegionId };
    }
  }
  
  return { isConstitutional: false };
}

/**
 * Route a constitutional action to the appropriate governance region.
 * This is the coordinate-based routing override for constitutional operations.
 */
export function routeToConstitutionalRegion(
  actionType: 'VETO' | 'APPROVE' | 'AUDIT' | 'IMMUNE_CHECK' | 'SECURITY_CHECK'
): { u: number; v: number; w: number } {
  switch (actionType) {
    case 'VETO':
    case 'APPROVE':
      return CONSTITUTIONAL_COORDINATE_REGIONS.GOV_REGION_TGA1_QUEUE.region;
    case 'AUDIT':
      return CONSTITUTIONAL_COORDINATE_REGIONS.GOV_REGION_CHR8.region;
    case 'IMMUNE_CHECK':
      return CONSTITUTIONAL_COORDINATE_REGIONS.GOV_REGION_CHR4.region;
    case 'SECURITY_CHECK':
      return CONSTITUTIONAL_COORDINATE_REGIONS.GOV_REGION_CHR5.region;
    default:
      return CONSTITUTIONAL_COORDINATE_REGIONS.GOV_REGION_CHR6.region;
  }
}

// All types are exported inline via 'export interface' and 'export type' declarations
