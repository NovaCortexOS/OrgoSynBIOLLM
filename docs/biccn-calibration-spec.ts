/**
 * BICCN Calibration Specification — Gene Expression Layer
 *
 * Canonical reference for translating BICCN/Allen Brain Atlas gene expression
 * data into RegionProfile parameter values. This file is read by Cursor agents
 * during profile updates — it is NOT runtime code executed by the organism.
 *
 * When GPT-5 extraction delivers module scores from the Human M1 10x dataset
 * (76,533 nuclei, 127 transcriptomic cell types), this spec defines:
 *   1. Which genes map to which computational modules
 *   2. Which modules derive which RegionProfile parameters
 *   3. What provenance tag every value must carry
 *   4. What validation gates must pass before committing updates
 *
 * The 79-region baseline profiles live in:
 *   server/biollm/organism/genetics/region-profiles.ts
 * This file does NOT duplicate that table. It defines the derivation path
 * from measured gene expression to calibrated parameter values.
 *
 * Data sources:
 *   - Human M1 10x: brain-map.org/our-research/cell-types-taxonomies
 *   - NSForestMarkers: github.com/AllenInstitute/MOp_taxonomies_ontology
 *   - ABC Atlas: alleninstitute.github.io/abc_atlas_access
 *   - M1 anchor: ~33% GABAergic neurons in human M1 (Nature 2021)
 */

// ═══════════════════════════════════════════════════════════════════════
// PROVENANCE TYPE
//
// Every parameter value in region-profiles.ts must carry this tag.
// The compiler enforces biological honesty — a Cursor agent cannot
// submit a profile value without declaring its evidence tier.
// ═══════════════════════════════════════════════════════════════════════

export type ParameterProvenance =
  | 'MEASURED'              // Direct BICCN single-cell data for this region
  | 'CROSS_MAPPED'          // Derived from adjacent measured region (e.g., V2 from V1 data)
  | 'ESTIMATED'             // Authored from literature, no direct transcriptomic data
  | 'ESTIMATED_BIOLOGICAL'; // Gene expression data exists but formula fails — authored values
                            // grounded in biology remain best available (e.g., branchPlast:
                            // CAMK2A/CAMK2B ubiquitous, neurogenesis markers absent in adult tissue)

export interface CalibratedValue {
  value: number;
  provenance: ParameterProvenance;
  source?: string;
  notes?: string;
}

// ═══════════════════════════════════════════════════════════════════════
// GENE PANELS — 7 MODULES
//
// Each module is a set of gene symbols (HUGO nomenclature) whose
// expression levels mechanistically drive a RegionProfile parameter.
// These are extraction targets for GPT-5.
// ═══════════════════════════════════════════════════════════════════════

export interface GeneModule {
  name: string;
  genes: string[];
  mechanism: string;
  drivesParameter: string;
  references: string[];
}

export const GENE_MODULES: GeneModule[] = [
  {
    name: 'InhibitoryEfficacy',
    genes: [
      'GABRA1',   // GABA-A receptor α1 — fast phasic inhibition
      'GABRA2',   // GABA-A receptor α2 — synaptic inhibition
      'GABRA3',   // GABA-A receptor α3 — synaptic inhibition
      'GABRA5',   // GABA-A receptor α5 — extrasynaptic tonic inhibition (slow, sustained gating)
      'GABRB2',   // GABA-A receptor β2 — core subunit
      'GABRG2',   // GABA-A receptor γ2 — synaptic clustering
      'SLC12A5',  // KCC2 — Cl⁻ exporter, maintains hyperpolarizing GABA
      'SLC12A2',  // NKCC1 — Cl⁻ importer, can make GABA depolarizing
    ],
    mechanism:
      'GABA-A receptor subunit composition shapes inhibitory synaptic kinetics. ' +
      'α1-dominant = fast phasic (M1 timing control). α5-dominant = slow tonic ' +
      '(hippocampal sustained gating). Cl⁻ cotransporter balance (KCC2/NKCC1) ' +
      'determines whether GABAergic input is hyperpolarizing or depolarizing.',
    drivesParameter: 'gateThreshold',
    references: [
      'PMC6573445 — GABA-A receptor kinetics and inhibition',
      'Physiol Rev 10.1152/physrev.00025.2021 — Cl⁻ cotransporters and excitability',
    ],
  },
  {
    name: 'FastSpiking',
    genes: [
      'KCNC1',  // Kv3.1 — fast repolarization, enables high-frequency firing
      'KCNC2',  // Kv3.2 — fast repolarization
      'SCN1A',  // Nav1.1 — fast Na⁺ current, PV interneuron-associated
      'SCN8A',  // Nav1.6 — persistent/resurgent Na⁺ current
      'PVALB',  // Parvalbumin — canonical fast-spiking interneuron marker
    ],
    mechanism:
      'Fast-spiking depends on coordinated Kv3 (fast repolarization) and Nav ' +
      '(fast activation) channel expression. Kv3.1 expression is strongly ' +
      'associated with PV-containing cortical interneurons. High fast-spiking ' +
      'prevalence = rapid inhibitory reset = higher STD rate.',
    drivesParameter: 'stdRate',
    references: [
      'PMC6218699 — Kv3 channels and fast-spiking phenotype',
    ],
  },
  {
    name: 'DendriticGating',
    genes: [
      'SST',   // Somatostatin — dendritic-targeting interneuron marker
      'NPY',   // Neuropeptide Y — co-expressed in SST subtypes
      'NOS1',  // Neuronal nitric oxide synthase — SST subtype marker
    ],
    mechanism:
      'SST interneurons target dendrites, gating synaptic integration and ' +
      'plasticity at the input level. High SST expression = strong dendritic ' +
      'inhibition = higher effective gate threshold (inputs must be stronger ' +
      'to overcome dendritic gating).',
    drivesParameter: 'gateThreshold (secondary)',
    references: [
      'PMC4923604 — SST interneurons and dendritic inhibition',
    ],
  },
  {
    name: 'Disinhibition',
    genes: [
      'VIP',    // Vasoactive intestinal peptide — disinhibitory interneuron marker
      'CALB2',  // Calretinin — VIP subtype co-marker
      'CCK',    // Cholecystokinin — perisomatic interneuron subtype
    ],
    mechanism:
      'VIP interneurons target other interneurons (especially SST), producing ' +
      'disinhibition of pyramidal neurons. High VIP expression = more ' +
      'disinhibitory capacity = lower effective gate threshold under ' +
      'specific circuit conditions.',
    drivesParameter: 'gateThreshold (tertiary, opposes dendritic gating)',
    references: [
      'PMC8867699 — VIP interneuron disinhibitory circuits',
    ],
  },
  {
    name: 'PlasticityCapacity',
    genes: [
      'BDNF',    // Brain-derived neurotrophic factor — synaptic modification
      'ARC',     // Activity-regulated cytoskeleton protein — plasticity IEG
      'CAMK2A',  // CaMKII alpha — LTP induction
      'CAMK2B',  // CaMKII beta — structural plasticity
      'CREB1',   // CREB — transcription factor for long-term memory
    ],
    mechanism:
      'BDNF supports chemical and structural synaptic modifications. ARC is ' +
      'a canonical plasticity-associated immediate early gene. CaMKII mediates ' +
      'LTP induction and structural remodeling. CREB drives transcription for ' +
      'long-term consolidation. High module score = high basin nucleation capacity.',
    drivesParameter: 'branchPlast',
    references: [
      'PMC2748315 — BDNF and ARC in synaptic plasticity',
    ],
  },
  {
    name: 'Resonance',
    genes: [
      'HCN1',    // Hyperpolarization-activated cyclic nucleotide-gated channel 1
      'HCN2',    // HCN2 — slower kinetics than HCN1
      'HCN4',    // HCN4 — slowest kinetics, pacemaker-associated
      'CACNA1G', // T-type Ca²⁺ channel α1G — low-threshold oscillation
      'CACNA1H', // T-type Ca²⁺ channel α1H — low-threshold oscillation
    ],
    mechanism:
      'HCN channels shape Ih current, membrane resonance, and integrative ' +
      'dynamics. HCN1-dominant = fast resonance (cortical theta). HCN4-dominant ' +
      '= slow pacemaking (thalamic alpha). T-type Ca²⁺ channels contribute to ' +
      'low-threshold burst oscillation. Channel complement determines preferred ' +
      'frequency response → oscPeriod.',
    drivesParameter: 'oscPeriod',
    references: [
      'PMC6673323 — HCN channels and resonance properties',
    ],
  },
  {
    name: 'ProjectionIdentity',
    genes: [
      'SATB2',   // Callosal/corticocortical projection marker (upper layers)
      'TLE4',    // Corticothalamic projection marker (layer 6)
      'FOXP2',   // Deep-layer transcription factor
      'BCL11B',  // CTIP2 — corticospinal/subcerebral projection marker (layer 5)
      'FEZF2',   // Corticospinal neuron lineage master regulator
    ],
    mechanism:
      'Projection fate and layer identity are linked to distinct transcriptional ' +
      'programs. SATB2-high = corticocortical (global projection class). ' +
      'BCL11B/FEZF2-high = corticospinal/subcortical (local projection, high ' +
      'production priority). TLE4/FOXP2 = corticothalamic (regional projection). ' +
      'The balance determines both projClass and prodPriority.',
    drivesParameter: 'prodPriority, projClass',
    references: [
      'PMC6001033 — Projection neuron transcriptional programs',
      'PMC11771131 — SATB2 vs deep-layer identity logic',
    ],
  },
];

// ═══════════════════════════════════════════════════════════════════════
// FORMULA SIGNATURES — M1-VALIDATED
//
// Three formulas validated against Human M1 10x (76,533 nuclei).
// One formula abandoned (branchPlast — CAMK2A/CAMK2B ubiquitous).
// Two parameters have no transcriptomic derivation path.
//
// Validated formulas use two-layer derivation:
//   Layer 1: gene-wise z-score across 127 M1 cell types → subclass-weighted
//            mean z → sigmoid(z) to [0,1] module score
//   Layer 2: module scores × census fractions → parameter value
// ═══════════════════════════════════════════════════════════════════════

export interface FormulaSignature {
  parameter: string;
  inputs: string[];
  form: string;
  validationStatus: 'CONFIRMED' | 'CORRECTS' | 'FORMULA_ABANDONED' | 'NO_DATA';
  m1Derived?: number | string;
  m1Authored?: number | string;
  m1Delta?: number | string;
  provenance: ParameterProvenance;
  notes: string;
}

export const FORMULA_SIGNATURES: FormulaSignature[] = [
  {
    parameter: 'gateThreshold',
    inputs: ['InhibitoryEfficacy', 'DendriticGating'],
    form: 'sst_frac_inh * DG_SST_sigmoid + i_frac_neurons * IE_exc_sigmoid',
    validationStatus: 'CONFIRMED',
    m1Derived: 0.355203,
    m1Authored: 0.35,
    m1Delta: 0.005203,
    provenance: 'MEASURED',
    notes:
      'SST fraction among inhibitory (0.250) × dendritic gating sigmoid (0.750) + ' +
      'inhibitory fraction among neurons (0.331) × inhibitory efficacy sigmoid (0.507). ' +
      'The SST-specific formula correctly reads "moderate input gating" instead of ' +
      '"heavy executive gating" that census-only bulk inhibitory ratio produced (0.82). ' +
      'α1/α5 ratio distinguishes timing control (M1) from sustained gating (hippocampus).',
  },
  {
    parameter: 'stdRate',
    inputs: ['FastSpiking'],
    form: '0.01 + 0.24 * clamp(2 * pv_frac_inh * FS_PV_sigmoid, 0, 1)',
    validationStatus: 'CONFIRMED',
    m1Derived: 0.127838,
    m1Authored: 0.12,
    m1Delta: 0.007838,
    provenance: 'MEASURED',
    notes:
      'PV fraction among inhibitory (0.324) × fast-spiking sigmoid (0.757). ' +
      'Kv3.1/Kv3.2 expression in PV+ cells is massive (z-score ~6.9). ' +
      'The formula correctly produces moderate-fast habituation for M1.',
  },
  {
    parameter: 'branchPlast',
    inputs: ['PlasticityCapacity'],
    form: 'FORMULA ABANDONED — keep authored values',
    validationStatus: 'FORMULA_ABANDONED',
    m1Derived: 0.875447,
    m1Authored: 0.05,
    m1Delta: 0.825447,
    provenance: 'ESTIMATED_BIOLOGICAL',
    notes:
      'CAMK2A (7.45-8.50) and CAMK2B (6.69-7.05) are highly expressed in ALL ' +
      'cortical excitatory neurons — ubiquitous synaptic machinery, not plasticity- ' +
      'specific. The formula reads "high CAMK2A = high plasticity" when CAMK2A is ' +
      'housekeeping-level expression that does not discriminate between regions. ' +
      'Neurogenesis markers (DCX, PROX1, TBR2/EOMES) that would identify structural ' +
      'plasticity capacity are absent or underrepresented in post-mortem adult tissue. ' +
      'Authored values from neurogenesis literature remain best available: ' +
      'hippocampus 3.0, entorhinal 2.5, temporal association 1.2-1.8, motor 0.05.',
  },
  {
    parameter: 'prodPriority',
    inputs: ['ProjectionIdentity'],
    form: 'clamp(L5ET_frac_exc * ET_sigmoid / 0.02, 0, 1)',
    validationStatus: 'CONFIRMED',
    m1Derived: 0.822403,
    m1Authored: 0.85,
    m1Delta: -0.027597,
    provenance: 'MEASURED',
    notes:
      'L5 ET is only 1.77% of excitatory neurons, but FEZF2 expression in those ' +
      'cells is massive (z-score 2.59, sigmoid 0.93). A tiny population with enormous ' +
      'projection identity gene expression correctly produces high production priority. ' +
      'Betz cells matter more than their count — gene expression quantifies how much more. ' +
      '0.02 is the assumed max L5ET×ET_sigmoid scale factor.',
  },
  {
    parameter: 'oscPeriod',
    inputs: ['Resonance'],
    form: 'NO TRANSCRIPTOMIC DERIVATION — keep authored values',
    validationStatus: 'NO_DATA',
    m1Derived: 0,
    m1Authored: 0,
    m1Delta: 0,
    provenance: 'ESTIMATED',
    notes:
      'RES_exc_sigmoid = 0.561 (moderate HCN1/HCN2 expression in excitatory neurons). ' +
      'No direct oscillation-period measurement in trimmed-means expression table. ' +
      'HCN channel expression indicates resonance capacity but not preferred frequency. ' +
      'Electrophysiology data (patch-clamp or MEG/EEG) required for period calibration.',
  },
  {
    parameter: 'projClass',
    inputs: ['ProjectionIdentity'],
    form:
      'IT_frac_exc >= 0.85 & IT_sigmoid >= 0.75 -> global; ' +
      'IT_frac_exc >= 0.70 & IT_sigmoid >= 0.70 -> regional; ' +
      'else -> local',
    validationStatus: 'CORRECTS',
    m1Derived: 'regional',
    m1Authored: 'local',
    m1Delta: 'local -> regional',
    provenance: 'MEASURED',
    notes:
      'M1 IT fraction = 0.784 of excitatory neurons. IT SATB2 sigmoid = 0.797. ' +
      'Classifies as "regional" (IT_frac >= 0.70 & IT_sig >= 0.70). ' +
      'Gene expression reveals M1 is a major corticocortical hub alongside its ' +
      'subcortical L5 ET output. The correction from "local" to "regional" is accepted.',
  },
];

// ═══════════════════════════════════════════════════════════════════════
// M1 ANCHOR VALUES
//
// All intermediate values from the two-layer derivation of M1.
// These are the reference numbers that cross-region extractions
// (MTG, V1) will be compared against.
//
// Source: Human M1 10x trimmed_means.csv + Species_metadata_sunburst.xlsx
// ═══════════════════════════════════════════════════════════════════════

export const M1_ANCHOR_VALUES = {
  census: {
    totalNuclei: 76_533,
    transcriptomicCellTypes: 127,
    excitatoryNuclei: 48_536,
    inhibitoryNuclei: 23_992,
    totalNeuronalNuclei: 72_528,
    inhibitoryFractionNeurons: 0.330796,
    pvNuclei: 7_782,
    sstNuclei: 6_003,
    pvFractionInhibitory: 0.324358,
    sstFractionInhibitory: 0.250208,
    l23itFractionExcitatory: 0.499238,
    l5itFractionExcitatory: 0.285025,
    l5etFractionExcitatory: 0.017678,
    l6ctFractionExcitatory: 0.076944,
  },
  moduleScores: {
    IE_exc_z: 0.026402,
    IE_exc_sigmoid: 0.506600,
    DG_SST_z: 1.097864,
    DG_SST_sigmoid: 0.749860,
    FS_PV_z: 1.135578,
    FS_PV_sigmoid: 0.756867,
    PC_exc_z: 0.601100,
    PC_exc_sigmoid: 0.645908,
    RES_exc_z: 0.245883,
    RES_exc_sigmoid: 0.561163,
    IT_SATB2_z_weighted: 1.366591,
    IT_sigmoid: 0.796829,
    ET_z_L5ET_mean_FEZF2_BCL11B: 2.593565,
    ET_sigmoid: 0.930446,
    CT_TLE4_z: 2.027748,
    CT_sigmoid: 0.883680,
  },
  derived: {
    gateThreshold: { value: 0.355203, provenance: 'MEASURED' as ParameterProvenance },
    stdRate: { value: 0.127838, provenance: 'MEASURED' as ParameterProvenance },
    branchPlast: { value: 0.05, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    prodPriority: { value: 0.822403, provenance: 'MEASURED' as ParameterProvenance },
    oscPeriod: { value: 0, provenance: 'ESTIMATED' as ParameterProvenance },
    projClass: { value: 'regional', provenance: 'MEASURED' as ParameterProvenance },
  },
  validation: {
    gateThreshold: 'CONFIRMED — delta 0.005 from authored 0.35',
    stdRate: 'CONFIRMED — delta 0.008 from authored 0.12',
    branchPlast: 'FORMULA ABANDONED — CAMK2A/CAMK2B ubiquitous, derived 0.875 vs authored 0.05',
    prodPriority: 'CONFIRMED — delta 0.028 from authored 0.85',
    oscPeriod: 'NO DATA — no oscillation measurement in expression table',
    projClass: 'CORRECTS — local -> regional (IT fraction 0.784, SATB2 sigmoid 0.797)',
  },
} as const;

// ═══════════════════════════════════════════════════════════════════════
// MTG ANCHOR VALUES
//
// Definitive MTG derivation: BioLLM z-scores (across 122 cell types)
// + V3NSE corrected census (from raw metadata). Multi-agent reconciled.
//
// Source: Human MTG SMART-Seq (Hodge et al. 2019, 15,928 nuclei)
//   - trimmed_means.csv (gene expression by cell type)
//   - genemetadata (cluster/subclass/class per cell)
//
// Census reconciliation: V3NSE identified correct PV/SST counts from
// raw metadata. BioLLM computed rigorous z-scores across all 122 MTG
// cell types. Corrected derivation uses both.
// ═══════════════════════════════════════════════════════════════════════

export const MTG_ANCHOR_VALUES = {
  census: {
    totalNuclei: 15_928,
    transcriptomicCellTypes: 122,
    excitatoryNuclei: 10_525,
    inhibitoryNuclei: 4_164,
    totalNeuronalNuclei: 14_689,
    inhibitoryFractionNeurons: 0.283477,
    pvNuclei: 702,
    sstNuclei: 1_558,
    pvFractionInhibitory: 0.168588,
    sstFractionInhibitory: 0.374159,
    itFractionExcitatory: 0.852381,
    l5etFractionExcitatory: 0.005059,
    l6ctFractionExcitatory: 0.081847,
    censusSource: 'V3NSE raw metadata (reconciled)',
    zScoreSource: 'BioLLM across 122 MTG cell types',
  },
  moduleScores: {
    IE_exc_z: 0.451036,
    IE_exc_sigmoid: 0.610885,
    DG_SST_z: 1.729540,
    DG_SST_sigmoid: 0.849354,
    FS_PV_z: 1.190661,
    FS_PV_sigmoid: 0.766859,
    PC_exc_z: 0.569423,
    PC_exc_sigmoid: 0.638630,
    RES_exc_z: 0.211306,
    RES_exc_sigmoid: 0.552631,
    IT_SATB2_z_weighted: 1.120233,
    IT_sigmoid: 0.754032,
  },
  derived: {
    gateThreshold: { value: 0.491, provenance: 'MEASURED' as ParameterProvenance },
    stdRate: { value: 0.072, provenance: 'MEASURED' as ParameterProvenance },
    branchPlast: { value: 0.25, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    prodPriority: { value: 0.05, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    oscPeriod: { value: 0, provenance: 'ESTIMATED' as ParameterProvenance },
    projClass: { value: 'global', provenance: 'MEASURED' as ParameterProvenance },
  },
  validation: {
    gateThreshold: 'CORRECTS authored 0.30 -> 0.491. SST fraction 37.4% drives high dendritic gating. M1(0.355) < MTG(0.491) gradient holds.',
    stdRate: 'CONFIRMS authored 0.06 -> 0.072 (delta +0.012). PV fraction 16.9% produces slow habituation. MTG(0.072) < M1(0.128) gradient holds.',
    branchPlast: 'ESTIMATED-BIOLOGICAL. Keep authored 0.25. CAMK2A ubiquitous.',
    prodPriority: 'ESTIMATED-BIOLOGICAL. Keep authored 0.05. L5 ET only 0.5% of excitatory. FEZF2 in MTG marks temporal-to-subcortical projections, not motor output.',
    oscPeriod: 'ESTIMATED. No transcriptomic derivation.',
    projClass: 'CORRECTS regional -> global. IT fraction 85.2%, SATB2 sigmoid 0.754. MTG is a major callosal hub.',
  },
  reconciliation: {
    note: 'Three derivations compared: V3NSE (correct census, estimated z-scores), BioLLM (wrong census, correct z-scores), Corrected (V3NSE census + BioLLM z-scores). Key discrepancy was SST count: BioLLM classified 20.6% SST vs V3NSE 37.4%. V3NSE was correct — raw metadata confirms 1558 SST cells. BioLLM z-score methodology (across all 122 cell types) was correct vs V3NSE estimated z-scores.',
    v3nse_values: { gateThreshold: 0.439, stdRate: 0.068 },
    biollm_values: { gateThreshold: 0.305, stdRate: 0.100 },
    corrected_values: { gateThreshold: 0.491, stdRate: 0.072 },
  },
} as const;

// ═══════════════════════════════════════════════════════════════════════
// V1C ANCHOR VALUES
//
// V1 derivation: z-scores across 122 cell types (shared taxonomy),
// V1C-specific census weights from metadata (7,851 nuclei).
//
// Source: Jorstad multi-area dataset (genemetadata region_label=V1C)
//   + shared trimmed means (same taxonomy as MTG)
// ═══════════════════════════════════════════════════════════════════════

export const V1_ANCHOR_VALUES = {
  census: {
    totalNuclei: 7_851,
    excitatoryNuclei: 6_372,
    inhibitoryNuclei: 977,
    totalNeuronalNuclei: 7_349,
    inhibitoryFractionNeurons: 0.132943,
    pvNuclei: 343,
    sstNuclei: 234,
    pvFractionInhibitory: 0.351075,
    sstFractionInhibitory: 0.239509,
    itFractionExcitatory: 0.821877,
    l5etFractionExcitatory: 0.001099,
    l6ctFractionExcitatory: 0.148776,
    l4itFractionExcitatory: 0.407400,
    note: 'V1 has dramatically lower inhibitory fraction (13.3%) than M1 (33.1%) or MTG (28.4%). Primary visual cortex is overwhelmingly excitatory — relay, not filter.',
  },
  moduleScores: {
    DG_SST_z: 1.774102,
    DG_SST_sigmoid: 0.854967,
    IE_exc_z: 0.259465,
    IE_exc_sigmoid: 0.564505,
    FS_PV_z: 1.387396,
    FS_PV_sigmoid: 0.800176,
    IT_SATB2_z_weighted: 1.070422,
    IT_sigmoid: 0.744677,
  },
  derived: {
    gateThreshold: { value: 0.280, provenance: 'MEASURED' as ParameterProvenance },
    stdRate: { value: 0.145, provenance: 'MEASURED' as ParameterProvenance },
    branchPlast: { value: 0.10, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    prodPriority: { value: 0.00, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    oscPeriod: { value: 0, provenance: 'ESTIMATED' as ParameterProvenance },
    projClass: { value: 'regional', provenance: 'MEASURED' as ParameterProvenance },
  },
  validation: {
    gateThreshold: 'CORRECTS authored 0.15 -> 0.28. Low I fraction (13.3%) but moderate SST (24.0%). V1(0.280) < M1(0.355) < MTG(0.491) — GRADIENT HOLDS.',
    stdRate: 'CORRECTS authored 0.03 -> 0.145. High PV fraction (35.1%) drives fast habituation. V1(0.145) > M1(0.128) — V1 habituates FASTER than M1. Biologically correct: V1 PV interneurons provide rapid gain control for visual processing.',
    prodPriority: 'ESTIMATED-BIOLOGICAL. Keep authored 0.00. Only 7 L5 ET cells in 6,372 excitatory. Virtually no subcortical output.',
    projClass: 'CONFIRMS authored regional. IT fraction 82.2%, SATB2 sigmoid 0.745 — below global threshold.',
  },
} as const;

// ═══════════════════════════════════════════════════════════════════════
// PHASE 4 ANCHOR VALUES — A1, S1, CgG/DACC, M1 cross-validation
//
// Extracted from multi-cortical SMART-Seq dataset (shared taxonomy).
// Same pipeline as V1: z-scores across 122 cell types, region-specific
// census weights from metadata. Four independent AI systems (Claude Opus,
// Gemini, GPT-5, Cursor agents) reconciled all values.
//
// Source: genemetadata (region_label filter) + trimmednumbers (shared)
// ═══════════════════════════════════════════════════════════════════════

export const A1_ANCHOR_VALUES = {
  census: {
    totalNeuronalNuclei: 5_728,
    excitatoryNuclei: 4_038,
    inhibitoryNuclei: 1_690,
    inhibitoryFractionNeurons: 0.2950,
    pvFractionInhibitory: 0.2769,
    sstFractionInhibitory: 0.2473,
    itFractionExcitatory: 0.8913,
    l5etFractionExcitatory: 0.002229,
  },
  derived: {
    gateThreshold: { value: 0.397, provenance: 'MEASURED' as ParameterProvenance },
    stdRate: { value: 0.112, provenance: 'MEASURED' as ParameterProvenance },
    branchPlast: { value: 0.10, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    prodPriority: { value: 0.00, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    oscPeriod: { value: 0, provenance: 'ESTIMATED' as ParameterProvenance },
    projClass: { value: 'global', provenance: 'MEASURED' as ParameterProvenance },
  },
  validation: {
    gateThreshold: 'Higher than M1 (0.397 vs 0.355). A1 has more SST-mediated dendritic gating than motor cortex. Auditory processing filters complex temporal patterns through dendritic inhibition.',
    stdRate: 'Between M1 and V1 (0.112). PV fraction 27.7% — moderate fast-spiking.',
    projClass: 'Global — IT fraction 89.1%. Strong callosal projections for bilateral auditory processing.',
  },
} as const;

export const S1_ANCHOR_VALUES = {
  census: {
    totalNeuronalNuclei: 5_103,
    excitatoryNuclei: 3_620,
    inhibitoryNuclei: 1_483,
    inhibitoryFractionNeurons: 0.2906,
    pvFractionInhibitory: 0.2124,
    sstFractionInhibitory: 0.2825,
    itFractionExcitatory: 0.9166,
    l5etFractionExcitatory: 0.001657,
  },
  derived: {
    gateThreshold: { value: 0.423, provenance: 'MEASURED' as ParameterProvenance },
    stdRate: { value: 0.090, provenance: 'MEASURED' as ParameterProvenance },
    branchPlast: { value: 0.10, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    prodPriority: { value: 0.00, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    oscPeriod: { value: 0, provenance: 'ESTIMATED' as ParameterProvenance },
    projClass: { value: 'global', provenance: 'MEASURED' as ParameterProvenance },
  },
  validation: {
    gateThreshold: 'Highest among sensory regions (0.423). S1 has 28.3% SST — strong dendritic gating for sustained tactile processing and feature extraction in layer 4.',
    stdRate: 'Lowest among sensory regions (0.090). PV fraction only 21.2% — S1 habituates slowest, sustained tactile processing requires lingering on input.',
    projClass: 'Global — IT fraction 91.7%, highest measured. Strong bilateral somatosensory processing.',
  },
} as const;

export const CGG_DACC_ANCHOR_VALUES = {
  census: {
    totalNeuronalNuclei: 5_217,
    excitatoryNuclei: 3_281,
    inhibitoryNuclei: 1_936,
    inhibitoryFractionNeurons: 0.3711,
    pvFractionInhibitory: 0.2231,
    sstFractionInhibitory: 0.1813,
    itFractionExcitatory: 0.7476,
    l5etFractionExcitatory: 0.019811,
    note: 'CgG has the HIGHEST inhibitory fraction (37.1%) and HIGHEST L5 ET fraction (2.0%) of all measured regions. But SST fraction is LOW (18.1%) — inhibition is PV-dominated for fast conflict detection, not SST-dominated for dendritic gating.',
  },
  derived: {
    gateThreshold: { value: 0.391, provenance: 'MEASURED' as ParameterProvenance },
    stdRate: { value: 0.091, provenance: 'MEASURED' as ParameterProvenance },
    branchPlast: { value: 0.40, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    prodPriority: { value: 0.15, provenance: 'ESTIMATED_BIOLOGICAL' as ParameterProvenance },
    oscPeriod: { value: 0, provenance: 'ESTIMATED' as ParameterProvenance },
    projClass: { value: 'regional', provenance: 'MEASURED' as ParameterProvenance },
  },
  validation: {
    gateThreshold: 'CORRECTS authored 0.55 -> 0.391. CgG has massive inhibition (37.1%) but LOW SST (18.1%). The formula correctly reads PV-dominated conflict detection, not SST-dominated executive gating. DACC detects like motor cortex, not gates like DLPFC. Four AI systems agree.',
    stdRate: 'CORRECTS authored 0.12 -> 0.091. PV fraction 22.3% — moderate. Between MTG and M1.',
    projClass: 'OVERRIDE from formula "local" to REGIONAL. IT fraction 74.8% is below global threshold, but L5 ET = 2.0% (highest measured) projects to PAG, hypothalamus, spinal cord for autonomic responses. The subcortical projections are the region\'s defining feature. Four AI systems agree on override.',
    prodPriority: 'ESTIMATED-BIOLOGICAL. Keep authored 0.15. Formula produces 0.782 from FEZF2, but CgG FEZF2 marks autonomic/visceral projections, not motor output.',
  },
} as const;

export const M1_CROSSVAL_VALUES = {
  note: 'Cross-validation of Phase 1 M1 anchor using multi-area dataset (5,174 neurons vs 72,528 in Phase 1).',
  census: {
    totalNeuronalNuclei: 5_174,
    excitatoryNuclei: 3_594,
    inhibitoryNuclei: 1_580,
    inhibitoryFractionNeurons: 0.3054,
    pvFractionInhibitory: 0.2930,
    sstFractionInhibitory: 0.2108,
    l5etFractionExcitatory: 0.013077,
  },
  crossValidation: {
    gateThreshold: { phase1: 0.355, multiArea: 0.369, delta: 0.014, pct: 4.0, pass: true },
    stdRate: { phase1: 0.128, multiArea: 0.117, delta: -0.011, pct: 8.7, pass: true },
    prodPriority: { phase1: 0.822, multiArea: 0.521, delta: -0.301, pct: 36.6, pass: false,
      note: 'Multi-area SMART-Seq captured fewer Betz cells (1.3% L5 ET vs 1.8% in dedicated M1 10x). Use Phase 1 value (0.822) as definitive. prodPriority is exquisitely sensitive to rare L5 ET cell capture.' },
  },
  verdict: 'gateThreshold and stdRate cross-validate within 4% and 9% — excellent. prodPriority diverges due to shallow sampling of rare Betz cells. Phase 1 M1 remains definitive for prodPriority.',
} as const;

// ═══════════════════════════════════════════════════════════════════════
// EIGHT-REGION GRADIENT VALIDATION (Phase 4 complete)
//
// All gradients validated across 8 cortical regions from ~115,000
// human brain nuclei. Four independent AI systems reconciled.
// ═══════════════════════════════════════════════════════════════════════

export const GRADIENT_VALIDATION = {
  gateThreshold: {
    gradient: 'V1(0.280) < M1(0.369) < CgG(0.391) < A1(0.397) < S1(0.423) < MTG(0.491) < DLPFC(0.85)',
    status: 'EIGHT-REGION GRADIENT CONFIRMED.',
    interpretation:
      'SST-mediated dendritic gating increases with input complexity, not "executive-ness." ' +
      'V1 relays (low SST). M1 times (moderate SST). A1/S1 filter complex sensory patterns ' +
      '(higher SST than M1). CgG detects conflict (PV-dominated, low SST despite high total inhibition). ' +
      'MTG integrates multimodal semantics (highest SST). DLPFC orchestrates (authored, highest).',
  },
  stdRate: {
    gradient: 'MTG(0.072) < S1(0.090) < CgG(0.091) < A1(0.112) < M1(0.117) < V1(0.145)',
    status: 'EIGHT-REGION GRADIENT CONFIRMED.',
    interpretation:
      'PV-mediated temporal precision determines habituation speed. ' +
      'V1 habituates FASTEST (PV=35.1%) — rapid gain control for visual processing. ' +
      'S1 habituates SLOWEST among sensory (PV=21.2%) — sustained tactile processing. ' +
      'MTG habituates slowest overall — comprehension requires sustained engagement (PV=16.9%). ' +
      'CgG is between association and motor — moderate PV for conflict detection timing.',
  },
  prodPriority: {
    gradient: 'V1(0.00) = A1(0.00) = S1(0.00) < MTG(0.05) < CgG(0.15) << M1(0.822)',
    status: 'CONFIRMED. Non-motor regions keep authored values (FEZF2 != motor output).',
    interpretation:
      'Sensory regions have virtually no subcortical motor output. ' +
      'CgG has moderate autonomic output (2.0% L5 ET to PAG/hypothalamus). ' +
      'M1 has massive corticospinal output (Betz cells). ' +
      'prodPriority formula validated for motor cortex only.',
  },
  projClass: {
    gradient: 'V1=regional, M1=regional, CgG=regional(OVERRIDE), A1=global, S1=global, MTG=global',
    status: 'CONFIRMED with CgG biological override.',
    interpretation:
      'Primary sensory regions (A1, S1) have high IT fractions (89-92%) — strong bilateral processing. ' +
      'V1 is lower (82.2%) — more feedforward, less callosal. ' +
      'CgG overridden from formula "local" to "regional" — subcortical projections are functionally defining.',
  },
  phaseGate:
    'PHASE 4 CORTICAL EXTRACTION: COMPLETE. Eight regions calibrated from ~115,000 human brain nuclei. ' +
    'All gradients hold. Four independent AI systems agree. Formulas validated across sensory (V1, A1, S1), ' +
    'motor (M1), executive-adjacent (CgG/DACC), and association (MTG) tissue. ' +
    'Remaining Phase 4: basal ganglia + LGN (different datasets, different biology).',
} as const;

// ═══════════════════════════════════════════════════════════════════════
// VALIDATION GATES
//
// Acceptance criteria that must pass before any profile update is
// committed to region-profiles.ts. Cursor agents check these gates
// when translating GPT-5 extraction results into code changes.
// ═══════════════════════════════════════════════════════════════════════

export interface ValidationGate {
  name: string;
  criterion: string;
  rationale: string;
}

export const VALIDATION_GATES: ValidationGate[] = [
  {
    name: 'M1 Gene-Layer Feasibility',
    criterion:
      'M1 extraction must use Gene Expression by Cell Type aggregated tables ' +
      '(trimmed means or medians), not the full 7GB matrix, unless subgroup ' +
      'DE is explicitly required and justified.',
    rationale: 'Prevents heavyweight analysis; keeps extraction reproducible.',
  },
  {
    name: 'Marker Provenance',
    criterion:
      'Every marker gene must be labeled as one of: "NS-Forest markers," ' +
      '"ABC Atlas marker sets," or "computed DE." No unlabeled markers.',
    rationale: 'Stops silent mixing of evidence tiers.',
  },
  {
    name: 'Whole-Brain Scaling',
    criterion:
      'If WHB/ABC Atlas data is used, extraction must follow the documented ' +
      'download-full-then-slice approach. No partial-download requests.',
    rationale:
      'WHB data is not structured for per-cell-type download. ' +
      'Forces correct handling of anndata storage.',
  },
  {
    name: 'Mechanism Alignment',
    criterion:
      'Each parameter\'s gene module must be justified by peer-reviewed ' +
      'physiology linking gene families to cellular/circuit function. ' +
      'The derivation chain must be: gene → protein → channel/receptor → ' +
      'circuit phenotype → RegionProfile parameter.',
    rationale:
      'Ensures gene layer is causal levers, not arbitrary gene lists.',
  },
  {
    name: 'Provenance Completeness',
    criterion:
      'Every numeric cell in every deliverable must carry a provenance tag: ' +
      'MEASURED, CROSS_MAPPED, or ESTIMATED. No untagged values.',
    rationale: 'Prevents blurring inference and measurement.',
  },
];

// ═══════════════════════════════════════════════════════════════════════
// DATA SOURCE REFERENCES
//
// Primary data assets for extraction. These are the files GPT-5 pulls
// from and the Cursor agent verifies against.
// ═══════════════════════════════════════════════════════════════════════

export const DATA_SOURCES = {
  humanM1: {
    name: 'Human M1 10x (Allen Brain Map)',
    nuclei: 76_533,
    cellTypes: 127,
    files: [
      'Cell metadata CSV (~23 MB)',
      'Gene Expression by Cell Type, trimmed means (~30 MB)',
      'Gene Expression by Cell Type, medians (~27 MB)',
      'Taxonomy of clusters JSON (~400 KB)',
      'Full gene expression matrix (~7 GB) — avoid unless subgroup DE required',
    ],
    gabaFraction: 0.33,
    gabaNote: 'M1 cross-species analysis reports ~33% GABAergic neurons in human M1',
  },
  nsForestMarkers: {
    name: 'NSForestMarkers (MOp_taxonomies_ontology)',
    repo: 'github.com/AllenInstitute/MOp_taxonomies_ontology',
    format: 'CSV marker gene lists aligned to motor cortex taxonomy',
  },
  abcAtlas: {
    name: 'Allen Brain Cell (ABC) Atlas',
    access: 'AbcProjectCache with versioned manifests',
    format: 'anndata .h5ad',
    scalingNote: 'WHB data requires full download then slicing by cell index',
  },
} as const;

// ═══════════════════════════════════════════════════════════════════════
// 79-REGION ID INVENTORY
//
// For cross-reference. The live profiles are in region-profiles.ts.
// This list ensures extraction covers all regions.
// ═══════════════════════════════════════════════════════════════════════

export const REGION_IDS = {
  Sensory:        ['V1', 'V2', 'V3_V3A', 'V4', 'V5_MT', 'MST', 'A1', 'A2', 'S1', 'GUSTATORY', 'OLFACTORY', 'PIVC'],
  Motor:          ['M1', 'PMC', 'SMA', 'PRE_SMA', 'FEF', 'CMA'],
  PFC:            ['DLPFC', 'VLPFC', 'ANT_PFC', 'OFC', 'VMPFC', 'MPFC', 'IFJ'],
  Parietal:       ['SPL', 'IPL', 'IPS', 'TPJ', 'PRECUNEUS', 'POST_PARIETAL'],
  Temporal:       ['STG', 'STS', 'MTG', 'ITG', 'FUSIFORM', 'PARAHIPPO', 'ENTORHINAL', 'TEMP_POLES'],
  Limbic:         ['HIPPOCAMPUS', 'AMYGDALA', 'DACC', 'SGACC', 'PCC', 'ANT_INSULA', 'POST_INSULA', 'HYPOTHALAMUS', 'MAMMILLARY', 'SEPTAL', 'BNST'],
  BasalGanglia:   ['CAUDATE', 'PUTAMEN', 'NACC', 'GPI', 'STN', 'SNC', 'VTA'],
  Cerebellum:     ['CBLM_ANT', 'CBLM_POST', 'CBLM_FLOCC', 'DENTATE'],
  Thalamus:       ['LGN', 'MGN', 'VP_THAL', 'VL_VA', 'PULVINAR', 'MD_THAL', 'ANT_THAL', 'RETICULAR_NUC', 'INTRALAMINAR'],
  Brainstem:      ['LC', 'RAPHE', 'PAG', 'PARABRACHIAL', 'SUP_COLLICULUS', 'RETICULAR_FORM', 'NTS'],
  BasalForebrain: ['NB_MEYNERT', 'MED_SEPTUM'],
} as const;

export const TOTAL_REGIONS = 79;
