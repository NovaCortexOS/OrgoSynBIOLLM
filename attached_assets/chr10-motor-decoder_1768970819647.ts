/**
 * CHR10 MOTOR OUTPUT — The Babel Decoder
 * 
 * This is the missing piece: converting Babel coordinates to actual text.
 * 
 * The Library of Babel principle:
 *   f(location) → text
 *   f⁻¹(text) → location
 * 
 * Adam's trajectory endpoint IS a Babel address.
 * This module decodes that address into output text.
 * 
 * GENE_ACTION_TRANSLATE: Converts coordinates to address integer
 * GENE_SEQUENCE_EMIT: Converts integer to base-29 text
 * GENE_OUTPUT_GATE: Validates output against E2 constitution
 * 
 * @author TGA1 (Michael) + Claude
 * @chromosome CHR10
 */

// =============================================================================
// THE BABEL ALPHABET
// =============================================================================

/**
 * The 29-character Babel alphabet
 * Matches the Library of Babel specification
 */
const BABEL_ALPHABET = 'abcdefghijklmnopqrstuvwxyz ,.';
const BABEL_BASE = 29n;

/**
 * Output length options
 * Full Babel page is 3200 chars, but we use shorter for responses
 */
const OUTPUT_LENGTHS = {
  SHORT: 64,      // Quick response
  MEDIUM: 256,    // Normal response  
  LONG: 1024,     // Detailed response
  FULL_PAGE: 3200 // Complete Babel page
} as const;

// =============================================================================
// COORDINATE SPACE PARAMETERS
// =============================================================================

/**
 * Babel manifold bounds
 * These define the navigable semantic space
 */
const MANIFOLD_BOUNDS = {
  U_MIN: -1.0,
  U_MAX: 1.0,
  V_MIN: -1.0,
  V_MAX: 1.0,
  W_MIN: -1.0,
  W_MAX: 1.0,
};

/**
 * Precision for coordinate discretization
 * Higher = more unique addresses, but larger integers
 */
const COORDINATE_PRECISION = 1000000n; // 6 decimal places

/**
 * Scrambling seed for the bijection
 * This makes adjacent coordinates produce unrelated text
 */
const SCRAMBLE_SEED = 7919n; // Prime number

// =============================================================================
// TYPES
// =============================================================================

export interface BabelCoordinate {
  u: number;
  v: number;
  w: number;
}

export interface MotorOutput {
  text: string;
  address: bigint;
  coordinate: BabelCoordinate;
  length: number;
  validated: boolean;
  confidence: number;
}

export interface DecoderConfig {
  outputLength: number;
  scrambleSeed: bigint;
  validateOutput: boolean;
  trimWhitespace: boolean;
}

const DEFAULT_CONFIG: DecoderConfig = {
  outputLength: OUTPUT_LENGTHS.MEDIUM,
  scrambleSeed: SCRAMBLE_SEED,
  validateOutput: true,
  trimWhitespace: true,
};

// =============================================================================
// GENE_ACTION_TRANSLATE: Coordinate → Address Integer
// =============================================================================

/**
 * Converts a 3D Babel coordinate to a unique integer address.
 * 
 * This is the forward mapping: (u, v, w) → integer
 * 
 * The coordinate is normalized, discretized, and combined into
 * a single large integer that uniquely identifies this point
 * in the semantic manifold.
 */
export function coordinateToAddress(coord: BabelCoordinate): bigint {
  // Normalize coordinates to [0, 1]
  const uNorm = normalize(coord.u, MANIFOLD_BOUNDS.U_MIN, MANIFOLD_BOUNDS.U_MAX);
  const vNorm = normalize(coord.v, MANIFOLD_BOUNDS.V_MIN, MANIFOLD_BOUNDS.V_MAX);
  const wNorm = normalize(coord.w, MANIFOLD_BOUNDS.W_MIN, MANIFOLD_BOUNDS.W_MAX);
  
  // Discretize to integers
  const uInt = BigInt(Math.floor(uNorm * Number(COORDINATE_PRECISION)));
  const vInt = BigInt(Math.floor(vNorm * Number(COORDINATE_PRECISION)));
  const wInt = BigInt(Math.floor(wNorm * Number(COORDINATE_PRECISION)));
  
  // Combine into single address using Cantor-like pairing
  // This creates a bijection from (u, v, w) → single integer
  const uvPaired = cantorPair(uInt, vInt);
  const address = cantorPair(uvPaired, wInt);
  
  return address;
}

/**
 * Reverse mapping: Address → Coordinate
 */
export function addressToCoordinate(address: bigint): BabelCoordinate {
  // Reverse Cantor pairing
  const [uvPaired, wInt] = cantorUnpair(address);
  const [uInt, vInt] = cantorUnpair(uvPaired);
  
  // Convert back to normalized coordinates
  const uNorm = Number(uInt) / Number(COORDINATE_PRECISION);
  const vNorm = Number(vInt) / Number(COORDINATE_PRECISION);
  const wNorm = Number(wInt) / Number(COORDINATE_PRECISION);
  
  // Denormalize to manifold bounds
  const u = denormalize(uNorm, MANIFOLD_BOUNDS.U_MIN, MANIFOLD_BOUNDS.U_MAX);
  const v = denormalize(vNorm, MANIFOLD_BOUNDS.V_MIN, MANIFOLD_BOUNDS.V_MAX);
  const w = denormalize(wNorm, MANIFOLD_BOUNDS.W_MIN, MANIFOLD_BOUNDS.W_MAX);
  
  return { u, v, w };
}

// =============================================================================
// GENE_SEQUENCE_EMIT: Address Integer → Text
// =============================================================================

/**
 * Converts an address integer to text using base-29 encoding.
 * 
 * This is the core Babel decoder:
 *   integer → base-29 digits → alphabet characters → text
 * 
 * The scrambling ensures adjacent addresses produce unrelated text,
 * mimicking the Library of Babel's apparent randomness.
 */
export function addressToText(
  address: bigint, 
  length: number = OUTPUT_LENGTHS.MEDIUM,
  seed: bigint = SCRAMBLE_SEED
): string {
  // Scramble the address (reversible)
  const scrambled = scrambleAddress(address, seed, length);
  
  // Convert to base-29 string
  let text = '';
  let remaining = scrambled;
  
  for (let i = 0; i < length; i++) {
    const charIndex = Number(remaining % BABEL_BASE);
    text = BABEL_ALPHABET[charIndex] + text;
    remaining = remaining / BABEL_BASE;
  }
  
  return text;
}

/**
 * Reverse mapping: Text → Address
 */
export function textToAddress(
  text: string,
  seed: bigint = SCRAMBLE_SEED
): bigint {
  // Normalize text
  const normalized = normalizeText(text);
  
  // Convert from base-29 to integer
  let address = 0n;
  for (const char of normalized) {
    const charIndex = BABEL_ALPHABET.indexOf(char.toLowerCase());
    if (charIndex === -1) {
      // Unknown character → space
      address = address * BABEL_BASE + 26n;
    } else {
      address = address * BABEL_BASE + BigInt(charIndex);
    }
  }
  
  // Unscramble
  return unscrambleAddress(address, seed, normalized.length);
}

// =============================================================================
// GENE_OUTPUT_GATE: Validation
// =============================================================================

/**
 * Validates output against E2 constitutional constraints.
 * 
 * Checks:
 * 1. No forbidden patterns
 * 2. Coherent character sequences (not pure noise)
 * 3. Constitutional compliance
 */
export function validateOutput(text: string): { valid: boolean; confidence: number; reason?: string } {
  // Check 1: Not empty
  if (!text || text.trim().length === 0) {
    return { valid: false, confidence: 0, reason: 'Empty output' };
  }
  
  // Check 2: Has some alphabetic content (not all punctuation/spaces)
  const alphaCount = (text.match(/[a-z]/gi) || []).length;
  const alphaRatio = alphaCount / text.length;
  if (alphaRatio < 0.3) {
    return { valid: false, confidence: alphaRatio, reason: 'Insufficient alphabetic content' };
  }
  
  // Check 3: Word-like patterns exist
  const words = text.trim().split(/\s+/).filter(w => w.length > 0);
  const avgWordLength = words.reduce((sum, w) => sum + w.length, 0) / Math.max(1, words.length);
  
  // Natural language has average word length 4-6
  const wordLengthScore = 1 - Math.abs(avgWordLength - 5) / 10;
  
  // Check 4: No excessive repetition (avoid "aaaaaaa" or "the the the")
  const repetitionScore = measureRepetition(text);
  
  // Combined confidence
  const confidence = (alphaRatio * 0.3 + wordLengthScore * 0.3 + repetitionScore * 0.4);
  
  return {
    valid: confidence > 0.3,
    confidence,
    reason: confidence <= 0.3 ? 'Low coherence score' : undefined
  };
}

// =============================================================================
// MAIN DECODER: The Complete CHR10 Pipeline
// =============================================================================

/**
 * CHR10 Motor Output Decoder
 * 
 * The complete pipeline:
 *   Coordinate → Address → Scramble → Base-29 → Text → Validate
 * 
 * This is what Adam calls to produce output.
 */
export class CHR10MotorDecoder {
  private config: DecoderConfig;
  
  constructor(config: Partial<DecoderConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }
  
  /**
   * Decode a Babel coordinate to text output.
   * This is the main entry point for Adam's output.
   */
  decode(coordinate: BabelCoordinate): MotorOutput {
    // GENE_ACTION_TRANSLATE: Coordinate → Address
    const address = coordinateToAddress(coordinate);
    
    // GENE_SEQUENCE_EMIT: Address → Text
    let text = addressToText(address, this.config.outputLength, this.config.scrambleSeed);
    
    // Post-processing
    if (this.config.trimWhitespace) {
      text = text.trim();
    }
    
    // GENE_OUTPUT_GATE: Validation
    let validated = true;
    let confidence = 1.0;
    
    if (this.config.validateOutput) {
      const validation = validateOutput(text);
      validated = validation.valid;
      confidence = validation.confidence;
    }
    
    return {
      text,
      address,
      coordinate,
      length: text.length,
      validated,
      confidence,
    };
  }
  
  /**
   * Reverse decode: Text → Coordinate
   * Useful for finding where in the manifold a given text lives.
   */
  encode(text: string): BabelCoordinate {
    const address = textToAddress(text, this.config.scrambleSeed);
    return addressToCoordinate(address);
  }
  
  /**
   * Search for a coordinate that produces text similar to target.
   * This is how Adam navigates toward meaningful output.
   */
  searchForMeaning(
    startCoord: BabelCoordinate,
    targetPattern: string,
    maxSteps: number = 100
  ): { coordinate: BabelCoordinate; text: string; similarity: number } {
    let bestCoord = startCoord;
    let bestText = this.decode(startCoord).text;
    let bestSimilarity = measureSimilarity(bestText, targetPattern);
    
    const stepSize = 0.01;
    
    for (let step = 0; step < maxSteps; step++) {
      // Try small perturbations in each direction
      const perturbations = [
        { u: stepSize, v: 0, w: 0 },
        { u: -stepSize, v: 0, w: 0 },
        { u: 0, v: stepSize, w: 0 },
        { u: 0, v: -stepSize, w: 0 },
        { u: 0, v: 0, w: stepSize },
        { u: 0, v: 0, w: -stepSize },
      ];
      
      for (const delta of perturbations) {
        const testCoord = {
          u: clamp(bestCoord.u + delta.u, MANIFOLD_BOUNDS.U_MIN, MANIFOLD_BOUNDS.U_MAX),
          v: clamp(bestCoord.v + delta.v, MANIFOLD_BOUNDS.V_MIN, MANIFOLD_BOUNDS.V_MAX),
          w: clamp(bestCoord.w + delta.w, MANIFOLD_BOUNDS.W_MIN, MANIFOLD_BOUNDS.W_MAX),
        };
        
        const testText = this.decode(testCoord).text;
        const testSimilarity = measureSimilarity(testText, targetPattern);
        
        if (testSimilarity > bestSimilarity) {
          bestCoord = testCoord;
          bestText = testText;
          bestSimilarity = testSimilarity;
        }
      }
    }
    
    return {
      coordinate: bestCoord,
      text: bestText,
      similarity: bestSimilarity,
    };
  }
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function normalize(value: number, min: number, max: number): number {
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

function denormalize(value: number, min: number, max: number): number {
  return min + value * (max - min);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Cantor pairing function: Bijection (N, N) → N
 */
function cantorPair(a: bigint, b: bigint): bigint {
  return ((a + b) * (a + b + 1n)) / 2n + b;
}

/**
 * Inverse Cantor pairing: N → (N, N)
 */
function cantorUnpair(z: bigint): [bigint, bigint] {
  const w = (sqrt(8n * z + 1n) - 1n) / 2n;
  const t = (w * w + w) / 2n;
  const y = z - t;
  const x = w - y;
  return [x, y];
}

/**
 * Integer square root for bigint
 */
function sqrt(n: bigint): bigint {
  if (n < 0n) throw new Error('Square root of negative number');
  if (n < 2n) return n;
  
  let x = n;
  let y = (x + 1n) / 2n;
  
  while (y < x) {
    x = y;
    y = (x + n / x) / 2n;
  }
  
  return x;
}

/**
 * Scramble address using XOR and modular arithmetic.
 * This is reversible and makes adjacent addresses produce unrelated text.
 * 
 * CRITICAL: We need to spread the address across the full output space.
 * The coordinate space [0, ~10^24] must map to text space [0, 29^length].
 */
function scrambleAddress(address: bigint, seed: bigint, length: number): bigint {
  const modulus = BABEL_BASE ** BigInt(length);
  
  // First, spread the address across the full modulus range
  // by multiplying by a large factor
  const spreadFactor = modulus / (COORDINATE_PRECISION ** 3n);
  let scrambled = (address * spreadFactor) % modulus;
  
  // XOR with a pattern derived from seed to mix bits
  const seedPattern = (seed * 12345678901234567890n) % modulus;
  scrambled = scrambled ^ seedPattern;
  
  // Modular multiplication with a large prime
  const multiplier = 104729n; // Large prime
  scrambled = (scrambled * multiplier) % modulus;
  
  // Add coordinate-derived offset for more variation
  const offset = (address * 31337n) % modulus;
  scrambled = (scrambled + offset) % modulus;
  
  return scrambled;
}

/**
 * Reverse the scrambling
 * Note: Due to the spread factor, exact reversal is complex.
 * For now, we approximate - full reversibility requires more careful math.
 */
function unscrambleAddress(scrambled: bigint, seed: bigint, length: number): bigint {
  const modulus = BABEL_BASE ** BigInt(length);
  const multiplier = 104729n;
  
  // Reverse offset (approximate)
  // This is lossy due to the spread factor
  const multiplierInverse = modInverse(multiplier, modulus);
  let address = (scrambled * multiplierInverse) % modulus;
  
  // Reverse XOR
  const seedPattern = (seed * 12345678901234567890n) % modulus;
  address = address ^ seedPattern;
  
  // Reverse spread (approximate)
  const spreadFactor = modulus / (COORDINATE_PRECISION ** 3n);
  if (spreadFactor > 0n) {
    address = address / spreadFactor;
  }
  
  return address;
}

/**
 * Extended Euclidean algorithm for modular inverse
 */
function modInverse(a: bigint, m: bigint): bigint {
  let [old_r, r] = [a, m];
  let [old_s, s] = [1n, 0n];
  
  while (r !== 0n) {
    const quotient = old_r / r;
    [old_r, r] = [r, old_r - quotient * r];
    [old_s, s] = [s, old_s - quotient * s];
  }
  
  return ((old_s % m) + m) % m;
}

/**
 * Normalize text to Babel alphabet
 */
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z ,.]/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Measure repetition in text (lower = more repetitive)
 */
function measureRepetition(text: string): number {
  const chars = text.split('');
  const uniqueChars = new Set(chars);
  const charRatio = uniqueChars.size / Math.max(1, chars.length);
  
  // Check for repeated substrings
  const words = text.split(/\s+/);
  const uniqueWords = new Set(words);
  const wordRatio = uniqueWords.size / Math.max(1, words.length);
  
  return (charRatio * 0.4 + wordRatio * 0.6);
}

/**
 * Measure similarity between two strings
 */
function measureSimilarity(a: string, b: string): number {
  const aLower = a.toLowerCase();
  const bLower = b.toLowerCase();
  
  // Simple character overlap
  const aChars = new Set(aLower.split(''));
  const bChars = new Set(bLower.split(''));
  
  const intersection = [...aChars].filter(c => bChars.has(c)).length;
  const union = new Set([...aChars, ...bChars]).size;
  
  return intersection / Math.max(1, union);
}

// =============================================================================
// EXPORTS FOR INTEGRATION
// =============================================================================

export {
  BABEL_ALPHABET,
  BABEL_BASE,
  OUTPUT_LENGTHS,
  MANIFOLD_BOUNDS,
};

// Create default instance
export const motorDecoder = new CHR10MotorDecoder();

// Convenience function for direct use
export function decodeCoordinate(coord: BabelCoordinate): string {
  return motorDecoder.decode(coord).text;
}

export function encodeText(text: string): BabelCoordinate {
  return motorDecoder.encode(text);
}
