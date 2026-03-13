/**
 * Adam Observer - Diagnostic Harness for Semantic Navigation
 * Watches the organism think and reports each cognitive step
 */

import { 
  SemanticCoordinate, 
  createSemanticCoordinate,
  semanticDistance,
  semanticQuality,
  SEMANTIC_ORIGIN,
  SEMANTIC_IDEAL
} from '../semantic/semantic-cube';
import { 
  SemanticNavigator, 
  SemanticNavigatorConfig,
  SemanticNavigationResult 
} from '../semantic/semantic-navigator';
import { SemanticMoveName, SEMANTIC_MOVES } from '../semantic/semantic-moves';
import { LorenzState } from '../chaos/lorenz-chaos';

export interface NavigationStep {
  tick: number;
  position: SemanticCoordinate;
  move: SemanticMoveName | null;
  atpSpent: number;
  atpRemaining: number;
  distanceToTarget: number;
  quality: number;
  oamState: string;
}

export interface AdamObservation {
  query: string;
  target: string;
  sourceCoord: SemanticCoordinate;
  targetCoord: SemanticCoordinate;
  steps: NavigationStep[];
  result: SemanticNavigationResult;
  totalTicks: number;
  finalQuality: number;
  pathVisualization: string;
}

/**
 * Predefined concept coordinates for testing
 */
export const CONCEPT_ANCHORS: Record<string, SemanticCoordinate> = {
  'truth': createSemanticCoordinate(0.8, 1.0, 0.7),
  'falsehood': createSemanticCoordinate(0.3, 0.1, 0.4),
  'knowledge': createSemanticCoordinate(0.9, 0.9, 0.8),
  'ignorance': createSemanticCoordinate(0.2, 0.3, 0.2),
  'wisdom': createSemanticCoordinate(1.0, 0.9, 1.0),
  'foolishness': createSemanticCoordinate(0.1, 0.2, 0.1),
  
  'governance': createSemanticCoordinate(0.9, 0.85, 0.95),
  'chaos': createSemanticCoordinate(0.2, 0.4, 0.1),
  'order': createSemanticCoordinate(0.95, 0.8, 0.9),
  'law': createSemanticCoordinate(0.85, 0.9, 0.85),
  
  'cause': createSemanticCoordinate(0.7, 0.8, 1.0),
  'effect': createSemanticCoordinate(0.7, 0.8, 0.6),
  'hypothesis': createSemanticCoordinate(0.6, 0.5, 0.7),
  'conclusion': createSemanticCoordinate(0.85, 0.85, 0.9),
  
  'neutral': SEMANTIC_ORIGIN,
  'ideal': SEMANTIC_IDEAL
};

/**
 * Observe Adam navigating from one concept to another
 */
export function observeNavigation(
  sourceQuery: string,
  targetQuery: string,
  config?: Partial<SemanticNavigatorConfig>,
  lorenzState?: LorenzState
): AdamObservation {
  const sourceCoord = CONCEPT_ANCHORS[sourceQuery.toLowerCase()] || SEMANTIC_ORIGIN;
  const targetCoord = CONCEPT_ANCHORS[targetQuery.toLowerCase()] || SEMANTIC_IDEAL;
  
  const navConfig: SemanticNavigatorConfig = {
    maxDepth: config?.maxDepth ?? 25,
    maxBranches: config?.maxBranches ?? 10,
    atpBudget: config?.atpBudget ?? 100,
    horizonRadius: config?.horizonRadius ?? 5000,
    lorenzState: lorenzState ?? { x: 0, y: 0, z: 25, t: 0 as any, alpha: 0 }
  };
  
  const navigator = new SemanticNavigator(navConfig);
  
  const result = navigator.navigate(sourceCoord, targetCoord, 0.15);
  
  const steps: NavigationStep[] = [];
  let currentCoord = sourceCoord;
  let atpRemaining = navConfig.atpBudget;
  
  steps.push({
    tick: 0,
    position: currentCoord,
    move: null,
    atpSpent: 0,
    atpRemaining,
    distanceToTarget: semanticDistance(currentCoord, targetCoord),
    quality: semanticQuality(currentCoord),
    oamState: determineOAM(semanticDistance(currentCoord, targetCoord))
  });
  
  if (result.solution) {
    for (let i = 0; i < result.solution.length; i++) {
      const move = result.solution[i];
      const moveCost = SEMANTIC_MOVES[move].cost;
      atpRemaining -= moveCost;
      currentCoord = result.path[i + 1];
      
      steps.push({
        tick: i + 1,
        position: currentCoord,
        move,
        atpSpent: moveCost,
        atpRemaining,
        distanceToTarget: semanticDistance(currentCoord, targetCoord),
        quality: semanticQuality(currentCoord),
        oamState: determineOAM(semanticDistance(currentCoord, targetCoord))
      });
    }
  }
  
  return {
    query: sourceQuery,
    target: targetQuery,
    sourceCoord,
    targetCoord,
    steps,
    result,
    totalTicks: steps.length - 1,
    finalQuality: semanticQuality(result.finalCoordinate),
    pathVisualization: visualizePath(steps, sourceQuery, targetQuery, navConfig.atpBudget, result)
  };
}

/**
 * Determine OAM state from distance
 */
function determineOAM(distance: number): string {
  if (distance < 0.1) return 'CAPTURED';
  if (distance < 0.3) return 'FLOWING';
  if (distance < 0.6) return 'DRIFTING';
  return 'UNSTABLE';
}

/**
 * Create ASCII visualization of the navigation path
 */
function visualizePath(
  steps: NavigationStep[], 
  source: string, 
  target: string,
  atpBudget: number,
  result: SemanticNavigationResult
): string {
  const lines: string[] = [];
  
  lines.push('╔══════════════════════════════════════════════════════════════════╗');
  lines.push(`║  ADAM NAVIGATION: "${source}" → "${target}"`.padEnd(67) + '║');
  lines.push('╠══════════════════════════════════════════════════════════════════╣');
  lines.push('║  Tick │ Move       │ C     │ T     │ A     │ Dist  │ OAM      ║');
  lines.push('╠══════════════════════════════════════════════════════════════════╣');
  
  for (const step of steps) {
    const tick = step.tick.toString().padStart(4);
    const move = (step.move || 'START').padEnd(10);
    const c = step.position.coherence.toFixed(3).padStart(5);
    const t = step.position.truth.toFixed(3).padStart(5);
    const a = step.position.causality.toFixed(3).padStart(5);
    const dist = step.distanceToTarget.toFixed(3).padStart(5);
    const oam = step.oamState.padEnd(8);
    
    lines.push(`║  ${tick} │ ${move} │ ${c} │ ${t} │ ${a} │ ${dist} │ ${oam} ║`);
  }
  
  lines.push('╠══════════════════════════════════════════════════════════════════╣');
  
  const lastStep = steps[steps.length - 1];
  const status = result.success ? 'REACHED' : result.terminationReason;
  const statusStr = status.substring(0, 16).padEnd(16);
  lines.push(`║  ${statusStr} │ Explored: ${result.statesExplored.toString().padStart(4)} │ ATP: ${result.atpUsed.toFixed(1).padStart(5)}  ║`);
  lines.push('╚══════════════════════════════════════════════════════════════════╝');
  
  return lines.join('\n');
}

/**
 * Run multiple observations and summarize
 */
export function runDiagnosticSuite(): string[] {
  const results: string[] = [];
  
  const tests: [string, string][] = [
    ['neutral', 'truth'],
    ['ignorance', 'knowledge'],
    ['chaos', 'order'],
    ['hypothesis', 'conclusion'],
    ['foolishness', 'wisdom'],
    ['falsehood', 'truth']
  ];
  
  for (const [source, target] of tests) {
    const observation = observeNavigation(source, target);
    results.push(observation.pathVisualization);
    results.push('');
  }
  
  return results;
}
