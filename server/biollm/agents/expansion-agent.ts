/**
 * Expansion Agent
 * 
 * Phase 1: Static map bootstrap (3-5 high-signal terms per concept)
 * Phase 2: Will be replaced with corpus-driven expansion
 * 
 * Enriches queries with technical keywords for better n-gram matching.
 */

import { CleanedQuery, ExpandedQuery, CorpusIndex } from './types';

const STATIC_EXPANSION_MAP: Record<string, string[]> = {
  'gan': ['generative', 'adversarial', 'network', 'discriminator', 'generator'],
  'generative': ['gan', 'adversarial', 'discriminator', 'generator', 'synthetic'],
  'adversarial': ['gan', 'generative', 'discriminator', 'generator'],
  
  'chain': ['rule', 'derivative', 'calculus', 'gradient', 'partial'],
  'derivative': ['chain', 'rule', 'calculus', 'gradient', 'differentiation'],
  'calculus': ['derivative', 'chain', 'rule', 'gradient', 'partial'],
  
  'backprop': ['backpropagation', 'backward', 'pass', 'gradient', 'error'],
  'backpropagation': ['backward', 'pass', 'gradient', 'error', 'signal'],
  'backward': ['backpropagation', 'pass', 'gradient', 'error'],
  
  'loss': ['function', 'cost', 'objective', 'minimize', 'error'],
  'cost': ['loss', 'function', 'objective', 'minimize'],
  'objective': ['loss', 'cost', 'function', 'minimize'],
  
  'convolution': ['cnn', 'kernel', 'filter', 'feature', 'map'],
  'cnn': ['convolution', 'kernel', 'filter', 'feature', 'map'],
  'kernel': ['convolution', 'cnn', 'filter', 'stride'],
  
  'relu': ['activation', 'function', 'nonlinear', 'rectified'],
  'activation': ['relu', 'sigmoid', 'tanh', 'function', 'nonlinear'],
  'sigmoid': ['activation', 'function', 'nonlinear', 'logistic'],
  
  'gradient': ['descent', 'backprop', 'derivative', 'optimization'],
  'descent': ['gradient', 'sgd', 'optimization', 'learning', 'rate'],
  'sgd': ['stochastic', 'gradient', 'descent', 'optimization'],
  
  'attention': ['transformer', 'self', 'mechanism', 'query', 'key'],
  'transformer': ['attention', 'self', 'encoder', 'decoder'],
  
  'lstm': ['long', 'short', 'term', 'memory', 'recurrent'],
  'rnn': ['recurrent', 'neural', 'network', 'sequence'],
  'recurrent': ['rnn', 'lstm', 'sequence', 'temporal']
};

const MAX_EXPANSION_TERMS = 5;

export class ExpansionAgent {
  private corpusIndex?: CorpusIndex;
  
  constructor(corpusIndex?: CorpusIndex) {
    this.corpusIndex = corpusIndex;
  }
  
  expand(cleaned: CleanedQuery): ExpandedQuery {
    const expansionTerms: Set<string> = new Set();
    
    for (const token of cleaned.tokens) {
      const lowerToken = token.toLowerCase();
      
      // Direct match
      if (STATIC_EXPANSION_MAP[lowerToken]) {
        for (const term of STATIC_EXPANSION_MAP[lowerToken]) {
          if (!cleaned.tokens.includes(term) && expansionTerms.size < MAX_EXPANSION_TERMS) {
            expansionTerms.add(term);
          }
        }
      }
      
      // Handle plurals (remove trailing 's')
      if (lowerToken.endsWith('s') && lowerToken.length > 2) {
        const singular = lowerToken.slice(0, -1);
        if (STATIC_EXPANSION_MAP[singular]) {
          for (const term of STATIC_EXPANSION_MAP[singular]) {
            if (!cleaned.tokens.includes(term) && expansionTerms.size < MAX_EXPANSION_TERMS) {
              expansionTerms.add(term);
            }
          }
        }
      }
      
      // Handle substring matching for key concepts
      for (const [key, terms] of Object.entries(STATIC_EXPANSION_MAP)) {
        if (lowerToken.includes(key) || key.includes(lowerToken)) {
          if (lowerToken.length >= 3 && key.length >= 3) {
            for (const term of terms) {
              if (!cleaned.tokens.includes(term) && expansionTerms.size < MAX_EXPANSION_TERMS) {
                expansionTerms.add(term);
              }
            }
          }
        }
      }
    }
    
    const termsArray = Array.from(expansionTerms).slice(0, MAX_EXPANSION_TERMS);
    
    const expanded = termsArray.length > 0
      ? `${cleaned.text} ${termsArray.join(' ')}`
      : cleaned.text;
    
    return {
      original: cleaned.text,
      expanded,
      expansionTerms: termsArray,
      applied: termsArray.length > 0
    };
  }
  
  setCorpusIndex(index: CorpusIndex): void {
    this.corpusIndex = index;
  }
}

export const expansionAgent = new ExpansionAgent();
