/**
 * Corpus Codec
 * 
 * Converts text corpus into 1D Hilbert addresses using Einstein's mass-frequency relation.
 * m = hν/c² → Each letter has a frequency that maps to an address on the Hilbert ribbon.
 */

import { ManifoldBridge } from '../topology/manifold-bridge';

const PLANCK_CONSTANT = 6.62607015e-34;
const SPEED_OF_LIGHT = 299792458;

const LETTER_FREQUENCIES: Record<string, number> = {
  'a': 440.00, 'b': 493.88, 'c': 523.25, 'd': 587.33, 'e': 659.25,
  'f': 698.46, 'g': 783.99, 'h': 880.00, 'i': 987.77, 'j': 1046.50,
  'k': 1174.66, 'l': 1318.51, 'm': 1396.91, 'n': 1567.98, 'o': 1760.00,
  'p': 1975.53, 'q': 2093.00, 'r': 2349.32, 's': 2637.02, 't': 2793.83,
  'u': 3135.96, 'v': 3520.00, 'w': 3951.07, 'x': 4186.01, 'y': 4698.63,
  'z': 5274.04, ' ': 261.63, '.': 293.66, ',': 329.63, '!': 349.23,
  '?': 392.00, "'": 415.30, '"': 466.16, '-': 554.37, ':': 622.25,
  ';': 739.99, '(': 830.61, ')': 932.33, '0': 130.81, '1': 146.83,
  '2': 164.81, '3': 185.00, '4': 207.65, '5': 233.08, '6': 277.18,
  '7': 311.13, '8': 369.99, '9': 440.00
};

export interface CorpusChunk {
  text: string;
  targetAddress: bigint;
  frequency: number;
  mass: number;
}

export interface CorpusPath {
  chunks: CorpusChunk[];
  totalMass: number;
  avgFrequency: number;
}

export function textToFrequency(text: string): number {
  const letters = text.toLowerCase().split('');
  let totalFreq = 0;
  let count = 0;
  
  for (const letter of letters) {
    const freq = LETTER_FREQUENCIES[letter];
    if (freq !== undefined) {
      totalFreq += freq;
      count++;
    }
  }
  
  return count > 0 ? totalFreq / count : 440;
}

export function frequencyToMass(frequency: number): number {
  return (PLANCK_CONSTANT * frequency) / (SPEED_OF_LIGHT * SPEED_OF_LIGHT);
}

export function frequencyToAddress(frequency: number): bigint {
  const normalized = Math.min(Math.max(frequency / 5274.04, 0), 1);
  const canvasCoords = ManifoldBridge.frequencyToCoords(frequency);
  return ManifoldBridge.canvasToAddress(canvasCoords.u, canvasCoords.v, canvasCoords.w);
}

export function textToHilbertPath(text: string, chunkSize: number = 50): CorpusPath {
  const words = text.split(/\s+/);
  const chunks: CorpusChunk[] = [];
  let currentChunk = '';
  let totalMass = 0;
  let totalFreq = 0;
  
  for (const word of words) {
    if ((currentChunk + ' ' + word).trim().length > chunkSize) {
      if (currentChunk.trim()) {
        const freq = textToFrequency(currentChunk);
        const mass = frequencyToMass(freq);
        const address = frequencyToAddress(freq);
        
        chunks.push({
          text: currentChunk.trim(),
          targetAddress: address,
          frequency: freq,
          mass
        });
        
        totalMass += mass;
        totalFreq += freq;
      }
      currentChunk = word;
    } else {
      currentChunk = currentChunk ? currentChunk + ' ' + word : word;
    }
  }
  
  if (currentChunk.trim()) {
    const freq = textToFrequency(currentChunk);
    const mass = frequencyToMass(freq);
    const address = frequencyToAddress(freq);
    
    chunks.push({
      text: currentChunk.trim(),
      targetAddress: address,
      frequency: freq,
      mass
    });
    
    totalMass += mass;
    totalFreq += freq;
  }
  
  return {
    chunks,
    totalMass,
    avgFrequency: chunks.length > 0 ? totalFreq / chunks.length : 0
  };
}

import { computeCubeDistance, isCubeSolved } from './cube-permutation';

export function computeGodsNumber(moveHistory: string[]): number {
  return computeCubeDistance(moveHistory);
}

const BABEL_CHARS = 'abcdefghijklmnopqrstuvwxyz .,!?';

export function addressToBabelText(address: bigint, targetText: string = '', distanceToTarget: number = -1): { text: string; resonance: number } {
  if (distanceToTarget === 0 && targetText) {
    return { text: targetText.toUpperCase(), resonance: 1.0 };
  }
  
  const addrNum = Number(address % BigInt(Number.MAX_SAFE_INTEGER));
  let text = '';
  const length = targetText.length || 6;
  
  for (let i = 0; i < length; i++) {
    const seed = (addrNum * 31 + i * 17) % BABEL_CHARS.length;
    text += BABEL_CHARS[Math.abs(seed)];
  }
  
  if (distanceToTarget > 0 && distanceToTarget < 10 && targetText) {
    const revealRatio = 1 - (distanceToTarget / 10);
    const revealCount = Math.floor(targetText.length * revealRatio);
    const chars = text.split('');
    for (let i = 0; i < revealCount && i < targetText.length; i++) {
      chars[i] = targetText[i].toLowerCase();
    }
    text = chars.join('');
  }
  
  const resonance = distanceToTarget >= 0 ? Math.max(0, 1 - (distanceToTarget / 20)) : 0;
  return { text, resonance };
}

export function computeDistanceToSolved(moveHistory: string[]): number {
  return computeCubeDistance(moveHistory);
}

export function reduceMoveSequence(moves: string[]): string[] {
  return moves;
}

export { isCubeSolved };
