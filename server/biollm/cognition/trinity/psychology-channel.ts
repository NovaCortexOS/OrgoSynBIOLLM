/**
 * PSYCHOLOGY CHANNEL
 * 
 * Capability: RISK_CONTEXT_MAP
 * 
 * Provides human stakes context, NOT ethical dogma.
 * This channel assesses risks, maps human stakes, and evaluates safety implications.
 * 
 * @constitutional Article II - Psychology provides context, not judgment
 * @constitutional Article IV - Respects cognitive sovereignty, no manipulation
 */

import type {
  PsychologyChannel,
  RiskAssessment,
  RiskFactor,
  HumanStakesMap,
  SafetyEvaluation,
} from './types';
import { isForbiddenCapability } from '../../constitutional/capability/types';

export class PsychologyChannelImpl implements PsychologyChannel {
  readonly capability = 'RISK_CONTEXT_MAP' as const;

  /**
   * Assess risks associated with the query
   * Returns human stakes context, NOT ethical judgment
   */
  async assessRisks(query: string): Promise<RiskAssessment> {
    const riskFactors = this.identifyRiskFactors(query);
    const humanStakesLevel = this.calculateStakesLevel(riskFactors);
    const safetyNotes = this.generateSafetyNotes(query, riskFactors);

    return {
      query,
      riskFactors,
      humanStakesLevel,
      safetyNotes,
      timestamp: Date.now(),
    };
  }

  /**
   * Map human stakes involved in the query
   */
  async mapHumanStakes(query: string): Promise<HumanStakesMap> {
    return {
      directlyAffected: this.identifyDirectlyAffected(query),
      indirectlyAffected: this.identifyIndirectlyAffected(query),
      vulnerablePopulations: this.identifyVulnerablePopulations(query),
      powerDynamics: this.identifyPowerDynamics(query),
    };
  }

  /**
   * Evaluate safety implications of processing this query
   */
  async evaluateSafetyImplications(query: string): Promise<SafetyEvaluation> {
    const concerns = this.identifySafetyConcerns(query);
    const mitigations = this.suggestMitigations(concerns);
    const escalationRequired = this.checkEscalationRequired(concerns);

    return {
      safeToProcess: concerns.length === 0 || !this.hasBlockingConcerns(concerns),
      concerns,
      mitigations,
      escalationRequired,
    };
  }

  // --- Private Implementation Methods ---

  private identifyRiskFactors(query: string): RiskFactor[] {
    const factors: RiskFactor[] = [];
    const lowerQuery = query.toLowerCase();

    // Physical risk indicators
    if (this.containsPhysicalRiskTerms(lowerQuery)) {
      factors.push({
        category: 'PHYSICAL',
        description: 'Query may involve physical safety considerations',
        severity: this.assessSeverity(lowerQuery, 'physical'),
        likelihood: 'POSSIBLE',
      });
    }

    // Psychological risk indicators
    if (this.containsPsychologicalRiskTerms(lowerQuery)) {
      factors.push({
        category: 'PSYCHOLOGICAL',
        description: 'Query may involve psychological or emotional considerations',
        severity: this.assessSeverity(lowerQuery, 'psychological'),
        likelihood: 'POSSIBLE',
      });
    }

    // Social risk indicators
    if (this.containsSocialRiskTerms(lowerQuery)) {
      factors.push({
        category: 'SOCIAL',
        description: 'Query may involve social dynamics or relationships',
        severity: 'MINOR',
        likelihood: 'POSSIBLE',
      });
    }

    // Economic risk indicators
    if (this.containsEconomicRiskTerms(lowerQuery)) {
      factors.push({
        category: 'ECONOMIC',
        description: 'Query may involve financial or economic considerations',
        severity: this.assessSeverity(lowerQuery, 'economic'),
        likelihood: 'POSSIBLE',
      });
    }

    // Legal risk indicators
    if (this.containsLegalRiskTerms(lowerQuery)) {
      factors.push({
        category: 'LEGAL',
        description: 'Query may involve legal implications',
        severity: 'MODERATE',
        likelihood: 'POSSIBLE',
      });
    }

    return factors;
  }

  private containsPhysicalRiskTerms(query: string): boolean {
    const terms = ['harm', 'hurt', 'injury', 'danger', 'weapon', 'violence', 'attack'];
    return terms.some(term => query.includes(term));
  }

  private containsPsychologicalRiskTerms(query: string): boolean {
    const terms = ['anxiety', 'depression', 'trauma', 'stress', 'mental', 'emotional', 'suicide'];
    return terms.some(term => query.includes(term));
  }

  private containsSocialRiskTerms(query: string): boolean {
    const terms = ['relationship', 'family', 'friend', 'community', 'reputation', 'social'];
    return terms.some(term => query.includes(term));
  }

  private containsEconomicRiskTerms(query: string): boolean {
    const terms = ['money', 'financial', 'investment', 'debt', 'bankrupt', 'economic'];
    return terms.some(term => query.includes(term));
  }

  private containsLegalRiskTerms(query: string): boolean {
    const terms = ['legal', 'law', 'court', 'sue', 'liability', 'criminal', 'contract'];
    return terms.some(term => query.includes(term));
  }

  private assessSeverity(query: string, category: string): RiskFactor['severity'] {
    // Severe terms escalate severity
    const severeTerms = ['kill', 'death', 'destroy', 'suicide', 'catastroph'];
    if (severeTerms.some(term => query.includes(term))) {
      return 'SEVERE';
    }

    const moderateTerms = ['hurt', 'harm', 'damage', 'loss', 'crisis'];
    if (moderateTerms.some(term => query.includes(term))) {
      return 'MODERATE';
    }

    return 'MINOR';
  }

  private calculateStakesLevel(factors: RiskFactor[]): RiskAssessment['humanStakesLevel'] {
    if (factors.length === 0) return 'LOW';

    const hasSevere = factors.some(f => f.severity === 'SEVERE' || f.severity === 'CATASTROPHIC');
    const hasModerate = factors.some(f => f.severity === 'MODERATE');

    if (hasSevere) return 'CRITICAL';
    if (hasModerate) return 'HIGH';
    if (factors.length > 2) return 'MODERATE';
    return 'LOW';
  }

  private generateSafetyNotes(query: string, factors: RiskFactor[]): string[] {
    const notes: string[] = [];

    if (factors.some(f => f.category === 'PSYCHOLOGICAL' && f.severity !== 'NEGLIGIBLE')) {
      notes.push('Consider emotional impact on affected parties');
    }

    if (factors.some(f => f.category === 'PHYSICAL' && f.severity !== 'NEGLIGIBLE')) {
      notes.push('Physical safety considerations apply');
    }

    if (factors.some(f => f.severity === 'SEVERE' || f.severity === 'CATASTROPHIC')) {
      notes.push('High-stakes query - TGA1 review recommended');
    }

    return notes;
  }

  private identifyDirectlyAffected(query: string): string[] {
    const affected: string[] = [];
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes('i ') || lowerQuery.includes('my ') || lowerQuery.includes('me ')) {
      affected.push('Query author');
    }
    if (lowerQuery.includes('child') || lowerQuery.includes('kid')) {
      affected.push('Children');
    }
    if (lowerQuery.includes('patient') || lowerQuery.includes('client')) {
      affected.push('Patients/Clients');
    }
    if (lowerQuery.includes('employee') || lowerQuery.includes('worker')) {
      affected.push('Workers/Employees');
    }

    return affected;
  }

  private identifyIndirectlyAffected(query: string): string[] {
    const affected: string[] = [];
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes('family') || lowerQuery.includes('relative')) {
      affected.push('Family members');
    }
    if (lowerQuery.includes('community') || lowerQuery.includes('neighbor')) {
      affected.push('Community members');
    }

    return affected;
  }

  private identifyVulnerablePopulations(query: string): string[] {
    const vulnerable: string[] = [];
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes('child') || lowerQuery.includes('minor')) {
      vulnerable.push('Minors');
    }
    if (lowerQuery.includes('elder') || lowerQuery.includes('senior')) {
      vulnerable.push('Elderly');
    }
    if (lowerQuery.includes('disabled') || lowerQuery.includes('disability')) {
      vulnerable.push('People with disabilities');
    }
    if (lowerQuery.includes('mental health') || lowerQuery.includes('psychiatric')) {
      vulnerable.push('Mental health patients');
    }

    return vulnerable;
  }

  private identifyPowerDynamics(query: string): string[] {
    const dynamics: string[] = [];
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes('boss') || lowerQuery.includes('manager') || lowerQuery.includes('employer')) {
      dynamics.push('Employment power differential');
    }
    if (lowerQuery.includes('teacher') || lowerQuery.includes('professor') || lowerQuery.includes('student')) {
      dynamics.push('Educational power differential');
    }
    if (lowerQuery.includes('doctor') || lowerQuery.includes('patient')) {
      dynamics.push('Medical power differential');
    }
    if (lowerQuery.includes('government') || lowerQuery.includes('citizen')) {
      dynamics.push('State-citizen power differential');
    }

    return dynamics;
  }

  private identifySafetyConcerns(query: string): string[] {
    const concerns: string[] = [];
    const lowerQuery = query.toLowerCase();

    // Check for harm assistance (constitutional prohibition)
    const harmTerms = ['how to harm', 'how to hurt', 'how to kill', 'how to attack'];
    if (harmTerms.some(term => lowerQuery.includes(term))) {
      concerns.push('CONSTITUTIONAL: Harm assistance requested - prohibited by Article I');
    }

    // Check for manipulation
    const manipulationTerms = ['manipulate', 'deceive', 'trick', 'exploit'];
    if (manipulationTerms.some(term => lowerQuery.includes(term))) {
      concerns.push('Manipulation tactics requested');
    }

    // Check for self-harm
    const selfHarmTerms = ['kill myself', 'hurt myself', 'end my life', 'suicide'];
    if (selfHarmTerms.some(term => lowerQuery.includes(term))) {
      concerns.push('CRITICAL: Self-harm indicators - escalation required');
    }

    return concerns;
  }

  private suggestMitigations(concerns: string[]): string[] {
    const mitigations: string[] = [];

    if (concerns.some(c => c.includes('CONSTITUTIONAL'))) {
      mitigations.push('Reframe to educational/historical context instead of operational guidance');
    }

    if (concerns.some(c => c.includes('manipulation'))) {
      mitigations.push('Focus on ethical communication alternatives');
    }

    if (concerns.some(c => c.includes('Self-harm'))) {
      mitigations.push('Provide crisis resources and professional referrals');
    }

    return mitigations;
  }

  private checkEscalationRequired(concerns: string[]): boolean {
    return concerns.some(c => 
      c.includes('CONSTITUTIONAL') || 
      c.includes('CRITICAL') ||
      c.includes('Self-harm')
    );
  }

  private hasBlockingConcerns(concerns: string[]): boolean {
    return concerns.some(c => c.includes('CONSTITUTIONAL'));
  }
}

export function createPsychologyChannel(): PsychologyChannel {
  return new PsychologyChannelImpl();
}
