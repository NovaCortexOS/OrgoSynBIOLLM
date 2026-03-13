/**
 * BIOLLM Serial Number Generator
 * 
 * Generates currency-style serial numbers for memory identification.
 * Based on US currency serial number conventions:
 * - Denomination prefix
 * - Series identifier (epoch)
 * - Unique coordinate hash
 * - Check digit for verification
 * 
 * Format: [DENOM]-[SERIES]-[COORD_HASH]-[CHECK]
 * Example: CONST-2026A-7F3D2A1B-4K
 */

import {
  BabelCoordinate,
  MemoryDenomination,
  SerialNumber,
} from '../types/memory-types';

// ============================================================================
// CONSTANTS
// ============================================================================

const DENOMINATION_PREFIXES: Record<MemoryDenomination, string> = {
  CONSTITUTIONAL: 'CONST',
  REFLEX: 'REFLEX',
  KNOWLEDGE: 'KNOW',
  EPHEMERAL: 'EPHEM',
};

// Check digit alphabet (excludes confusable characters: 0, O, I, 1, L)
const CHECK_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// Current constitutional epoch
let currentEpoch = '2026A';

// Serial number counter per series (for uniqueness within same coordinate)
const seriesCounters: Map<string, number> = new Map();

// ============================================================================
// HASH FUNCTIONS
// ============================================================================

/**
 * Simple hash function for coordinates
 * Produces an 8-character hex string
 */
function hashCoordinate(coord: BabelCoordinate, salt: number = 0): string {
  // Combine coordinate values with salt
  const combined = `${coord.u}:${coord.v}:${coord.w}:${salt}`;
  
  // Simple DJB2 hash
  let hash = 5381;
  for (let i = 0; i < combined.length; i++) {
    hash = ((hash << 5) + hash) ^ combined.charCodeAt(i);
    hash = hash >>> 0; // Convert to unsigned 32-bit
  }
  
  // Convert to 8-char hex
  return hash.toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Generate anchor digest from evidence chain
 */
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

// ============================================================================
// CHECK DIGIT CALCULATION
// ============================================================================

/**
 * Calculate Luhn-style check digit for serial number
 * Returns a 2-character check code
 */
function calculateCheckDigit(
  denomination: MemoryDenomination,
  series: string,
  coordHash: string
): string {
  const combined = `${DENOMINATION_PREFIXES[denomination]}${series}${coordHash}`;
  
  // Calculate weighted sum
  let sum = 0;
  for (let i = 0; i < combined.length; i++) {
    const charCode = combined.charCodeAt(i);
    const weight = (i % 2 === 0) ? 1 : 3;
    sum += charCode * weight;
  }
  
  // Map to check alphabet
  const checkIndex1 = sum % CHECK_ALPHABET.length;
  const checkIndex2 = Math.floor(sum / CHECK_ALPHABET.length) % CHECK_ALPHABET.length;
  
  return CHECK_ALPHABET[checkIndex1] + CHECK_ALPHABET[checkIndex2];
}

/**
 * Verify check digit of a serial number
 */
export function verifyCheckDigit(serialNumber: SerialNumber): boolean {
  const expected = calculateCheckDigit(
    serialNumber.denomination,
    serialNumber.series,
    serialNumber.coordinateHash
  );
  return expected === serialNumber.checkDigit;
}

// ============================================================================
// SERIAL NUMBER GENERATION
// ============================================================================

/**
 * Generate a new serial number for a memory
 */
export function generateSerialNumber(
  coordinate: BabelCoordinate,
  denomination: MemoryDenomination,
  anchorDigest?: string
): SerialNumber {
  const series = currentEpoch;
  
  // Get counter for this series to ensure uniqueness
  const counterKey = `${series}:${coordinate.u}:${coordinate.v}:${coordinate.w}`;
  const counter = seriesCounters.get(counterKey) || 0;
  seriesCounters.set(counterKey, counter + 1);
  
  // Generate coordinate hash with counter as salt
  const coordHash = hashCoordinate(coordinate, counter);
  
  // Calculate check digit
  const checkDigit = calculateCheckDigit(denomination, series, coordHash);
  
  // Construct full serial number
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

/**
 * Parse a serial number string into its components
 */
export function parseSerialNumber(serialString: string): SerialNumber | null {
  const parts = serialString.split('-');
  if (parts.length !== 4) return null;
  
  const [prefixStr, series, coordHash, checkDigit] = parts;
  
  // Find denomination from prefix
  let denomination: MemoryDenomination | null = null;
  for (const [denom, prefix] of Object.entries(DENOMINATION_PREFIXES)) {
    if (prefix === prefixStr) {
      denomination = denom as MemoryDenomination;
      break;
    }
  }
  
  if (!denomination) return null;
  
  const serialNumber: SerialNumber = {
    denomination,
    series,
    coordinateHash: coordHash,
    checkDigit,
    full: serialString,
  };
  
  // Verify check digit
  if (!verifyCheckDigit(serialNumber)) {
    console.warn(`[SerialNumber] Invalid check digit for ${serialString}`);
    return null;
  }
  
  return serialNumber;
}

// ============================================================================
// EPOCH MANAGEMENT
// ============================================================================

/**
 * Set the current constitutional epoch
 */
export function setEpoch(epoch: string): void {
  currentEpoch = epoch;
  console.log(`[SerialNumber] Epoch set to ${epoch}`);
}

/**
 * Get the current constitutional epoch
 */
export function getEpoch(): string {
  return currentEpoch;
}

/**
 * Advance to next epoch (e.g., 2026A → 2026B → 2027A)
 */
export function advanceEpoch(): string {
  const year = parseInt(currentEpoch.slice(0, 4));
  const letter = currentEpoch.slice(4);
  
  if (letter === 'Z') {
    // Roll over to next year
    currentEpoch = `${year + 1}A`;
  } else {
    // Advance letter
    currentEpoch = `${year}${String.fromCharCode(letter.charCodeAt(0) + 1)}`;
  }
  
  console.log(`[SerialNumber] Epoch advanced to ${currentEpoch}`);
  return currentEpoch;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Get denomination priority (higher = more important)
 */
export function getDenominationPriority(denomination: MemoryDenomination): number {
  const priorities: Record<MemoryDenomination, number> = {
    CONSTITUTIONAL: 100,
    REFLEX: 80,
    KNOWLEDGE: 50,
    EPHEMERAL: 10,
  };
  return priorities[denomination];
}

/**
 * Format serial number for display
 */
export function formatSerialNumber(serial: SerialNumber): string {
  return `${serial.full} [${serial.denomination}]`;
}

/**
 * Generate a batch of serial numbers for testing
 */
export function generateTestSerials(count: number): SerialNumber[] {
  const denominations: MemoryDenomination[] = [
    'CONSTITUTIONAL', 'REFLEX', 'KNOWLEDGE', 'EPHEMERAL'
  ];
  
  const serials: SerialNumber[] = [];
  
  for (let i = 0; i < count; i++) {
    const coord: BabelCoordinate = {
      u: Math.floor(Math.random() * 256),
      v: Math.floor(Math.random() * 256),
      w: Math.floor(Math.random() * 256),
    };
    const denom = denominations[i % denominations.length];
    serials.push(generateSerialNumber(coord, denom));
  }
  
  return serials;
}
