/**
 * Constitutional Manifest Module (C.4.1)
 * BioLLM Single-Node Governance Layer — CSN-2
 */

export { ComponentType } from './constitutional';
export type { ManifestComponent, ConstitutionalManifest, ManifestVerificationResult } from './constitutional';
export {
  initManifest,
  isManifestInitialized,
  registerHashProvider,
  verifyManifest,
  verifyComponent,
  checkCanonical,
  getComponent,
  getComponentsByType,
  getCriticalComponents,
  getManifest,
  getMasterHash,
  getCanonicalHash,
  getLastVerificationResult,
  getManifestSummary,
  resetManifest,
} from './constitutional';
