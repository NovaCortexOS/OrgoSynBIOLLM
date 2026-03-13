/**
 * Manifold Bridge
 * 
 * Bidirectional mapping between:
 * - 1D Babel Address (BigInt)
 * - 3D Canvas Coordinates (u, v, w)
 * - 2D Grid Position (Hilbert curve)
 * 
 * The 3D canvas is a stereographic projection of the 1D semantic space.
 * Every pixel on screen corresponds to a unique 1D frequency signature.
 */

import { encodeBabelAddress, decodeBabelAddress, BabelAddress } from './babel-address';

export interface CanvasCoord {
  u: number;
  v: number;
  w: number;
}

export interface ManifoldPosition {
  babelAddress: BabelAddress;
  canvas: CanvasCoord;
  hilbert1D: bigint;
}

const HILBERT_ORDER = 16;
const GRID_SIZE = 1 << HILBERT_ORDER;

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

function coordsToHilbert(x: number, y: number, order: number): bigint {
  const n = 1 << order;
  let rx: number, ry: number;
  let d = 0n;
  let xCopy = x, yCopy = y;
  
  for (let s = n >> 1; s > 0; s >>= 1) {
    rx = (xCopy & s) > 0 ? 1 : 0;
    ry = (yCopy & s) > 0 ? 1 : 0;
    d += BigInt(s * s * ((3 * rx) ^ ry));
    [xCopy, yCopy] = rotate(s, xCopy, yCopy, rx, ry);
  }
  return d;
}

function hilbertToCoords(d: bigint, order: number): [number, number] {
  const n = 1 << order;
  let x = 0, y = 0;
  let rx: number, ry: number;
  let t = Number(d % BigInt(n * n));
  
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

export class ManifoldBridge {
  static canvasToBabel(u: number, v: number): ManifoldPosition {
    const gridX = Math.floor(Math.max(0, Math.min(1, u / 4)) * (GRID_SIZE - 1));
    const gridY = Math.floor(Math.max(0, Math.min(1, v / 4)) * (GRID_SIZE - 1));
    
    const hilbert1D = coordsToHilbert(gridX, gridY, HILBERT_ORDER);
    const babelAddress = encodeBabelAddress(u, v);
    
    return {
      babelAddress,
      canvas: { u, v, w: 0 },
      hilbert1D
    };
  }
  
  static babelToCanvas(hilbert1D: bigint): CanvasCoord {
    const [gridX, gridY] = hilbertToCoords(hilbert1D, HILBERT_ORDER);
    
    const u = (gridX / (GRID_SIZE - 1)) * 4;
    const v = (gridY / (GRID_SIZE - 1)) * 4;
    const w = Number((hilbert1D % 1000n) - 500n) / 500;
    
    return { u, v, w };
  }
  
  static addressToCanvas(address: bigint): CanvasCoord {
    const MAX_ADDRESS = 2n ** 64n;
    const normalized = ((address % MAX_ADDRESS) + MAX_ADDRESS) % MAX_ADDRESS;
    return this.babelToCanvas(normalized);
  }
  
  static canvasToAddress(u: number, v: number, w?: number): bigint {
    const position = this.canvasToBabel(u, v);
    return position.hilbert1D;
  }
  
  static frequencyToCoords(frequency: number): CanvasCoord {
    const normalized = Math.min(Math.max(frequency / 5274.04, 0), 1);
    const u = normalized * 4;
    const v = Math.sin(normalized * Math.PI) * 2 + 2;
    const w = (normalized - 0.5) * 2;
    return { u, v, w };
  }
  
  static interpolate(from: CanvasCoord, to: CanvasCoord, t: number): CanvasCoord {
    return {
      u: from.u + (to.u - from.u) * t,
      v: from.v + (to.v - from.v) * t,
      w: from.w + (to.w - from.w) * t
    };
  }
  
  static distance(a: CanvasCoord, b: CanvasCoord): number {
    return Math.sqrt(
      (a.u - b.u) ** 2 +
      (a.v - b.v) ** 2 +
      (a.w - b.w) ** 2
    );
  }
}
