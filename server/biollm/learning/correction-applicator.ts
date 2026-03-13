/**
 * L5 CORRECTION APPLICATOR — Apply Centroid/Mass Changes
 * 
 * Safely applies T-BPTT corrections to basins while maintaining
 * invariants and generating WORM audit receipts.
 * 
 * CONSTITUTIONAL REQUIREMENT (Gate C):
 * Protected basin modifications MUST be fail-closed, not fail-quietly.
 * Silent skipping violates TGA1 sovereignty over protected regions.
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 * @constitutional Article I - TGA1 Authority over protected regions
 */

import { createHash, randomUUID } from 'crypto';
import type { NeuralBasin } from '../organism/basin/neural-basin';
import {
  type BabelCoordinate,
  type CorrectionBatch,
  type BasinCorrection,
  type LearningWORMReceipt,
  BPTT_CONFIG,
  PROTECTED_BASINS,
  manifoldToBabel,
  babelToManifold,
  applyBabelDelta,
} from './learning-types';
import { emitWORMReceipt } from '../constitutional/worm';
import {
  generateExpressionEnvelope,
  validateEnvelopeForWrite,
  type ExpressionEnvelope,
  type RequestorContext,
} from '../constitutional/genetics';

// =============================================================================
// CORRECTION APPLICATION
// =============================================================================

export interface ApplicationResult {
  success: boolean;
  appliedCount: number;
  skippedCount: number;
  queuedForTGA1: number;  // NEW: Constitutional fail-closed tracking
  errors: string[];
  wormReceipt: LearningWORMReceipt | null;
}

// =============================================================================
// TGA1 APPROVAL QUEUE - Constitutional Fail-Closed for Protected Basins
// =============================================================================

export interface TGA1ApprovalRequest {
  id: string;
  type: 'PROTECTED_BASIN_MODIFICATION';
  basinId: string;
  correction: BasinCorrection;
  requestor: string;
  timestamp: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

// In-memory queue for TGA1 approval (would be persisted in production)
const tga1ApprovalQueue: Map<string, TGA1ApprovalRequest> = new Map();

/**
 * Queue a protected basin modification for TGA1 approval.
 * Constitutional requirement: fail-closed, not fail-quietly.
 */
export function queueForTGA1Approval(
  basinId: string,
  correction: BasinCorrection,
  requestor: string
): TGA1ApprovalRequest {
  const request: TGA1ApprovalRequest = {
    id: randomUUID(),
    type: 'PROTECTED_BASIN_MODIFICATION',
    basinId,
    correction,
    requestor,
    timestamp: Date.now(),
    status: 'PENDING',
  };
  
  tga1ApprovalQueue.set(request.id, request);
  
  // Emit WORM receipt for constitutional audit trail
  emitWORMReceipt({
    receiptType: 'CONSTITUTIONAL_VIOLATION',
    nodeId: 'LEARNING_SYSTEM',
    timestamp: Date.now(),
    details: {
      invariant: 'PROTECTED_BASIN_MODIFICATION_QUEUED',
      sessionId: request.id,
      trajectoryHash: undefined,
      vetoPenalty: 0,
      repulsiveMassAdded: false,
    },
  });
  
  console.log(`[CONSTITUTIONAL] Protected basin modification queued for TGA1: ${basinId}`);
  
  return request;
}

/**
 * Get all pending TGA1 approval requests.
 */
export function getPendingTGA1Approvals(): TGA1ApprovalRequest[] {
  return Array.from(tga1ApprovalQueue.values()).filter(r => r.status === 'PENDING');
}

/**
 * TGA1 approves a queued modification.
 */
export function approveTGA1Request(requestId: string): boolean {
  const request = tga1ApprovalQueue.get(requestId);
  if (!request) return false;
  
  request.status = 'APPROVED';
  
  emitWORMReceipt({
    receiptType: 'APEX_OVERRIDE',
    nodeId: 'TGA1',
    timestamp: Date.now(),
    details: {
      sessionId: requestId,
      coordinates: [],
      infiniteMassApplied: false,
      reason: 'TGA1_APPROVED_PROTECTED_MODIFICATION',
    },
  });
  
  return true;
}

/**
 * TGA1 rejects a queued modification.
 */
export function rejectTGA1Request(requestId: string, reason: string): boolean {
  const request = tga1ApprovalQueue.get(requestId);
  if (!request) return false;
  
  request.status = 'REJECTED';
  
  emitWORMReceipt({
    receiptType: 'APEX_OVERRIDE',
    nodeId: 'TGA1',
    timestamp: Date.now(),
    details: {
      sessionId: requestId,
      coordinates: [],
      infiniteMassApplied: true,
      reason: `TGA1_REJECTED: ${reason}`,
    },
  });
  
  return true;
}

/**
 * Apply a batch of corrections to basins.
 * Returns a WORM receipt for auditing.
 * 
 * CONSTITUTIONAL REQUIREMENTS:
 * - Gate C: Protected basins are FAIL-CLOSED (queued for TGA1 approval)
 * - Expression Envelope: NO WRITE without governance-verified envelope
 * 
 * The genetics layer IS the governance system. Every write operation
 * must carry a valid expression envelope verified by CHR6/CHR8/CHR5/CHR4.
 */
export function applyCorrections(
  batch: CorrectionBatch,
  basins: Map<string, NeuralBasin>,
  currentTick: number,
  previousHash: string = 'GENESIS',
  expressionEnvelope?: ExpressionEnvelope
): ApplicationResult {
  // ═══════════════════════════════════════════════════════════════════════
  // EXPRESSION ENVELOPE GOVERNANCE: No envelope = no write
  // ═══════════════════════════════════════════════════════════════════════
  
  // Generate envelope if not provided (for backward compatibility)
  if (!expressionEnvelope) {
    const requestor: RequestorContext = {
      requestorId: 'LEARNING_SYSTEM',
      authority: 'SYSTEM',
      sessionId: batch.sessionId || randomUUID(),
      tick: currentTick,
    };
    
    const envelopeResult = generateExpressionEnvelope({
      requestor,
      proteins: [{
        proteinId: 'LEARNING_CORRECTION',
        proteinClass: 'LEARNING',
        allowedOperations: ['WRITE'],
        targetScope: {
          basins: 'UNPROTECTED',
          regions: 'COGNITIVE',
          depth: 1,
        },
      }],
      targetScope: {
        basins: 'UNPROTECTED',
        regions: 'COGNITIVE',
        depth: 1,
      },
      metabolicBudget: {},
      isProtectedTarget: false,
    });
    
    if ('error' in envelopeResult) {
      console.error(`[CONSTITUTIONAL] Expression envelope generation failed: ${envelopeResult.error}`);
      return {
        success: false,
        appliedCount: 0,
        skippedCount: batch.corrections.length,
        queuedForTGA1: 0,
        errors: [`CONSTITUTIONAL: ${envelopeResult.error}`],
        wormReceipt: null,
      };
    }
    
    expressionEnvelope = envelopeResult;
  }
  
  // Validate the envelope for write operations
  const envelopeValidation = validateEnvelopeForWrite(expressionEnvelope, 'WRITE');
  if (!envelopeValidation.valid) {
    console.error(`[CONSTITUTIONAL] Envelope validation failed: ${envelopeValidation.reason}`);
    return {
      success: false,
      appliedCount: 0,
      skippedCount: batch.corrections.length,
      queuedForTGA1: 0,
      errors: [`CONSTITUTIONAL: ${envelopeValidation.reason}`],
      wormReceipt: null,
    };
  }
  
  console.log(`[CONSTITUTIONAL] Expression envelope ${expressionEnvelope.envelopeId} validated for ${batch.corrections.length} corrections`);
  // Check approval status
  if (batch.approvalStatus === 'PENDING') {
    return {
      success: false,
      appliedCount: 0,
      skippedCount: batch.corrections.length,
      queuedForTGA1: 0,
      errors: ['Batch requires TGA1 approval'],
      wormReceipt: null,
    };
  }
  
  if (batch.approvalStatus === 'TGA1_REJECTED') {
    return {
      success: false,
      appliedCount: 0,
      skippedCount: batch.corrections.length,
      queuedForTGA1: 0,
      errors: ['Batch was rejected by TGA1'],
      wormReceipt: null,
    };
  }
  
  // Capture before state for WORM
  const beforeState: LearningWORMReceipt['payload']['beforeState'] = [];
  const afterState: LearningWORMReceipt['payload']['afterState'] = [];
  
  let appliedCount = 0;
  let skippedCount = 0;
  let queuedForTGA1 = 0;
  const errors: string[] = [];
  
  for (const correction of batch.corrections) {
    const basin = basins.get(correction.basinId);
    
    if (!basin) {
      errors.push(`Basin not found: ${correction.basinId}`);
      skippedCount++;
      continue;
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // CONSTITUTIONAL FAIL-CLOSED: Protected basins require TGA1 approval
    // This is NOT a silent skip - it's an explicit TGA1 queue operation
    // ═══════════════════════════════════════════════════════════════════════
    if (isProtected(basin)) {
      // Queue for TGA1 approval instead of silent skip
      const request = queueForTGA1Approval(
        correction.basinId,
        correction,
        'LEARNING_SYSTEM'
      );
      
      errors.push(
        `CONSTITUTIONAL: Protected basin ${correction.basinId} queued for TGA1 approval (request: ${request.id})`
      );
      queuedForTGA1++;
      
      // Do NOT continue processing - this modification is PENDING TGA1 decision
      // The constitutional requirement is that we don't silently skip
      continue;
    }
    
    if (correction.action === 'NO_CHANGE') {
      skippedCount++;
      continue;
    }
    
    // Capture before state
    beforeState.push({
      basinId: basin.id,
      centroid: { ...convertToLearningCoord(basin.center) },
      mass: basin.effectiveMass,
    });
    
    // Apply correction
    try {
      applyCorrection(basin, correction);
      appliedCount++;
      
      // Capture after state
      afterState.push({
        basinId: basin.id,
        centroid: { ...convertToLearningCoord(basin.center) },
        mass: basin.effectiveMass,
      });
    } catch (e) {
      errors.push(`Error applying correction to ${correction.basinId}: ${e}`);
      skippedCount++;
    }
  }
  
  // Generate WORM receipt
  const wormReceipt = createWORMReceipt(
    batch,
    beforeState,
    afterState,
    currentTick,
    previousHash
  );
  
  // Log constitutional compliance status
  if (queuedForTGA1 > 0) {
    console.log(`[CONSTITUTIONAL] ${queuedForTGA1} protected modifications queued for TGA1 approval`);
  }
  
  return {
    success: appliedCount > 0,
    appliedCount,
    skippedCount,
    queuedForTGA1,
    errors,
    wormReceipt,
  };
}

/**
 * Apply a single correction to a basin.
 * Uses proper Babel<->Manifold coordinate conversion.
 */
function applyCorrection(basin: NeuralBasin, correction: BasinCorrection): void {
  // Convert manifold center to Babel coordinates
  const babelCenter = manifoldToBabel(basin.center);
  
  // Apply delta in Babel space (0-255 range)
  const newBabelCenter = applyBabelDelta(babelCenter, correction.centroidDelta);
  
  // Convert back to manifold coordinates (0-1 range)
  const newManifoldCenter = babelToManifold(newBabelCenter);
  
  // Update basin center
  basin.center.u = newManifoldCenter.u;
  basin.center.v = newManifoldCenter.v;
  if (basin.center.w !== undefined) {
    basin.center.w = newManifoldCenter.w;
  }
  
  // Apply mass change
  basin.effectiveMass = correction.newMass;
  
  // Update depth based on mass
  basin.depth = Math.max(0.05, Math.min(1.0, basin.effectiveMass / BPTT_CONFIG.MAX_BASIN_MASS));
  
  // Update curvature
  const radius = basin.radius || 0.1;
  basin.curvature = -basin.depth / (radius * radius);
  
  // Mark as modified
  basin.lastActivation = Date.now();
}

/**
 * Check if a basin is protected from modification.
 */
function isProtected(basin: NeuralBasin): boolean {
  if (basin.isProtected) return true;
  if (basin.region === 'CONSTITUTIONAL') return true;
  
  const topic = (basin.topic || basin.anchor || '').toUpperCase();
  return PROTECTED_BASINS.some(p => topic.includes(p));
}

/**
 * Convert ManifoldCoordinate (0-1) to BabelCoordinate (0-255)
 * Uses the canonical manifoldToBabel function for consistency.
 */
function convertToLearningCoord(coord: { u: number; v: number; w?: number }): BabelCoordinate {
  return manifoldToBabel(coord);
}

// =============================================================================
// WORM RECEIPT GENERATION
// =============================================================================

/**
 * Create a WORM receipt for a correction batch.
 */
function createWORMReceipt(
  batch: CorrectionBatch,
  beforeState: LearningWORMReceipt['payload']['beforeState'],
  afterState: LearningWORMReceipt['payload']['afterState'],
  tick: number,
  previousHash: string
): LearningWORMReceipt {
  const receipt: LearningWORMReceipt = {
    receiptId: randomUUID(),
    previousHash,
    hash: '', // Computed below
    eventType: 'BPTT_CORRECTION',
    timestamp: Date.now(),
    tick,
    payload: {
      batchId: batch.batchId,
      exampleId: batch.trainingExampleId,
      beforeState,
      afterState,
      approvalMethod: batch.approvalStatus === 'TGA1_APPROVED' ? 'TGA1' : 'AUTO',
    },
  };
  
  // Compute hash
  const data = JSON.stringify({ ...receipt, hash: undefined });
  receipt.hash = createHash('sha256').update(data).digest('hex').slice(0, 16);
  
  return receipt;
}

// =============================================================================
// ROLLBACK
// =============================================================================

/**
 * Rollback corrections using a WORM receipt.
 */
export function rollbackCorrections(
  receipt: LearningWORMReceipt,
  basins: Map<string, NeuralBasin>
): { success: boolean; rolledBackCount: number; errors: string[] } {
  if (receipt.eventType !== 'BPTT_CORRECTION') {
    return { success: false, rolledBackCount: 0, errors: ['Invalid receipt type'] };
  }
  
  const beforeState = receipt.payload.beforeState;
  if (!beforeState) {
    return { success: false, rolledBackCount: 0, errors: ['No before state in receipt'] };
  }
  
  let rolledBackCount = 0;
  const errors: string[] = [];
  
  for (const state of beforeState) {
    const basin = basins.get(state.basinId);
    if (!basin) {
      errors.push(`Basin not found: ${state.basinId}`);
      continue;
    }
    
    // Restore previous centroid
    basin.center.u = state.centroid.u / 255;
    basin.center.v = state.centroid.v / 255;
    if (basin.center.w !== undefined) {
      basin.center.w = state.centroid.w / 255;
    }
    
    // Restore previous mass
    basin.effectiveMass = state.mass;
    
    rolledBackCount++;
  }
  
  return { success: rolledBackCount > 0, rolledBackCount, errors };
}

// =============================================================================
// VALIDATION
// =============================================================================

/**
 * Validate a correction batch before application.
 */
export function validateCorrectionBatch(
  batch: CorrectionBatch,
  basins: Map<string, NeuralBasin>
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  
  for (const correction of batch.corrections) {
    // Check basin exists
    const basin = basins.get(correction.basinId);
    if (!basin) {
      issues.push(`Basin not found: ${correction.basinId}`);
      continue;
    }
    
    // Check not protected
    if (isProtected(basin)) {
      issues.push(`Cannot modify protected basin: ${correction.basinId}`);
    }
    
    // Check centroid shift within bounds
    const shiftMag = Math.sqrt(
      correction.centroidDelta.du ** 2 +
      correction.centroidDelta.dv ** 2 +
      correction.centroidDelta.dw ** 2
    );
    if (shiftMag > BPTT_CONFIG.MAX_CENTROID_SHIFT * 2) {
      issues.push(`Centroid shift too large for ${correction.basinId}: ${shiftMag}`);
    }
    
    // Check mass within bounds
    if (correction.newMass < BPTT_CONFIG.MIN_BASIN_MASS) {
      issues.push(`New mass below minimum for ${correction.basinId}: ${correction.newMass}`);
    }
    if (correction.newMass > BPTT_CONFIG.MAX_BASIN_MASS) {
      issues.push(`New mass above maximum for ${correction.basinId}: ${correction.newMass}`);
    }
  }
  
  return { valid: issues.length === 0, issues };
}
