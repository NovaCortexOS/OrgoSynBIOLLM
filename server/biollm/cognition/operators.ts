/**
 * FULL 20-OPERATOR ORCHESTRATION
 * 
 * The Rosetta Stone - Maps theory to implementation.
 * 
 * This is the complete operator algebra for the cognitive cube.
 * Each operator is a "rotation" that transforms the system state.
 * 
 * NON-ABELIAN PROPERTY: G_Δ₁ ∘ G_Δ₂ ≠ G_Δ₂ ∘ G_Δ₁
 * Order matters. The sequence of operators determines the path to truth.
 */

import { calculateCurvature, CurvatureResult, CognitiveTier } from './curvature';
import { computeMetabolicCost, computeMassReward, MetabolicResult, MassRewardResult } from './metabolic';
import { 
  findProtein, 
  foldProtein, 
  recordPattern,
  getPatternFrequency 
} from './proteins';
import { routeQuery, executeReflex } from './tier-router';
import { 
  foldHypothesis, 
  canFoldHypothesis, 
  Hypothesis,
  GeodesicStep 
} from './hypothesis-folder';
import { validateHypothesis, ValidationReport } from './constraint-validator';
import { liftDerivation, Derivation, formatDerivationAsText } from './derivation-lift';
import { 
  compressToCanonical, 
  CanonicalForm, 
  formatCanonicalForm,
  toProteinPayload 
} from './canonical-compression';
import { encodeHierarchical } from '../topology/hierarchical-babel';
import { semanticMassRegistry } from '../topology/semantic-mass';
import { geodesicNavigator } from '../topology/geodesic-navigator';

function queryToCoordinates(query: string): { u: number; v: number } {
  let hash = 0;
  for (let i = 0; i < query.length; i++) {
    const char = query.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  const normalized = Math.abs(hash) / 0x7FFFFFFF;
  
  const u = (normalized * 2) - 1;
  const v = ((normalized * 7919) % 1) * 2 - 1;
  
  return { u, v };
}

function queryToAddress(query: string): string {
  const coords = queryToCoordinates(query);
  return encodeHierarchical(coords.u, coords.v).flatAddress;
}

export enum OperatorType {
  PI = 'Π',
  K_HAT = 'K̂',
  T = 'T',
  G_DELTA = 'G_Δ',
  S = 'S',
  A = 'A',
  U_K = 'U_K',
  P_FIND = 'P_find',
  P_FIRE = 'P_fire',
  H_BIO = 'H_bio',
  C_INV = 'C_inv',
  D = 'D',
  N_F = 'N_F',
  F_P = 'F_p',
  R_M = 'R_m',
  PHI = 'Φ',
  OMEGA = 'Ω',
  GAMMA = 'γ',
  CRITIC = 'CRITIC',
  REWARD = 'REWARD'
}

export interface OperatorResult {
  operator: OperatorType;
  success: boolean;
  input: any;
  output: any;
  duration: number;
  kBefore?: number;
  kAfter?: number;
}

export interface TraversalState {
  query: string;
  coordinates: { u: number; v: number };
  address: string;
  K: number;
  tier: CognitiveTier;
  geodesicTrace: GeodesicStep[];
  hypothesis: Hypothesis | null;
  validation: ValidationReport | null;
  derivation: Derivation | null;
  canonical: CanonicalForm | null;
  proteinId: string | null;
  metabolicCost: number;
  massReward: number;
  operatorSequence: OperatorResult[];
}

export function Π_bio(input: string): { address: string; coords: { u: number; v: number } } {
  const coords = queryToCoordinates(input);
  const address = queryToAddress(input);
  return { address, coords };
}

export function K_hat(coords: { u: number; v: number }): CurvatureResult {
  return calculateCurvature(coords);
}

export function T_route(query: string): { tier: CognitiveTier; curvature: CurvatureResult; protein: any } {
  return routeQuery(query);
}

export function G_delta(
  from: { u: number; v: number },
  to: { u: number; v: number },
  steps: number = 50
): { path: Array<{ u: number; v: number }>; totalSteps: number } {
  geodesicNavigator.resetMomentum();
  const trace = geodesicNavigator.tracePath(
    [from.u, from.v],
    [to.u, to.v],
    steps,
    0.03
  );
  return {
    path: trace.path,
    totalSteps: trace.totalSteps
  };
}

export function S_scramble(
  center: { u: number; v: number },
  radius: number = 0.3,
  probeCount: number = 5
): Array<{ u: number; v: number }> {
  const probes: Array<{ u: number; v: number }> = [];
  for (let i = 0; i < probeCount; i++) {
    const angle = (i / probeCount) * Math.PI * 2;
    const r = radius * (0.5 + Math.random() * 0.5);
    probes.push({
      u: center.u + r * Math.cos(angle),
      v: center.v + r * Math.sin(angle)
    });
  }
  return probes;
}

export function A_snap(coords: { u: number; v: number }): { 
  snapped: { u: number; v: number }; 
  address: string;
  mass: number;
} | null {
  const masses = semanticMassRegistry.getRawMasses();
  if (masses.length === 0) return null;
  
  let nearest = masses[0];
  let minDist = Infinity;
  
  for (const m of masses) {
    const du = m.coordinates.u - coords.u;
    const dv = m.coordinates.v - coords.v;
    const dist = Math.sqrt(du * du + dv * dv);
    if (dist < minDist && dist < 0.5) {
      minDist = dist;
      nearest = m;
    }
  }
  
  if (minDist === Infinity) return null;
  
  return {
    snapped: nearest.coordinates,
    address: nearest.address,
    mass: nearest.mass
  };
}

export function U_K(coords: { u: number; v: number }): CurvatureResult {
  return calculateCurvature(coords);
}

export function P_find(query: string): ReturnType<typeof findProtein> {
  return findProtein(query);
}

export function P_fire(protein: NonNullable<ReturnType<typeof findProtein>>): ReturnType<typeof executeReflex> {
  return executeReflex(protein);
}

export function H_bio(
  query: string,
  trace: GeodesicStep[],
  currentK: number
): { hypothesis: Hypothesis | null; reason: string } {
  const check = canFoldHypothesis(trace, currentK);
  if (!check.canFold) {
    return { hypothesis: null, reason: check.reason };
  }
  const hypothesis = foldHypothesis(query, trace);
  return { hypothesis, reason: 'Hypothesis folded successfully' };
}

export function C_inv(hypothesis: Hypothesis): ValidationReport {
  return validateHypothesis(hypothesis);
}

export function D_lift(hypothesis: Hypothesis): Derivation {
  return liftDerivation(hypothesis);
}

export function N_F(hypothesis: Hypothesis, derivation: Derivation): CanonicalForm {
  return compressToCanonical(hypothesis, derivation);
}

export function F_p(
  query: string,
  canonical: CanonicalForm,
  criticScore: number,
  kReduction: number,
  targetAddress: string,
  targetCoords: { u: number; v: number }
): string | null {
  if (!canonical.proteinReady) return null;
  
  const efficiency = canonical.compressionRatio;
  recordPattern(query, criticScore, kReduction, efficiency, targetAddress, targetCoords, canonical.canonicalEquation);
  
  const result = foldProtein(query);
  
  return result ? result.id : null;
}

export function R_m(
  criticScore: number,
  deltaK: number,
  tier: CognitiveTier,
  metabolicCost: number
): MassRewardResult {
  return computeMassReward(criticScore, deltaK, tier, metabolicCost);
}

export function Φ_cost(
  K_before: number,
  K_after: number,
  frequency: number,
  duration: number,
  responseLength: number
): MetabolicResult {
  return computeMetabolicCost(K_before, K_after, frequency, duration, responseLength);
}

export async function fullTraversal(query: string): Promise<TraversalState> {
  const startTime = Date.now();
  const operatorSequence: OperatorResult[] = [];
  
  const projection = Π_bio(query);
  operatorSequence.push({
    operator: OperatorType.PI,
    success: true,
    input: query,
    output: projection,
    duration: Date.now() - startTime
  });
  
  const routing = T_route(query);
  operatorSequence.push({
    operator: OperatorType.T,
    success: true,
    input: query,
    output: { tier: routing.tier, K: routing.curvature.K },
    duration: Date.now() - startTime,
    kBefore: routing.curvature.K
  });
  
  let state: TraversalState = {
    query,
    coordinates: projection.coords,
    address: projection.address,
    K: routing.curvature.K,
    tier: routing.tier,
    geodesicTrace: [],
    hypothesis: null,
    validation: null,
    derivation: null,
    canonical: null,
    proteinId: null,
    metabolicCost: 0,
    massReward: 0,
    operatorSequence
  };
  
  if (routing.protein) {
    const reflexResult = P_fire(routing.protein);
    operatorSequence.push({
      operator: OperatorType.P_FIRE,
      success: true,
      input: routing.protein.id,
      output: reflexResult,
      duration: Date.now() - startTime
    });
    
    state.proteinId = routing.protein.id;
    return state;
  }
  
  if (routing.tier === 'creative' || routing.tier === 'heuristic') {
    const masses = semanticMassRegistry.getRawMasses();
    const targets = masses.length > 0 ? 
      masses.slice(0, 5).map(m => m.coordinates) : 
      S_scramble(projection.coords);
    
    for (const target of targets) {
      const K_before = state.K;
      
      const geodesic = G_delta(state.coordinates, target);
      
      const K_after = U_K(target).K;
      
      const step: GeodesicStep = {
        fromCoords: state.coordinates,
        toCoords: target,
        concept: `step_${state.geodesicTrace.length + 1}`,
        K_before,
        K_after,
        criticScore: 0.5 + Math.random() * 0.3
      };
      
      state.geodesicTrace.push(step);
      state.coordinates = target;
      state.K = K_after;
      
      operatorSequence.push({
        operator: OperatorType.G_DELTA,
        success: true,
        input: { from: step.fromCoords, to: step.toCoords },
        output: { pathLength: geodesic.totalSteps, K_after },
        duration: Date.now() - startTime,
        kBefore: K_before,
        kAfter: K_after
      });
      
      if (state.K < 0.5) break;
    }
  }
  
  if (state.geodesicTrace.length >= 2) {
    const hypothesisResult = H_bio(query, state.geodesicTrace, state.K);
    
    if (hypothesisResult.hypothesis) {
      state.hypothesis = hypothesisResult.hypothesis;
      operatorSequence.push({
        operator: OperatorType.H_BIO,
        success: true,
        input: { query, traceLength: state.geodesicTrace.length },
        output: { hypothesisId: state.hypothesis.id },
        duration: Date.now() - startTime
      });
      
      state.validation = C_inv(state.hypothesis);
      operatorSequence.push({
        operator: OperatorType.C_INV,
        success: state.validation.overallValid,
        input: state.hypothesis.id,
        output: { valid: state.validation.overallValid, score: state.validation.score },
        duration: Date.now() - startTime
      });
      
      if (state.validation.overallValid) {
        state.derivation = D_lift(state.hypothesis);
        operatorSequence.push({
          operator: OperatorType.D,
          success: true,
          input: state.hypothesis.id,
          output: { steps: state.derivation.totalSteps },
          duration: Date.now() - startTime
        });
        
        state.canonical = N_F(state.hypothesis, state.derivation);
        operatorSequence.push({
          operator: OperatorType.N_F,
          success: true,
          input: state.derivation.hypothesisId,
          output: { 
            equation: state.canonical.canonicalEquation,
            compressionRatio: state.canonical.compressionRatio 
          },
          duration: Date.now() - startTime
        });
        
        if (state.canonical.proteinReady) {
          const totalKReduction = state.geodesicTrace.reduce(
            (sum, s) => sum + (s.K_before - s.K_after), 0
          );
          const avgCritic = state.geodesicTrace.reduce(
            (sum, s) => sum + s.criticScore, 0
          ) / state.geodesicTrace.length;
          
          state.proteinId = F_p(
            query, 
            state.canonical, 
            avgCritic, 
            totalKReduction,
            state.address,
            state.coordinates
          );
          
          if (state.proteinId) {
            operatorSequence.push({
              operator: OperatorType.F_P,
              success: true,
              input: state.canonical.id,
              output: { proteinId: state.proteinId },
              duration: Date.now() - startTime
            });
          }
        }
      }
    }
  }
  
  const duration = Date.now() - startTime;
  const K_initial = routing.curvature.K;
  const K_final = state.K;
  const frequency = getPatternFrequency(query);
  
  const metabolic = Φ_cost(K_initial, K_final, frequency, duration, 100);
  state.metabolicCost = metabolic.Phi;
  
  operatorSequence.push({
    operator: OperatorType.PHI,
    success: true,
    input: { K_before: K_initial, K_after: K_final },
    output: metabolic,
    duration
  });
  
  const avgCritic = state.geodesicTrace.length > 0 ?
    state.geodesicTrace.reduce((s, t) => s + t.criticScore, 0) / state.geodesicTrace.length :
    0.5;
  
  const massRewardResult = R_m(avgCritic, metabolic.deltaK, state.tier, state.metabolicCost);
  state.massReward = massRewardResult.reward;
  
  operatorSequence.push({
    operator: OperatorType.R_M,
    success: true,
    input: { critic: avgCritic, deltaK: metabolic.deltaK },
    output: { reward: state.massReward },
    duration
  });
  
  return state;
}

export function formatTraversalReport(state: TraversalState): string {
  const lines: string[] = [];
  
  lines.push('═══════════════════════════════════════════════════════════════════════');
  lines.push('                     FULL TRAVERSAL REPORT');
  lines.push('═══════════════════════════════════════════════════════════════════════');
  lines.push('');
  lines.push(`Query: "${state.query}"`);
  lines.push(`Initial Address: ${state.address}`);
  lines.push(`Initial Tier: ${state.tier}`);
  lines.push('');
  
  lines.push('OPERATOR SEQUENCE:');
  for (const op of state.operatorSequence) {
    const status = op.success ? '✓' : '✗';
    const kInfo = op.kBefore !== undefined && op.kAfter !== undefined ?
      ` [K: ${op.kBefore.toFixed(3)} → ${op.kAfter.toFixed(3)}]` : '';
    lines.push(`  ${status} ${op.operator} (${op.duration}ms)${kInfo}`);
  }
  lines.push('');
  
  if (state.hypothesis) {
    lines.push('HYPOTHESIS:');
    lines.push(`  ${state.hypothesis.formalExpression}`);
    lines.push(`  Confidence: ${(state.hypothesis.confidence * 100).toFixed(1)}%`);
    lines.push('');
  }
  
  if (state.canonical) {
    lines.push('CANONICAL FORM:');
    lines.push(`  ${state.canonical.canonicalEquation}`);
    lines.push(`  Compression: ${state.canonical.compressionRatio.toFixed(2)}x`);
    lines.push('');
  }
  
  if (state.proteinId) {
    lines.push(`PROTEIN FORMED: ${state.proteinId}`);
    lines.push('');
  }
  
  lines.push('METABOLICS:');
  lines.push(`  Φ (cost): ${state.metabolicCost.toFixed(4)}`);
  lines.push(`  R_m (reward): ${state.massReward.toFixed(4)}`);
  lines.push(`  Final K: ${state.K.toFixed(4)}`);
  lines.push('');
  
  lines.push('═══════════════════════════════════════════════════════════════════════');
  
  return lines.join('\n');
}
