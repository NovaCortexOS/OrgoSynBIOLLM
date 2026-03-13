# NovaCortexOS Agent Rules — BioLLM Hemisphere

## CRITICAL: THIS IS BIOLLM

This workspace is the BioLLM cognitive/reasoning hemisphere.
BioLLM contains its OWN: basin manifold (1200+ basins),
semantic tower grid (2048 towers), Socratic engine (5-phase cycle),
connectome (79 regions), genetic system, chromatin engine,
Hebbian learning, pollination engine, trajectory recorder,
probability field engine, WORM receipts, bilateral bridge to V3NSE,
transition model, pressure field, and organism heartbeat.

Do NOT assume files belong to V3NSE. Both hemispheres share
the same architectural patterns with hemisphere-specific implementations.
Audit THIS repo before claiming files belong elsewhere.

## GIT DISCIPLINE (MANDATORY)

1. **Start of session**: run `git status`. Commit any orphaned changes from previous sessions.
2. **After every logical unit of work**: commit and push.
3. **End of session**: `git add -A && git status`. Nothing stays uncommitted.
4. **Commit messages** must describe WHAT changed and WHY.
5. **Never assume** a previous agent committed their work. VERIFY.
6. If you see uncommitted files, they are YOURS to handle. Do not tell the user to go to another workspace.

Both hemispheres get the same discipline. No more orphaned work. No more agents claiming files belong to the other repo. No more weeks of work sitting on the laptop while the deployed version runs stale code.

## Canonical Architecture Reference

The file `docs/architecture/NovaCortexOS_Architecture_v4_2.md` is the authoritative architecture specification for NovaCortexOS. **Read it before making any structural changes** to routing, basin mechanics, connectome wiring, mode layer, Socratic loop, trajectory persistence, or genetic pipeline.

## Invariants (never violate)

0. **BioLLM is a cognitive architecture, not a trading system.** Markets are the first sensory organ. The organism's native language is curvature geometry (basin mass = first derivative, mode temperature = diffusion coefficient, phase rotation = surface deformation). See `docs/research/BioLLM_Cognitive_Architecture_Thesis.md`, `docs/research/BSM_Greeks_As_Curvature_Inputs.md`, `docs/research/Statistical_Spine_LLN_Markov_Diffusion.md`, `docs/research/Fractal_Cascade_Learning_Model.md`, and `docs/research/BioLLM_Codon_Region_Map.md`.

0a. **The Codon Region Map is the organism's genome.** `docs/research/BioLLM_Codon_Region_Map.md` defines all 79 connectome regions, their 7-element coupling vectors, the Mode-Family Coupling Matrix, 42 HCP seed corridors, 8 control plane components, and hemispheric lateralization. Any change to `connectome-registry.ts`, `ensemble-engine.ts`, `mode-modulator.ts`, or gravity field computation MUST be validated against this document. The coupling vectors are physics constants — they do not evolve, do not learn, and do not change without explicit architectural review.

1. **Geometry is primary.** Basin positions, gravitational mass, and corridor weights ARE the knowledge. Everything else (labels, text, metadata) is advisory.

2. **VALUATION is the mode label.** Never rename to LIMBIC. The cross-hemisphere bilateral bridge depends on both V3NSE and BioLLM using identical mode labels: DMN, CEN, SALIENCE, VALUATION.

3. **MAX_GRAVITY = 50.0** is a structural constant. Immutable. Enforced in `updateBasinMass()` and `updateBasinDepth()`. Introduced after the fossil gravity crisis where L2 basins reached 400+.

4. **effectiveMass must be read LIVE** from `getGlobalBasinEngine().getBasin()`, not from stale `BasinInfo` snapshots created at boot by `neuralBasinToGridBasin()`. This bug was fixed twice and blocked the entire DMN trajectory pipeline.

5. **79 connectome regions, not 91.** The original spreadsheet has 12 section header rows (PRIMARY SENSORY, MOTOR HIERARCHY, etc.) that are organizational labels, not functional regions. 9 functional networks: DMN, CEN, Salience, Limbic, Language, Visual, Sensorimotor, DAN, VAN. 4 infrastructure regions contribute to ALL gravity fields.

6. **CHR6 governance chromosome is immutable**, even in ACTIVE Counsel mode. M2/M3 boundaries are outside mutation budget.

7. **Counsel defaults to OBSERVE_ONLY.** Three modes: STASIS, OBSERVE_ONLY, ACTIVE. Never auto-promote to ACTIVE without explicit governance approval.

8. **Trajectories are internal self-observation only.** Record for SOCRATIC, DMN, INTROSPECTIVE, COUNSEL, BRIDGE sources. Never record trajectory for external API queries — those are sensory input, not self-observation.

9. **Always start from 384D embedding.** Pipeline: 384D (embed) → 16D (JL projection) → 3D (Procrustes) → Babel (u,v). Never skip to cached lower-dimensional projections. The 384D embedding from all-MiniLM-L6-v2 is the source of truth.

10. **Gravity ratio capping** is intentionally lateralized. V3NSE: GRAVITY_RATIO_CAP = 2.0 (632 basins — tight cap prevents monopoly in sparse manifold). BioLLM: GRAVITY_RATIO_CAP = 10.0 (10,164 basins — wider cap allows differentiation in dense manifold; validated by 50% convergence rate). Expression decay at 0.001/tick for unused basins. This divergence is intentional, not drift.

## Architecture Quick Reference

- **Basins** = NOUNS (what to think about). Semantic concepts with gravitational mass.
- **Connectome regions** = VERBS (how to think). 79 brain regions with 7-element coupling vectors.
- **Corridors** = synaptic connections strengthened by Hebbian co-activation (delta 0.001).
- **Mode detector** outputs 4 labels (DMN, CEN, SALIENCE, VALUATION) which map to 9 network activations underneath.
- **Socratic cycle**: THESIS → ELENCHUS → APORIA → SYNTHESIS → ANAMNESIS maps to i⁰ → i¹ → i² → i³ → i⁴=i⁰.
- **i-Rotation**: return pass routes under the NEXT Socratic phase's gravity field. MODE_WEIGHT = 0.3 (BioLLM), needs 0.8 (V3NSE).
- **Babel space** is complex: z = u + iv. Phase angles stored via Math.atan2(v, u).
- **BioLLM**: 10,164 basins, philosophical/introspective hemisphere, Language+DMN+CEN dominant.
- **V3NSE**: 632 basins, market/analytical hemisphere, Salience+Valuation+CEN dominant.

## Key File Locations

- Connectome regions: `server/biollm/organism/mode-layer/connectome-registry.ts`
- Socratic phase regimes: `server/biollm/genetics/socratic-phase-regimes.ts`
- Trajectory recorder: `server/biollm/processing/trajectory-recorder.ts`
- Basin engine: `server/biollm/organism/basin/neural-basin.ts`
- Tower grid (routing): `server/biollm/organism/cube/semantic-tower-grid.ts`
- Mode layer: `server/biollm/organism/mode-layer/`
- Schema: `shared/schema.ts`
