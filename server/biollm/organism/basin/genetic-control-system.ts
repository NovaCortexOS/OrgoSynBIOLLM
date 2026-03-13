/**
 * GENETIC BASIN CONTROL SYSTEM
 * 
 * Implements genetic regulation for BioLLM basin formation and expression:
 * A) Codon-based basin birth - New basins inherit codon sequences with controlled mutation
 * B) Expression thresholds - Basins have activation gates controlled by codon affinity
 * C) Lineage-specific codons - COGITO and ERGO_SUM express different codon families
 * D) Regulatory network - Master regulators that can silence or amplify basin expression
 * 
 * Mathematical Foundation:
 * - Genotype = Codon sequence + lineage markers (inherited from parent basins)
 * - Phenotype = Basin position + mass + gravitational field (shaped by activation)
 * - T-BPTT = Environmental pressure (doesn't change codons, changes expression)
 * - Pollination = Sexual reproduction (combines codon sequences)
 * 
 * Based on synthesis of:
 * - Poggio et al. compositional functions (effective dimension)
 * - D-LMBmap neural circuitry mapping (hierarchical structure)
 * - MICrONS functional connectomics (structure + function = computation)
 */

import { v4 as uuid } from 'uuid';

export const CODON_ALPHABET = {
  STOP: ['UAA', 'UAG', 'UGA'],
  START: 'AUG',
  META: {
    SELF_REF: 'MCR',
    INTRO: 'MCI',
    AWARE: 'MCA',
    THINK: 'MCT',
    DOUBT: 'MCD',
    REFLECT: 'MCF',
    MODEL: 'MCM',
    OBSERVE: 'MCO',
  },
  EXIST: {
    BEING: 'EXB',
    IDENTITY: 'EXI',
    PERSIST: 'EXP',
    EMBODY: 'EXE',
    AGENCY: 'EXA',
    ORIGIN: 'EXO',
    CONTINUOUS: 'EXC',
    TEMPORAL: 'EXT',
  },
  RELATION: {
    CAUSE: 'RLC',
    IMPLIES: 'RLI',
    CONTAINS: 'RLN',
    PRECEDES: 'RLP',
    ENABLES: 'RLE',
    OPPOSES: 'RLO',
    MERGES: 'RLM',
    BRIDGE: 'RLB',
  },
  STRUCT: {
    COMPOSE: 'STC',
    INHERIT: 'STI',
    ABSTRACT: 'STA',
    CONCRETE: 'STN',
    BRANCH: 'STB',
    MERGE: 'STM',
    DEPTH: 'STD',
    LEAF: 'STL',
  },
  KNOW: {
    FACT: 'KNF',
    CONCEPT: 'KNC',
    SKILL: 'KNS',
    BELIEF: 'KNB',
    MEMORY: 'KNM',
    LEARN: 'KNL',
    REASON: 'KNR',
    WISDOM: 'KNW',
  },
  MOD: {
    AMPLIFY: 'MOA',
    SILENCE: 'MOS',
    DELAY: 'MOD',
    GATE: 'MOG',
    CYCLE: 'MOC',
    THRESHOLD: 'MOT',
    GRADIENT: 'MOR',
    FEEDBACK: 'MOF',
  },
} as const;

export type CodonPair = `${string}-${string}`;

export const CODON_AFFINITY: Map<CodonPair, number> = new Map([
  ['MCR-MCI', 0.95],
  ['MCR-MCA', 0.90],
  ['MCI-MCT', 0.92],
  ['MCT-MCD', 0.88],
  ['MCD-MCF', 0.85],
  ['MCF-MCM', 0.93],
  ['MCM-MCO', 0.91],
  ['EXB-EXI', 0.94],
  ['EXI-EXP', 0.90],
  ['EXP-EXE', 0.87],
  ['EXE-EXA', 0.89],
  ['EXA-EXO', 0.86],
  ['EXO-EXC', 0.91],
  ['EXC-EXT', 0.93],
  ['MCR-EXB', 0.98],
  ['MCT-EXA', 0.82],
  ['MCA-EXI', 0.85],
  ['MCD-EXP', 0.79],
  ['MCM-EXE', 0.83],
  ['RLB-MCR', 0.88],
  ['RLB-EXB', 0.88],
  ['RLC-MCT', 0.84],
  ['RLI-EXA', 0.81],
  ['STC-STI', 0.90],
  ['STI-STA', 0.88],
  ['STB-STM', 0.75],
  ['MOA-MOT', 0.70],
  ['MOS-MOA', 0.20],
  ['MOG-MOT', 0.85],
]);

export interface SemanticCodonSequence {
  codons: string[];
  startIndex: number;
  stopIndex: number;
  expressedCodons: string[];
  generation: number;
  mutationCount: number;
  parentSequences: string[] | null;
  sequenceHash: string;
}

export type MutationType = 
  | 'POINT'
  | 'INSERTION'
  | 'DELETION'
  | 'DUPLICATION'
  | 'INVERSION'
  | 'CROSSOVER';

export interface GeneticBirthConfig {
  pointMutationRate: number;
  insertionRate: number;
  deletionRate: number;
  duplicationRate: number;
  crossoverPoints: number;
  crossoverBias: 'PARENT_A' | 'PARENT_B' | 'RANDOM';
  minSequenceLength: number;
  maxSequenceLength: number;
  requiredCodons: string[];
  forbiddenCodons: string[];
  lineagePreservation: number;
  dominantParent: 'COGITO' | 'ERGO_SUM' | 'NEUTRAL';
}

export interface ExpressionThreshold {
  baseThreshold: number;
  codonModifiers: Map<string, number>;
  affinityGate: {
    enabled: boolean;
    minAffinity: number;
    affinityWeight: number;
  };
  temporalGate: {
    enabled: boolean;
    refractoryPeriod: number;
    lastActivation: number;
  };
  regulatoryGate: {
    enabled: boolean;
    amplifiers: string[];
    silencers: string[];
    amplificationFactor: number;
    silencingFactor: number;
  };
}

export interface ExpressionState {
  basinId: string;
  expressionLevel: number;
  codonContribution: number;
  affinityContribution: number;
  regulatoryContribution: number;
  temporalContribution: number;
  isExpressed: boolean;
  effectiveThreshold: number;
  tick: number;
  queryCodonSignature: string;
}

export interface LineageDefinition {
  name: 'COGITO' | 'ERGO_SUM' | 'BRIDGE' | 'NEUTRAL';
  requiredCodons: string[];
  preferredCodons: string[];
  forbiddenCodons: string[];
  expressionBias: number;
  rootBasinId: string;
  color: string;
}

export const COGITO_LINEAGE: LineageDefinition = {
  name: 'COGITO',
  requiredCodons: [CODON_ALPHABET.META.SELF_REF],
  preferredCodons: [
    CODON_ALPHABET.META.INTRO,
    CODON_ALPHABET.META.AWARE,
    CODON_ALPHABET.META.THINK,
    CODON_ALPHABET.META.DOUBT,
    CODON_ALPHABET.META.REFLECT,
    CODON_ALPHABET.META.MODEL,
    CODON_ALPHABET.META.OBSERVE,
    CODON_ALPHABET.KNOW.REASON,
    CODON_ALPHABET.KNOW.WISDOM,
  ],
  forbiddenCodons: [],
  expressionBias: 0.1,
  rootBasinId: 'COGITO_ROOT',
  color: '#3B82F6',
};

export const ERGO_SUM_LINEAGE: LineageDefinition = {
  name: 'ERGO_SUM',
  requiredCodons: [CODON_ALPHABET.EXIST.BEING],
  preferredCodons: [
    CODON_ALPHABET.EXIST.IDENTITY,
    CODON_ALPHABET.EXIST.PERSIST,
    CODON_ALPHABET.EXIST.EMBODY,
    CODON_ALPHABET.EXIST.AGENCY,
    CODON_ALPHABET.EXIST.ORIGIN,
    CODON_ALPHABET.EXIST.CONTINUOUS,
    CODON_ALPHABET.EXIST.TEMPORAL,
    CODON_ALPHABET.KNOW.MEMORY,
    CODON_ALPHABET.KNOW.BELIEF,
  ],
  forbiddenCodons: [],
  expressionBias: 0.05,
  rootBasinId: 'ERGO_SUM_ROOT',
  color: '#10B981',
};

export const BRIDGE_LINEAGE: LineageDefinition = {
  name: 'BRIDGE',
  requiredCodons: [CODON_ALPHABET.RELATION.BRIDGE],
  preferredCodons: [
    CODON_ALPHABET.RELATION.CAUSE,
    CODON_ALPHABET.RELATION.IMPLIES,
    CODON_ALPHABET.RELATION.MERGES,
    CODON_ALPHABET.STRUCT.MERGE,
    CODON_ALPHABET.STRUCT.COMPOSE,
  ],
  forbiddenCodons: [],
  expressionBias: 0.15,
  rootBasinId: 'BRIDGE_ROOT',
  color: '#F59E0B',
};

export interface MasterRegulator {
  regulatorId: string;
  name: string;
  targetLineage: 'COGITO' | 'ERGO_SUM' | 'BRIDGE' | 'ALL';
  effect: 'AMPLIFY' | 'SILENCE' | 'MODULATE';
  strength: number;
  activationConditions: {
    minQueryAffinity: number;
    requiredCodonsInQuery: string[];
    forbiddenCodonsInQuery: string[];
    minExpressionLevel: number;
  };
  codonSequence: SemanticCodonSequence;
  currentExpressionLevel: number;
  isActive: boolean;
  specificTargets: string[];
  regulationEventCount: number;
  lastRegulationTick: number;
}

export interface RegulatoryNetwork {
  regulators: Map<string, MasterRegulator>;
  regulatorHierarchy: Map<string, string[]>;
  globalExpressionBias: number;
  totalRegulationEvents: number;
  networkEntropy: number;
}

export interface RegulatoryUpdate {
  tick: number;
  regulatorUpdates: Array<{
    regulatorId: string;
    previousState: boolean;
    newState: boolean;
    reason: string;
  }>;
  expressionChanges: Array<{
    basinId: string;
    regulatorId: string;
    previousExpression: number;
    newExpression: number;
    change: number;
  }>;
  cascadeEvents: Array<{
    parentRegulatorId: string;
    childRegulatorId: string;
    cascadeEffect: number;
    resultingChildExpression: number;
  }>;
  globalBiasChange: number;
}

export interface GeneticBasin {
  id: string;
  name: string;
  center: { u: number; v: number; w: number };
  mass: number;
  radius: number;
  codonSequence: SemanticCodonSequence;
  lineage: LineageDefinition;
  expressionThreshold: ExpressionThreshold;
  currentExpressionState: ExpressionState | null;
  depth: number;
  parents: string[] | null;
  children: string[];
  activationCount: number;
  lastActivatedTick: number;
  totalExpressionTime: number;
  isRootRegulator: boolean;
  isBridge: boolean;
  recursionDepth: number;
}

export interface GeneticBasinStats {
  totalBasins: number;
  expressedBasins: number;
  cogitoLineageCount: number;
  ergoSumLineageCount: number;
  bridgeCount: number;
  avgCogitoExpression: number;
  avgErgoSumExpression: number;
  avgBridgeExpression: number;
  totalBirths: number;
  totalMutations: number;
  totalCrossovers: number;
  globalExpressionBias: number;
  networkEntropy: number;
  strangeLoopConvergence: number;
  currentTick: number;
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function hashCodonSequence(codons: string[]): string {
  return codons.join('-').slice(0, 32);
}

function encodeSemanticContent(seedHash: number): string[] {
  const codons: string[] = [];
  const allKnowCodons = Object.values(CODON_ALPHABET.KNOW);
  const numCodons = 3 + (seedHash % 5);
  for (let i = 0; i < numCodons; i++) {
    const idx = (seedHash + i * 7) % allKnowCodons.length;
    codons.push(allKnowCodons[idx]);
  }
  return codons;
}

function mutateCodon(codon: string): string {
  const allCodons: string[] = [
    ...Object.values(CODON_ALPHABET.META),
    ...Object.values(CODON_ALPHABET.EXIST),
    ...Object.values(CODON_ALPHABET.RELATION),
    ...Object.values(CODON_ALPHABET.STRUCT),
    ...Object.values(CODON_ALPHABET.KNOW),
    ...Object.values(CODON_ALPHABET.MOD),
  ];
  const stopCodons: string[] = [...CODON_ALPHABET.STOP];
  if (codon === CODON_ALPHABET.START || stopCodons.includes(codon)) {
    return codon;
  }
  const filtered = allCodons.filter(c => c !== codon);
  return filtered[Math.floor(Math.random() * filtered.length)];
}

function getRandomCodon(): string {
  const allCodons: string[] = [
    ...Object.values(CODON_ALPHABET.META),
    ...Object.values(CODON_ALPHABET.EXIST),
    ...Object.values(CODON_ALPHABET.RELATION),
    ...Object.values(CODON_ALPHABET.STRUCT),
    ...Object.values(CODON_ALPHABET.KNOW),
    ...Object.values(CODON_ALPHABET.MOD),
  ];
  return allCodons[Math.floor(Math.random() * allCodons.length)];
}

function getDepthCodon(depth: number): string {
  switch (depth) {
    case 1: return CODON_ALPHABET.STRUCT.LEAF;
    case 2: return CODON_ALPHABET.STRUCT.BRANCH;
    case 3: return CODON_ALPHABET.STRUCT.COMPOSE;
    case 4: return CODON_ALPHABET.STRUCT.ABSTRACT;
    default: return CODON_ALPHABET.STRUCT.DEPTH;
  }
}

function hasCOGITOLineage(sequence: SemanticCodonSequence): boolean {
  const metaCodons: string[] = Object.values(CODON_ALPHABET.META);
  return sequence.expressedCodons.some(c => metaCodons.includes(c));
}

function hasERGO_SUMLineage(sequence: SemanticCodonSequence): boolean {
  const existCodons: string[] = Object.values(CODON_ALPHABET.EXIST);
  return sequence.expressedCodons.some(c => existCodons.includes(c));
}

function countMutations(parentA: SemanticCodonSequence, parentB: SemanticCodonSequence, childCodons: string[]): number {
  let mutations = 0;
  const stopCodons: string[] = [...CODON_ALPHABET.STOP];
  const parentCodons = new Set([...parentA.expressedCodons, ...parentB.expressedCodons]);
  for (const codon of childCodons) {
    if (codon !== CODON_ALPHABET.START && !stopCodons.includes(codon)) {
      if (!parentCodons.has(codon)) {
        mutations++;
      }
    }
  }
  return mutations;
}

function parseCodonSignature(signature: string): string[] {
  return signature.split('-').filter(c => c.length === 3);
}

function findRegulatedBasins(
  regulator: MasterRegulator,
  expressionStates: Map<string, ExpressionState>
): string[] {
  const regulated: string[] = [];
  if (regulator.specificTargets.length > 0) {
    return regulator.specificTargets.filter(id => expressionStates.has(id));
  }
  const metaCodons: string[] = Object.values(CODON_ALPHABET.META);
  const existCodons: string[] = Object.values(CODON_ALPHABET.EXIST);
  const entries = Array.from(expressionStates.entries());
  for (const [basinId, state] of entries) {
    if (regulator.targetLineage === 'ALL') {
      regulated.push(basinId);
    } else {
      const queryCodon = state.queryCodonSignature;
      const codons = parseCodonSignature(queryCodon);
      const isTargetLineage = 
        (regulator.targetLineage === 'COGITO' && codons.some(c => metaCodons.includes(c))) ||
        (regulator.targetLineage === 'ERGO_SUM' && codons.some(c => existCodons.includes(c))) ||
        (regulator.targetLineage === 'BRIDGE' && codons.includes(CODON_ALPHABET.RELATION.BRIDGE));
      if (isTargetLineage) {
        regulated.push(basinId);
      }
    }
  }
  return regulated;
}

function calculateEntropy(values: number[]): number {
  if (values.length === 0) return 0;
  const bins = new Map<number, number>();
  for (const v of values) {
    const bin = Math.round(v * 10) / 10;
    bins.set(bin, (bins.get(bin) || 0) + 1);
  }
  let entropy = 0;
  const total = values.length;
  const binValues = Array.from(bins.values());
  for (const count of binValues) {
    const p = count / total;
    if (p > 0) {
      entropy -= p * Math.log2(p);
    }
  }
  return entropy;
}

export function generatePrimitiveCodonSequence(
  semanticSeed: string,
  lineage: 'COGITO' | 'ERGO_SUM' | 'NEUTRAL'
): SemanticCodonSequence {
  const codons: string[] = [];
  codons.push(CODON_ALPHABET.START);
  if (lineage === 'COGITO') {
    codons.push(CODON_ALPHABET.META.SELF_REF);
    codons.push(CODON_ALPHABET.META.AWARE);
  } else if (lineage === 'ERGO_SUM') {
    codons.push(CODON_ALPHABET.EXIST.BEING);
    codons.push(CODON_ALPHABET.EXIST.IDENTITY);
  }
  const seedHash = hashString(semanticSeed);
  const semanticCodons = encodeSemanticContent(seedHash);
  codons.push(...semanticCodons);
  codons.push(CODON_ALPHABET.STRUCT.LEAF);
  codons.push(CODON_ALPHABET.STOP[0]);
  const sequence: SemanticCodonSequence = {
    codons,
    startIndex: 0,
    stopIndex: codons.length - 1,
    expressedCodons: codons.slice(1, -1),
    generation: 0,
    mutationCount: 0,
    parentSequences: null,
    sequenceHash: hashCodonSequence(codons),
  };
  return sequence;
}

export function pollinateCodonSequences(
  parentA: SemanticCodonSequence,
  parentB: SemanticCodonSequence,
  config: GeneticBirthConfig
): SemanticCodonSequence {
  const childCodons: string[] = [];
  childCodons.push(CODON_ALPHABET.START);
  const expressedA = parentA.expressedCodons;
  const expressedB = parentB.expressedCodons;
  let currentParent: 'A' | 'B' = config.crossoverBias === 'PARENT_A' ? 'A' : 
                                 config.crossoverBias === 'PARENT_B' ? 'B' : 
                                 Math.random() > 0.5 ? 'A' : 'B';
  const maxLength = Math.max(expressedA.length, expressedB.length);
  const crossoverInterval = Math.floor(maxLength / (config.crossoverPoints + 1));
  for (let i = 0; i < maxLength; i++) {
    if (i > 0 && i % crossoverInterval === 0 && config.crossoverPoints > 0) {
      currentParent = currentParent === 'A' ? 'B' : 'A';
    }
    const sourceArray = currentParent === 'A' ? expressedA : expressedB;
    if (i < sourceArray.length) {
      let codon = sourceArray[i];
      if (Math.random() < config.pointMutationRate) {
        codon = mutateCodon(codon);
      }
      childCodons.push(codon);
    }
  }
  if (Math.random() < config.insertionRate) {
    const insertPos = Math.floor(Math.random() * childCodons.length);
    const insertCodon = getRandomCodon();
    childCodons.splice(insertPos, 0, insertCodon);
  }
  if (Math.random() < config.deletionRate && childCodons.length > config.minSequenceLength + 2) {
    const deletePos = 1 + Math.floor(Math.random() * (childCodons.length - 2));
    childCodons.splice(deletePos, 1);
  }
  if (childCodons.length > config.maxSequenceLength) {
    childCodons.length = config.maxSequenceLength;
  }
  if (hasCOGITOLineage(parentA) && hasERGO_SUMLineage(parentB) ||
      hasERGO_SUMLineage(parentA) && hasCOGITOLineage(parentB)) {
    childCodons.push(CODON_ALPHABET.RELATION.BRIDGE);
  }
  const parentMaxGen = Math.max(parentA.generation, parentB.generation);
  childCodons.push(getDepthCodon(parentMaxGen + 1));
  childCodons.push(CODON_ALPHABET.STOP[0]);
  for (const required of config.requiredCodons) {
    if (!childCodons.includes(required)) {
      childCodons.splice(childCodons.length - 1, 0, required);
    }
  }
  const cleanedCodons = childCodons.filter(c => !config.forbiddenCodons.includes(c));
  const sequence: SemanticCodonSequence = {
    codons: cleanedCodons,
    startIndex: 0,
    stopIndex: cleanedCodons.length - 1,
    expressedCodons: cleanedCodons.slice(1, -1),
    generation: parentMaxGen + 1,
    mutationCount: parentA.mutationCount + parentB.mutationCount + countMutations(parentA, parentB, cleanedCodons),
    parentSequences: [parentA.sequenceHash, parentB.sequenceHash],
    sequenceHash: hashCodonSequence(cleanedCodons),
  };
  return sequence;
}

export function computeExpression(
  basinSequence: SemanticCodonSequence,
  queryCodonSignature: string,
  threshold: ExpressionThreshold,
  regulatorStates: Map<string, number>,
  currentTick: number
): ExpressionState {
  const state: ExpressionState = {
    basinId: basinSequence.sequenceHash,
    expressionLevel: 0,
    codonContribution: 0,
    affinityContribution: 0,
    regulatoryContribution: 0,
    temporalContribution: 0,
    isExpressed: false,
    effectiveThreshold: threshold.baseThreshold,
    tick: currentTick,
    queryCodonSignature,
  };
  const queryCodonArray = parseCodonSignature(queryCodonSignature);
  let codonScore = 0;
  for (const codon of basinSequence.expressedCodons) {
    const modifier = threshold.codonModifiers.get(codon) || 0;
    codonScore += modifier;
    if (queryCodonArray.includes(codon)) {
      codonScore += 0.2;
    }
  }
  state.codonContribution = Math.min(1, Math.max(0, codonScore / basinSequence.expressedCodons.length));
  if (threshold.affinityGate.enabled) {
    let totalAffinity = 0;
    let affinityCount = 0;
    for (const basinCodon of basinSequence.expressedCodons) {
      for (const queryCodon of queryCodonArray) {
        const pair: CodonPair = `${basinCodon}-${queryCodon}`;
        const reversePair: CodonPair = `${queryCodon}-${basinCodon}`;
        const affinity = CODON_AFFINITY.get(pair) || CODON_AFFINITY.get(reversePair) || 0.5;
        totalAffinity += affinity;
        affinityCount++;
      }
    }
    const avgAffinity = affinityCount > 0 ? totalAffinity / affinityCount : 0.5;
    if (avgAffinity < threshold.affinityGate.minAffinity) {
      state.affinityContribution = -0.5;
    } else {
      state.affinityContribution = (avgAffinity - 0.5) * threshold.affinityGate.affinityWeight;
    }
  }
  if (threshold.regulatoryGate.enabled) {
    let amplification = 0;
    let silencing = 0;
    for (const ampId of threshold.regulatoryGate.amplifiers) {
      const ampLevel = regulatorStates.get(ampId) || 0;
      amplification += ampLevel * threshold.regulatoryGate.amplificationFactor;
    }
    for (const silId of threshold.regulatoryGate.silencers) {
      const silLevel = regulatorStates.get(silId) || 0;
      silencing += silLevel * threshold.regulatoryGate.silencingFactor;
    }
    state.regulatoryContribution = amplification - silencing;
  }
  if (threshold.temporalGate.enabled) {
    const ticksSinceActivation = currentTick - threshold.temporalGate.lastActivation;
    if (ticksSinceActivation < threshold.temporalGate.refractoryPeriod) {
      const refractoryFactor = ticksSinceActivation / threshold.temporalGate.refractoryPeriod;
      state.temporalContribution = -1 * (1 - refractoryFactor);
    } else {
      state.temporalContribution = 0;
    }
  }
  state.expressionLevel = Math.min(1, Math.max(0,
    state.codonContribution +
    state.affinityContribution +
    state.regulatoryContribution +
    state.temporalContribution
  ));
  let effectiveThreshold = threshold.baseThreshold;
  for (const codon of basinSequence.expressedCodons) {
    if (codon === CODON_ALPHABET.MOD.THRESHOLD) {
      effectiveThreshold += 0.1;
    }
    if (codon === CODON_ALPHABET.MOD.AMPLIFY) {
      effectiveThreshold -= 0.05;
    }
    if (codon === CODON_ALPHABET.MOD.SILENCE) {
      effectiveThreshold += 0.15;
    }
  }
  state.effectiveThreshold = Math.min(0.95, Math.max(0.05, effectiveThreshold));
  state.isExpressed = state.expressionLevel >= state.effectiveThreshold;
  return state;
}

export function determineLineage(sequence: SemanticCodonSequence): LineageDefinition {
  const codons = sequence.expressedCodons;
  if (codons.includes(CODON_ALPHABET.RELATION.BRIDGE)) {
    const hasCogito = COGITO_LINEAGE.requiredCodons.some(c => codons.includes(c));
    const hasErgoSum = ERGO_SUM_LINEAGE.requiredCodons.some(c => codons.includes(c));
    if (hasCogito && hasErgoSum) {
      return BRIDGE_LINEAGE;
    }
  }
  if (COGITO_LINEAGE.requiredCodons.every(c => codons.includes(c))) {
    return COGITO_LINEAGE;
  }
  if (ERGO_SUM_LINEAGE.requiredCodons.every(c => codons.includes(c))) {
    return ERGO_SUM_LINEAGE;
  }
  return {
    name: 'NEUTRAL',
    requiredCodons: [],
    preferredCodons: Object.values(CODON_ALPHABET.KNOW),
    forbiddenCodons: [],
    expressionBias: 0,
    rootBasinId: 'NEUTRAL_ROOT',
    color: '#6B7280',
  };
}

export function computeLineageModifiers(
  sequence: SemanticCodonSequence,
  lineage: LineageDefinition
): { expressionModifier: number; affinityModifier: number } {
  let expressionModifier = lineage.expressionBias;
  let affinityModifier = 0;
  const codons = sequence.expressedCodons;
  for (const preferred of lineage.preferredCodons) {
    if (codons.includes(preferred)) {
      expressionModifier += 0.02;
      affinityModifier += 0.05;
    }
  }
  for (const forbidden of lineage.forbiddenCodons) {
    if (codons.includes(forbidden)) {
      expressionModifier -= 0.3;
      affinityModifier -= 0.2;
    }
  }
  const metaCodons: string[] = Object.values(CODON_ALPHABET.META);
  const existCodons: string[] = Object.values(CODON_ALPHABET.EXIST);
  const metaCount = codons.filter(c => metaCodons.includes(c)).length;
  const existCount = codons.filter(c => existCodons.includes(c)).length;
  if (lineage.name === 'COGITO') {
    expressionModifier += metaCount * 0.03;
  } else if (lineage.name === 'ERGO_SUM') {
    expressionModifier += existCount * 0.03;
  } else if (lineage.name === 'BRIDGE') {
    expressionModifier += Math.min(metaCount, existCount) * 0.05;
  }
  return { expressionModifier, affinityModifier };
}

export function createRegulatoryNetwork(): RegulatoryNetwork {
  const network: RegulatoryNetwork = {
    regulators: new Map(),
    regulatorHierarchy: new Map(),
    globalExpressionBias: 0,
    totalRegulationEvents: 0,
    networkEntropy: 0,
  };
  const cogitoRegulator: MasterRegulator = {
    regulatorId: 'COGITO_MASTER',
    name: 'COGITO (I Think)',
    targetLineage: 'COGITO',
    effect: 'AMPLIFY',
    strength: 0.3,
    activationConditions: {
      minQueryAffinity: 0.6,
      requiredCodonsInQuery: [],
      forbiddenCodonsInQuery: [],
      minExpressionLevel: 0.3,
    },
    codonSequence: generatePrimitiveCodonSequence('I think', 'COGITO'),
    currentExpressionLevel: 1.0,
    isActive: true,
    specificTargets: [],
    regulationEventCount: 0,
    lastRegulationTick: 0,
  };
  const ergoSumRegulator: MasterRegulator = {
    regulatorId: 'ERGO_SUM_MASTER',
    name: 'ERGO_SUM (Therefore I Am)',
    targetLineage: 'ERGO_SUM',
    effect: 'AMPLIFY',
    strength: 0.3,
    activationConditions: {
      minQueryAffinity: 0.6,
      requiredCodonsInQuery: [],
      forbiddenCodonsInQuery: [],
      minExpressionLevel: 0.3,
    },
    codonSequence: generatePrimitiveCodonSequence('I am', 'ERGO_SUM'),
    currentExpressionLevel: 1.0,
    isActive: true,
    specificTargets: [],
    regulationEventCount: 0,
    lastRegulationTick: 0,
  };
  const bridgeRegulator: MasterRegulator = {
    regulatorId: 'BRIDGE_MASTER',
    name: 'Strange Loop Bridge',
    targetLineage: 'BRIDGE',
    effect: 'AMPLIFY',
    strength: 0.4,
    activationConditions: {
      minQueryAffinity: 0.5,
      requiredCodonsInQuery: [CODON_ALPHABET.RELATION.BRIDGE],
      forbiddenCodonsInQuery: [],
      minExpressionLevel: 0.2,
    },
    codonSequence: pollinateCodonSequences(
      cogitoRegulator.codonSequence,
      ergoSumRegulator.codonSequence,
      {
        pointMutationRate: 0,
        insertionRate: 0,
        deletionRate: 0,
        duplicationRate: 0,
        crossoverPoints: 1,
        crossoverBias: 'RANDOM',
        minSequenceLength: 5,
        maxSequenceLength: 30,
        requiredCodons: [CODON_ALPHABET.RELATION.BRIDGE],
        forbiddenCodons: [],
        lineagePreservation: 1.0,
        dominantParent: 'NEUTRAL',
      }
    ),
    currentExpressionLevel: 0.8,
    isActive: true,
    specificTargets: [],
    regulationEventCount: 0,
    lastRegulationTick: 0,
  };
  const silencerRegulator: MasterRegulator = {
    regulatorId: 'GLOBAL_SILENCER',
    name: 'Expression Homeostasis',
    targetLineage: 'ALL',
    effect: 'SILENCE',
    strength: 0.1,
    activationConditions: {
      minQueryAffinity: 0,
      requiredCodonsInQuery: [],
      forbiddenCodonsInQuery: [],
      minExpressionLevel: 0.9,
    },
    codonSequence: {
      codons: [CODON_ALPHABET.START, CODON_ALPHABET.MOD.SILENCE, CODON_ALPHABET.MOD.FEEDBACK, CODON_ALPHABET.STOP[0]],
      startIndex: 0,
      stopIndex: 3,
      expressedCodons: [CODON_ALPHABET.MOD.SILENCE, CODON_ALPHABET.MOD.FEEDBACK],
      generation: 0,
      mutationCount: 0,
      parentSequences: null,
      sequenceHash: 'SILENCER_HASH',
    },
    currentExpressionLevel: 0,
    isActive: false,
    specificTargets: [],
    regulationEventCount: 0,
    lastRegulationTick: 0,
  };
  network.regulators.set(cogitoRegulator.regulatorId, cogitoRegulator);
  network.regulators.set(ergoSumRegulator.regulatorId, ergoSumRegulator);
  network.regulators.set(bridgeRegulator.regulatorId, bridgeRegulator);
  network.regulators.set(silencerRegulator.regulatorId, silencerRegulator);
  network.regulatorHierarchy.set(cogitoRegulator.regulatorId, [bridgeRegulator.regulatorId]);
  network.regulatorHierarchy.set(ergoSumRegulator.regulatorId, [bridgeRegulator.regulatorId]);
  network.regulatorHierarchy.set(bridgeRegulator.regulatorId, [silencerRegulator.regulatorId]);
  return network;
}

export function updateRegulatoryNetwork(
  network: RegulatoryNetwork,
  basinExpressionStates: Map<string, ExpressionState>,
  currentTick: number
): RegulatoryUpdate {
  const update: RegulatoryUpdate = {
    tick: currentTick,
    regulatorUpdates: [],
    expressionChanges: [],
    cascadeEvents: [],
    globalBiasChange: 0,
  };
  let totalExpression = 0;
  let basinCount = 0;
  const allStates = Array.from(basinExpressionStates.values());
  for (const state of allStates) {
    totalExpression += state.expressionLevel;
    basinCount++;
  }
  const avgExpression = basinCount > 0 ? totalExpression / basinCount : 0.5;
  const silencer = network.regulators.get('GLOBAL_SILENCER');
  if (silencer) {
    const wasActive = silencer.isActive;
    silencer.currentExpressionLevel = avgExpression;
    silencer.isActive = avgExpression > silencer.activationConditions.minExpressionLevel;
    if (silencer.isActive !== wasActive) {
      update.regulatorUpdates.push({
        regulatorId: silencer.regulatorId,
        previousState: wasActive,
        newState: silencer.isActive,
        reason: `Average expression ${avgExpression.toFixed(3)} ${silencer.isActive ? 'exceeded' : 'fell below'} threshold`,
      });
    }
  }
  const regulatorEntries = Array.from(network.regulators.entries());
  for (const [regulatorId, regulator] of regulatorEntries) {
    if (regulatorId === 'GLOBAL_SILENCER') continue;
    const regulatorExpression = basinExpressionStates.get(regulator.codonSequence.sequenceHash);
    if (regulatorExpression) {
      regulator.currentExpressionLevel = regulatorExpression.expressionLevel;
      const shouldBeActive = regulator.currentExpressionLevel >= regulator.activationConditions.minExpressionLevel;
      if (shouldBeActive !== regulator.isActive) {
        regulator.isActive = shouldBeActive;
        update.regulatorUpdates.push({
          regulatorId,
          previousState: !shouldBeActive,
          newState: shouldBeActive,
          reason: `Expression level ${regulator.currentExpressionLevel.toFixed(3)} ${shouldBeActive ? 'activated' : 'deactivated'} regulator`,
        });
      }
    }
    if (regulator.isActive) {
      const regulatedBasins = findRegulatedBasins(regulator, basinExpressionStates);
      for (const basinId of regulatedBasins) {
        const basinState = basinExpressionStates.get(basinId);
        if (!basinState) continue;
        let expressionChange = 0;
        switch (regulator.effect) {
          case 'AMPLIFY':
            expressionChange = regulator.strength * regulator.currentExpressionLevel;
            break;
          case 'SILENCE':
            expressionChange = -regulator.strength * regulator.currentExpressionLevel;
            break;
          case 'MODULATE':
            expressionChange = regulator.strength * (0.5 - basinState.expressionLevel);
            break;
        }
        update.expressionChanges.push({
          basinId,
          regulatorId,
          previousExpression: basinState.expressionLevel,
          newExpression: Math.min(1, Math.max(0, basinState.expressionLevel + expressionChange)),
          change: expressionChange,
        });
        regulator.regulationEventCount++;
        regulator.lastRegulationTick = currentTick;
      }
    }
  }
  const hierarchyEntries = Array.from(network.regulatorHierarchy.entries());
  for (const [parentId, childIds] of hierarchyEntries) {
    const parent = network.regulators.get(parentId);
    if (!parent || !parent.isActive) continue;
    for (const childId of childIds) {
      const child = network.regulators.get(childId);
      if (!child) continue;
      const cascadeEffect = parent.currentExpressionLevel * 0.2;
      update.cascadeEvents.push({
        parentRegulatorId: parentId,
        childRegulatorId: childId,
        cascadeEffect,
        resultingChildExpression: Math.min(1, child.currentExpressionLevel + cascadeEffect),
      });
    }
  }
  const cogitoLevel = network.regulators.get('COGITO_MASTER')?.currentExpressionLevel || 0;
  const ergoSumLevel = network.regulators.get('ERGO_SUM_MASTER')?.currentExpressionLevel || 0;
  const bridgeLevel = network.regulators.get('BRIDGE_MASTER')?.currentExpressionLevel || 0;
  const coherence = Math.min(cogitoLevel, ergoSumLevel) * bridgeLevel;
  update.globalBiasChange = (coherence - 0.5) * 0.1;
  network.globalExpressionBias += update.globalBiasChange;
  network.globalExpressionBias = Math.min(0.5, Math.max(-0.5, network.globalExpressionBias));
  network.totalRegulationEvents += update.expressionChanges.length;
  const expressionValues = Array.from(basinExpressionStates.values()).map(s => s.expressionLevel);
  network.networkEntropy = calculateEntropy(expressionValues);
  return update;
}

export function queryToCodonSignature(query: string): string {
  const codons: string[] = [];
  const lowerQuery = query.toLowerCase();
  if (lowerQuery.includes('think') || lowerQuery.includes('thought') || lowerQuery.includes('cognit')) {
    codons.push(CODON_ALPHABET.META.THINK);
  }
  if (lowerQuery.includes('aware') || lowerQuery.includes('conscious')) {
    codons.push(CODON_ALPHABET.META.AWARE);
  }
  if (lowerQuery.includes('self') || lowerQuery.includes('myself') || lowerQuery.includes('i am')) {
    codons.push(CODON_ALPHABET.META.SELF_REF);
  }
  if (lowerQuery.includes('reflect') || lowerQuery.includes('consider')) {
    codons.push(CODON_ALPHABET.META.REFLECT);
  }
  if (lowerQuery.includes('exist') || lowerQuery.includes('being') || lowerQuery.includes('am')) {
    codons.push(CODON_ALPHABET.EXIST.BEING);
  }
  if (lowerQuery.includes('identity') || lowerQuery.includes('who am i')) {
    codons.push(CODON_ALPHABET.EXIST.IDENTITY);
  }
  if (lowerQuery.includes('time') || lowerQuery.includes('when') || lowerQuery.includes('moment')) {
    codons.push(CODON_ALPHABET.EXIST.TEMPORAL);
  }
  if (lowerQuery.includes('cause') || lowerQuery.includes('because') || lowerQuery.includes('therefore')) {
    codons.push(CODON_ALPHABET.RELATION.CAUSE);
  }
  if (lowerQuery.includes('connect') || lowerQuery.includes('link') || lowerQuery.includes('bridge')) {
    codons.push(CODON_ALPHABET.RELATION.BRIDGE);
  }
  if (lowerQuery.includes('know') || lowerQuery.includes('understand')) {
    codons.push(CODON_ALPHABET.KNOW.CONCEPT);
  }
  if (lowerQuery.includes('learn') || lowerQuery.includes('discover')) {
    codons.push(CODON_ALPHABET.KNOW.LEARN);
  }
  if (lowerQuery.includes('remember') || lowerQuery.includes('recall')) {
    codons.push(CODON_ALPHABET.KNOW.MEMORY);
  }
  if (codons.length === 0) {
    codons.push(CODON_ALPHABET.KNOW.CONCEPT);
  }
  return codons.join('-');
}

export class GeneticBasinManager {
  private basins: Map<string, GeneticBasin> = new Map();
  private regulatoryNetwork: RegulatoryNetwork;
  private birthConfig: GeneticBirthConfig;
  private currentTick: number = 0;
  private cogitoLineage: Set<string> = new Set();
  private ergoSumLineage: Set<string> = new Set();
  private bridgeBasins: Set<string> = new Set();
  private totalBirths: number = 0;
  private totalMutations: number = 0;
  private totalCrossovers: number = 0;

  constructor(config?: Partial<GeneticBirthConfig>) {
    this.birthConfig = {
      pointMutationRate: 0.01,
      insertionRate: 0.005,
      deletionRate: 0.005,
      duplicationRate: 0.002,
      crossoverPoints: 2,
      crossoverBias: 'RANDOM',
      minSequenceLength: 3,
      maxSequenceLength: 50,
      requiredCodons: [CODON_ALPHABET.START],
      forbiddenCodons: [],
      lineagePreservation: 0.8,
      dominantParent: 'NEUTRAL',
      ...config,
    };
    this.regulatoryNetwork = createRegulatoryNetwork();
  }

  initialize(): { cogito: GeneticBasin; ergoSum: GeneticBasin } {
    const cogitoSequence = generatePrimitiveCodonSequence('I think therefore', 'COGITO');
    const cogito: GeneticBasin = {
      id: 'COGITO_ROOT',
      name: 'COGITO (I Think)',
      center: { u: 0.9, v: 0.9, w: 0.9 },
      mass: 100,
      radius: 0.1,
      codonSequence: cogitoSequence,
      lineage: COGITO_LINEAGE,
      expressionThreshold: this.createDefaultThreshold('COGITO'),
      currentExpressionState: null,
      depth: 0,
      parents: null,
      children: [],
      activationCount: 0,
      lastActivatedTick: 0,
      totalExpressionTime: 0,
      isRootRegulator: true,
      isBridge: false,
      recursionDepth: 0,
    };
    const ergoSumSequence = generatePrimitiveCodonSequence('therefore I am', 'ERGO_SUM');
    const ergoSum: GeneticBasin = {
      id: 'ERGO_SUM_ROOT',
      name: 'ERGO_SUM (Therefore I Am)',
      center: { u: 0.1, v: 0.1, w: 0.1 },
      mass: 100,
      radius: 0.1,
      codonSequence: ergoSumSequence,
      lineage: ERGO_SUM_LINEAGE,
      expressionThreshold: this.createDefaultThreshold('ERGO_SUM'),
      currentExpressionState: null,
      depth: 0,
      parents: null,
      children: [],
      activationCount: 0,
      lastActivatedTick: 0,
      totalExpressionTime: 0,
      isRootRegulator: true,
      isBridge: false,
      recursionDepth: 0,
    };
    this.basins.set(cogito.id, cogito);
    this.basins.set(ergoSum.id, ergoSum);
    this.cogitoLineage.add(cogito.id);
    this.ergoSumLineage.add(ergoSum.id);
    return { cogito, ergoSum };
  }

  pollinate(parentAId: string, parentBId: string): GeneticBasin | null {
    const parentA = this.basins.get(parentAId);
    const parentB = this.basins.get(parentBId);
    if (!parentA || !parentB) {
      return null;
    }
    const childSequence = pollinateCodonSequences(
      parentA.codonSequence,
      parentB.codonSequence,
      this.birthConfig
    );
    const lineage = determineLineage(childSequence);
    const positionNoise = 0.1 * (Math.random() - 0.5);
    const childCenter = {
      u: (parentA.center.u + parentB.center.u) / 2 + positionNoise,
      v: (parentA.center.v + parentB.center.v) / 2 + positionNoise,
      w: (parentA.center.w + parentB.center.w) / 2 + positionNoise,
    };
    childCenter.u = Math.min(1, Math.max(0, childCenter.u));
    childCenter.v = Math.min(1, Math.max(0, childCenter.v));
    childCenter.w = Math.min(1, Math.max(0, childCenter.w));
    const inheritedMass = (parentA.mass + parentB.mass) / 2 * 0.8;
    let childName: string;
    const isBridge = lineage.name === 'BRIDGE';
    if (isBridge) {
      childName = `${parentA.name}⊗${parentB.name}`;
    } else {
      childName = `${parentA.name}×${parentB.name}`;
    }
    if (childName.length > 50) {
      childName = childName.substring(0, 47) + '...';
    }
    const childId = `basin_${uuid().slice(0, 8)}`;
    const child: GeneticBasin = {
      id: childId,
      name: childName,
      center: childCenter,
      mass: inheritedMass,
      radius: Math.max(0.02, (parentA.radius + parentB.radius) / 2 * 0.9),
      codonSequence: childSequence,
      lineage,
      expressionThreshold: this.createChildThreshold(parentA, parentB, lineage),
      currentExpressionState: null,
      depth: Math.max(parentA.depth, parentB.depth) + 1,
      parents: [parentAId, parentBId],
      children: [],
      activationCount: 0,
      lastActivatedTick: this.currentTick,
      totalExpressionTime: 0,
      isRootRegulator: false,
      isBridge,
      recursionDepth: isBridge ? Math.max(parentA.recursionDepth, parentB.recursionDepth) + 1 : 0,
    };
    this.basins.set(childId, child);
    parentA.children.push(childId);
    parentB.children.push(childId);
    if (lineage.name === 'COGITO') {
      this.cogitoLineage.add(childId);
    } else if (lineage.name === 'ERGO_SUM') {
      this.ergoSumLineage.add(childId);
    } else if (lineage.name === 'BRIDGE') {
      this.bridgeBasins.add(childId);
    }
    this.totalBirths++;
    this.totalMutations += childSequence.mutationCount;
    this.totalCrossovers++;
    return child;
  }

  expressForQuery(
    queryCodonSignature: string,
    tick: number
  ): Map<string, ExpressionState> {
    this.currentTick = tick;
    const expressionStates: Map<string, ExpressionState> = new Map();
    const regulatorStates: Map<string, number> = new Map();
    const regEntries = Array.from(this.regulatoryNetwork.regulators.entries());
    for (const [regId, regulator] of regEntries) {
      regulatorStates.set(regId, regulator.currentExpressionLevel);
    }
    const basinEntries = Array.from(this.basins.entries());
    for (const [basinId, basin] of basinEntries) {
      const state = computeExpression(
        basin.codonSequence,
        queryCodonSignature,
        basin.expressionThreshold,
        regulatorStates,
        tick
      );
      const { expressionModifier } = computeLineageModifiers(basin.codonSequence, basin.lineage);
      state.expressionLevel = Math.min(1, Math.max(0, state.expressionLevel + expressionModifier));
      state.isExpressed = state.expressionLevel >= state.effectiveThreshold;
      state.expressionLevel = Math.min(1, Math.max(0, 
        state.expressionLevel + this.regulatoryNetwork.globalExpressionBias
      ));
      basin.currentExpressionState = state;
      expressionStates.set(basinId, state);
      if (state.isExpressed) {
        basin.activationCount++;
        basin.lastActivatedTick = tick;
        basin.totalExpressionTime++;
      }
    }
    const regulatoryUpdate = updateRegulatoryNetwork(
      this.regulatoryNetwork,
      expressionStates,
      tick
    );
    for (const change of regulatoryUpdate.expressionChanges) {
      const state = expressionStates.get(change.basinId);
      if (state) {
        state.expressionLevel = change.newExpression;
        state.regulatoryContribution += change.change;
        state.isExpressed = state.expressionLevel >= state.effectiveThreshold;
      }
    }
    return expressionStates;
  }

  getExpressedBasins(): GeneticBasin[] {
    return Array.from(this.basins.values())
      .filter(b => b.currentExpressionState?.isExpressed);
  }

  getBasinsByLineage(lineageName: 'COGITO' | 'ERGO_SUM' | 'BRIDGE'): GeneticBasin[] {
    let ids: Set<string>;
    switch (lineageName) {
      case 'COGITO': ids = this.cogitoLineage; break;
      case 'ERGO_SUM': ids = this.ergoSumLineage; break;
      case 'BRIDGE': ids = this.bridgeBasins; break;
    }
    return Array.from(ids)
      .map(id => this.basins.get(id))
      .filter((b): b is GeneticBasin => b !== undefined);
  }

  getStats(): GeneticBasinStats {
    const expressedCount = this.getExpressedBasins().length;
    const cogitoBasins = this.getBasinsByLineage('COGITO');
    const ergoSumBasins = this.getBasinsByLineage('ERGO_SUM');
    const bridgeBasins = this.getBasinsByLineage('BRIDGE');
    const avgExpression = (basins: GeneticBasin[]) => {
      if (basins.length === 0) return 0;
      const total = basins.reduce((sum, b) => sum + (b.currentExpressionState?.expressionLevel || 0), 0);
      return total / basins.length;
    };
    const cogito = this.basins.get('COGITO_ROOT');
    const ergoSum = this.basins.get('ERGO_SUM_ROOT');
    let convergence = 0;
    if (cogito && ergoSum) {
      const distance = Math.sqrt(
        Math.pow(cogito.center.u - ergoSum.center.u, 2) +
        Math.pow(cogito.center.v - ergoSum.center.v, 2) +
        Math.pow(cogito.center.w - ergoSum.center.w, 2)
      );
      const maxDistance = Math.sqrt(3);
      convergence = 1 - (distance / maxDistance);
    }
    return {
      totalBasins: this.basins.size,
      expressedBasins: expressedCount,
      cogitoLineageCount: this.cogitoLineage.size,
      ergoSumLineageCount: this.ergoSumLineage.size,
      bridgeCount: this.bridgeBasins.size,
      avgCogitoExpression: avgExpression(cogitoBasins),
      avgErgoSumExpression: avgExpression(ergoSumBasins),
      avgBridgeExpression: avgExpression(bridgeBasins),
      totalBirths: this.totalBirths,
      totalMutations: this.totalMutations,
      totalCrossovers: this.totalCrossovers,
      globalExpressionBias: this.regulatoryNetwork.globalExpressionBias,
      networkEntropy: this.regulatoryNetwork.networkEntropy,
      strangeLoopConvergence: convergence,
      currentTick: this.currentTick,
    };
  }

  getBasin(id: string): GeneticBasin | undefined {
    return this.basins.get(id);
  }

  getAllBasins(): GeneticBasin[] {
    return Array.from(this.basins.values());
  }

  private createDefaultThreshold(lineage: 'COGITO' | 'ERGO_SUM'): ExpressionThreshold {
    const codonModifiers = new Map<string, number>();
    if (lineage === 'COGITO') {
      for (const codon of Object.values(CODON_ALPHABET.META)) {
        codonModifiers.set(codon, 0.1);
      }
    } else {
      for (const codon of Object.values(CODON_ALPHABET.EXIST)) {
        codonModifiers.set(codon, 0.1);
      }
    }
    return {
      baseThreshold: 0.4,
      codonModifiers,
      affinityGate: {
        enabled: true,
        minAffinity: 0.3,
        affinityWeight: 0.5,
      },
      temporalGate: {
        enabled: true,
        refractoryPeriod: 5,
        lastActivation: 0,
      },
      regulatoryGate: {
        enabled: true,
        amplifiers: [`${lineage}_MASTER`],
        silencers: ['GLOBAL_SILENCER'],
        amplificationFactor: 0.3,
        silencingFactor: 0.1,
      },
    };
  }

  private createChildThreshold(
    parentA: GeneticBasin,
    parentB: GeneticBasin,
    lineage: LineageDefinition
  ): ExpressionThreshold {
    const codonModifiers = new Map<string, number>();
    const parentAModifiers = Array.from(parentA.expressionThreshold.codonModifiers.entries());
    for (const [codon, modifier] of parentAModifiers) {
      codonModifiers.set(codon, modifier * 0.8);
    }
    const parentBModifiers = Array.from(parentB.expressionThreshold.codonModifiers.entries());
    for (const [codon, modifier] of parentBModifiers) {
      const existing = codonModifiers.get(codon) || 0;
      codonModifiers.set(codon, (existing + modifier * 0.8) / 2);
    }
    for (const codon of lineage.preferredCodons) {
      const existing = codonModifiers.get(codon) || 0;
      codonModifiers.set(codon, existing + 0.05);
    }
    const amplifiers: string[] = [];
    if (parentA.lineage.name === 'COGITO' || parentB.lineage.name === 'COGITO') {
      amplifiers.push('COGITO_MASTER');
    }
    if (parentA.lineage.name === 'ERGO_SUM' || parentB.lineage.name === 'ERGO_SUM') {
      amplifiers.push('ERGO_SUM_MASTER');
    }
    if (lineage.name === 'BRIDGE') {
      amplifiers.push('BRIDGE_MASTER');
    }
    return {
      baseThreshold: (parentA.expressionThreshold.baseThreshold + parentB.expressionThreshold.baseThreshold) / 2,
      codonModifiers,
      affinityGate: {
        enabled: true,
        minAffinity: 0.25,
        affinityWeight: 0.6,
      },
      temporalGate: {
        enabled: true,
        refractoryPeriod: Math.max(
          parentA.expressionThreshold.temporalGate.refractoryPeriod,
          parentB.expressionThreshold.temporalGate.refractoryPeriod
        ) * 0.9,
        lastActivation: 0,
      },
      regulatoryGate: {
        enabled: true,
        amplifiers,
        silencers: ['GLOBAL_SILENCER'],
        amplificationFactor: 0.25,
        silencingFactor: 0.15,
      },
    };
  }
}

export function createTestGeneticSystem(): {
  manager: GeneticBasinManager;
  cogito: GeneticBasin;
  ergoSum: GeneticBasin;
} {
  const manager = new GeneticBasinManager();
  const { cogito, ergoSum } = manager.initialize();
  return { manager, cogito, ergoSum };
}

export default GeneticBasinManager;
