/**
 * Cascade Manager Module
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * @module csn3/cascade
 * @version 1.0.0
 */

export {
  // Types
  CascadeDefinition,
  
  // Initialization
  initCascadeManager,
  isCascadeManagerInitialized,
  
  // Cascade operations
  startCascade,
  abortCascade,
  
  // Spiral detection
  isInSpiralState,
  
  // Queries
  getActiveCascades,
  getCascade,
  getCascadeHistory,
  getCascadeStats,
  getCascadeDefinitions,
  getCascadeDefinition,
} from './manager';
