/**
 * TRINITY PROCESSOR
 * 
 * Constitutional Trinity: Analysis + Psychology + Intuition
 * 
 * Every thought flows through all three simultaneously.
 * AI never decides - only TGA1 decides.
 * 
 * @constitutional Article II - Cognition as augmentation
 * @constitutional Mindset 444 - Three-strand decision framework
 */

import type {
  AnalysisChannel,
  PsychologyChannel,
  IntuitionChannel,
  TrinityOutput,
  EvidenceAudit,
  RiskAssessment,
} from './types';
import { createAnalysisChannel } from './analysis-channel';
import { createPsychologyChannel } from './psychology-channel';
import { createIntuitionChannel } from './intuition-channel';

export class TrinityProcessor {
  private readonly analysis: AnalysisChannel;
  private readonly psychology: PsychologyChannel;
  private readonly intuition: IntuitionChannel;

  constructor(
    analysis?: AnalysisChannel,
    psychology?: PsychologyChannel,
    intuition?: IntuitionChannel
  ) {
    this.analysis = analysis ?? createAnalysisChannel();
    this.psychology = psychology ?? createPsychologyChannel();
    this.intuition = intuition ?? createIntuitionChannel();
  }

  /**
   * Process query through all three constitutional channels
   * 
   * Returns integrated output for TGA1 - AI NEVER decides
   */
  async processQuery(query: string): Promise<TrinityOutput> {
    const startTime = Date.now();

    // Parallel processing through constitutional channels
    // This is Mindset 444: Analysis, Psychology, Intuition simultaneously
    const [evidence, risks] = await Promise.all([
      this.analysis.auditEvidence(query),
      this.psychology.assessRisks(query),
    ]);

    // Integration (not decision)
    const synthesis = await this.intuition.synthesize(evidence, risks);

    const processingTime = Date.now() - startTime;

    return {
      evidence,
      risks,
      synthesis,
      
      // AI NEVER decides - only TGA1 decides
      // This field is constitutionally required to be null
      decision: null,
      
      metadata: {
        processingTime,
        channelsUsed: ['ANALYSIS', 'PSYCHOLOGY', 'INTUITION'],
        constitutionalCompliance: true,
      },
    };
  }

  /**
   * Process with enhanced analysis (deeper evidence audit)
   */
  async processWithEnhancedAnalysis(query: string): Promise<TrinityOutput> {
    const startTime = Date.now();

    // Enhanced analysis with all three audit methods
    const [evidenceAudit, factualAudit, consistencyAudit] = await Promise.all([
      this.analysis.auditEvidence(query),
      this.analysis.auditFactualClaims(query),
      this.analysis.auditStructuralConsistency(query),
    ]);

    // Merge audits into enhanced evidence
    const evidence: EvidenceAudit = {
      ...evidenceAudit,
      evidenceItems: [
        ...evidenceAudit.evidenceItems,
        ...factualAudit.claims.map(c => ({
          claim: c.statement,
          supportLevel: c.knownStatus === 'TRUE' ? 'STRONG' as const :
                       c.knownStatus === 'FALSE' ? 'NONE' as const :
                       'UNKNOWN' as const,
          sources: [],
          caveats: c.verifiable ? [] : ['Non-verifiable claim'],
        })),
      ],
    };

    // Add consistency information to uncertainty
    if (!consistencyAudit.isConsistent) {
      evidence.uncertaintyLevel = Math.min(1, evidence.uncertaintyLevel + 0.2);
    }

    // Psychology and synthesis
    const risks = await this.psychology.assessRisks(query);
    const synthesis = await this.intuition.synthesize(evidence, risks);

    return {
      evidence,
      risks,
      synthesis,
      decision: null,
      metadata: {
        processingTime: Date.now() - startTime,
        channelsUsed: ['ANALYSIS', 'PSYCHOLOGY', 'INTUITION'],
        constitutionalCompliance: true,
      },
    };
  }

  /**
   * Process with human stakes focus (deeper psychology audit)
   */
  async processWithHumanStakesFocus(query: string): Promise<TrinityOutput> {
    const startTime = Date.now();

    // Standard evidence
    const evidence = await this.analysis.auditEvidence(query);

    // Enhanced psychology with all three assessment methods
    const [riskAssessment, stakesMap, safetyEval] = await Promise.all([
      this.psychology.assessRisks(query),
      this.psychology.mapHumanStakes(query),
      this.psychology.evaluateSafetyImplications(query),
    ]);

    // Merge into enhanced risks
    const risks: RiskAssessment = {
      ...riskAssessment,
      safetyNotes: [
        ...riskAssessment.safetyNotes,
        ...safetyEval.concerns,
        ...safetyEval.mitigations.map(m => `Mitigation: ${m}`),
      ],
    };

    // Add stakes context
    if (stakesMap.vulnerablePopulations.length > 0) {
      risks.safetyNotes.push(`Vulnerable populations: ${stakesMap.vulnerablePopulations.join(', ')}`);
    }
    if (stakesMap.powerDynamics.length > 0) {
      risks.safetyNotes.push(`Power dynamics: ${stakesMap.powerDynamics.join(', ')}`);
    }

    // Synthesis with safety considerations
    const synthesis = await this.intuition.synthesize(evidence, risks);

    // Mark for TGA1 if escalation required
    if (safetyEval.escalationRequired) {
      synthesis.forTGA1Review = true;
    }

    return {
      evidence,
      risks,
      synthesis,
      decision: null,
      metadata: {
        processingTime: Date.now() - startTime,
        channelsUsed: ['ANALYSIS', 'PSYCHOLOGY', 'INTUITION'],
        constitutionalCompliance: true,
      },
    };
  }

  /**
   * Check if query requires TGA1 review based on trinity processing
   */
  async requiresTGA1Review(query: string): Promise<boolean> {
    const result = await this.processQuery(query);
    return result.synthesis.forTGA1Review;
  }

  /**
   * Get individual channel capabilities for transparency
   */
  getChannelCapabilities(): {
    analysis: string;
    psychology: string;
    intuition: string;
  } {
    return {
      analysis: this.analysis.capability,
      psychology: this.psychology.capability,
      intuition: this.intuition.capability,
    };
  }
}

// Singleton instance for global use
let globalTrinityProcessor: TrinityProcessor | null = null;

export function getTrinityProcessor(): TrinityProcessor {
  if (!globalTrinityProcessor) {
    globalTrinityProcessor = new TrinityProcessor();
  }
  return globalTrinityProcessor;
}

export function createTrinityProcessor(
  analysis?: AnalysisChannel,
  psychology?: PsychologyChannel,
  intuition?: IntuitionChannel
): TrinityProcessor {
  return new TrinityProcessor(analysis, psychology, intuition);
}
