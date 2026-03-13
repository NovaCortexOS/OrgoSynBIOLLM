/**
 * BioLLM Dialogue Evaluator
 * 
 * Fitness function for evolving neurons that can engage in dialogic loops.
 * Implements the recursive cognition pattern: Prompt → Reflection → Clarification → Synthesis
 */

import { BioNeuron } from '../core/neuron';
import { tokenizer, CharTokenizer } from './tokenizer';
import { generateFullReasoningTrace } from '../core/reasoning-trace';
import { phaseDecoder, PhaseActivation } from './phase-decoder';

export interface DialogueTurn {
  role: 'human' | 'ai';
  content: string;
  turnFunction?: 'PROMPT' | 'REFLECTION' | 'CHALLENGE' | 'CLARIFICATION' | 'SYNTHESIS' | 'AUDIT';
}

export interface DialogueSession {
  turns: DialogueTurn[];
  arcType?: string;
  insightEmerged?: boolean;
  insightTurn?: number;
}

/**
 * Create a dialogue evaluator for training
 * Measures how well the neuron can predict/generate responses
 */
export function createDialogueEvaluator(
  dialogueSessions: DialogueSession[],
  contextWindow: number = 128,
  outputWindow: number = 64
): (network: BioNeuron) => Promise<number> {
  
  return async (network: BioNeuron): Promise<number> => {
    let totalScore = 0;
    let pairCount = 0;
    
    for (const session of dialogueSessions) {
      // Process consecutive turn pairs
      for (let i = 0; i < session.turns.length - 1; i++) {
        const prompt = session.turns[i];
        const response = session.turns[i + 1];
        
        // Only train on human→ai or ai→human patterns
        if (prompt.role === response.role) continue;
        
        // Encode prompt as input
        const promptTokens = tokenizer.encode(prompt.content.slice(0, contextWindow * 2));
        const input = tokenizer.toFloat32Array(promptTokens, contextWindow);
        
        // Get network output
        const output = network.forward(input);
        
        // Encode expected response for comparison
        const responseTokens = tokenizer.encode(response.content.slice(0, outputWindow * 2));
        const expected = tokenizer.toFloat32Array(responseTokens, outputWindow);
        
        // Calculate similarity score
        const score = calculateResponseScore(output, expected, outputWindow);
        totalScore += score;
        pairCount++;
      }
    }
    
    return pairCount > 0 ? totalScore / pairCount : 0;
  };
}

/**
 * Calculate how well the network output matches expected response
 * Uses multiple metrics:
 * 1. Pattern correlation
 * 2. Rhythm similarity (response length/complexity)
 * 3. Semantic coherence (based on token distribution)
 */
function calculateResponseScore(
  output: Float32Array,
  expected: Float32Array,
  windowSize: number
): number {
  let patternScore = 0;
  let rhythmScore = 0;
  let coherenceScore = 0;
  
  // 1. Pattern correlation (cosine similarity)
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  const compareLen = Math.min(output.length, expected.length, windowSize);
  for (let i = 0; i < compareLen; i++) {
    dotProduct += output[i] * expected[i];
    normA += output[i] * output[i];
    normB += expected[i] * expected[i];
  }
  
  if (normA > 0 && normB > 0) {
    patternScore = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
  
  // 2. Rhythm similarity (energy distribution)
  let outputEnergy = 0;
  let expectedEnergy = 0;
  for (let i = 0; i < compareLen; i++) {
    outputEnergy += Math.abs(output[i]);
    expectedEnergy += Math.abs(expected[i]);
  }
  
  if (expectedEnergy > 0) {
    const ratio = outputEnergy / expectedEnergy;
    // Penalize too short or too long responses
    rhythmScore = Math.exp(-Math.abs(Math.log(ratio + 0.01)));
  }
  
  // 3. Coherence: penalize erratic outputs
  let outputVariance = 0;
  const outputMean = outputEnergy / compareLen;
  for (let i = 0; i < compareLen; i++) {
    outputVariance += (output[i] - outputMean) ** 2;
  }
  outputVariance /= compareLen;
  
  // Moderate variance is good (not too flat, not too chaotic)
  coherenceScore = Math.exp(-Math.abs(outputVariance - 0.1) * 5);
  
  // Weighted combination
  const finalScore = 0.5 * patternScore + 0.3 * rhythmScore + 0.2 * coherenceScore;
  
  // Return normalized score (higher is better)
  return Math.max(-1, Math.min(1, finalScore));
}

/**
 * Recursive dialogue fitness: measures multi-turn coherence
 * The neuron must maintain context across turns
 */
export function createRecursiveDialogueEvaluator(
  dialogueSessions: DialogueSession[],
  recursionDepth: number = 3
): (network: BioNeuron) => Promise<number> {
  
  return async (network: BioNeuron): Promise<number> => {
    let totalScore = 0;
    let windowCount = 0;
    
    for (const session of dialogueSessions) {
      if (session.turns.length < recursionDepth * 2) continue;
      
      // Sliding window over conversation
      for (let start = 0; start + recursionDepth * 2 <= session.turns.length; start += 2) {
        let contextAccumulator = new Float32Array(128);
        let turnScores: number[] = [];
        
        for (let depth = 0; depth < recursionDepth; depth++) {
          const turnIdx = start + depth * 2;
          const prompt = session.turns[turnIdx];
          const response = session.turns[turnIdx + 1];
          
          if (!prompt || !response) break;
          
          // Build input: context + current prompt
          const promptTokens = tokenizer.encode(prompt.content.slice(0, 64));
          const promptArr = tokenizer.toFloat32Array(promptTokens, 64);
          
          // Combine with accumulated context
          const input = new Float32Array(128);
          for (let i = 0; i < 64; i++) {
            input[i] = 0.5 * contextAccumulator[i] + 0.5 * promptArr[i];
            input[i + 64] = promptArr[i];
          }
          
          // Forward pass
          const output = network.forward(input);
          
          // Score this turn
          const responseTokens = tokenizer.encode(response.content.slice(0, 64));
          const expected = tokenizer.toFloat32Array(responseTokens, 64);
          const score = calculateResponseScore(output, expected, 64);
          turnScores.push(score);
          
          // Update context accumulator (memory effect)
          for (let i = 0; i < 128; i++) {
            contextAccumulator[i] = 0.7 * contextAccumulator[i] + 0.3 * (output[i] || 0);
          }
        }
        
        // Weight later turns more heavily (tests context retention)
        let weightedSum = 0;
        let weightSum = 0;
        for (let i = 0; i < turnScores.length; i++) {
          const weight = 1 + i * 0.5;  // Later turns worth more
          weightedSum += turnScores[i] * weight;
          weightSum += weight;
        }
        
        if (weightSum > 0) {
          totalScore += weightedSum / weightSum;
          windowCount++;
        }
      }
    }
    
    return windowCount > 0 ? totalScore / windowCount : 0;
  };
}

/**
 * Arc-based dialogue evaluator: fitness = coherence across ENTIRE dialogic arc
 * Scores based on turn function progression and insight emergence
 * 
 * Bakhtin-inspired: PROMPT → REFLECTION → CHALLENGE → CLARIFICATION → SYNTHESIS
 */
export function createArcDialogueEvaluator(
  dialogueSessions: DialogueSession[]
): (network: BioNeuron) => Promise<number> {
  
  // Function weights - later arc stages are harder and worth more
  const functionWeights: Record<string, number> = {
    'PROMPT': 1.0,
    'REFLECTION': 1.2,
    'CHALLENGE': 1.5,
    'CLARIFICATION': 1.3,
    'SYNTHESIS': 2.0,
    'AUDIT': 1.8,
  };
  
  return async (network: BioNeuron): Promise<number> => {
    let totalArcScore = 0;
    let arcCount = 0;
    
    for (const session of dialogueSessions) {
      if (session.turns.length < 3) continue;
      
      let contextAccumulator = new Float32Array(128);
      let turnScores: { score: number; weight: number }[] = [];
      let insightCaptured = false;
      
      // Process entire arc as a unit
      for (let i = 0; i < session.turns.length - 1; i += 2) {
        const prompt = session.turns[i];
        const response = session.turns[i + 1];
        
        if (!prompt || !response) break;
        
        // Build context-aware input
        const promptTokens = tokenizer.encode(prompt.content.slice(0, 64));
        const promptArr = tokenizer.toFloat32Array(promptTokens, 64);
        
        const input = new Float32Array(128);
        for (let j = 0; j < 64; j++) {
          input[j] = 0.6 * contextAccumulator[j] + 0.4 * promptArr[j];
          input[j + 64] = promptArr[j];
        }
        
        // Forward pass
        const output = network.forward(input);
        
        // Score against expected response
        const responseTokens = tokenizer.encode(response.content.slice(0, 64));
        const expected = tokenizer.toFloat32Array(responseTokens, 64);
        const rawScore = calculateResponseScore(output, expected, 64);
        
        // Weight by turn function (later arc stages worth more)
        const turnFunc = response.turnFunction || 'PROMPT';
        const weight = functionWeights[turnFunc] || 1.0;
        turnScores.push({ score: rawScore, weight });
        
        // Track insight turn bonus
        if (session.insightEmerged && session.insightTurn === Math.floor(i / 2)) {
          insightCaptured = rawScore > 0.3; // Must score reasonably on insight turn
        }
        
        // Update context with response pattern
        for (let j = 0; j < 128; j++) {
          contextAccumulator[j] = 0.6 * contextAccumulator[j] + 0.4 * (output[j] || 0);
        }
      }
      
      if (turnScores.length === 0) continue;
      
      // Calculate arc coherence: weighted average + consistency bonus
      let weightedSum = 0;
      let weightSum = 0;
      let minScore = 1;
      let maxScore = -1;
      
      for (const ts of turnScores) {
        weightedSum += ts.score * ts.weight;
        weightSum += ts.weight;
        minScore = Math.min(minScore, ts.score);
        maxScore = Math.max(maxScore, ts.score);
      }
      
      const avgScore = weightedSum / weightSum;
      
      // Consistency bonus: reward steady performance across arc
      const consistency = 1 - (maxScore - minScore);
      const consistencyBonus = consistency * 0.2;
      
      // Insight emergence bonus
      const insightBonus = (session.insightEmerged && insightCaptured) ? 0.15 : 0;
      
      const arcScore = Math.min(1, avgScore + consistencyBonus + insightBonus);
      totalArcScore += arcScore;
      arcCount++;
    }
    
    return arcCount > 0 ? totalArcScore / arcCount : 0;
  };
}

/**
 * Generate text from a trained neuron using 3D→2D→1D dimensional projection
 * 
 * The architecture mirrors biological neural processing:
 * - 3D: Chromosome topology (23 pairs × genes × operations)
 * - 2D: Arc phase activation (which genes fire at which phase)
 * - 1D: Token sequence (text output)
 * 
 * This replaces the broken linear scaling (0.61 * 132 = 'l') with proper
 * phase-aware decoding based on the dialogic arc structure.
 */
export function generateResponse(
  network: BioNeuron,
  prompt: string,
  maxLength: number = 128,
  temperature: number = 0.7,
  usePhaseDecoder: boolean = true
): string {
  const promptTokens = tokenizer.encode(prompt);
  const input = tokenizer.toFloat32Array(promptTokens, 128);
  
  // 3D: Chromosome topology processes input
  const output = network.forward(input);
  
  if (usePhaseDecoder) {
    // 3D→2D: Generate reasoning trace showing arc phase activations
    const trace = generateFullReasoningTrace(network, prompt);
    
    // 2D→1D: Use phase decoder to map arc activations to text
    const response = phaseDecoder.decodeFullResponse(trace);
    
    // Truncate if needed
    if (response.length > maxLength) {
      const truncated = response.slice(0, maxLength);
      const lastBound = Math.max(
        truncated.lastIndexOf('.'),
        truncated.lastIndexOf('?'),
        truncated.lastIndexOf('!')
      );
      return lastBound > maxLength * 0.5 ? truncated.slice(0, lastBound + 1) : truncated;
    }
    
    return response;
  }
  
  // Fallback: Original (broken) linear scaling method
  const outputTokens = tokenizer.fromFloat32Array(output);
  let response = tokenizer.decode(outputTokens);
  
  if (response.length > maxLength) {
    response = response.slice(0, maxLength);
    const lastPeriod = response.lastIndexOf('.');
    const lastQuestion = response.lastIndexOf('?');
    const lastExclaim = response.lastIndexOf('!');
    const lastBound = Math.max(lastPeriod, lastQuestion, lastExclaim);
    if (lastBound > maxLength * 0.5) {
      response = response.slice(0, lastBound + 1);
    }
  }
  
  return response;
}

/**
 * Generate response with full reasoning trace (receipts)
 * Shows the complete 3D→2D→1D pipeline
 */
export function generateResponseWithTrace(
  network: BioNeuron,
  prompt: string,
  maxLength: number = 128
): { response: string; trace: ReturnType<typeof generateFullReasoningTrace>; phaseOutputs: string[] } {
  const trace = generateFullReasoningTrace(network, prompt);
  const phaseOutputs = phaseDecoder.decodeReasoningTrace(trace);
  const response = phaseDecoder.decodeFullResponse(trace);
  
  return {
    response: response.length > maxLength ? response.slice(0, maxLength) : response,
    trace,
    phaseOutputs
  };
}
