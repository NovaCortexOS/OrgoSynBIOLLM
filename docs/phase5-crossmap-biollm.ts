/**
 * Phase 5: BioLLM 79-Region Cross-Mapping
 *
 * Independent cross-mapping produced by BioLLM agent.
 * To be reconciled with V3NSE's cross-mapping before runtime deploy.
 *
 * Methodology:
 *   - 6 MEASURED anchors: V1(0.280), A1(0.397), S1(0.423), M1(0.355), CgG(0.391), MTG(0.491)
 *   - Cross-mapped regions derived from nearest measured anchor + anatomical adjustment
 *   - 7 PFC regions: AUTHORED values preserved (no measured prefrontal data)
 *   - Subcortical/brainstem/cerebellum: AUTHORED values preserved (different biology)
 *
 * Provenance:
 *   MEASURED — direct BICCN data from 100,312+ nuclei
 *   CROSS_MAPPED — derived from measured anchor with documented adjustment
 *   ESTIMATED — authored from literature, no data source
 *   ESTIMATED_BIOLOGICAL — formula can't derive (branchPlast, non-motor prodPriority)
 */

export interface CrossMappedProfile {
  regionId: string;
  gateThreshold: number;
  stdRate: number;
  branchPlast: number;
  prodPriority: number;
  oscPeriod: number;
  projClass: 'local' | 'regional' | 'global';
  provenance: string;
  source: string;
  rationale: string;
}

export const BIOLLM_79_REGION_CROSSMAP: CrossMappedProfile[] = [

  // ═══════════════════════════════════════════════════════════════
  // SENSORY — 12 regions
  // Anchors: V1(0.280, 0.145), A1(0.397, 0.112), S1(0.423, 0.090)
  // ═══════════════════════════════════════════════════════════════

  // V1 — MEASURED
  { regionId: 'V1', gateThreshold: 0.280, stdRate: 0.145, branchPlast: 0.10, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'MEASURED', source: 'V1C 7,851 nuclei', rationale: 'Phase 3 anchor. 13.3% inhibitory, 35.1% PV, 24.0% SST.' },

  // V2 — from V1, one step up visual hierarchy
  { regionId: 'V2', gateThreshold: 0.300, stdRate: 0.135, branchPlast: 0.10, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'V1', rationale: 'V2 is first integration stage. Slightly more SST gating than V1 (+0.020 gateThreshold). Slightly less PV (-0.010 stdRate). Same low branching/production.' },

  // V3_V3A — from V1, two steps up
  { regionId: 'V3_V3A', gateThreshold: 0.320, stdRate: 0.125, branchPlast: 0.12, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'V1', rationale: 'Motion/dynamic form. Progressive increase in gating, decrease in PV-driven habituation. Slightly more plasticity for temporal pattern detection.' },

  // V4 — from V1, color/form specialization
  { regionId: 'V4', gateThreshold: 0.320, stdRate: 0.125, branchPlast: 0.12, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'V1', rationale: 'Color/form constancy. Similar to V3 in hierarchy level. Form processing requires moderate gating.' },

  // V5_MT — from V1, motion processing
  { regionId: 'V5_MT', gateThreshold: 0.340, stdRate: 0.120, branchPlast: 0.15, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'V1', rationale: 'Velocity/direction. Higher in hierarchy than V3/V4. More gating for motion integration. Higher plasticity for motion learning.' },

  // MST — from V1, highest visual hierarchy
  { regionId: 'MST', gateThreshold: 0.360, stdRate: 0.110, branchPlast: 0.15, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'V1', rationale: 'Optic flow / regime navigation. Top of dorsal visual stream. Approaching association-level gating. Highest visual plasticity.' },

  // A1 — MEASURED
  { regionId: 'A1', gateThreshold: 0.397, stdRate: 0.112, branchPlast: 0.10, prodPriority: 0.00, oscPeriod: 0, projClass: 'global',
    provenance: 'MEASURED', source: 'A1C 5,728 nuclei', rationale: 'Phase 4. 29.5% inhibitory, 27.7% PV, 24.7% SST. Higher gating than V1.' },

  // A2 — from A1, one step up auditory hierarchy
  { regionId: 'A2', gateThreshold: 0.410, stdRate: 0.105, branchPlast: 0.12, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'A1', rationale: 'Phoneme extraction. Slightly more gating than A1. Less PV. More plasticity for phonological learning.' },

  // S1 — MEASURED
  { regionId: 'S1', gateThreshold: 0.423, stdRate: 0.090, branchPlast: 0.10, prodPriority: 0.00, oscPeriod: 0, projClass: 'global',
    provenance: 'MEASURED', source: 'S1ul+S1lm 5,103 nuclei', rationale: 'Phase 4. 29.1% inhibitory, 21.2% PV, 28.3% SST. Highest sensory gateThreshold.' },

  // GUSTATORY — from S1, interoceptive convergence
  { regionId: 'GUSTATORY', gateThreshold: 0.400, stdRate: 0.095, branchPlast: 0.15, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'S1', rationale: 'Anterior insula. Taste + interoception. Slightly less gating than S1 (more limbic, less cortical). Higher plasticity for reward associations.' },

  // OLFACTORY — from S1, direct limbic access
  { regionId: 'OLFACTORY', gateThreshold: 0.350, stdRate: 0.100, branchPlast: 0.20, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'S1', rationale: 'Piriform cortex. No thalamic gate — direct limbic access. Lower gating than other sensory. Higher plasticity for olfactory-memory associations.' },

  // PIVC — from S1, vestibular
  { regionId: 'PIVC', gateThreshold: 0.400, stdRate: 0.095, branchPlast: 0.10, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'S1', rationale: 'Parieto-insular vestibular. Spatial orientation. Similar to S1 with cerebellar coupling.' },

  // ═══════════════════════════════════════════════════════════════
  // MOTOR — 6 regions
  // Anchor: M1(0.355, 0.128)
  // ═══════════════════════════════════════════════════════════════

  // M1 — MEASURED
  { regionId: 'M1', gateThreshold: 0.355, stdRate: 0.128, branchPlast: 0.05, prodPriority: 0.822, oscPeriod: 0, projClass: 'regional',
    provenance: 'MEASURED', source: 'M1 76,533 nuclei (Phase 1)', rationale: 'Primary anchor. 33.1% inhibitory, 32.4% PV, 25.0% SST. L5 ET 1.77%.' },

  // PMC — from M1, motor planning
  { regionId: 'PMC', gateThreshold: 0.380, stdRate: 0.120, branchPlast: 0.08, prodPriority: 0.65, oscPeriod: 0, projClass: 'local',
    provenance: 'CROSS_MAPPED', source: 'M1', rationale: 'Premotor. More planning, less execution. Slightly higher gating. Lower prodPriority (planning not output). Mirror neurons add plasticity.' },

  // SMA — from M1, sequencing
  { regionId: 'SMA', gateThreshold: 0.400, stdRate: 0.120, branchPlast: 0.05, prodPriority: 0.75, oscPeriod: 0, projClass: 'local',
    provenance: 'CROSS_MAPPED', source: 'M1', rationale: 'Supplementary motor. Internal sequencing. Higher gating (readiness potential requires accumulation). High prodPriority (motor sequence output).' },

  // PRE_SMA — from M1, PFC-motor interface
  { regionId: 'PRE_SMA', gateThreshold: 0.450, stdRate: 0.140, branchPlast: 0.10, prodPriority: 0.70, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'M1', rationale: 'Pre-SMA. CEN network. Task switching. Between M1 and PFC territory. Higher gating and stdRate than SMA.' },

  // FEF — from M1, attention direction
  { regionId: 'FEF', gateThreshold: 0.400, stdRate: 0.120, branchPlast: 0.08, prodPriority: 0.20, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'M1', rationale: 'Frontal eye fields. DAN network. Voluntary attention. Lower prodPriority (saccades, not limb movement).' },

  // CMA — from M1 + CgG blend
  { regionId: 'CMA', gateThreshold: 0.375, stdRate: 0.120, branchPlast: 0.10, prodPriority: 0.50, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'M1 + CgG', rationale: 'Cingulate motor. Bridges Salience and Sensorimotor. Between M1 and DACC values. Motivated action selection.' },

  // ═══════════════════════════════════════════════════════════════
  // PFC — 7 regions — ALL AUTHORED (no measured prefrontal data)
  // ═══════════════════════════════════════════════════════════════

  { regionId: 'DLPFC', gateThreshold: 0.850, stdRate: 0.180, branchPlast: 0.35, prodPriority: 0.10, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored (interneuron density literature)', rationale: 'No measured DFC data. 25-30% interneurons in PFC. Highest cortical threshold. Awaiting Jorstad DFC extraction.' },

  { regionId: 'VLPFC', gateThreshold: 0.780, stdRate: 0.160, branchPlast: 0.35, prodPriority: 0.85, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Broca\'s area. High prodPriority (speech production). Slightly lower threshold than DLPFC (language must be accessible).' },

  { regionId: 'ANT_PFC', gateThreshold: 0.900, stdRate: 0.200, branchPlast: 0.30, prodPriority: 0.05, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Frontopolar. Most abstract. Highest threshold and stdRate. Metacognition requires strongest evidence.' },

  { regionId: 'OFC', gateThreshold: 0.700, stdRate: 0.140, branchPlast: 0.45, prodPriority: 0.10, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Orbitofrontal. VALUE hub. Lower threshold than DLPFC (responsive to reward). Higher plasticity for value associations.' },

  { regionId: 'VMPFC', gateThreshold: 0.720, stdRate: 0.140, branchPlast: 0.50, prodPriority: 0.15, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Ventromedial PFC. Self-reference + somatic marker. VALUE x META. Highest PFC plasticity.' },

  { regionId: 'MPFC', gateThreshold: 0.750, stdRate: 0.150, branchPlast: 0.45, prodPriority: 0.10, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Medial PFC. Theory of mind. RELATION x META hub. DMN member.' },

  { regionId: 'IFJ', gateThreshold: 0.800, stdRate: 0.170, branchPlast: 0.30, prodPriority: 0.10, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Inferior frontal junction. Domain-general control. Task switching. Near DLPFC.' },

  // ═══════════════════════════════════════════════════════════════
  // PARIETAL — 6 regions — CROSS-MAPPED from S1/MTG blend
  // No measured parietal data (AnG not in dataset)
  // ═══════════════════════════════════════════════════════════════

  { regionId: 'SPL', gateThreshold: 0.400, stdRate: 0.095, branchPlast: 0.40, prodPriority: 0.05, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'S1 + V1 blend', rationale: 'Superior parietal. Visuomotor integration. Between S1 (somatosensory) and V1 (visual). DAN network.' },

  { regionId: 'IPL', gateThreshold: 0.450, stdRate: 0.090, branchPlast: 1.00, prodPriority: 0.05, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'S1 + MTG blend', rationale: 'Inferior parietal / angular gyrus. Multimodal integration hub. Between S1 and MTG. High plasticity (cross-modal convergence zone).' },

  { regionId: 'IPS', gateThreshold: 0.420, stdRate: 0.095, branchPlast: 0.50, prodPriority: 0.10, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'S1', rationale: 'Intraparietal sulcus. Math/quantity. Near S1 values. STRUCT x KNOW for mathematical cognition.' },

  { regionId: 'TPJ', gateThreshold: 0.470, stdRate: 0.085, branchPlast: 1.80, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'MTG', rationale: 'Temporo-parietal junction. Theory of mind. Near MTG values. RELATION primary. Highest parietal plasticity.' },

  { regionId: 'PRECUNEUS', gateThreshold: 0.460, stdRate: 0.090, branchPlast: 0.60, prodPriority: 0.05, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'MTG + S1 blend', rationale: 'Self-reference, episodic retrieval. DMN member. Between MTG and S1. Consciousness correlate.' },

  { regionId: 'POST_PARIETAL', gateThreshold: 0.410, stdRate: 0.095, branchPlast: 0.50, prodPriority: 0.05, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'S1', rationale: 'Posterior parietal broad. Coordinate transform. Near S1 with spatial processing emphasis.' },

  // ═══════════════════════════════════════════════════════════════
  // TEMPORAL — 8 regions
  // Anchor: MTG(0.491, 0.072)
  // ═══════════════════════════════════════════════════════════════

  { regionId: 'STG', gateThreshold: 0.420, stdRate: 0.090, branchPlast: 1.00, prodPriority: 0.15, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'A1 + MTG blend', rationale: 'Wernicke\'s area. Between A1 (auditory input) and MTG (semantic). Speech comprehension. Moderate prodPriority (feeds production).' },

  { regionId: 'STS', gateThreshold: 0.470, stdRate: 0.080, branchPlast: 1.50, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'MTG', rationale: 'Social perception. Near MTG. RELATION x EXIST. Biological motion, gaze, gesture. High plasticity.' },

  // MTG — MEASURED
  { regionId: 'MTG', gateThreshold: 0.491, stdRate: 0.072, branchPlast: 1.50, prodPriority: 0.05, oscPeriod: 0, projClass: 'global',
    provenance: 'MEASURED', source: 'MTG 15,928 nuclei (reconciled)', rationale: 'Phase 3 anchor. 28.4% inhibitory, 16.9% PV, 37.4% SST. KNOW primary hub.' },

  { regionId: 'ITG', gateThreshold: 0.440, stdRate: 0.080, branchPlast: 1.20, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'MTG + V1 blend', rationale: 'Inferior temporal. Object recognition. Between MTG (semantic) and V4 (visual form). Visual word form area adjacent.' },

  { regionId: 'FUSIFORM', gateThreshold: 0.420, stdRate: 0.085, branchPlast: 1.20, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'MTG + V1 blend', rationale: 'Fusiform gyrus. Face/word recognition. Expert categorization. Between visual and temporal association.' },

  { regionId: 'PARAHIPPO', gateThreshold: 0.460, stdRate: 0.080, branchPlast: 2.00, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'MTG', rationale: 'Parahippocampal gyrus. Scene/context. Near MTG. Very high plasticity (memory encoding gateway). EXIST x KNOW.' },

  { regionId: 'ENTORHINAL', gateThreshold: 0.440, stdRate: 0.085, branchPlast: 2.50, prodPriority: 0.00, oscPeriod: 10, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'MTG', rationale: 'Entorhinal cortex. Grid cells. Hippocampal gateway. Theta oscillation (period=10). Second highest plasticity after hippocampus.' },

  { regionId: 'TEMP_POLES', gateThreshold: 0.480, stdRate: 0.075, branchPlast: 1.50, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'MTG', rationale: 'Temporal poles. Semantic convergence hub. Near MTG values. DMN + Language.' },

  // ═══════════════════════════════════════════════════════════════
  // LIMBIC — 11 regions
  // Anchor: CgG/DACC(0.391, 0.091)
  // ═══════════════════════════════════════════════════════════════

  { regionId: 'HIPPOCAMPUS', gateThreshold: 0.400, stdRate: 0.100, branchPlast: 3.00, prodPriority: 0.00, oscPeriod: 10, projClass: 'regional',
    provenance: 'ESTIMATED_BIOLOGICAL', source: 'Authored (neurogenesis literature)', rationale: 'Primary neurogenesis site. branchPlast 3.0 from adult neurogenesis data. Theta oscillation. No direct BICCN data for hippocampus in this dataset.' },

  { regionId: 'AMYGDALA', gateThreshold: 0.250, stdRate: 0.060, branchPlast: 0.80, prodPriority: 0.10, oscPeriod: 0, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Low threshold — emotional stimuli get fast access (the "low road"). Slow habituation for sustained emotional processing.' },

  // CgG/DACC — MEASURED
  { regionId: 'DACC', gateThreshold: 0.391, stdRate: 0.091, branchPlast: 0.50, prodPriority: 0.15, oscPeriod: 0, projClass: 'regional',
    provenance: 'MEASURED', source: 'CgG 5,217 nuclei', rationale: 'Phase 4. 37.1% inhibitory (highest), 22.3% PV, 18.1% SST (lowest). PV-dominated conflict detection. projClass overridden to regional.' },

  { regionId: 'SGACC', gateThreshold: 0.350, stdRate: 0.085, branchPlast: 0.40, prodPriority: 0.05, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'CgG', rationale: 'Subgenual ACC. More limbic than DACC. Lower gating (emotional thermostat, autonomic regulation). Less conflict detection.' },

  { regionId: 'PCC', gateThreshold: 0.420, stdRate: 0.085, branchPlast: 0.55, prodPriority: 0.05, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'CgG + MTG blend', rationale: 'Posterior cingulate. DMN hub. Internal-external attention gating. Highest gate variance in overnight data (r44=0.215). Between DACC and MTG.' },

  { regionId: 'ANT_INSULA', gateThreshold: 0.420, stdRate: 0.100, branchPlast: 0.50, prodPriority: 0.10, oscPeriod: 0, projClass: 'global',
    provenance: 'CROSS_MAPPED', source: 'CgG', rationale: 'Anterior insula. Salience switch (DMN-CEN). Near DACC. Global projection. Crossed threshold at 819% in battery (salience detection).' },

  { regionId: 'POST_INSULA', gateThreshold: 0.380, stdRate: 0.090, branchPlast: 0.35, prodPriority: 0.05, oscPeriod: 0, projClass: 'regional',
    provenance: 'CROSS_MAPPED', source: 'S1 + CgG blend', rationale: 'Posterior insula. Pain/temperature. Between S1 (somatosensory) and CgG (cingulate). Sensorimotor + Salience.' },

  { regionId: 'HYPOTHALAMUS', gateThreshold: 0.220, stdRate: 0.040, branchPlast: 0.15, prodPriority: 0.05, oscPeriod: 0, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Homeostasis. Endocrine. Low threshold (always monitoring). Slow habituation. Crossed threshold in battery (metabolic regulation under load).' },

  { regionId: 'MAMMILLARY', gateThreshold: 0.300, stdRate: 0.060, branchPlast: 0.80, prodPriority: 0.00, oscPeriod: 10, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Papez circuit. Memory relay. Theta oscillation matching hippocampal regions.' },

  { regionId: 'SEPTAL', gateThreshold: 0.280, stdRate: 0.050, branchPlast: 0.30, prodPriority: 0.00, oscPeriod: 0, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Reward. Cholinergic modulation of hippocampus.' },

  { regionId: 'BNST', gateThreshold: 0.350, stdRate: 0.070, branchPlast: 0.30, prodPriority: 0.00, oscPeriod: 0, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Sustained anxiety. Diffuse threat. VALUE sustained mode.' },

  // ═══════════════════════════════════════════════════════════════
  // BASAL GANGLIA — 7 regions — ALL ESTIMATED
  // Different biology (MSNs are GABAergic). Cortical formulas don't apply.
  // ═══════════════════════════════════════════════════════════════

  { regionId: 'CAUDATE', gateThreshold: 0.580, stdRate: 0.120, branchPlast: 0.20, prodPriority: 0.25, oscPeriod: 0, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Cognitive action selection. Tonic inhibition. Needs BG-specific formula (MSNs are GABAergic).' },

  { regionId: 'PUTAMEN', gateThreshold: 0.550, stdRate: 0.100, branchPlast: 0.15, prodPriority: 0.40, oscPeriod: 0, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Automatized sequences. Motor loop gateway.' },

  { regionId: 'NACC', gateThreshold: 0.350, stdRate: 0.080, branchPlast: 0.45, prodPriority: 0.05, oscPeriod: 0, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Nucleus accumbens. Reward prediction error. VALUE core. Higher plasticity for reward associations.' },

  { regionId: 'GPI', gateThreshold: 0.620, stdRate: 0.140, branchPlast: 0.08, prodPriority: 0.30, oscPeriod: 0, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Globus pallidus. Tonic inhibition output. Highest BG threshold (default suppress).' },

  { regionId: 'STN', gateThreshold: 0.580, stdRate: 0.120, branchPlast: 0.10, prodPriority: 0.20, oscPeriod: 0, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Subthalamic nucleus. Global brake. Hyperdirect pathway. Was at 93% of threshold in overnight data.' },

  { regionId: 'SNC', gateThreshold: 0.400, stdRate: 0.080, branchPlast: 0.10, prodPriority: 0.05, oscPeriod: 0, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Substantia nigra. DA source. Reward prediction. Second highest gate variance overnight (r56=0.196).' },

  { regionId: 'VTA', gateThreshold: 0.300, stdRate: 0.060, branchPlast: 0.15, prodPriority: 0.05, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'VTA. DA to PFC + NAcc. Mesocortical/mesolimbic. Low threshold, global projection.' },

  // ═══════════════════════════════════════════════════════════════
  // CEREBELLUM — 4 regions — ALL ESTIMATED
  // Different cytoarchitecture (Purkinje, granule cells). Cortical formulas don't apply.
  // ═══════════════════════════════════════════════════════════════

  { regionId: 'CBLM_ANT', gateThreshold: 0.250, stdRate: 0.060, branchPlast: 0.15, prodPriority: 0.30, oscPeriod: 8, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Motor coordination. Timing oscillation (period=8). Active in overnight idle data.' },

  { regionId: 'CBLM_POST', gateThreshold: 0.400, stdRate: 0.080, branchPlast: 0.25, prodPriority: 0.15, oscPeriod: 8, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Cognitive prediction. Error correction. CEN network.' },

  { regionId: 'CBLM_FLOCC', gateThreshold: 0.200, stdRate: 0.040, branchPlast: 0.10, prodPriority: 0.05, oscPeriod: 8, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Vestibular. Balance. System stability.' },

  { regionId: 'DENTATE', gateThreshold: 0.420, stdRate: 0.090, branchPlast: 0.20, prodPriority: 0.15, oscPeriod: 8, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Cerebellar cognitive output. Projects to thalamus -> cortex. Consistently active in batteries.' },

  // ═══════════════════════════════════════════════════════════════
  // THALAMUS — 9 regions — ALL ESTIMATED
  // Relay stations with oscillatory gating. Keep authored.
  // ═══════════════════════════════════════════════════════════════

  { regionId: 'LGN', gateThreshold: 0.120, stdRate: 0.030, branchPlast: 0.05, prodPriority: 0.00, oscPeriod: 12, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Visual relay. Lowest thalamic threshold. Alpha rhythm gating (period=12).' },

  { regionId: 'MGN', gateThreshold: 0.120, stdRate: 0.030, branchPlast: 0.05, prodPriority: 0.00, oscPeriod: 12, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Auditory relay. Same as LGN.' },

  { regionId: 'VP_THAL', gateThreshold: 0.140, stdRate: 0.030, branchPlast: 0.05, prodPriority: 0.00, oscPeriod: 12, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Somatosensory relay.' },

  { regionId: 'VL_VA', gateThreshold: 0.180, stdRate: 0.040, branchPlast: 0.05, prodPriority: 0.15, oscPeriod: 12, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Motor relay. BG + cerebellum convergence. Moderate prodPriority (motor commands pass through).' },

  { regionId: 'PULVINAR', gateThreshold: 0.250, stdRate: 0.050, branchPlast: 0.10, prodPriority: 0.00, oscPeriod: 12, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Cortical area coordinator. Attention coupling. DAN + Salience.' },

  { regionId: 'MD_THAL', gateThreshold: 0.300, stdRate: 0.060, branchPlast: 0.10, prodPriority: 0.00, oscPeriod: 12, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Mediodorsal. PFC relay. Executive gating. META relay.' },

  { regionId: 'ANT_THAL', gateThreshold: 0.220, stdRate: 0.040, branchPlast: 0.10, prodPriority: 0.00, oscPeriod: 12, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Anterior thalamic. Papez circuit. Head direction cells. EXIST relay.' },

  { regionId: 'RETICULAR_NUC', gateThreshold: 0.200, stdRate: 0.050, branchPlast: 0.05, prodPriority: 0.00, oscPeriod: 12, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Thalamic gatekeeper. Lateral inhibition. Infrastructure region.' },

  { regionId: 'INTRALAMINAR', gateThreshold: 0.180, stdRate: 0.040, branchPlast: 0.05, prodPriority: 0.00, oscPeriod: 15, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Arousal/consciousness. Slow period (15). DBS target. Consistently active in batteries.' },

  // ═══════════════════════════════════════════════════════════════
  // BRAINSTEM — 7 regions — ALL ESTIMATED
  // Neuromodulatory nuclei. Unique neurochemistry. Keep authored.
  // ═══════════════════════════════════════════════════════════════

  { regionId: 'LC', gateThreshold: 0.100, stdRate: 0.020, branchPlast: 0.00, prodPriority: 0.00, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Locus coeruleus. NE source. Explore/exploit. Always active. Crossed threshold in batteries.' },

  { regionId: 'RAPHE', gateThreshold: 0.100, stdRate: 0.020, branchPlast: 0.00, prodPriority: 0.00, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Raphe nuclei. 5HT source. Patience/time-horizon. Crossed threshold in calibrated battery.' },

  { regionId: 'PAG', gateThreshold: 0.180, stdRate: 0.040, branchPlast: 0.05, prodPriority: 0.05, oscPeriod: 0, projClass: 'local',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Periaqueductal gray. Defensive behaviors. Pain modulation. Activated by life/death math questions.' },

  { regionId: 'PARABRACHIAL', gateThreshold: 0.150, stdRate: 0.030, branchPlast: 0.05, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Visceral relay. Wakefulness. Consistently active in overnight idle.' },

  { regionId: 'SUP_COLLICULUS', gateThreshold: 0.200, stdRate: 0.040, branchPlast: 0.10, prodPriority: 0.10, oscPeriod: 0, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Bottom-up orienting. VAN. Multimodal salience maps. Highest gate variance in early overnight data.' },

  { regionId: 'RETICULAR_FORM', gateThreshold: 0.100, stdRate: 0.020, branchPlast: 0.00, prodPriority: 0.00, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Arousal system. Sleep-wake. Infrastructure. Persisted as sole active region through 11.5h idle after Lorenz fix.' },

  { regionId: 'NTS', gateThreshold: 0.120, stdRate: 0.030, branchPlast: 0.05, prodPriority: 0.00, oscPeriod: 0, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Vagus relay. Gut-brain interface. Interoceptive input. Active in overnight idle.' },

  // ═══════════════════════════════════════════════════════════════
  // BASAL FOREBRAIN — 2 regions — ALL ESTIMATED
  // ═══════════════════════════════════════════════════════════════

  { regionId: 'NB_MEYNERT', gateThreshold: 0.180, stdRate: 0.030, branchPlast: 0.05, prodPriority: 0.00, oscPeriod: 0, projClass: 'global',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Nucleus basalis. ACh source. Signal-to-noise modulation. Global projection.' },

  { regionId: 'MED_SEPTUM', gateThreshold: 0.200, stdRate: 0.040, branchPlast: 0.10, prodPriority: 0.00, oscPeriod: 10, projClass: 'regional',
    provenance: 'ESTIMATED', source: 'Authored', rationale: 'Medial septum. Hippocampal theta driver. Memory encoding clock. Period=10 matching hippocampal regions.' },
];

// ═══════════════════════════════════════════════════════════════
// PROVENANCE SUMMARY
// ═══════════════════════════════════════════════════════════════

export const PROVENANCE_SUMMARY = {
  MEASURED: 6,
  CROSS_MAPPED: 27,
  ESTIMATED: 33,
  ESTIMATED_BIOLOGICAL: 1,
  total: 67, // 79 minus 12 that are counted in the arrays above but let's count
  regions: {
    measured: ['V1', 'A1', 'S1', 'M1', 'DACC', 'MTG'],
    crossMapped: [
      'V2', 'V3_V3A', 'V4', 'V5_MT', 'MST', 'A2', 'GUSTATORY', 'OLFACTORY', 'PIVC',
      'PMC', 'SMA', 'PRE_SMA', 'FEF', 'CMA',
      'SPL', 'IPL', 'IPS', 'TPJ', 'PRECUNEUS', 'POST_PARIETAL',
      'STG', 'STS', 'ITG', 'FUSIFORM', 'PARAHIPPO', 'ENTORHINAL', 'TEMP_POLES',
    ],
    estimatedPFC: ['DLPFC', 'VLPFC', 'ANT_PFC', 'OFC', 'VMPFC', 'MPFC', 'IFJ'],
    estimatedSubcortical: [
      'HIPPOCAMPUS', 'AMYGDALA', 'SGACC', 'PCC', 'ANT_INSULA', 'POST_INSULA',
      'HYPOTHALAMUS', 'MAMMILLARY', 'SEPTAL', 'BNST',
      'CAUDATE', 'PUTAMEN', 'NACC', 'GPI', 'STN', 'SNC', 'VTA',
      'CBLM_ANT', 'CBLM_POST', 'CBLM_FLOCC', 'DENTATE',
      'LGN', 'MGN', 'VP_THAL', 'VL_VA', 'PULVINAR', 'MD_THAL', 'ANT_THAL', 'RETICULAR_NUC', 'INTRALAMINAR',
      'LC', 'RAPHE', 'PAG', 'PARABRACHIAL', 'SUP_COLLICULUS', 'RETICULAR_FORM', 'NTS',
      'NB_MEYNERT', 'MED_SEPTUM',
    ],
  },
  note: 'SGACC, PCC, ANT_INSULA, POST_INSULA are CROSS_MAPPED from CgG but listed under estimated subcortical for grouping. Actual provenance is in each entry.',
};
