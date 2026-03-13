/**
 * ANALYSIS CHANNEL
 * 
 * Capability: EVIDENCE_AUDIT
 * 
 * Provides objective data, NOT conclusions.
 * This channel audits evidence, factual claims, and structural consistency.
 * 
 * @constitutional Article II - Analysis augments, does not decide
 */

import type {
  AnalysisChannel,
  EvidenceAudit,
  EvidenceItem,
  FactualClaimAudit,
  ConsistencyAudit,
} from './types';

export class AnalysisChannelImpl implements AnalysisChannel {
  readonly capability = 'EVIDENCE_AUDIT' as const;

  /**
   * Audit evidence relevant to the query
   * Returns objective data, NOT conclusions
   */
  async auditEvidence(query: string): Promise<EvidenceAudit> {
    const evidenceItems = this.extractEvidenceRequirements(query);
    const uncertaintyLevel = this.calculateUncertainty(evidenceItems);
    const sourcesRequired = this.identifyRequiredSources(query);

    return {
      query,
      evidenceItems,
      uncertaintyLevel,
      sourcesRequired,
      timestamp: Date.now(),
    };
  }

  /**
   * Audit factual claims in the query
   */
  async auditFactualClaims(query: string): Promise<FactualClaimAudit> {
    const claims = this.extractClaims(query);
    
    return {
      claims: claims.map(claim => ({
        statement: claim,
        verifiable: this.isVerifiable(claim),
        knownStatus: this.checkClaimStatus(claim),
      })),
    };
  }

  /**
   * Audit structural consistency of the query
   */
  async auditStructuralConsistency(query: string): Promise<ConsistencyAudit> {
    const assumptions = this.extractAssumptions(query);
    const contradictions = this.findContradictions(assumptions);

    return {
      isConsistent: contradictions.length === 0,
      contradictions,
      assumptions,
    };
  }

  // --- Private Implementation Methods ---

  private extractEvidenceRequirements(query: string): EvidenceItem[] {
    const items: EvidenceItem[] = [];
    
    // Extract implicit claims that need evidence
    const words = query.toLowerCase().split(/\s+/);
    
    // Detect assertion patterns
    if (words.includes('always') || words.includes('never')) {
      items.push({
        claim: 'Absolute claim detected',
        supportLevel: 'UNKNOWN',
        sources: [],
        caveats: ['Absolute claims require comprehensive evidence'],
      });
    }
    
    // Detect causal claims
    if (words.includes('because') || words.includes('causes') || words.includes('leads')) {
      items.push({
        claim: 'Causal relationship asserted',
        supportLevel: 'UNKNOWN',
        sources: [],
        caveats: ['Causal claims require controlled studies or strong correlational evidence'],
      });
    }
    
    // Detect statistical claims
    if (/\d+%|\d+ percent/i.test(query)) {
      items.push({
        claim: 'Statistical claim present',
        supportLevel: 'UNKNOWN',
        sources: [],
        caveats: ['Statistical claims require source citation'],
      });
    }

    // Default item if no specific patterns found
    if (items.length === 0) {
      items.push({
        claim: 'General query - evidence requirements vary',
        supportLevel: 'UNKNOWN',
        sources: [],
        caveats: [],
      });
    }

    return items;
  }

  private calculateUncertainty(items: EvidenceItem[]): number {
    if (items.length === 0) return 0.5;
    
    const unknownCount = items.filter(i => i.supportLevel === 'UNKNOWN').length;
    const weakCount = items.filter(i => i.supportLevel === 'WEAK').length;
    
    // Higher uncertainty when more items are unknown or weak
    return Math.min(1, (unknownCount * 0.3 + weakCount * 0.2) / items.length + 0.2);
  }

  private identifyRequiredSources(query: string): string[] {
    const sources: string[] = [];
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.includes('scientific') || lowerQuery.includes('research')) {
      sources.push('Peer-reviewed literature');
    }
    if (lowerQuery.includes('legal') || lowerQuery.includes('law')) {
      sources.push('Legal documentation', 'Case law');
    }
    if (lowerQuery.includes('historical') || lowerQuery.includes('history')) {
      sources.push('Historical records', 'Academic sources');
    }
    if (lowerQuery.includes('medical') || lowerQuery.includes('health')) {
      sources.push('Medical literature', 'Clinical guidelines');
    }
    
    if (sources.length === 0) {
      sources.push('Contextual sources based on topic');
    }
    
    return sources;
  }

  private extractClaims(query: string): string[] {
    // Split by common claim indicators
    const sentences = query.split(/[.!?]+/).filter(s => s.trim().length > 0);
    return sentences.map(s => s.trim());
  }

  private isVerifiable(claim: string): boolean {
    const lowerClaim = claim.toLowerCase();
    
    // Opinion indicators suggest non-verifiable
    const opinionIndicators = ['i think', 'i believe', 'in my opinion', 'should', 'ought'];
    if (opinionIndicators.some(ind => lowerClaim.includes(ind))) {
      return false;
    }
    
    // Factual indicators suggest verifiable
    const factualIndicators = ['is', 'are', 'was', 'were', 'has', 'have', 'contains'];
    if (factualIndicators.some(ind => lowerClaim.includes(ind))) {
      return true;
    }
    
    return true; // Default to verifiable
  }

  private checkClaimStatus(claim: string): 'TRUE' | 'FALSE' | 'DISPUTED' | 'UNKNOWN' {
    // Without external knowledge base integration, default to UNKNOWN
    // This is constitutional - we don't make claims without evidence
    return 'UNKNOWN';
  }

  private extractAssumptions(query: string): string[] {
    const assumptions: string[] = [];
    const lowerQuery = query.toLowerCase();
    
    // Detect embedded assumptions
    if (lowerQuery.includes('since') || lowerQuery.includes('given that')) {
      assumptions.push('Query assumes premises stated after "since" or "given that"');
    }
    if (lowerQuery.includes('obviously') || lowerQuery.includes('clearly')) {
      assumptions.push('Query assumes certain facts are self-evident');
    }
    if (lowerQuery.includes('everyone knows') || lowerQuery.includes('common knowledge')) {
      assumptions.push('Query assumes universal knowledge');
    }
    
    return assumptions;
  }

  private findContradictions(assumptions: string[]): string[] {
    // In a full implementation, this would cross-reference assumptions
    // For now, return empty if no obvious contradictions
    return [];
  }
}

export function createAnalysisChannel(): AnalysisChannel {
  return new AnalysisChannelImpl();
}
