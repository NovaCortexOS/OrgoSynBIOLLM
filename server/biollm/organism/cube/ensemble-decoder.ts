/**
 * Ensemble Decoder with Majority Vote
 * 
 * Key innovation: Each character is decoded from K=8 probes distributed 
 * across cube features, not just one cubie.
 * 
 * This creates GRADED CRYSTALLIZATION:
 * - At d=20: 0-1 probes match → noise output
 * - At d=10: 3-4 probes match → character "flickers"
 * - At d=4:  6-7 probes match → character visible
 * - At d=0:  8/8 probes match → full expression
 */

import { CubeState } from './cube-state';
import { CharacterProbe, DecoderTelemetry } from './evidence-payload';

const PROBES_PER_CHAR = 8;

export type ProbeType = 
  | 'corner_position'
  | 'corner_orientation'
  | 'edge_position'
  | 'edge_orientation'
  | 'neighbor_corner'
  | 'neighbor_edge'
  | 'layer_parity'
  | 'cross_correlation';

export interface ProbeDefinition {
  type: ProbeType;
  primaryIndex: number;
  secondaryIndex?: number;
  weight: number;
}

function djb2Hash(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function scrambleChar(seed: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .!?';
  return chars[seed % chars.length];
}

export function generateProbesForChar(charIndex: number, targetText: string): ProbeDefinition[] {
  const seed = djb2Hash(targetText + ':' + charIndex);
  const probes: ProbeDefinition[] = [];
  
  const cornerBase = (seed + charIndex) % 8;
  probes.push({
    type: 'corner_position',
    primaryIndex: cornerBase,
    weight: 1.0
  });
  
  probes.push({
    type: 'corner_orientation',
    primaryIndex: (cornerBase + 1) % 8,
    weight: 0.7
  });
  
  const edgeBase = (seed + charIndex * 3) % 12;
  probes.push({
    type: 'edge_position',
    primaryIndex: edgeBase,
    weight: 1.0
  });
  
  probes.push({
    type: 'edge_orientation',
    primaryIndex: (edgeBase + 2) % 12,
    weight: 0.7
  });
  
  probes.push({
    type: 'neighbor_corner',
    primaryIndex: cornerBase,
    secondaryIndex: (cornerBase + 4) % 8,
    weight: 0.8
  });
  
  probes.push({
    type: 'neighbor_edge',
    primaryIndex: edgeBase,
    secondaryIndex: (edgeBase + 6) % 12,
    weight: 0.8
  });
  
  probes.push({
    type: 'layer_parity',
    primaryIndex: charIndex % 3,
    weight: 0.5
  });
  
  probes.push({
    type: 'cross_correlation',
    primaryIndex: cornerBase,
    secondaryIndex: edgeBase,
    weight: 0.6
  });
  
  return probes;
}

export function evaluateProbe(
  probe: ProbeDefinition,
  current: CubeState,
  target: CubeState
): { matches: boolean; score: number } {
  switch (probe.type) {
    case 'corner_position': {
      const curr = current.corners[probe.primaryIndex];
      const tgt = target.corners[probe.primaryIndex];
      const matches = curr.position === tgt.position;
      return { matches, score: matches ? probe.weight : 0 };
    }
    
    case 'corner_orientation': {
      const curr = current.corners[probe.primaryIndex];
      const tgt = target.corners[probe.primaryIndex];
      const posMatch = curr.position === tgt.position;
      const oriMatch = curr.orientation === tgt.orientation;
      return { matches: posMatch && oriMatch, score: (posMatch && oriMatch) ? probe.weight : 0 };
    }
    
    case 'edge_position': {
      const curr = current.edges[probe.primaryIndex];
      const tgt = target.edges[probe.primaryIndex];
      const matches = curr.position === tgt.position;
      return { matches, score: matches ? probe.weight : 0 };
    }
    
    case 'edge_orientation': {
      const curr = current.edges[probe.primaryIndex];
      const tgt = target.edges[probe.primaryIndex];
      const posMatch = curr.position === tgt.position;
      const oriMatch = curr.orientation === tgt.orientation;
      return { matches: posMatch && oriMatch, score: (posMatch && oriMatch) ? probe.weight : 0 };
    }
    
    case 'neighbor_corner': {
      const curr1 = current.corners[probe.primaryIndex];
      const curr2 = current.corners[probe.secondaryIndex!];
      const tgt1 = target.corners[probe.primaryIndex];
      const tgt2 = target.corners[probe.secondaryIndex!];
      const match1 = curr1.position === tgt1.position;
      const match2 = curr2.position === tgt2.position;
      return { matches: match1 && match2, score: (match1 && match2) ? probe.weight : 0 };
    }
    
    case 'neighbor_edge': {
      const curr1 = current.edges[probe.primaryIndex];
      const curr2 = current.edges[probe.secondaryIndex!];
      const tgt1 = target.edges[probe.primaryIndex];
      const tgt2 = target.edges[probe.secondaryIndex!];
      const match1 = curr1.position === tgt1.position;
      const match2 = curr2.position === tgt2.position;
      return { matches: match1 && match2, score: (match1 && match2) ? probe.weight : 0 };
    }
    
    case 'layer_parity': {
      const layer = probe.primaryIndex;
      let currParity = 0;
      let tgtParity = 0;
      
      if (layer === 0) {
        for (let i = 0; i < 4; i++) {
          currParity ^= current.corners[i].position;
          tgtParity ^= target.corners[i].position;
        }
      } else if (layer === 1) {
        for (let i = 8; i < 12; i++) {
          currParity ^= current.edges[i].position;
          tgtParity ^= target.edges[i].position;
        }
      } else {
        for (let i = 4; i < 8; i++) {
          currParity ^= current.corners[i].position;
          tgtParity ^= target.corners[i].position;
        }
      }
      
      const matches = currParity === tgtParity;
      return { matches, score: matches ? probe.weight : 0 };
    }
    
    case 'cross_correlation': {
      const corner = current.corners[probe.primaryIndex];
      const edge = current.edges[probe.secondaryIndex!];
      const tgtCorner = target.corners[probe.primaryIndex];
      const tgtEdge = target.edges[probe.secondaryIndex!];
      
      const currSum = corner.position + edge.position;
      const tgtSum = tgtCorner.position + tgtEdge.position;
      const matches = (currSum % 4) === (tgtSum % 4);
      return { matches, score: matches ? probe.weight : 0 };
    }
    
    default:
      return { matches: false, score: 0 };
  }
}

export interface EnsembleDecodeResult {
  output: string;
  characterProbes: CharacterProbe[];
  expressionRate: number;
  atpCost: number;
  totalVoteStrength: number;
  maxPossibleVotes: number;
}

export function ensembleDecode(
  current: CubeState,
  target: CubeState,
  targetText: string,
  expressionThreshold: number = 0.5
): EnsembleDecodeResult {
  const characterProbes: CharacterProbe[] = [];
  let totalVotes = 0;
  let maxVotes = 0;
  let expressedCount = 0;
  let atpCost = 0;
  const output: string[] = [];
  
  for (let i = 0; i < targetText.length; i++) {
    const char = targetText[i];
    const probes = generateProbesForChar(i, targetText);
    
    let matchCount = 0;
    let voteStrength = 0;
    let maxWeight = 0;
    const activeProbes: number[] = [];
    
    for (let j = 0; j < probes.length; j++) {
      const probe = probes[j];
      maxWeight += probe.weight;
      const result = evaluateProbe(probe, current, target);
      
      if (result.matches) {
        matchCount++;
        voteStrength += result.score;
        activeProbes.push(j);
      }
    }
    
    const normalizedVote = maxWeight > 0 ? voteStrength / maxWeight : 0;
    totalVotes += voteStrength;
    maxVotes += maxWeight;
    
    const expressed = normalizedVote >= expressionThreshold;
    let outputChar: string;
    
    if (expressed) {
      outputChar = char;
      expressedCount++;
      atpCost += 1;
    } else if (normalizedVote >= 0.3) {
      const flickerSeed = djb2Hash(char + ':' + i + ':' + Math.floor(normalizedVote * 10));
      outputChar = Math.random() < normalizedVote ? char : scrambleChar(flickerSeed);
    } else {
      outputChar = scrambleChar(djb2Hash(char + ':' + i));
    }
    
    output.push(outputChar);
    
    characterProbes.push({
      char,
      charIndex: i,
      aligned: expressed,
      voteStrength: normalizedVote,
      activeProbes,
      probeMatches: matchCount,
      totalProbes: probes.length
    });
  }
  
  const expressionRate = targetText.length > 0 ? expressedCount / targetText.length : 0;
  
  return {
    output: output.join(''),
    characterProbes,
    expressionRate,
    atpCost,
    totalVoteStrength: totalVotes,
    maxPossibleVotes: maxVotes
  };
}

export function ensembleDecodeStrict(
  current: CubeState,
  target: CubeState,
  targetText: string,
  expressionThreshold: number = 0.5
): EnsembleDecodeResult {
  const characterProbes: CharacterProbe[] = [];
  let totalVotes = 0;
  let maxVotes = 0;
  let expressedCount = 0;
  let atpCost = 0;
  const output: string[] = [];
  
  for (let i = 0; i < targetText.length; i++) {
    const char = targetText[i];
    const probes = generateProbesForChar(i, targetText);
    
    let matchCount = 0;
    let voteStrength = 0;
    let maxWeight = 0;
    const activeProbes: number[] = [];
    
    for (let j = 0; j < probes.length; j++) {
      const probe = probes[j];
      maxWeight += probe.weight;
      const result = evaluateProbe(probe, current, target);
      
      if (result.matches) {
        matchCount++;
        voteStrength += result.score;
        activeProbes.push(j);
      }
    }
    
    const normalizedVote = maxWeight > 0 ? voteStrength / maxWeight : 0;
    totalVotes += voteStrength;
    maxVotes += maxWeight;
    
    const expressed = normalizedVote >= expressionThreshold;
    let outputChar: string;
    
    if (expressed) {
      outputChar = char;
      expressedCount++;
      atpCost += 1;
    } else {
      outputChar = scrambleChar(djb2Hash(char + ':' + i));
    }
    
    output.push(outputChar);
    
    characterProbes.push({
      char,
      charIndex: i,
      aligned: expressed,
      voteStrength: normalizedVote,
      activeProbes,
      probeMatches: matchCount,
      totalProbes: probes.length
    });
  }
  
  const expressionRate = targetText.length > 0 ? expressedCount / targetText.length : 0;
  
  return {
    output: output.join(''),
    characterProbes,
    expressionRate,
    atpCost,
    totalVoteStrength: totalVotes,
    maxPossibleVotes: maxVotes
  };
}

export function createDecoderTelemetry(
  targetText: string,
  result: EnsembleDecodeResult
): DecoderTelemetry {
  return {
    targetText,
    outputText: result.output,
    characterProbes: result.characterProbes,
    expressionRate: result.expressionRate,
    atpCost: result.atpCost
  };
}
