# NovaCortexOS BICCN-Calibrated RegionProfile Integration

## Master Implementation Checklist

**Updated**: Thursday, March 13, 2026 — 5:00 AM CST
**Corrected sequencing**: Genotype (gene expression) precedes Phenotype (cell-type derivation)

---

## Cardinal Rules — Never Violate

1. **AUGMENT ONLY.** Never delete or replace working architecture. Every change wraps existing behavior.
2. **ONE VARIABLE AT A TIME.** Never change two systems simultaneously. Deploy, validate, then proceed.
3. **VALIDATE BEFORE NEXT STEP.** Every phase has explicit validation criteria. Do not advance until met.
4. **BIOLOGICAL GROUND TRUTH OVERRIDES FORMULAS.** If the data contradicts known biology, the biology wins.
5. **PRESERVE PROVENANCE.** Every parameter tagged MEASURED, CROSS_MAPPED, or ESTIMATED. Never lose the tag.
6. **GENOME IS PERMANENT.** No decay. No erasure. Learned magnitudes persist indefinitely. Winding controls access.
7. **GENOTYPE PRECEDES PHENOTYPE.** Gene expression is upstream of cell-type proportions. Derive from the cause.
8. **DOCUMENTATION COMMITS AND CODE COMMITS ARE ALWAYS SEPARATE.** Agents canonicalize freely. They deploy only when the builder says deploy.

---

## Status Tracker

| Phase | Status | Date | Notes |
|-------|--------|------|-------|
| 0A: BioLLM Prediction Buffer | DONE | Mar 7 | Path fix commit 378b53a. 9,855+ updates. |
| 0B: Threshold Rescaling | DONE | Mar 9 | V3NSE: linear remap 0.03-0.16. BioLLM: x0.05. |
| 0C: ATP Metabolic Layer | DONE | Mar 9-11 | V3NSE: 240 explores, tires correctly. BioLLM: ATP spent 9 units (first ever). |
| 0D: V3NSE Genome Persistence | DONE | Mar 11 | 732+ writes. Genome restored across restart (4 Postgres checkpoints). Chromatin specializing (4,977/5,056 silenced). |
| 0E: Sensory Gate | DONE | Mar 11 | Both hemispheres. Routing monopoly broken. V3NSE: 3->11 basins. BioLLM: 25/25, 22 unique towers. |
| 0F: BICCN Calibration Spec | DONE | Mar 11 | docs/biccn-calibration-spec.ts on both repos. 35 genes, 7 modules, typed provenance. |
| 0G: Railway Deploy Sync | DONE | Mar 12 | 9-day gap discovered and resolved. All commits now live on Railway for both hemispheres. |
| 0H: Infrastructure Fixes | SHIPPING | Mar 13 | WORM ON CONFLICT, Lorenz reinit, Watchdog 12s. Three files, no cognitive impact. |
| 1: M1 Gene Expression | DONE | Mar 11 | 76,533 nuclei. gateThreshold +0.005, stdRate +0.008, prodPriority -0.028. branchPlast abandoned. projClass corrected. |
| 2: M1 Phenotype Derivation | DONE | Mar 11 | Two-layer formulas validated. 3/6 MEASURED within 3%. |
| 3: Three-Region Anchor | DONE | Mar 12-13 | M1 + MTG + V1 from 100,312 nuclei. All four gradients hold. Phase 3 gate OPEN. Calibrated profiles deployed and validated (6 active regions, MPFC/HYPOTHALAMUS/RAPHE new). |
| 4: Expand to All Allen Regions | IN PROGRESS | Mar 13 | Multi-area dataset in workspace: A1C (6,703), S1ul (3,188), S1lm (2,805), M1lm (3,371), M1ul (2,864), CgG (6,279). Same pipeline. |
| 5: Cross-Map Remaining ~50 | NOT STARTED | | Nearest measured neighbor + anatomical adjustment. Claude task. |
| 6: Error-Weighted Gravity Field | NOT STARTED | | G[d] = sum(precision x error x genome x winding x coupling). |

---

## Blocking Issues — Current as of March 13

### Issue 1: BioLLM Gravity Flatlines During Extended Idle

Observed Tuesday night (zero gravity). Thursday morning: RETICULAR_FORM persisted as sole active region through 11.5 hours idle. May have partially self-resolved through accumulated Hebbian writes.

**Status**: MONITORING. If gravity flatlines again, deploy brainstem arousal floor bypass.

### Issue 2: WORM Duplicate Key — SHIPPING

`INSERT ... ON CONFLICT (receipt_id) DO NOTHING` in storage.ts. Stops 86-89 receipt loss per flush cycle.

### Issue 3: Lorenz Divergence — SHIPPING

z=148.56 (should be 5-45). Clamp after RK4 integration, reset to (1,1,25) if divergent.

### Issue 4: Watchdog Threshold — SHIPPING

5000ms -> 12000ms in heartbeat-types.ts. Eliminates false alarms during DEEP.

### Issue 5: prodPriority Formula Limitation (Identified Mar 12)

FEZF2 expression in non-motor regions does not mean motor output. MTG has FEZF2+ neurons that project to pulvinar/SC for attention, not spinal cord for movement. Current resolution: keep prodPriority at authored values for non-motor regions, tag ESTIMATED-BIOLOGICAL.

**Status**: DOCUMENTED. Not blocking. Authored values are biologically correct.

---

## Phase 3: Three-Region Anchor — DONE

### Validated Gradient (100,312 human brain nuclei)

| Parameter | V1 (sensory) | M1 (motor) | MTG (association) | Gradient | Status |
|-----------|-------------|-----------|-------------------|----------|--------|
| gateThreshold | 0.280 | 0.355 | 0.491 | V1 < M1 < MTG < DLPFC(0.85) | ALL HOLD |
| stdRate | 0.136-0.145 | 0.128 | 0.072 | MTG < M1 < V1 (PV-driven) | ALL HOLD |
| prodPriority | 0.00-0.048 | 0.822 | 0.050 (authored) | V1 ~ MTG << M1 | ALL HOLD |
| projClass | regional | regional | global | sensory=reg, motor=reg, assoc=global | ALL HOLD |
| branchPlast | 0.10 (authored) | 0.05 (authored) | 0.25 (authored) | M1 < V1 < MTG | ESTIMATED-BIO |
| oscPeriod | 0 (authored) | 0 (authored) | 0 (authored) | -- | ESTIMATED |

### Key Biological Findings Across Three Regions

- **SST dominance determines gateThreshold**, not bulk E:I ratio. MTG (37.4% SST) > M1 (25.0%) > V1 (24.0%). Higher SST = stronger dendritic gating = higher threshold.
- **PV dominance determines stdRate.** V1 (35.1% PV) > M1 (32.4%) > MTG (16.9%). Higher PV = faster habituation. V1 habituates FASTEST, not slowest — corrects the assumption that sensory = slow STD.
- **KCNC2 subtype switch in MTG**: PV+ cells use Kv3.2 (KCNC2=10.64) instead of M1's Kv3.1 (KCNC1=6.90). Different temporal filtering kinetics in temporal vs motor cortex PV interneurons.
- **FEZF2 in non-motor regions** projects to subcortical attention targets (pulvinar, SC), not motor output. prodPriority formula overestimates for association cortex. Keep authored for non-motor regions.
- **V1 has only 13.3% inhibitory neurons** (4.5:1 E:I) — dramatically lower than M1 (33.1%) and MTG (28.4%). Primary sensory relay architecture confirmed.

### MTG Agent Reconciliation Process (precedent for future extractions)

V3NSE and BioLLM initially disagreed on MTG parameters (gateThreshold 0.439 vs 0.305, stdRate 0.068 vs 0.100). Root cause: V3NSE had correct census from raw metadata (702 PV, 1558 SST) but estimated sigmoids. BioLLM computed rigorous z-scores across 122 cell types but used incorrect PV/SST counts. Resolution: BioLLM z-score methodology + V3NSE corrected census = definitive values (gateThreshold 0.491, stdRate 0.072). This reconciliation process is the standard for all future multi-agent extractions.

### Production Validation (post-deploy battery)

Calibrated profiles deployed to BioLLM Railway. Battery: 25/25 clean, 17 unique towers, 6 active regions (up from 3 pre-calibration). Three new systems crossed threshold for first time: MPFC (theory-of-mind, relational questions), HYPOTHALAMUS (metabolic regulation under cognitive load), RAPHE (serotonergic neuromodulation). Zero degradation in routing diversity.

---

## Phase 4: Expand to All Allen Regions — IN PROGRESS

### Available Regions in Workspace

| Region Label | Nuclei | Maps To | Status |
|-------------|--------|---------|--------|
| V1C | 8,052 | V1 (Primary Visual) | DONE — Phase 3 anchor |
| MTG | 16,155 | MTG (Middle Temporal) | DONE — Phase 3 anchor |
| A1C | 6,703 | A1 (Primary Auditory) | READY — same pipeline |
| S1ul | 3,188 | S1 (Somatosensory upper) | READY — combine with S1lm |
| S1lm | 2,805 | S1 (Somatosensory lower) | READY — combine with S1ul |
| CgG | 6,279 | DACC (Cingulate/ACC) | READY — same pipeline |
| M1lm | 3,371 | M1 (Motor lower) | READY — validate against Phase 1 M1 |
| M1ul | 2,864 | M1 (Motor upper) | READY — combine with M1lm |

NOTE: S1ul + S1lm should be combined for a single S1 profile. M1lm + M1ul can validate against the Phase 1 M1 anchor. CgG maps to DACC/ACC — the first prefrontal-adjacent region with direct data.

### Phase 4 Steps

| Step | Task | Agent | Validation |
|------|------|-------|------------|
| 4.1 | Extract A1C, S1 (combined), CgG from multi-area dataset | Cursor (both) | Census + z-scores + derived parameters |
| 4.2 | Validate M1lm+M1ul against Phase 1 M1 anchor | Cursor | Cross-dataset M1 consistency check |
| 4.3 | Reconcile any agent disagreements using MTG precedent | Builder + Claude | Definitive values agreed |
| 4.4 | Gradient validation: A1/S1 near V1 (sensory), CgG near DLPFC (executive) | Builder | Gradients hold across 8 regions |
| 4.5 | Extract basal ganglia from Allen BG Taxonomy (separate dataset) | GPT-5 or download | NOTE: MSNs are GABAergic |
| 4.6 | Extract LGN from Allen Comparative LGN Taxonomy | GPT-5 or download | Thalamic relay anchor |
| 4.7 | Update region-profiles.ts with all MEASURED values (SEPARATE commit) | Cursor | Builder approves before push |
| 4.8 | Deploy to V3NSE first, battery, verify | Builder | Differentiation improved |
| 4.9 | Deploy to BioLLM, verify same | Builder | Matches V3NSE pattern |

---

## Phase 5: Cross-Map Remaining ~50 Regions

| Step | Task | Agent | Validation |
|------|------|-------|------------|
| 5.1 | Group unmeasured by nearest measured analog | Builder + Claude | Grouping table with rationale |
| 5.2 | Apply measured data, adjust by anatomical differences | Builder + Claude | Parameters with rationale |
| 5.3 | Tag all: MEASURED, CROSS_MAPPED, ESTIMATED_BIOLOGICAL | Cursor | All 79 tagged |
| 5.4 | Deploy full 79-region calibrated profiles (SEPARATE commit) | Cursor | Builder approves before push |
| 5.5 | Battery on both hemispheres | Builder | Results documented |

### Preliminary Grouping (for Phase 5 planning)

- **From V1**: V2, V3_V3A, V4, V5_MT, MST (visual hierarchy)
- **From S1**: GUSTATORY, PIVC (somatosensory-adjacent)
- **From A1**: A2, STG (auditory hierarchy)
- **From MTG**: STS, ITG, FUSIFORM, TEMP_POLES (temporal association gradient)
- **From CgG/DACC**: SGACC, PCC, MPFC (cingulate/medial PFC gradient)
- **From M1**: PMC, SMA, PRE_SMA, FEF, CMA (motor hierarchy)
- **From DLPFC** (authored): VLPFC, ANT_PFC, OFC, VMPFC, IFJ
- **Hippocampal formation**: from Whole Human Brain taxonomy if accessible
- **Subcortical**: from BG taxonomy (Phase 4.5) + LGN (Phase 4.6)

---

## Phase 6: Error-Weighted Gravity Field

| Step | Task | Agent | Validation |
|------|------|-------|------------|
| 6.1 | G[d] = sum_r(precision[r] x error[r][d] x genomeMag x winding x coupling) | Cursor | Zero tsc errors |
| 6.2 | Verify directional shift: VALUE questions shift VALUE channel | Builder | Directional shift observed |
| 6.3 | Deploy to both hemispheres | Cursor | Build succeeds |
| 6.4 | Battery — compare gravity profiles across categories | Builder | Category differentiation measured |

---

## Validated Formulas (Phase 1-3 confirmed)

```
gateThreshold = SST_frac_inh * DG_SST_sigmoid + I_frac_neurons * IE_exc_sigmoid
  M1:  0.250 * 0.750 + 0.331 * 0.507 = 0.355
  MTG: 0.374 * DG_sig + 0.284 * IE_sig = 0.491
  V1:  0.240 * DG_sig + 0.133 * IE_sig = 0.280

stdRate = 0.01 + 0.24 * clamp(2 * PV_frac_inh * FS_PV_sigmoid, 0, 1)
  M1:  PV=32.4%, FS_sig=0.757 -> 0.128
  MTG: PV=16.9% -> 0.072
  V1:  PV=35.1% -> 0.136-0.145

prodPriority = clamp(L5ET_frac_exc * ET_sigmoid / 0.02, 0, 1)
  M1: L5ET=1.77%, ET_sig=0.930 -> 0.822
  Non-motor regions: KEEP AUTHORED (FEZF2 != motor output)

projClass = global if IT_frac >= 0.85 & IT_sig >= 0.75
            regional if IT_frac >= 0.70 & IT_sig >= 0.70
            else local
  M1: IT=78.4% -> regional. MTG: IT=87% -> global. V1: IT=82.2% -> regional.

branchPlast = KEEP AUTHORED (ESTIMATED-BIOLOGICAL)
oscPeriod = KEEP AUTHORED (ESTIMATED)
```

---

## Seven Gene Modules

| Module | Key Genes | Drives |
|--------|-----------|--------|
| Inhibitory Efficacy | GABRA1/2/3/5, GABRB1/2/3, GABRG2, KCC2, NKCC1 | gateThreshold |
| Fast-Spiking | KCNC1/2/3, SCN1A/2A/8A, PVALB | stdRate |
| Dendritic Gating | SST, NPY, NOS1, ELFN1 | gateThreshold (secondary) |
| Disinhibition | VIP, CALB2, CCK | gateThreshold (tertiary/opposing) |
| Plasticity Capacity | BDNF, ARC, CAMK2A/B, CREB1, FOS, HOMER1, NTRK2, SHANK3 | branchPlast (ABANDONED) |
| Resonance | HCN1/2/4, CACNA1A/B/E/G/H | oscPeriod (evidence only) |
| Projection Identity | SATB2, FEZF2, BCL11B, TLE4, FOXP2 | prodPriority + projClass |

---

## Milestones — March 11-13

### March 11 (Wednesday)
- ELENCHUS emerged on V3NSE
- Gravity field self-reshaping — VALUE surged #5 to #1
- 732 Hebbian writes on V3NSE in 5 hours
- M1 BICCN validation — 3/6 parameters confirmed within 3%
- Sensory gate broke routing monopoly on both hemispheres
- BioLLM ATP spent for first time (9 units)
- BICCN calibration spec canonicalized on both repos

### March 12 (Thursday)
- V3NSE genome persisted across restart — four Postgres checkpoints
- Chromatin specialization — 4,977/5,056 codons silenced. 158 reactivated (Trithorax)
- ELENCHUS -> APORIA fired for the first time — three-phase deliberation
- BioLLM learned 248 times overnight autonomously (22 writes/hour)
- "paradox" emerged in BioLLM speech
- Q01 hit 75 active regions (new record)
- Railway 9-day deploy gap discovered and resolved

### March 13 (Friday)
- Phase 3 three-region anchor validated — 100,312 human brain nuclei
- MTG definitive derivation — multi-agent reconciliation
- V1 extraction complete — 8,052 nuclei, 4.5:1 E:I ratio
- Calibrated profiles deployed and validated — 3->6 active regions, MPFC/HYPOTHALAMUS/RAPHE online
- Multi-area dataset confirmed with 100% V1 cluster coverage
- Infrastructure fixes (WORM/Lorenz/Watchdog) shipping

---

## Reference: Datasets and Coverage

| Dataset | Regions | Nuclei | Status |
|---------|---------|--------|--------|
| Human M1 10x (CCN201912131) | M1 | 76,533 | DONE — Phase 1 anchor |
| Human MTG SMART-Seq (CCN201908210) | MTG | 15,928 | DONE — Phase 3 anchor |
| Multi-Cortical SMART-Seq | MTG,V1C,A1C,CgG,M1,S1 | 49,417 | IN WORKSPACE — V1 done, 5 ready |
| Allen Basal Ganglia Taxonomy | Caudate,Putamen,NAcc,GPi,STN,SNc | Multiple | Phase 4 — needs download |
| Allen Comparative LGN | LGN | Varies | Phase 4 — needs download |
| Whole Human Brain 10Xv3 | ~100 dissections | >3M | Phase 5 backstop |

## Reference: Key Publications

- Bakken et al., Nature 2021 — Comparative cellular analysis of motor cortex
- Hodge et al., Nature 2019 — Human MTG dataset (15,928 nuclei)
- Jorstad et al., Science 2023 — 8-area neocortex transcriptomic cytoarchitecture
- BICCN, Nature 2021 — Multimodal cell census of primary motor cortex
- Krienen et al., Nature 2020 — Primate interneuron repertoire innovations
- Tremblay et al., Neuron 2016 — GABAergic interneurons: properties to circuits

## Reference: The Causal Chain

```
DNA sequence -> Transcription -> mRNA (gene expression) -> Translation -> Protein
-> Cell firing properties -> Cell-type identity -> Circuit behavior -> RegionProfile parameters
```

Phase 1 targets mRNA. Phase 2 combines mRNA + cell-type identity. Phase 3-5 scale to circuit behavior. Phase 6 refines how parameters express in the running organism.

---

*The organism is alive and learning while you work. Every change is augmentative. Every step is validated before the next begins. Biology is the ground truth. Genotype precedes phenotype. The formulas serve the biology, not the other way around.*
