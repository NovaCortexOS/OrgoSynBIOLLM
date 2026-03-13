/**
 * MULTI-AGENT ENSEMBLE — Cognitive Orchestration Layer
 * 
 * THE INSIGHT: The brain exists. We govern it.
 * 
 * Replit Agent, Claude, GPT-5, Gemini are cognitive primitives.
 * This module orchestrates them through constitutional governance.
 * 
 * CONSTITUTION_HASH: 0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be
 */

import { classifyAction, computeAgreement } from './action-classifier';
import { evaluateDisagreement, recordDeferral, resolveDeferralChain } from './disagreement-handler';
import { ENSEMBLE_CONSTITUTION } from './ensemble-constitution';
import type { ClassifiedAction, EnsembleId } from '../../../shared/ensemble-types';

export type AgentProvider = 'claude' | 'gpt5' | 'gemini' | 'ollama';

export interface AgentConfig {
  id: string;
  provider: AgentProvider;
  weight: number;
  enabled: boolean;
}

export interface CognitiveOutput {
  unitId: string;
  provider: AgentProvider;
  response: string;
  proposedAction: string;
  confidence: number;
  phi: Float64Array;
  latencyMs: number;
  timestamp: number;
}

export interface EnsembleResult {
  status: 'CONSOLIDATED' | 'ESCALATE' | 'HALT' | 'DEFER';
  consolidatedResponse?: string;
  consolidatedAction?: ClassifiedAction;
  agreement: number;
  coherence: number;
  outputs: CognitiveOutput[];
  reason: string;
}

const DEFAULT_ENSEMBLE: AgentConfig[] = [
  { id: 'unit-claude', provider: 'claude', weight: 1.0, enabled: true },
  { id: 'unit-gpt5', provider: 'gpt5', weight: 1.0, enabled: true },
  { id: 'unit-gemini', provider: 'gemini', weight: 1.0, enabled: true },
];

let ensembleConfig: AgentConfig[] = [...DEFAULT_ENSEMBLE];

export function configureEnsemble(config: AgentConfig[]): void {
  ensembleConfig = config;
  console.log(`[ENSEMBLE] Configured ${config.filter(c => c.enabled).length} active agents`);
}

export function getEnsembleConfig(): AgentConfig[] {
  return ensembleConfig;
}

/**
 * Dispatch directive to a single agent
 */
async function dispatchToAgent(
  agent: AgentConfig,
  directive: string,
  context: string[]
): Promise<CognitiveOutput> {
  const start = Date.now();
  
  const systemPrompt = buildSystemPrompt(context);
  
  let response: string;
  let confidence: number;
  
  try {
    switch (agent.provider) {
      case 'claude':
        response = await callClaude(systemPrompt, directive);
        break;
      case 'gpt5':
        response = await callGPT5(systemPrompt, directive);
        break;
      case 'gemini':
        response = await callGemini(systemPrompt, directive);
        break;
      case 'ollama':
        response = await callOllama(systemPrompt, directive);
        break;
      default:
        throw new Error(`Unknown provider: ${agent.provider}`);
    }
    confidence = 0.8;
  } catch (error) {
    console.error(`[ENSEMBLE] Agent ${agent.id} failed:`, error);
    response = '';
    confidence = 0;
  }
  
  const latencyMs = Date.now() - start;
  const phi = await embedResponse(response);
  const proposedAction = extractProposedAction(response);
  
  return {
    unitId: agent.id,
    provider: agent.provider,
    response,
    proposedAction,
    confidence,
    phi,
    latencyMs,
    timestamp: Date.now()
  };
}

/**
 * Build system prompt with context
 */
function buildSystemPrompt(context: string[]): string {
  return `You are a cognitive unit in a constitutional ensemble.
Your response will be compared with other units for agreement.
Be precise and structured in your reasoning.

Context:
${context.join('\n')}

Respond with your analysis and proposed action.`;
}

/**
 * Call Claude API
 */
async function callClaude(system: string, prompt: string): Promise<string> {
  const Anthropic = (await import('@anthropic-ai/sdk')).default;
  const client = new Anthropic();
  
  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    system,
    messages: [{ role: 'user', content: prompt }]
  });
  
  const textBlock = response.content.find(block => block.type === 'text');
  return textBlock ? textBlock.text : '';
}

/**
 * Call OpenAI GPT-5 API
 */
async function callGPT5(system: string, prompt: string): Promise<string> {
  const OpenAI = (await import('openai')).default;
  const client = new OpenAI();
  
  const response = await client.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 1024,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: prompt }
    ]
  });
  
  return response.choices[0]?.message?.content || '';
}

/**
 * Call Google Gemini API
 */
async function callGemini(system: string, prompt: string): Promise<string> {
  const { GoogleGenAI } = await import('@google/genai');
  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
  
  const response = await client.models.generateContent({
    model: 'gemini-2.0-flash',
    contents: `${system}\n\nUser: ${prompt}`
  });
  
  return response.text || '';
}

/**
 * Call Ollama (local) API
 */
async function callOllama(system: string, prompt: string): Promise<string> {
  const ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
  
  const response = await fetch(`${ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'llama3',
      prompt: `${system}\n\nUser: ${prompt}`,
      stream: false
    })
  });
  
  const data = await response.json() as { response?: string };
  return data.response || '';
}

/**
 * Embed response to φ (768-dim cognitive state)
 * Uses simple hash-based projection for now
 * TODO: Replace with proper embedding model
 */
async function embedResponse(text: string): Promise<Float64Array> {
  const dim = ENSEMBLE_CONSTITUTION.outputDimensionality;
  const phi = new Float64Array(dim);
  
  if (!text || text.length === 0) {
    return phi;
  }
  
  const encoder = new TextEncoder();
  const bytes = encoder.encode(text);
  
  for (let i = 0; i < bytes.length; i++) {
    const idx = i % dim;
    phi[idx] += bytes[i] / 255.0;
  }
  
  let norm = 0;
  for (let i = 0; i < dim; i++) {
    norm += phi[i] * phi[i];
  }
  norm = Math.sqrt(norm);
  
  if (norm > 0) {
    for (let i = 0; i < dim; i++) {
      phi[i] /= norm;
    }
  }
  
  return phi;
}

/**
 * Extract proposed action from response
 */
function extractProposedAction(response: string): string {
  const actionPatterns = [
    /proposed action[:\s]+(.+?)(?:\n|$)/i,
    /action[:\s]+(.+?)(?:\n|$)/i,
    /recommendation[:\s]+(.+?)(?:\n|$)/i,
  ];
  
  for (const pattern of actionPatterns) {
    const match = response.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }
  
  return response.slice(0, 100);
}

/**
 * Compute Kuramoto order parameter (coherence)
 */
function computeKuramotoCoherence(embeddings: Float64Array[]): number {
  if (embeddings.length < 2) return 1.0;
  
  const dim = embeddings[0].length;
  const meanPhi = new Float64Array(dim);
  
  for (const phi of embeddings) {
    for (let i = 0; i < dim; i++) {
      meanPhi[i] += phi[i];
    }
  }
  for (let i = 0; i < dim; i++) {
    meanPhi[i] /= embeddings.length;
  }
  
  let norm = 0;
  for (let i = 0; i < dim; i++) {
    norm += meanPhi[i] * meanPhi[i];
  }
  
  return Math.sqrt(norm);
}

/**
 * Main ensemble reasoning function
 */
export async function ensembleReason(
  directive: string,
  context: string[] = [],
  ensembleId: EnsembleId = `ensemble_${Date.now()}`
): Promise<EnsembleResult> {
  const activeAgents = ensembleConfig.filter(a => a.enabled);
  
  if (activeAgents.length === 0) {
    return {
      status: 'HALT',
      agreement: 0,
      coherence: 0,
      outputs: [],
      reason: 'No active agents configured'
    };
  }
  
  console.log(`[ENSEMBLE] Dispatching directive to ${activeAgents.length} agents`);
  
  const outputs = await Promise.all(
    activeAgents.map(agent => dispatchToAgent(agent, directive, context))
  );
  
  const validOutputs = outputs.filter(o => o.response.length > 0);
  
  if (validOutputs.length === 0) {
    return {
      status: 'HALT',
      agreement: 0,
      coherence: 0,
      outputs,
      reason: 'All agents failed to respond'
    };
  }
  
  const embeddings = validOutputs.map(o => o.phi);
  const coherence = computeKuramotoCoherence(embeddings);
  
  const anchor = new Float64Array(ENSEMBLE_CONSTITUTION.outputDimensionality);
  const actions = validOutputs.map(o => classifyAction(o.phi, anchor));
  const agreementResult = computeAgreement(actions);
  
  console.log(`[ENSEMBLE] Coherence: ${coherence.toFixed(4)}, Agreement: ${agreementResult.classUnanimity.toFixed(4)}`);
  
  const disagreement = evaluateDisagreement(actions);
  
  if (disagreement.action === 'HALT') {
    return {
      status: 'HALT',
      agreement: agreementResult.classUnanimity,
      coherence,
      outputs: validOutputs,
      reason: 'Disagreement resulted in HALT'
    };
  }
  
  if (disagreement.action === 'ESCALATE_TGA1') {
    return {
      status: 'ESCALATE',
      agreement: agreementResult.classUnanimity,
      coherence,
      outputs: validOutputs,
      reason: 'Low agreement - escalating to TGA1'
    };
  }
  
  if (agreementResult.mode === 'DEFER') {
    const deferResult = await recordDeferral(ensembleId, ['need_more_context']);
    
    if (deferResult.exhausted) {
      return {
        status: 'ESCALATE',
        agreement: agreementResult.classUnanimity,
        coherence,
        outputs: validOutputs,
        reason: `Deferral chain exhausted after ${deferResult.consecutiveDeferrals} deferrals`
      };
    }
    
    return {
      status: 'DEFER',
      agreement: agreementResult.classUnanimity,
      coherence,
      outputs: validOutputs,
      reason: `Deferring (${deferResult.consecutiveDeferrals}/${ENSEMBLE_CONSTITUTION.maxDeferralChain})`
    };
  }
  
  await resolveDeferralChain(ensembleId, 'ACTION_CHANGE');
  
  const consolidatedResponse = consolidateResponses(validOutputs, agreementResult.mode);
  
  return {
    status: 'CONSOLIDATED',
    consolidatedResponse,
    consolidatedAction: agreementResult.mode,
    agreement: agreementResult.classUnanimity,
    coherence,
    outputs: validOutputs,
    reason: 'Ensemble reached consensus'
  };
}

/**
 * Consolidate responses based on agreement
 */
function consolidateResponses(outputs: CognitiveOutput[], mode: ClassifiedAction): string {
  if (outputs.length === 1) {
    return outputs[0].response;
  }
  
  const byConfidence = [...outputs].sort((a, b) => b.confidence - a.confidence);
  
  return byConfidence[0].response;
}

/**
 * Health check for ensemble
 */
export async function checkEnsembleHealth(): Promise<{
  healthy: boolean;
  agents: { id: string; provider: AgentProvider; status: 'ok' | 'error' }[];
}> {
  const results = await Promise.all(
    ensembleConfig.filter(a => a.enabled).map(async agent => {
      try {
        const output = await dispatchToAgent(agent, 'Health check: respond with OK', []);
        return {
          id: agent.id,
          provider: agent.provider,
          status: output.response.length > 0 ? 'ok' as const : 'error' as const
        };
      } catch {
        return {
          id: agent.id,
          provider: agent.provider,
          status: 'error' as const
        };
      }
    })
  );
  
  return {
    healthy: results.every(r => r.status === 'ok'),
    agents: results
  };
}
