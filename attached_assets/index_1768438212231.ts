/**
 * Chemotaxis Gradient Module
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * @module csn3/chemotaxis
 * @version 1.0.0
 */

export {
  // Types
  ChemotaxisConfig,
  
  // Initialization
  initChemotaxis,
  isChemotaxisInitialized,
  startGradientUpdates,
  stopGradientUpdates,
  
  // Gradient management
  createGradient,
  removeGradient,
  boostGradient,
  moveGradient,
  expandGradient,
  
  // Queries
  getConcentrationAt,
  getGradientDirection,
  findNearestGradient,
  getGradientsAtPoint,
  getGradientsByChemokine,
  getGradientByThreat,
  getAllGradients,
  getGradient,
  
  // Statistics
  getChemotaxisStats,
} from './gradient';
