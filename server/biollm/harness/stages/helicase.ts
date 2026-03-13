import { v4 as uuidv4 } from 'uuid';
import type { BioVesicleIn, CubePayload, SemanticPayload, VesicleAuthority } from '../types/vesicle';
import { isAllowedCapability, ALLOWED_CAPABILITIES } from '../../constitutional/capability/types';
import * as constitutional from '../../constitutional';

export const LOCAL_DEV_SESSION = 'LOCAL_DEV_TGA1';

export class HelicaseError extends Error {
  constructor(
    public readonly code: 
      | 'MALFORMED_INPUT' 
      | 'FORBIDDEN_CAPABILITY' 
      | 'CONSTITUTION_MISMATCH' 
      | 'BOOTSTRAP_FAILED'
      | 'AUTHORITY_REQUIRED'
      | 'SESSION_MISSING'
      | 'INVALID_SESSION'
      | 'NOT_IMPLEMENTED',
    message: string
  ) {
    super(message);
    this.name = 'HelicaseError';
  }
}

function validateSession(sessionId: string): boolean {
  return sessionId === LOCAL_DEV_SESSION;
}

function verifyTGA1Authority(authority: VesicleAuthority): void {
  if (authority.type === 'ANONYMOUS') {
    throw new HelicaseError(
      'AUTHORITY_REQUIRED',
      'Request must come from TGA1 authority. Anonymous requests rejected.'
    );
  }

  if (authority.type === 'TGA1_SESSION') {
    if (!authority.sessionId) {
      throw new HelicaseError(
        'SESSION_MISSING',
        'TGA1_SESSION authority requires sessionId'
      );
    }
    if (!validateSession(authority.sessionId)) {
      throw new HelicaseError(
        'INVALID_SESSION',
        `Session '${authority.sessionId}' invalid or expired`
      );
    }
    return;
  }

  if (authority.type === 'TGA1_SIGNED') {
    throw new HelicaseError(
      'NOT_IMPLEMENTED',
      'TGA1_SIGNED requires cryptographic infrastructure (Phase 14+)'
    );
  }
}

function validateCubePayload(payload: unknown): payload is CubePayload {
  if (!payload || typeof payload !== 'object') return false;
  const p = payload as Record<string, unknown>;
  const validCommands = ['scramble', 'solve', 'move', 'status', 'reset'];
  return typeof p.command === 'string' && validCommands.includes(p.command);
}

function validateSemanticPayload(payload: unknown): payload is SemanticPayload {
  if (!payload || typeof payload !== 'object') return false;
  const p = payload as Record<string, unknown>;
  return typeof p.prompt === 'string' && p.prompt.length > 0;
}

function parseAuthority(input: Record<string, unknown>): VesicleAuthority {
  if (!input.authority || typeof input.authority !== 'object') {
    throw new HelicaseError('MALFORMED_INPUT', 'authority is required');
  }
  const auth = input.authority as Record<string, unknown>;
  if (!auth.type || !['TGA1_SESSION', 'TGA1_SIGNED', 'ANONYMOUS'].includes(auth.type as string)) {
    throw new HelicaseError('MALFORMED_INPUT', 'authority.type must be TGA1_SESSION, TGA1_SIGNED, or ANONYMOUS');
  }
  return {
    type: auth.type as 'TGA1_SESSION' | 'TGA1_SIGNED' | 'ANONYMOUS',
    sessionId: typeof auth.sessionId === 'string' ? auth.sessionId : undefined,
    signature: typeof auth.signature === 'string' ? auth.signature : undefined
  };
}

export async function helicase(rawInput: unknown): Promise<BioVesicleIn> {
  if (!rawInput || typeof rawInput !== 'object') {
    throw new HelicaseError('MALFORMED_INPUT', 'Input must be a non-null object');
  }

  const input = rawInput as Record<string, unknown>;

  const id = typeof input.id === 'string' ? input.id : uuidv4();
  const timestamp = typeof input.timestamp === 'number' ? input.timestamp : Date.now();

  if (input.domain !== 'cube' && input.domain !== 'semantic') {
    throw new HelicaseError('MALFORMED_INPUT', 'domain must be "cube" or "semantic"');
  }
  const domain = input.domain;

  if (domain === 'cube' && !validateCubePayload(input.payload)) {
    throw new HelicaseError('MALFORMED_INPUT', 'Invalid cube payload');
  }
  if (domain === 'semantic' && !validateSemanticPayload(input.payload)) {
    throw new HelicaseError('MALFORMED_INPUT', 'Invalid semantic payload: prompt is required');
  }
  const payload = input.payload as CubePayload | SemanticPayload;

  const authority = parseAuthority(input);
  verifyTGA1Authority(authority);

  if (typeof input.capabilityId !== 'string') {
    throw new HelicaseError('MALFORMED_INPUT', 'capabilityId is required');
  }
  if (!isAllowedCapability(input.capabilityId)) {
    throw new HelicaseError(
      'FORBIDDEN_CAPABILITY',
      `Capability "${input.capabilityId}" is not in allowed set: ${ALLOWED_CAPABILITIES.join(', ')}`
    );
  }
  const capabilityId = input.capabilityId;

  if (typeof input.constitutionHash !== 'string') {
    throw new HelicaseError('MALFORMED_INPUT', 'constitutionHash is required');
  }

  const anchoredHash = constitutional.getSymbiosisConstitutionHash();
  if (input.constitutionHash !== anchoredHash) {
    throw new HelicaseError(
      'CONSTITUTION_MISMATCH',
      `Constitution hash mismatch. Expected: ${anchoredHash}, Got: ${input.constitutionHash}`
    );
  }
  const constitutionHash = input.constitutionHash;

  const ringLevel = typeof input.ringLevel === 'number' && [0, 1, 2, 3].includes(input.ringLevel)
    ? (input.ringLevel as 0 | 1 | 2 | 3)
    : 0;

  if (!constitutional.hasGatePassed()) {
    try {
      const manifest = {
        constitutionalHash: anchoredHash,
        hoxGenomeHash: 'neuro-cvtpr-harness',
        issuerNode: 'NGCN1',
        issuedAt: Date.now(),
        signature: 'harness-internal',
        symbiosisConstitution: constitutional.createSymbiosisManifestField(
          anchoredHash,
          constitutional.getConstitutionVersion()
        )
      };

      const ctx = {
        nodeId: 'NEURO_HARNESS',
        sovereignAuthorityNode: 'TGA1',
        manifest,
        expectedSymbiosisHash: anchoredHash,
        log: (msg: string, data: unknown) => console.log(`[HELICASE] ${msg}`, data || '')
      };

      await constitutional.preCognitiveBootstrapGate(ctx);
      constitutional.markGatePassed();
    } catch (error) {
      throw new HelicaseError('BOOTSTRAP_FAILED', `Bootstrap gate failed: ${String(error)}`);
    }
  }

  const mode = input.mode === 'TRAIN' ? 'TRAIN' as const : 'EVAL' as const;

  return {
    id,
    timestamp,
    domain,
    payload,
    capabilityId,
    constitutionHash,
    ringLevel,
    authority,
    mode
  };
}
