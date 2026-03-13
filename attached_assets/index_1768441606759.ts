/**
 * Constitutional Manifest Module (C.4.1)
 * BioLLM Single-Node Governance Layer — CSN-2
 * 
 * @module csn2/manifest
 * @version 1.0.0
 */

export {
  // Types
  ManifestComponent,
  ComponentType,
  ConstitutionalManifest,
  ManifestVerificationResult,
  
  // Initialization
  initManifest,
  isManifestInitialized,
  registerHashProvider,
  
  // Verification
  verifyManifest,
  verifyComponent,
  checkCanonical,
  
  // Component management
  getComponent,
  getComponentsByType,
  getCriticalComponents,
  updateComponentHash,
  
  // Queries
  getManifest,
  getMasterHash,
  getCanonicalHash,
  getLastVerificationResult,
  getManifestSummary,
  exportManifest,
} from './constitutional';
