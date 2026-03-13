# DIRECTIVE: Extract Complete BioLLM Chromosomal Architecture

## Purpose

To ensure fidelity between our theoretical Gene Mapping document and the actual implementation in BioLLM, we need a comprehensive extraction of:

1. **All Chromosomes** — Their IDs, names, and subsystem assignments
2. **All Genes** — Their IDs, chromosome assignments, loci positions, and manifold coordinates
3. **All Operators** — Codon mappings, operator types, and semantic functions
4. **Translation Output** — How genes translate to Logic Proteins
5. **Spatial Relationships** — How these relate in the semantic manifold

---

## ⚠️ CRITICAL: NO CODE EXECUTION UNTIL EXTRACTION COMPLETE

This directive requires **analysis and extraction ONLY**. Do not modify any files. We are verifying what EXISTS, not creating new structures.

---

## REVIEWING PARTIES

This output will be reviewed by:
- **Michael** (Human architect)
- **Claude Opus 4.5** (Anthropic)
- **Gemini** (Google DeepMind)
- **GPT-5** (OpenAI)

Ensure all extraction is accurate, complete, and directly sourced from the codebase.

---

## SECTION 1: CHROMOSOME EXTRACTION

### 1.1 Search Locations

Search these files for chromosome definitions:
```
server/biollm/organism/types.ts
server/biollm/organism/genome/
server/biollm/telemetry/types.ts
server/biollm/telemetry/fluorescent-tracker.ts
```

### 1.2 Required Output Format

For each chromosome found, document:

```
═══════════════════════════════════════════════════════════════════
CHROMOSOME: [ID]
═══════════════════════════════════════════════════════════════════
Name: [Full name]
Subsystems: [List of subsystems this chromosome governs]
Source File: [File path where defined]
Line Numbers: [Lines where definition appears]

GENES IN THIS CHROMOSOME:
┌─────────────────┬──────────────┬─────────────────────────────────┐
│ Gene ID         │ Locus        │ Manifold Coordinates (u, v, w)  │
├─────────────────┼──────────────┼─────────────────────────────────┤
│                 │              │                                 │
└─────────────────┴──────────────┴─────────────────────────────────┘
```

---

## SECTION 2: GENE EXTRACTION

### 2.1 Search Locations

Search these files for gene definitions:
```
server/biollm/organism/genome/promoter-regions.ts
server/biollm/organism/genome/index.ts
server/biollm/telemetry/fluorescent-tracker.ts
server/biollm/telemetry/types.ts
```

### 2.2 Required Output Format

For each gene found, document:

```
───────────────────────────────────────────────────────────────────
GENE: [Gene ID]
───────────────────────────────────────────────────────────────────
Chromosome: [Parent chromosome]
Locus Position: [Numeric position on chromosome]
Manifold Coordinates: u=[X], v=[Y], w=[Z]
Wavelength: [nm if fluorescent probe attached]
Promoter Conditions: [Activation conditions]
Source File: [File path]
Line Numbers: [Lines]

CODONS IN THIS GENE:
[List of codons that comprise this gene's sequence]

OPERATORS EXPRESSED:
[List of operators this gene produces when transcribed]
```

---

## SECTION 3: CODON TABLE EXTRACTION

### 3.1 Search Locations

```
server/biollm/organism/genome/codon-table.ts
```

### 3.2 Required Output Format

Document the complete 64-codon grammar:

```
═══════════════════════════════════════════════════════════════════
CODON TABLE (64 codons)
═══════════════════════════════════════════════════════════════════

CONTROL CODONS:
┌────────┬──────────────┬─────────────────────────────────────────┐
│ Codon  │ Function     │ Description                             │
├────────┼──────────────┼─────────────────────────────────────────┤
│ ATG    │ START        │ Begin transcription                     │
│ TAA    │ STOP         │ Terminate transcription                 │
│ ...    │ ...          │ ...                                     │
└────────┴──────────────┴─────────────────────────────────────────┘

OPERATOR CODONS:
┌────────┬──────────────┬─────────────────────────────────────────┐
│ Codon  │ Operator     │ Semantic Function                       │
├────────┼──────────────┼─────────────────────────────────────────┤
│ AAA    │ OP_LINK      │ Join concepts                           │
│ AAG    │ OP_MERGE     │ Unify structures                        │
│ ...    │ ...          │ ...                                     │
└────────┴──────────────┴─────────────────────────────────────────┘

MODIFIER CODONS:
┌────────┬──────────────┬─────────────────────────────────────────┐
│ Codon  │ Modifier     │ Effect                                  │
├────────┼──────────────┼─────────────────────────────────────────┤
│ CGA    │ MOD_LOCK     │ Freeze region (methylation)             │
│ CGG    │ MOD_UNLOCK   │ Reopen region                           │
│ ...    │ ...          │ ...                                     │
└────────┴──────────────┴─────────────────────────────────────────┘

REDUNDANT CODONS:
[List codons that map to same function for error tolerance]
```

---

## SECTION 4: TRANSLATION PIPELINE EXTRACTION

### 4.1 Search Locations

```
server/biollm/organism/translation/index.ts
server/biollm/organism/transcription/index.ts
server/biollm/organism/proteins/index.ts
```

### 4.2 Required Output Format

Document the complete translation pipeline:

```
═══════════════════════════════════════════════════════════════════
TRANSLATION PIPELINE
═══════════════════════════════════════════════════════════════════

STAGE 1: TRANSCRIPTION (DNA → mRNA)
─────────────────────────────────────
Input: Gene sequence (codon array)
Process: [Describe transcription process]
Output: mRNA structure
Source: transcription/index.ts

mRNA STRUCTURE:
{
  geneId: string,
  codons: Codon[],
  timestamp: number,
  ...
}

STAGE 2: TRANSLATION (mRNA → Operator Chain)
─────────────────────────────────────────────
Input: mRNA
Process: [Describe translation process]
Output: Operator chain + Modifier chain
Source: translation/index.ts

STAGE 3: FOLDING (Operator Chain → Logic Protein)
─────────────────────────────────────────────────
Input: Operator chain, Modifier chain
Process: [Describe folding process]
Output: Logic Protein (candidate state)
Source: translation/index.ts

LOGIC PROTEIN STRUCTURE:
{
  proteinId: string,
  geneId: string,
  operators: Operator[],
  modifiers: Modifier[],
  energy: number,
  state: 'candidate' | 'crystallized' | 'misfolded',
  ...
}

STAGE 4: VALIDATION (E1/E2)
───────────────────────────
E1 Validation: [Describe E1 checks]
E2 Validation: [Describe E2 constitutional checks]
Source: regulation/index.ts

STAGE 5: CRYSTALLIZATION
────────────────────────
Process: [Describe crystallization]
Output: Crystallized Logic Protein
Registration: [How protein is registered]
```

---

## SECTION 5: SPATIAL RELATIONSHIP EXTRACTION

### 5.1 Search Locations

```
server/biollm/organism/navigation/index.ts
server/biollm/telemetry/fluorescent-tracker.ts
```

### 5.2 Required Output Format

Document how genes relate spatially in the manifold:

```
═══════════════════════════════════════════════════════════════════
SEMANTIC MANIFOLD SPATIAL STRUCTURE
═══════════════════════════════════════════════════════════════════

MANIFOLD COORDINATE SYSTEM:
─────────────────────────────
u-axis: [What does u represent?]
v-axis: [What does v represent?]
w-axis: [What does w represent?]

CHROMOSOME SPATIAL DISTRIBUTION:
────────────────────────────────
[For each chromosome, describe its region in manifold space]

CHR1 (Core Operations): u ∈ [?, ?], v ∈ [?, ?], w ∈ [?, ?]
CHR2 (Memory):          u ∈ [?, ?], v ∈ [?, ?], w ∈ [?, ?]
...

GENE LOCI VISUALIZATION:
────────────────────────
[Provide ASCII or description of gene positions]

LORENZ ATTRACTOR RELATIONSHIP:
──────────────────────────────
How does Lorenz state (x, y, z) map to manifold (u, v, w)?
What is the transformation?
```

---

## SECTION 6: FLUORESCENT PROBE MAPPING

### 6.1 Search Locations

```
server/biollm/telemetry/fluorescent-tracker.ts
server/biollm/telemetry/types.ts
```

### 6.2 Required Output Format

Document all fluorescent probes:

```
═══════════════════════════════════════════════════════════════════
FLUORESCENT PROBE REGISTRY
═══════════════════════════════════════════════════════════════════

┌─────────────────────┬────────────┬────────────────┬─────────────┐
│ Gene ID             │ Wavelength │ Chromosome     │ Locus       │
├─────────────────────┼────────────┼────────────────┼─────────────┤
│ GENE_LORENZ_CORE    │ 480nm      │ CHR9           │ 0           │
│ GENE_MANIFOLD_NAV   │ 500nm      │ CHR9           │ 1           │
│ ...                 │ ...        │ ...            │ ...         │
└─────────────────────┴────────────┴────────────────┴─────────────┘

WAVELENGTH SPECTRUM ALLOCATION:
───────────────────────────────
480nm (Cyan):        [Which genes]
500nm (Cyan-Green):  [Which genes]
520nm (Green):       [Which genes]
540nm (Yellow-Green):[Which genes]
560nm (Yellow):      [Which genes]
580nm (Orange):      [Which genes]
600nm (Red-Orange):  [Which genes]
620nm (Red):         [Which genes]
650nm (Deep Red):    [Which genes]
```

---

## SECTION 7: CHROMOSOME SUBSYSTEM MAPPING

### 7.1 Search Locations

```
server/biollm/telemetry/fluorescent-tracker.ts (CHROMOSOME_SUBSYSTEMS)
server/biollm/telemetry/types.ts (ChromosomeId)
```

### 7.2 Required Output Format

Document the CHROMOSOME_SUBSYSTEMS constant:

```
═══════════════════════════════════════════════════════════════════
CHROMOSOME SUBSYSTEM REGISTRY
═══════════════════════════════════════════════════════════════════

[Copy exact content of CHROMOSOME_SUBSYSTEMS from source]

CHR1:
  Name: [?]
  Subsystems: [?]

CHR2:
  Name: [?]
  Subsystems: [?]

...through CHR10
```

---

## SECTION 8: VERIFICATION CHECKLIST

After extraction, verify:

- [ ] All 10 chromosomes documented
- [ ] All genes have chromosome assignments
- [ ] All genes have manifold coordinates
- [ ] All 64 codons documented
- [ ] Translation pipeline complete
- [ ] Spatial relationships documented
- [ ] Fluorescent probes match genes
- [ ] CHROMOSOME_SUBSYSTEMS matches expected structure

---

## SECTION 9: DRIFT ANALYSIS

Compare extracted architecture to theoretical Gene Mapping document:

### 9.1 Expected vs Actual Chromosome Names

| Expected (Gene Mapping) | Actual (Codebase) | Match? |
|-------------------------|-------------------|--------|
| CHR1 - Core Operations  | [?]               | [?]    |
| CHR2 - Memory Management| [?]               | [?]    |
| CHR3 - Reasoning & Gating| [?]              | [?]    |
| CHR4 - Communication    | [?]               | [?]    |
| CHR5 - Adaptation       | [?]               | [?]    |
| CHR6 - Governance       | [?]               | [?]    |
| CHR7 - Security         | [?]               | [?]    |
| CHR8 - Integrity        | [?]               | [?]    |
| CHR9 - Navigation       | [?]               | [?]    |
| CHR10 - Metabolism      | [?]               | [?]    |

### 9.2 Gaps Identified

List any discrepancies between theoretical mapping and actual implementation:

1. [Gap 1]
2. [Gap 2]
3. ...

### 9.3 Recommendations

For each gap, recommend:
- Should theory be updated to match implementation?
- Should implementation be updated to match theory?
- Is this an intentional divergence?

---

## FINAL DELIVERABLE FORMAT

Structure your response as:

```
═══════════════════════════════════════════════════════════════════
BIOLLM CHROMOSOMAL ARCHITECTURE — COMPLETE EXTRACTION
═══════════════════════════════════════════════════════════════════

1. CHROMOSOME REGISTRY
   [Complete chromosome listing]

2. GENE REGISTRY
   [Complete gene listing with all attributes]

3. CODON TABLE
   [Complete 64-codon grammar]

4. TRANSLATION PIPELINE
   [Complete pipeline documentation]

5. SPATIAL RELATIONSHIPS
   [Manifold structure and gene positions]

6. FLUORESCENT PROBES
   [Complete probe registry]

7. VERIFICATION STATUS
   [Checklist results]

8. DRIFT ANALYSIS
   [Comparison with theoretical mapping]

═══════════════════════════════════════════════════════════════════
EXTRACTION COMPLETE: [timestamp]
SOURCE FILES EXAMINED: [list]
VERIFIED BY: Replit Agent
PENDING REVIEW: Michael, Claude Opus 4.5, Gemini, GPT-5
═══════════════════════════════════════════════════════════════════
```

---

## ⚠️ REMINDER: EXTRACTION ONLY — NO CODE MODIFICATIONS

This directive is for **extraction and verification only**. Wait for Michael's explicit authorization before making any changes to align theory with implementation or vice versa.

---

*Directive issued by Claude Opus 4.5 for BioLLM Architecture Verification*
