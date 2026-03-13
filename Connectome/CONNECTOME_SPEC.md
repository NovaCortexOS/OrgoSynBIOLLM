# BioLLM Codon Region Map — Functional Connectome Specification

*Source: BioLLM_Codon_Region_Map.xlsx — February 2026*

This document defines the 79 brain regions, their codon family coupling weights, network assignments, connectome seed corridors, control plane components, and hemispheric lateralization for the NovaCortexOS bilateral cognitive architecture.

**Architectural role:** Each row in the Region-Codon Map is a *processing unit* (HOW to think), not a knowledge unit (WHAT to think about). Column N (Primary Network Mode) defines which functional network each region belongs to. Regions within the same network co-activate as an ensemble to produce composite gravity fields over the semantic basin manifold. The 7 coupling weights per region define that region's unique contribution to routing when active.

---

## 1. Region-Codon Map

**79 brain regions across 11 systems**

### Sensory

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| Primary Visual Cortex (V1) | BA17 | 0.1 | 0.3 | 0.1 | 0.2 | 0.7 | 0 | 0 | **Visual** | DAN | Input encoding; raw feature extraction |
| V2 | BA18 | 0.1 | 0.3 | 0.2 | 0.3 | 0.6 | 0 | 0 | **Visual** | DAN | First integration stage; figure-ground |
| V3/V3A | — | 0.1 | 0.4 | 0.2 | 0.2 | 0.5 | 0 | 0 | **Visual** | DAN | Motion/dynamic form; temporal pattern detection |
| V4 (Color/Form) | BA37 | 0.1 | 0.3 | 0.2 | 0.3 | 0.7 | 0.1 | 0 | **Visual** | — | Form constancy |
| V5/MT (Motion) | — | 0.1 | 0.5 | 0.2 | 0.2 | 0.4 | 0.1 | 0 | **Visual** | DAN | Velocity/direction; time-to-contact |
| MST (Optic Flow) | — | 0.1 | 0.6 | 0.3 | 0.1 | 0.3 | 0.1 | 0 | **Visual** | DAN | Self-motion through environment; regime navigation |
| Primary Auditory (A1) | BA41/42 | 0.1 | 0.3 | 0.1 | 0.3 | 0.6 | 0 | 0 | **Language** | — | Tonotopic input |
| Secondary Auditory | BA22 | 0.1 | 0.3 | 0.2 | 0.4 | 0.6 | 0 | 0 | **Language** | — | Phoneme extraction |
| Primary Somatosensory (S1) | BA3a/3b/1/2 | 0.1 | 0.4 | 0.1 | 0.2 | 0.5 | 0.1 | 0 | **Sensorimotor** | — | Body map; proprioception |
| Primary Gustatory | Ant. Insula | 0.2 | 0.4 | 0.1 | 0.1 | 0.3 | 0.5 | 0 | **Salience** | Limbic | Interoceptive convergence; valence tagging |
| Primary Olfactory | Piriform | 0.2 | 0.6 | 0.3 | 0 | 0.4 | 0.3 | 0 | **Limbic** | DMN | Direct memory access; no thalamic gate |
| Primary Vestibular (PIVC) | Parieto-insular | 0.1 | 0.6 | 0.2 | 0.1 | 0.2 | 0.1 | 0.1 | **DAN** | Salience | Spatial orientation; balance |

### Motor

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| Primary Motor (M1) | BA4 | 0.1 | 0.1 | 0.1 | 0.3 | 0.1 | 0 | 0.9 | **Sensorimotor** | — | Final output; ACTION family primary |
| Premotor (PMC) | BA6 lat | 0.2 | 0.2 | 0.3 | 0.4 | 0.2 | 0.1 | 0.7 | **Sensorimotor** | CEN | Motor planning; mirror neurons |
| SMA | BA6 med | 0.3 | 0.2 | 0.1 | 0.5 | 0.1 | 0.1 | 0.7 | **Sensorimotor** | CEN | Internal sequencing; readiness potential |
| Pre-SMA | Ant. BA6 | 0.4 | 0.2 | 0.2 | 0.5 | 0.1 | 0.1 | 0.5 | **CEN** | Sensorimotor | Task switching; PFC-motor interface |
| Frontal Eye Fields (FEF) | BA8 | 0.2 | 0.3 | 0.1 | 0.3 | 0.1 | 0.1 | 0.6 | **DAN** | CEN | Voluntary attention direction |
| Cingulate Motor Areas | Cingulate | 0.3 | 0.2 | 0.2 | 0.2 | 0.1 | 0.6 | 0.5 | **Salience** | Sensorimotor | Motivationally driven output; effort-reward |

### PFC

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| dlPFC | BA9/46 | 0.7 | 0.2 | 0.3 | 0.8 | 0.4 | 0.1 | 0.2 | **CEN** | DAN | Working memory; rule maintenance; STRUCT primary hub |
| vlPFC / Broca's | BA44/45/47 | 0.5 | 0.1 | 0.3 | 0.9 | 0.5 | 0.1 | 0.3 | **Language** | CEN | Hierarchical structure; inhibitory control |
| Anterior PFC / Frontopolar | BA10 | 0.9 | 0.3 | 0.4 | 0.5 | 0.3 | 0.2 | 0.1 | **CEN** | DMN | Metacognition; relational reasoning; META primary hub |
| Orbitofrontal (OFC) | BA11/12/13/14 | 0.4 | 0.2 | 0.4 | 0.2 | 0.3 | 0.9 | 0.2 | **Limbic** | Salience | Value computation; VALUE primary hub |
| vmPFC | BA10/14/25/32 | 0.6 | 0.4 | 0.5 | 0.2 | 0.3 | 0.7 | 0.1 | **DMN** | Limbic | Self-reference; somatic marker; VALUE x META |
| mPFC | BA9/10/32 med | 0.7 | 0.5 | 0.8 | 0.2 | 0.3 | 0.4 | 0.1 | **DMN** | — | Theory of mind; mentalizing; RELATION x META hub |
| Inferior Frontal Junction | BA6/44/9 jct | 0.5 | 0.1 | 0.2 | 0.6 | 0.2 | 0.1 | 0.4 | **CEN** | Salience | Domain-general control; task switching |

### Parietal

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| Superior Parietal (SPL) | BA5/7 | 0.2 | 0.5 | 0.3 | 0.4 | 0.3 | 0.1 | 0.4 | **DAN** | CEN | Body schema; visuomotor transform |
| Inferior Parietal (IPL) | BA39/40 | 0.3 | 0.3 | 0.5 | 0.5 | 0.5 | 0.2 | 0.2 | **CEN** | Language | Multimodal integration; angular gyrus=semantic hub |
| Intraparietal Sulcus (IPS) | — | 0.2 | 0.3 | 0.3 | 0.7 | 0.4 | 0.3 | 0.4 | **CEN** | DAN | Number line; quantity; STRUCT x KNOW for math/finance |
| TPJ | BA22/39/40 jct | 0.5 | 0.4 | 0.9 | 0.2 | 0.3 | 0.2 | 0.1 | **DMN** | VAN | Theory of mind; perspective-taking; RELATION primary |
| Precuneus | BA7 med | 0.7 | 0.6 | 0.4 | 0.2 | 0.4 | 0.2 | 0.1 | **DMN** | — | Self-reference; episodic retrieval; consciousness correlate |
| Posterior Parietal (broad) | BA5/7/39/40 | 0.3 | 0.4 | 0.4 | 0.5 | 0.4 | 0.2 | 0.3 | **CEN** | DAN | Multi-reference-frame transform; coordinate spaces |

### Temporal

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| STG / Wernicke's | BA22 | 0.2 | 0.2 | 0.3 | 0.5 | 0.7 | 0.1 | 0.1 | **Language** | — | Speech comprehension; phonological processing |
| STS (Social Perception) | — | 0.3 | 0.3 | 0.7 | 0.2 | 0.4 | 0.3 | 0.1 | **DMN** | VAN | Biological motion; gaze/gesture; RELATION x EXIST |
| Middle Temporal (MTG) | BA21 | 0.2 | 0.2 | 0.4 | 0.3 | 0.9 | 0.1 | 0.1 | **Language** | DMN | Lexical-semantic retrieval; KNOW primary hub |
| Inferior Temporal (ITG) | BA20/37 | 0.1 | 0.3 | 0.2 | 0.3 | 0.8 | 0.1 | 0.1 | **Visual** | Language | Object recognition; visual word form |
| Fusiform Gyrus (FFA/VWFA) | BA37 | 0.2 | 0.3 | 0.3 | 0.3 | 0.8 | 0.1 | 0.1 | **Visual** | Language | Face/word recognition; expert categorization |
| Parahippocampal Gyrus | BA27/28/35/36 | 0.2 | 0.7 | 0.3 | 0.2 | 0.6 | 0.1 | 0 | **DMN** | — | Scene/context; spatial framework; EXIST x KNOW |
| Entorhinal Cortex | BA28 | 0.2 | 0.8 | 0.3 | 0.3 | 0.5 | 0.1 | 0 | **DMN** | — | Grid cells; hippocampal gateway; EXIST primary |
| Temporal Poles | BA38 | 0.3 | 0.4 | 0.5 | 0.2 | 0.8 | 0.3 | 0 | **DMN** | Language | Semantic convergence hub |

### Limbic

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| Hippocampus | — | 0.3 | 0.9 | 0.5 | 0.3 | 0.6 | 0.2 | 0 | **DMN** | — | Episodic encoding; place cells; EXIST primary hub |
| Amygdala | — | 0.3 | 0.3 | 0.4 | 0.1 | 0.2 | 0.9 | 0.2 | **Salience** | Limbic | Emotional salience; fear/reward; VALUE x Salience |
| dACC | BA24/32 | 0.6 | 0.2 | 0.3 | 0.4 | 0.2 | 0.4 | 0.3 | **Salience** | CEN | Conflict monitor; error detection; ACC control plane |
| sgACC (Area 25) | BA25 | 0.4 | 0.3 | 0.3 | 0.1 | 0.1 | 0.7 | 0.1 | **Limbic** | Salience | Emotional thermostat; autonomic regulation |
| PCC | BA23/31 | 0.6 | 0.5 | 0.4 | 0.2 | 0.4 | 0.2 | 0 | **DMN** | — | DMN hub; internal-external attention gating |
| Anterior Insula | — | 0.5 | 0.4 | 0.3 | 0.2 | 0.2 | 0.7 | 0.2 | **Salience** | — | DMN-CEN switch; interoception; Insula control plane |
| Posterior Insula | — | 0.2 | 0.5 | 0.2 | 0.2 | 0.3 | 0.4 | 0.1 | **Sensorimotor** | Salience | Pain/temperature; somatosensory integration |
| Hypothalamus | — | 0.1 | 0.3 | 0.1 | 0.1 | 0.1 | 0.5 | 0.4 | **Limbic** | — | Homeostasis; endocrine; ATP/resource management |
| Mammillary Bodies | — | 0.1 | 0.7 | 0.2 | 0.1 | 0.3 | 0.1 | 0 | **DMN** | — | Papez circuit; memory relay; EXIST corridor |
| Septal Nuclei | — | 0.1 | 0.3 | 0.2 | 0.1 | 0.2 | 0.7 | 0.1 | **Limbic** | — | Reward; cholinergic modulation of hippocampus |
| BNST | — | 0.3 | 0.3 | 0.2 | 0.1 | 0.1 | 0.8 | 0.1 | **Salience** | Limbic | Sustained anxiety; diffuse threat; VALUE sustained mode |

### Basal Ganglia

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| Caudate Nucleus | — | 0.4 | 0.2 | 0.3 | 0.5 | 0.4 | 0.3 | 0.4 | **CEN** | — | Cognitive action selection; feedback learning |
| Putamen | — | 0.1 | 0.1 | 0.1 | 0.3 | 0.2 | 0.1 | 0.8 | **Sensorimotor** | — | Automatized sequences; habit; crystallized corridors |
| Nucleus Accumbens | — | 0.2 | 0.2 | 0.2 | 0.1 | 0.1 | 0.9 | 0.3 | **Limbic** | Salience | Reward prediction error; wanting; VALUE core |
| Globus Pallidus (GPi) | — | 0.1 | 0.1 | 0.1 | 0.3 | 0.1 | 0.2 | 0.7 | **—** | — | Tonic inhibition; disinhibition gate; ACTION gate |
| Subthalamic Nucleus | — | 0.3 | 0.1 | 0.1 | 0.4 | 0.1 | 0.3 | 0.5 | **Salience** | — | Global brake; hyperdirect pathway; kill switch |
| Substantia Nigra (SNc) | — | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.7 | 0.3 | **—** | — | DA source; reward prediction |
| VTA | — | 0.3 | 0.2 | 0.3 | 0.2 | 0.2 | 0.8 | 0.2 | **Salience** | Limbic | DA to PFC+NAcc; mesocortical/mesolimbic; VALUE modulator |

### Cerebellum

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| Anterior Lobe (I-V) | — | 0.1 | 0.2 | 0.1 | 0.3 | 0.2 | 0.1 | 0.7 | **Sensorimotor** | — | Motor coordination; proprioceptive prediction |
| Posterior Lobe (VI-IX) | — | 0.4 | 0.2 | 0.3 | 0.6 | 0.4 | 0.1 | 0.3 | **CEN** | Language | Cognitive prediction; error correction |
| Flocculonodular (X) | — | 0.1 | 0.4 | 0.1 | 0.2 | 0.1 | 0.1 | 0.4 | **Sensorimotor** | — | Vestibular; balance; system stability |
| Dentate Nucleus (ventral) | — | 0.4 | 0.2 | 0.3 | 0.5 | 0.4 | 0.2 | 0.3 | **CEN** | — | Cognitive output to PFC; expanded in humans |

### Thalamus

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| LGN (Visual relay) | — | 0.1 | 0.2 | 0.1 | 0.2 | 0.4 | 0 | 0 | **Visual** | — | Gated relay; burst vs tonic mode |
| MGN (Auditory relay) | — | 0.1 | 0.2 | 0.1 | 0.2 | 0.4 | 0.1 | 0 | **Language** | — | Frequency relay; medial div to amygdala fast path |
| VP (Somatosensory relay) | — | 0.1 | 0.3 | 0.1 | 0.2 | 0.3 | 0.1 | 0 | **Sensorimotor** | — | Somatotopic relay; body sensation gating |
| VL/VA (Motor relay) | — | 0.1 | 0.1 | 0.1 | 0.3 | 0.1 | 0.1 | 0.6 | **Sensorimotor** | — | BG+cerebellum to cortex convergence; ACTION relay |
| Pulvinar | — | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.2 | 0.1 | **DAN** | Salience | Cortical area coordinator; attention coupling |
| Mediodorsal (MD) | — | 0.5 | 0.3 | 0.4 | 0.3 | 0.3 | 0.3 | 0.1 | **CEN** | DMN | PFC relay; executive gating; META relay |
| Anterior Thalamic Nuclei | — | 0.2 | 0.6 | 0.2 | 0.2 | 0.3 | 0.1 | 0 | **DMN** | — | Papez circuit; head direction cells; EXIST relay |
| Reticular Nucleus | — | 0.3 | 0.1 | 0.1 | 0.3 | 0.1 | 0.2 | 0.1 | **—** | — | Gatekeeper; lateral inhibition; shared inhibitory budget |
| Intralaminar Nuclei | — | 0.2 | 0.2 | 0.1 | 0.1 | 0.1 | 0.2 | 0.2 | **Salience** | — | Arousal/consciousness; wakefulness |

### Brainstem

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| Locus Coeruleus | — | 0.4 | 0.2 | 0.2 | 0.2 | 0.1 | 0.4 | 0.2 | **Salience** | DAN | NE source; explore/exploit; NE neuromodulator analog |
| Raphe Nuclei | — | 0.3 | 0.2 | 0.2 | 0.2 | 0.1 | 0.5 | 0.1 | **Limbic** | — | 5HT source; patience/time-horizon; 5HT analog |
| PAG | — | 0.1 | 0.2 | 0.1 | 0.1 | 0.1 | 0.6 | 0.5 | **Salience** | — | Defensive behaviors; pain modulation; emergency ACTION |
| Parabrachial Nucleus | — | 0.1 | 0.3 | 0.1 | 0.1 | 0.2 | 0.4 | 0.1 | **Salience** | — | Visceral relay; wakefulness; consciousness maintenance |
| Superior Colliculus | — | 0.1 | 0.3 | 0.1 | 0.2 | 0.2 | 0.2 | 0.3 | **VAN** | DAN | Bottom-up orienting; multimodal salience maps |
| Reticular Formation | — | 0.1 | 0.2 | 0.1 | 0.1 | 0.1 | 0.3 | 0.2 | **—** | — | Arousal system; sleep-wake; system activation level |
| NTS (Vagus relay) | — | 0.1 | 0.3 | 0.1 | 0.1 | 0.2 | 0.4 | 0.1 | **Limbic** | — | Gut-brain interface; visceral feedback; interoceptive input |

### Basal Forebrain

| Brain Region | Brodmann | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT | Primary Network | Secondary | Notes |
|-------------|----------|------|-------|-----|--------|------|-------|-----|----------------|-----------|-------|
| Nucleus Basalis of Meynert | — | 0.3 | 0.2 | 0.2 | 0.2 | 0.3 | 0.3 | 0.1 | **DAN** | CEN | ACh source; signal-to-noise; ACh neuromodulator analog |
| Medial Septum / Diagonal Band | — | 0.2 | 0.5 | 0.2 | 0.2 | 0.3 | 0.2 | 0 | **DMN** | — | Theta rhythm driver; memory encoding clock |

### Network Membership Summary

Regions grouped by Primary Network (Column N) — these co-activate as functional ensembles:

- **DMN** (13 regions): vmPFC, mPFC, TPJ, Precuneus, STS, Parahippocampal Gyrus, Entorhinal Cortex, Temporal Poles, Hippocampus, PCC, Mammillary Bodies, Anterior Thalamic Nuclei, Medial Septum / Diagonal Band
- **CEN** (11 regions): Pre-SMA, dlPFC, Anterior PFC / Frontopolar, Inferior Frontal Junction, Inferior Parietal (IPL), Intraparietal Sulcus (IPS), Posterior Parietal (broad), Caudate Nucleus, Posterior Lobe (VI-IX), Dentate Nucleus (ventral), Mediodorsal (MD)
- **Salience** (12 regions): Primary Gustatory, Cingulate Motor Areas, Amygdala, dACC, Anterior Insula, BNST, Subthalamic Nucleus, VTA, Intralaminar Nuclei, Locus Coeruleus, PAG, Parabrachial Nucleus
- **Limbic** (8 regions): Primary Olfactory, Orbitofrontal (OFC), sgACC (Area 25), Hypothalamus, Septal Nuclei, Nucleus Accumbens, Raphe Nuclei, NTS (Vagus relay)
- **Language** (6 regions): Primary Auditory (A1), Secondary Auditory, vlPFC / Broca's, STG / Wernicke's, Middle Temporal (MTG), MGN (Auditory relay)
- **Visual** (9 regions): Primary Visual Cortex (V1), V2, V3/V3A, V4, V5/MT, MST, Inferior Temporal (ITG), Fusiform Gyrus (FFA/VWFA), LGN (Visual relay)
- **Sensorimotor** (10 regions): Primary Somatosensory (S1), Primary Motor (M1), Premotor (PMC), SMA, Posterior Insula, Putamen, Anterior Lobe (I-V), Flocculonodular (X), VP (Somatosensory relay), VL/VA (Motor relay)
- **DAN** (5 regions): Primary Vestibular (PIVC), Frontal Eye Fields (FEF), Superior Parietal (SPL), Pulvinar, Nucleus Basalis of Meynert
- **VAN** (1 region): Superior Colliculus
- **Infrastructure / unassigned** (4 regions): Globus Pallidus (GPi), Substantia Nigra (SNc), Reticular Nucleus, Reticular Formation

---

## 2. Mode-Family Coupling Matrix

Network-level aggregate coupling. Each mode's gravity field is the weighted combination of its constituent regions' coupling profiles.

| Network Mode | Description | META | EXIST | REL | STRUCT | KNOW | VALUE | ACT |
|-------------|-------------|------|-------|-----|--------|------|-------|-----|
| **DMN** | Internal narrative, memory, self-model, counterfactual simulation | 0.7 | 0.8 | 0.7 | 0.2 | 0.6 | 0.3 | 0.1 |
| **CEN** | Working memory, planning, reasoning, rule application | 0.7 | 0.3 | 0.4 | 0.9 | 0.5 | 0.2 | 0.3 |
| **Salience** | Anomaly detection, urgency, mode switching | 0.5 | 0.3 | 0.3 | 0.3 | 0.2 | 0.8 | 0.3 |
| **DAN** | Top-down voluntary attention, sustained focus | 0.3 | 0.4 | 0.2 | 0.4 | 0.3 | 0.2 | 0.4 |
| **VAN** | Bottom-up interrupt, reorienting to unexpected | 0.2 | 0.3 | 0.3 | 0.2 | 0.2 | 0.5 | 0.3 |
| **Language** | Parsing, production, semantic retrieval | 0.4 | 0.2 | 0.4 | 0.8 | 0.8 | 0.1 | 0.3 |
| **Valuation/Limbic** | Reward, risk, preference, outcome attribution | 0.3 | 0.4 | 0.5 | 0.2 | 0.3 | 0.9 | 0.4 |
| **Sensorimotor** | Action execution, tool calls, API interaction | 0.1 | 0.2 | 0.1 | 0.4 | 0.2 | 0.1 | 0.9 |

---

## 3. Connectome Seed Corridors (HCP Task Domains)

Pre-wired Hebbian corridor weights from Human Connectome Project task domains. Seeds the initial corridor topology with biologically-informed connectivity.

| HCP Task Domain | Corridor Pair | Seed Weight | Rationale |
|----------------|---------------|-------------|-----------|
| Language | STRUCT-KNOW | 0.8 | — |
| Language | META-STRUCT | 0.6 | — |
| Language | META-RELATION | 0.5 | — |
| Language | RELATION-KNOW | 0.4 | — |
| Language | META-KNOW | 0.4 | — |
| Language | STRUCT-ACTION | 0.3 | — |
| Working Memory | META-STRUCT | 0.8 | — |
| Working Memory | STRUCT-KNOW | 0.7 | — |
| Working Memory | META-KNOW | 0.6 | — |
| Working Memory | EXIST-KNOW | 0.4 | — |
| Working Memory | META-ACTION | 0.3 | — |
| Working Memory | STRUCT-EXIST | 0.3 | — |
| Math/Reasoning | KNOW-STRUCT | 0.9 | — |
| Math/Reasoning | META-KNOW | 0.7 | — |
| Math/Reasoning | META-STRUCT | 0.6 | — |
| Math/Reasoning | STRUCT-EXIST | 0.3 | — |
| Math/Reasoning | META-VALUE | 0.3 | — |
| Math/Reasoning | VALUE-STRUCT | 0.2 | — |
| Social Cognition | EXIST-RELATION | 0.8 | — |
| Social Cognition | META-RELATION | 0.8 | — |
| Social Cognition | META-EXIST | 0.7 | — |
| Social Cognition | RELATION-KNOW | 0.5 | — |
| Social Cognition | RELATION-VALUE | 0.4 | — |
| Social Cognition | EXIST-KNOW | 0.4 | — |
| Relational Processing | RELATION-STRUCT | 0.7 | — |
| Relational Processing | META-RELATION | 0.6 | — |
| Relational Processing | STRUCT-KNOW | 0.5 | — |
| Relational Processing | META-STRUCT | 0.5 | — |
| Relational Processing | EXIST-RELATION | 0.4 | — |
| Relational Processing | RELATION-KNOW | 0.4 | — |
| Emotion | VALUE-EXIST | 0.8 | — |
| Emotion | VALUE-META | 0.7 | — |
| Emotion | VALUE-RELATION | 0.5 | — |
| Emotion | META-EXIST | 0.5 | — |
| Emotion | EXIST-RELATION | 0.4 | — |
| Emotion | VALUE-ACTION | 0.3 | — |
| Motor/Gambling | ACTION-VALUE | 0.7 | — |
| Motor/Gambling | ACTION-STRUCT | 0.6 | — |
| Motor/Gambling | VALUE-STRUCT | 0.5 | — |
| Motor/Gambling | VALUE-KNOW | 0.4 | — |
| Motor/Gambling | META-ACTION | 0.4 | — |
| Motor/Gambling | ACTION-EXIST | 0.2 | — |

---

## 4. Control Plane Components

Processing control structures that regulate routing, gating, and mode switching. These modulate information flow rather than process content.

### Thalamic Gate

- **Brain Analog:** Reticular Nucleus + relay nuclei
- **Input Signals:** Prediction match/mismatch, mode gains, corridor precision
- **Output:** Per-corridor gain (0-1); burst vs tonic mode
- **Implementation:** Suppress predicted (expected) corridors; boost prediction errors; shared inhibitory budget across channels

### Insula Switch

- **Brain Analog:** Anterior Insula
- **Input Signals:** Novelty/surprise, JSD between voices, volatility
- **Output:** DMN-CEN mode flip; salience flag
- **Implementation:** When surprise > threshold: boost CEN+Salience, suppress DMN. The 'something important happened' detector

### ACC Conflict Monitor

- **Brain Analog:** dACC (BA24/32)
- **Input Signals:** Response entropy (competing basin activations), JSD
- **Output:** Conflict signal to recruit CEN; slow down (raise verification threshold)
- **Implementation:** conflict = sum(act_i x act_j) for competing pairs. High conflict = more reasoning steps before commit

### Basal Ganglia Gate

- **Brain Analog:** GPi tonic inhibition + STN hyperdirect
- **Input Signals:** Evidence accumulation per action, global risk signals
- **Output:** Per-action release/suppress; global pause (kill switch)
- **Implementation:** Default=inhibit all actions. Direct pathway releases specific actions with sufficient evidence. Hyperdirect=global pause on risk spike

### Neuromodulator: DA

- **Brain Analog:** VTA/SNc to PFC + NAcc
- **Input Signals:** Reward prediction errors, outcome receipts
- **Output:** Explore/exploit gain; working memory precision
- **Implementation:** High DA = exploit known rewards. Low DA = explore. Mesocortical to WM gain. Mesolimbic to reward learning rate

### Neuromodulator: NE

- **Brain Analog:** Locus Coeruleus to cortex-wide
- **Input Signals:** Novelty, arousal, stress
- **Output:** Global neural gain; attention breadth
- **Implementation:** Tonic NE = broad diffuse attention (explore). Phasic NE = focused burst (exploit). DA x NE interaction determines cognitive mode

### Neuromodulator: ACh

- **Brain Analog:** Nucleus Basalis to cortex
- **Input Signals:** Task demands, learning phase
- **Output:** Signal-to-noise ratio; sensory precision
- **Implementation:** High ACh = trust new evidence, weight bottom-up. Low ACh = rely on priors, weight top-down. ACh x DA determines learning mode

### Neuromodulator: 5HT

- **Brain Analog:** Raphe Nuclei to broad
- **Input Signals:** Time horizon, patience requirements
- **Output:** Temporal discount rate; holding period
- **Implementation:** High 5HT = patient, long time horizon. Low 5HT = impulsive, short horizon

---

## 5. Hemispheric Lateralization

Asymmetric specialization between BioLLM (cognitive hemisphere) and V3NSE (market hemisphere). Both share the same 79-region connectome but with different baseline mode gains.

| Dimension | BioLLM (Cognitive) | V3NSE (Market) | Biological Analog |
|-----------|-------------------|----------------|-------------------|
| Dominant Modes | Language + DMN + CEN | Salience + Valuation + CEN | Left hemisphere: language, analytical / Right: spatial, emotional |
| Baseline Mode Gains | Language:0.8, DMN:0.6, CEN:0.7, Salience:0.3 | Salience:0.8, Valuation:0.7, CEN:0.6, VAN:0.5 | Hemispheric specialization via differential gain |
| Primary Families | META, STRUCT, KNOW (high baseline) | VALUE, EXIST, ACTION (high baseline) | Left: sequential/analytical / Right: holistic/evaluative |
| Consolidation Style | Slow, expensive; more rumination allowed | Fast interrupt handling; outcome-driven | Left: deliberate / Right: reactive |
| Truth Signal | Math/logic/knowledge constraints; consistency | PnL, drawdown, calibration curves | Left: internal coherence / Right: external outcomes |
| Bridge Output | Interpretations, explanations, constraint critiques | Outcome receipts, risk signals, regime shifts | Corpus callosum: complementary information flow |
| DA Analog Bias | Mesocortical (WM, attention, executive) | Mesolimbic (reward, motivation, wanting) | Left PFC DA: cognitive control / Right NAcc DA: reward |
| 5HT Analog Bias | Higher baseline (patient, reflective) | Lower baseline (responsive, time-sensitive) | Analytical patience vs. market urgency |
| ACh Analog Bias | Higher (trust new evidence, learning) | Lower (trust crystallized priors, habit) | Exploration vs. exploitation at hemispheric level |
| Developmental Priority | KNOW-RELATION-META-STRUCT | VALUE-EXIST-ACTION-STRUCT | Different maturation sequences, same genome |

---

## Implementation Status (BioLLM)

- **connectome-registry.ts**: 79 regions with typed `BrainRegion` interface, pre-built `NETWORK_REGIONS`, `SECONDARY_NETWORK_REGIONS`, `INFRASTRUCTURE_REGIONS` indexes
- **ensemble-engine.ts**: `computeCompositeGravityField()` from `NetworkActivations`, BioLLM hemispheric baselines, infrastructure region always-on at 0.15 weight
- **mode-types.ts**: `NetworkId` (9 networks) separate from `CognitiveNetwork` (4 modes); `VALUATION` mode maps to `LIMBIC` network
- **mode-modulator.ts**: `getBasinModeBoost()` uses 7D dot product of basin semantic profile against composite gravity field
- **Diagnostic endpoint**: `GET /api/connectome/status`
- **HCP corridor seeding**: Not yet implemented (Phase 2 scope)
- **Control plane components**: Not yet implemented (Phase 2 scope)
