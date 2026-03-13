/**
 * ORGANISM SPECIFICATION v1.1
 * 
 * A Complete Biological-Computational Blueprint for a Living Cognitive System
 * 
 * This package implements the full 9-layer organism architecture:
 * 
 * Layer I.   GENOME        - 64-codon grammar, promoters, terminators
 * Layer II.  CHROMATIN     - Methylation, acetylation, phosphorylation
 * Layer III. TRANSCRIPTION - pre-mRNA, splicing, mRNA, regulatory RNA
 * Layer IV.  TRANSLATION   - Ribosome, tRNA, protein folding
 * Layer V.   PROTEINS      - Crystallized, candidate, misfolded, immune targets
 * Layer VI.  REGULATION    - CSN-1/2/3 integration, E1/E2 validators
 * Layer VII. NAVIGATION    - Manifold, curvature, geodesics, Lorenz core
 * Layer VIII.PIPELINE      - 7-stage CVTPR (Helicase → Telomerase)
 * Layer IX.  BOOTLOADER    - Genome → Live State activation
 * 
 * Built on the principle: 3.4 billion years of evolution → computational architecture
 * 
 * Physics Invariants:
 * - Einstein: E=mc² → Metabolic cost = semantic mass
 * - Lorenz: Bounded attractors prevent runaway
 * - Thermodynamics: Truth is minimum energy state
 * 
 * @version 1.1
 * @author BioLLM Project
 */

// Main bootloader and runtime
export { 
  boot, 
  shutdown, 
  process, 
  getOrganismState, 
  getBootLog 
} from './organism';

// All types
export * from './types';

// Layer I: Genome
export {
  CODON_TABLE,
  CODON_STATS,
  decodeCodon,
  resolveCodon,
  isControlCodon,
  getCodonEnergyCost,
  PROMOTERS,
  getPromoter,
  canActivate,
  TERMINATORS,
  isTerminator,
  getIntronsForGene,
  getExonsForGene,
  // Chromosome mapping
  GENOME,
  GENOME_STATS,
  ChromosomeId,
  getChromosome,
  getGeneLocus,
  getGenesOnChromosome,
  getGenesInRange,
  getLinkedGenes,
  calculateGeneticDistance,
  findNearestGeneLocus,
  getGeneManifoldCoord,
  // Fluorescent telemetry
  attachProbe,
  updateProbeIntensity,
  getActiveProbes,
  getChromosomeVisualization,
  createLocusString,
  parseLocusString,
} from './genome';

// Layer II: Chromatin
export {
  methylate,
  demethylate,
  isMethylated,
  hasRepressiveMark,
  getMethylationMarks,
  initConstitutionalMethylation,
  CONSTITUTIONAL_SILENCED_GENES,
  acetylate,
  deacetylate,
  isAcetylated,
  getActivationIntensity,
  kinaseActivate,
  phosphataseDeactivate,
  isPhosphorylated,
  rapidSignalResponse,
  terminateSignal,
  SIGNAL_PHOSPHO_MAP,
  getGeneChromationState,
  canTranscribe,
  getEpigeneticStatus,
  activateGene,
  silenceGene,
} from './chromatin';

// Layer III: Transcription
export {
  transcribe,
  splice,
  validateMRNA,
  registerRegulatoryRNA,
  isTargetedBySiRNA,
  getModulationFactor,
} from './transcription';

// Layer IV: Translation
export {
  translate,
  createTRNATable,
  calculateCurvature,
  calculateResistance,
  calculateMetabolicCost,
  fold,
  crystallize,
} from './translation';

// Layer V: Proteins
export {
  registerProtein,
  promoteTocrystallized,
  markAsMisfolded,
  flagForDisposal,
  executeImmuneDisposal,
  getProtein,
  getAllcrystallizedProteins,
  getAllCandidateProteins,
  getAllMisfoldedProteins,
  getImmuneTargets,
  findProteinsByGene,
  findProteinsByOperator,
  getProteinStats,
} from './proteins';

// Layer VI: Regulation
export {
  injectCSN1,
  injectCSN2,
  injectCSN3,
  emitToWORM,
  requestGateAuthorization,
  requestATPBudget,
  triggerImmuneCascade,
  immuneScanProtein,
  getFeverLevel,
  validateE1,
  validateE2,
  executiveDecision,
} from './regulation';

// Layer VII: Navigation
export {
  addManifoldPoint,
  connectPoints,
  getManifoldPoint,
  computeCurvature,
  euclideanDistance,
  findGeodesic,
  initLorenz,
  lorenzStep,
  getLorenzState,
  isWithinAttractor,
  calculateH,
  isTruthAttractor,
  getTemporalVelocity,
} from './navigation';

// Layer VIII: Pipeline
export {
  helicase,
  ssb,
  primase,
  polymerase,
  proofreading,
  ligase,
  telomerase,
  executePipeline,
  getPipelineState,
} from './pipeline';
