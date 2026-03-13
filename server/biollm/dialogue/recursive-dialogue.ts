/**
 * RECURSIVE DIALOGUE SYSTEM - TRUE NAVIGATION
 * 
 * Implements "Navigate, don't generate":
 * - First pass: Gene modulation → initial Babel coordinate
 * - Subsequent passes: NAVIGATE through address-indexed cache
 * - No regeneration - only coordinate walking
 * 
 * The key insight from Library of Babel:
 * - All possible responses exist at coordinates
 * - Navigation finds them, generation creates them
 * - Recursive refinement converges to semantic attractors
 */

import { encodeBabelAddress, decodeBabelAddress, BabelAddress, addressSimilarity } from '../topology/babel-address';
import { navigateWithQuery, getCacheStats } from '../topology/address-cache';
import { computeTextEmbedding, cosineSimilarity } from '../language/hybrid-decoder';
import { BioNeuron } from '../core/neuron';
import { computeQueryEmbedding, computeGeneModulation } from '../chromosome/gene-embeddings';

export interface DialoguePass {
  pass: number;
  input: string;
  babelCoord: { u: number; v: number };
  babelAddress: BabelAddress;
  response: string;
  criticScore: number;
  domain: string;
  navigated: boolean;  // true = navigated, false = generated
}

export interface RecursiveDialogueResult {
  query: string;
  finalResponse: string;
  finalAddress: string;
  converged: boolean;
  passCount: number;
  passes: DialoguePass[];
  thoughtChain: string;
  attractor: {
    isAttractor: boolean;
    attractorAddress: string | null;
    orbitSize: number;
  };
  navigationStats: {
    generated: number;
    navigated: number;
  };
}

export interface DialogueOptions {
  maxPasses?: number;
  convergenceThreshold?: number;
  minCriticScore?: number;
  verbose?: boolean;
}

/**
 * Compute Babel coordinates from gene modulation (no generation)
 */
async function computeBabelCoordinates(query: string): Promise<{ u: number; v: number }> {
  const queryEmbed = computeQueryEmbedding(query);
  const neuron = new BioNeuron(query);
  neuron.setQueryEmbedding(queryEmbed);
  
  const { generateFullReasoningTrace } = await import('../core/reasoning-trace');
  const trace = generateFullReasoningTrace(neuron, query);
  
  let sumX = 0, sumY = 0, sumZ = 0, count = 0;
  let mathBias = 0, neuroBias = 0;
  
  for (const phase of trace.phases) {
    for (const activation of phase.activations) {
      for (let geneIdx = 0; geneIdx < activation.geneActivations.length; geneIdx++) {
        const gene = activation.geneActivations[geneIdx];
        if (gene.wasExpressed) {
          const modulation = computeGeneModulation(queryEmbed, geneIdx % 46);
          sumX += gene.chromatinAccessibility * modulation;
          sumY += Math.abs(gene.outputSignal - gene.inputSignal) * modulation;
          sumZ += gene.outputSignal * modulation;
          count++;
        }
      }
    }
  }
  
  // Compute domain biases
  for (let i = 0; i < 15; i++) {
    mathBias += computeGeneModulation(queryEmbed, i);
  }
  for (let i = 15; i < 30; i++) {
    neuroBias += computeGeneModulation(queryEmbed, i);
  }
  mathBias /= 15;
  neuroBias /= 15;
  
  // Stereographic projection
  const avgX = count > 0 ? sumX / count : 0;
  const avgY = count > 0 ? sumY / count : 0;
  const avgZ = count > 0 ? sumZ / count : 0;
  const norm = Math.sqrt(avgX * avgX + avgY * avgY + avgZ * avgZ) || 1;
  const nX = avgX / norm, nY = avgY / norm, nZ = avgZ / norm;
  const z = Math.min(nZ, 0.99);
  
  let u = nX / (1 - z);
  let v = nY / (1 - z);
  
  // Apply domain biases
  u += (mathBias - 1.0) * 1.5;
  v += (neuroBias - 1.0) * 1.5;
  
  return { u, v };
}

/**
 * Score a response based on semantic similarity to query
 */
function computeCriticScore(query: string, response: string): number {
  const queryEmbed = computeTextEmbedding(query);
  const respEmbed = computeTextEmbedding(response);
  const similarity = cosineSimilarity(queryEmbed, respEmbed);
  return Math.max(0, Math.min(1, 0.5 + similarity * 0.5));
}

/**
 * RECURSIVE DIALOGUE: True navigation with convergence detection
 * 
 * Pass 0: Gene modulation → initial coordinate → NAVIGATE to content
 * Pass 1+: Use previous response as context → new coordinate → NAVIGATE
 * 
 * This is true "navigate, don't generate"
 */
export async function recursiveDialogue(
  query: string,
  options: DialogueOptions = {},
  _corpusId?: number
): Promise<RecursiveDialogueResult> {
  
  const {
    maxPasses = 7,
    convergenceThreshold = 0.95,
    minCriticScore = 0.75,
    verbose = true
  } = options;
  
  const passes: DialoguePass[] = [];
  let currentInput = query;
  let previousAddress: BabelAddress | null = null;
  let converged = false;
  let generated = 0, navigated = 0;
  
  const cacheStats = getCacheStats();
  if (cacheStats.totalTemplates === 0) {
    if (verbose) console.log('[DIALOGUE] WARNING: Address cache empty, using hybrid-generate fallback');
  }
  
  for (let pass = 0; pass < maxPasses; pass++) {
    // Compute Babel coordinates from current input
    const coords = await computeBabelCoordinates(currentInput);
    const address = encodeBabelAddress(coords.u, coords.v);
    
    // NAVIGATE: Look up content at this coordinate
    let response: string;
    let domain = 'GENERAL';
    let wasNavigated = false;
    
    if (cacheStats.totalTemplates > 0) {
      // True navigation through address cache
      const lookup = navigateWithQuery(coords.u, coords.v, currentInput);
      
      if (lookup.template) {
        response = lookup.template.text;
        domain = lookup.template.domain;
        wasNavigated = true;
        navigated++;
        
        if (verbose) {
          console.log(`[DIALOGUE] Pass ${pass}: NAVIGATED to [${address.short}] distance=${lookup.distance.toFixed(4)}`);
        }
      } else {
        response = `[No content at coordinate (${coords.u.toFixed(2)}, ${coords.v.toFixed(2)})]`;
        generated++;
      }
    } else {
      // Fallback: HTTP call to hybrid-generate (only if cache is empty)
      try {
        const httpResponse = await fetch('http://localhost:5000/api/biollm/hybrid-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: currentInput })
        });
        const data = await httpResponse.json();
        response = data.response || '[No response]';
        domain = data.domain || 'GENERAL';
        generated++;
      } catch {
        response = '[Navigation failed]';
        generated++;
      }
    }
    
    // Compute CRITIC score
    const criticScore = computeCriticScore(query, response);
    
    // Record this pass
    passes.push({
      pass,
      input: currentInput,
      babelCoord: coords,
      babelAddress: address,
      response,
      criticScore,
      domain,
      navigated: wasNavigated
    });
    
    if (verbose) {
      console.log(`[DIALOGUE] Pass ${pass}: [${address.short}] (u=${coords.u.toFixed(3)}, v=${coords.v.toFixed(3)}) critic=${criticScore.toFixed(3)} ${wasNavigated ? 'NAV' : 'GEN'}`);
    }
    
    // Check for convergence
    if (previousAddress) {
      const similarity = addressSimilarity(address.short, previousAddress.short);
      
      if (address.short === previousAddress.short) {
        converged = true;
        if (verbose) console.log(`[DIALOGUE] CONVERGED (exact) at pass ${pass}: ${address.short}`);
        break;
      }
      
      if (similarity >= convergenceThreshold && pass >= 2) {
        converged = true;
        if (verbose) console.log(`[DIALOGUE] CONVERGED (similarity=${similarity.toFixed(3)}) at pass ${pass}`);
        break;
      }
      
      if (criticScore >= minCriticScore && pass >= 2 && similarity >= 0.8) {
        converged = true;
        if (verbose) console.log(`[DIALOGUE] CONVERGED (high critic + stable) at pass ${pass}`);
        break;
      }
    }
    
    // Prepare next input: ADDRESS + truncated response
    previousAddress = address;
    const responseSummary = response.length > 150 
      ? response.slice(0, 150) + '...'
      : response;
    currentInput = `[${address.short}] ${responseSummary}`;
  }
  
  // Detect attractor type
  const attractor = detectAttractor(passes);
  
  // Build thought chain
  const thoughtChain = passes.map((p, i) => 
    `Pass ${i}: [${p.babelAddress.short}] ${p.navigated ? 'NAV' : 'GEN'} ${p.response.slice(0, 60)}...`
  ).join('\n');
  
  const finalPass = passes[passes.length - 1];
  
  // HEBBIAN LEARNING: Apply after convergence with proper gating
  // Gate: converged=true, CRITIC≥0.75, passes≥2
  if (converged && finalPass.criticScore >= 0.75 && passes.length >= 2) {
    try {
      const { applyConvergenceLearning, getHebbianStatus } = await import('../learning/hebbian-convergence');
      
      // Compute query embedding
      const queryEmbed = computeQueryEmbedding(query);
      
      // Compute gene activations (46 genes) based on modulation
      const geneActivations = new Float32Array(46);
      for (let i = 0; i < 46; i++) {
        geneActivations[i] = computeGeneModulation(queryEmbed, i);
      }
      
      // Build coordinate history
      const coordinateHistory = passes.map(p => ({
        u: p.babelCoord.u,
        v: p.babelCoord.v
      }));
      
      // Apply Hebbian update (Stage 1: final state only)
      const hebbianResult = applyConvergenceLearning({
        query,
        queryEmbedding: queryEmbed,
        geneActivations,
        finalCriticScore: finalPass.criticScore,
        converged,
        passCount: passes.length,
        finalAddress: finalPass.babelAddress.short,
        coordinateHistory
      });
      
      if (hebbianResult.updated && verbose) {
        const status = getHebbianStatus() as { state: { totalUpdates: number } };
        console.log(`[HEBBIAN] UPDATE #${status.state.totalUpdates}: reward=${hebbianResult.reward.toFixed(4)}, genes=${hebbianResult.genesModified}, healthy=${hebbianResult.healthy}`);
      }
    } catch (e) {
      console.error('[HEBBIAN] Learning failed:', e);
    }
  }
  
  return {
    query,
    finalResponse: finalPass.response,
    finalAddress: finalPass.babelAddress.short,
    converged,
    passCount: passes.length,
    passes,
    thoughtChain,
    attractor,
    navigationStats: { generated, navigated }
  };
}

/**
 * SEMANTIC ATTRACTOR DETECTION
 */
export function detectAttractor(passes: DialoguePass[]): {
  isAttractor: boolean;
  attractorAddress: string | null;
  orbitSize: number;
} {
  if (passes.length < 2) {
    return { isAttractor: false, attractorAddress: null, orbitSize: 0 };
  }
  
  const addresses = passes.map(p => p.babelAddress.short);
  const lastTwo = addresses.slice(-2);
  
  // Fixed point
  if (lastTwo[0] === lastTwo[1]) {
    return { isAttractor: true, attractorAddress: lastTwo[0], orbitSize: 1 };
  }
  
  // 2-cycle
  if (addresses.length >= 4) {
    const last4 = addresses.slice(-4);
    if (last4[0] === last4[2] && last4[1] === last4[3]) {
      return { 
        isAttractor: true, 
        attractorAddress: `${last4[0]}|${last4[1]}`,
        orbitSize: 2 
      };
    }
  }
  
  // Near-convergence
  if (addresses.length >= 3) {
    const lastThree = addresses.slice(-3);
    const sim1 = addressSimilarity(lastThree[0], lastThree[1]);
    const sim2 = addressSimilarity(lastThree[1], lastThree[2]);
    
    if (sim1 > 0.9 && sim2 > 0.9) {
      return {
        isAttractor: true,
        attractorAddress: lastThree[2],
        orbitSize: 1
      };
    }
  }
  
  return { isAttractor: false, attractorAddress: null, orbitSize: 0 };
}

/**
 * THOUGHT REFINEMENT SCORE
 */
export function thoughtRefinementScore(passes: DialoguePass[]): number {
  if (passes.length < 2) return 0;
  return passes[passes.length - 1].criticScore - passes[0].criticScore;
}
