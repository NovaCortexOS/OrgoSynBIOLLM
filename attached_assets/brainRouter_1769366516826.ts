/**
 * Brain Router - Complexity Analysis & Brain Selection
 * =====================================================
 * 
 * Analyzes query complexity and routes to the optimal brain.
 * Integrates with Ollama for local model availability checking.
 * 
 * @module server/oracle/brainRouter
 */

import {
  BRAIN_REGISTRY,
  ROUTING_POLICIES,
  RoutingPolicy,
  RoutingConfig,
  BrainConfig,
  ComplexitySignals,
  EscalationRecommendation,
  RoutingDecision,
  BrainAvailability,
  BrainStatus,
} from './brainTypes';
import { emitGTEEvent } from '../gte/gteEmitter';
import type { GTECortexPayload } from '../gte/gteTypes';

const ROUTER_NODE = { nodeId: 'BRAIN_ROUTER', nodeRole: 'ORACLE' as const };
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';

const COMPLEXITY_KEYWORDS = {
  multiStep: ['step by step', 'analyze', 'compare', 'evaluate', 'synthesize', 'comprehensive', 'in-depth', 'thorough'],
  codeGen: ['write code', 'implement', 'function', 'class', 'algorithm', 'debug', 'refactor', 'typescript', 'python', 'javascript'],
  dataAnalysis: ['analyze data', 'statistics', 'correlation', 'trend', 'forecast', 'metrics', 'performance'],
  creative: ['creative', 'story', 'imagine', 'design', 'brainstorm', 'innovative', 'novel'],
  math: ['calculate', 'equation', 'probability', 'mathematical', 'formula', 'derive', 'prove'],
  deepThink: ['deep', 'think hard', 'carefully', 'important decision', 'critical', 'strategic'],
};

export function analyzeComplexity(query: string, historyLength: number = 0): ComplexitySignals {
  const lowerQuery = query.toLowerCase();
  const wordCount = query.split(/\s+/).length;
  
  const hasMultiStepReasoning = COMPLEXITY_KEYWORDS.multiStep.some(k => lowerQuery.includes(k)) || wordCount > 100;
  const hasCodeGeneration = COMPLEXITY_KEYWORDS.codeGen.some(k => lowerQuery.includes(k));
  const hasDataAnalysis = COMPLEXITY_KEYWORDS.dataAnalysis.some(k => lowerQuery.includes(k));
  const hasCreativeTask = COMPLEXITY_KEYWORDS.creative.some(k => lowerQuery.includes(k));
  const hasMathematical = COMPLEXITY_KEYWORDS.math.some(k => lowerQuery.includes(k));
  const explicitDeepRequest = COMPLEXITY_KEYWORDS.deepThink.some(k => lowerQuery.includes(k));
  
  const isCodeRelated = hasCodeGeneration || 
    lowerQuery.includes('code') || 
    lowerQuery.includes('function') || 
    lowerQuery.includes('bug') ||
    lowerQuery.includes('error');
  
  const estimatedTokens = Math.ceil(wordCount * 1.3);
  
  return {
    hasMultiStepReasoning,
    hasCodeGeneration,
    hasDataAnalysis,
    hasCreativeTask,
    hasMathematical,
    queryLength: wordCount,
    historyLength,
    explicitDeepRequest,
    isCodeRelated,
    estimatedTokens,
  };
}

export function calculateComplexityScore(signals: ComplexitySignals): number {
  let score = 0.30;
  
  if (signals.hasMultiStepReasoning) score += 0.20;
  if (signals.hasCodeGeneration) score += 0.15;
  if (signals.hasDataAnalysis) score += 0.15;
  if (signals.hasCreativeTask) score += 0.10;
  if (signals.hasMathematical) score += 0.15;
  if (signals.explicitDeepRequest) score += 0.20;
  
  if (signals.queryLength > 200) score += 0.10;
  else if (signals.queryLength > 100) score += 0.05;
  
  if (signals.historyLength > 10) score += 0.10;
  else if (signals.historyLength > 5) score += 0.05;
  
  return Math.min(score, 1.0);
}

export async function checkOllamaRunning(): Promise<boolean> {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function getOllamaModels(): Promise<string[]> {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return [];
    
    const data = await response.json();
    return (data.models || []).map((m: any) => m.name);
  } catch {
    return [];
  }
}

export async function checkBrainAvailability(brainId: string): Promise<BrainAvailability> {
  const config = BRAIN_REGISTRY[brainId];
  
  if (!config) {
    return { brain: brainId, available: false, reason: 'Brain not in registry' };
  }
  
  if (config.isLocal) {
    const ollamaRunning = await checkOllamaRunning();
    if (!ollamaRunning) {
      return { brain: brainId, available: false, reason: 'Ollama not running' };
    }
    
    const models = await getOllamaModels();
    const modelBase = config.model.split(':')[0];
    const hasModel = models.some(m => m.startsWith(modelBase));
    
    if (!hasModel) {
      return { brain: brainId, available: false, reason: `Model ${config.model} not installed in Ollama` };
    }
    
    return { brain: brainId, available: true, reason: 'Ollama model available' };
  }
  
  if (config.provider === 'anthropic') {
    const hasKey = !!(process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY);
    return { 
      brain: brainId, 
      available: hasKey, 
      reason: hasKey ? 'Anthropic API configured' : 'Anthropic API key not set' 
    };
  }
  
  if (config.provider === 'openai') {
    const hasKey = !!process.env.OPENAI_API_KEY;
    return { 
      brain: brainId, 
      available: hasKey, 
      reason: hasKey ? 'OpenAI API configured' : 'OpenAI API key not set' 
    };
  }
  
  if (config.provider === 'gemini') {
    const hasKey = !!(process.env.GEMINI_API_KEY || process.env.AI_INTEGRATIONS_GEMINI_API_KEY);
    return { 
      brain: brainId, 
      available: hasKey, 
      reason: hasKey ? 'Gemini API configured' : 'Gemini API key not set' 
    };
  }
  
  return { brain: brainId, available: false, reason: 'Unknown provider' };
}

export async function getBrainStatus(): Promise<BrainStatus> {
  const ollamaRunning = await checkOllamaRunning();
  const currentPolicy = (process.env.ORACLE_ROUTING_POLICY as RoutingPolicy) || 'CLOUD_ONLY';
  
  const availabilityChecks = Object.keys(BRAIN_REGISTRY).map(brainId => 
    checkBrainAvailability(brainId)
  );
  const availableBrains = await Promise.all(availabilityChecks);
  
  const firstAvailable = availableBrains.find(b => b.available);
  const recommendedBrain = firstAvailable?.brain || 'claude-sonnet';
  
  return {
    ollamaRunning,
    ollamaUrl: OLLAMA_URL,
    availableBrains,
    recommendedBrain,
    currentPolicy,
  };
}

export async function routeQuery(
  query: string,
  historyLength: number = 0,
  policyOverride?: RoutingPolicy
): Promise<RoutingDecision> {
  const activePolicy: RoutingPolicy = policyOverride || 
    (process.env.ORACLE_ROUTING_POLICY as RoutingPolicy) || 
    'CLOUD_ONLY';
  
  const routingConfig = ROUTING_POLICIES[activePolicy];
  const signals = analyzeComplexity(query, historyLength);
  const complexityScore = calculateComplexityScore(signals);
  
  let escalation: EscalationRecommendation = { recommended: false };
  let wasAutoEscalated = false;
  
  const fallbackChain: string[] = [];
  
  let selectedBrain: string;
  let reason: string;
  
  if (signals.isCodeRelated && routingConfig.codeBrain) {
    selectedBrain = routingConfig.codeBrain;
    reason = 'Code-related query detected';
    fallbackChain.push(routingConfig.defaultBrain, routingConfig.deepThinkBrain);
  } else if (complexityScore >= routingConfig.cloudEscalationThreshold) {
    if (routingConfig.allowCloudFallback) {
      selectedBrain = routingConfig.cloudBrain;
      reason = `High complexity (${(complexityScore * 100).toFixed(0)}%) - cloud escalation`;
      wasAutoEscalated = true;
      fallbackChain.push(routingConfig.deepThinkBrain, routingConfig.defaultBrain);
    } else {
      selectedBrain = routingConfig.deepThinkBrain;
      reason = `High complexity (${(complexityScore * 100).toFixed(0)}%) - local (cloud forbidden by policy)`;
      escalation = {
        recommended: true,
        reason: `Complexity ${(complexityScore * 100).toFixed(0)}% exceeds threshold. Cloud would improve quality.`,
        suggestedBrain: routingConfig.cloudBrain,
        confidenceDelta: 0.15,
      };
      fallbackChain.push(routingConfig.defaultBrain, routingConfig.fallbackBrain);
    }
  } else if (complexityScore >= routingConfig.deepThinkThreshold || signals.explicitDeepRequest) {
    selectedBrain = routingConfig.deepThinkBrain;
    reason = `Medium-high complexity (${(complexityScore * 100).toFixed(0)}%) - deep reasoning`;
    fallbackChain.push(routingConfig.defaultBrain, routingConfig.fallbackBrain);
  } else {
    selectedBrain = routingConfig.defaultBrain;
    reason = `Standard complexity (${(complexityScore * 100).toFixed(0)}%)`;
    fallbackChain.push(routingConfig.fallbackBrain);
  }
  
  if (routingConfig.allowCloudFallback && !fallbackChain.includes(routingConfig.cloudBrain)) {
    fallbackChain.push(routingConfig.cloudBrain);
  }
  
  let finalBrain = selectedBrain;
  let finalReason = reason;
  
  const primaryAvail = await checkBrainAvailability(selectedBrain);
  
  if (!primaryAvail.available) {
    for (const fallback of fallbackChain) {
      if (!routingConfig.allowCloudFallback && BRAIN_REGISTRY[fallback]?.requiresNetwork) {
        continue;
      }
      
      const fallbackAvail = await checkBrainAvailability(fallback);
      if (fallbackAvail.available) {
        finalBrain = fallback;
        finalReason = `${reason} -> fallback to ${fallback} (${primaryAvail.reason})`;
        break;
      }
    }
  }
  
  const brainConfig = BRAIN_REGISTRY[finalBrain];
  
  if (!brainConfig) {
    throw new Error(`Brain ${finalBrain} not found in registry`);
  }
  
  emitGTEEvent(
    'CORTEX',
    'ORACLE_ROUTING_DECISION' as any,
    ROUTER_NODE,
    {
      query: query.slice(0, 100),
      briefingId: `routing_${Date.now()}`,
      context: {
        selectedBrain: finalBrain,
        complexityScore,
        signals,
        reason: finalReason,
        policyApplied: activePolicy,
        escalation,
        wasAutoEscalated,
      },
    } as GTECortexPayload,
    {}
  );
  
  return {
    selectedBrain: finalBrain,
    brainConfig,
    reason: finalReason,
    complexityScore,
    signals,
    fallbackChain,
    escalation,
    wasAutoEscalated,
    policyApplied: activePolicy,
  };
}
