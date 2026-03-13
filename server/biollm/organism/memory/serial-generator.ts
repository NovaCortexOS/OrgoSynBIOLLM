/**
 * BIOLLM Serial Number Generator
 * 
 * Currency-style serial numbers for memory identification.
 * Format: [DENOM]-[SERIES]-[COORD_HASH]-[CHECK]
 * Example: CONST-2026A-7F3D2A1B-4K
 */

import { BabelCoordinate, MemoryDenomination, SerialNumber } from './types';

const DENOMINATION_PREFIXES: Record<MemoryDenomination, string> = {
  CONSTITUTIONAL: 'CONST',
  REFLEX: 'REFLEX',
  KNOWLEDGE: 'KNOW',
  EPHEMERAL: 'EPHEM',
};

const PREFIX_TO_DENOMINATION: Record<string, MemoryDenomination> = {
  'CONST': 'CONSTITUTIONAL',
  'REFLEX': 'REFLEX',
  'KNOW': 'KNOWLEDGE',
  'EPHEM': 'EPHEMERAL',
};

const CHECK_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

let currentEpoch = '2026A';
const seriesCounters: Map<string, number> = new Map();

/**
 * SIP Identity Hash - L5 Injective
 * 
 * stateHash = hash(center, depth, width, epoch, anchor)
 * 
 * Two memories are identical IFF all 5 components match.
 * Different abstraction radii (width) = different states.
 */
function sipHash(
  coord: BabelCoordinate, 
  depth: number = 0, 
  width: number = 0, 
  epoch: string = currentEpoch,
  anchor: string = '',
  salt: number = 0
): string {
  const combined = `${coord.u}:${coord.v}:${coord.w}:${depth.toFixed(4)}:${width.toFixed(4)}:${epoch}:${anchor}:${salt}`;
  let hash = 5381;
  for (let i = 0; i < combined.length; i++) {
    hash = ((hash << 5) + hash) ^ combined.charCodeAt(i);
    hash = hash >>> 0;
  }
  return hash.toString(16).toUpperCase().padStart(8, '0');
}

export function generateAnchorDigest(
  stateHash: string,
  voteRatio: number,
  timestamp: number
): string {
  const combined = `${stateHash}:${voteRatio.toFixed(4)}:${timestamp}`;
  let hash = 5381;
  for (let i = 0; i < combined.length; i++) {
    hash = ((hash << 5) + hash) ^ combined.charCodeAt(i);
    hash = hash >>> 0;
  }
  return hash.toString(16).toUpperCase().padStart(8, '0');
}

function calculateCheckDigit(
  denomination: MemoryDenomination,
  series: string,
  coordHash: string
): string {
  const combined = `${DENOMINATION_PREFIXES[denomination]}${series}${coordHash}`;
  let sum = 0;
  for (let i = 0; i < combined.length; i++) {
    const charCode = combined.charCodeAt(i);
    const weight = (i % 2 === 0) ? 1 : 3;
    sum += charCode * weight;
  }
  const checkIndex1 = sum % CHECK_ALPHABET.length;
  const checkIndex2 = Math.floor(sum / CHECK_ALPHABET.length) % CHECK_ALPHABET.length;
  return CHECK_ALPHABET[checkIndex1] + CHECK_ALPHABET[checkIndex2];
}

export function verifyCheckDigit(serialNumber: SerialNumber): boolean {
  const expected = calculateCheckDigit(
    serialNumber.denomination,
    serialNumber.series,
    serialNumber.coordinateHash
  );
  return expected === serialNumber.checkDigit;
}

/**
 * Generate a serial number with full SIP identity.
 * 
 * @param coordinate - Babel coordinate (center)
 * @param denomination - Memory tier
 * @param depth - Basin depth (α)
 * @param width - Abstraction radius (σ)
 * @param anchor - Optional anchor digest for provenance binding
 */
export function generateSerialNumber(
  coordinate: BabelCoordinate,
  denomination: MemoryDenomination,
  depth: number = 0,
  width: number = 0,
  anchor: string = ''
): SerialNumber {
  const series = currentEpoch;
  const counterKey = `${series}:${coordinate.u}:${coordinate.v}:${coordinate.w}`;
  const counter = seriesCounters.get(counterKey) || 0;
  seriesCounters.set(counterKey, counter + 1);
  
  const coordHash = sipHash(coordinate, depth, width, series, anchor, counter);
  const checkDigit = calculateCheckDigit(denomination, series, coordHash);
  const prefix = DENOMINATION_PREFIXES[denomination];
  const full = `${prefix}-${series}-${coordHash}-${checkDigit}`;
  
  return {
    denomination,
    series,
    coordinateHash: coordHash,
    checkDigit,
    full,
  };
}

export function parseSerialNumber(serialString: string): SerialNumber | null {
  const parts = serialString.split('-');
  if (parts.length !== 4) return null;
  
  const [prefixStr, series, coordHash, checkDigit] = parts;
  const denomination = PREFIX_TO_DENOMINATION[prefixStr];
  if (!denomination) return null;
  
  const serialNumber: SerialNumber = {
    denomination,
    series,
    coordinateHash: coordHash,
    checkDigit,
    full: serialString,
  };
  
  if (!verifyCheckDigit(serialNumber)) {
    console.warn(`[SerialNumber] Invalid check digit for ${serialString}`);
    return null;
  }
  
  return serialNumber;
}

export function setEpoch(epoch: string): void {
  currentEpoch = epoch;
  console.log(`[SerialNumber] Epoch set to ${epoch}`);
}

export function getEpoch(): string {
  return currentEpoch;
}

export function advanceEpoch(): string {
  const year = parseInt(currentEpoch.slice(0, 4));
  const letter = currentEpoch.slice(4);
  
  if (letter === 'Z') {
    currentEpoch = `${year + 1}A`;
  } else {
    currentEpoch = `${year}${String.fromCharCode(letter.charCodeAt(0) + 1)}`;
  }
  
  console.log(`[SerialNumber] Epoch advanced to ${currentEpoch}`);
  return currentEpoch;
}

export function getDenominationPriority(denomination: MemoryDenomination): number {
  const priorities: Record<MemoryDenomination, number> = {
    CONSTITUTIONAL: 100,
    REFLEX: 80,
    KNOWLEDGE: 50,
    EPHEMERAL: 10,
  };
  return priorities[denomination];
}

export function formatSerialNumber(serial: SerialNumber): string {
  return `${serial.full} [${serial.denomination}]`;
}
