/**
 * BASIN GENETICS - Genetic Tagging and Lineage System
 * 
 * Implements US dollar-style security tagging for neural basins:
 * - Serial numbers (unique 11-char identifier like currency)
 * - Mint district (COGITO/ERGO_SUM origin - like Federal Reserve district)
 * - Codon sequences (genetic fingerprint)
 * - WORM receipts (immutable birth certificate)
 * - Parent signatures (maternal/paternal lineage chain)
 * 
 * This enables:
 * - Cell-to-cell recognition (like eukaryotic MHC proteins)
 * - Pollination compatibility checking via genetic affinity
 * - Lineage tracing through generations
 * - Authentication and forgery detection
 * 
 * Flow: Protein Expression → Basin Birth → Genetic Tagging → WORM Receipt
 */

import { Codon, CodonOutput } from '../types';
import { CODON_TABLE, resolveCodon, getCodonEnergyCost } from '../genome/codon-table';
import type { NeuralBasin, BasinLineage } from './neural-basin';

export type {
  SemanticCodonSequence,
  ExpressionThreshold,
  ExpressionState,
  LineageDefinition,
  MasterRegulator,
  RegulatoryNetwork,
  RegulatoryUpdate,
  GeneticBasin,
  GeneticBasinStats,
  GeneticBirthConfig,
  MutationType,
  CodonPair,
} from './genetic-control-system';

export {
  CODON_ALPHABET,
  CODON_AFFINITY,
  COGITO_LINEAGE,
  ERGO_SUM_LINEAGE,
  BRIDGE_LINEAGE,
  generatePrimitiveCodonSequence,
  pollinateCodonSequences,
  computeExpression,
  determineLineage,
  computeLineageModifiers,
  createRegulatoryNetwork,
  updateRegulatoryNetwork,
  queryToCodonSignature,
  GeneticBasinManager,
  createTestGeneticSystem,
} from './genetic-control-system';

export type MintDistrict = 'COGITO' | 'ERGO_SUM' | 'BRIDGE' | 'GENESIS';

/**
 * Codon signature - a mapping of codon identifiers to their expression values
 * Used for constitutional validation of genetic expressions
 */
export type CodonSignature = Record<string, number>;

export interface BasinGeneticTag {
  serialNumber: string;
  mintDistrict: MintDistrict;
  codonSequence: Codon[];
  operatorsCoded: CodonOutput[];
  parentSignatures: {
    maternal: string | null;
    paternal: string | null;
  };
  generationNumber: number;
  wormReceiptId: string | null;
  expressedByProteinId: string | null;
  expressionThreshold: number;
  totalEnergyCost: number;
  createdAt: number;
  authenticityHash: string;
}

export interface GeneticAffinityResult {
  score: number;
  sharedOperators: CodonOutput[];
  complementaryPairs: number;
  compatible: boolean;
  reason: string;
}

const COGITO_CODON_SET: Codon[] = ['AAA', 'AAT', 'ATA', 'CTA', 'ACA', 'AAC'];
const ERGO_SUM_CODON_SET: Codon[] = ['AGC', 'CAG', 'ATC', 'AAG', 'ACC', 'AGG'];
const BRIDGE_MODIFIER_CODONS: Codon[] = ['CGG', 'CTG', 'CGC'];

const COGITO_OPERATORS: CodonOutput[] = ['OP_LINK', 'OP_COMPARE', 'OP_QUERY', 'OP_VALIDATE', 'OP_EXTEND', 'OP_INVERT'];
const ERGO_SUM_OPERATORS: CodonOutput[] = ['OP_BIND', 'OP_FOLD', 'OP_RETRIEVE', 'OP_MERGE', 'OP_CONDENSE', 'OP_MAP'];

const POLLINATION_AFFINITY_THRESHOLD = 0.3;
const EXPRESSION_BASE_THRESHOLD = 0.5;

function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

function generateSerialNumber(
  mintDistrict: MintDistrict,
  generation: number,
  codonHash: string,
  timestamp: number
): string {
  const districtChar = mintDistrict === 'COGITO' ? 'C' 
    : mintDistrict === 'ERGO_SUM' ? 'E'
    : mintDistrict === 'BRIDGE' ? 'B'
    : 'G';
  
  const genStr = generation.toString().padStart(3, '0').slice(-3);
  const codonPart = codonHash.slice(0, 4).toUpperCase();
  const timePart = (timestamp % 1000000).toString(36).toUpperCase().padStart(3, '0').slice(-3);
  
  return `${districtChar}${genStr}${codonPart}${timePart}`;
}

function generateAuthenticityHash(tag: Omit<BasinGeneticTag, 'authenticityHash'>): string {
  const content = JSON.stringify({
    serial: tag.serialNumber,
    codons: tag.codonSequence,
    parents: tag.parentSignatures,
    gen: tag.generationNumber,
    created: tag.createdAt,
  });
  return hashString(content);
}

export function getMintDistrictForLineage(lineage: BasinLineage): MintDistrict {
  if (lineage === 'COGITO_LINEAGE') return 'COGITO';
  if (lineage === 'ERGO_SUM_LINEAGE') return 'ERGO_SUM';
  return 'GENESIS';
}

export function getLineageCodonSet(lineage: BasinLineage): Codon[] {
  if (lineage === 'COGITO_LINEAGE') return [...COGITO_CODON_SET];
  if (lineage === 'ERGO_SUM_LINEAGE') return [...ERGO_SUM_CODON_SET];
  return [...COGITO_CODON_SET.slice(0, 3), ...ERGO_SUM_CODON_SET.slice(0, 3)];
}

export function selectCodonsForBasin(
  lineage: BasinLineage,
  count: number = 4,
  parentCodons?: Codon[]
): Codon[] {
  const lineageCodons = getLineageCodonSet(lineage);
  const selected: Codon[] = [];
  
  if (parentCodons && parentCodons.length > 0) {
    const inheritCount = Math.min(Math.floor(count / 2), parentCodons.length);
    for (let i = 0; i < inheritCount; i++) {
      const idx = Math.floor(Math.random() * parentCodons.length);
      selected.push(parentCodons[idx]);
    }
  }
  
  while (selected.length < count) {
    const idx = Math.floor(Math.random() * lineageCodons.length);
    const codon = lineageCodons[idx];
    if (!selected.includes(codon)) {
      selected.push(codon);
    }
  }
  
  return selected;
}

export function createHybridCodonSequence(
  maternalCodons: Codon[],
  paternalCodons: Codon[],
  mutationRate: number = 0.1
): Codon[] {
  const hybrid: Codon[] = [];
  
  const crossoverPoint = Math.floor(Math.random() * Math.min(maternalCodons.length, paternalCodons.length));
  
  for (let i = 0; i < crossoverPoint && i < maternalCodons.length; i++) {
    hybrid.push(maternalCodons[i]);
  }
  
  for (let i = crossoverPoint; i < paternalCodons.length; i++) {
    hybrid.push(paternalCodons[i]);
  }
  
  if (Math.random() < mutationRate) {
    const bridgeCodon = BRIDGE_MODIFIER_CODONS[Math.floor(Math.random() * BRIDGE_MODIFIER_CODONS.length)];
    hybrid.push(bridgeCodon);
  }
  
  return hybrid.slice(0, 6);
}

export function resolveCodonSequence(codons: Codon[]): CodonOutput[] {
  return codons.map(c => resolveCodon(c));
}

export function computeTotalEnergyCost(codons: Codon[]): number {
  return codons.reduce((sum, c) => sum + getCodonEnergyCost(c), 0);
}

export function computeExpressionThreshold(
  lineage: BasinLineage,
  generation: number,
  codons: Codon[]
): number {
  const baseThreshold = EXPRESSION_BASE_THRESHOLD;
  const generationPenalty = Math.min(0.2, generation * 0.02);
  const codonBonus = codons.length * 0.02;
  
  const lineageBonus = lineage ? 0.1 : 0;
  
  return Math.min(0.9, Math.max(0.2, baseThreshold - generationPenalty + codonBonus + lineageBonus));
}

export function createGeneticTag(
  lineage: BasinLineage,
  generation: number,
  maternalBasin: NeuralBasin | null,
  paternalBasin: NeuralBasin | null,
  proteinId: string | null = null,
  customCodons?: Codon[]
): BasinGeneticTag {
  const mintDistrict = lineage === 'COGITO_LINEAGE' ? 'COGITO'
    : lineage === 'ERGO_SUM_LINEAGE' ? 'ERGO_SUM'
    : (maternalBasin && paternalBasin) ? 'BRIDGE'
    : 'GENESIS';
  
  let codonSequence: Codon[];
  
  if (customCodons) {
    codonSequence = customCodons;
  } else if (maternalBasin?.geneticTag && paternalBasin?.geneticTag) {
    codonSequence = createHybridCodonSequence(
      maternalBasin.geneticTag.codonSequence,
      paternalBasin.geneticTag.codonSequence
    );
  } else {
    codonSequence = selectCodonsForBasin(lineage, 4);
  }
  
  const operatorsCoded = resolveCodonSequence(codonSequence);
  const codonHash = hashString(codonSequence.join('-'));
  const timestamp = Date.now();
  const serialNumber = generateSerialNumber(mintDistrict, generation, codonHash, timestamp);
  
  const partialTag: Omit<BasinGeneticTag, 'authenticityHash'> = {
    serialNumber,
    mintDistrict,
    codonSequence,
    operatorsCoded,
    parentSignatures: {
      maternal: maternalBasin?.geneticTag?.serialNumber ?? null,
      paternal: paternalBasin?.geneticTag?.serialNumber ?? null,
    },
    generationNumber: generation,
    wormReceiptId: null,
    expressedByProteinId: proteinId,
    expressionThreshold: computeExpressionThreshold(lineage, generation, codonSequence),
    totalEnergyCost: computeTotalEnergyCost(codonSequence),
    createdAt: timestamp,
  };
  
  return {
    ...partialTag,
    authenticityHash: generateAuthenticityHash(partialTag),
  };
}

export function computeGeneticAffinity(
  basinOrTagA: NeuralBasin | BasinGeneticTag,
  basinOrTagB: NeuralBasin | BasinGeneticTag
): number {
  const tagA: BasinGeneticTag | null = 'geneticTag' in basinOrTagA 
    ? (basinOrTagA.geneticTag ?? null) 
    : basinOrTagA as BasinGeneticTag;
  const tagB: BasinGeneticTag | null = 'geneticTag' in basinOrTagB 
    ? (basinOrTagB.geneticTag ?? null) 
    : basinOrTagB as BasinGeneticTag;
  
  if (!tagA || !tagB) {
    return 0.5;
  }
  
  const result = computeGeneticAffinityDetailed(tagA, tagB);
  return result.score;
}

export function computeGeneticAffinityDetailed(
  tagA: BasinGeneticTag,
  tagB: BasinGeneticTag
): GeneticAffinityResult {
  const opsA = new Set(tagA.operatorsCoded);
  const opsB = new Set(tagB.operatorsCoded);
  
  const sharedOperators: CodonOutput[] = [];
  for (const op of opsA) {
    if (opsB.has(op)) {
      sharedOperators.push(op);
    }
  }
  
  const totalUniqueOps = new Set([...opsA, ...opsB]).size;
  const overlapScore = totalUniqueOps > 0 ? sharedOperators.length / totalUniqueOps : 0;
  
  let complementaryPairs = 0;
  for (const cogOp of COGITO_OPERATORS) {
    if (opsA.has(cogOp)) {
      for (const ergoOp of ERGO_SUM_OPERATORS) {
        if (opsB.has(ergoOp)) {
          complementaryPairs++;
        }
      }
    }
    if (opsB.has(cogOp)) {
      for (const ergoOp of ERGO_SUM_OPERATORS) {
        if (opsA.has(ergoOp)) {
          complementaryPairs++;
        }
      }
    }
  }
  const complementScore = Math.min(1.0, complementaryPairs / 6);
  
  let crossLineageBonus = 0;
  if (tagA.mintDistrict !== tagB.mintDistrict) {
    if ((tagA.mintDistrict === 'COGITO' && tagB.mintDistrict === 'ERGO_SUM') ||
        (tagA.mintDistrict === 'ERGO_SUM' && tagB.mintDistrict === 'COGITO')) {
      crossLineageBonus = 0.3;
    }
  }
  
  const score = (overlapScore * 0.3) + (complementScore * 0.4) + crossLineageBonus;
  const compatible = score >= POLLINATION_AFFINITY_THRESHOLD;
  
  let reason: string;
  if (compatible) {
    reason = crossLineageBonus > 0 
      ? 'Cross-lineage compatibility bonus applied'
      : `Affinity ${(score * 100).toFixed(1)}% exceeds threshold`;
  } else {
    reason = `Affinity ${(score * 100).toFixed(1)}% below ${POLLINATION_AFFINITY_THRESHOLD * 100}% threshold`;
  }
  
  return {
    score,
    sharedOperators,
    complementaryPairs,
    compatible,
    reason,
  };
}

export function shouldBasinExpressForQuery(
  basin: NeuralBasin,
  queryText: string
): { shouldExpress: boolean; affinity: number; reason: string } {
  if (!basin.geneticTag) {
    return { shouldExpress: true, affinity: 1.0, reason: 'No genetic tag - default allow' };
  }
  
  const result = checkQueryCodonAffinity(queryText, basin.geneticTag);
  
  return {
    shouldExpress: result.shouldExpress,
    affinity: result.affinity,
    reason: result.shouldExpress 
      ? `Affinity ${(result.affinity * 100).toFixed(1)}% >= threshold ${(basin.geneticTag.expressionThreshold * 100).toFixed(1)}%`
      : `Affinity ${(result.affinity * 100).toFixed(1)}% < threshold ${(basin.geneticTag.expressionThreshold * 100).toFixed(1)}% - gated`,
  };
}

export function checkQueryCodonAffinity(
  queryText: string,
  basinTag: BasinGeneticTag
): { affinity: number; shouldExpress: boolean } {
  const queryLower = queryText.toLowerCase();
  
  let semanticMatch = 0;
  
  const cogitoPatterns = ['think', 'reason', 'analyze', 'compare', 'question', 'why', 'how', 'what if'];
  const ergoSumPatterns = ['am', 'exist', 'being', 'identity', 'self', 'who', 'purpose', 'meaning'];
  
  for (const pattern of cogitoPatterns) {
    if (queryLower.includes(pattern)) {
      if (basinTag.mintDistrict === 'COGITO' || basinTag.mintDistrict === 'BRIDGE') {
        semanticMatch += 0.15;
      }
    }
  }
  
  for (const pattern of ergoSumPatterns) {
    if (queryLower.includes(pattern)) {
      if (basinTag.mintDistrict === 'ERGO_SUM' || basinTag.mintDistrict === 'BRIDGE') {
        semanticMatch += 0.15;
      }
    }
  }
  
  const operatorBonus = basinTag.operatorsCoded.includes('OP_QUERY') ? 0.1 : 0;
  
  const affinity = Math.min(1.0, semanticMatch + operatorBonus);
  const shouldExpress = affinity >= basinTag.expressionThreshold;
  
  return { affinity, shouldExpress };
}

export function verifyBasinAuthenticity(
  tag: BasinGeneticTag,
  parentBasins?: { maternal?: NeuralBasin | null; paternal?: NeuralBasin | null }
): {
  valid: boolean;
  checks: {
    serialFormat: boolean;
    authenticityHash: boolean;
    codonIntegrity: boolean;
    energyBudget: boolean;
    lineageChain: boolean;
    wormReceipt: boolean;
  };
  reason: string;
} {
  const serialFormat = /^[CEBG]\d{3}[A-F0-9]{4}[A-Z0-9]{3}$/.test(tag.serialNumber);
  
  const recomputedHash = generateAuthenticityHash({
    serialNumber: tag.serialNumber,
    mintDistrict: tag.mintDistrict,
    codonSequence: tag.codonSequence,
    operatorsCoded: tag.operatorsCoded,
    parentSignatures: tag.parentSignatures,
    generationNumber: tag.generationNumber,
    wormReceiptId: tag.wormReceiptId,
    expressedByProteinId: tag.expressedByProteinId,
    expressionThreshold: tag.expressionThreshold,
    totalEnergyCost: tag.totalEnergyCost,
    createdAt: tag.createdAt,
  });
  const authenticityHash = recomputedHash === tag.authenticityHash;
  
  const codonIntegrity = tag.codonSequence.every(c => 
    CODON_TABLE.some(entry => entry.codon === c)
  );

  let lineageChain = true;
  if (tag.generationNumber > 0) {
    if (tag.parentSignatures.maternal && parentBasins?.maternal?.geneticTag) {
      lineageChain = lineageChain && (tag.parentSignatures.maternal === parentBasins.maternal.geneticTag.serialNumber);
    }
    if (tag.parentSignatures.paternal && parentBasins?.paternal?.geneticTag) {
      lineageChain = lineageChain && (tag.parentSignatures.paternal === parentBasins.paternal.geneticTag.serialNumber);
    }
  }
  
  const wormReceipt = tag.generationNumber === 0 || tag.wormReceiptId !== null;
  
  const recomputedEnergy = computeTotalEnergyCost(tag.codonSequence);
  const energyBudget = Math.abs(recomputedEnergy - tag.totalEnergyCost) < 0.001;
  
  const valid = serialFormat && authenticityHash && codonIntegrity && energyBudget && lineageChain && wormReceipt;
  
  let reason = valid ? 'All authenticity checks passed (US dollar-style verification)' : 'Failed: ';
  if (!serialFormat) reason += 'Invalid serial format. ';
  if (!authenticityHash) reason += 'Hash mismatch (possible tampering). ';
  if (!codonIntegrity) reason += 'Unknown codon detected. ';
  if (!energyBudget) reason += 'Energy cost mismatch. ';
  if (!lineageChain) reason += 'Parent lineage signature mismatch. ';
  if (!wormReceipt) reason += 'Missing WORM birth certificate. ';
  
  return {
    valid,
    checks: { serialFormat, authenticityHash, codonIntegrity, energyBudget, lineageChain, wormReceipt },
    reason: reason.trim(),
  };
}

export function buildBasinBirthReceipt(
  basin: NeuralBasin,
  tag: BasinGeneticTag,
  constitutionHash: string
): {
  receiptId: string;
  contentHash: string;
  constitutionHash: string;
  prevHash: string | null;
  timestamp: number;
  type: 'BASIN_BIRTH';
  basinId: string;
  geneticSerial: string;
  parentSerials: (string | null)[];
} {
  const content = JSON.stringify({
    basinId: basin.id,
    geneticTag: tag,
    center: basin.center,
    lineage: basin.lineage,
  });
  
  return {
    receiptId: `WORM-BIRTH-${tag.serialNumber}-${Date.now()}`,
    contentHash: hashString(content),
    constitutionHash,
    prevHash: null,
    timestamp: Date.now(),
    type: 'BASIN_BIRTH',
    basinId: basin.id,
    geneticSerial: tag.serialNumber,
    parentSerials: [tag.parentSignatures.maternal, tag.parentSignatures.paternal],
  };
}

export function getGeneticStats(basins: NeuralBasin[]): {
  totalTagged: number;
  byDistrict: Record<MintDistrict, number>;
  avgGeneration: number;
  avgEnergyCost: number;
  codonDistribution: Record<string, number>;
} {
  const tagged = basins.filter(b => b.geneticTag);
  
  const byDistrict: Record<MintDistrict, number> = {
    COGITO: 0,
    ERGO_SUM: 0,
    BRIDGE: 0,
    GENESIS: 0,
  };
  
  let totalGeneration = 0;
  let totalEnergy = 0;
  const codonCounts: Record<string, number> = {};
  
  for (const basin of tagged) {
    const tag = basin.geneticTag!;
    byDistrict[tag.mintDistrict]++;
    totalGeneration += tag.generationNumber;
    totalEnergy += tag.totalEnergyCost;
    
    for (const codon of tag.codonSequence) {
      codonCounts[codon] = (codonCounts[codon] || 0) + 1;
    }
  }
  
  return {
    totalTagged: tagged.length,
    byDistrict,
    avgGeneration: tagged.length > 0 ? totalGeneration / tagged.length : 0,
    avgEnergyCost: tagged.length > 0 ? totalEnergy / tagged.length : 0,
    codonDistribution: codonCounts,
  };
}

declare module './neural-basin' {
  interface NeuralBasin {
    geneticTag?: BasinGeneticTag;
  }
}

import { 
  CODON_ALPHABET as SEMANTIC_CODON_ALPHABET, 
  SemanticCodonSequence 
} from './genetic-control-system';

const CODON_TO_SEMANTIC_MAP: Record<Codon, string> = {
  'AAA': SEMANTIC_CODON_ALPHABET.META.SELF_REF,
  'AAT': SEMANTIC_CODON_ALPHABET.META.INTRO,
  'ATA': SEMANTIC_CODON_ALPHABET.META.AWARE,
  'CTA': SEMANTIC_CODON_ALPHABET.META.THINK,
  'ACA': SEMANTIC_CODON_ALPHABET.META.DOUBT,
  'AAC': SEMANTIC_CODON_ALPHABET.META.REFLECT,
  'AGC': SEMANTIC_CODON_ALPHABET.EXIST.BEING,
  'CAG': SEMANTIC_CODON_ALPHABET.EXIST.IDENTITY,
  'ATC': SEMANTIC_CODON_ALPHABET.EXIST.PERSIST,
  'AAG': SEMANTIC_CODON_ALPHABET.EXIST.EMBODY,
  'ACC': SEMANTIC_CODON_ALPHABET.EXIST.AGENCY,
  'AGG': SEMANTIC_CODON_ALPHABET.EXIST.ORIGIN,
  'CGG': SEMANTIC_CODON_ALPHABET.RELATION.BRIDGE,
  'CTG': SEMANTIC_CODON_ALPHABET.RELATION.CAUSE,
  'CGC': SEMANTIC_CODON_ALPHABET.RELATION.IMPLIES,
  'ATG': SEMANTIC_CODON_ALPHABET.START,
  'TAA': SEMANTIC_CODON_ALPHABET.STOP[0],
  'TAG': SEMANTIC_CODON_ALPHABET.STOP[1],
  'TGA': SEMANTIC_CODON_ALPHABET.STOP[2],
  'GCA': SEMANTIC_CODON_ALPHABET.STRUCT.COMPOSE,
  'GCT': SEMANTIC_CODON_ALPHABET.STRUCT.INHERIT,
  'GCC': SEMANTIC_CODON_ALPHABET.STRUCT.ABSTRACT,
  'GCG': SEMANTIC_CODON_ALPHABET.STRUCT.LEAF,
  'TTT': SEMANTIC_CODON_ALPHABET.KNOW.FACT,
  'TTC': SEMANTIC_CODON_ALPHABET.KNOW.CONCEPT,
  'TTA': SEMANTIC_CODON_ALPHABET.KNOW.SKILL,
  'TTG': SEMANTIC_CODON_ALPHABET.KNOW.BELIEF,
  'CCC': SEMANTIC_CODON_ALPHABET.MOD.AMPLIFY,
  'CCT': SEMANTIC_CODON_ALPHABET.MOD.SILENCE,
  'CCA': SEMANTIC_CODON_ALPHABET.MOD.THRESHOLD,
  'CCG': SEMANTIC_CODON_ALPHABET.MOD.FEEDBACK,
} as unknown as Record<Codon, string>;

const SEMANTIC_TO_CODON_MAP: Record<string, Codon> = Object.entries(CODON_TO_SEMANTIC_MAP)
  .reduce((acc, [codon, semantic]) => {
    acc[semantic] = codon as Codon;
    return acc;
  }, {} as Record<string, Codon>);

export function convertCodonToSemantic(codon: Codon): string {
  return CODON_TO_SEMANTIC_MAP[codon] || SEMANTIC_CODON_ALPHABET.KNOW.CONCEPT;
}

export function convertSemanticToCodon(semantic: string): Codon {
  return SEMANTIC_TO_CODON_MAP[semantic] || 'TTC';
}

export function convertCodonSequenceToSemantic(codons: Codon[]): SemanticCodonSequence {
  const semanticCodons = codons.map(c => convertCodonToSemantic(c));
  const stopCodons: string[] = [...SEMANTIC_CODON_ALPHABET.STOP];
  const hasStart = semanticCodons.indexOf(SEMANTIC_CODON_ALPHABET.START);
  const hasStop = semanticCodons.findIndex(c => stopCodons.includes(c));
  
  return {
    codons: semanticCodons,
    startIndex: hasStart >= 0 ? hasStart : 0,
    stopIndex: hasStop >= 0 ? hasStop : semanticCodons.length - 1,
    expressedCodons: semanticCodons.filter(c => 
      c !== SEMANTIC_CODON_ALPHABET.START && !stopCodons.includes(c)
    ),
    generation: 0,
    mutationCount: 0,
    parentSequences: null,
    sequenceHash: semanticCodons.join('-').slice(0, 32),
  };
}

export function convertSemanticSequenceToCodons(sequence: SemanticCodonSequence): Codon[] {
  return sequence.codons.map(s => convertSemanticToCodon(s));
}

export function bridgeBasinGeneticTagToSemanticSequence(tag: BasinGeneticTag): SemanticCodonSequence {
  return convertCodonSequenceToSemantic(tag.codonSequence);
}
