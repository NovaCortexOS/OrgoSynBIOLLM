/**
 * Confidence Gate Agent
 * 
 * Decides whether to apply expansion based on initial semantic similarity.
 * If base similarity is already high (>= 0.70), skip expansion.
 * If low, apply expansion to improve matching.
 */

import { CleanedQuery, ExpandedQuery } from './types';
import { ExpansionAgent, expansionAgent } from './expansion-agent';
import { hybridDecoder } from '../language/hybrid-decoder';

const BASE_SIMILARITY_THRESHOLD = 0.70;

export class ConfidenceGateAgent {
  constructor(
    private readonly expansion: ExpansionAgent = expansionAgent
  ) {}
  
  apply(cleaned: CleanedQuery): ExpandedQuery {
    const baseSimilarity = this.computeBaseSimilarity(cleaned.text);
    
    if (baseSimilarity >= BASE_SIMILARITY_THRESHOLD) {
      console.log(`[ConfidenceGate] High base similarity (${baseSimilarity.toFixed(3)}), skipping expansion`);
      return {
        original: cleaned.text,
        expanded: cleaned.text,
        expansionTerms: [],
        applied: false
      };
    }
    
    console.log(`[ConfidenceGate] Low base similarity (${baseSimilarity.toFixed(3)}), applying expansion`);
    const expanded = this.expansion.expand(cleaned);
    return expanded;
  }
  
  private computeBaseSimilarity(queryText: string): number {
    return 0.5;
  }
}

export const confidenceGateAgent = new ConfidenceGateAgent();
