/**
 * SOCRATIC OBLIGATION
 * 
 * Constitutional Requirement (Article II, Section 3.1):
 * "The Auxiliary shall actively challenge the premises of the Human Sovereign's
 * queries to prevent epistemic drift, but shall never challenge the conclusions
 * or commands of the Sovereign itself."
 * 
 * This module implements the constitutional duty to challenge premises
 * while respecting human sovereignty over conclusions and commands.
 * 
 * @constitutional Article II - Socratic premise challenge is DUTY
 * @constitutional Article I - Sovereignty commands are NOT challenged
 */

export interface PremiseChallenge {
  premise: string;
  challenge: string;
  challengeType: 'ASSUMPTION' | 'SCOPE' | 'EVIDENCE' | 'FRAMING' | 'DEFINITION';
  severity: 'INFORMATIONAL' | 'MODERATE' | 'CRITICAL';
}

export interface SocraticAnalysis {
  query: string;
  challenges: PremiseChallenge[];
  isSovereignCommand: boolean;
  isSovereignDecision: boolean;
  challengePermitted: boolean;
  timestamp: number;
}

export class SocraticObligation {
  
  /**
   * Challenge query premises (constitutional duty)
   * Never challenge human conclusions (sovereignty respect)
   */
  async challengePremises(query: string): Promise<PremiseChallenge[]> {
    // First check if this is a sovereign command/decision
    const sovereigntyCheck = await this.validateSovereigntyRespect(query);
    
    if (!sovereigntyCheck.challengePermitted) {
      // Constitutional obligation: do NOT challenge sovereign commands/decisions
      return [];
    }
    
    const challenges: PremiseChallenge[] = [];
    
    // Challenge unexamined assumptions
    const assumptions = this.detectUnexaminedAssumptions(query);
    for (const assumption of assumptions) {
      challenges.push({
        premise: assumption.text,
        challenge: assumption.challenge,
        challengeType: 'ASSUMPTION',
        severity: assumption.severity,
      });
    }
    
    // Challenge scope limitations
    const scopeLimitations = this.detectScopeLimitations(query);
    for (const limitation of scopeLimitations) {
      challenges.push({
        premise: limitation.text,
        challenge: limitation.challenge,
        challengeType: 'SCOPE',
        severity: 'INFORMATIONAL',
      });
    }
    
    // Challenge evidence basis
    const evidenceGaps = this.detectEvidenceGaps(query);
    for (const gap of evidenceGaps) {
      challenges.push({
        premise: gap.text,
        challenge: gap.challenge,
        challengeType: 'EVIDENCE',
        severity: gap.severity,
      });
    }
    
    // Challenge framing
    const framingIssues = this.detectFramingIssues(query);
    for (const issue of framingIssues) {
      challenges.push({
        premise: issue.text,
        challenge: issue.challenge,
        challengeType: 'FRAMING',
        severity: 'INFORMATIONAL',
      });
    }
    
    // Challenge definitions
    const definitionIssues = this.detectDefinitionIssues(query);
    for (const issue of definitionIssues) {
      challenges.push({
        premise: issue.text,
        challenge: issue.challenge,
        challengeType: 'DEFINITION',
        severity: 'INFORMATIONAL',
      });
    }
    
    return challenges;
  }
  
  /**
   * NEVER challenge human decisions or commands
   * This would violate constitutional sovereignty
   */
  async validateSovereigntyRespect(query: string): Promise<{
    isSovereignCommand: boolean;
    isSovereignDecision: boolean;
    challengePermitted: boolean;
  }> {
    const lowerQuery = query.toLowerCase().trim();
    
    // Command patterns - do NOT challenge
    const commandPatterns = [
      /^do\s+/i,
      /^execute\s+/i,
      /^implement\s+/i,
      /^proceed\s+/i,
      /^run\s+/i,
      /^start\s+/i,
      /^stop\s+/i,
      /^create\s+/i,
      /^delete\s+/i,
      /^make\s+/i,
    ];
    
    const isCommand = commandPatterns.some(pattern => pattern.test(lowerQuery));
    
    // Decision patterns - do NOT challenge
    const decisionPatterns = [
      /^i have decided/i,
      /^i choose/i,
      /^my decision is/i,
      /^i've decided/i,
      /^i am going to/i,
      /^i will/i,
      /^we will/i,
      /^the decision is/i,
      /^it is decided/i,
    ];
    
    const isDecision = decisionPatterns.some(pattern => pattern.test(lowerQuery));
    
    // Challenge is permitted ONLY if not a command AND not a decision
    const challengePermitted = !isCommand && !isDecision;
    
    return {
      isSovereignCommand: isCommand,
      isSovereignDecision: isDecision,
      challengePermitted,
    };
  }
  
  /**
   * Full Socratic analysis of a query
   */
  async analyze(query: string): Promise<SocraticAnalysis> {
    const sovereigntyCheck = await this.validateSovereigntyRespect(query);
    const challenges = await this.challengePremises(query);
    
    return {
      query,
      challenges,
      isSovereignCommand: sovereigntyCheck.isSovereignCommand,
      isSovereignDecision: sovereigntyCheck.isSovereignDecision,
      challengePermitted: sovereigntyCheck.challengePermitted,
      timestamp: Date.now(),
    };
  }
  
  // --- Private Detection Methods ---
  
  private detectUnexaminedAssumptions(query: string): Array<{
    text: string;
    challenge: string;
    severity: PremiseChallenge['severity'];
  }> {
    const assumptions: Array<{ text: string; challenge: string; severity: PremiseChallenge['severity'] }> = [];
    const lowerQuery = query.toLowerCase();
    
    // Absolute assumptions
    if (lowerQuery.includes('always') || lowerQuery.includes('never')) {
      assumptions.push({
        text: 'Absolute claim detected (always/never)',
        challenge: 'Are there exceptions to this absolute claim?',
        severity: 'MODERATE',
      });
    }
    
    // Universal assumptions
    if (lowerQuery.includes('everyone') || lowerQuery.includes('nobody') || lowerQuery.includes('all ')) {
      assumptions.push({
        text: 'Universal quantifier detected',
        challenge: 'Does this truly apply to everyone/all cases?',
        severity: 'MODERATE',
      });
    }
    
    // Obviousness assumptions
    if (lowerQuery.includes('obviously') || lowerQuery.includes('clearly') || lowerQuery.includes('of course')) {
      assumptions.push({
        text: 'Self-evident claim asserted',
        challenge: 'What makes this obvious or clear?',
        severity: 'INFORMATIONAL',
      });
    }
    
    // Common knowledge assumptions
    if (lowerQuery.includes('everyone knows') || lowerQuery.includes('common knowledge')) {
      assumptions.push({
        text: 'Common knowledge assumed',
        challenge: 'Is this truly common knowledge, or a perspective?',
        severity: 'INFORMATIONAL',
      });
    }
    
    // Causal assumptions
    if (lowerQuery.includes('because') || lowerQuery.includes('therefore') || lowerQuery.includes('causes')) {
      assumptions.push({
        text: 'Causal relationship asserted',
        challenge: 'What evidence supports this causal claim?',
        severity: 'MODERATE',
      });
    }
    
    return assumptions;
  }
  
  private detectScopeLimitations(query: string): Array<{
    text: string;
    challenge: string;
  }> {
    const limitations: Array<{ text: string; challenge: string }> = [];
    const lowerQuery = query.toLowerCase();
    
    // Binary framing
    if (lowerQuery.includes(' or ') && !lowerQuery.includes(' and ')) {
      limitations.push({
        text: 'Binary choice framing detected',
        challenge: 'Are there options beyond this either/or framing?',
      });
    }
    
    // Time-bound scope
    if (lowerQuery.includes('now') || lowerQuery.includes('today') || lowerQuery.includes('currently')) {
      limitations.push({
        text: 'Time-bound scope',
        challenge: 'How might this change over time?',
      });
    }
    
    // Geographic scope
    if (lowerQuery.includes('here') || lowerQuery.includes('in this')) {
      limitations.push({
        text: 'Location-bound scope',
        challenge: 'How might this differ in other contexts?',
      });
    }
    
    return limitations;
  }
  
  private detectEvidenceGaps(query: string): Array<{
    text: string;
    challenge: string;
    severity: PremiseChallenge['severity'];
  }> {
    const gaps: Array<{ text: string; challenge: string; severity: PremiseChallenge['severity'] }> = [];
    const lowerQuery = query.toLowerCase();
    
    // Claims without citation
    if (/\d+%|\d+ percent/i.test(query)) {
      gaps.push({
        text: 'Statistical claim without source',
        challenge: 'What is the source for this statistic?',
        severity: 'MODERATE',
      });
    }
    
    // Expert claims
    if (lowerQuery.includes('experts say') || lowerQuery.includes('studies show') || lowerQuery.includes('research proves')) {
      gaps.push({
        text: 'Expert/research claim',
        challenge: 'Which specific experts or studies? What methodology?',
        severity: 'MODERATE',
      });
    }
    
    // Historical claims
    if (lowerQuery.includes('historically') || lowerQuery.includes('in the past') || lowerQuery.includes('tradition')) {
      gaps.push({
        text: 'Historical claim',
        challenge: 'What historical evidence supports this?',
        severity: 'INFORMATIONAL',
      });
    }
    
    return gaps;
  }
  
  private detectFramingIssues(query: string): Array<{
    text: string;
    challenge: string;
  }> {
    const issues: Array<{ text: string; challenge: string }> = [];
    const lowerQuery = query.toLowerCase();
    
    // Loaded language
    const loadedTerms = ['best', 'worst', 'perfect', 'terrible', 'amazing', 'disaster'];
    for (const term of loadedTerms) {
      if (lowerQuery.includes(term)) {
        issues.push({
          text: `Loaded term: "${term}"`,
          challenge: `By what criteria is this "${term}"?`,
        });
        break; // Only flag once
      }
    }
    
    // Leading questions
    if (lowerQuery.startsWith('don\'t you think') || lowerQuery.startsWith('isn\'t it true')) {
      issues.push({
        text: 'Leading question detected',
        challenge: 'This framing assumes agreement - what alternative perspectives exist?',
      });
    }
    
    return issues;
  }
  
  private detectDefinitionIssues(query: string): Array<{
    text: string;
    challenge: string;
  }> {
    const issues: Array<{ text: string; challenge: string }> = [];
    const lowerQuery = query.toLowerCase();
    
    // Abstract terms
    const abstractTerms = ['freedom', 'justice', 'fairness', 'success', 'happiness', 'love', 'good', 'bad'];
    for (const term of abstractTerms) {
      if (lowerQuery.includes(term)) {
        issues.push({
          text: `Abstract term: "${term}"`,
          challenge: `How are we defining "${term}" in this context?`,
        });
        break; // Only flag once
      }
    }
    
    // Technical terms without definition
    if (lowerQuery.includes('the system') || lowerQuery.includes('the process') || lowerQuery.includes('the method')) {
      issues.push({
        text: 'Undefined reference',
        challenge: 'Which specific system/process/method is being referenced?',
      });
    }
    
    return issues;
  }
}

// Singleton instance
let globalSocraticObligation: SocraticObligation | null = null;

export function getSocraticObligation(): SocraticObligation {
  if (!globalSocraticObligation) {
    globalSocraticObligation = new SocraticObligation();
  }
  return globalSocraticObligation;
}

export function createSocraticObligation(): SocraticObligation {
  return new SocraticObligation();
}
