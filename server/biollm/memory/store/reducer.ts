import type { BioMemoryState, RepulsiveMass, ViolationRecord } from '../types/state';
import type { BioMemoryEvent } from '../types/events';
import { MEMORY_CONSTANTS } from '../constants';

function pushBounded<T>(array: T[], item: T, max: number): T[] {
  const newArray = [...array, item];
  while (newArray.length > max) {
    newArray.shift();
  }
  return newArray;
}

export function bioMemoryReducer(
  state: BioMemoryState,
  event: BioMemoryEvent
): BioMemoryState {
  const newState = { ...state, updatedAt: Date.now() };
  
  switch (event.type) {
    case 'EPISODE_START':
      return {
        ...newState,
        events: pushBounded(state.events, event, MEMORY_CONSTANTS.MAX_EVENTS)
      };
      
    case 'TRAJECTORY_PROPOSED':
      return {
        ...newState,
        events: pushBounded(state.events, event, MEMORY_CONSTANTS.MAX_EVENTS)
      };
      
    case 'VETO_ISSUED':
      return {
        ...newState,
        events: pushBounded(state.events, event, MEMORY_CONSTANTS.MAX_EVENTS)
      };
      
    case 'REPULSIVE_MASS_ADDED': {
      const newMass: RepulsiveMass = {
        id: `RM-${event.episodeId}-${Date.now()}`,
        coordinates: event.coords,
        magnitude: event.magnitude,
        decayPerStep: 0.02,
        remainingSteps: 50,
        episodeId: event.episodeId
      };
      
      return {
        ...newState,
        events: pushBounded(state.events, event, MEMORY_CONSTANTS.MAX_EVENTS),
        repulsiveMasses: pushBounded(
          state.repulsiveMasses, 
          newMass, 
          MEMORY_CONSTANTS.MAX_REPULSIVE_MASSES
        )
      };
    }
      
    case 'CONSTITUTIONAL_VIOLATION': {
      const violation: ViolationRecord = {
        episodeId: event.episodeId,
        invariant: event.invariant,
        timestamp: event.timestamp,
        severity: 'VIOLATION'
      };
      
      return {
        ...newState,
        events: pushBounded(state.events, event, MEMORY_CONSTANTS.MAX_EVENTS),
        violations: pushBounded(
          state.violations, 
          violation, 
          MEMORY_CONSTANTS.MAX_VIOLATIONS
        )
      };
    }
      
    case 'EPISODE_COMPLETE':
      return {
        ...newState,
        events: pushBounded(state.events, event, MEMORY_CONSTANTS.MAX_EVENTS)
      };
      
    default:
      return state;
  }
}

export { pushBounded };
