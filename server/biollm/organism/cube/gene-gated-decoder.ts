/**
 * Gene-Gated Decoder
 * L5 Directive: Deterministic character expression based on cubie alignment
 * 
 * CONSTRAINTS:
 * - No Math.random() anywhere in decode path
 * - Solved cube → 100% expression rate
 * - Same state → identical output (deterministic)
 * - Each expressed character charges 1 ATP
 */

import { CubeState } from './cube-state';
import { 
  StickerId, 
  CHAR_TO_STICKER, 
  STICKER_TO_CHAR,
  encodeStickerKey,
  getStickerKeyForIndex 
} from './cubie-character-map';

export type AlignmentState = 'ALIGNED' | 'POSITION_OK' | 'MISPLACED';

/**
 * Deterministic hash function (djb2)
 * NO Math.random - output is fully determined by input
 */
function djb2Hash(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return hash;
}

/**
 * Deterministic character scramble using djb2 hash
 * Maps a character + sticker key to a scrambled character
 */
function scrambleChar(char: string, stickerKey: string): string {
  const hash = djb2Hash(char + ':' + stickerKey);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .';
  return chars[Math.abs(hash) % chars.length];
}

/**
 * Check if a specific cubie is aligned (position + orientation correct)
 * Against the SOLVED state (home positions)
 * 
 * For corners: position must match home slot, orientation must be 0
 * For edges: position must match home slot, orientation must be 0
 * For centers: always aligned (centers don't move)
 */
export function checkCubieAlignment(
  state: CubeState, 
  sticker: StickerId
): AlignmentState {
  if (sticker.type === 'center') {
    return 'ALIGNED';
  }
  
  if (sticker.type === 'corner') {
    const corner = state.corners[sticker.position];
    if (corner.position !== sticker.position) {
      return 'MISPLACED';
    }
    if (corner.orientation !== 0) {
      return 'POSITION_OK';
    }
    return 'ALIGNED';
  }
  
  if (sticker.type === 'edge') {
    const edge = state.edges[sticker.position];
    if (edge.position !== sticker.position) {
      return 'MISPLACED';
    }
    if (edge.orientation !== 0) {
      return 'POSITION_OK';
    }
    return 'ALIGNED';
  }
  
  return 'MISPLACED';
}

/**
 * Check if a cubie in currentState matches its position/orientation in targetState
 * This is used for text emergence as we navigate TOWARD a target.
 * 
 * Text emerges when current state approaches target state.
 */
export function checkCubieAlignmentToTarget(
  currentState: CubeState,
  targetState: CubeState,
  sticker: StickerId
): AlignmentState {
  if (sticker.type === 'center') {
    return 'ALIGNED';
  }
  
  if (sticker.type === 'corner') {
    const current = currentState.corners[sticker.position];
    const target = targetState.corners[sticker.position];
    if (current.position !== target.position) {
      return 'MISPLACED';
    }
    if (current.orientation !== target.orientation) {
      return 'POSITION_OK';
    }
    return 'ALIGNED';
  }
  
  if (sticker.type === 'edge') {
    const current = currentState.edges[sticker.position];
    const target = targetState.edges[sticker.position];
    if (current.position !== target.position) {
      return 'MISPLACED';
    }
    if (current.orientation !== target.orientation) {
      return 'POSITION_OK';
    }
    return 'ALIGNED';
  }
  
  return 'MISPLACED';
}

/**
 * Check alignment for a specific character in the target text
 * Character maps to sticker via position % 54
 */
export function checkCharacterAlignment(
  state: CubeState,
  char: string,
  charIndex: number
): AlignmentState {
  const stickerKey = getStickerKeyForIndex(charIndex);
  const [type, posStr, faceStr] = stickerKey.split(':');
  const sticker: StickerId = {
    type: type as 'corner' | 'edge' | 'center',
    position: parseInt(posStr),
    faceIndex: parseInt(faceStr),
  };
  return checkCubieAlignment(state, sticker);
}

/**
 * Get alignment states for all characters in target text
 */
export function getAlignmentVector(
  state: CubeState,
  targetText: string
): AlignmentState[] {
  return targetText.split('').map((char, i) => checkCharacterAlignment(state, char, i));
}

/**
 * Count aligned characters
 */
export function countAligned(
  state: CubeState,
  targetText: string
): { aligned: number; positionOk: number; misplaced: number; total: number } {
  const alignments = getAlignmentVector(state, targetText);
  return {
    aligned: alignments.filter(a => a === 'ALIGNED').length,
    positionOk: alignments.filter(a => a === 'POSITION_OK').length,
    misplaced: alignments.filter(a => a === 'MISPLACED').length,
    total: alignments.length,
  };
}

export interface DecodeResult {
  output: string;
  alignments: AlignmentState[];
  expressionRate: number;
  atpCost: number;
  charResults: CharDecodeResult[];
}

export interface CharDecodeResult {
  index: number;
  targetChar: string;
  outputChar: string;
  alignment: AlignmentState;
  expressed: boolean;
}

/**
 * Gene-gated decode: express characters based on cubie alignment
 * 
 * - ALIGNED → output target character, charge 1 ATP
 * - POSITION_OK → output deterministic scramble (wrong orientation)
 * - MISPLACED → output deterministic scramble (wrong position)
 * 
 * NO RANDOMNESS - same state always produces same output
 */
export function gatedDecode(
  state: CubeState, 
  targetText: string
): DecodeResult {
  const charResults: CharDecodeResult[] = [];
  let atpCost = 0;
  
  for (let i = 0; i < targetText.length; i++) {
    const char = targetText[i];
    const stickerKey = getStickerKeyForIndex(i);
    const [type, posStr, faceStr] = stickerKey.split(':');
    const sticker: StickerId = {
      type: type as 'corner' | 'edge' | 'center',
      position: parseInt(posStr),
      faceIndex: parseInt(faceStr),
    };
    
    const alignment = checkCubieAlignment(state, sticker);
    let outputChar: string;
    let expressed = false;
    
    if (alignment === 'ALIGNED') {
      outputChar = char;
      expressed = true;
      atpCost += 1;
    } else {
      outputChar = scrambleChar(char, stickerKey);
      expressed = false;
    }
    
    charResults.push({
      index: i,
      targetChar: char,
      outputChar,
      alignment,
      expressed,
    });
  }
  
  const alignments = charResults.map(r => r.alignment);
  const alignedCount = alignments.filter(a => a === 'ALIGNED').length;
  const expressionRate = targetText.length > 0 ? alignedCount / targetText.length : 0;
  
  return {
    output: charResults.map(r => r.outputChar).join(''),
    alignments,
    expressionRate,
    atpCost,
    charResults,
  };
}

/**
 * Gene-gated decode TO TARGET: express characters based on alignment to target state
 * 
 * This is the "text emergence" function: as current state approaches target state,
 * more characters are expressed correctly.
 * 
 * - Current matches target → output target character, charge 1 ATP
 * - Current differs from target → output deterministic scramble
 * 
 * NO RANDOMNESS - same state always produces same output
 */
export function gatedDecodeToTarget(
  currentState: CubeState,
  targetState: CubeState,
  targetText: string
): DecodeResult {
  const charResults: CharDecodeResult[] = [];
  let atpCost = 0;
  
  for (let i = 0; i < targetText.length; i++) {
    const char = targetText[i];
    const stickerKey = getStickerKeyForIndex(i);
    const [type, posStr, faceStr] = stickerKey.split(':');
    const sticker: StickerId = {
      type: type as 'corner' | 'edge' | 'center',
      position: parseInt(posStr),
      faceIndex: parseInt(faceStr),
    };
    
    const alignment = checkCubieAlignmentToTarget(currentState, targetState, sticker);
    let outputChar: string;
    let expressed = false;
    
    if (alignment === 'ALIGNED') {
      outputChar = char;
      expressed = true;
      atpCost += 1;
    } else {
      outputChar = scrambleChar(char, stickerKey);
      expressed = false;
    }
    
    charResults.push({
      index: i,
      targetChar: char,
      outputChar,
      alignment,
      expressed,
    });
  }
  
  const alignments = charResults.map(r => r.alignment);
  const alignedCount = alignments.filter(a => a === 'ALIGNED').length;
  const expressionRate = targetText.length > 0 ? alignedCount / targetText.length : 0;
  
  return {
    output: charResults.map(r => r.outputChar).join(''),
    alignments,
    expressionRate,
    atpCost,
    charResults,
  };
}
