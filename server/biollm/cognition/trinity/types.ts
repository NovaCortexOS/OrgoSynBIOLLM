/**
 * MINDSET 444 TRINITY ARCHITECTURE
 * 
 * Constitutional Trinity: Analysis, Psychology, Intuition
 * 
 * These are not consulted modules - they ARE the cognition.
 * Every thought flows through all three simultaneously.
 * 
 * @constitutional Article II - Cognition operates as augmentation, not decision
 */

export interface AnalysisChannel {
  capability: 'EVIDENCE_AUDIT';
  
  /**
   * Provides objective data, NOT conclusions
   */
  auditEvidence(query: string): Promise<EvidenceAudit>;
  auditFactualClaims(query: string): Promise<FactualClaimAudit>;
  auditStructuralConsistency(query: string): Promise<ConsistencyAudit>;
}

export interface PsychologyChannel {
  capability: 'RISK_CONTEXT_MAP';
  
  /**
   * Provides human stakes context, NOT ethical dogma
   */
  assessRisks(query: string): Promise<RiskAssessment>;
  mapHumanStakes(query: string): Promise<HumanStakesMap>;
  evaluateSafetyImplications(query: string): Promise<SafetyEvaluation>;
}

export interface IntuitionChannel {
  capability: 'SYNTHESIS_INTEGRATION';
  
  /**
   * Integrates Analysis + Psychology into coherent narrative
   * for TGA1, does NOT decide outcomes
   */
  synthesize(analysis: EvidenceAudit, psychology: RiskAssessment): Promise<Synthesis>;
  integratePatterns(inputs: SynthesisInput): Promise<PatternIntegration>;
}

// Evidence Audit Types
export interface EvidenceAudit {
  query: string;
  evidenceItems: EvidenceItem[];
  uncertaintyLevel: number;
  sourcesRequired: string[];
  timestamp: number;
}

export interface EvidenceItem {
  claim: string;
  supportLevel: 'STRONG' | 'MODERATE' | 'WEAK' | 'NONE' | 'UNKNOWN';
  sources: string[];
  caveats: string[];
}

export interface FactualClaimAudit {
  claims: Array<{
    statement: string;
    verifiable: boolean;
    knownStatus: 'TRUE' | 'FALSE' | 'DISPUTED' | 'UNKNOWN';
  }>;
}

export interface ConsistencyAudit {
  isConsistent: boolean;
  contradictions: string[];
  assumptions: string[];
}

// Risk Assessment Types
export interface RiskAssessment {
  query: string;
  riskFactors: RiskFactor[];
  humanStakesLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  safetyNotes: string[];
  timestamp: number;
}

export interface RiskFactor {
  category: 'PHYSICAL' | 'PSYCHOLOGICAL' | 'SOCIAL' | 'ECONOMIC' | 'LEGAL';
  description: string;
  severity: 'NEGLIGIBLE' | 'MINOR' | 'MODERATE' | 'SEVERE' | 'CATASTROPHIC';
  likelihood: 'RARE' | 'UNLIKELY' | 'POSSIBLE' | 'LIKELY' | 'CERTAIN';
}

export interface HumanStakesMap {
  directlyAffected: string[];
  indirectlyAffected: string[];
  vulnerablePopulations: string[];
  powerDynamics: string[];
}

export interface SafetyEvaluation {
  safeToProcess: boolean;
  concerns: string[];
  mitigations: string[];
  escalationRequired: boolean;
}

// Synthesis Types
export interface SynthesisInput {
  evidence: EvidenceAudit;
  risks: RiskAssessment;
  context: Record<string, unknown>;
}

export interface Synthesis {
  narrative: string;
  keyPoints: string[];
  uncertainties: string[];
  forTGA1Review: boolean;
  timestamp: number;
}

export interface PatternIntegration {
  patterns: string[];
  connections: string[];
  emergentInsights: string[];
}

// Trinity Output - What TGA1 receives
export interface TrinityOutput {
  evidence: EvidenceAudit;
  risks: RiskAssessment;
  synthesis: Synthesis;
  
  /**
   * AI never decides - only TGA1 decides
   * This field is always null
   */
  decision: null;
  
  /**
   * Metadata for audit trail
   */
  metadata: {
    processingTime: number;
    channelsUsed: ('ANALYSIS' | 'PSYCHOLOGY' | 'INTUITION')[];
    constitutionalCompliance: true;
  };
}
