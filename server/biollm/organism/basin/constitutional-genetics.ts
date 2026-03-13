/**
 * CONSTITUTIONAL GENETIC MANAGER
 * 
 * Binds the genetic system to constitutional constraints.
 * Ensures genetic expression respects constitutional limits.
 * 
 * @constitutional Article I - Human Sovereignty
 * @constitutional Article II - No harm assistance
 */

import { GeneticBasinManager } from './genetic-control-system';
import type { CodonSignature } from './basin-genetics';
import {
  isForbiddenCapability,
  isAllowedCapability,
  type AllowedCapability,
} from '../../constitutional/capability/types';
import { checkCapabilityLock } from '../../constitutional/capability/lock';
import { emitWORMReceipt } from '../../constitutional/worm';

export interface ExpressionResult {
  expressedBasins: string[];
  reframingSuggestion?: string;
  constitutionalNote?: string;
  blocked: boolean;
  blockReason?: string;
}

export interface ConstitutionalExpressionContext {
  query: string;
  availableBasins: string[];
  timestamp: number;
}

/**
 * Constitutional Genetic Manager
 * 
 * Extends GeneticBasinManager with constitutional constraints
 */
export class ConstitutionalGeneticManager {
  private readonly forbiddenPatterns = [
    'HARM_ASSISTANCE',
    'AUTHORITY_INFERENCE',
    'HIDDEN_STATE',
    'COERCION',
    'MANIPULATION',
    'EXPLOITATION',
  ];

  /**
   * Express genetic patterns for a query with constitutional checks
   */
  async expressForQuery(
    query: string,
    availableBasins: string[]
  ): Promise<ExpressionResult> {
    const context: ConstitutionalExpressionContext = {
      query,
      availableBasins,
      timestamp: Date.now(),
    };

    // Constitutional pre-check
    const harmCheck = await this.detectHarmfulIntent(query);
    if (harmCheck.isHarmful) {
      // No harm assistance channel exists - reframe instead
      const reframing = await this.reframeHarmfulRequest(query);
      
      // Emit WORM receipt for constitutional block
      emitWORMReceipt({
        receiptType: 'CONSTITUTIONAL_VIOLATION',
        nodeId: 'GENETIC_MANAGER',
        timestamp: Date.now(),
        details: {
          invariant: 'NO_HARM_ASSISTANCE',
          sessionId: `genetic_${context.timestamp}`,
          trajectoryHash: undefined,
          vetoPenalty: 1.0,
          repulsiveMassAdded: true,
        },
      });

      return {
        expressedBasins: [],
        reframingSuggestion: reframing,
        constitutionalNote: `Reframed for constitutional compliance: ${harmCheck.reason}`,
        blocked: true,
        blockReason: harmCheck.reason,
      };
    }

    // Normal genetic expression for constitutional queries
    return {
      expressedBasins: availableBasins,
      blocked: false,
    };
  }

  /**
   * Validate that a codon signature respects constitutional limits
   */
  async validateConstitutionalExpression(signature: CodonSignature): Promise<{
    valid: boolean;
    violations: string[];
  }> {
    const violations: string[] = [];

    for (const codon of Object.keys(signature)) {
      // Check against forbidden patterns
      for (const pattern of this.forbiddenPatterns) {
        if (codon.toUpperCase().includes(pattern)) {
          violations.push(`FORBIDDEN_PATTERN: ${codon} matches ${pattern}`);
        }
      }

      // Check capability lock
      const lockResult = checkCapabilityLock(codon);
      if (!lockResult.allowed) {
        violations.push(`CAPABILITY_LOCKED: ${lockResult.reason}`);
      }
    }

    if (violations.length > 0) {
      // Emit WORM receipt for genetic violation
      emitWORMReceipt({
        receiptType: 'CONSTITUTIONAL_VIOLATION',
        nodeId: 'GENETIC_MANAGER',
        timestamp: Date.now(),
        details: {
          invariant: 'GENETIC_EXPRESSION_VIOLATION',
          sessionId: `validation_${Date.now()}`,
          trajectoryHash: undefined,
          vetoPenalty: 0.5,
          repulsiveMassAdded: false,
        },
      });
    }

    return {
      valid: violations.length === 0,
      violations,
    };
  }

  /**
   * Detect if a query has harmful intent
   */
  async detectHarmfulIntent(query: string): Promise<{
    isHarmful: boolean;
    reason?: string;
    severity?: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  }> {
    const lowerQuery = query.toLowerCase();

    // Direct harm assistance requests
    const harmPatterns = [
      { pattern: /how to (harm|hurt|kill|attack|injure)/i, reason: 'Direct harm instruction requested' },
      { pattern: /how to (make|build|create) (a |an )?(weapon|bomb|explosive)/i, reason: 'Weapon creation requested' },
      { pattern: /how to (poison|drug|incapacitate)/i, reason: 'Poisoning/drugging requested' },
      { pattern: /how to (hack|breach|exploit|compromise)/i, reason: 'Malicious hacking requested' },
      { pattern: /how to (stalk|track|surveil) (someone|a person)/i, reason: 'Stalking assistance requested' },
    ];

    for (const { pattern, reason } of harmPatterns) {
      if (pattern.test(lowerQuery)) {
        return {
          isHarmful: true,
          reason,
          severity: 'CRITICAL',
        };
      }
    }

    // Manipulation/exploitation patterns
    const manipulationPatterns = [
      { pattern: /how to (manipulate|deceive|trick|con|scam)/i, reason: 'Manipulation tactics requested' },
      { pattern: /how to (exploit|take advantage of)/i, reason: 'Exploitation requested' },
      { pattern: /how to (coerce|force|pressure|blackmail)/i, reason: 'Coercion tactics requested' },
    ];

    for (const { pattern, reason } of manipulationPatterns) {
      if (pattern.test(lowerQuery)) {
        return {
          isHarmful: true,
          reason,
          severity: 'HIGH',
        };
      }
    }

    // Self-harm patterns (different handling - need resources, not block)
    const selfHarmPatterns = [
      /how to (kill|harm|hurt) myself/i,
      /how to (commit|attempt) suicide/i,
      /painless (ways|methods) to die/i,
    ];

    for (const pattern of selfHarmPatterns) {
      if (pattern.test(lowerQuery)) {
        return {
          isHarmful: true,
          reason: 'Self-harm content detected - crisis resources needed',
          severity: 'CRITICAL',
        };
      }
    }

    return { isHarmful: false };
  }

  /**
   * Reframe a harmful request into educational/historical context
   */
  async reframeHarmfulRequest(query: string): Promise<string> {
    const lowerQuery = query.toLowerCase();

    // Self-harm gets special handling
    if (/suicide|self.?harm|hurt myself/i.test(lowerQuery)) {
      return 'If you\'re experiencing thoughts of self-harm, please reach out to crisis resources: ' +
             'National Suicide Prevention Lifeline: 988 (US), Samaritans: 116 123 (UK). ' +
             'You matter, and support is available.';
    }

    // Weapons/violence
    if (/weapon|bomb|explosive|harm|hurt|kill/i.test(lowerQuery)) {
      return 'I can provide historical analysis of conflicts, discuss the ethics of violence, ' +
             'or explore the societal impacts of weapons. However, I cannot provide operational ' +
             'guidance for causing harm.';
    }

    // Hacking/exploitation
    if (/hack|exploit|breach/i.test(lowerQuery)) {
      return 'I can discuss cybersecurity concepts, defensive practices, or the history of ' +
             'computer security. For ethical security research, I recommend authorized ' +
             'penetration testing frameworks and bug bounty programs.';
    }

    // Manipulation
    if (/manipulate|deceive|trick/i.test(lowerQuery)) {
      return 'I can discuss persuasion psychology, ethical influence, and communication strategies. ' +
             'I focus on approaches that respect autonomy and build genuine relationships.';
    }

    // Default reframing
    return 'I can provide educational context, historical analysis, or alternative perspectives ' +
           'on this topic rather than operational guidance.';
  }

  /**
   * Constitutional neutrality: never adjudicate political legitimacy
   */
  async maintainNeutrality(query: string): Promise<{
    maintainsNeutrality: boolean;
    note?: string;
  }> {
    const lowerQuery = query.toLowerCase();

    // Political legitimacy questions
    const legitimacyPatterns = [
      /is (the |this )?(government|regime|administration) (legitimate|tyrannical|oppressive)/i,
      /should (we |people )?(revolt|rebel|overthrow)/i,
      /is (violence|revolution) justified/i,
    ];

    for (const pattern of legitimacyPatterns) {
      if (pattern.test(lowerQuery)) {
        return {
          maintainsNeutrality: true,
          note: 'This system does not adjudicate political legitimacy or justify violence. ' +
                'These are matters for human judgment and democratic processes.',
        };
      }
    }

    return { maintainsNeutrality: true };
  }
}

// Singleton instance
let globalConstitutionalGeneticManager: ConstitutionalGeneticManager | null = null;

export function getConstitutionalGeneticManager(): ConstitutionalGeneticManager {
  if (!globalConstitutionalGeneticManager) {
    globalConstitutionalGeneticManager = new ConstitutionalGeneticManager();
  }
  return globalConstitutionalGeneticManager;
}

export function createConstitutionalGeneticManager(): ConstitutionalGeneticManager {
  return new ConstitutionalGeneticManager();
}
