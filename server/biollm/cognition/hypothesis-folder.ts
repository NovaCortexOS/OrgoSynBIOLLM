/**
 * H_bio: Hypothesis Folding Operator
 * 
 * Transforms manifold traversal (multiple geodesic steps) into formal hypothesis.
 * 
 * Mathematical definition:
 *   H_bio: M → F
 *   
 * Where:
 *   M = Manifold region with accumulated geodesic trace
 *   F = Formal hypothesis structure
 *   
 * Trigger: K drops below stability threshold after creative exploration
 * 
 * Example (MGD):
 *   Input: [RAR/RXR step, PPARγ step, lipid step, keratinization step]
 *   Output: MGD = f(RAR↓, PPARγ↓, Lipid↓, Keratin↑)
 */

export interface GeodesicStep {
  fromCoords: { u: number; v: number };
  toCoords: { u: number; v: number };
  concept: string;
  K_before: number;
  K_after: number;
  criticScore: number;
}

export interface Hypothesis {
  id: string;
  signature: string;
  foldedAt: Date;
  
  inputQuery: string;
  geodesicTrace: GeodesicStep[];
  
  formalExpression: string;
  variables: HypothesisVariable[];
  relationships: HypothesisRelationship[];
  
  totalKReduction: number;
  avgCriticScore: number;
  confidence: number;
  
  validated: boolean;
  proteinId: string | null;
}

export interface HypothesisVariable {
  name: string;
  direction: 'up' | 'down' | 'neutral';
  magnitude: number;
  source: string;
}

export interface HypothesisRelationship {
  from: string;
  to: string;
  type: 'causes' | 'inhibits' | 'modulates' | 'correlates';
  weight: number;
}

const FOLDING_THRESHOLDS = {
  minKReduction: 0.3,
  minGeodesicSteps: 2,
  minAvgCritic: 0.4,
  stabilityK: 0.5
};

const hypothesisRegistry: Map<string, Hypothesis> = new Map();

function generateHypothesisId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 6);
  return `H_${timestamp}_${random}`;
}

function computeSignature(trace: GeodesicStep[]): string {
  const conceptChain = trace.map(s => s.concept).join('→');
  let hash = 0;
  for (let i = 0; i < conceptChain.length; i++) {
    const char = conceptChain.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

function extractVariables(trace: GeodesicStep[]): HypothesisVariable[] {
  const variables: HypothesisVariable[] = [];
  
  for (const step of trace) {
    const kDelta = step.K_before - step.K_after;
    const direction: 'up' | 'down' | 'neutral' = 
      kDelta > 0.1 ? 'down' : kDelta < -0.1 ? 'up' : 'neutral';
    
    variables.push({
      name: step.concept,
      direction,
      magnitude: Math.abs(kDelta),
      source: `geodesic_step_${step.fromCoords.u.toFixed(2)}_${step.fromCoords.v.toFixed(2)}`
    });
  }
  
  return variables;
}

function extractRelationships(trace: GeodesicStep[]): HypothesisRelationship[] {
  const relationships: HypothesisRelationship[] = [];
  
  for (let i = 0; i < trace.length - 1; i++) {
    const current = trace[i];
    const next = trace[i + 1];
    
    const kChange = current.K_after - next.K_before;
    const type: HypothesisRelationship['type'] = 
      kChange < -0.1 ? 'causes' :
      kChange > 0.1 ? 'inhibits' : 'modulates';
    
    relationships.push({
      from: current.concept,
      to: next.concept,
      type,
      weight: Math.abs(kChange) + (current.criticScore + next.criticScore) / 2
    });
  }
  
  return relationships;
}

function buildFormalExpression(
  query: string,
  variables: HypothesisVariable[],
  relationships: HypothesisRelationship[]
): string {
  const queryTerm = query.split(' ').slice(0, 3).join('_').toUpperCase();
  
  const varTerms = variables.map(v => {
    const arrow = v.direction === 'up' ? '↑' : v.direction === 'down' ? '↓' : '';
    return `${v.name}${arrow}`;
  });
  
  if (varTerms.length === 0) {
    return `${queryTerm} = ∅`;
  }
  
  return `${queryTerm} = f(${varTerms.join(', ')})`;
}

export function canFoldHypothesis(
  trace: GeodesicStep[],
  currentK: number
): { canFold: boolean; reason: string } {
  if (trace.length < FOLDING_THRESHOLDS.minGeodesicSteps) {
    return { 
      canFold: false, 
      reason: `Insufficient geodesic steps: ${trace.length} < ${FOLDING_THRESHOLDS.minGeodesicSteps}` 
    };
  }
  
  const totalKReduction = trace.reduce((sum, s) => sum + (s.K_before - s.K_after), 0);
  if (totalKReduction < FOLDING_THRESHOLDS.minKReduction) {
    return { 
      canFold: false, 
      reason: `Insufficient K reduction: ${totalKReduction.toFixed(3)} < ${FOLDING_THRESHOLDS.minKReduction}` 
    };
  }
  
  const avgCritic = trace.reduce((sum, s) => sum + s.criticScore, 0) / trace.length;
  if (avgCritic < FOLDING_THRESHOLDS.minAvgCritic) {
    return { 
      canFold: false, 
      reason: `Low critic score: ${avgCritic.toFixed(3)} < ${FOLDING_THRESHOLDS.minAvgCritic}` 
    };
  }
  
  if (currentK > FOLDING_THRESHOLDS.stabilityK) {
    return { 
      canFold: false, 
      reason: `K not stabilized: ${currentK.toFixed(3)} > ${FOLDING_THRESHOLDS.stabilityK}` 
    };
  }
  
  return { canFold: true, reason: 'All criteria met' };
}

export function foldHypothesis(
  inputQuery: string,
  trace: GeodesicStep[]
): Hypothesis {
  const id = generateHypothesisId();
  const signature = computeSignature(trace);
  
  const variables = extractVariables(trace);
  const relationships = extractRelationships(trace);
  const formalExpression = buildFormalExpression(inputQuery, variables, relationships);
  
  const totalKReduction = trace.reduce((sum, s) => sum + (s.K_before - s.K_after), 0);
  const avgCriticScore = trace.reduce((sum, s) => sum + s.criticScore, 0) / trace.length;
  
  const confidence = Math.min(1, (totalKReduction * avgCriticScore * trace.length) / 5);
  
  const hypothesis: Hypothesis = {
    id,
    signature,
    foldedAt: new Date(),
    inputQuery,
    geodesicTrace: trace,
    formalExpression,
    variables,
    relationships,
    totalKReduction,
    avgCriticScore,
    confidence,
    validated: false,
    proteinId: null
  };
  
  hypothesisRegistry.set(id, hypothesis);
  
  return hypothesis;
}

export function getHypothesis(id: string): Hypothesis | undefined {
  return hypothesisRegistry.get(id);
}

export function getAllHypotheses(): Hypothesis[] {
  return Array.from(hypothesisRegistry.values());
}

export function markHypothesisValidated(id: string, proteinId: string): boolean {
  const hypothesis = hypothesisRegistry.get(id);
  if (!hypothesis) return false;
  
  hypothesis.validated = true;
  hypothesis.proteinId = proteinId;
  return true;
}

export function clearHypotheses(): void {
  hypothesisRegistry.clear();
}
