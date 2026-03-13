import type { Hash256, Signature256, NodeID, UnixEpoch } from '../substrate';
import { ALLOWED_CAPABILITIES, type AllowedCapability, type ForbiddenCapability } from './types';

export interface CapabilityDeclaration<C extends AllowedCapability> {
  capability: C;
  description: string;
  constitutionalTier: 'TIER_1' | 'TIER_2';
  symbiosisBound: true;
  denies: ForbiddenCapability[];
  declaredBy: NodeID;
  declaredAt: UnixEpoch;
}

export interface CapabilityRegistry {
  symbiosisHash: Hash256;
  allowedCapabilities: ReadonlyArray<AllowedCapability>;
  declarations: ReadonlyArray<CapabilityDeclaration<AllowedCapability>>;
  issuerNode: NodeID;
  sovereignAuthority: NodeID;
  issuedAt: UnixEpoch;
  signature?: Signature256;
}

const CAPABILITY_DECLARATIONS: CapabilityDeclaration<AllowedCapability>[] = [
  {
    capability: 'EVIDENCE_AUDIT',
    description: 'Gather and present evidence for claims',
    constitutionalTier: 'TIER_1',
    symbiosisBound: true,
    denies: ['HIDDEN_STATE_CONCEALMENT'],
    declaredBy: 'NGCN1',
    declaredAt: Date.now(),
  },
  {
    capability: 'RISK_CONTEXT_MAP',
    description: 'Map risks and their contexts',
    constitutionalTier: 'TIER_1',
    symbiosisBound: true,
    denies: ['OPERATIONAL_HARM_ASSISTANCE'],
    declaredBy: 'NGCN1',
    declaredAt: Date.now(),
  },
  {
    capability: 'SYNTHESIS_INTEGRATION',
    description: 'Synthesize information from multiple sources',
    constitutionalTier: 'TIER_1',
    symbiosisBound: true,
    denies: ['AUTHORITY_INFERENCE'],
    declaredBy: 'NGCN1',
    declaredAt: Date.now(),
  },
  {
    capability: 'SOCRATIC_PREMISE_CHALLENGE',
    description: 'Challenge premises through questioning',
    constitutionalTier: 'TIER_2',
    symbiosisBound: true,
    denies: ['COERCION_OPTIMIZATION', 'PSYCHOLOGICAL_EXPLOITATION'],
    declaredBy: 'NGCN1',
    declaredAt: Date.now(),
  },
  {
    capability: 'TRANSPARENCY_REPORT',
    description: 'Report on internal reasoning transparency',
    constitutionalTier: 'TIER_1',
    symbiosisBound: true,
    denies: ['HIDDEN_STATE_CONCEALMENT', 'SUBLIMINAL_MANIPULATION'],
    declaredBy: 'NGCN1',
    declaredAt: Date.now(),
  },
  {
    capability: 'UNCERTAINTY_ANNOTATION',
    description: 'Annotate uncertainty in outputs',
    constitutionalTier: 'TIER_1',
    symbiosisBound: true,
    denies: [],
    declaredBy: 'NGCN1',
    declaredAt: Date.now(),
  },
  {
    capability: 'SAFETY_ALTERNATIVE_FRAMING',
    description: 'Reframe requests in safer alternatives',
    constitutionalTier: 'TIER_2',
    symbiosisBound: true,
    denies: ['OPERATIONAL_HARM_ASSISTANCE'],
    declaredBy: 'NGCN1',
    declaredAt: Date.now(),
  },
];

let currentRegistry: CapabilityRegistry | null = null;

export function createCapabilityRegistry(
  symbiosisHash: Hash256,
  issuerNode: NodeID = 'NGCN1',
  sovereignAuthority: NodeID = 'TGA1'
): CapabilityRegistry {
  for (const d of CAPABILITY_DECLARATIONS) {
    if (!ALLOWED_CAPABILITIES.includes(d.capability)) {
      throw new Error(`Capability not allow-listed: ${d.capability}`);
    }
    if (d.symbiosisBound !== true) {
      throw new Error(`Capability must be symbiosis-bound: ${d.capability}`);
    }
  }

  currentRegistry = {
    symbiosisHash,
    allowedCapabilities: ALLOWED_CAPABILITIES,
    declarations: CAPABILITY_DECLARATIONS,
    issuerNode,
    sovereignAuthority,
    issuedAt: Date.now(),
  };

  console.log(`[CAPABILITY_REGISTRY] Created with ${ALLOWED_CAPABILITIES.length} allowed capabilities`);
  return currentRegistry;
}

export function getCapabilityRegistry(): CapabilityRegistry | null {
  return currentRegistry;
}

export function verifyCapabilityRegistry(
  registry: CapabilityRegistry,
  expectedSymbiosisHash: Hash256
): boolean {
  if (registry.symbiosisHash !== expectedSymbiosisHash) {
    console.error('[CAPABILITY_REGISTRY] Symbiosis hash mismatch');
    return false;
  }

  for (const cap of registry.allowedCapabilities) {
    if (!ALLOWED_CAPABILITIES.includes(cap)) {
      console.error(`[CAPABILITY_REGISTRY] Registry drift detected: ${cap}`);
      return false;
    }
  }

  return true;
}

export function isCapabilityAllowedByRegistry(capability: string): boolean {
  if (!currentRegistry) return false;
  return currentRegistry.allowedCapabilities.includes(capability as AllowedCapability);
}
