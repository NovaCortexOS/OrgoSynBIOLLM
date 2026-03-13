/**
 * BABEL ADDRESS SYSTEM
 * 
 * Maps 2D Babel coordinates to 1D string addresses using Hilbert curves.
 * Enables recursive self-dialogue through address feedback.
 * 
 * Structure: "hex.wall.shelf.vol" like Library of Babel
 * Example: "kx4m-w2-s3-v17" 
 * 
 * KEY INSIGHT: The Hilbert curve preserves locality - nearby coordinates
 * map to similar addresses. This means semantic neighbors share address prefixes.
 */

// ============================================
// HILBERT CURVE: 2D → 1D mapping
// Preserves locality (nearby coords → nearby addresses)
// ============================================

function rotate(n: number, x: number, y: number, rx: number, ry: number): [number, number] {
  if (ry === 0) {
    if (rx === 1) {
      x = n - 1 - x;
      y = n - 1 - y;
    }
    return [y, x];
  }
  return [x, y];
}

function coordsToHilbert(x: number, y: number, order: number): number {
  const n = 1 << order;
  let rx: number, ry: number, d = 0;
  let xCopy = x, yCopy = y;
  
  for (let s = n >> 1; s > 0; s >>= 1) {
    rx = (xCopy & s) > 0 ? 1 : 0;
    ry = (yCopy & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    [xCopy, yCopy] = rotate(s, xCopy, yCopy, rx, ry);
  }
  return d;
}

function hilbertToCoords(d: number, order: number): [number, number] {
  const n = 1 << order;
  let x = 0, y = 0;
  let rx: number, ry: number, t = d;
  
  for (let s = 1; s < n; s <<= 1) {
    rx = 1 & (t >> 1);
    ry = 1 & (t ^ rx);
    [x, y] = rotate(s, x, y, rx, ry);
    x += s * rx;
    y += s * ry;
    t >>= 2;
  }
  return [x, y];
}

// ============================================
// BABEL ADDRESS ENCODING
// ============================================

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const GRID_ORDER = 8;  // 256x256 grid = 65536 unique cells
const GRID_SIZE = 1 << GRID_ORDER;

// Coordinate bounds (based on observed Babel space from BioLLM)
const U_MIN = 0, U_MAX = 4;
const V_MIN = 0, V_MAX = 4;

export interface BabelAddress {
  short: string;     // "kx4m2p" - 6 char identifier
  long: string;      // "kx4m-w2-s3-v17" - full hierarchical address
  hilbert: number;   // raw 1D index
  grid: [number, number];  // discretized grid position
}

export function encodeBabelAddress(u: number, v: number): BabelAddress {
  // 1. Normalize coordinates to [0, 1]
  const uNorm = Math.max(0, Math.min(1, (u - U_MIN) / (U_MAX - U_MIN)));
  const vNorm = Math.max(0, Math.min(1, (v - V_MIN) / (V_MAX - V_MIN)));
  
  // 2. Discretize to grid
  const gridX = Math.floor(uNorm * (GRID_SIZE - 1));
  const gridY = Math.floor(vNorm * (GRID_SIZE - 1));
  
  // 3. Map to Hilbert curve (2D → 1D)
  const hilbert = coordsToHilbert(gridX, gridY, GRID_ORDER);
  
  // 4. Encode as base-36 string
  const shortCode = hilbert.toString(36).padStart(4, '0');
  
  // 5. Create hierarchical address (like Babel library)
  const hexagon = ALPHABET[Math.floor(hilbert / 1024) % 36] + 
                  ALPHABET[Math.floor(hilbert / 256) % 36];
  const wall = 1 + (hilbert % 4);
  const shelf = 1 + Math.floor((hilbert % 64) / 4);
  const volume = 1 + (hilbert % 32);
  
  const longAddress = `${hexagon}${shortCode.slice(-2)}-w${wall}-s${shelf}-v${volume.toString().padStart(2, '0')}`;
  
  return {
    short: shortCode + ALPHABET[gridX % 36] + ALPHABET[gridY % 36],
    long: longAddress,
    hilbert,
    grid: [gridX, gridY]
  };
}

export function decodeBabelAddress(address: string): { u: number; v: number } | null {
  try {
    let hilbert: number;
    let gridHintX: number | null = null;
    let gridHintY: number | null = null;
    
    if (address.length === 6 && !address.includes('-')) {
      // Short format: "kx4m2p"
      hilbert = parseInt(address.slice(0, 4), 36);
      gridHintX = ALPHABET.indexOf(address[4]);
      gridHintY = ALPHABET.indexOf(address[5]);
    } else if (address.includes('-')) {
      // Long format: "kx4m-w2-s3-v17"
      const parts = address.split('-');
      const hexPart = parts[0];
      hilbert = parseInt(hexPart.slice(2), 36) + 
                ALPHABET.indexOf(hexPart[0]) * 1024 +
                ALPHABET.indexOf(hexPart[1]) * 256;
    } else {
      return null;
    }
    
    // Reverse Hilbert to get grid coords
    let [gridX, gridY] = hilbertToCoords(hilbert, GRID_ORDER);
    
    // Use hints if available for precision
    if (gridHintX !== null && gridHintX >= 0) gridX = (gridX & ~35) | gridHintX;
    if (gridHintY !== null && gridHintY >= 0) gridY = (gridY & ~35) | gridHintY;
    
    // Convert back to continuous coordinates
    const u = U_MIN + (gridX / (GRID_SIZE - 1)) * (U_MAX - U_MIN);
    const v = V_MIN + (gridY / (GRID_SIZE - 1)) * (V_MAX - V_MIN);
    
    return { u, v };
  } catch {
    return null;
  }
}

// ============================================
// LOCALITY TEST: Nearby coords → similar addresses
// ============================================

export function addressDistance(addr1: string, addr2: string): number {
  const d1 = decodeBabelAddress(addr1);
  const d2 = decodeBabelAddress(addr2);
  if (!d1 || !d2) return Infinity;
  
  return Math.sqrt((d1.u - d2.u) ** 2 + (d1.v - d2.v) ** 2);
}

export function addressSimilarity(addr1: string, addr2: string): number {
  const maxDist = Math.sqrt((U_MAX - U_MIN) ** 2 + (V_MAX - V_MIN) ** 2);
  const dist = addressDistance(addr1, addr2);
  return Math.max(0, 1 - dist / maxDist);
}
