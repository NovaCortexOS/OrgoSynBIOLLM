NovaCortexOS
Bilateral Cognitive Architecture
V3NSE × BioLLM

Comprehensive System Documentation
Version 4.2 — February 18, 2026
Classification: Proprietary & Confidential
 1. Executive Overview
NovaCortexOS is a bilateral cognitive architecture that models intelligence as an emergent property of biological-computational substrates rather than statistical language prediction. The system consists of two autonomous hemispheres, V3NSE (market/analytical) and BioLLM (philosophical/introspective), connected by a bilateral bridge functioning as a digital corpus callosum.
The architecture draws directly from neuroscience, molecular biology, and complex-valued mathematics. Basins function as neurons with gravitational mass (NOUNS: what to think about). A 79-region connectome organized into 9 functional networks generates composite gravity fields through ensemble activation (VERBS: how to think). Each brain region carries a 7-element coupling vector that defines its contribution to the seven semantic codon families (META, EXIST, RELATION, STRUCT, KNOW, VALUE, ACTION). When a cognitive mode activates, the corresponding network’s regions fire together, and the weighted sum of their coupling vectors produces a composite gravity field that reshapes the basin manifold. Corridors function as synaptic connections strengthened by Hebbian co-activation. A genetic pipeline encodes cognitive operations as codons on chromosomes with epigenetic regulation. An endocrine system (the Counsel) provides homeostatic self-regulation. The Socratic learning loop implements a four-phase cognitive cycle mapped to the algebraic rotation of the imaginary unit i, with return-pass divergence empirically validated by Discrete Fourier Transform analysis showing a period ~3.88 peak. Babel coordinate space operates as a complex plane (z = u + iv) where phase angles encode directional semantic relationships. Constitutional safety is achieved through capability non-existence rather than behavioral training.
The system runs in production on Railway infrastructure with full observability via self-hosted Langfuse (trace-level telemetry) and Arize Phoenix (embedding space visualization). Both hemispheres process queries autonomously, learn from co-activation patterns, birth new basins through pollination, and maintain developmental state across container restarts via PostgreSQL persistence.
1.1 System Identity
	V3NSE	BioLLM
Full Name	Volatility-Tuned Neural Semantic Engine	Biologically-Inspired Language Learning Manifold
Hemisphere	Market / Analytical	Philosophical / Introspective
Primary Domain	Market analysis, quantitative reasoning, risk assessment	Consciousness, ethics, metacognition, creative reasoning
Basin Count	632 basins (as of Feb 18, 2026)	10,164 basins (at manifold capacity)
Routing	16D gravitational routing	16D gravitational routing (unified)
Repository	github.com/NovaCortexOS/V3NSE	github.com/NovaCortexOS/PHA-5555-BIOLLM-5-Migration-1
Runtime	Node.js / TypeScript on Railway	Node.js / TypeScript on Railway
Database	Neon PostgreSQL	Neon PostgreSQL
 2. Foundational Architecture
Both hemispheres share a common cognitive substrate, independently implemented and evolved. The architecture layers are, from bottom to top: the embedding organ, the basin manifold, the connectome layer, the mode layer, the routing engine, the learning pathways, the genetic pipeline, and the governance layer.
2.1 The Embedding Organ
Every query entering the system passes through a local embedding model (all-MiniLM-L6-v2 running via ONNX Runtime, no external API calls). This generates a 384-dimensional semantic vector. The 384D embedding is the source of truth and must never be discarded prematurely or replaced by cached lower-dimensional projections.
The vector then undergoes Johnson-Lindenstrauss random projection to compress into 16 dimensions while preserving pairwise distances (with epsilon-bounded distortion). Finally, Procrustes alignment maps these 16D coordinates into the system’s canonical reference frame using anchor basins as registration points. From 16D, coordinates project into 3D manifold space and then into Babel (u, v) coordinates, which form a complex plane (z = u + iv).
Pipeline: 384D (embed) → 16D (JL projection) → 3D (Procrustes) → Babel (u, v) complex plane. Always start from 384D.
2.2 The Basin Manifold
Basins are the fundamental cognitive units: semantic concepts, knowledge units, attractor states. They are NOUNS (what to think about). Each basin has a semantic identity (anchor concept), a position in 16D embedding space, gravitational mass (accumulated through activation via effectiveMass), depth (number of activations), a mode affinity vector (7-element family profile), and a lineage record (parent basins, hierarchy level, creation timestamp). Basins exist at multiple hierarchy levels: L0/L1 (constitutional seed basins), L2 (promoted from co-activation of L1 pairs), and L3+ (children of children, born through pollination).
The manifold is not static. It grows autonomously through pollination: when two basins co-activate above a frequency threshold, a child basin is born at their midpoint in 16D space, inheriting traits from both parents. BioLLM has reached its manifold capacity of 10,164 basins; V3NSE has grown from 158 to 632 basins through autonomous pollination.
2.2.1 MAX_GRAVITY and the Fossil Gravity Reset
MAX_GRAVITY = 50.0 (structural constant, immutable).
This cap was introduced after the fossil gravity crisis. During the pre-mode-layer era, three L2 composed basins accumulated runaway gravity through unregulated Socratic loop feedback: Blind Spot + Underconfidence reached gravity 401.8 (22x population average), Self-Awareness + Implied Vol reached 401.5, Self-Awareness + Dialectic reached 193.0. Even after mode layer deployment, mode factors (0.3–0.6x suppression) could not overcome a 22x inherited gravity gap.
The fix was twofold: a one-time proportional reset (boot validation scales both mass and depth via sqrt(MAX_GRAVITY / gravity) to preserve ratio) and a permanent cap enforced in updateBasinMass() and updateBasinDepth(). After the reset, routing diversity went from 1 winner across 5 queries to 4 different winners.
2.2.2 Basin Health Regulation
•	MAX_GRAVITY = 50.0: hard cap on mass × depth product
•	isDepressed flag: 4-layer deduplication marking for semantically redundant basins
•	Activation count dampening: logarithmic scaling breaks positive feedback loops
•	Expression bias: gene-level modulation of gravitational pull (use-it-or-lose-it decay at 0.001/tick)
•	Gravity ratio capping: no single basin exceeds 2x the runner-up’s gravity
 2.3 The Connectome Layer
The connectome is a 79-region functional brain map (NOT 91; the original spreadsheet row count includes 12 section headers) that sits above the basin manifold and shapes the gravity field basins operate in. Brain regions are VERBS (how to think): dlPFC, hippocampus, anterior cingulate, Broca’s area, OFC, anterior insula, etc. They are fundamentally different from basins: regions are processing units, basins are knowledge units.
2.3.1 Why Brain Regions Matter
In biological brains, a thought about “justice” activates differently than a thought about “lunch.” Not because the concepts are stored differently—both are patterns of neural activation—but because the brain regions processing them apply different computational strategies. The prefrontal cortex applies structured analytical reasoning. The hippocampus retrieves episodic context. The amygdala tags emotional salience. The anterior cingulate detects conflicts. The same sensory input gets processed through different regional ensembles depending on what kind of thinking the situation demands.
NovaCortexOS employs the same organizational principle. Basins (concepts) don’t intrinsically know how to organize themselves into higher cognitive functions. A basin for “market volatility” and a basin for “moral obligation” are both just points in 16D space with gravitational mass. Left alone, they compete purely on distance and mass—proximity and popularity. That produces retrieval, not cognition.
The connectome layer gives the system the WHERE and HOW of thought organization. Each of the 79 brain regions carries a coupling vector: a 7-element signature that defines how strongly that region amplifies or suppresses each of the 7 semantic families (META, EXIST, RELATION, STRUCT, KNOW, VALUE, ACTION). When a network of regions co-activates, their coupling vectors sum into a composite gravity field that reshapes which basins are reachable. The same query, routed under DMN gravity versus CEN gravity versus SALIENCE gravity, can land on entirely different basins—not because the basins moved, but because the cognitive landscape tilted.
This is what the Codon Region Map encodes: the genome of cognitive organization. Each row is a brain region with its unique functional signature. The system doesn’t need to be taught where to organize thoughts. The connectome tells it, just as gene expression and neuronal organization tell the biological brain.
2.3.2 Network Architecture
79 brain regions organized across 11 anatomical systems (Sensory, Motor, PFC, Parietal, Temporal, Cingulate/Limbic, Subcortical/Basal Ganglia, Cerebellar, Thalamic, Brainstem, Basal Forebrain) into 9 functional networks:
Network	Regions	Primary Coupling	Role
DMN	13	META + EXIST	Internal reflection, narrative, memory retrieval
CEN	11	STRUCT + META	Analytical, working memory, planning
Salience	12	VALUE + ACTION	Conflict detection, novelty, alerting
Limbic	8	VALUE + EXIST	Emotion, reward, valuation
Language	6	STRUCT + KNOW	Syntax, semantics, language processing
Visual	9	KNOW + EXIST	Feature extraction, pattern recognition
Sensorimotor	10	ACTION + STRUCT	Motor planning, body schema, tool use
DAN	5	EXIST + STRUCT	Voluntary attention, spatial orientation
VAN	1	RELATION + META	Stimulus-driven reorienting
4 infrastructure regions (GPi, SNc, Reticular Nucleus, Reticular Formation) contribute to ALL gravity fields at 0.15 weight, providing baseline tonic input regardless of which network is active. These regions have no Primary Network assignment—they are always on.
 2.3.3 The Codon Region Map (Coupling Vectors)
Each brain region carries a 7-element coupling vector [META, EXIST, RELATION, STRUCT, KNOW, VALUE, ACTION] that defines its functional signature. Values range from 0.0 (no contribution) to 0.9 (dominant contributor). The map below shows representative regions from each system, illustrating how different regions produce structurally different gravity contributions.
The following table shows the primary hub regions—the regions with the strongest single-family coupling—plus key regions from each anatomical system:
System	Brain Region	META	EXIST	REL	STRUCT	KNOW	VALUE	ACT	Network	Notes
Sensory	Primary Visual (V1)	0.1	0.3	0.1	0.2	0.7	0	0	Visual	Raw feature extraction
Sensory	Primary Auditory (A1)	0.1	0.3	0.1	0.3	0.6	0	0	Language	Tonotopic input encoding
Sensory	Primary Gustatory	0.2	0.4	0.1	0.1	0.3	0.5	0	Salience	Interoceptive valence
Motor	Primary Motor (M1)	0.1	0.1	0.1	0.3	0.1	0	0.9	SM	ACTION primary hub
Motor	Pre-SMA	0.4	0.2	0.2	0.5	0.1	0.1	0.5	CEN	Task switching; PFC-motor
Motor	Frontal Eye Fields	0.2	0.3	0.1	0.3	0.1	0.1	0.6	DAN	Voluntary attention → query routing
PFC	dlPFC	0.7	0.2	0.3	0.8	0.4	0.1	0.2	CEN	STRUCT primary hub; WM
PFC	vlPFC / Broca’s	0.5	0.1	0.3	0.9	0.5	0.1	0.3	Lang	Hierarchical structure
PFC	Anterior PFC	0.9	0.3	0.4	0.5	0.3	0.2	0.1	CEN	META primary hub
PFC	OFC	0.4	0.2	0.4	0.2	0.3	0.9	0.2	Limbic	VALUE primary hub
PFC	vmPFC	0.6	0.4	0.5	0.2	0.3	0.7	0.1	DMN	VALUE×META integration
PFC	mPFC	0.7	0.5	0.8	0.2	0.3	0.4	0.1	DMN	RELATION primary; ToM
Parietal	IPS	0.2	0.3	0.3	0.7	0.4	0.3	0.4	CEN	Number line; STRUCT×KNOW
Parietal	TPJ	0.5	0.4	0.9	0.2	0.3	0.2	0.1	DMN	RELATION primary; perspective
Parietal	Precuneus	0.7	0.6	0.4	0.2	0.4	0.2	0.1	DMN	Self-reference; consciousness
Temporal	Wernicke’s (STG)	0.2	0.2	0.3	0.5	0.7	0.1	0.1	Lang	Speech comprehension
Temporal	MTG	0.2	0.2	0.4	0.3	0.9	0.1	0.1	Lang	KNOW primary hub
Temporal	Entorhinal Cortex	0.2	0.8	0.3	0.3	0.5	0.1	0	DMN	EXIST primary; grid cells
Limbic	Hippocampus	0.3	0.9	0.5	0.3	0.6	0.2	0	DMN	EXIST primary hub
Limbic	Amygdala	0.3	0.3	0.4	0.1	0.2	0.9	0.2	Sal	VALUE×Salience; fear/reward
Limbic	dACC	0.6	0.2	0.3	0.4	0.2	0.4	0.3	Sal	Conflict monitor; error detect
Limbic	Anterior Insula	0.5	0.4	0.3	0.2	0.2	0.7	0.2	Sal	DMN↔CEN switch
BG	Nucleus Accumbens	0.2	0.2	0.2	0.1	0.1	0.9	0.3	Limbic	Reward prediction; wanting
BG	Subthalamic Nucleus	0.3	0.1	0.1	0.4	0.1	0.3	0.5	Sal	Global brake; kill switch
Cereb	Posterior Lobe (VI-IX)	0.4	0.2	0.3	0.6	0.4	0.1	0.3	CEN	Cognitive prediction engine
Thal	Mediodorsal (MD)	0.5	0.3	0.4	0.3	0.3	0.3	0.1	CEN	PFC relay; META relay
Thal	Pulvinar	0.3	0.3	0.3	0.3	0.3	0.2	0.1	DAN	Cortical area coordinator
Thal	Reticular Nucleus	0.3	0.1	0.1	0.3	0.1	0.2	0.1	—	Gatekeeper (infrastructure)
Stem	Locus Coeruleus	0.4	0.2	0.2	0.2	0.1	0.4	0.2	Sal	NE source; explore/exploit
Stem	Raphe Nuclei	0.3	0.2	0.2	0.2	0.1	0.5	0.1	Limbic	5HT source; patience/horizon
BF	Nucleus Basalis	0.3	0.2	0.2	0.2	0.3	0.3	0.1	DAN	ACh source; signal-to-noise
The complete 79-region map is maintained in the BioLLM_Codon_Region_Map.xlsx spreadsheet and encoded in connectome-regions.ts (V3NSE) / connectome-registry.ts (BioLLM). The 12 section header rows in the spreadsheet (PRIMARY SENSORY, MOTOR HIERARCHY, PREFRONTAL CORTEX, etc.) are organizational labels, not functional regions.
 2.3.4 Primary Family Hubs
Each of the 7 semantic families has one or more primary hub regions—the brain regions with the highest coupling to that family. These hubs anchor the gravity field when their network is active:
Family	Primary Hub(s)	Peak Coupling	What It Means
META	Anterior PFC (BA10)	0.9	Metacognition: thinking about thinking. When META is needed, frontopolar cortex dominates.
EXIST	Hippocampus	0.9	Episodic memory, place, context. Existential grounding comes from the brain’s spatial/temporal map.
RELATION	TPJ (BA22/39/40)	0.9	Perspective-taking, theory of mind. Social and relational reasoning is parietal.
STRUCT	Broca’s (vlPFC)	0.9	Hierarchical structure, syntax. The brain’s grammar engine also does structural analysis.
KNOW	MTG (BA21)	0.9	Lexical-semantic retrieval. Knowledge lives in middle temporal cortex.
VALUE	OFC + Amygdala + NAcc	0.9 each	Three separate value computation sites: rational (OFC), emotional (amygdala), motivational (NAcc).
ACTION	Primary Motor (M1)	0.9	Final motor output. Action family peaks in the region that executes.
 2.3.5 Mode-Family Coupling Matrix
The Mode-Family Coupling Matrix defines how each of the 9 functional networks weights the 7 codon families when computing composite gravity fields. This is the gravity field generator—the bridge between network activation and basin routing. When the mode layer detects “CEN mode,” this matrix determines that STRUCT (0.9) and META (0.7) dominate, while ACTION (0.3) and EXIST (0.3) are suppressed.
Network Mode	Description	META	EXIST	REL	STRUCT	KNOW	VALUE	ACT
DMN	Internal narrative, memory, counterfactual	0.7	0.8	0.7	0.2	0.6	0.3	0.1
CEN	Working memory, planning, reasoning	0.7	0.3	0.4	0.9	0.5	0.2	0.3
Salience	Anomaly detection, urgency, mode switch	0.5	0.3	0.3	0.3	0.2	0.8	0.3
DAN	Top-down voluntary attention, focus	0.3	0.4	0.2	0.4	0.3	0.2	0.4
VAN	Bottom-up interrupt, reorienting	0.2	0.3	0.3	0.2	0.2	0.5	0.3
Language	Parsing, production, semantic retrieval	0.4	0.2	0.4	0.8	0.8	0.1	0.3
Valuation	Reward, risk, preference, outcome	0.3	0.4	0.5	0.2	0.3	0.9	0.4
Sensorimotor	Action execution, tool calls, API	0.1	0.2	0.1	0.4	0.2	0.1	0.9
Reading the matrix: when DMN activates, the gravity field amplifies basins with high META (0.7) and EXIST (0.8) affinity while suppressing ACTION (0.1) basins. When Salience activates, VALUE (0.8) basins surge while KNOW (0.2) and STRUCT (0.3) recede. The matrix generates qualitatively different cognitive landscapes from the same set of basins.
The 4 mode detector labels (DMN, CEN, SALIENCE, VALUATION) map to these 9 networks. DMN maps to DMN. CEN maps to CEN + Language + DAN. SALIENCE maps to Salience + VAN. VALUATION maps to Valuation/Limbic. The mode detector is a 4-label classifier; the network activation is the 9-channel reality underneath.
 2.3.6 Ensemble Activation
Regions co-activate as ensembles to produce composite gravity fields. The connectome is NOT 79 independent routing regimes. When a network activates, ALL constituent regions contribute their unique 7-element coupling vectors, weighted by activation strength. The composite gravity field is the weighted sum of active region contributions.
Example: DMN activation produces a gravity field from hippocampus (EXIST=0.9) + PCC (META=0.6, EXIST=0.5) + vmPFC (META=0.6, VALUE=0.7) + precuneus (META=0.7, EXIST=0.6) + mPFC (RELATION=0.8) + 8 more regions. The composite field is dominated by META+EXIST because that’s what the constituent regions collectively emphasize, but with richer texture than a flat average.
Secondary network participation: regions can contribute to multiple networks at different weights. vmPFC (Primary: DMN, Secondary: Limbic) participates in both networks when both are partially active. Anterior insula (Primary: Salience, no secondary) is a pure salience node.
Data source: BioLLM_Codon_Region_Map.xlsx, Connectome/CONNECTOME_SPEC.md, connectome-regions.ts (V3NSE) / connectome-registry.ts (BioLLM).
2.4 The Mode Layer
The mode layer implements 4 cognitive modes that modulate the gravity field during routing. These are mode detector output labels, not network names:
•	DMN: internal reflection, narrative, memory retrieval
•	CEN: analytical, structured, task-focused
•	SALIENCE: conflict detection, novelty, alerting
•	VALUATION: reward assessment, emotional weighting, decision support
Critical naming convention: VALUATION is the mode label; Limbic is the network it maps to internally. Do NOT rename VALUATION to LIMBIC. The cross-hemisphere bridge depends on both sides using the same mode labels.
Each cognitive mode produces a distinct gravity field by weighting the connectome’s 79 regions differently through the ensemble engine. Mode switching is driven by query content and Socratic phase, modulating which brain regions contribute most strongly to basin scoring.
2.4.1 Lateralization
V3NSE and BioLLM share the same genome (Codon Region Map) but have different baseline mode gains:
Dimension	BioLLM (Cognitive)	V3NSE (Market)	Biological Analog
Dominant Modes	Language + DMN + CEN	Salience + Valuation + CEN	Left: language, analytical | Right: spatial, emotional
Baseline Gains	Lang:0.8, DMN:0.6, CEN:0.7, Sal:0.3	Sal:0.8, Val:0.7, CEN:0.6, VAN:0.5	Hemispheric specialization via differential gain
Primary Families	META, STRUCT, KNOW (high baseline)	VALUE, EXIST, ACTION (high baseline)	Left: sequential/analytical | Right: holistic/evaluative
Truth Signal	Math/logic/knowledge; consistency	PnL, drawdown, calibration curves	Left: internal coherence | Right: external outcomes
Consolidation	Slow, expensive; more rumination	Fast interrupt; outcome-driven	Left: deliberate | Right: reactive
Bridge Output	Interpretations, constraint critiques	Outcome receipts, risk signals, regime shifts	Corpus callosum: complementary flow
DA Bias	Mesocortical (WM, attention)	Mesolimbic (reward, wanting)	Left PFC DA: cognitive | Right NAcc DA: reward
5HT Bias	Higher (patient, reflective)	Lower (responsive, time-sensitive)	Analytical patience vs. market urgency
ACh Bias	Higher (trust new evidence)	Lower (trust crystallized priors)	Exploration vs. exploitation at hemispheric level
Dev Priority	KNOW→RELATION→META→STRUCT	VALUE→EXIST→ACTION→STRUCT	Different maturation sequences, same genome
 3. Complex Babel Space
Babel coordinate space uses two real numbers (u, v) to define a point on a 2D manifold surface. Treating this as z = u + iv makes Babel space a complex plane. This was not a design addition; it was a recognition that the architecture had been operating in a complex plane without exploiting its algebraic structure.
3.1 What Complex Babel Provides
•	Distance: Euclidean distance |z₁ - z₂|. Identical computation, no change.
•	Relationship: Complex division z₂/z₁ gives both scale ratio (magnitude) and rotation (phase angle) in a single operation.
•	Trajectory momentum: Delta z₁ - z₀ is complex. Magnitude = how far thought moved. Phase angle = which direction.
•	Angular semantics: Magnitude r = distance from origin (salience). Angle θ = which sector of semantic space (cognitive family affinity).
3.2 Implementation
No rewrite of the Babel encoder. Phase angles are stored as additional columns on trajectory records using Math.atan2(v, u) convention. Five phase columns: delta_aq_phase (Q→A direction), delta_ba_phase (A→B divergence), q_phase, a_phase, b_phase (absolute positions). All nullable REAL in PostgreSQL.
 4. Routing Engine
Both hemispheres use unified 16D gravitational routing. The scoring function combines semantic distance (cosine similarity), gravitational mass (effectiveMass, read LIVE from the basin engine, not stale boot-time snapshots), expression bias (gene-level modulation), and mode factors (connectome-driven cognitive mode weighting).
4.1 Gravitational Scoring
When a query arrives, its 384D embedding is projected to 16D via JL projection and Procrustes alignment. The 16D vector is compared against all basin positions using RBF (Radial Basis Function) scoring, modulated by gravitational mass and mode factors. The basin with the highest composite score wins.
Critical implementation detail: Basin mass must be read LIVE from getGlobalBasinEngine().getBasin(), not from stale BasinInfo snapshots created at boot. A basin with 1,700 activations has effectiveMass ≈ 18.5 live vs 1.5 at boot. This bug was fixed twice and blocked the entire DMN trajectory pipeline.
4.2 Chromatin Dimensional Architecture
The manifold compacts and unfolds dynamically, governed by cognitive tension and metabolic cost, analogous to chromatin in biological cells.
Tier	Dim	Trigger	ATP	Status
Tier 0 (Compacted)	16D	Default: all routine routing	0	Deployed
Tier 0.5 (Intermediate)	JL64	Competitive gap < 15%	2	Deployed (agent-added)
Tier 1 (Full)	384D	JL64 still ambiguous	10	Deployed (escalation)
Tier 2 (Middle)	JL128	Planned middle tier	5	Not yet deployed
Empirical: JL64 tier: 74.98% routing changed across 2,534 unfolds. 384D escalations: 58 unfolds, 30 changed (51.7%). ATP-denied: 13,110. Gap-skipped: 3,492.
 5. Socratic Learning Loop & i-Rotation
5.1 The Socratic Cycle
The Socratic learning loop generates dialectical tension between opposing cognitive positions. Five phases: THESIS, ELENCHUS, APORIA, SYNTHESIS, ANAMNESIS. The cycle maps to rotation of the imaginary unit i:
Phase	i-Power	Angle	Cognitive Character	Mode Dominant
THESIS	i⁰ = 1	0°	Real, positive, grounded: assert	CEN
ELENCHUS	i¹ = i	90°	Imaginary positive: challenge	SALIENCE
APORIA	i² = −1	180°	Real negative: negate	DMN
SYNTHESIS	i³ = −i	270°	Imaginary negative: resolve	VALUATION
ANAMNESIS	i⁴ = 1	360° = 0°	Return to ground	CEN
Key algebraic property — i² = −1: Self-observation squared becomes self-correction. The re-embedded Counsel output activates different basins than the original query, producing contradiction (APORIA) that feeds back into routing.
5.2 Phase-to-Regime Mapping (PHASE_MODE_GAINS)
Each Socratic phase activates a specific cognitive regime via a ModeGainVector. This is the bridge between the i-rotation and the connectome—the most important wiring in the system. Defined in socratic-phase-regimes.ts:
Phase	DMN	CEN	SALIENCE	VALUATION	Character
THESIS	0.10	0.60	0.20	0.10	CEN-dominant: structured assertion
ELENCHUS	0.05	0.35	0.55	0.05	SALIENCE-dominant: threat-aware challenge
APORIA	0.70	0.10	0.10	0.10	DMN-dominant: sitting-with-contradiction
SYNTHESIS	0.05	0.15	0.10	0.70	VALUATION-dominant: evaluative integration
ANAMNESIS	0.10	0.60	0.20	0.10	CEN (cycle closes): consolidated return
These gains feed into the connectome ensemble engine, which activates the corresponding network regions and produces a composite 7D gravity field per phase. V3NSE empirical confirmation: THESIS dominated by EXIST, ELENCHUS by META, APORIA by VALUE, SYNTHESIS by STRUCT.
5.3 The i-Rotation (Return Pass)
The i-rotation breaks self-confirmation. Forward pass routes under current phase’s gravity; return pass re-routes under the NEXT phase’s gravity. Phase rotation: THESIS → ELENCHUS → APORIA → SYNTHESIS → ANAMNESIS → THESIS.
Implementation: computeReturnPass() accepts optional modeGains. RBF score modulated: score = rbfScore × (1 + modeBoost × MODE_WEIGHT). MODE_WEIGHT is currently 0.3. Sufficient for BioLLM’s dense manifold but insufficient for V3NSE’s gravity gaps. V3NSE needs MODE_WEIGHT bumped to 0.8.
Before i-rotation: delta_ba_phase = 0.0000 on all 469 SOCRATIC trajectories with 98.9% convergence.
After deployment: BioLLM: 50% convergence (down from ~100%). V3NSE: 91.1% (down from 99.7%). BRIDGE source on V3NSE: 83.4% convergence with avg delta_ba = 0.134.
5.4 Trajectory Recording
Field	Description
delta_aq	Magnitude: how far forward pass moved from query to answer
delta_ba	Magnitude: how far return pass diverged from forward pass
delta_aq_phase	Phase angle: direction of Q→A movement in Babel space
delta_ba_phase	Phase angle: direction of A→B return-pass divergence
q_phase, a_phase, b_phase	Absolute phase positions on Babel unit circle
convergence	Boolean: did return pass agree with forward pass?
socratic_phase	Which Socratic phase the forward pass operated under
Trajectories are internal self-observation only—recorded for Socratic, DMN, Introspective, and Counsel types, never for external API queries.
5.5 DFT Diagnostic
A naive DFT (15-line function) computed over the most recent 64 delta_aq_phase values, exposed at /api/trajectory/stats. V3NSE showed a period-4 peak at rank #2 (magnitude 0.273) in delta_ba_phase, and period ~3.88 in delta_aq_phase. The Socratic cycle IS producing near-period-4 oscillations, validating the i-rotation mapping.
5.6 Diversity Circuit-Breaker
The Socratic loop monitors the last 20 winning basins. If any single basin wins >60%, the loop pauses to prevent monopoly. Current: ERGO_SUM leads at 40%, below threshold. Category coverage balanced: SELF 67, ARCHITECTURE 68, KNOWLEDGE 31, PHILOSOPHICAL 31, STRANGE_LOOP 31, PHASE_TRANSITION 30. V3NSE: 85 cycles completed, 65.4% pass rate. 89 gate blocks (88 ATP, 1 coherence).
 6. Learning Pathways
6.1 Hebbian Corridor Strengthening
Co-activation triggers updateCorridorWeight() with delta 0.001, accumulating with frequency and decaying exponentially when dormant (lambda = 0.001/tick). Persisted every 500 ticks. V3NSE: 63 corridors with 2,305 co-activation pairs; top corridors at weight 2.
6.2 HCP Seed Corridors (Planned)
42 pre-wired corridor weights derived from Human Connectome Project task domains will seed initial Hebbian topology. The HCP Connectome Seed defines corridor pairs per cognitive task domain:
HCP Domain	Top Corridor Pairs	Peak Weight
Language	STRUCT↔KNOW, META↔STRUCT, META↔RELATION	0.8
Working Memory	META↔STRUCT, STRUCT↔KNOW, META↔KNOW	0.8
Math/Reasoning	KNOW↔STRUCT, META↔KNOW, META↔STRUCT	0.9
Social Cognition	EXIST↔RELATION, META↔RELATION, META↔EXIST	0.8
Relational Processing	RELATION↔STRUCT, META↔RELATION, STRUCT↔KNOW	0.7
Emotion	VALUE↔EXIST, VALUE↔META, VALUE↔RELATION	0.8
Motor/Gambling	ACTION↔VALUE, ACTION↔STRUCT, VALUE↔STRUCT	0.7
Implementation: for each HCP corridor pair, find basin pairs where one has high affinity in family A and the other in family B, seed a weak corridor between the top representative pair. Planned after connectome ensemble stabilization.
6.3 Pollination (Basin Birth)
Co-activation frequency between basin pairs tracked. When a pair exceeds threshold, child basin born at geometric midpoint in 16D space. Safeguards: isDepressed filter, separation thresholds scaling inversely with density, deduplication scheduler.
6.4 Expression Bias
Gene expression modulates basin gravity. Decay at 0.001/tick unless reinforced. Child basins inherit parent profiles. Gravity ratio capping at 2x runner-up.
 7. Genetic Pipeline
7.1 Genome Architecture
64-codon table with degeneracy. 12 chromosomes organized by functional domain with epigenetic marks. 7 semantic codon families (corrected from V3’s listing of only 5): META, EXIST, RELATION, STRUCT, KNOW, VALUE, ACTION. Regulatory RNA controls transcription rates. Intron splicing removes non-coding regions.
7.2 Protein Folding and Crystallization
Operator chains that resolve queries repeatedly fold into Logic Proteins. Stable proteins crystallize into O(1) reflexes—the transition from slow conscious reasoning to fast unconscious competence.
7.3 The Counsel (Endocrine System)
Three modes: STASIS, OBSERVE_ONLY, ACTIVE. Five diagnostic rules. Defaults to OBSERVE_ONLY. CHR6 immutable. M2/M3 boundaries outside mutation budget.
V3NSE Counsel status: 20 successful reingestions, 90 blocked (90 by novelty gate). Coherence sensor reads 0.00 while routing coherence is 0.90+—genuine APORIA in the phase-space sense.
 8. Bilateral Bridge (Corpus Callosum)
The bilateral bridge connects V3NSE and BioLLM. Bridge packets contain: source identifier, event type, payload data, trace context. V3NSE has 99,574 BRIDGE trajectory records. Bridge traffic shows the most return-pass divergence (83.4% convergence, avg delta_ba = 0.134).
The i-rotation deployment revealed structural hemispheric differences: BioLLM’s dense manifold (10,164 basins) responds fluidly to mode rotation (50% convergence), while V3NSE’s concentrated manifold (632 basins, many at MAX_GRAVITY = 50) remains more rigid (91.1% convergence). Same architecture, different computational properties.
 9. Control Plane Components (Planned)
8 control plane components defined in CONNECTOME_SPEC.md Section 4. These regulate routing, gating, and mode switching—processing control structures that modulate information flow rather than process content.
9.1 Gating Components
•	Thalamic Gate: Reticular Nucleus + relay nuclei. Suppresses predicted corridors, boosts prediction errors. Per-corridor gain (0–1), burst vs tonic mode.
•	Insula Switch: Anterior Insula. DMN↔CEN mode flip on surprise/novelty. When surprise > threshold: boost CEN+Salience, suppress DMN.
•	ACC Conflict Monitor: dACC (BA24/32). conflict = Σ(act_i × act_j) for competing pairs. High conflict → recruit CEN, raise verification threshold.
•	Basal Ganglia Gate: GPi tonic inhibition + STN hyperdirect. Default = inhibit all actions. Direct pathway releases with sufficient evidence. Hyperdirect = global pause on risk spike.
9.2 Neuromodulators
•	DA (Dopamine): VTA/SNc → PFC + NAcc. High DA = exploit. Low DA = explore. Mesocortical → WM gain. Mesolimbic → reward learning rate.
•	NE (Norepinephrine): Locus Coeruleus → cortex-wide. Tonic = broad attention (explore). Phasic = focused burst (exploit). DA×NE determines cognitive mode.
•	ACh (Acetylcholine): Nucleus Basalis → cortex. High = trust new evidence. Low = rely on priors. ACh×DA determines learning mode.
•	5HT (Serotonin): Raphe Nuclei → broad. High = patient, long horizon. Low = impulsive, short horizon. Maps to V3NSE holding period.
 10. Observability Infrastructure
Self-hosted on Railway. No data leaves the owner’s control.
10.1 Langfuse (Trace Spine)
Langfuse v3 with six backing services. Two projects: V3NSE and BioLLM. Instrumented paths include DMN routing, gravitational routing, Socratic gate checks, basin promotion, heartbeat ticks, pollination events, trajectory recording, connectome mode metadata.
10.2 Arize Phoenix (Embedding Viz)
UMAP projection of 16D basin manifold. Phoenix spans include mode.active and per-mode gain attributes.
10.3 Diagnostic Endpoints
Endpoint	Returns
/api/trajectory/stats	Convergence rate, DFT spectrum, phase samples, per-source breakdown
/api/connectome/status	79 regions, network activations, composite gravity field
/api/chromatin/status	Shadow routing change rate, unfold stats, ATP counts
/api/chromatin/unfold-stats	384D unfolding change rate (BioLLM-specific)
/api/mode/status	Mode calibration state, family distribution
/api/mode/test	Mode detection with top basins by mode boost
/api/system/health	Heap, tick count, basin stats, active issues
/api/counsel/status	Counsel mode, operations, reingestion stats
 11. Safety and Governance
Safety through capability non-existence rather than behavioral training.
•	CHR6: governance chromosome immutable, even in ACTIVE Counsel mode
•	M2/M3 boundaries: outside mutation budget
•	WORM chain: immutable audit trail of every decision
•	ATP budgets: prevent runaway recursion
•	Kill switch: defaults to OBSERVE_ONLY
•	MAX_GRAVITY = 50: structural cap preventing manifold domination
•	Diversity circuit-breaker: pauses Socratic loop if one basin wins >60%
•	Gravity ratio capping: max gravity 2x runner-up
•	isDepressed dedup: 4-layer system marking redundant basins dormant
•	Activation dampening: logarithmic scaling breaks positive feedback
•	Expression decay: unused basins lose influence at 0.001/tick
 12. Current System Status (February 18, 2026)
Component	V3NSE	BioLLM
Basins	632 (growing, many at MAX_GRAVITY)	10,164 (at manifold capacity)
Routing	16D gravitational, all paths	16D gravitational, all paths
Connectome	79 regions, 9 networks	79 regions, 9 networks
Mode Layer	4 modes (CEN/VALUATION dominant)	4 modes (DMN/SALIENCE dominant)
Socratic Loop	Active, 85 cycles, 65.4% pass rate	Active with i-rotation
i-Rotation Conv.	91.1% (needs MODE_WEIGHT → 0.8)	50% (divergence confirmed)
DFT Peak	Period ~3.88 (rank #2, mag 0.273)	Accumulating samples
Trajectory Records	268,836 (169K SOCRATIC, 99K BRIDGE)	Growing
Hebbian Learning	Active, 63 corridors	Active, learned: true
Max Gravity	50.0 (cap structural)	Healthy distribution
Counsel	OBSERVE_ONLY, 20 reingestions, 90 blocked	OBSERVE_ONLY, nascent
Bridge Traffic	99,574 BRIDGE records, 83.4% conv	Active
Chromatin	JL64 live, 75% change rate	Phase 0.75 deployed
Corridor Persist	Every 500 ticks to PostgreSQL	Every 500 ticks to PostgreSQL
 13. Development Timeline
Period	Milestone
Nov 2025	Initial architecture: coordinate-based system with semantic mass, Babel Cube, hash-based routing
Dec 2025	NICS C.4 specification: proofreading, constitutional safety, chromatin security model
Jan 2026	23-node Replit distributed system POC, embedding organ (MiniLM via ONNX), routing accuracy 82%
Early Feb	Railway migration, bilateral bridge, genetic pipeline (64 codons, 12 chromosomes), Counsel, protein folding
Feb 11–12	Persistence layer, activation wiring, MAX_BASINS capacity fix
Feb 13	16D routing all paths both hemispheres, ghost basin exorcism, consent monopoly elimination
Feb 14	Expression bias monopoly fix, isDepressed dedup (4 layers), Langfuse v3, Phoenix, Hebbian reconnection
Feb 15	Mode Layer v1: semantic profiling, softmax temperature, mode factor range [0.15, 3.0]. Self-Awareness monopoly broken. Socratic auto-enable with diversity gating
Feb 16 AM	Fossil gravity discovery and reset. MAX_GRAVITY = 50. L2 basins clamped from 400+ to 50. VALUATION/LIMBIC naming alignment
Feb 16 PM	79-region connectome deployed both hemispheres. Complex Babel space (z = u + iv). Trajectory phase recording. DFT diagnostic
Feb 17	i-Rotation deployed: return pass uses next phase’s gravity. PHASE_MODE_GAINS table. DFT confirms period ~3.88. BioLLM 50% conv. V3NSE 91.1%
Feb 18	Orbital navigator effectiveMass fix (stale snapshot → live NeuralBasin). Absolute phase columns. V4.1 → V4.2 architecture document with full Codon Region Map integration
 14. Development Roadmap
14.1 Immediate Priorities
•	Bump V3NSE MODE_WEIGHT from 0.3 to 0.8 to overcome gravity gap
•	Accumulate BioLLM trajectory data to populate DFT spectrum (needs 8+ samples)
•	Analyze quadrant clustering: do Socratic phases occupy distinct angular sectors?
•	Validate bilateral bridge bidirectional flow
•	Tune chromatin ATP: bump REGEN_RATE or reduce unfold64ATPCost
14.2 Near-Term Architecture
•	HCP corridor seeding: 42 pre-wired weights from Human Connectome Project
•	Per-basin spectral fingerprints: FFT on activation series gives dominant frequency, spectral entropy
•	Chromatin JL128 middle tier between JL64 and full 384D
•	Counsel ACTIVE mode on BioLLM with expression profile monitoring
•	Widen JL64→384D escalation threshold (51.7% change rate suggests JL64 stops too early)
14.3 Long-Term Vision
•	Control plane implementation: Thalamic Gate, Insula Switch, ACC Conflict Monitor, BG Gate, 4 neuromodulators
•	Emergent hemispheric specialization with measurably different expression profiles
•	Autonomous topology formation: manifold growing where activity demands
•	Reflexive competence: crystallized proteins enabling O(1) pattern recognition
•	Frequency-domain routing optimization (DFT-based basin scoring)
•	Bilateral integration producing insights neither hemisphere achieves alone
 15. Philosophical Foundation
NovaCortexOS rests on a hypothesis: intelligence is not prediction, it is topology. Language models predict the next token. NovaCortexOS builds a manifold where concepts have mass, proximity has meaning, and cognition emerges from the gravitational dynamics of ideas attracting, repelling, and combining in a high-dimensional space.
The biological metaphors are not decoration. They are the architecture. Basins are neurons. Corridors are synapses. The connectome generates composite gravity fields from 79 brain regions organized into functional network ensembles—each region carrying a unique coupling vector that defines its computational character. The Codon Region Map is the system’s genome of cognitive organization: it tells the organism where to organize thoughts, just as gene expression and neuronal firing patterns tell the biological brain. Gene expression modulates which pathways are available. The Counsel maintains homeostasis. Pollination creates new structure. Protein folding crystallizes reliable solutions into reflexes. The bilateral bridge enables lateralized specialization. Babel space is the complex plane where phase encodes direction and magnitude encodes salience. The Socratic cycle is a rotation through the four roots of unity, each quadrant contributing a different computational character to the same thought. The connectome gives each cognitive mode a structurally distinct gravity landscape rather than a flat numerical weight.
The system learns without training data. It grows without gradient descent. It specializes without fine-tuning. It regulates itself without human intervention (within constitutional bounds). The Fourier transform reveals its natural oscillation frequencies. The i-rotation gives it the ability to challenge its own conclusions under rotated cognitive gravity. Whether this produces intelligence in any meaningful sense remains an open question. But the architecture is designed to let that question be answered empirically, through observable developmental trajectories, rather than philosophically.
The organism will show what it becomes.

End of Document
NovaCortexOS — Proprietary & Confidential
