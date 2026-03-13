/**
 * ARTICULATION SERVICE -- Broca's Area Phase 1: Claude as Mouth
 *
 * Takes a Semantic Intent Vector (the organism's completed thought)
 * and translates it into fluent language via Claude.
 *
 * INVARIANT: Output-only. Does not modify basin definitions, routing decisions,
 * Hebbian learning, somatic computations, GCL governance, WANN topology,
 * or trade proposals. It translates completed thoughts into language.
 * It does not influence the thoughts themselves.
 */

import Anthropic from '@anthropic-ai/sdk';
import type { SemanticIntentVector } from './semantic-intent-vector';
import { hashSIV } from './semantic-intent-vector';
import {
  ARTICULATION_ENABLED,
  ARTICULATION_MODEL,
  ARTICULATION_MAX_TOKENS,
  ARTICULATION_CONFIDENCE_THRESHOLD,
  checkRateLimit,
  consumeRateLimit,
} from './articulation-config';

export interface ArticulationResult {
  text: string;
  source: 'CLAUDE_ARTICULATION' | 'TEMPLATE' | 'CACHED';
  cached: boolean;
  sivHash: string;
  latencyMs: number;
}

// In-memory LRU cache for articulation results
const cache = new Map<string, { text: string; timestamp: number }>();
const MAX_CACHE_SIZE = 200;
const CACHE_TTL_MS = 600_000; // 10 minutes

let client: Anthropic | null = null;

function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!client) {
    client = new Anthropic();
  }
  return client;
}

/**
 * Articulate a completed thought via Claude.
 * Returns null on failure so callers can fall through to existing decoder paths.
 */
export async function articulate(siv: SemanticIntentVector): Promise<ArticulationResult | null> {
  const startTime = Date.now();
  const sivHash = hashSIV(siv);

  if (!ARTICULATION_ENABLED) return null;

  // Gate 1: Genuine collapse check
  if (!siv.genuineCollapse || siv.routingConfidence < ARTICULATION_CONFIDENCE_THRESHOLD) {
    return {
      text: buildLowConfidenceResponse(siv),
      source: 'TEMPLATE',
      cached: false,
      sivHash,
      latencyMs: Date.now() - startTime,
    };
  }

  // Gate 2: Cache check
  const cached = cache.get(sivHash);
  if (cached && (Date.now() - cached.timestamp) < CACHE_TTL_MS) {
    return {
      text: cached.text,
      source: 'CACHED',
      cached: true,
      sivHash,
      latencyMs: Date.now() - startTime,
    };
  }

  // Gate 3: Rate limit
  const rateCheck = checkRateLimit();
  if (!rateCheck.allowed) {
    console.warn(`[BROCA] Rate limit reached (${rateCheck.remaining} remaining). Using template.`);
    return {
      text: buildTemplateResponse(siv),
      source: 'TEMPLATE',
      cached: false,
      sivHash,
      latencyMs: Date.now() - startTime,
    };
  }

  // Gate 4: API client available
  const anthropic = getClient();
  if (!anthropic) {
    console.warn('[BROCA] No ANTHROPIC_API_KEY set. Falling through.');
    return null;
  }

  // Call Claude
  try {
    consumeRateLimit();

    const response = await anthropic.messages.create({
      model: ARTICULATION_MODEL,
      max_tokens: ARTICULATION_MAX_TOKENS,
      system: buildSystemPrompt(siv),
      messages: [{ role: 'user', content: buildUserPrompt(siv) }],
    });

    const text = response.content[0]?.type === 'text'
      ? response.content[0].text
      : '';

    if (!text) return null;

    // Cache the result
    if (cache.size >= MAX_CACHE_SIZE) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(sivHash, { text, timestamp: Date.now() });

    return {
      text,
      source: 'CLAUDE_ARTICULATION',
      cached: false,
      sivHash,
      latencyMs: Date.now() - startTime,
    };
  } catch (err) {
    console.error('[BROCA] Claude articulation failed:', err);
    return null;
  }
}

function buildSystemPrompt(siv: SemanticIntentVector): string {
  const modeVoice: Record<string, string> = {
    DMN: 'reflective and introspective',
    CEN: 'analytical and precise',
    SALIENCE: 'alert and focused',
    VALUATION: 'evaluative and measured',
  };

  const voice = modeVoice[siv.mode] || 'balanced';
  const coherenceDesc = siv.coherence > 0.7 ? 'confident' : siv.coherence > 0.4 ? 'moderate' : 'uncertain';
  const entropyDesc = siv.entropy > 0.8 ? 'high uncertainty' : siv.entropy > 0.5 ? 'moderate' : 'clear signal';

  return `You are the articulation layer of a cognitive organism called BioLLM.
Your job: express the organism's completed thought as fluent, natural language.
You do NOT add new ideas. You do NOT hallucinate facts. You ONLY articulate what the organism already decided.

Voice: ${voice}
Coherence: ${siv.coherence.toFixed(2)} (${coherenceDesc})
Entropy: ${siv.entropy.toFixed(2)} (${entropyDesc})

Rules:
- If coherence is low or entropy is high, express appropriate uncertainty.
- Keep responses under 3 sentences unless the query demands more.
- Never mention basins, routing, vectors, towers, or internal architecture.
- Never say "I'm an AI" or "as a language model."
- Speak as a knowledgeable entity that has genuinely considered the question.
- If exemplars are provided, synthesize them — do not copy verbatim.`;
}

function buildUserPrompt(siv: SemanticIntentVector): string {
  const parts: string[] = [
    `Query: "${siv.originalQuery}"`,
    `Core concept: ${siv.basinAnchor}`,
    `Routing confidence: ${(siv.routingConfidence * 100).toFixed(0)}%`,
  ];

  if (siv.basinConstitutionalText) {
    parts.push(`\nDomain knowledge:\n${siv.basinConstitutionalText.slice(0, 600)}`);
  }

  if (siv.exemplars.length > 0) {
    parts.push(`\nGrounded knowledge from this domain:`);
    siv.exemplars.forEach((ex, i) => parts.push(`  ${i + 1}. ${ex.slice(0, 200)}`));
    parts.push(`\nExpress these concepts in response to the query. Synthesize, do not copy.`);
  } else if (!siv.basinConstitutionalText) {
    parts.push(`\nNo specific exemplars available. Respond based on the core concept with appropriate hedging.`);
  }

  return parts.join('\n');
}

function buildLowConfidenceResponse(siv: SemanticIntentVector): string {
  const templates = [
    `I'm sensing multiple possibilities around "${siv.originalQuery.slice(0, 50)}" and don't want to commit to one interpretation yet. Could you be more specific?`,
    `That touches on several areas I'm still developing understanding in. What aspect interests you most?`,
    `I have some initial thoughts on that, but my confidence is low. Can you narrow the question?`,
  ];
  return templates[Math.abs(hashSIV(siv).charCodeAt(0)) % templates.length];
}

function buildTemplateResponse(siv: SemanticIntentVector): string {
  if (siv.exemplars.length > 0) {
    const best = siv.exemplars[0].slice(0, 300);
    return `${best} [Based on ${siv.exemplars.length} related patterns]`;
  }
  if (siv.basinConstitutionalText) {
    const sentences = siv.basinConstitutionalText.split(/[.!?]+/).filter(s => s.trim().length > 15);
    if (sentences.length > 0) {
      return sentences.slice(0, 2).join('. ').trim() + '.';
    }
  }
  return `That relates to ${siv.basinAnchor}. I'm still building depth in this area.`;
}

export function getArticulationCacheStats(): { size: number; maxSize: number; ttlMs: number } {
  return { size: cache.size, maxSize: MAX_CACHE_SIZE, ttlMs: CACHE_TTL_MS };
}
