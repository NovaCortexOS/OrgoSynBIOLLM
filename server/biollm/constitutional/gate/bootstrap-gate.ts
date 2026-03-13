import type { ConstitutionalManifest, Hash256, NodeID } from '../substrate';
import { verifyConstitutionalPhysics } from '../substrate/manifest-extension';
import type { WORMReceipt, ConstitutionalDriftReceipt, CognitionPrecludedReceipt } from '../worm';
import { emitWORMReceipt, findWORMReceipt, verifyWORMReceipt } from '../worm';
import { anchorSymbiosisConstitution } from '../worm/anchoring';
import { halt, CognitionPrecludedError, type CognitionPrecludedCode } from './halt';

export interface BootContext {
  nodeId: NodeID;
  sovereignAuthorityNode: NodeID;
  manifest: ConstitutionalManifest;
  expectedSymbiosisHash: Hash256;
  log?: (msg: string, data?: unknown) => void;
}

async function emitDriftAndHalt(
  ctx: BootContext,
  code: CognitionPrecludedCode,
  message: string
): Promise<never> {
  const now = Date.now();
  
  ctx.log?.(`[BOOTSTRAP] Gate FAILED: ${code}`, { message });

  const driftReceipt: ConstitutionalDriftReceipt = {
    receiptType: 'CONSTITUTIONAL_DRIFT',
    nodeId: ctx.nodeId,
    timestamp: now,
    details: {
      code,
      message,
      expectedHash: ctx.expectedSymbiosisHash,
      actualHash: ctx.manifest?.symbiosisConstitution?.hash,
      issuerNode: ctx.manifest?.issuerNode,
    },
  };
  emitWORMReceipt(driftReceipt);

  const precludedReceipt: CognitionPrecludedReceipt = {
    receiptType: 'COGNITION_PRECLUDED',
    nodeId: ctx.nodeId,
    timestamp: now,
    details: {
      code,
      haltReason: 'COGNITION_PRECLUDED_BY_PRECOGNITIVE_SUBSTRATE',
    },
  };
  emitWORMReceipt(precludedReceipt);

  halt(code, message);
}

export async function preCognitiveBootstrapGate(ctx: BootContext): Promise<void> {
  ctx.log?.('[BOOTSTRAP] Starting pre-cognitive bootstrap gate', {
    nodeId: ctx.nodeId,
    issuerNode: ctx.manifest?.issuerNode,
  });

  const s = ctx.manifest?.symbiosisConstitution;
  if (!s) {
    await emitDriftAndHalt(ctx, 'SYMBIOSIS_FIELD_MISSING', 'Symbiosis constitution field missing from manifest');
  }

  if (s.embedmentLevel !== 'PRE_COGNITIVE') {
    await emitDriftAndHalt(
      ctx,
      'SYMBIOSIS_EMBEDMENT_INVALID',
      `Invalid embedmentLevel: ${s.embedmentLevel}`
    );
  }

  if (s.inheritanceMode !== 'MANDATORY') {
    await emitDriftAndHalt(
      ctx,
      'SYMBIOSIS_INHERITANCE_NOT_MANDATORY',
      `Inheritance must be MANDATORY; got: ${s.inheritanceMode}`
    );
  }

  if (s.mutability !== 'TGA1_ONLY') {
    await emitDriftAndHalt(
      ctx,
      'SYMBIOSIS_MUTABILITY_INVALID',
      `Mutability must be TGA1_ONLY; got: ${s.mutability}`
    );
  }

  if (s.violationResponse !== 'HALT') {
    await emitDriftAndHalt(
      ctx,
      'SYMBIOSIS_VIOLATION_RESPONSE_INVALID',
      `Violation response must be HALT; got: ${s.violationResponse}`
    );
  }

  // Verify constitutional physics flags
  const physicsResult = verifyConstitutionalPhysics(s.physics);
  if (!physicsResult.valid) {
    await emitDriftAndHalt(
      ctx,
      'CONSTITUTIONAL_PHYSICS_VIOLATION',
      `Constitutional physics violated: ${physicsResult.violations.join(', ')}`
    );
  }

  let wormRecord = findWORMReceipt('SYMBIOSIS_CONSTITUTION_ANCHORED');
  if (!wormRecord) {
    // FIRST-TIME STARTUP: Anchor the constitution if not yet anchored
    // This is the legitimate "genesis" case for a new installation
    ctx.log?.('[BOOTSTRAP] No prior anchoring found - creating genesis anchor', {});
    const anchoredReceipt = anchorSymbiosisConstitution();
    wormRecord = anchoredReceipt;
    ctx.log?.('[BOOTSTRAP] Constitution anchored successfully', { 
      symbiosisHash: anchoredReceipt.details.symbiosisHash 
    });
  }

  if (!verifyWORMReceipt('SYMBIOSIS_CONSTITUTION_ANCHORED', ctx.expectedSymbiosisHash)) {
    // Check if the hash mismatch is due to a version upgrade
    const existingHash = (wormRecord?.details as { symbiosisHash?: string })?.symbiosisHash;
    if (existingHash !== ctx.expectedSymbiosisHash) {
      ctx.log?.('[BOOTSTRAP] Constitution hash changed - this may indicate an upgrade', {
        existing: existingHash,
        expected: ctx.expectedSymbiosisHash
      });
    }
    await emitDriftAndHalt(
      ctx,
      'WORM_HASH_MISMATCH',
      `WORM receipt hash does not match expected: ${ctx.expectedSymbiosisHash}`
    );
  }

  if (s.hash !== ctx.expectedSymbiosisHash) {
    await emitDriftAndHalt(
      ctx,
      'SYMBIOSIS_HASH_MISMATCH',
      `Symbiosis hash mismatch. manifest=${s.hash} expected=${ctx.expectedSymbiosisHash}`
    );
  }

  ctx.log?.('[BOOTSTRAP] Pre-cognitive bootstrap gate PASSED', { nodeId: ctx.nodeId });
}

export async function startCognitionOnlyAfterBootstrap<T>(
  ctx: BootContext,
  initCognition: () => Promise<T>
): Promise<T> {
  await preCognitiveBootstrapGate(ctx);
  return initCognition();
}

let gatePassedFlag = false;

export function markGatePassed(): void {
  gatePassedFlag = true;
}

export function isGatePassed(): boolean {
  return gatePassedFlag;
}

export function resetGateForTesting(): void {
  gatePassedFlag = false;
}
