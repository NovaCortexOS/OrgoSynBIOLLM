/**
 * Connectome Registry — 79 Brain Regions
 *
 * Encodes the complete Codon Region Map from the BioLLM connectome
 * specification. Each region has a 7-element coupling vector and
 * primary/secondary network assignments.
 *
 * These regions are NOT basins — they are processing units (HOW to think).
 * Basins are knowledge units (WHAT to think about). Regions within the
 * same network co-activate as an ensemble to produce composite gravity
 * fields over the semantic basin manifold.
 *
 * Source: Connectome MD (BioLLM_Codon_Region_Map.xlsx, February 2026)
 */

import type { BrainRegion, NetworkId, CodonFamily } from './mode-types';
import { ALL_NETWORK_IDS } from './mode-types';

// Helper to build a coupling record concisely
function c(META: number, EXIST: number, RELATION: number, STRUCT: number, KNOW: number, VALUE: number, ACTION: number): Record<CodonFamily, number> {
  return { META, EXIST, RELATION, STRUCT, KNOW, VALUE, ACTION };
}

// ═══════════════════════════════════════════════════════════════════════
// ALL 79 BRAIN REGIONS
// ═══════════════════════════════════════════════════════════════════════

export const ALL_REGIONS: BrainRegion[] = [
  // ── SENSORY (12 regions) ────────────────────────────────────────────
  { id: 'V1', name: 'Primary Visual Cortex (V1)', system: 'Sensory', brodmannArea: 'BA17', coupling: c(0.1,0.3,0.1,0.2,0.7,0,0), primaryNetwork: 'VISUAL', secondaryNetwork: 'DAN', notes: 'Input encoding; raw feature extraction' },
  { id: 'V2', name: 'V2', system: 'Sensory', brodmannArea: 'BA18', coupling: c(0.1,0.3,0.2,0.3,0.6,0,0), primaryNetwork: 'VISUAL', secondaryNetwork: 'DAN', notes: 'First integration stage; figure-ground' },
  { id: 'V3_V3A', name: 'V3/V3A', system: 'Sensory', brodmannArea: null, coupling: c(0.1,0.4,0.2,0.2,0.5,0,0), primaryNetwork: 'VISUAL', secondaryNetwork: 'DAN', notes: 'Motion/dynamic form; temporal pattern detection' },
  { id: 'V4', name: 'V4 (Color/Form)', system: 'Sensory', brodmannArea: 'BA37', coupling: c(0.1,0.3,0.2,0.3,0.7,0.1,0), primaryNetwork: 'VISUAL', secondaryNetwork: null, notes: 'Form constancy' },
  { id: 'V5_MT', name: 'V5/MT (Motion)', system: 'Sensory', brodmannArea: null, coupling: c(0.1,0.5,0.2,0.2,0.4,0.1,0), primaryNetwork: 'VISUAL', secondaryNetwork: 'DAN', notes: 'Velocity/direction; time-to-contact' },
  { id: 'MST', name: 'MST (Optic Flow)', system: 'Sensory', brodmannArea: null, coupling: c(0.1,0.6,0.3,0.1,0.3,0.1,0), primaryNetwork: 'VISUAL', secondaryNetwork: 'DAN', notes: 'Self-motion through environment; regime navigation' },
  { id: 'A1', name: 'Primary Auditory (A1)', system: 'Sensory', brodmannArea: 'BA41/42', coupling: c(0.1,0.3,0.1,0.3,0.6,0,0), primaryNetwork: 'LANGUAGE', secondaryNetwork: null, notes: 'Tonotopic input' },
  { id: 'A2', name: 'Secondary Auditory', system: 'Sensory', brodmannArea: 'BA22', coupling: c(0.1,0.3,0.2,0.4,0.6,0,0), primaryNetwork: 'LANGUAGE', secondaryNetwork: null, notes: 'Phoneme extraction' },
  { id: 'S1', name: 'Primary Somatosensory (S1)', system: 'Sensory', brodmannArea: 'BA3a/3b/1/2', coupling: c(0.1,0.4,0.1,0.2,0.5,0.1,0), primaryNetwork: 'SENSORIMOTOR', secondaryNetwork: null, notes: 'Body map; proprioception' },
  { id: 'GUSTATORY', name: 'Primary Gustatory', system: 'Sensory', brodmannArea: 'Ant. Insula', coupling: c(0.2,0.4,0.1,0.1,0.3,0.5,0), primaryNetwork: 'SALIENCE', secondaryNetwork: 'LIMBIC', notes: 'Interoceptive convergence; valence tagging' },
  { id: 'OLFACTORY', name: 'Primary Olfactory', system: 'Sensory', brodmannArea: 'Piriform', coupling: c(0.2,0.6,0.3,0,0.4,0.3,0), primaryNetwork: 'LIMBIC', secondaryNetwork: 'DMN', notes: 'Direct memory access; no thalamic gate' },
  { id: 'PIVC', name: 'Primary Vestibular (PIVC)', system: 'Sensory', brodmannArea: 'Parieto-insular', coupling: c(0.1,0.6,0.2,0.1,0.2,0.1,0.1), primaryNetwork: 'DAN', secondaryNetwork: 'SALIENCE', notes: 'Spatial orientation; balance' },

  // ── MOTOR (6 regions) ──────────────────────────────────────────────
  { id: 'M1', name: 'Primary Motor (M1)', system: 'Motor', brodmannArea: 'BA4', coupling: c(0.1,0.1,0.1,0.3,0.1,0,0.9), primaryNetwork: 'SENSORIMOTOR', secondaryNetwork: null, notes: 'Final output; ACTION family primary' },
  { id: 'PMC', name: 'Premotor (PMC)', system: 'Motor', brodmannArea: 'BA6 lat', coupling: c(0.2,0.2,0.3,0.4,0.2,0.1,0.7), primaryNetwork: 'SENSORIMOTOR', secondaryNetwork: 'CEN', notes: 'Motor planning; mirror neurons' },
  { id: 'SMA', name: 'SMA', system: 'Motor', brodmannArea: 'BA6 med', coupling: c(0.3,0.2,0.1,0.5,0.1,0.1,0.7), primaryNetwork: 'SENSORIMOTOR', secondaryNetwork: 'CEN', notes: 'Internal sequencing; readiness potential' },
  { id: 'PRE_SMA', name: 'Pre-SMA', system: 'Motor', brodmannArea: 'Ant. BA6', coupling: c(0.4,0.2,0.2,0.5,0.1,0.1,0.5), primaryNetwork: 'CEN', secondaryNetwork: 'SENSORIMOTOR', notes: 'Task switching; PFC-motor interface' },
  { id: 'FEF', name: 'Frontal Eye Fields (FEF)', system: 'Motor', brodmannArea: 'BA8', coupling: c(0.2,0.3,0.1,0.3,0.1,0.1,0.6), primaryNetwork: 'DAN', secondaryNetwork: 'CEN', notes: 'Voluntary attention direction' },
  { id: 'CMA', name: 'Cingulate Motor Areas', system: 'Motor', brodmannArea: 'Cingulate', coupling: c(0.3,0.2,0.2,0.2,0.1,0.6,0.5), primaryNetwork: 'SALIENCE', secondaryNetwork: 'SENSORIMOTOR', notes: 'Motivationally driven output; effort-reward' },

  // ── PFC (7 regions) ────────────────────────────────────────────────
  { id: 'DLPFC', name: 'dlPFC', system: 'PFC', brodmannArea: 'BA9/46', coupling: c(0.7,0.2,0.3,0.8,0.4,0.1,0.2), primaryNetwork: 'CEN', secondaryNetwork: 'DAN', notes: 'Working memory; rule maintenance; STRUCT primary hub' },
  { id: 'VLPFC', name: 'vlPFC / Broca\'s', system: 'PFC', brodmannArea: 'BA44/45/47', coupling: c(0.5,0.1,0.3,0.9,0.5,0.1,0.3), primaryNetwork: 'LANGUAGE', secondaryNetwork: 'CEN', notes: 'Hierarchical structure; inhibitory control' },
  { id: 'ANT_PFC', name: 'Anterior PFC / Frontopolar', system: 'PFC', brodmannArea: 'BA10', coupling: c(0.9,0.3,0.4,0.5,0.3,0.2,0.1), primaryNetwork: 'CEN', secondaryNetwork: 'DMN', notes: 'Metacognition; relational reasoning; META primary hub' },
  { id: 'OFC', name: 'Orbitofrontal (OFC)', system: 'PFC', brodmannArea: 'BA11/12/13/14', coupling: c(0.4,0.2,0.4,0.2,0.3,0.9,0.2), primaryNetwork: 'LIMBIC', secondaryNetwork: 'SALIENCE', notes: 'Value computation; VALUE primary hub' },
  { id: 'VMPFC', name: 'vmPFC', system: 'PFC', brodmannArea: 'BA10/14/25/32', coupling: c(0.6,0.4,0.5,0.2,0.3,0.7,0.1), primaryNetwork: 'DMN', secondaryNetwork: 'LIMBIC', notes: 'Self-reference; somatic marker; VALUE×META' },
  { id: 'MPFC', name: 'mPFC', system: 'PFC', brodmannArea: 'BA9/10/32 med', coupling: c(0.7,0.5,0.8,0.2,0.3,0.4,0.1), primaryNetwork: 'DMN', secondaryNetwork: null, notes: 'Theory of mind; mentalizing; RELATION×META hub' },
  { id: 'IFJ', name: 'Inferior Frontal Junction', system: 'PFC', brodmannArea: 'BA6/44/9 jct', coupling: c(0.5,0.1,0.2,0.6,0.2,0.1,0.4), primaryNetwork: 'CEN', secondaryNetwork: 'SALIENCE', notes: 'Domain-general control; task switching' },

  // ── PARIETAL (6 regions) ───────────────────────────────────────────
  { id: 'SPL', name: 'Superior Parietal (SPL)', system: 'Parietal', brodmannArea: 'BA5/7', coupling: c(0.2,0.5,0.3,0.4,0.3,0.1,0.4), primaryNetwork: 'DAN', secondaryNetwork: 'CEN', notes: 'Body schema; visuomotor transform' },
  { id: 'IPL', name: 'Inferior Parietal (IPL)', system: 'Parietal', brodmannArea: 'BA39/40', coupling: c(0.3,0.3,0.5,0.5,0.5,0.2,0.2), primaryNetwork: 'CEN', secondaryNetwork: 'LANGUAGE', notes: 'Multimodal integration; angular gyrus=semantic hub' },
  { id: 'IPS', name: 'Intraparietal Sulcus (IPS)', system: 'Parietal', brodmannArea: null, coupling: c(0.2,0.3,0.3,0.7,0.4,0.3,0.4), primaryNetwork: 'CEN', secondaryNetwork: 'DAN', notes: 'Number line; quantity; STRUCT×KNOW for math/finance' },
  { id: 'TPJ', name: 'TPJ', system: 'Parietal', brodmannArea: 'BA22/39/40 jct', coupling: c(0.5,0.4,0.9,0.2,0.3,0.2,0.1), primaryNetwork: 'DMN', secondaryNetwork: 'VAN', notes: 'Theory of mind; perspective-taking; RELATION primary' },
  { id: 'PRECUNEUS', name: 'Precuneus', system: 'Parietal', brodmannArea: 'BA7 med', coupling: c(0.7,0.6,0.4,0.2,0.4,0.2,0.1), primaryNetwork: 'DMN', secondaryNetwork: null, notes: 'Self-reference; episodic retrieval; consciousness correlate' },
  { id: 'POST_PARIETAL', name: 'Posterior Parietal (broad)', system: 'Parietal', brodmannArea: 'BA5/7/39/40', coupling: c(0.3,0.4,0.4,0.5,0.4,0.2,0.3), primaryNetwork: 'CEN', secondaryNetwork: 'DAN', notes: 'Multi-reference-frame transform; coordinate spaces' },

  // ── TEMPORAL (8 regions) ───────────────────────────────────────────
  { id: 'STG', name: 'STG / Wernicke\'s', system: 'Temporal', brodmannArea: 'BA22', coupling: c(0.2,0.2,0.3,0.5,0.7,0.1,0.1), primaryNetwork: 'LANGUAGE', secondaryNetwork: null, notes: 'Speech comprehension; phonological processing' },
  { id: 'STS', name: 'STS (Social Perception)', system: 'Temporal', brodmannArea: null, coupling: c(0.3,0.3,0.7,0.2,0.4,0.3,0.1), primaryNetwork: 'DMN', secondaryNetwork: 'VAN', notes: 'Biological motion; gaze/gesture; RELATION×EXIST' },
  { id: 'MTG', name: 'Middle Temporal (MTG)', system: 'Temporal', brodmannArea: 'BA21', coupling: c(0.2,0.2,0.4,0.3,0.9,0.1,0.1), primaryNetwork: 'LANGUAGE', secondaryNetwork: 'DMN', notes: 'Lexical-semantic retrieval; KNOW primary hub' },
  { id: 'ITG', name: 'Inferior Temporal (ITG)', system: 'Temporal', brodmannArea: 'BA20/37', coupling: c(0.1,0.3,0.2,0.3,0.8,0.1,0.1), primaryNetwork: 'VISUAL', secondaryNetwork: 'LANGUAGE', notes: 'Object recognition; visual word form' },
  { id: 'FUSIFORM', name: 'Fusiform Gyrus (FFA/VWFA)', system: 'Temporal', brodmannArea: 'BA37', coupling: c(0.2,0.3,0.3,0.3,0.8,0.1,0.1), primaryNetwork: 'VISUAL', secondaryNetwork: 'LANGUAGE', notes: 'Face/word recognition; expert categorization' },
  { id: 'PARAHIPPO', name: 'Parahippocampal Gyrus', system: 'Temporal', brodmannArea: 'BA27/28/35/36', coupling: c(0.2,0.7,0.3,0.2,0.6,0.1,0), primaryNetwork: 'DMN', secondaryNetwork: null, notes: 'Scene/context; spatial framework; EXIST×KNOW' },
  { id: 'ENTORHINAL', name: 'Entorhinal Cortex', system: 'Temporal', brodmannArea: 'BA28', coupling: c(0.2,0.8,0.3,0.3,0.5,0.1,0), primaryNetwork: 'DMN', secondaryNetwork: null, notes: 'Grid cells; hippocampal gateway; EXIST primary' },
  { id: 'TEMP_POLES', name: 'Temporal Poles', system: 'Temporal', brodmannArea: 'BA38', coupling: c(0.3,0.4,0.5,0.2,0.8,0.3,0), primaryNetwork: 'DMN', secondaryNetwork: 'LANGUAGE', notes: 'Semantic convergence hub' },

  // ── LIMBIC (12 regions) ────────────────────────────────────────────
  { id: 'HIPPOCAMPUS', name: 'Hippocampus', system: 'Limbic', brodmannArea: null, coupling: c(0.3,0.9,0.5,0.3,0.6,0.2,0), primaryNetwork: 'DMN', secondaryNetwork: null, notes: 'Episodic encoding; place cells; EXIST primary hub' },
  { id: 'AMYGDALA', name: 'Amygdala', system: 'Limbic', brodmannArea: null, coupling: c(0.3,0.3,0.4,0.1,0.2,0.9,0.2), primaryNetwork: 'SALIENCE', secondaryNetwork: 'LIMBIC', notes: 'Emotional salience; fear/reward; VALUE×Salience' },
  { id: 'DACC', name: 'dACC', system: 'Limbic', brodmannArea: 'BA24/32', coupling: c(0.6,0.2,0.3,0.4,0.2,0.4,0.3), primaryNetwork: 'SALIENCE', secondaryNetwork: 'CEN', notes: 'Conflict monitor; error detection; ACC control plane' },
  { id: 'SGACC', name: 'sgACC (Area 25)', system: 'Limbic', brodmannArea: 'BA25', coupling: c(0.4,0.3,0.3,0.1,0.1,0.7,0.1), primaryNetwork: 'LIMBIC', secondaryNetwork: 'SALIENCE', notes: 'Emotional thermostat; autonomic regulation' },
  { id: 'PCC', name: 'PCC', system: 'Limbic', brodmannArea: 'BA23/31', coupling: c(0.6,0.5,0.4,0.2,0.4,0.2,0), primaryNetwork: 'DMN', secondaryNetwork: null, notes: 'DMN hub; internal-external attention gating' },
  { id: 'ANT_INSULA', name: 'Anterior Insula', system: 'Limbic', brodmannArea: null, coupling: c(0.5,0.4,0.3,0.2,0.2,0.7,0.2), primaryNetwork: 'SALIENCE', secondaryNetwork: null, notes: 'DMN-CEN switch; interoception; Insula control plane' },
  { id: 'POST_INSULA', name: 'Posterior Insula', system: 'Limbic', brodmannArea: null, coupling: c(0.2,0.5,0.2,0.2,0.3,0.4,0.1), primaryNetwork: 'SENSORIMOTOR', secondaryNetwork: 'SALIENCE', notes: 'Pain/temperature; somatosensory integration' },
  { id: 'HYPOTHALAMUS', name: 'Hypothalamus', system: 'Limbic', brodmannArea: null, coupling: c(0.1,0.3,0.1,0.1,0.1,0.5,0.4), primaryNetwork: 'LIMBIC', secondaryNetwork: null, notes: 'Homeostasis; endocrine; ATP/resource management' },
  { id: 'MAMMILLARY', name: 'Mammillary Bodies', system: 'Limbic', brodmannArea: null, coupling: c(0.1,0.7,0.2,0.1,0.3,0.1,0), primaryNetwork: 'DMN', secondaryNetwork: null, notes: 'Papez circuit; memory relay; EXIST corridor' },
  { id: 'SEPTAL', name: 'Septal Nuclei', system: 'Limbic', brodmannArea: null, coupling: c(0.1,0.3,0.2,0.1,0.2,0.7,0.1), primaryNetwork: 'LIMBIC', secondaryNetwork: null, notes: 'Reward; cholinergic modulation of hippocampus' },
  { id: 'BNST', name: 'BNST', system: 'Limbic', brodmannArea: null, coupling: c(0.3,0.3,0.2,0.1,0.1,0.8,0.1), primaryNetwork: 'SALIENCE', secondaryNetwork: 'LIMBIC', notes: 'Sustained anxiety; diffuse threat; VALUE sustained mode' },

  // ── BASAL GANGLIA (7 regions) ──────────────────────────────────────
  { id: 'CAUDATE', name: 'Caudate Nucleus', system: 'Basal Ganglia', brodmannArea: null, coupling: c(0.4,0.2,0.3,0.5,0.4,0.3,0.4), primaryNetwork: 'CEN', secondaryNetwork: null, notes: 'Cognitive action selection; feedback learning' },
  { id: 'PUTAMEN', name: 'Putamen', system: 'Basal Ganglia', brodmannArea: null, coupling: c(0.1,0.1,0.1,0.3,0.2,0.1,0.8), primaryNetwork: 'SENSORIMOTOR', secondaryNetwork: null, notes: 'Automatized sequences; habit; crystallized corridors' },
  { id: 'NACC', name: 'Nucleus Accumbens', system: 'Basal Ganglia', brodmannArea: null, coupling: c(0.2,0.2,0.2,0.1,0.1,0.9,0.3), primaryNetwork: 'LIMBIC', secondaryNetwork: 'SALIENCE', notes: 'Reward prediction error; wanting; VALUE core' },
  { id: 'GPI', name: 'Globus Pallidus (GPi)', system: 'Basal Ganglia', brodmannArea: null, coupling: c(0.1,0.1,0.1,0.3,0.1,0.2,0.7), primaryNetwork: null, secondaryNetwork: null, notes: 'Tonic inhibition; disinhibition gate; ACTION gate' },
  { id: 'STN', name: 'Subthalamic Nucleus', system: 'Basal Ganglia', brodmannArea: null, coupling: c(0.3,0.1,0.1,0.4,0.1,0.3,0.5), primaryNetwork: 'SALIENCE', secondaryNetwork: null, notes: 'Global brake; hyperdirect pathway; kill switch' },
  { id: 'SNC', name: 'Substantia Nigra (SNc)', system: 'Basal Ganglia', brodmannArea: null, coupling: c(0.2,0.2,0.2,0.2,0.2,0.7,0.3), primaryNetwork: null, secondaryNetwork: null, notes: 'DA source; reward prediction' },
  { id: 'VTA', name: 'VTA', system: 'Basal Ganglia', brodmannArea: null, coupling: c(0.3,0.2,0.3,0.2,0.2,0.8,0.2), primaryNetwork: 'SALIENCE', secondaryNetwork: 'LIMBIC', notes: 'DA to PFC+NAcc; mesocortical/mesolimbic; VALUE modulator' },

  // ── CEREBELLUM (4 regions) ─────────────────────────────────────────
  { id: 'CBLM_ANT', name: 'Anterior Lobe (I-V)', system: 'Cerebellum', brodmannArea: null, coupling: c(0.1,0.2,0.1,0.3,0.2,0.1,0.7), primaryNetwork: 'SENSORIMOTOR', secondaryNetwork: null, notes: 'Motor coordination; proprioceptive prediction' },
  { id: 'CBLM_POST', name: 'Posterior Lobe (VI-IX)', system: 'Cerebellum', brodmannArea: null, coupling: c(0.4,0.2,0.3,0.6,0.4,0.1,0.3), primaryNetwork: 'CEN', secondaryNetwork: 'LANGUAGE', notes: 'Cognitive prediction; error correction' },
  { id: 'CBLM_FLOCC', name: 'Flocculonodular (X)', system: 'Cerebellum', brodmannArea: null, coupling: c(0.1,0.4,0.1,0.2,0.1,0.1,0.4), primaryNetwork: 'SENSORIMOTOR', secondaryNetwork: null, notes: 'Vestibular; balance; system stability' },
  { id: 'DENTATE', name: 'Dentate Nucleus (ventral)', system: 'Cerebellum', brodmannArea: null, coupling: c(0.4,0.2,0.3,0.5,0.4,0.2,0.3), primaryNetwork: 'CEN', secondaryNetwork: null, notes: 'Cognitive output to PFC; expanded in humans' },

  // ── THALAMUS (9 regions) ───────────────────────────────────────────
  { id: 'LGN', name: 'LGN (Visual relay)', system: 'Thalamus', brodmannArea: null, coupling: c(0.1,0.2,0.1,0.2,0.4,0,0), primaryNetwork: 'VISUAL', secondaryNetwork: null, notes: 'Gated relay; burst vs tonic mode' },
  { id: 'MGN', name: 'MGN (Auditory relay)', system: 'Thalamus', brodmannArea: null, coupling: c(0.1,0.2,0.1,0.2,0.4,0.1,0), primaryNetwork: 'LANGUAGE', secondaryNetwork: null, notes: 'Frequency relay; medial div to amygdala fast path' },
  { id: 'VP_THAL', name: 'VP (Somatosensory relay)', system: 'Thalamus', brodmannArea: null, coupling: c(0.1,0.3,0.1,0.2,0.3,0.1,0), primaryNetwork: 'SENSORIMOTOR', secondaryNetwork: null, notes: 'Somatotopic relay; body sensation gating' },
  { id: 'VL_VA', name: 'VL/VA (Motor relay)', system: 'Thalamus', brodmannArea: null, coupling: c(0.1,0.1,0.1,0.3,0.1,0.1,0.6), primaryNetwork: 'SENSORIMOTOR', secondaryNetwork: null, notes: 'BG+cerebellum to cortex convergence; ACTION relay' },
  { id: 'PULVINAR', name: 'Pulvinar', system: 'Thalamus', brodmannArea: null, coupling: c(0.3,0.3,0.3,0.3,0.3,0.2,0.1), primaryNetwork: 'DAN', secondaryNetwork: 'SALIENCE', notes: 'Cortical area coordinator; attention coupling' },
  { id: 'MD_THAL', name: 'Mediodorsal (MD)', system: 'Thalamus', brodmannArea: null, coupling: c(0.5,0.3,0.4,0.3,0.3,0.3,0.1), primaryNetwork: 'CEN', secondaryNetwork: 'DMN', notes: 'PFC relay; executive gating; META relay' },
  { id: 'ANT_THAL', name: 'Anterior Thalamic Nuclei', system: 'Thalamus', brodmannArea: null, coupling: c(0.2,0.6,0.2,0.2,0.3,0.1,0), primaryNetwork: 'DMN', secondaryNetwork: null, notes: 'Papez circuit; head direction cells; EXIST relay' },
  { id: 'RETICULAR_NUC', name: 'Reticular Nucleus', system: 'Thalamus', brodmannArea: null, coupling: c(0.3,0.1,0.1,0.3,0.1,0.2,0.1), primaryNetwork: null, secondaryNetwork: null, notes: 'Gatekeeper; lateral inhibition; shared inhibitory budget' },
  { id: 'INTRALAMINAR', name: 'Intralaminar Nuclei', system: 'Thalamus', brodmannArea: null, coupling: c(0.2,0.2,0.1,0.1,0.1,0.2,0.2), primaryNetwork: 'SALIENCE', secondaryNetwork: null, notes: 'Arousal/consciousness; DBS target; wakefulness' },

  // ── BRAINSTEM (7 regions) ──────────────────────────────────────────
  { id: 'LC', name: 'Locus Coeruleus', system: 'Brainstem', brodmannArea: null, coupling: c(0.4,0.2,0.2,0.2,0.1,0.4,0.2), primaryNetwork: 'SALIENCE', secondaryNetwork: 'DAN', notes: 'NE source; explore/exploit; NE neuromodulator analog' },
  { id: 'RAPHE', name: 'Raphe Nuclei', system: 'Brainstem', brodmannArea: null, coupling: c(0.3,0.2,0.2,0.2,0.1,0.5,0.1), primaryNetwork: 'LIMBIC', secondaryNetwork: null, notes: '5HT source; patience/time-horizon; 5HT analog' },
  { id: 'PAG', name: 'PAG', system: 'Brainstem', brodmannArea: null, coupling: c(0.1,0.2,0.1,0.1,0.1,0.6,0.5), primaryNetwork: 'SALIENCE', secondaryNetwork: null, notes: 'Defensive behaviors; pain modulation; emergency ACTION' },
  { id: 'PARABRACHIAL', name: 'Parabrachial Nucleus', system: 'Brainstem', brodmannArea: null, coupling: c(0.1,0.3,0.1,0.1,0.2,0.4,0.1), primaryNetwork: 'SALIENCE', secondaryNetwork: null, notes: 'Visceral relay; wakefulness; consciousness maintenance' },
  { id: 'SUP_COLLICULUS', name: 'Superior Colliculus', system: 'Brainstem', brodmannArea: null, coupling: c(0.1,0.3,0.1,0.2,0.2,0.2,0.3), primaryNetwork: 'VAN', secondaryNetwork: 'DAN', notes: 'Bottom-up orienting; multimodal salience maps' },
  { id: 'RETICULAR_FORM', name: 'Reticular Formation', system: 'Brainstem', brodmannArea: null, coupling: c(0.1,0.2,0.1,0.1,0.1,0.3,0.2), primaryNetwork: null, secondaryNetwork: null, notes: 'Arousal system; sleep-wake; system activation level' },
  { id: 'NTS', name: 'NTS (Vagus relay)', system: 'Brainstem', brodmannArea: null, coupling: c(0.1,0.3,0.1,0.1,0.2,0.4,0.1), primaryNetwork: 'LIMBIC', secondaryNetwork: null, notes: 'Gut-brain interface; visceral feedback; interoceptive input' },

  // ── BASAL FOREBRAIN (2 regions) ────────────────────────────────────
  { id: 'NB_MEYNERT', name: 'Nucleus Basalis of Meynert', system: 'Basal Forebrain', brodmannArea: null, coupling: c(0.3,0.2,0.2,0.2,0.3,0.3,0.1), primaryNetwork: 'DAN', secondaryNetwork: 'CEN', notes: 'ACh source; signal-to-noise; ACh neuromodulator analog' },
  { id: 'MED_SEPTUM', name: 'Medial Septum / Diagonal Band', system: 'Basal Forebrain', brodmannArea: null, coupling: c(0.2,0.5,0.2,0.2,0.3,0.2,0), primaryNetwork: 'DMN', secondaryNetwork: null, notes: 'Theta rhythm driver; memory encoding clock' },
];

// ═══════════════════════════════════════════════════════════════════════
// PRE-BUILT INDEXES
// ═══════════════════════════════════════════════════════════════════════

/** Regions grouped by primary network. */
export const NETWORK_REGIONS: Record<NetworkId, BrainRegion[]> = (() => {
  const map: Record<string, BrainRegion[]> = {};
  for (const nid of ALL_NETWORK_IDS) map[nid] = [];
  for (const r of ALL_REGIONS) {
    if (r.primaryNetwork) map[r.primaryNetwork].push(r);
  }
  return map as Record<NetworkId, BrainRegion[]>;
})();

/** Regions grouped by secondary network. */
export const SECONDARY_NETWORK_REGIONS: Record<NetworkId, BrainRegion[]> = (() => {
  const map: Record<string, BrainRegion[]> = {};
  for (const nid of ALL_NETWORK_IDS) map[nid] = [];
  for (const r of ALL_REGIONS) {
    if (r.secondaryNetwork) map[r.secondaryNetwork].push(r);
  }
  return map as Record<NetworkId, BrainRegion[]>;
})();

/** Infrastructure regions with no primary network (always-on at low weight). */
export const INFRASTRUCTURE_REGIONS: BrainRegion[] =
  ALL_REGIONS.filter(r => r.primaryNetwork === null);

/** Region count per network (for diagnostics). */
export const NETWORK_SIZES: Record<string, number> = (() => {
  const sizes: Record<string, number> = {};
  for (const nid of ALL_NETWORK_IDS) {
    sizes[nid] = NETWORK_REGIONS[nid].length;
  }
  sizes['INFRASTRUCTURE'] = INFRASTRUCTURE_REGIONS.length;
  return sizes;
})();

// ═══════════════════════════════════════════════════════════════════════
// GENOME FINGERPRINT
// ═══════════════════════════════════════════════════════════════════════

import { createHash } from 'crypto';

let cachedHash: string | null = null;

/**
 * Compute a deterministic SHA-256 hash of the entire connectome.
 * This is the organism's genome fingerprint. Both hemispheres must match.
 * If they diverge, the bilateral bridge is connecting two different organisms.
 */
export function computeConnectomeHash(): string {
  if (cachedHash) return cachedHash;
  const sorted = [...ALL_REGIONS].sort((a, b) => a.id.localeCompare(b.id));
  const serialized = sorted.map(r => {
    const network = (r.primaryNetwork || 'INFRASTRUCTURE').toUpperCase();
    const coupling = Object.values(r.coupling).map(v => Number(v.toFixed(2))).join(',');
    return `${r.id}:${coupling}:${network}`;
  }).join('|');
  cachedHash = createHash('sha256').update(serialized).digest('hex').slice(0, 16);
  return cachedHash;
}

/** Quick accessor for region count. */
export function getConnectomeRegionCount(): number {
  return ALL_REGIONS.length;
}
