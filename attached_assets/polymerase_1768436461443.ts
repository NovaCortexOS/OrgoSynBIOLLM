/**
 * Polymerase Gate
 * BioLLM Single-Node Governance Layer — CSN-2
 * 
 * In biology, DNA Polymerase has proofreading capability - it checks
 * each nucleotide before adding it to the growing DNA strand.
 * 
 * In BioLLM, the Polymerase Gate is the central execution checkpoint.
 * ALL operations must pass through this gate before execution.
 * 
 * The 11-Point Checkpoint:
 * 1. MODE_CHECK - Is system in a mode that allows this operation?
 * 2. TIER_CHECK - Is the governance tier appropriate?
 * 3. MANIFEST_CHECK - Is the manifest loaded and valid?
 * 4. CANONICAL_CHECK - Does constitution hash match TGA1 canonical?
 * 5. CONSTITUTIONAL_CHECK - Is there any constitutional drift?
 * 6. CODE_CHECK - Is there any code drift?
 * 7. HOX_HASH_CHECK - Are HOX directives intact?
 * 8. TOKEN_CHECK - Is authorization token valid?
 * 9. SCOPE_CHECK - Does token have required scope?
 * 10. ATP_CHECK - Is there sufficient budget?
 * 11. HOX_COMPLIANCE_CHECK - Does operation comply with HOX directives?
 * 
 * Any failure blocks the operation.
 * 
 * @module csn2/gate/polymerase
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  AuthScope,
  HealthState,
  generateId,
  nowMs,
} from '../../csn1/types';

import {
  WORMEventType,
  emitReceipt,
  isInitialized as isWORMInitialized,
} from '../../csn1/worm';

import { sha256 } from '../../csn1/worm/crypto';

import { isSkeletonModeActive, isHaltActive } from '../../csn1/emergency';

import {
  isManifestInitialized,
  getManifest,
  getMasterHash,
  getCanonicalHash,
  verifyComponent,
} from '../manifest';

import { requestATP, OperationType, isATPInitialized } from '../atp';

import {
  checkOperation,
  checkParameter,
  isHOXInitialized,
  getHOXHash,
  verifyHOXHash,
  HOXSeverity,
} from '../hox';

// =============================================================================
// TYPES
// =============================================================================

/**
 * The 11 checkpoint types
 */
export enum CheckpointType {
  MODE_CHECK = 'MODE_CHECK',
  TIER_CHECK = 'TIER_CHECK',
  MANIFEST_CHECK = 'MANIFEST_CHECK',
  CANONICAL_CHECK = 'CANONICAL_CHECK',
  CONSTITUTIONAL_CHECK = 'CONSTITUTIONAL_CHECK',
  CODE_CHECK = 'CODE_CHECK',
  HOX_HASH_CHECK = 'HOX_HASH_CHECK',
  TOKEN_CHECK = 'TOKEN_CHECK',
  SCOPE_CHECK = 'SCOPE_CHECK',
  ATP_CHECK = 'ATP_CHECK',
  HOX_COMPLIANCE_CHECK = 'HOX_COMPLIANCE_CHECK',
}

/**
 * Checkpoint result
 */
export interface CheckpointResult {
  checkpoint: CheckpointType;
  passed: boolean;
  message: string;
  details?: Record<string, unknown>;
}

/**
 * Authorization token
 */
export interface AuthToken {
  tokenId: UniqueId;
  subsystem: SubsystemClass;
  scopes: AuthScope[];
  tier: GovernanceTier;
  issuedAt: EpochMs;
  expiresAt: EpochMs;
  issuedBy: string;
  signature: string;
}

/**
 * Gate request
 */
export interface GateRequest {
  /** Unique request identifier */
  requestId: UniqueId;
  
  /** Operation being requested */
  operation: string;
  
  /** Subsystem requesting */
  requestingSubsystem: SubsystemClass;
  
  /** Target subsystem (if applicable) */
  targetSubsystem?: SubsystemClass;
  
  /** Governance tier of operation */
  tier: GovernanceTier;
  
  /** Required scope */
  requiredScope: AuthScope;
  
  /** Authorization token */
  token?: AuthToken;
  
  /** Operation type for ATP */
  operationType?: OperationType;
  
  /** Parameters being set (for HOX parameter checks) */
  parameters?: Record<string, number | string>;
  
  /** Custom authorization string */
  authorization?: string;
}

/**
 * Gate decision
 */
export interface GateDecision {
  /** Request ID */
  requestId: UniqueId;
  
  /** Whether gate passed */
  granted: boolean;
  
  /** All checkpoint results */
  checkpoints: CheckpointResult[];
  
  /** First failing checkpoint (if any) */
  failedAt?: CheckpointType;
  
  /** Reason for denial (if denied) */
  denialReason?: string;
  
  /** ATP consumed (if granted) */
  atpConsumed?: number;
  
  /** When decision was made */
  decidedAt: EpochMs;
  
  /** WORM receipt ID */
  wormReceiptId?: UniqueId;
}

// =============================================================================
// STATE
// =============================================================================

let initialized = false;
let gateDecisions: GateDecision[] = [];
const MAX_DECISION_HISTORY = 500;

// Token store
let validTokens: Map<UniqueId, AuthToken> = new Map();

// Checkpoint enablement (all enabled by default)
let enabledCheckpoints: Set<CheckpointType> = new Set(Object.values(CheckpointType));

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize Polymerase Gate
 */
export function initGate(): void {
  if (initialized) {
    throw new Error('Polymerase Gate already initialized');
  }
  
  initialized = true;
}

/**
 * Enable/disable specific checkpoints (for testing only)
 */
export function setCheckpointEnabled(checkpoint: CheckpointType, enabled: boolean): void {
  if (enabled) {
    enabledCheckpoints.add(checkpoint);
  } else {
    enabledCheckpoints.delete(checkpoint);
  }
}

// =============================================================================
// TOKEN MANAGEMENT
// =============================================================================

/**
 * Issue an authorization token
 */
export async function issueToken(
  subsystem: SubsystemClass,
  scopes: AuthScope[],
  tier: GovernanceTier,
  issuedBy: string,
  validityMs: number = 60000
): Promise<AuthToken> {
  const now = nowMs();
  
  const token: AuthToken = {
    tokenId: generateId(),
    subsystem,
    scopes,
    tier,
    issuedAt: now,
    expiresAt: now + validityMs,
    issuedBy,
    signature: await sha256(`${subsystem}:${scopes.join(',')}:${tier}:${now}:${issuedBy}`),
  };
  
  validTokens.set(token.tokenId, token);
  
  return token;
}

/**
 * Revoke a token
 */
export function revokeToken(tokenId: UniqueId): boolean {
  return validTokens.delete(tokenId);
}

/**
 * Validate a token
 */
export function validateToken(token: AuthToken): { valid: boolean; reason?: string } {
  const stored = validTokens.get(token.tokenId);
  
  if (!stored) {
    return { valid: false, reason: 'Token not found' };
  }
  
  if (stored.signature !== token.signature) {
    return { valid: false, reason: 'Invalid signature' };
  }
  
  if (nowMs() > stored.expiresAt) {
    validTokens.delete(token.tokenId);
    return { valid: false, reason: 'Token expired' };
  }
  
  return { valid: true };
}

// =============================================================================
// GATE OPERATION
// =============================================================================

/**
 * Pass a request through the Polymerase Gate
 * 
 * This is the main entry point for all operations.
 */
export async function passGate(request: GateRequest): Promise<GateDecision> {
  if (!initialized) {
    throw new Error('Polymerase Gate not initialized');
  }
  
  const checkpoints: CheckpointResult[] = [];
  let failedAt: CheckpointType | undefined;
  let denialReason: string | undefined;
  
  // Run all 11 checkpoints
  for (const checkpoint of Object.values(CheckpointType)) {
    if (!enabledCheckpoints.has(checkpoint)) {
      checkpoints.push({
        checkpoint,
        passed: true,
        message: 'Checkpoint disabled',
      });
      continue;
    }
    
    const result = await runCheckpoint(checkpoint, request);
    checkpoints.push(result);
    
    if (!result.passed && !failedAt) {
      failedAt = checkpoint;
      denialReason = result.message;
    }
  }
  
  const granted = !failedAt;
  let atpConsumed: number | undefined;
  
  // If granted and ATP check was included, ATP was already consumed
  if (granted && request.operationType) {
    const atpResult = checkpoints.find(c => c.checkpoint === CheckpointType.ATP_CHECK);
    if (atpResult?.details?.cost) {
      atpConsumed = atpResult.details.cost as number;
    }
  }
  
  const decision: GateDecision = {
    requestId: request.requestId,
    granted,
    checkpoints,
    failedAt,
    denialReason,
    atpConsumed,
    decidedAt: nowMs(),
  };
  
  // Emit to WORM
  if (isWORMInitialized()) {
    const receipt = await emitReceipt(
      granted ? WORMEventType.AUTH_GRANTED : WORMEventType.AUTH_DENIED,
      request.tier,
      SubsystemClass.GOVERNANCE,
      {
        evidenceHash: await sha256(`gate:${request.requestId}:${granted}`),
        description: granted 
          ? `Gate passed: ${request.operation}`
          : `Gate denied: ${request.operation} - ${denialReason}`,
        requestId: request.requestId,
        operation: request.operation,
        subsystem: request.requestingSubsystem,
        granted,
        failedAt,
        denialReason,
        checkpointsPassed: checkpoints.filter(c => c.passed).length,
        checkpointsFailed: checkpoints.filter(c => !c.passed).length,
      }
    );
    decision.wormReceiptId = receipt.receiptId;
  }
  
  // Store decision
  addDecision(decision);
  
  return decision;
}

/**
 * Run a single checkpoint
 */
async function runCheckpoint(
  checkpoint: CheckpointType,
  request: GateRequest
): Promise<CheckpointResult> {
  switch (checkpoint) {
    case CheckpointType.MODE_CHECK:
      return checkMode(request);
      
    case CheckpointType.TIER_CHECK:
      return checkTier(request);
      
    case CheckpointType.MANIFEST_CHECK:
      return checkManifest();
      
    case CheckpointType.CANONICAL_CHECK:
      return checkCanonical();
      
    case CheckpointType.CONSTITUTIONAL_CHECK:
      return await checkConstitutional();
      
    case CheckpointType.CODE_CHECK:
      return await checkCode();
      
    case CheckpointType.HOX_HASH_CHECK:
      return await checkHOXHash();
      
    case CheckpointType.TOKEN_CHECK:
      return checkToken(request);
      
    case CheckpointType.SCOPE_CHECK:
      return checkScope(request);
      
    case CheckpointType.ATP_CHECK:
      return await checkATP(request);
      
    case CheckpointType.HOX_COMPLIANCE_CHECK:
      return await checkHOXCompliance(request);
      
    default:
      return {
        checkpoint,
        passed: false,
        message: `Unknown checkpoint: ${checkpoint}`,
      };
  }
}

// =============================================================================
// INDIVIDUAL CHECKPOINTS
// =============================================================================

/**
 * 1. MODE_CHECK - Is system in a mode that allows this operation?
 */
function checkMode(request: GateRequest): CheckpointResult {
  // Check HALT mode
  if (isHaltActive()) {
    return {
      checkpoint: CheckpointType.MODE_CHECK,
      passed: false,
      message: 'System is in HALT mode',
      details: { mode: 'HALT' },
    };
  }
  
  // Check SKELETON mode
  if (isSkeletonModeActive()) {
    // Only allow essential operations in skeleton mode
    const essentialOps = ['READ_STATE', 'EMIT_RECEIPT', 'LOG_ANOMALY', 'HEALTH_CHECK', 'GET_STATUS'];
    if (!essentialOps.includes(request.operation)) {
      return {
        checkpoint: CheckpointType.MODE_CHECK,
        passed: false,
        message: 'Operation not allowed in SKELETON mode',
        details: { mode: 'SKELETON', operation: request.operation },
      };
    }
  }
  
  return {
    checkpoint: CheckpointType.MODE_CHECK,
    passed: true,
    message: 'Mode check passed',
  };
}

/**
 * 2. TIER_CHECK - Is the governance tier appropriate?
 */
function checkTier(request: GateRequest): CheckpointResult {
  // Tier III requires explicit TGA1 involvement
  if (request.tier === GovernanceTier.TIER_III) {
    if (!request.authorization || !request.authorization.includes('TGA1')) {
      return {
        checkpoint: CheckpointType.TIER_CHECK,
        passed: false,
        message: 'Tier III operations require TGA1 authorization',
        details: { tier: request.tier },
      };
    }
  }
  
  return {
    checkpoint: CheckpointType.TIER_CHECK,
    passed: true,
    message: 'Tier check passed',
    details: { tier: request.tier },
  };
}

/**
 * 3. MANIFEST_CHECK - Is the manifest loaded and valid?
 */
function checkManifest(): CheckpointResult {
  if (!isManifestInitialized()) {
    return {
      checkpoint: CheckpointType.MANIFEST_CHECK,
      passed: false,
      message: 'Manifest not initialized',
    };
  }
  
  const manifest = getManifest();
  if (!manifest) {
    return {
      checkpoint: CheckpointType.MANIFEST_CHECK,
      passed: false,
      message: 'Manifest not loaded',
    };
  }
  
  return {
    checkpoint: CheckpointType.MANIFEST_CHECK,
    passed: true,
    message: 'Manifest check passed',
    details: { manifestId: manifest.manifestId, version: manifest.version },
  };
}

/**
 * 4. CANONICAL_CHECK - Does constitution hash match TGA1 canonical?
 */
function checkCanonical(): CheckpointResult {
  const masterHash = getMasterHash();
  const canonicalHash = getCanonicalHash();
  
  if (!masterHash || !canonicalHash) {
    return {
      checkpoint: CheckpointType.CANONICAL_CHECK,
      passed: false,
      message: 'Cannot verify canonical hash',
    };
  }
  
  if (masterHash !== canonicalHash) {
    return {
      checkpoint: CheckpointType.CANONICAL_CHECK,
      passed: false,
      message: 'Master hash does not match canonical',
      details: { masterHash: masterHash.slice(0, 16), canonicalHash: canonicalHash.slice(0, 16) },
    };
  }
  
  return {
    checkpoint: CheckpointType.CANONICAL_CHECK,
    passed: true,
    message: 'Canonical check passed',
  };
}

/**
 * 5. CONSTITUTIONAL_CHECK - Is there any constitutional drift?
 */
async function checkConstitutional(): Promise<CheckpointResult> {
  if (!isManifestInitialized()) {
    return {
      checkpoint: CheckpointType.CONSTITUTIONAL_CHECK,
      passed: true, // Cannot check, assume OK
      message: 'Manifest not initialized, skipping constitutional check',
    };
  }
  
  const result = await verifyComponent('constitution');
  
  if (!result.valid) {
    return {
      checkpoint: CheckpointType.CONSTITUTIONAL_CHECK,
      passed: false,
      message: 'Constitutional drift detected',
      details: result,
    };
  }
  
  return {
    checkpoint: CheckpointType.CONSTITUTIONAL_CHECK,
    passed: true,
    message: 'Constitutional check passed',
  };
}

/**
 * 6. CODE_CHECK - Is there any code drift?
 */
async function checkCode(): Promise<CheckpointResult> {
  if (!isManifestInitialized()) {
    return {
      checkpoint: CheckpointType.CODE_CHECK,
      passed: true, // Cannot check, assume OK
      message: 'Manifest not initialized, skipping code check',
    };
  }
  
  const result = await verifyComponent('code');
  
  if (!result.valid) {
    return {
      checkpoint: CheckpointType.CODE_CHECK,
      passed: false,
      message: 'Code drift detected',
      details: result,
    };
  }
  
  return {
    checkpoint: CheckpointType.CODE_CHECK,
    passed: true,
    message: 'Code check passed',
  };
}

/**
 * 7. HOX_HASH_CHECK - Are HOX directives intact?
 */
async function checkHOXHash(): Promise<CheckpointResult> {
  if (!isHOXInitialized()) {
    return {
      checkpoint: CheckpointType.HOX_HASH_CHECK,
      passed: true, // Cannot check, assume OK
      message: 'HOX not initialized, skipping HOX hash check',
    };
  }
  
  const hashValid = await verifyHOXHash();
  
  if (!hashValid) {
    return {
      checkpoint: CheckpointType.HOX_HASH_CHECK,
      passed: false,
      message: 'HOX hash mismatch - directives may have been tampered',
      details: { currentHash: getHOXHash() },
    };
  }
  
  return {
    checkpoint: CheckpointType.HOX_HASH_CHECK,
    passed: true,
    message: 'HOX hash check passed',
  };
}

/**
 * 8. TOKEN_CHECK - Is authorization token valid?
 */
function checkToken(request: GateRequest): CheckpointResult {
  // Tier I doesn't require token
  if (request.tier === GovernanceTier.TIER_I) {
    return {
      checkpoint: CheckpointType.TOKEN_CHECK,
      passed: true,
      message: 'Tier I - token not required',
    };
  }
  
  if (!request.token) {
    return {
      checkpoint: CheckpointType.TOKEN_CHECK,
      passed: false,
      message: 'Token required for Tier II/III operations',
    };
  }
  
  const validation = validateToken(request.token);
  
  if (!validation.valid) {
    return {
      checkpoint: CheckpointType.TOKEN_CHECK,
      passed: false,
      message: `Token invalid: ${validation.reason}`,
    };
  }
  
  return {
    checkpoint: CheckpointType.TOKEN_CHECK,
    passed: true,
    message: 'Token check passed',
    details: { tokenId: request.token.tokenId },
  };
}

/**
 * 9. SCOPE_CHECK - Does token have required scope?
 */
function checkScope(request: GateRequest): CheckpointResult {
  // Tier I doesn't require scope check
  if (request.tier === GovernanceTier.TIER_I) {
    return {
      checkpoint: CheckpointType.SCOPE_CHECK,
      passed: true,
      message: 'Tier I - scope not required',
    };
  }
  
  if (!request.token) {
    return {
      checkpoint: CheckpointType.SCOPE_CHECK,
      passed: false,
      message: 'No token for scope check',
    };
  }
  
  if (!request.token.scopes.includes(request.requiredScope)) {
    return {
      checkpoint: CheckpointType.SCOPE_CHECK,
      passed: false,
      message: `Token missing required scope: ${request.requiredScope}`,
      details: { required: request.requiredScope, available: request.token.scopes },
    };
  }
  
  return {
    checkpoint: CheckpointType.SCOPE_CHECK,
    passed: true,
    message: 'Scope check passed',
    details: { scope: request.requiredScope },
  };
}

/**
 * 10. ATP_CHECK - Is there sufficient budget?
 */
async function checkATP(request: GateRequest): Promise<CheckpointResult> {
  if (!isATPInitialized()) {
    return {
      checkpoint: CheckpointType.ATP_CHECK,
      passed: true, // Cannot check, assume OK
      message: 'ATP not initialized, skipping budget check',
    };
  }
  
  if (!request.operationType) {
    return {
      checkpoint: CheckpointType.ATP_CHECK,
      passed: true,
      message: 'No operation type specified, skipping ATP check',
    };
  }
  
  const result = await requestATP(request.requestingSubsystem, request.operationType);
  
  if (!result.granted) {
    return {
      checkpoint: CheckpointType.ATP_CHECK,
      passed: false,
      message: `Insufficient ATP: ${result.reason}`,
      details: { cost: result.cost, reason: result.reason },
    };
  }
  
  return {
    checkpoint: CheckpointType.ATP_CHECK,
    passed: true,
    message: 'ATP check passed',
    details: { cost: result.cost, transactionId: result.transactionId },
  };
}

/**
 * 11. HOX_COMPLIANCE_CHECK - Does operation comply with HOX directives?
 */
async function checkHOXCompliance(request: GateRequest): Promise<CheckpointResult> {
  if (!isHOXInitialized()) {
    return {
      checkpoint: CheckpointType.HOX_COMPLIANCE_CHECK,
      passed: true, // Cannot check, assume OK
      message: 'HOX not initialized, skipping compliance check',
    };
  }
  
  // Check operation
  const operationResults = await checkOperation(
    request.operation,
    request.requestingSubsystem,
    request.authorization
  );
  
  const operationFailed = operationResults.find(r => !r.passed);
  if (operationFailed) {
    return {
      checkpoint: CheckpointType.HOX_COMPLIANCE_CHECK,
      passed: false,
      message: `HOX violation: ${operationFailed.violation?.message}`,
      details: { directiveId: operationFailed.directiveId, severity: operationFailed.severity },
    };
  }
  
  // Check parameters
  if (request.parameters) {
    for (const [path, value] of Object.entries(request.parameters)) {
      const paramResults = await checkParameter(path, value, request.requestingSubsystem);
      const paramFailed = paramResults.find(r => !r.passed);
      
      if (paramFailed) {
        return {
          checkpoint: CheckpointType.HOX_COMPLIANCE_CHECK,
          passed: false,
          message: `HOX parameter violation: ${paramFailed.violation?.message}`,
          details: { 
            directiveId: paramFailed.directiveId, 
            severity: paramFailed.severity,
            parameter: path,
            value,
          },
        };
      }
    }
  }
  
  return {
    checkpoint: CheckpointType.HOX_COMPLIANCE_CHECK,
    passed: true,
    message: 'HOX compliance check passed',
  };
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get gate decision history
 */
export function getDecisionHistory(): GateDecision[] {
  return [...gateDecisions];
}

/**
 * Get decision by request ID
 */
export function getDecision(requestId: UniqueId): GateDecision | undefined {
  return gateDecisions.find(d => d.requestId === requestId);
}

/**
 * Get gate statistics
 */
export function getGateStats(): {
  initialized: boolean;
  totalDecisions: number;
  granted: number;
  denied: number;
  failuresByCheckpoint: Record<CheckpointType, number>;
} {
  const granted = gateDecisions.filter(d => d.granted).length;
  const denied = gateDecisions.filter(d => !d.granted).length;
  
  const failuresByCheckpoint: Record<string, number> = {};
  for (const checkpoint of Object.values(CheckpointType)) {
    failuresByCheckpoint[checkpoint] = gateDecisions.filter(
      d => d.failedAt === checkpoint
    ).length;
  }
  
  return {
    initialized,
    totalDecisions: gateDecisions.length,
    granted,
    denied,
    failuresByCheckpoint: failuresByCheckpoint as Record<CheckpointType, number>,
  };
}

/**
 * Check if initialized
 */
export function isGateInitialized(): boolean {
  return initialized;
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Add decision to history
 */
function addDecision(decision: GateDecision): void {
  gateDecisions.push(decision);
  
  // Trim history
  if (gateDecisions.length > MAX_DECISION_HISTORY) {
    gateDecisions = gateDecisions.slice(-MAX_DECISION_HISTORY);
  }
}

/**
 * Create a gate request (helper)
 */
export function createGateRequest(
  operation: string,
  subsystem: SubsystemClass,
  tier: GovernanceTier,
  options?: {
    targetSubsystem?: SubsystemClass;
    requiredScope?: AuthScope;
    token?: AuthToken;
    operationType?: OperationType;
    parameters?: Record<string, number | string>;
    authorization?: string;
  }
): GateRequest {
  return {
    requestId: generateId(),
    operation,
    requestingSubsystem: subsystem,
    targetSubsystem: options?.targetSubsystem,
    tier,
    requiredScope: options?.requiredScope || AuthScope.READ,
    token: options?.token,
    operationType: options?.operationType,
    parameters: options?.parameters,
    authorization: options?.authorization,
  };
}
