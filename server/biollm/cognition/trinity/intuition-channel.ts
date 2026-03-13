/**
 * INTUITION CHANNEL
 * 
 * Capability: SYNTHESIS_INTEGRATION
 * 
 * Integrates Analysis + Psychology into coherent narrative for TGA1.
 * Does NOT decide outcomes - only presents integrated perspective.
 * 
 * @constitutional Article II - Intuition synthesizes, TGA1 decides
 */

import type {
  IntuitionChannel,
  EvidenceAudit,
  RiskAssessment,
  Synthesis,
  SynthesisInput,
  PatternIntegration,
} from './types';

export class IntuitionChannelImpl implements IntuitionChannel {
  readonly capability = 'SYNTHESIS_INTEGRATION' as const;

  /**
   * Synthesize Analysis and Psychology outputs into coherent narrative
   * This is integration for TGA1, NOT decision-making
   */
  async synthesize(
    analysis: EvidenceAudit,
    psychology: RiskAssessment
  ): Promise<Synthesis> {
    const narrative = this.buildNarrative(analysis, psychology);
    const keyPoints = this.extractKeyPoints(analysis, psychology);
    const uncertainties = this.identifyUncertainties(analysis, psychology);
    const forTGA1Review = this.requiresTGA1Review(psychology);

    return {
      narrative,
      keyPoints,
      uncertainties,
      forTGA1Review,
      timestamp: Date.now(),
    };
  }

  /**
   * Integrate patterns from multiple inputs
   */
  async integratePatterns(inputs: SynthesisInput): Promise<PatternIntegration> {
    const patterns = this.findPatterns(inputs);
    const connections = this.findConnections(patterns);
    const emergentInsights = this.deriveInsights(patterns, connections);

    return {
      patterns,
      connections,
      emergentInsights,
    };
  }

  // --- Private Implementation Methods ---

  private buildNarrative(analysis: EvidenceAudit, psychology: RiskAssessment): string {
    const parts: string[] = [];

    // Evidence summary
    if (analysis.evidenceItems.length > 0) {
      const knownCount = analysis.evidenceItems.filter(
        e => e.supportLevel !== 'UNKNOWN' && e.supportLevel !== 'NONE'
      ).length;
      
      if (knownCount > 0) {
        parts.push(`The query involves ${knownCount} evidence-supported claims.`);
      } else {
        parts.push('The query contains claims requiring further verification.');
      }
    }

    // Uncertainty acknowledgment
    if (analysis.uncertaintyLevel > 0.5) {
      parts.push('Significant uncertainty exists in the available evidence.');
    }

    // Risk context
    if (psychology.riskFactors.length > 0) {
      const categories = [...new Set(psychology.riskFactors.map(r => r.category))];
      parts.push(`Human stakes involve ${categories.join(', ').toLowerCase()} considerations.`);
    }

    // Stakes level
    if (psychology.humanStakesLevel !== 'LOW') {
      parts.push(`Stakes level: ${psychology.humanStakesLevel}.`);
    }

    // Safety notes
    if (psychology.safetyNotes.length > 0) {
      parts.push(`Safety considerations: ${psychology.safetyNotes.join('; ')}.`);
    }

    // Default narrative if nothing specific
    if (parts.length === 0) {
      parts.push('Query processing complete. Standard processing context applies.');
    }

    return parts.join(' ');
  }

  private extractKeyPoints(analysis: EvidenceAudit, psychology: RiskAssessment): string[] {
    const points: string[] = [];

    // Evidence-based points
    for (const item of analysis.evidenceItems) {
      if (item.caveats.length > 0) {
        points.push(`Note: ${item.caveats[0]}`);
      }
    }

    // Risk-based points
    const severeRisks = psychology.riskFactors.filter(
      r => r.severity === 'SEVERE' || r.severity === 'CATASTROPHIC'
    );
    for (const risk of severeRisks) {
      points.push(`High-severity risk: ${risk.description}`);
    }

    // Source requirements
    if (analysis.sourcesRequired.length > 0) {
      points.push(`Sources needed: ${analysis.sourcesRequired.slice(0, 3).join(', ')}`);
    }

    return points.slice(0, 5); // Limit to top 5 key points
  }

  private identifyUncertainties(analysis: EvidenceAudit, psychology: RiskAssessment): string[] {
    const uncertainties: string[] = [];

    // From evidence audit
    const unknownEvidence = analysis.evidenceItems.filter(e => e.supportLevel === 'UNKNOWN');
    if (unknownEvidence.length > 0) {
      uncertainties.push(`${unknownEvidence.length} claims lack evidence verification`);
    }

    // From risk assessment
    const possibleRisks = psychology.riskFactors.filter(r => r.likelihood === 'POSSIBLE');
    if (possibleRisks.length > 0) {
      uncertainties.push(`${possibleRisks.length} risk factors have uncertain likelihood`);
    }

    // General uncertainty level
    if (analysis.uncertaintyLevel > 0.7) {
      uncertainties.push('High overall uncertainty in evidence base');
    }

    return uncertainties;
  }

  private requiresTGA1Review(psychology: RiskAssessment): boolean {
    // TGA1 review required for high-stakes or critical situations
    return (
      psychology.humanStakesLevel === 'HIGH' ||
      psychology.humanStakesLevel === 'CRITICAL' ||
      psychology.safetyNotes.some(note => note.includes('TGA1'))
    );
  }

  private findPatterns(inputs: SynthesisInput): string[] {
    const patterns: string[] = [];

    // Evidence patterns
    const claimTypes = inputs.evidence.evidenceItems.map(e => e.supportLevel);
    const uniqueClaimTypes = [...new Set(claimTypes)];
    if (uniqueClaimTypes.length === 1) {
      patterns.push(`Uniform evidence pattern: all claims are ${uniqueClaimTypes[0]}`);
    }

    // Risk patterns
    const riskCategories = inputs.risks.riskFactors.map(r => r.category);
    const uniqueCategories = [...new Set(riskCategories)];
    if (uniqueCategories.length > 2) {
      patterns.push('Multi-domain risk profile detected');
    }

    // Cross-domain patterns
    if (inputs.evidence.uncertaintyLevel > 0.5 && inputs.risks.humanStakesLevel !== 'LOW') {
      patterns.push('High uncertainty combined with significant stakes');
    }

    return patterns;
  }

  private findConnections(patterns: string[]): string[] {
    const connections: string[] = [];

    // Connect evidence uncertainty to risk
    if (patterns.some(p => p.includes('uncertainty')) && patterns.some(p => p.includes('risk'))) {
      connections.push('Evidence uncertainty amplifies risk considerations');
    }

    // Connect multi-domain to complexity
    if (patterns.some(p => p.includes('Multi-domain'))) {
      connections.push('Multiple domains suggest need for diverse expertise');
    }

    return connections;
  }

  private deriveInsights(patterns: string[], connections: string[]): string[] {
    const insights: string[] = [];

    // High-stakes insight
    if (connections.some(c => c.includes('amplifies'))) {
      insights.push('Consider additional verification before proceeding');
    }

    // Multi-domain insight
    if (patterns.some(p => p.includes('Multi-domain'))) {
      insights.push('Cross-disciplinary perspective may be valuable');
    }

    return insights;
  }
}

export function createIntuitionChannel(): IntuitionChannel {
  return new IntuitionChannelImpl();
}
