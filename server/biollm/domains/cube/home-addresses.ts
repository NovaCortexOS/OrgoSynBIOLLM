/**
 * HOME ADDRESSES - Phase 8 Cube Manifold
 * 
 * Each of the 54 stickers (3x3) has a "home address" - the 3D coordinate
 * where that sticker belongs when the cube is solved.
 * 
 * Displacement d_s = √[(x_s - x₀)² + (y_s - y₀)² + (z_s - z₀)²]
 * 
 * The coordinate system:
 *   - x-axis: R (+) to L (-)
 *   - y-axis: U (+) to D (-)
 *   - z-axis: F (+) to B (-)
 * 
 * For 3x3: grid positions are {-1, 0, +1} on non-normal axes
 * Centers (index 4) are INVARIANT - they never move.
 */

import { Face, CUBE_CONSTANTS } from './constants';

export interface HomeAddress {
  face: Face;
  index: number;
  vector: [number, number, number];
  isCenter: boolean;
}

function generateHomeAddresses3x3(): HomeAddress[] {
  const addresses: HomeAddress[] = [];
  const positions = [-1, 0, 1];
  
  for (const face of CUBE_CONSTANTS.FACES) {
    const faceConfig = CUBE_CONSTANTS.FACE_AXIS[face];
    
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const index = row * 3 + col;
        const isCenter = index === 4;
        
        let x: number, y: number, z: number;
        
        switch (face) {
          case 'U':
            x = positions[col];
            y = faceConfig.value;
            z = -positions[row];
            break;
          case 'D':
            x = positions[col];
            y = faceConfig.value;
            z = positions[row];
            break;
          case 'F':
            x = positions[col];
            y = -positions[row];
            z = faceConfig.value;
            break;
          case 'B':
            x = -positions[col];
            y = -positions[row];
            z = faceConfig.value;
            break;
          case 'R':
            x = faceConfig.value;
            y = -positions[row];
            z = -positions[col];
            break;
          case 'L':
            x = faceConfig.value;
            y = -positions[row];
            z = positions[col];
            break;
          default:
            x = 0; y = 0; z = 0;
        }
        
        addresses.push({
          face,
          index,
          vector: [x, y, z],
          isCenter
        });
      }
    }
  }
  
  return addresses;
}

function generateHomeAddresses2x2(): HomeAddress[] {
  const addresses: HomeAddress[] = [];
  const positions = [-0.5, 0.5];
  
  for (const face of CUBE_CONSTANTS.FACES) {
    const faceConfig = CUBE_CONSTANTS.FACE_AXIS[face];
    
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const index = row * 2 + col;
        
        let x: number, y: number, z: number;
        
        switch (face) {
          case 'U':
            x = positions[col];
            y = 1.0;
            z = -positions[row];
            break;
          case 'D':
            x = positions[col];
            y = -1.0;
            z = positions[row];
            break;
          case 'F':
            x = positions[col];
            y = -positions[row];
            z = 1.0;
            break;
          case 'B':
            x = -positions[col];
            y = -positions[row];
            z = -1.0;
            break;
          case 'R':
            x = 1.0;
            y = -positions[row];
            z = -positions[col];
            break;
          case 'L':
            x = -1.0;
            y = -positions[row];
            z = positions[col];
            break;
          default:
            x = 0; y = 0; z = 0;
        }
        
        addresses.push({
          face,
          index,
          vector: [x, y, z],
          isCenter: false
        });
      }
    }
  }
  
  return addresses;
}

const HOME_ADDRESSES_3X3 = generateHomeAddresses3x3();
const HOME_ADDRESSES_2X2 = generateHomeAddresses2x2();

const addressIndex3x3 = new Map<string, HomeAddress>();
const addressIndex2x2 = new Map<string, HomeAddress>();

for (const addr of HOME_ADDRESSES_3X3) {
  addressIndex3x3.set(`${addr.face}:${addr.index}`, addr);
}

for (const addr of HOME_ADDRESSES_2X2) {
  addressIndex2x2.set(`${addr.face}:${addr.index}`, addr);
}

export function getHomeAddress(face: Face, index: number, size: 2 | 3 = 3): HomeAddress {
  const key = `${face}:${index}`;
  const addr = size === 2 
    ? addressIndex2x2.get(key) 
    : addressIndex3x3.get(key);
  
  if (!addr) {
    throw new Error(`Invalid sticker position: ${face}[${index}] for ${size}x${size} cube`);
  }
  
  return addr;
}

export function getAllHomeAddresses(size: 2 | 3 = 3): HomeAddress[] {
  return size === 2 ? [...HOME_ADDRESSES_2X2] : [...HOME_ADDRESSES_3X3];
}

export function computeDisplacement(
  current: [number, number, number],
  home: [number, number, number]
): number {
  return Math.sqrt(
    (current[0] - home[0]) ** 2 +
    (current[1] - home[1]) ** 2 +
    (current[2] - home[2]) ** 2
  );
}

export function getMaxDisplacement(size: 2 | 3 = 3): number {
  if (size === 3) {
    return Math.sqrt(17);
  }
  return Math.sqrt(8);
}
