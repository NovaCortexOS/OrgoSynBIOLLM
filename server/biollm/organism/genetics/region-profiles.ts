/**
 * Region Profiles — Cytoarchitectonic Differentiation Layer (Layer 2.5)
 *
 * Each of the 79 connectome regions gets a computational character derived
 * from neuroscience. Same genome, same prediction buffer, same gate formula.
 * Six parameters change HOW each region uses those mechanisms — the way
 * different tissue types use the same DNA differently.
 *
 * Profiles are frozen constants. They don't learn. They're anatomy.
 * Memory: 79 entries, ~5KB. One Map lookup per region per tick.
 */

/**
 * Evidence tier for each parameter value.
 * See docs/biccn-calibration-spec.ts for full provenance definitions.
 */
export type ParameterProvenance =
  | 'MEASURED'
  | 'CROSS_MAPPED'
  | 'ESTIMATED'
  | 'ESTIMATED_BIOLOGICAL';

export interface RegionProfile {
  regionId: string;
  regionName: string;
  system: string;
  /** Min prediction error (RMS) to activate. 0.0-1.0. */
  gateThreshold: number;
  /** Habituation speed multiplier. 0.01-0.25. */
  stdRate: number;
  /** Basin nucleation probability multiplier. 0.0-3.0. */
  branchingPlasticity: number;
  /** Contribution to speech/action termination signal. 0.0-1.0. */
  productionPriority: number;
  /** Ticks per intrinsic rhythm cycle. 0 = no oscillation. */
  oscillatorPeriod: number;
  /** Spatial reach of this region's output. */
  projectionClass: 'local' | 'regional' | 'global';
  /** Evidence tier for this profile's values. Added for BICCN calibration tracking. */
  provenance?: ParameterProvenance;
}

/**
 * Threshold scale factor: authored thresholds are in the 0.10-0.90 range
 * (readable, matches neuroscience literature). Actual prediction error RMS
 * from the basin activation pipeline lives in the 0.001-0.05 range.
 * Scale at construction time to match the signal.
 *
 * BioLLM: 0.05 (12K prediction updates, error range 0.001-0.048)
 * V3NSE uses ~0.18 (345K updates, richer error landscape)
 */
const THRESHOLD_SCALE = 0.05;

function p(
  regionId: string, regionName: string, system: string,
  gateThreshold: number, stdRate: number, branchingPlasticity: number,
  productionPriority: number, oscillatorPeriod: number,
  projectionClass: 'local' | 'regional' | 'global',
): RegionProfile {
  return { regionId, regionName, system, gateThreshold: gateThreshold * THRESHOLD_SCALE, stdRate, branchingPlasticity, productionPriority, oscillatorPeriod, projectionClass };
}

// ═══════════════════════════════════════════════════════════════════════
// ALL 79 REGION PROFILES
// ═══════════════════════════════════════════════════════════════════════

const PROFILES: RegionProfile[] = [
  // SENSORY (12) — MEASURED: V1, A1, S1. CROSS-MAPPED: rest from nearest anchor.
  p('V1',        'Primary Visual Cortex (V1)',  'Sensory', 0.28, 0.14, 0.10, 0.00, 0,  'regional'),  // MEASURED
  p('V2',        'V2',                          'Sensory', 0.30, 0.14, 0.10, 0.00, 0,  'regional'),  // CROSS-MAPPED from V1
  p('V3_V3A',    'V3/V3A',                      'Sensory', 0.32, 0.13, 0.12, 0.00, 0,  'regional'),  // CROSS-MAPPED from V1
  p('V4',        'V4 (Color/Form)',              'Sensory', 0.32, 0.13, 0.12, 0.00, 0,  'regional'),  // CROSS-MAPPED from V1
  p('V5_MT',     'V5/MT (Motion)',               'Sensory', 0.34, 0.12, 0.15, 0.00, 0,  'regional'),  // CROSS-MAPPED from V1
  p('MST',       'MST (Optic Flow)',             'Sensory', 0.36, 0.11, 0.15, 0.00, 0,  'regional'),  // CROSS-MAPPED from V1
  p('A1',        'Primary Auditory (A1)',        'Sensory', 0.40, 0.11, 0.10, 0.00, 0,  'global'),    // MEASURED
  p('A2',        'Secondary Auditory',           'Sensory', 0.41, 0.11, 0.12, 0.00, 0,  'regional'),  // CROSS-MAPPED from A1
  p('S1',        'Primary Somatosensory (S1)',   'Sensory', 0.42, 0.09, 0.10, 0.00, 0,  'global'),    // MEASURED
  p('GUSTATORY', 'Primary Gustatory',            'Sensory', 0.40, 0.10, 0.15, 0.00, 0,  'regional'),  // CROSS-MAPPED from S1
  p('OLFACTORY', 'Primary Olfactory',            'Sensory', 0.35, 0.10, 0.20, 0.00, 0,  'regional'),  // CROSS-MAPPED from S1
  p('PIVC',      'Primary Vestibular (PIVC)',    'Sensory', 0.40, 0.10, 0.10, 0.00, 0,  'regional'),  // CROSS-MAPPED from S1

  // MOTOR (6) — MEASURED: M1. CROSS-MAPPED: rest from M1.
  p('M1',       'Primary Motor (M1)',       'Motor', 0.35, 0.13, 0.05, 0.82, 0, 'regional'),  // MEASURED (Phase 1)
  p('PMC',      'Premotor (PMC)',           'Motor', 0.38, 0.12, 0.08, 0.65, 0, 'local'),     // CROSS-MAPPED from M1
  p('SMA',      'SMA',                      'Motor', 0.40, 0.12, 0.05, 0.75, 0, 'local'),     // CROSS-MAPPED from M1
  p('PRE_SMA',  'Pre-SMA',                  'Motor', 0.45, 0.14, 0.10, 0.70, 0, 'regional'),  // CROSS-MAPPED from M1
  p('FEF',      'Frontal Eye Fields (FEF)', 'Motor', 0.40, 0.12, 0.08, 0.20, 0, 'regional'),  // CROSS-MAPPED from M1
  p('CMA',      'Cingulate Motor Areas',    'Motor', 0.38, 0.12, 0.10, 0.50, 0, 'regional'),  // CROSS-MAPPED from M1+CgG

  // PFC (7) — ALL ESTIMATED (authored). No measured prefrontal data.
  p('DLPFC',   'dlPFC',                          'PFC', 0.85, 0.18, 0.35, 0.10, 0, 'global'),  // ESTIMATED
  p('VLPFC',   'vlPFC / Broca\'s',               'PFC', 0.78, 0.16, 0.35, 0.85, 0, 'global'),  // ESTIMATED
  p('ANT_PFC', 'Anterior PFC / Frontopolar',     'PFC', 0.90, 0.20, 0.30, 0.05, 0, 'global'),  // ESTIMATED
  p('OFC',     'Orbitofrontal (OFC)',             'PFC', 0.70, 0.14, 0.45, 0.10, 0, 'global'),  // ESTIMATED
  p('VMPFC',   'vmPFC',                           'PFC', 0.72, 0.14, 0.50, 0.15, 0, 'global'),  // ESTIMATED
  p('MPFC',    'mPFC',                             'PFC', 0.75, 0.15, 0.45, 0.10, 0, 'global'),  // ESTIMATED
  p('IFJ',     'Inferior Frontal Junction',        'PFC', 0.80, 0.17, 0.30, 0.10, 0, 'global'),  // ESTIMATED

  // PARIETAL (6) — ALL ESTIMATED (authored). No measured parietal data.
  p('SPL',           'Superior Parietal (SPL)',     'Parietal', 0.42, 0.08, 0.40, 0.05, 0, 'regional'),  // ESTIMATED
  p('IPL',           'Inferior Parietal (IPL)',     'Parietal', 0.45, 0.09, 1.00, 0.05, 0, 'regional'),  // ESTIMATED
  p('IPS',           'Intraparietal Sulcus (IPS)',  'Parietal', 0.48, 0.10, 0.50, 0.10, 0, 'regional'),  // ESTIMATED
  p('TPJ',           'TPJ',                         'Parietal', 0.45, 0.10, 1.80, 0.00, 0, 'regional'),  // ESTIMATED
  p('PRECUNEUS',     'Precuneus',                   'Parietal', 0.50, 0.10, 0.60, 0.05, 0, 'regional'),  // ESTIMATED
  p('POST_PARIETAL', 'Posterior Parietal (broad)',   'Parietal', 0.44, 0.09, 0.50, 0.05, 0, 'regional'),  // ESTIMATED

  // TEMPORAL (8) — MEASURED: MTG. CROSS-MAPPED: rest from MTG/A1 blend.
  p('STG',        'STG / Wernicke\'s',       'Temporal', 0.42, 0.09, 1.00, 0.15, 0,  'regional'),  // CROSS-MAPPED from A1+MTG
  p('STS',        'STS (Social Perception)', 'Temporal', 0.47, 0.08, 1.50, 0.00, 0,  'regional'),  // CROSS-MAPPED from MTG
  p('MTG',        'Middle Temporal (MTG)',    'Temporal', 0.49, 0.07, 1.50, 0.05, 0,  'global'),    // MEASURED (reconciled)
  p('ITG',        'Inferior Temporal (ITG)',  'Temporal', 0.44, 0.08, 1.20, 0.00, 0,  'regional'),  // CROSS-MAPPED from MTG+V1
  p('FUSIFORM',   'Fusiform Gyrus (FFA/VWFA)','Temporal', 0.42, 0.09, 1.20, 0.00, 0,  'regional'),  // CROSS-MAPPED from MTG+V1
  p('PARAHIPPO',  'Parahippocampal Gyrus',   'Temporal', 0.46, 0.08, 2.00, 0.00, 0,  'regional'),  // CROSS-MAPPED from MTG
  p('ENTORHINAL', 'Entorhinal Cortex',       'Temporal', 0.44, 0.09, 2.50, 0.00, 10, 'regional'),  // CROSS-MAPPED from MTG
  p('TEMP_POLES', 'Temporal Poles',           'Temporal', 0.48, 0.08, 1.50, 0.00, 0,  'regional'),  // CROSS-MAPPED from MTG

  // LIMBIC (11) — MEASURED: DACC. CROSS-MAPPED: SGACC/PCC/ANT_INSULA/POST_INSULA. ESTIMATED: rest.
  p('HIPPOCAMPUS',  'Hippocampus',        'Limbic', 0.40, 0.10, 3.00, 0.00, 10, 'regional'),  // ESTIMATED-BIO
  p('AMYGDALA',     'Amygdala',           'Limbic', 0.25, 0.06, 0.80, 0.10, 0,  'regional'),  // ESTIMATED
  p('DACC',         'dACC',               'Limbic', 0.39, 0.09, 0.50, 0.15, 0,  'regional'),  // MEASURED (CgG, override to regional)
  p('SGACC',        'sgACC (Area 25)',    'Limbic', 0.35, 0.09, 0.40, 0.05, 0,  'regional'),  // CROSS-MAPPED from CgG
  p('PCC',          'PCC',                'Limbic', 0.42, 0.09, 0.55, 0.05, 0,  'regional'),  // CROSS-MAPPED from CgG+MTG
  p('ANT_INSULA',   'Anterior Insula',    'Limbic', 0.42, 0.10, 0.50, 0.10, 0,  'global'),    // CROSS-MAPPED from CgG
  p('POST_INSULA',  'Posterior Insula',   'Limbic', 0.38, 0.09, 0.35, 0.05, 0,  'regional'),  // CROSS-MAPPED from S1+CgG
  p('HYPOTHALAMUS', 'Hypothalamus',       'Limbic', 0.22, 0.04, 0.15, 0.05, 0,  'local'),     // ESTIMATED
  p('MAMMILLARY',   'Mammillary Bodies',  'Limbic', 0.30, 0.06, 0.80, 0.00, 10, 'regional'),  // ESTIMATED
  p('SEPTAL',       'Septal Nuclei',      'Limbic', 0.28, 0.05, 0.30, 0.00, 0,  'local'),     // ESTIMATED
  p('BNST',         'BNST',               'Limbic', 0.35, 0.07, 0.30, 0.00, 0,  'local'),     // ESTIMATED

  // BASAL GANGLIA (7) — Tonic inhibition, action selection via disinhibition
  p('CAUDATE', 'Caudate Nucleus',         'Basal Ganglia', 0.58, 0.12, 0.20, 0.25, 0, 'regional'),
  p('PUTAMEN', 'Putamen',                 'Basal Ganglia', 0.55, 0.10, 0.15, 0.40, 0, 'regional'),
  p('NACC',    'Nucleus Accumbens',       'Basal Ganglia', 0.35, 0.08, 0.45, 0.05, 0, 'regional'),
  p('GPI',     'Globus Pallidus (GPi)',   'Basal Ganglia', 0.62, 0.14, 0.08, 0.30, 0, 'local'),
  p('STN',     'Subthalamic Nucleus',     'Basal Ganglia', 0.58, 0.12, 0.10, 0.20, 0, 'local'),
  p('SNC',     'Substantia Nigra (SNc)',  'Basal Ganglia', 0.40, 0.08, 0.10, 0.05, 0, 'regional'),
  p('VTA',     'VTA',                      'Basal Ganglia', 0.30, 0.06, 0.15, 0.05, 0, 'global'),

  // CEREBELLUM (4) — Timing, coordination, oscillatorPeriod=8
  p('CBLM_ANT',  'Anterior Lobe (I-V)',       'Cerebellum', 0.25, 0.06, 0.15, 0.30, 8, 'local'),
  p('CBLM_POST', 'Posterior Lobe (VI-IX)',     'Cerebellum', 0.40, 0.08, 0.25, 0.15, 8, 'regional'),
  p('CBLM_FLOCC','Flocculonodular (X)',        'Cerebellum', 0.20, 0.04, 0.10, 0.05, 8, 'local'),
  p('DENTATE',   'Dentate Nucleus (ventral)',  'Cerebellum', 0.42, 0.09, 0.20, 0.15, 8, 'regional'),

  // THALAMUS (9) — Relay stations, oscillatorPeriod=12 (alpha rhythm)
  p('LGN',           'LGN (Visual relay)',         'Thalamus', 0.12, 0.03, 0.05, 0.00, 12, 'local'),
  p('MGN',           'MGN (Auditory relay)',        'Thalamus', 0.12, 0.03, 0.05, 0.00, 12, 'local'),
  p('VP_THAL',       'VP (Somatosensory relay)',    'Thalamus', 0.14, 0.03, 0.05, 0.00, 12, 'local'),
  p('VL_VA',         'VL/VA (Motor relay)',          'Thalamus', 0.18, 0.04, 0.05, 0.15, 12, 'local'),
  p('PULVINAR',      'Pulvinar',                     'Thalamus', 0.25, 0.05, 0.10, 0.00, 12, 'regional'),
  p('MD_THAL',       'Mediodorsal (MD)',             'Thalamus', 0.30, 0.06, 0.10, 0.00, 12, 'regional'),
  p('ANT_THAL',      'Anterior Thalamic Nuclei',    'Thalamus', 0.22, 0.04, 0.10, 0.00, 12, 'regional'),
  p('RETICULAR_NUC', 'Reticular Nucleus',           'Thalamus', 0.20, 0.05, 0.05, 0.00, 12, 'regional'),
  p('INTRALAMINAR',  'Intralaminar Nuclei',          'Thalamus', 0.18, 0.04, 0.05, 0.00, 15, 'regional'),

  // BRAINSTEM (7) — Neuromodulatory, always active, global broadcast
  p('LC',              'Locus Coeruleus',       'Brainstem', 0.10, 0.02, 0.00, 0.00, 0, 'global'),
  p('RAPHE',           'Raphe Nuclei',          'Brainstem', 0.10, 0.02, 0.00, 0.00, 0, 'global'),
  p('PAG',             'PAG',                    'Brainstem', 0.18, 0.04, 0.05, 0.05, 0, 'local'),
  p('PARABRACHIAL',    'Parabrachial Nucleus',  'Brainstem', 0.15, 0.03, 0.05, 0.00, 0, 'regional'),
  p('SUP_COLLICULUS',  'Superior Colliculus',   'Brainstem', 0.20, 0.04, 0.10, 0.10, 0, 'regional'),
  p('RETICULAR_FORM',  'Reticular Formation',  'Brainstem', 0.10, 0.02, 0.00, 0.00, 0, 'global'),
  p('NTS',             'NTS (Vagus relay)',     'Brainstem', 0.12, 0.03, 0.05, 0.00, 0, 'regional'),

  // BASAL FOREBRAIN (2) — Cholinergic modulation
  p('NB_MEYNERT', 'Nucleus Basalis of Meynert',       'Basal Forebrain', 0.18, 0.03, 0.05, 0.00, 0,  'global'),
  p('MED_SEPTUM', 'Medial Septum / Diagonal Band',    'Basal Forebrain', 0.20, 0.04, 0.10, 0.00, 10, 'regional'),
];

// ═══════════════════════════════════════════════════════════════════════
// INDEX + ACCESSORS
// ═══════════════════════════════════════════════════════════════════════

export const REGION_PROFILES: Map<string, RegionProfile> = new Map(
  PROFILES.map(p => [p.regionId, p]),
);

const DEFAULT_PROFILE: RegionProfile = {
  regionId: 'UNKNOWN', regionName: 'Unknown Region', system: 'Unknown',
  gateThreshold: 0.30, stdRate: 0.08, branchingPlasticity: 0.20,
  productionPriority: 0.00, oscillatorPeriod: 0, projectionClass: 'regional',
};

export function getRegionProfile(regionId: string): RegionProfile {
  return REGION_PROFILES.get(regionId) ?? DEFAULT_PROFILE;
}

/**
 * Sinusoidal modulation for oscillating regions.
 * Returns [0.5, 1.5] for regions with oscillatorPeriod > 0, 1.0 otherwise.
 */
export function oscillatorModulation(profile: RegionProfile, tick: number): number {
  if (profile.oscillatorPeriod <= 0) return 1.0;
  return 0.5 + 0.5 * Math.sin((2 * Math.PI * tick) / profile.oscillatorPeriod);
}

/**
 * Weighted sum of activation magnitude * productionPriority across all regions.
 * Rises when speech/motor production regions (vlPFC, M1, SMA) are active.
 */
export function computeProductionSignal(
  activationMagnitudes: Float32Array,
  regionIds: string[],
): number {
  let signal = 0;
  for (let r = 0; r < regionIds.length; r++) {
    const profile = getRegionProfile(regionIds[r]);
    signal += activationMagnitudes[r] * profile.productionPriority;
  }
  return signal;
}
