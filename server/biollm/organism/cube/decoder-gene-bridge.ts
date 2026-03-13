/**
 * Decoder Gene Bridge
 * L5 Directive: Connect cube decoding to gene expression system
 * 
 * Implements 5-gate logic:
 * Gate 1: Alignment check (cubie position/orientation)
 * Gate 2: Gene exists for sticker
 * Gate 3: Gene promoter allows expression
 * Gate 4: ATP budget allows operation
 * Gate 5: Protein crystallization (alignment-based)
 */

import { SubsystemClass } from '../../csn1/types/primitives';
import { requestATP, AtpOperationType, isATPInitialized, initATP } from '../../csn2/atp/manager';
import type { AlignmentState } from './gene-gated-decoder';

export interface DecoderGene {
  id: string;
  name: string;
  stickerKey: string;
  promoter: {
    transcriptionFactors: string[];
    threshold: number;
    chromatinAccessibility: number;
  };
  position: number;
}

export type ProteinState = 'crystallized' | 'misfolded' | null;

export type ExpressionReason = 
  | 'EXPRESSED'
  | 'CUBIE_MISPLACED'
  | 'NO_GENE'
  | 'GENE_SUPPRESSED'
  | 'ATP_EXHAUSTED'
  | 'MISFOLDED';

export interface GeneExpressionResult {
  charIndex: number;
  alignment: AlignmentState;
  geneId: string | null;
  expressed: boolean;
  proteinState: ProteinState;
  atpCost: number;
  outputChar: string;
  reason: ExpressionReason;
}

const DECODER_GENES: Map<string, DecoderGene> = new Map();
let genesInitialized = false;

/**
 * Deterministic hash for scrambling (NO Math.random)
 */
function djb2Hash(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return hash;
}

function scrambleChar(char: string, stickerKey: string): string {
  const hash = djb2Hash(char + ':' + stickerKey);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .';
  return chars[Math.abs(hash) % chars.length];
}

/**
 * Create a decoder gene for a specific sticker
 */
function createDecoderGene(
  id: string, 
  pieceType: string, 
  position: number, 
  face: number
): DecoderGene {
  const stickerKey = `${pieceType}:${position}:${face}`;
  return {
    id,
    name: `Decoder_${pieceType}_${position}_${face}`,
    stickerKey,
    promoter: {
      transcriptionFactors: ['TF_DECODE'],
      threshold: 0.5,
      chromatinAccessibility: 1.0,
    },
    position: (position * 3 + face) / 54,
  };
}

/**
 * Initialize decoder genes
 * Creates 54 genes, one per sticker
 */
export function initializeDecoderGenes(): void {
  if (genesInitialized) return;
  
  for (let cornerPos = 0; cornerPos < 8; cornerPos++) {
    for (let face = 0; face < 3; face++) {
      const geneId = `G_DEC_C${cornerPos}_F${face}`;
      const gene = createDecoderGene(geneId, 'corner', cornerPos, face);
      DECODER_GENES.set(gene.stickerKey, gene);
    }
  }
  
  for (let edgePos = 0; edgePos < 12; edgePos++) {
    for (let face = 0; face < 2; face++) {
      const geneId = `G_DEC_E${edgePos}_F${face}`;
      const gene = createDecoderGene(geneId, 'edge', edgePos, face);
      DECODER_GENES.set(gene.stickerKey, gene);
    }
  }
  
  for (let centerPos = 0; centerPos < 6; centerPos++) {
    const geneId = `G_DEC_X${centerPos}`;
    const gene = createDecoderGene(geneId, 'center', centerPos, 0);
    DECODER_GENES.set(gene.stickerKey, gene);
  }
  
  genesInitialized = true;
}

/**
 * Get the gene controlling a specific sticker
 */
export function getGeneForSticker(stickerKey: string): DecoderGene | null {
  return DECODER_GENES.get(stickerKey) || null;
}

/**
 * Check if gene should express based on promoter state
 */
function shouldExpress(
  gene: DecoderGene,
  activeTranscriptionFactors: string[],
  inhibitorSignals: string[]
): boolean {
  if (gene.promoter.chromatinAccessibility < 0.5) {
    return false;
  }
  
  for (const inhibitor of inhibitorSignals) {
    if (inhibitor.startsWith('INHIBIT_' + gene.id)) {
      return false;
    }
  }
  
  let tfSignal = 0;
  for (const tf of gene.promoter.transcriptionFactors) {
    if (activeTranscriptionFactors.includes(tf)) {
      tfSignal += 1.0 / gene.promoter.transcriptionFactors.length;
    }
  }
  
  return tfSignal >= gene.promoter.threshold;
}

/**
 * Attempt to express a gene and produce output
 * 
 * 5-Gate Logic:
 * Gate 1: MISPLACED → scrambled, reason: CUBIE_MISPLACED
 * Gate 2: !gene → scrambled, reason: NO_GENE
 * Gate 3: !shouldExpress → empty, reason: GENE_SUPPRESSED
 * Gate 4: !ATP → empty, reason: ATP_EXHAUSTED
 * Gate 5: POSITION_OK (wrong orientation) → scrambled, proteinState: misfolded
 * Pass all: → targetChar, proteinState: crystallized
 */
export async function attemptGeneExpression(
  stickerKey: string,
  targetChar: string,
  alignment: AlignmentState,
  charIndex: number = -1,
  activeTranscriptionFactors: string[] = ['TF_DECODE'],
  inhibitorSignals: string[] = []
): Promise<GeneExpressionResult> {
  const result: GeneExpressionResult = {
    charIndex,
    alignment,
    geneId: null,
    expressed: false,
    proteinState: null,
    atpCost: 0,
    outputChar: '',
    reason: 'CUBIE_MISPLACED',
  };
  
  if (!isATPInitialized()) {
    initATP();
  }
  
  if (alignment === 'MISPLACED') {
    result.outputChar = scrambleChar(targetChar, stickerKey);
    result.reason = 'CUBIE_MISPLACED';
    return result;
  }
  
  const gene = getGeneForSticker(stickerKey);
  if (!gene) {
    result.outputChar = scrambleChar(targetChar, stickerKey);
    result.reason = 'NO_GENE';
    return result;
  }
  result.geneId = gene.id;
  
  if (!shouldExpress(gene, activeTranscriptionFactors, inhibitorSignals)) {
    result.outputChar = '';
    result.reason = 'GENE_SUPPRESSED';
    return result;
  }
  
  const atpResult = await requestATP(
    SubsystemClass.COGNITION,
    AtpOperationType.INFERENCE,
    1
  );
  result.atpCost = atpResult.cost;
  
  if (!atpResult.granted) {
    result.outputChar = '';
    result.reason = 'ATP_EXHAUSTED';
    return result;
  }
  
  if (alignment === 'ALIGNED') {
    result.proteinState = 'crystallized';
    result.expressed = true;
    result.outputChar = targetChar;
    result.reason = 'EXPRESSED';
  } else {
    result.proteinState = 'misfolded';
    result.expressed = false;
    result.outputChar = scrambleChar(targetChar, stickerKey);
    result.reason = 'MISFOLDED';
  }
  
  return result;
}

export function resetDecoderGenes(): void {
  DECODER_GENES.clear();
  genesInitialized = false;
}

export function getDecoderGeneCount(): number {
  return DECODER_GENES.size;
}
