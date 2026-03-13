# BioLLM Codon Region Map

Canonical reference for the 79-region connectome, 9 functional networks, 7 semantic codon families,
HCP corridor seeds, control plane components, and hemispheric lateralization.

**Source:** `BioLLM_Codon_Region_Map.xlsx`
**Shared across:** V3NSE (`connectome-regions.ts`) and BioLLM (`connectome-registry.ts`)

---

## 1. Region-Codon Map

79 functional brain regions organized across 11 anatomical systems into 9 functional networks.
Each region carries a 7-element coupling vector \[META, EXIST, RELATION, STRUCT, KNOW, VALUE, ACTION\]
defining its contribution to composite gravity fields. Values range 0.0–0.9.

4 infrastructure regions (GPi, SNc, Reticular Nucleus, Reticular Formation) contribute to ALL gravity fields at 0.15 weight.
12 section header rows in the spreadsheet are organizational labels, not functional regions.

### PRIMARY SENSORY

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| Primary Visual Cortex (V1) | BA17 | 0.1 | 0.3 | 0.1 | 0.2 | 0.7 | 0 | 0 | Visual | DAN | Input encoding; raw feature extraction analog |
| V2 | BA18 | 0.1 | 0.3 | 0.2 | 0.3 | 0.6 | 0 | 0 | Visual | DAN | First integration stage; figure-ground |
| V3/V3A | — | 0.1 | 0.4 | 0.2 | 0.2 | 0.5 | 0 | 0 | Visual | DAN | Motion/dynamic form; temporal pattern detection |
| V4 (Color/Form) | BA37 | 0.1 | 0.3 | 0.2 | 0.3 | 0.7 | 0.1 | 0 | Visual | — | Form constancy; 'what does it look like' |
| V5/MT (Motion) | — | 0.1 | 0.5 | 0.2 | 0.2 | 0.4 | 0.1 | 0 | Visual | DAN | Velocity/direction; time-to-contact → V3NSE tick rate |
| MST (Optic Flow) | — | 0.1 | 0.6 | 0.3 | 0.1 | 0.3 | 0.1 | 0 | Visual | DAN | Self-motion through environment; regime navigation |
| Primary Auditory (A1) | BA41/42 | 0.1 | 0.3 | 0.1 | 0.3 | 0.6 | 0 | 0 | Language | — | Tonotopic input; left=temporal, right=spectral |
| Secondary Auditory | BA22 | 0.1 | 0.3 | 0.2 | 0.4 | 0.6 | 0 | 0 | Language | — | Phoneme extraction; planum temporale asymmetry |
| Primary Somatosensory (S1) | BA3a/3b/1/2 | 0.1 | 0.4 | 0.1 | 0.2 | 0.5 | 0.1 | 0 | Sensorimotor | — | Body map; proprioception → system state sensing |
| Primary Gustatory | Ant. Insula | 0.2 | 0.4 | 0.1 | 0.1 | 0.3 | 0.5 | 0 | Salience | Limbic | Interoceptive convergence; valence tagging |
| Primary Olfactory | Piriform | 0.2 | 0.6 | 0.3 | 0 | 0.4 | 0.3 | 0 | Limbic | DMN | Direct memory access; no thalamic gate |
| Primary Vestibular (PIVC) | Parieto-insular | 0.1 | 0.6 | 0.2 | 0.1 | 0.2 | 0.1 | 0.1 | DAN | Salience | Spatial orientation; balance → system stability |

### MOTOR HIERARCHY

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| Primary Motor (M1) | BA4 | 0.1 | 0.1 | 0.1 | 0.3 | 0.1 | 0 | 0.9 | Sensorimotor | — | Final output; population coding → ACTION family primary |
| Premotor (PMC) | BA6 lat | 0.2 | 0.2 | 0.3 | 0.4 | 0.2 | 0.1 | 0.7 | Sensorimotor | CEN | Motor planning; mirror neurons → RELATION bridge |
| SMA | BA6 med | 0.3 | 0.2 | 0.1 | 0.5 | 0.1 | 0.1 | 0.7 | Sensorimotor | CEN | Internal sequencing; readiness potential → ACTION init |
| Pre-SMA | Ant. BA6 | 0.4 | 0.2 | 0.2 | 0.5 | 0.1 | 0.1 | 0.5 | CEN | Sensorimotor | Task switching; PFC-motor interface |
| Frontal Eye Fields (FEF) | BA8 | 0.2 | 0.3 | 0.1 | 0.3 | 0.1 | 0.1 | 0.6 | DAN | CEN | Voluntary attention direction → query routing |
| Cingulate Motor Areas | Cingulate | 0.3 | 0.2 | 0.2 | 0.2 | 0.1 | 0.6 | 0.5 | Salience | Sensorimotor | Motivationally driven output; effort-reward |

### PREFRONTAL CORTEX

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| dlPFC | BA9/46 | 0.7 | 0.2 | 0.3 | 0.8 | 0.4 | 0.1 | 0.2 | CEN | DAN | Working memory; rule maintenance → STRUCT primary hub |
| vlPFC / Broca's | BA44/45/47 | 0.5 | 0.1 | 0.3 | 0.9 | 0.5 | 0.1 | 0.3 | Language | CEN | Hierarchical structure; inhibitory control |
| Anterior PFC / Frontopolar | BA10 | 0.9 | 0.3 | 0.4 | 0.5 | 0.3 | 0.2 | 0.1 | CEN | DMN | Metacognition; relational reasoning → META primary hub |
| Orbitofrontal (OFC) | BA11/12/13/14 | 0.4 | 0.2 | 0.4 | 0.2 | 0.3 | 0.9 | 0.2 | Limbic | Salience | Value computation; common currency → VALUE primary hub |
| vmPFC | BA10/14/25/32 | 0.6 | 0.4 | 0.5 | 0.2 | 0.3 | 0.7 | 0.1 | DMN | Limbic | Self-reference; somatic marker → VALUE×META integration |
| mPFC | BA9/10/32 med | 0.7 | 0.5 | 0.8 | 0.2 | 0.3 | 0.4 | 0.1 | DMN | — | Theory of mind; mentalizing → RELATION×META hub |
| Inferior Frontal Junction | BA6/44/9 jct | 0.5 | 0.1 | 0.2 | 0.6 | 0.2 | 0.1 | 0.4 | CEN | Salience | Domain-general control; task switching |

### PARIETAL CORTEX

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| Superior Parietal (SPL) | BA5/7 | 0.2 | 0.5 | 0.3 | 0.4 | 0.3 | 0.1 | 0.4 | DAN | CEN | Body schema; visuomotor transform → EXIST×STRUCT |
| Inferior Parietal (IPL) | BA39/40 | 0.3 | 0.3 | 0.5 | 0.5 | 0.5 | 0.2 | 0.2 | CEN | Language | Multimodal integration; angular gyrus=semantic hub |
| Intraparietal Sulcus (IPS) | — | 0.2 | 0.3 | 0.3 | 0.7 | 0.4 | 0.3 | 0.4 | CEN | DAN | Number line; quantity → STRUCT×KNOW for math/finance |
| TPJ | BA22/39/40 jct | 0.5 | 0.4 | 0.9 | 0.2 | 0.3 | 0.2 | 0.1 | DMN | VAN | Theory of mind; perspective-taking → RELATION primary |
| Precuneus | BA7 med | 0.7 | 0.6 | 0.4 | 0.2 | 0.4 | 0.2 | 0.1 | DMN | — | Self-reference; episodic retrieval; consciousness correlate |
| Posterior Parietal (broad) | BA5/7/39/40 | 0.3 | 0.4 | 0.4 | 0.5 | 0.4 | 0.2 | 0.3 | CEN | DAN | Multi-reference-frame transform; coordinate spaces |

### TEMPORAL CORTEX

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| STG / Wernicke's | BA22 | 0.2 | 0.2 | 0.3 | 0.5 | 0.7 | 0.1 | 0.1 | Language | — | Speech comprehension; phonological processing |
| STS (Social Perception) | — | 0.3 | 0.3 | 0.7 | 0.2 | 0.4 | 0.3 | 0.1 | DMN | VAN | Biological motion; gaze/gesture → RELATION×EXIST |
| Middle Temporal (MTG) | BA21 | 0.2 | 0.2 | 0.4 | 0.3 | 0.9 | 0.1 | 0.1 | Language | DMN | Lexical-semantic retrieval → KNOW primary hub |
| Inferior Temporal (ITG) | BA20/37 | 0.1 | 0.3 | 0.2 | 0.3 | 0.8 | 0.1 | 0.1 | Visual | Language | Object recognition; visual word form |
| Fusiform Gyrus (FFA/VWFA) | BA37 | 0.2 | 0.3 | 0.3 | 0.3 | 0.8 | 0.1 | 0.1 | Visual | Language | Face/word recognition; expert categorization |
| Parahippocampal Gyrus | BA27/28/35/36 | 0.2 | 0.7 | 0.3 | 0.2 | 0.6 | 0.1 | 0 | DMN | — | Scene/context; spatial framework → EXIST×KNOW |
| Entorhinal Cortex | BA28 | 0.2 | 0.8 | 0.3 | 0.3 | 0.5 | 0.1 | 0 | DMN | — | Grid cells; hippocampal gateway → EXIST primary |
| Temporal Poles | BA38 | 0.3 | 0.4 | 0.5 | 0.2 | 0.8 | 0.3 | 0 | DMN | Language | Semantic convergence hub; L=naming, R=social-emotional |

### LIMBIC SYSTEM

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| Hippocampus | — | 0.3 | 0.9 | 0.5 | 0.3 | 0.6 | 0.2 | 0 | DMN | — | Episodic encoding; place cells → EXIST primary hub |
| Amygdala | — | 0.3 | 0.3 | 0.4 | 0.1 | 0.2 | 0.9 | 0.2 | Salience | Limbic | Emotional salience; fear/reward → VALUE×Salience |
| dACC | BA24/32 | 0.6 | 0.2 | 0.3 | 0.4 | 0.2 | 0.4 | 0.3 | Salience | CEN | Conflict monitor; error detection → ACC control plane |
| sgACC (Area 25) | BA25 | 0.4 | 0.3 | 0.3 | 0.1 | 0.1 | 0.7 | 0.1 | Limbic | Salience | Emotional thermostat; autonomic regulation |
| PCC | BA23/31 | 0.6 | 0.5 | 0.4 | 0.2 | 0.4 | 0.2 | 0 | DMN | — | DMN hub; internal↔external attention gating |
| Anterior Insula | — | 0.5 | 0.4 | 0.3 | 0.2 | 0.2 | 0.7 | 0.2 | Salience | — | DMN↔CEN switch; interoception → Insula control plane |
| Posterior Insula | — | 0.2 | 0.5 | 0.2 | 0.2 | 0.3 | 0.4 | 0.1 | Sensorimotor | Salience | Pain/temperature; somatosensory integration |
| Hypothalamus | — | 0.1 | 0.3 | 0.1 | 0.1 | 0.1 | 0.5 | 0.4 | Limbic | — | Homeostasis; endocrine → ATP/resource management |
| Mammillary Bodies | — | 0.1 | 0.7 | 0.2 | 0.1 | 0.3 | 0.1 | 0 | DMN | — | Papez circuit; memory relay → EXIST corridor |
| Septal Nuclei | — | 0.1 | 0.3 | 0.2 | 0.1 | 0.2 | 0.7 | 0.1 | Limbic | — | Reward; cholinergic modulation of hippocampus |
| BNST | — | 0.3 | 0.3 | 0.2 | 0.1 | 0.1 | 0.8 | 0.1 | Salience | Limbic | Sustained anxiety; diffuse threat → VALUE sustained mode |

### BASAL GANGLIA

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| Caudate Nucleus | — | 0.4 | 0.2 | 0.3 | 0.5 | 0.4 | 0.3 | 0.4 | CEN | — | Cognitive action selection; feedback learning |
| Putamen | — | 0.1 | 0.1 | 0.1 | 0.3 | 0.2 | 0.1 | 0.8 | Sensorimotor | — | Automatized sequences; habit → crystallized corridors |
| Nucleus Accumbens | — | 0.2 | 0.2 | 0.2 | 0.1 | 0.1 | 0.9 | 0.3 | Limbic | Salience | Reward prediction error; wanting → VALUE core |
| Globus Pallidus (GPi) | — | 0.1 | 0.1 | 0.1 | 0.3 | 0.1 | 0.2 | 0.7 | — | — | Tonic inhibition; disinhibition gate → ACTION gate |
| Subthalamic Nucleus | — | 0.3 | 0.1 | 0.1 | 0.4 | 0.1 | 0.3 | 0.5 | Salience | — | Global brake; hyperdirect pathway → kill switch |
| Substantia Nigra (SNc) | — | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.7 | 0.3 | — | — | DA source → reward prediction; Parkinson's vulnerability |
| VTA | — | 0.3 | 0.2 | 0.3 | 0.2 | 0.2 | 0.8 | 0.2 | Salience | Limbic | DA to PFC+NAcc; mesocortical/mesolimbic → VALUE modulator |

### CEREBELLUM

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| Anterior Lobe (I-V) | — | 0.1 | 0.2 | 0.1 | 0.3 | 0.2 | 0.1 | 0.7 | Sensorimotor | — | Motor coordination; proprioceptive prediction |
| Posterior Lobe (VI-IX) | — | 0.4 | 0.2 | 0.3 | 0.6 | 0.4 | 0.1 | 0.3 | CEN | Language | Cognitive prediction; error correction → prediction engine |
| Flocculonodular (X) | — | 0.1 | 0.4 | 0.1 | 0.2 | 0.1 | 0.1 | 0.4 | Sensorimotor | — | Vestibular; balance → system stability monitoring |
| Dentate Nucleus (ventral) | — | 0.4 | 0.2 | 0.3 | 0.5 | 0.4 | 0.2 | 0.3 | CEN | — | Cognitive output to PFC; expanded in humans |

### THALAMUS

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| LGN (Visual relay) | — | 0.1 | 0.2 | 0.1 | 0.2 | 0.4 | 0 | 0 | Visual | — | Gated relay; burst vs tonic mode → Thalamus control plane |
| MGN (Auditory relay) | — | 0.1 | 0.2 | 0.1 | 0.2 | 0.4 | 0.1 | 0 | Language | — | Frequency relay; medial div → amygdala fast path |
| VP (Somatosensory relay) | — | 0.1 | 0.3 | 0.1 | 0.2 | 0.3 | 0.1 | 0 | Sensorimotor | — | Somatotopic relay; body sensation gating |
| VL/VA (Motor relay) | — | 0.1 | 0.1 | 0.1 | 0.3 | 0.1 | 0.1 | 0.6 | Sensorimotor | — | BG+cerebellum→cortex convergence → ACTION relay |
| Pulvinar | — | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.2 | 0.1 | DAN | Salience | Cortical area coordinator; attention coupling |
| Mediodorsal (MD) | — | 0.5 | 0.3 | 0.4 | 0.3 | 0.3 | 0.3 | 0.1 | CEN | DMN | PFC relay; executive gating → META relay |
| Anterior Thalamic Nuclei | — | 0.2 | 0.6 | 0.2 | 0.2 | 0.3 | 0.1 | 0 | DMN | — | Papez circuit; head direction cells → EXIST relay |
| Reticular Nucleus | — | 0.3 | 0.1 | 0.1 | 0.3 | 0.1 | 0.2 | 0.1 | — | — | Gatekeeper; lateral inhibition → shared inhibitory budget |
| Intralaminar Nuclei | — | 0.2 | 0.2 | 0.1 | 0.1 | 0.1 | 0.2 | 0.2 | Salience | — | Arousal/consciousness; DBS target → wakefulness |

### BRAINSTEM

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| Locus Coeruleus | — | 0.4 | 0.2 | 0.2 | 0.2 | 0.1 | 0.4 | 0.2 | Salience | DAN | NE source; explore/exploit → NE neuromodulator analog |
| Raphe Nuclei | — | 0.3 | 0.2 | 0.2 | 0.2 | 0.1 | 0.5 | 0.1 | Limbic | — | 5HT source; patience/time-horizon → 5HT analog |
| PAG | — | 0.1 | 0.2 | 0.1 | 0.1 | 0.1 | 0.6 | 0.5 | Salience | — | Defensive behaviors; pain modulation → emergency ACTION |
| Parabrachial Nucleus | — | 0.1 | 0.3 | 0.1 | 0.1 | 0.2 | 0.4 | 0.1 | Salience | — | Visceral relay; wakefulness → consciousness maintenance |
| Superior Colliculus | — | 0.1 | 0.3 | 0.1 | 0.2 | 0.2 | 0.2 | 0.3 | VAN | DAN | Bottom-up orienting; multimodal salience maps |
| Reticular Formation | — | 0.1 | 0.2 | 0.1 | 0.1 | 0.1 | 0.3 | 0.2 | — | — | Arousal system; sleep-wake → system activation level |
| NTS (Vagus relay) | — | 0.1 | 0.3 | 0.1 | 0.1 | 0.2 | 0.4 | 0.1 | Limbic | — | Gut-brain interface; visceral feedback → interoceptive input |

### BASAL FOREBRAIN

| Region | BA | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Network | Secondary | Notes |
|--------|-----|------|-------|-----|--------|------|-------|-----|---------|-----------|-------|
| Nucleus Basalis of Meynert | — | 0.3 | 0.2 | 0.2 | 0.2 | 0.3 | 0.3 | 0.1 | DAN | CEN | ACh source; signal-to-noise → ACh neuromodulator analog |
| Medial Septum / Diagonal Band | — | 0.2 | 0.5 | 0.2 | 0.2 | 0.3 | 0.2 | 0 | DMN | — | Theta rhythm driver; memory encoding clock |

---

## 2. Mode-Family Coupling Matrix

Defines how each of the 9 functional networks weights the 7 codon families when computing composite gravity fields.
This is the gravity field generator — the bridge between network activation and basin routing.

| Network Mode | Description | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT |
|-------------|-------------|------|-------|-----|--------|------|-------|-----|
| DMN | Internal narrative, memory, self-model, counterfactual simulation | 0.7 | 0.8 | 0.7 | 0.2 | 0.6 | 0.3 | 0.1 |
| CEN | Working memory, planning, reasoning, rule application | 0.7 | 0.3 | 0.4 | 0.9 | 0.5 | 0.2 | 0.3 |
| Salience | Anomaly detection, urgency, mode switching | 0.5 | 0.3 | 0.3 | 0.3 | 0.2 | 0.8 | 0.3 |
| DAN | Top-down voluntary attention, sustained focus | 0.3 | 0.4 | 0.2 | 0.4 | 0.3 | 0.2 | 0.4 |
| VAN | Bottom-up interrupt, reorienting to unexpected | 0.2 | 0.3 | 0.3 | 0.2 | 0.2 | 0.5 | 0.3 |
| Language | Parsing, production, semantic retrieval | 0.4 | 0.2 | 0.4 | 0.8 | 0.8 | 0.1 | 0.3 |
| Valuation/Limbic | Reward, risk, preference, outcome attribution | 0.3 | 0.4 | 0.5 | 0.2 | 0.3 | 0.9 | 0.4 |
| Sensorimotor | Action execution, tool calls, API interaction | 0.1 | 0.2 | 0.1 | 0.4 | 0.2 | 0.1 | 0.9 |

---

## 3. Connectome Seed Corridors (HCP)

42 pre-wired corridor weights derived from Human Connectome Project task domains.
These seed initial Hebbian topology before experience-driven learning.

### Language

| Corridor Pair | Seed Weight |
|--------------|-------------|
| STRUCT↔KNOW | 0.8 |
| META↔STRUCT | 0.6 |
| META↔RELATION | 0.5 |
| RELATION↔KNOW | 0.4 |
| META↔KNOW | 0.4 |
| STRUCT↔ACTION | 0.3 |

### Working Memory

| Corridor Pair | Seed Weight |
|--------------|-------------|
| META↔STRUCT | 0.8 |
| STRUCT↔KNOW | 0.7 |
| META↔KNOW | 0.6 |
| EXIST↔KNOW | 0.4 |
| META↔ACTION | 0.3 |
| STRUCT↔EXIST | 0.3 |

### Math/Reasoning

| Corridor Pair | Seed Weight |
|--------------|-------------|
| KNOW↔STRUCT | 0.9 |
| META↔KNOW | 0.7 |
| META↔STRUCT | 0.6 |
| STRUCT↔EXIST | 0.3 |
| META↔VALUE | 0.3 |
| VALUE↔STRUCT | 0.2 |

### Social Cognition

| Corridor Pair | Seed Weight |
|--------------|-------------|
| EXIST↔RELATION | 0.8 |
| META↔RELATION | 0.8 |
| META↔EXIST | 0.7 |
| RELATION↔KNOW | 0.5 |
| RELATION↔VALUE | 0.4 |
| EXIST↔KNOW | 0.4 |

### Relational Processing

| Corridor Pair | Seed Weight |
|--------------|-------------|
| RELATION↔STRUCT | 0.7 |
| META↔RELATION | 0.6 |
| STRUCT↔KNOW | 0.5 |
| META↔STRUCT | 0.5 |
| EXIST↔RELATION | 0.4 |
| RELATION↔KNOW | 0.4 |

### Emotion

| Corridor Pair | Seed Weight |
|--------------|-------------|
| VALUE↔EXIST | 0.8 |
| VALUE↔META | 0.7 |
| VALUE↔RELATION | 0.5 |
| META↔EXIST | 0.5 |
| EXIST↔RELATION | 0.4 |
| VALUE↔ACTION | 0.3 |

### Motor/Gambling

| Corridor Pair | Seed Weight |
|--------------|-------------|
| ACTION↔VALUE | 0.7 |
| ACTION↔STRUCT | 0.6 |
| VALUE↔STRUCT | 0.5 |
| VALUE↔KNOW | 0.4 |
| META↔ACTION | 0.4 |
| ACTION↔EXIST | 0.2 |

---

## 4. Control Plane Components

8 control plane components that regulate routing, gating, and mode switching.
Processing control structures that modulate information flow rather than process content.

| Component | Brain Analog | Input Signals | Output | Implementation |
|-----------|-------------|---------------|--------|----------------|
| Thalamic Gate | Reticular Nucleus + relay nuclei | Prediction match/mismatch, mode gains, corridor precision | Per-corridor gain (0-1); burst vs tonic mode | Suppress predicted (expected) corridors; boost prediction errors; shared inhibitory budget across channels |
| Insula Switch | Anterior Insula | Novelty/surprise, JSD between voices, volatility | DMN↔CEN mode flip; salience flag | When surprise > threshold: boost CEN+Salience, suppress DMN. The 'something important happened' detector |
| ACC Conflict Monitor | dACC (BA24/32) | Response entropy (competing basin activations), JSD | Conflict signal → recruit CEN; slow down (raise verification threshold) | conflict = Σ(act_i × act_j) for competing pairs. High conflict → more reasoning steps before commit |
| Basal Ganglia Gate | GPi tonic inhibition + STN hyperdirect | Evidence accumulation per action, global risk signals | Per-action release/suppress; global pause (kill switch) | Default=inhibit all actions. Direct pathway releases specific actions with sufficient evidence. Hyperdirect=global pause on risk spike |
| Neuromodulator: DA | VTA/SNc → PFC + NAcc | Reward prediction errors, outcome receipts | Explore/exploit gain; working memory precision | High DA = exploit known rewards. Low DA = explore. Mesocortical → WM gain. Mesolimbic → reward learning rate |
| Neuromodulator: NE | Locus Coeruleus → cortex-wide | Novelty, arousal, stress | Global neural gain; attention breadth | Tonic NE = broad diffuse attention (explore). Phasic NE = focused burst (exploit). DA×NE interaction determines cognitive mode |
| Neuromodulator: ACh | Nucleus Basalis → cortex | Task demands, learning phase | Signal-to-noise ratio; sensory precision | High ACh = trust new evidence, weight bottom-up. Low ACh = rely on priors, weight top-down. ACh×DA determines learning mode |
| Neuromodulator: 5HT | Raphe Nuclei → broad | Time horizon, patience requirements | Temporal discount rate; holding period | High 5HT = patient, long time horizon. Low 5HT = impulsive, short horizon. Maps to V3NSE position holding period |

---

## 5. Hemispheric Lateralization

V3NSE and BioLLM share the same genome (Codon Region Map) but have different baseline mode gains,
producing emergent hemispheric specialization.

| Dimension | BioLLM (Cognitive) | V3NSE (Market) | Biological Analog |
|-----------|-------------------|----------------|-------------------|
| Dominant Modes | Language + DMN + CEN | Salience + Valuation + CEN | Left hemisphere: language, analytical | Right: spatial, emotional |
| Baseline Mode Gains | Language:0.8, DMN:0.6, CEN:0.7, Salience:0.3 | Salience:0.8, Valuation:0.7, CEN:0.6, VAN:0.5 | Hemispheric specialization via differential gain |
| Primary Families | META, STRUCT, KNOW (high baseline) | VALUE, EXIST, ACTION (high baseline) | Left: sequential/analytical | Right: holistic/evaluative |
| Consolidation Style | Slow, expensive; more rumination allowed | Fast interrupt handling; outcome-driven | Left: deliberate | Right: reactive |
| Truth Signal | Math/logic/knowledge constraints; consistency | PnL, drawdown, calibration curves | Left: internal coherence | Right: external outcomes |
| Bridge Output | Interpretations, explanations, constraint critiques | Outcome receipts, risk signals, regime shifts | Corpus callosum: complementary information flow |
| DA Analog Bias | Mesocortical (WM, attention, executive) | Mesolimbic (reward, motivation, wanting) | Left PFC DA: cognitive control | Right NAcc DA: reward |
| 5HT Analog Bias | Higher baseline (patient, reflective) | Lower baseline (responsive, time-sensitive) | Analytical patience vs. market urgency |
| ACh Analog Bias | Higher (trust new evidence, learning) | Lower (trust crystallized priors, habit) | Exploration vs. exploitation at hemispheric level |
| Developmental Priority | KNOW→RELATION→META→STRUCT | VALUE→EXIST→ACTION→STRUCT | Different maturation sequences, same genome |
