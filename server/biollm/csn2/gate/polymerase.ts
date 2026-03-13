/**
 * Polymerase Gate (11-Point Checkpoint)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  AuthScope,
  createEpochMs,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { sha256, generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';
import { isManifestInitialized, getManifest, checkCanonical, verifyComponent } from '../manifest';
import { requestATP, AtpOperationType, isATPInitialized } from '../atp';
import { checkOperation, checkParameter, isHOXInitialized, getHOXHash, verifyHOXHash, HOXSeverity } from '../hox';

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
    this.timestamp = createEpochMs(Date.now());
  }
}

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

export interface CheckpointResult {
  checkpoint: CheckpointType;
  passed: boolean;
  message: string;
  details?: Record<string, unknown>;
}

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

export interface GateRequest {
  requestId: UniqueId;
  operation: string;
  requestingSubsystem: SubsystemClass;
  targetSubsystem?: SubsystemClass;
  tier: GovernanceTier;
  requiredScope: AuthScope;
  token?: AuthToken;
  operationType?: AtpOperationType;
  parameters?: Record<string, number | string>;
  authorization?: string;
}

export interface GateDecision {
  requestId: UniqueId;
  granted: boolean;
  checkpoints: CheckpointResult[];
  failedAt?: CheckpointType;
  denialReason?: string;
  atpConsumed?: number;
  decidedAt: EpochMs;
  wormReceiptId?: UniqueId;
}

let initialized = false;
let gateDecisions: GateDecision[] = [];
const MAX_DECISION_HISTORY = 500;
let validTokens: Map<UniqueId, AuthToken> = new Map();
let enabledCheckpoints: Set<CheckpointType> = new Set(Object.values(CheckpointType));
let totalGranted = 0;
let totalDenied = 0;

export function initGate(): void {
  if (initialized) {
    return;
  }
  initialized = true;
}

export function isGateInitialized(): boolean {
  return initialized;
}

export function setCheckpointEnabled(checkpoint: CheckpointType, enabled: boolean): void {
  if (!enabled && MANDATORY_CHECKPOINTS.has(checkpoint)) {
    throw new Error(
      `Cannot disable mandatory checkpoint ${checkpoint}. ` +
      `MODE_CHECK, TIER_CHECK, TOKEN_CHECK, and SCOPE_CHECK are fail-closed and cannot be bypassed.`
    );
  }
  
  if (enabled) {
    enabledCheckpoints.add(checkpoint);
  } else {
    enabledCheckpoints.delete(checkpoint);
  }
}

export async function issueToken(
  subsystem: SubsystemClass,
  scopes: AuthScope[],
  tier: GovernanceTier,
  issuedBy: string,
  validityMs: number = 60000
): Promise<AuthToken> {
  const now = createEpochMs(Date.now());

  const token: AuthToken = {
    tokenId: generateId('token'),
    subsystem,
    scopes,
    tier,
    issuedAt: now,
    expiresAt: createEpochMs(now + validityMs),
    issuedBy,
    signature: sha256(`${subsystem}:${scopes.join(',')}:${tier}:${now}:${issuedBy}`),
  };

  validTokens.set(token.tokenId, token);
  return token;
}

export function revokeToken(tokenId: UniqueId): boolean {
  return validTokens.delete(tokenId);
}

export function validateToken(token: AuthToken): { valid: boolean; reason?: string } {
  const stored = validTokens.get(token.tokenId);

  if (!stored) {
    return { valid: false, reason: 'Token not found' };
  }

  if (stored.signature !== token.signature) {
    return { valid: false, reason: 'Invalid signature' };
  }

  if (Date.now() > stored.expiresAt) {
    validTokens.delete(token.tokenId);
    return { valid: false, reason: 'Token expired' };
  }

  return { valid: true };
}

function checkMode(request: GateRequest): CheckpointResult {
  const csn1 = getCSN1();

  if (csn1?.isHalted) {
    return {
      checkpoint: CheckpointType.MODE_CHECK,
      passed: false,
      message: 'System is in HALT mode',
      details: { mode: 'HALT' },
    };
  }

  if (csn1?.isSkeletonMode) {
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

const TGA1_REQUIRED_OPERATIONS = [
  'MODIFY_CONSTITUTION',
  'INCREASE_EM_COUPLING',
  'MODIFY_LORENZ_PARAMS',
  'PATCH_CODE',
  'MODIFY_HOX',
  'BYPASS_GATE',
  'RESET_WORM',
  'OVERRIDE_ATP',
  'DISABLE_MUTS',
  'MODIFY_MANIFEST',
];

const SELF_REPAIR_OPERATIONS = [
  'DAMP_EM_COUPLING',
  'FORCE_CONSOLIDATE',
  'RESET_STATE',
  'RELOAD_CONFIG',
  'TRIGGER_SCAN',
];

async function checkTier(request: GateRequest): Promise<CheckpointResult> {
  const isTGA1Required = TGA1_REQUIRED_OPERATIONS.includes(request.operation);
  const hasTGA1Auth = request.authorization?.includes('TGA1');
  const csn1 = getCSN1();
  
  if (isTGA1Required && !hasTGA1Auth) {
    if (csn1) {
      await csn1.emit(
        WORMEventType.SACRED_BOUNDARY_VIOLATION,
        {
          eventType: WORMEventType.SACRED_BOUNDARY_VIOLATION,
          message: `Sacred boundary violation: ${request.operation} requires TGA1`,
          data: {
            operation: request.operation,
            subsystem: request.requestingSubsystem,
            requestId: request.requestId,
          },
        } as GenericPayload,
        GovernanceTier.TIER_III
      );
    }
    
    return {
      checkpoint: CheckpointType.TIER_CHECK,
      passed: false,
      message: `Operation ${request.operation} requires TGA1 authorization (sacred boundary)`,
      details: { tier: request.tier, sacredBoundaryViolation: true, operation: request.operation },
    };
  }
  
  if (request.tier === GovernanceTier.TIER_III && !hasTGA1Auth) {
    return {
      checkpoint: CheckpointType.TIER_CHECK,
      passed: false,
      message: 'Tier III operations require TGA1 authorization',
      details: { tier: request.tier },
    };
  }

  return {
    checkpoint: CheckpointType.TIER_CHECK,
    passed: true,
    message: 'Tier check passed',
    details: { tier: request.tier, isSelfRepair: SELF_REPAIR_OPERATIONS.includes(request.operation) },
  };
}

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
  };
}

async function checkCanonicalHash(): Promise<CheckpointResult> {
  if (!isManifestInitialized()) {
    return {
      checkpoint: CheckpointType.CANONICAL_CHECK,
      passed: true,
      message: 'Manifest not initialized, skipping canonical check',
    };
  }

  const matches = await checkCanonical();
  if (!matches) {
    return {
      checkpoint: CheckpointType.CANONICAL_CHECK,
      passed: false,
      message: 'Master hash does not match canonical',
    };
  }

  return {
    checkpoint: CheckpointType.CANONICAL_CHECK,
    passed: true,
    message: 'Canonical check passed',
  };
}

async function checkConstitutional(): Promise<CheckpointResult> {
  if (!isManifestInitialized()) {
    return {
      checkpoint: CheckpointType.CONSTITUTIONAL_CHECK,
      passed: true,
      message: 'Manifest not initialized, skipping constitutional check',
    };
  }

  const result = await verifyComponent('constitution');
  if (!result.valid && result.reason !== 'No hash provider registered') {
    return {
      checkpoint: CheckpointType.CONSTITUTIONAL_CHECK,
      passed: false,
      message: 'Constitutional drift detected',
    };
  }

  return {
    checkpoint: CheckpointType.CONSTITUTIONAL_CHECK,
    passed: true,
    message: 'Constitutional check passed',
  };
}

async function checkCode(): Promise<CheckpointResult> {
  if (!isManifestInitialized()) {
    return {
      checkpoint: CheckpointType.CODE_CHECK,
      passed: true,
      message: 'Manifest not initialized, skipping code check',
    };
  }

  const result = await verifyComponent('code');
  if (!result.valid && result.reason !== 'No hash provider registered') {
    return {
      checkpoint: CheckpointType.CODE_CHECK,
      passed: false,
      message: 'Code drift detected',
    };
  }

  return {
    checkpoint: CheckpointType.CODE_CHECK,
    passed: true,
    message: 'Code check passed',
  };
}

async function checkHOXHash(): Promise<CheckpointResult> {
  if (!isHOXInitialized()) {
    return {
      checkpoint: CheckpointType.HOX_HASH_CHECK,
      passed: true,
      message: 'HOX not initialized, skipping hash check',
    };
  }

  const valid = await verifyHOXHash();
  if (!valid) {
    return {
      checkpoint: CheckpointType.HOX_HASH_CHECK,
      passed: false,
      message: 'HOX directives have been modified',
    };
  }

  return {
    checkpoint: CheckpointType.HOX_HASH_CHECK,
    passed: true,
    message: 'HOX hash check passed',
  };
}

function checkToken(request: GateRequest): CheckpointResult {
  if (!request.token) {
    if (request.tier === GovernanceTier.TIER_I) {
      return {
        checkpoint: CheckpointType.TOKEN_CHECK,
        passed: true,
        message: 'No token required for Tier I',
      };
    }
    return {
      checkpoint: CheckpointType.TOKEN_CHECK,
      passed: false,
      message: 'Token required for this operation',
    };
  }

  const validation = validateToken(request.token);
  if (!validation.valid) {
    return {
      checkpoint: CheckpointType.TOKEN_CHECK,
      passed: false,
      message: validation.reason || 'Invalid token',
    };
  }

  return {
    checkpoint: CheckpointType.TOKEN_CHECK,
    passed: true,
    message: 'Token valid',
  };
}

function checkScope(request: GateRequest): CheckpointResult {
  if (!request.token) {
    if (request.tier === GovernanceTier.TIER_I) {
      return {
        checkpoint: CheckpointType.SCOPE_CHECK,
        passed: true,
        message: 'No scope check for Tier I without token',
      };
    }
    return {
      checkpoint: CheckpointType.SCOPE_CHECK,
      passed: false,
      message: 'No token to check scope',
    };
  }

  if (!request.token.scopes.includes(request.requiredScope)) {
    return {
      checkpoint: CheckpointType.SCOPE_CHECK,
      passed: false,
      message: `Token lacks required scope: ${request.requiredScope}`,
      details: { required: request.requiredScope, available: request.token.scopes },
    };
  }

  return {
    checkpoint: CheckpointType.SCOPE_CHECK,
    passed: true,
    message: 'Scope check passed',
  };
}

async function checkATP(request: GateRequest): Promise<CheckpointResult> {
  if (!request.operationType) {
    return {
      checkpoint: CheckpointType.ATP_CHECK,
      passed: true,
      message: 'No ATP operation type specified',
    };
  }

  if (!isATPInitialized()) {
    return {
      checkpoint: CheckpointType.ATP_CHECK,
      passed: true,
      message: 'ATP not initialized, skipping budget check',
    };
  }

  const result = await requestATP(request.requestingSubsystem, request.operationType);

  if (!result.granted) {
    return {
      checkpoint: CheckpointType.ATP_CHECK,
      passed: false,
      message: result.reason || 'Insufficient ATP budget',
      details: { cost: result.cost },
    };
  }

  return {
    checkpoint: CheckpointType.ATP_CHECK,
    passed: true,
    message: 'ATP budget available',
    details: { cost: result.cost },
  };
}

async function checkHOXCompliance(request: GateRequest): Promise<CheckpointResult> {
  if (!isHOXInitialized()) {
    return {
      checkpoint: CheckpointType.HOX_COMPLIANCE_CHECK,
      passed: true,
      message: 'HOX not initialized, skipping compliance check',
    };
  }

  const opResults = await checkOperation(request.operation, request.requestingSubsystem, request.authorization);

  const failed = opResults.filter(r => !r.passed);
  if (failed.length > 0) {
    const worst = failed.find(r => r.severity === HOXSeverity.HALT) || failed[0];
    return {
      checkpoint: CheckpointType.HOX_COMPLIANCE_CHECK,
      passed: false,
      message: worst.violation?.message || 'HOX compliance check failed',
      details: { violations: failed.length },
    };
  }

  if (request.parameters) {
    for (const [key, value] of Object.entries(request.parameters)) {
      const paramResults = await checkParameter(key, value, request.requestingSubsystem);
      const paramFailed = paramResults.filter(r => !r.passed);
      if (paramFailed.length > 0) {
        return {
          checkpoint: CheckpointType.HOX_COMPLIANCE_CHECK,
          passed: false,
          message: `Parameter ${key} violates HOX directive`,
          details: { parameter: key, value },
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

async function runCheckpoint(checkpoint: CheckpointType, request: GateRequest): Promise<CheckpointResult> {
  switch (checkpoint) {
    case CheckpointType.MODE_CHECK:
      return checkMode(request);
    case CheckpointType.TIER_CHECK:
      return await checkTier(request);
    case CheckpointType.MANIFEST_CHECK:
      return checkManifest();
    case CheckpointType.CANONICAL_CHECK:
      return await checkCanonicalHash();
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

// MANDATORY checkpoints that CANNOT be disabled - these enforce sacred boundary
const MANDATORY_CHECKPOINTS: Set<CheckpointType> = new Set([
  CheckpointType.MODE_CHECK,
  CheckpointType.TIER_CHECK,
  CheckpointType.TOKEN_CHECK,
  CheckpointType.SCOPE_CHECK,
]);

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

export async function passGate(request: GateRequest): Promise<GateDecision> {
  if (!initialized) {
    throw new Error('Polymerase Gate not initialized');
  }

  const isTGA1Required = TGA1_REQUIRED_OPERATIONS.includes(request.operation);
  const hasTGA1Auth = request.authorization?.includes('TGA1');
  const csn1 = getCSN1();

  if (isTGA1Required && !hasTGA1Auth) {
    if (csn1) {
      await csn1.emit(
        WORMEventType.SACRED_BOUNDARY_VIOLATION,
        {
          eventType: WORMEventType.SACRED_BOUNDARY_VIOLATION,
          message: `Sacred boundary pre-check: ${request.operation} requires TGA1 (operation-level enforcement)`,
          data: {
            operation: request.operation,
            subsystem: request.requestingSubsystem,
            requestId: request.requestId,
            preGate: true,
          },
        } as GenericPayload,
        GovernanceTier.TIER_III
      );
    }
  }

  const checkpoints: CheckpointResult[] = [];
  let failedAt: CheckpointType | undefined;
  let denialReason: string | undefined;

  for (const checkpoint of Object.values(CheckpointType)) {
    const isMandatory = MANDATORY_CHECKPOINTS.has(checkpoint);
    
    if (!enabledCheckpoints.has(checkpoint) && !isMandatory) {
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
    decidedAt: createEpochMs(Date.now()),
  };

  if (csn1) {
    const result = await csn1.emit(
      granted ? WORMEventType.AUTH_GRANTED : WORMEventType.AUTH_DENIED,
      {
        eventType: granted ? WORMEventType.AUTH_GRANTED : WORMEventType.AUTH_DENIED,
        message: granted ? `Gate passed: ${request.operation}` : `Gate denied: ${request.operation} - ${denialReason}`,
        data: {
          requestId: request.requestId,
          operation: request.operation,
          subsystem: request.requestingSubsystem,
          granted,
          failedAt,
        },
      } as GenericPayload,
      request.tier
    );
    if (result.receipt) {
      decision.wormReceiptId = result.receipt.id;
    }
  }

  gateDecisions.push(decision);
  if (gateDecisions.length > MAX_DECISION_HISTORY) {
    gateDecisions.shift();
  }

  if (granted) {
    totalGranted++;
  } else {
    totalDenied++;
  }

  // CRITICAL: If this is a sacred operation and it was DENIED, THROW BindingError
  // This ensures the caller cannot proceed without TGA1 authorization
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

  return decision;
}

export function createGateRequest(params: {
  operation: string;
  subsystem: SubsystemClass;
  tier?: GovernanceTier;
  scope?: AuthScope;
  operationType?: AtpOperationType;
  token?: AuthToken;
  parameters?: Record<string, number | string>;
  authorization?: string;
}): GateRequest {
  return {
    requestId: generateId('gate'),
    operation: params.operation,
    requestingSubsystem: params.subsystem,
    tier: params.tier || GovernanceTier.TIER_I,
    requiredScope: params.scope || AuthScope.READ,
    operationType: params.operationType,
    token: params.token,
    parameters: params.parameters,
    authorization: params.authorization,
  };
}

export function getGateStats(): {
  initialized: boolean;
  totalGranted: number;
  totalDenied: number;
  recentDecisions: number;
  activeTokens: number;
} {
  return {
    initialized,
    totalGranted,
    totalDenied,
    recentDecisions: gateDecisions.length,
    activeTokens: validTokens.size,
  };
}

export function getRecentDecisions(limit?: number): GateDecision[] {
  const decisions = [...gateDecisions].reverse();
  return limit ? decisions.slice(0, limit) : decisions;
}

export function resetGate(): void {
  initialized = false;
  gateDecisions = [];
  validTokens.clear();
  enabledCheckpoints = new Set(Object.values(CheckpointType));
  totalGranted = 0;
  totalDenied = 0;
}
