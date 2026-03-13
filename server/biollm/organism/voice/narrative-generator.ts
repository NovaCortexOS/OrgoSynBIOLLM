/**
 * Narrative Generator - Converts semantic navigation to speech
 * Adam's voice expressing his reasoning process
 */

import { SemanticMoveName } from '../semantic/semantic-moves';
import { NavigationStep, AdamObservation } from '../diagnostics/adam-observer';
import { getGerund, getDescription, getAxis } from './semantic-lexicon';
import { determineTone, getConnective, getQualifier, ToneProfile } from './rhetorical-tone';

export interface NarrativeSegment {
  tick: number;
  move: SemanticMoveName | null;
  utterance: string;
  tone: ToneProfile;
  internal: string;
}

export interface ReasoningNarrative {
  opening: string;
  segments: NarrativeSegment[];
  conclusion: string;
  fullNarrative: string;
}

function generateOpening(source: string, target: string, distance: number): string {
  if (distance > 0.8) {
    return `I am beginning a challenging journey from ${source} toward ${target}. The distance is considerable—this will require careful navigation.`;
  }
  if (distance > 0.5) {
    return `I am setting out from ${source} with ${target} as my destination. The path is not trivial, but it appears traversable.`;
  }
  if (distance > 0.2) {
    return `Moving from ${source} to ${target}. The concepts are related, and I can see a clear direction.`;
  }
  return `The journey from ${source} to ${target} is short. These concepts are closely connected.`;
}

function generateStepUtterance(
  step: NavigationStep,
  prevStep: NavigationStep | null,
  target: string,
  tone: ToneProfile
): string {
  if (!step.move) {
    return `I find myself at the starting position, ${step.distanceToTarget.toFixed(2)} units from ${target}.`;
  }

  const gerund = getGerund(step.move);
  const description = getDescription(step.move);
  const qualifier = getQualifier(tone);
  const connective = prevStep ? getConnective(tone) : '';
  
  const distanceChange = prevStep 
    ? (prevStep.distanceToTarget - step.distanceToTarget).toFixed(3)
    : '0';
  
  const progress = parseFloat(distanceChange) > 0 ? 'closer' : 'not closer';
  
  const parts: string[] = [];
  
  if (prevStep && connective) {
    parts.push(connective.charAt(0).toUpperCase() + connective.slice(1) + ',');
  }
  
  parts.push(`I am ${gerund}—${description}.`);
  
  if (parseFloat(distanceChange) > 0.05) {
    parts.push(`This brings me ${qualifier} ${progress} to ${target}.`);
  } else if (parseFloat(distanceChange) < -0.05) {
    parts.push(`${qualifier.charAt(0).toUpperCase() + qualifier.slice(1)}, this moves me away from ${target}, but it may open a better path.`);
  }
  
  if (step.atpRemaining < 20) {
    parts.push(`My energy reserves are running low.`);
  }
  
  return parts.join(' ');
}

function generateConclusion(
  observation: AdamObservation,
  _finalTone: ToneProfile
): string {
  const { result, target, totalTicks } = observation;
  
  if (result.success) {
    if (totalTicks <= 3) {
      return `I have reached ${target}. The path was direct and clear, requiring only ${totalTicks} steps.`;
    }
    if (totalTicks <= 7) {
      return `After ${totalTicks} steps of reasoning, I have arrived at ${target}. The journey required careful navigation but ultimately succeeded.`;
    }
    return `Through ${totalTicks} steps of deliberate reasoning, I have finally reached ${target}. It was a long path, but each step was necessary.`;
  }
  
  switch (result.terminationReason) {
    case 'ATP_EXHAUSTED':
      return `I must stop here. My cognitive energy is depleted after exploring ${result.statesExplored} possibilities. ${target} remains beyond my current reach, but I have mapped part of the territory.`;
    case 'HORIZON_EXCEEDED':
      return `I have reached the limit of my exploration horizon. ${target} lies beyond what I can currently perceive. Perhaps with more resources, the path would become clear.`;
    case 'DEPTH_EXCEEDED':
      return `The reasoning chain has grown too long. I cannot safely continue without risking coherence. ${target} requires a different approach.`;
    case 'INVARIANT_VIOLATION':
      return `I encountered a logical boundary that I cannot cross. The path to ${target} through this route would violate fundamental constraints.`;
    default:
      return `I was unable to find a path to ${target}. The conceptual distance may require capabilities I do not yet possess.`;
  }
}

function generateInternal(step: NavigationStep): string {
  return `[C=${step.position.coherence.toFixed(3)}, T=${step.position.truth.toFixed(3)}, A=${step.position.causality.toFixed(3)}] ` +
         `dist=${step.distanceToTarget.toFixed(3)} ATP=${step.atpRemaining.toFixed(1)} OAM=${step.oamState}`;
}

export function generateNarrative(observation: AdamObservation): ReasoningNarrative {
  const { query: source, target, steps } = observation;
  const initialDistance = steps[0]?.distanceToTarget ?? 0;
  
  const opening = generateOpening(source, target, initialDistance);
  
  const segments: NarrativeSegment[] = [];
  let prevStep: NavigationStep | null = null;
  
  for (const step of steps) {
    const tone = determineTone(
      step.oamState,
      step.distanceToTarget,
      step.atpRemaining,
      100
    );
    
    segments.push({
      tick: step.tick,
      move: step.move,
      utterance: generateStepUtterance(step, prevStep, target, tone),
      tone,
      internal: generateInternal(step)
    });
    
    prevStep = step;
  }
  
  const finalTone = segments.length > 0 
    ? segments[segments.length - 1].tone 
    : determineTone('UNSTABLE', 1, 0, 100);
  const conclusion = generateConclusion(observation, finalTone);
  
  const fullNarrative = [
    opening,
    '',
    ...segments.map(s => s.utterance),
    '',
    conclusion
  ].join('\n');
  
  return {
    opening,
    segments,
    conclusion,
    fullNarrative
  };
}

export function generateDialogueResponse(
  query: string,
  source: string,
  target: string
): string {
  const { observeNavigation } = require('../diagnostics/adam-observer');
  
  const observation = observeNavigation(source, target, {
    maxDepth: 15,
    atpBudget: 150,
    horizonRadius: 2000
  });
  
  const narrative = generateNarrative(observation);
  
  return `Query: "${query}"\n\n${narrative.fullNarrative}`;
}
