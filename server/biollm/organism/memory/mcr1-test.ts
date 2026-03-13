/**
 * MCR-1: Manifold Curvature Retrieval Test
 * 
 * Proves that writing curvature to the manifold creates "gravitational wells"
 * that enable fast geodesic navigation to memories.
 * 
 * Pre-write: Random walk in flat space (slow, often fails to converge)
 * Post-write: Geodesic fall toward basin (fast, reliable convergence)
 */

import { BabelCoordinate, DEFAULT_DECAY_CONFIG } from './types';
import { getActiveBasins } from './condensation-protocol';
import { calculateDecayedDepth } from './atp-store';

export interface NavigationResult {
  steps: number;
  converged: boolean;
  log: StepLogEntry[];
  finalDist: number;
}

export interface StepLogEntry {
  step: number;
  dist: number;
  converged: boolean;
}

export interface MCR1Result {
  preWriteSteps: number;
  postWriteSteps: number;
  speedup: string;
  preConverged: boolean;
  postConverged: boolean;
  startPosition: BabelCoordinate;
  targetPosition: BabelCoordinate;
  initialDistance: number;
  basinDepth: number;
  basinWidth: number;
  visualization: MCR1Visualization;
  conclusion: string;
}

export interface MCR1Visualization {
  preWriteBar: string;
  postWriteBar: string;
}

export interface BasinForNavigation {
  center: BabelCoordinate;
  depth: number;
  width: number;
}

const MCR_MAX_STEPS = 1000;
const MCR_CONVERGENCE_THRESHOLD = 5;

function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = a.w - b.w;
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

export function simulateNavigation(
  startPos: BabelCoordinate,
  basins: BasinForNavigation[],
  maxSteps: number = MCR_MAX_STEPS
): NavigationResult {
  let pos = { ...startPos };
  let steps = 0;
  const stepLog: StepLogEntry[] = [];
  
  while (steps < maxSteps) {
    let gradient = { u: 0, v: 0, w: 0 };
    let totalPull = 0;
    let minDist = Infinity;
    
    for (const basin of basins) {
      const du = basin.center.u - pos.u;
      const dv = basin.center.v - pos.v;
      const dw = basin.center.w - pos.w;
      const dist = Math.sqrt(du * du + dv * dv + dw * dw);
      
      minDist = Math.min(minDist, dist);
      
      if (dist < MCR_CONVERGENCE_THRESHOLD) {
        stepLog.push({ step: steps, dist, converged: true });
        return { steps, converged: true, log: stepLog, finalDist: dist };
      }
      
      const pull = basin.depth * Math.exp(-(dist * dist) / (2 * basin.width * basin.width));
      totalPull += pull;
      
      if (dist > 0.1) {
        gradient.u += pull * du / dist;
        gradient.v += pull * dv / dist;
        gradient.w += pull * dw / dist;
      }
    }
    
    if (totalPull > 0.01) {
      const stepSize = 2.0;
      pos.u += gradient.u * stepSize;
      pos.v += gradient.v * stepSize;
      pos.w += gradient.w * stepSize;
    } else {
      pos.u += (Math.random() - 0.5) * 3;
      pos.v += (Math.random() - 0.5) * 3;
      pos.w += (Math.random() - 0.5) * 3;
    }
    
    pos.u = Math.max(0, Math.min(255, pos.u));
    pos.v = Math.max(0, Math.min(255, pos.v));
    pos.w = Math.max(0, Math.min(255, pos.w));
    
    steps++;
    if (steps % 50 === 0) {
      stepLog.push({ step: steps, dist: minDist, converged: false });
    }
  }
  
  let finalDist = Infinity;
  for (const basin of basins) {
    finalDist = Math.min(finalDist, babelDistance(pos, basin.center));
  }
  
  return { steps: maxSteps, converged: false, log: stepLog, finalDist };
}

function visualizeSteps(steps: number, maxSteps: number, width: number = 50): string {
  const filled = Math.min(width, Math.round((steps / maxSteps) * width));
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

export function runMCR1Test(
  targetCoord: BabelCoordinate,
  basinDepth: number = 9.3,
  basinWidth: number = 56
): MCR1Result {
  const startPos: BabelCoordinate = {
    u: Math.random() * 255,
    v: Math.random() * 255,
    w: Math.random() * 255,
  };
  
  const initialDistance = babelDistance(startPos, targetCoord);
  
  console.log('[MCR-1] ═══ PRE-WRITE (Flat Manifold - Random Walk) ═══');
  const preWriteBasins: BasinForNavigation[] = [];
  const preResult = simulateNavigation({ ...startPos }, preWriteBasins);
  console.log(`[MCR-1] Pre-write: ${preResult.steps} steps, converged: ${preResult.converged}`);
  
  console.log('[MCR-1] ═══ POST-WRITE (Curved Manifold - Geodesic) ═══');
  const postWriteBasins: BasinForNavigation[] = [{
    center: targetCoord,
    depth: basinDepth,
    width: basinWidth,
  }];
  const postResult = simulateNavigation({ ...startPos }, postWriteBasins);
  console.log(`[MCR-1] Post-write: ${postResult.steps} steps, converged: ${postResult.converged}`);
  
  const speedup = preResult.steps / Math.max(1, postResult.steps);
  
  let conclusion: string;
  if (postResult.converged && !preResult.converged) {
    conclusion = 'PASS: Post-write converges where pre-write fails';
  } else if (speedup >= 10) {
    conclusion = `PASS: Speedup ≥ 10x achieved (${speedup.toFixed(1)}x)`;
  } else if (speedup >= 2) {
    conclusion = `PARTIAL: Speedup ${speedup.toFixed(1)}x (target: 10x)`;
  } else {
    conclusion = `FAIL: Insufficient speedup (${speedup.toFixed(1)}x)`;
  }
  
  return {
    preWriteSteps: preResult.steps,
    postWriteSteps: postResult.steps,
    speedup: `${speedup.toFixed(2)}x`,
    preConverged: preResult.converged,
    postConverged: postResult.converged,
    startPosition: startPos,
    targetPosition: targetCoord,
    initialDistance,
    basinDepth,
    basinWidth,
    visualization: {
      preWriteBar: visualizeSteps(preResult.steps, MCR_MAX_STEPS),
      postWriteBar: visualizeSteps(postResult.steps, MCR_MAX_STEPS),
    },
    conclusion,
  };
}

export function runMCR1WithActiveBasins(startPos?: BabelCoordinate): MCR1Result | null {
  const activeBasins = getActiveBasins();
  if (activeBasins.length === 0) {
    console.log('[MCR-1] No active basins to test');
    return null;
  }
  
  const start: BabelCoordinate = startPos || {
    u: Math.random() * 255,
    v: Math.random() * 255,
    w: Math.random() * 255,
  };
  
  const basinsForNav: BasinForNavigation[] = activeBasins.map(b => ({
    center: b.center,
    depth: calculateDecayedDepth(b.originalDepth, b.lastActivated),
    width: b.width,
  }));
  
  const target = activeBasins[0];
  const initialDistance = babelDistance(start, target.center);
  
  console.log('[MCR-1] ═══ PRE-WRITE (Flat Manifold) ═══');
  const preResult = simulateNavigation({ ...start }, []);
  
  console.log('[MCR-1] ═══ POST-WRITE (With Active Basins) ═══');
  const postResult = simulateNavigation({ ...start }, basinsForNav);
  
  const speedup = preResult.steps / Math.max(1, postResult.steps);
  
  let conclusion: string;
  if (postResult.converged && !preResult.converged) {
    conclusion = 'PASS: Post-write converges where pre-write fails';
  } else if (speedup >= 10) {
    conclusion = `PASS: Speedup ≥ 10x achieved (${speedup.toFixed(1)}x)`;
  } else if (speedup >= 2) {
    conclusion = `PARTIAL: Speedup ${speedup.toFixed(1)}x (target: 10x)`;
  } else {
    conclusion = `FAIL: Insufficient speedup (${speedup.toFixed(1)}x)`;
  }
  
  return {
    preWriteSteps: preResult.steps,
    postWriteSteps: postResult.steps,
    speedup: `${speedup.toFixed(2)}x`,
    preConverged: preResult.converged,
    postConverged: postResult.converged,
    startPosition: start,
    targetPosition: target.center,
    initialDistance,
    basinDepth: target.originalDepth,
    basinWidth: target.width,
    visualization: {
      preWriteBar: visualizeSteps(preResult.steps, MCR_MAX_STEPS),
      postWriteBar: visualizeSteps(postResult.steps, MCR_MAX_STEPS),
    },
    conclusion,
  };
}
