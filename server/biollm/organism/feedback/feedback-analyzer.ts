/**
 * Feedback Analyzer - Parses failure narratives to extract escalation signals
 * The organism's self-diagnostic system
 */

import { ReasoningNarrative } from '../voice/narrative-generator';
import { SemanticNavigationResult, SemanticTerminationReason } from '../semantic/semantic-navigator';

export type BottleneckType = 
  | 'ATP_INSUFFICIENT'
  | 'HORIZON_TOO_NARROW'
  | 'DEPTH_TOO_SHALLOW'
  | 'INVARIANT_BLOCKED'
  | 'PATH_NOT_FOUND'
  | 'UNKNOWN';

export interface EscalationSignal {
  bottleneck: BottleneckType;
  recommendation: EscalationAction;
  confidence: number;
  reason: string;
}

export interface EscalationAction {
  increaseATP: number;
  expandHorizon: number;
  increaseDepth: number;
  upgradeTier: boolean;
}

const NO_ESCALATION: EscalationAction = {
  increaseATP: 1.0,
  expandHorizon: 1.0,
  increaseDepth: 0,
  upgradeTier: false
};

export function analyzeTerminationReason(reason: SemanticTerminationReason): BottleneckType {
  switch (reason) {
    case 'ATP_EXHAUSTED':
      return 'ATP_INSUFFICIENT';
    case 'HORIZON_EXCEEDED':
      return 'HORIZON_TOO_NARROW';
    case 'DEPTH_EXCEEDED':
      return 'DEPTH_TOO_SHALLOW';
    case 'INVARIANT_VIOLATION':
      return 'INVARIANT_BLOCKED';
    case 'NO_PATH_FOUND':
      return 'PATH_NOT_FOUND';
    case 'REACHED_TARGET':
      return 'UNKNOWN';
    default:
      return 'UNKNOWN';
  }
}

export function analyzeNarrativeText(narrative: ReasoningNarrative): BottleneckType {
  const text = narrative.fullNarrative.toLowerCase();
  
  if (text.includes('energy') && (text.includes('depleted') || text.includes('exhausted'))) {
    return 'ATP_INSUFFICIENT';
  }
  if (text.includes('horizon') || text.includes('exploration') && text.includes('limit')) {
    return 'HORIZON_TOO_NARROW';
  }
  if (text.includes('chain') && text.includes('too long') || text.includes('depth')) {
    return 'DEPTH_TOO_SHALLOW';
  }
  if (text.includes('boundary') || text.includes('violate') || text.includes('constraint')) {
    return 'INVARIANT_BLOCKED';
  }
  if (text.includes('unable') || text.includes('cannot find')) {
    return 'PATH_NOT_FOUND';
  }
  
  return 'UNKNOWN';
}

export function recommendEscalation(bottleneck: BottleneckType): EscalationAction {
  switch (bottleneck) {
    case 'ATP_INSUFFICIENT':
      return {
        increaseATP: 2.0,
        expandHorizon: 1.5,
        increaseDepth: 2,
        upgradeTier: true
      };
    
    case 'HORIZON_TOO_NARROW':
      return {
        increaseATP: 1.5,
        expandHorizon: 3.0,
        increaseDepth: 0,
        upgradeTier: false
      };
    
    case 'DEPTH_TOO_SHALLOW':
      return {
        increaseATP: 1.2,
        expandHorizon: 1.0,
        increaseDepth: 5,
        upgradeTier: false
      };
    
    case 'PATH_NOT_FOUND':
      return {
        increaseATP: 2.5,
        expandHorizon: 2.0,
        increaseDepth: 3,
        upgradeTier: true
      };
    
    case 'INVARIANT_BLOCKED':
      return NO_ESCALATION;
    
    default:
      return NO_ESCALATION;
  }
}

export function analyzeFailure(
  result: SemanticNavigationResult,
  narrative: ReasoningNarrative
): EscalationSignal {
  const primaryBottleneck = analyzeTerminationReason(result.terminationReason);
  const narrativeBottleneck = analyzeNarrativeText(narrative);
  
  const bottleneck = primaryBottleneck !== 'UNKNOWN' ? primaryBottleneck : narrativeBottleneck;
  const recommendation = recommendEscalation(bottleneck);
  
  let confidence = 0.5;
  if (primaryBottleneck === narrativeBottleneck) {
    confidence = 0.95;
  } else if (primaryBottleneck !== 'UNKNOWN') {
    confidence = 0.8;
  } else if (narrativeBottleneck !== 'UNKNOWN') {
    confidence = 0.6;
  }
  
  const reason = generateReason(bottleneck, result);
  
  return {
    bottleneck,
    recommendation,
    confidence,
    reason
  };
}

function generateReason(bottleneck: BottleneckType, result: SemanticNavigationResult): string {
  switch (bottleneck) {
    case 'ATP_INSUFFICIENT':
      return `Exhausted ${result.atpUsed.toFixed(1)} ATP after exploring ${result.statesExplored} states. More energy needed.`;
    case 'HORIZON_TOO_NARROW':
      return `Hit horizon limit at ${result.statesExplored} states. Wider exploration needed.`;
    case 'DEPTH_TOO_SHALLOW':
      return `Reached depth ${result.depthReached} without finding path. Deeper search needed.`;
    case 'INVARIANT_BLOCKED':
      return `Path blocked by constitutional constraint. Cannot escalate past invariants.`;
    case 'PATH_NOT_FOUND':
      return `No valid path found. Comprehensive search with more resources needed.`;
    default:
      return `Unknown bottleneck. No escalation recommended.`;
  }
}

export function canEscalate(signal: EscalationSignal): boolean {
  return signal.bottleneck !== 'INVARIANT_BLOCKED' && 
         signal.bottleneck !== 'UNKNOWN';
}
