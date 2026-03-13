/**
 * Brain Types - Multi-Brain Routing System
 * =========================================
 * 
 * NovaCortexOS can route queries to multiple LLM backends:
 * - Local Ollama models (Mixtral, Qwen, Llama, DeepSeek)
 * - Cloud models (Claude, GPT, Gemini)
 * 
 * Routing is based on:
 * - Query complexity analysis
 * - User-defined policy (OFFICE, SOVEREIGN, LOCAL_ONLY, CLOUD_ONLY)
 * - Brain availability and load
 * 
 * @module server/oracle/brainTypes
 */

export type BrainProvider = 'ollama' | 'anthropic' | 'openai' | 'gemini';

export interface BrainConfig {
  provider: BrainProvider;
  model: string;
  displayName: string;
  reasoning: number;
  speed: number;
  toolUse: number;
  longContext: number;
  memoryGB: number;
  costPerMToken: number;
  requiresNetwork: boolean;
  isLocal: boolean;
}

export const BRAIN_REGISTRY: Record<string, BrainConfig> = {
  'qwen-32b': {
    provider: 'ollama',
    model: 'qwen2.5:32b-instruct-q4_K_M',
    displayName: 'Qwen 32B (Local)',
    reasoning: 0.85,
    speed: 0.70,
    toolUse: 0.80,
    longContext: 0.85,
    memoryGB: 20,
    costPerMToken: 0,
    requiresNetwork: false,
    isLocal: true,
  },
  'llama-70b': {
    provider: 'ollama',
    model: 'llama3.1:70b-instruct-q4_K_M',
    displayName: 'Llama 70B (Local)',
    reasoning: 0.90,
    speed: 0.50,
    toolUse: 0.75,
    longContext: 0.80,
    memoryGB: 42,
    costPerMToken: 0,
    requiresNetwork: false,
    isLocal: true,
  },
  'llama-8b': {
    provider: 'ollama',
    model: 'llama3.1:8b-instruct-q8_0',
    displayName: 'Llama 8B (Local Fast)',
    reasoning: 0.70,
    speed: 0.95,
    toolUse: 0.65,
    longContext: 0.70,
    memoryGB: 8,
    costPerMToken: 0,
    requiresNetwork: false,
    isLocal: true,
  },
  'mixtral-8x7b': {
    provider: 'ollama',
    model: 'mixtral:8x7b',
    displayName: 'Mixtral 8x7B (Local)',
    reasoning: 0.80,
    speed: 0.90,
    toolUse: 0.75,
    longContext: 0.80,
    memoryGB: 26,
    costPerMToken: 0,
    requiresNetwork: false,
    isLocal: true,
  },
  'deepseek-coder': {
    provider: 'ollama',
    model: 'deepseek-coder:33b-instruct-q4_K_M',
    displayName: 'DeepSeek Coder 33B (Local)',
    reasoning: 0.75,
    speed: 0.65,
    toolUse: 0.70,
    longContext: 0.75,
    memoryGB: 20,
    costPerMToken: 0,
    requiresNetwork: false,
    isLocal: true,
  },
  'claude-sonnet': {
    provider: 'anthropic',
    model: 'claude-sonnet-4-5',
    displayName: 'Claude Sonnet 4.5 (Cloud)',
    reasoning: 0.95,
    speed: 0.85,
    toolUse: 0.95,
    longContext: 0.95,
    memoryGB: 0,
    costPerMToken: 3.0,
    requiresNetwork: true,
    isLocal: false,
  },
  'claude-3.5-sonnet': {
    provider: 'anthropic',
    model: 'claude-3-5-sonnet-20241022',
    displayName: 'Claude 3.5 Sonnet (Cloud)',
    reasoning: 0.92,
    speed: 0.88,
    toolUse: 0.93,
    longContext: 0.90,
    memoryGB: 0,
    costPerMToken: 3.0,
    requiresNetwork: true,
    isLocal: false,
  },
  'gpt-4o': {
    provider: 'openai',
    model: 'gpt-4o',
    displayName: 'GPT-4o (Cloud)',
    reasoning: 0.93,
    speed: 0.82,
    toolUse: 0.90,
    longContext: 0.92,
    memoryGB: 0,
    costPerMToken: 5.0,
    requiresNetwork: true,
    isLocal: false,
  },
  'gemini-pro': {
    provider: 'gemini',
    model: 'gemini-1.5-pro',
    displayName: 'Gemini 1.5 Pro (Cloud)',
    reasoning: 0.90,
    speed: 0.80,
    toolUse: 0.85,
    longContext: 0.98,
    memoryGB: 0,
    costPerMToken: 3.5,
    requiresNetwork: true,
    isLocal: false,
  },
};

export interface RoutingConfig {
  defaultBrain: string;
  deepThinkBrain: string;
  codeBrain: string;
  fallbackBrain: string;
  cloudBrain: string;
  deepThinkThreshold: number;
  cloudEscalationThreshold: number;
  preferLocal: boolean;
  allowCloudFallback: boolean;
}

export type RoutingPolicy = 'OFFICE' | 'SOVEREIGN' | 'LOCAL_ONLY' | 'CLOUD_ONLY';

export const ROUTING_POLICIES: Record<RoutingPolicy, RoutingConfig> = {
  /**
   * OFFICE MODE: Never call cloud. Local only. Zero cost.
   * For: Office team, PIS Admin, cost-sensitive, privacy-first
   */
  OFFICE: {
    defaultBrain: 'mixtral-8x7b',
    deepThinkBrain: 'qwen-32b',
    codeBrain: 'deepseek-coder',
    fallbackBrain: 'llama-8b',
    cloudBrain: 'claude-sonnet',
    deepThinkThreshold: 0.70,
    cloudEscalationThreshold: 1.0,
    preferLocal: true,
    allowCloudFallback: false,
  },

  /**
   * SOVEREIGN MODE: Local-first, cloud when justified.
   * For: Executive/Principal use, high-stakes decisions
   */
  SOVEREIGN: {
    defaultBrain: 'qwen-32b',
    deepThinkBrain: 'llama-70b',
    codeBrain: 'deepseek-coder',
    fallbackBrain: 'llama-8b',
    cloudBrain: 'claude-sonnet',
    deepThinkThreshold: 0.70,
    cloudEscalationThreshold: 0.85,
    preferLocal: true,
    allowCloudFallback: true,
  },

  /**
   * LOCAL_ONLY: Absolute sovereignty. No cloud ever. Air-gapped safe.
   * For: Maximum privacy, offline operation, regulatory compliance
   */
  LOCAL_ONLY: {
    defaultBrain: 'qwen-32b',
    deepThinkBrain: 'llama-70b',
    codeBrain: 'deepseek-coder',
    fallbackBrain: 'llama-8b',
    cloudBrain: 'claude-sonnet',
    deepThinkThreshold: 0.70,
    cloudEscalationThreshold: 1.0,
    preferLocal: true,
    allowCloudFallback: false,
  },

  /**
   * CLOUD_ONLY: Always use cloud. Maximum capability.
   * For: Testing, demos, cost not a concern
   */
  CLOUD_ONLY: {
    defaultBrain: 'claude-sonnet',
    deepThinkBrain: 'claude-sonnet',
    codeBrain: 'claude-sonnet',
    fallbackBrain: 'claude-3.5-sonnet',
    cloudBrain: 'claude-sonnet',
    deepThinkThreshold: 0.50,
    cloudEscalationThreshold: 0.0,
    preferLocal: false,
    allowCloudFallback: true,
  },
};

export interface ComplexitySignals {
  hasMultiStepReasoning: boolean;
  hasCodeGeneration: boolean;
  hasDataAnalysis: boolean;
  hasCreativeTask: boolean;
  hasMathematical: boolean;
  queryLength: number;
  historyLength: number;
  explicitDeepRequest: boolean;
  isCodeRelated: boolean;
  estimatedTokens: number;
}

export interface EscalationRecommendation {
  recommended: boolean;
  reason?: string;
  suggestedBrain?: string;
  confidenceDelta?: number;
}

export interface RoutingDecision {
  selectedBrain: string;
  brainConfig: BrainConfig;
  reason: string;
  complexityScore: number;
  signals: ComplexitySignals;
  fallbackChain: string[];
  escalation: EscalationRecommendation;
  wasAutoEscalated: boolean;
  policyApplied: RoutingPolicy;
}

export interface BrainAvailability {
  brain: string;
  available: boolean;
  reason: string;
  responseTimeMs?: number;
}

export interface BrainStatus {
  ollamaRunning: boolean;
  ollamaUrl: string;
  availableBrains: BrainAvailability[];
  recommendedBrain: string;
  currentPolicy: RoutingPolicy;
}
