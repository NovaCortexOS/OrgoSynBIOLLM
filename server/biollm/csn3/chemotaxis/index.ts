/**
 * Chemotaxis Module
 * BioLLM Single-Node Governance Layer — CSN-3
 */

export {
  GradientConfig,
  initChemotaxis,
  isChemotaxisInitialized,
  startGradientUpdates,
  stopGradientUpdates,
  createGradient,
  getConcentrationAt,
  getGradientDirection,
  findNearestGradient,
  getGradientsByThreat,
  getAllGradients,
  removeGradient,
  getChemotaxisStats,
  resetChemotaxis,
} from './gradient';
