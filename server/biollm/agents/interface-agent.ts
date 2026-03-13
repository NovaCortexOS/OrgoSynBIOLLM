/**
 * Interface Agent
 * 
 * Cleans and normalizes raw user queries, extracts tokens and domain hints.
 * Does NOT expand - only normalizes and tokenizes.
 */

import { RawQuery, CleanedQuery } from './types';

const STOPWORDS = new Set([
  'please', 'can', 'you', 'tell', 'me', 'about', 'what', 'is', 'are', 'how',
  'does', 'do', 'the', 'a', 'an', 'in', 'on', 'of', 'to', 'for', 'with',
  'explain', 'describe', 'define', 'help', 'understand', 'know', 'want',
  'would', 'could', 'should', 'need', 'like', 'i', 'my', 'work', 'works'
]);

const DOMAIN_KEYWORDS: Record<string, string[]> = {
  'ml': ['neural', 'network', 'learning', 'training', 'model', 'deep', 'layer', 'weights', 'backprop', 'gradient', 'loss', 'activation', 'relu', 'sigmoid', 'cnn', 'rnn', 'lstm', 'transformer', 'attention', 'gan', 'discriminator', 'generator'],
  'calculus': ['derivative', 'integral', 'chain', 'rule', 'gradient', 'partial', 'differentiation', 'limit', 'function', 'jacobian', 'hessian'],
  'optimization': ['minimize', 'maximize', 'gradient', 'descent', 'sgd', 'adam', 'learning', 'rate', 'convergence', 'loss', 'objective', 'cost']
};

export class InterfaceAgent {
  clean(raw: RawQuery): CleanedQuery {
    const text = raw.text.toLowerCase().trim();
    
    const words = text
      .replace(/[^a-z0-9\s\-]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 1);
    
    const tokens = words.filter(w => !STOPWORDS.has(w));
    
    const domainHint = this.detectDomain(tokens);
    
    return {
      text: raw.text,
      domainHint,
      tokens
    };
  }
  
  private detectDomain(tokens: string[]): string | undefined {
    const domainScores: Record<string, number> = {};
    
    for (const [domain, keywords] of Object.entries(DOMAIN_KEYWORDS)) {
      let score = 0;
      for (const token of tokens) {
        if (keywords.includes(token)) {
          score++;
        }
      }
      if (score > 0) {
        domainScores[domain] = score;
      }
    }
    
    let maxDomain: string | undefined;
    let maxScore = 0;
    for (const [domain, score] of Object.entries(domainScores)) {
      if (score > maxScore) {
        maxScore = score;
        maxDomain = domain;
      }
    }
    
    return maxDomain;
  }
}

export const interfaceAgent = new InterfaceAgent();
