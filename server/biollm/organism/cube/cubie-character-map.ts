/**
 * Cubie-to-Character Mapping
 * L5 Directive: Deterministic 54-sticker → 54-character mapping
 * 
 * A Rubik's cube has 54 stickers:
 * - 8 corners × 3 stickers = 24
 * - 12 edges × 2 stickers = 24  
 * - 6 centers × 1 sticker = 6
 * 
 * We map these to 54 symbols:
 * - Corners (24 stickers): A-X
 * - Edges (24 stickers): Y-Z, a-v
 * - Centers (6 stickers): w, x, y, z, ' ', '.'
 */

export enum CornerPosition {
  URF = 0,
  UFL = 1,
  ULB = 2,
  UBR = 3,
  DFR = 4,
  DLF = 5,
  DBL = 6,
  DRB = 7,
}

export enum EdgePosition {
  UR = 0,
  UF = 1,
  UL = 2,
  UB = 3,
  DR = 4,
  DF = 5,
  DL = 6,
  DB = 7,
  FR = 8,
  FL = 9,
  BL = 10,
  BR = 11,
}

export enum CenterPosition {
  U = 0,
  D = 1,
  F = 2,
  B = 3,
  L = 4,
  R = 5,
}

export interface StickerId {
  type: 'corner' | 'edge' | 'center';
  position: number;
  faceIndex: number;
}

export const STICKER_TO_CHAR: Map<string, string> = new Map([
  ['corner:0:0', 'A'], ['corner:0:1', 'B'], ['corner:0:2', 'C'],
  ['corner:1:0', 'D'], ['corner:1:1', 'E'], ['corner:1:2', 'F'],
  ['corner:2:0', 'G'], ['corner:2:1', 'H'], ['corner:2:2', 'I'],
  ['corner:3:0', 'J'], ['corner:3:1', 'K'], ['corner:3:2', 'L'],
  ['corner:4:0', 'M'], ['corner:4:1', 'N'], ['corner:4:2', 'O'],
  ['corner:5:0', 'P'], ['corner:5:1', 'Q'], ['corner:5:2', 'R'],
  ['corner:6:0', 'S'], ['corner:6:1', 'T'], ['corner:6:2', 'U'],
  ['corner:7:0', 'V'], ['corner:7:1', 'W'], ['corner:7:2', 'X'],
  ['edge:0:0', 'Y'], ['edge:0:1', 'Z'],
  ['edge:1:0', 'a'], ['edge:1:1', 'b'],
  ['edge:2:0', 'c'], ['edge:2:1', 'd'],
  ['edge:3:0', 'e'], ['edge:3:1', 'f'],
  ['edge:4:0', 'g'], ['edge:4:1', 'h'],
  ['edge:5:0', 'i'], ['edge:5:1', 'j'],
  ['edge:6:0', 'k'], ['edge:6:1', 'l'],
  ['edge:7:0', 'm'], ['edge:7:1', 'n'],
  ['edge:8:0', 'o'], ['edge:8:1', 'p'],
  ['edge:9:0', 'q'], ['edge:9:1', 'r'],
  ['edge:10:0', 's'], ['edge:10:1', 't'],
  ['edge:11:0', 'u'], ['edge:11:1', 'v'],
  ['center:0:0', 'w'],
  ['center:1:0', 'x'],
  ['center:2:0', 'y'],
  ['center:3:0', 'z'],
  ['center:4:0', ' '],
  ['center:5:0', '.'],
]);

export const CHAR_TO_STICKER: Map<string, StickerId> = new Map();

for (const [stickerKey, char] of STICKER_TO_CHAR.entries()) {
  const [type, posStr, faceStr] = stickerKey.split(':');
  CHAR_TO_STICKER.set(char, {
    type: type as 'corner' | 'edge' | 'center',
    position: parseInt(posStr),
    faceIndex: parseInt(faceStr),
  });
}

export function getStickerForChar(char: string): StickerId | null {
  return CHAR_TO_STICKER.get(char) || null;
}

export function getCharForSticker(sticker: StickerId): string {
  const key = encodeStickerKey(sticker);
  return STICKER_TO_CHAR.get(key) || '?';
}

export function encodeStickerKey(sticker: StickerId): string {
  return `${sticker.type}:${sticker.position}:${sticker.faceIndex}`;
}

export function getStickerKeyForIndex(index: number): string {
  const normalizedIndex = index % 54;
  if (normalizedIndex < 24) {
    const cornerPos = Math.floor(normalizedIndex / 3);
    const faceIndex = normalizedIndex % 3;
    return `corner:${cornerPos}:${faceIndex}`;
  } else if (normalizedIndex < 48) {
    const edgeOffset = normalizedIndex - 24;
    const edgePos = Math.floor(edgeOffset / 2);
    const faceIndex = edgeOffset % 2;
    return `edge:${edgePos}:${faceIndex}`;
  } else {
    const centerPos = normalizedIndex - 48;
    return `center:${centerPos}:0`;
  }
}
