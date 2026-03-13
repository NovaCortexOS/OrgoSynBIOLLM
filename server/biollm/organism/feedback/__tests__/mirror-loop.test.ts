import { describe, it, expect } from 'vitest';
import { 
  analyzeTerminationReason, 
  analyzeFailure, 
  recommendEscalation,
  canEscalate,
  BottleneckType 
} from '../feedback-analyzer';
import { 
  RecursiveExecutor, 
  formatExecutionResult
} from '../recursive-executor';
import { observeNavigation } from '../../diagnostics/adam-observer';
import { generateNarrative } from '../../voice/narrative-generator';

describe('FeedbackAnalyzer', () => {
  describe('analyzeTerminationReason', () => {
    it('ATP_EXHAUSTED maps to ATP_INSUFFICIENT', () => {
      expect(analyzeTerminationReason('ATP_EXHAUSTED')).toBe('ATP_INSUFFICIENT');
    });

    it('HORIZON_EXCEEDED maps to HORIZON_TOO_NARROW', () => {
      expect(analyzeTerminationReason('HORIZON_EXCEEDED')).toBe('HORIZON_TOO_NARROW');
    });

    it('INVARIANT_VIOLATION maps to INVARIANT_BLOCKED', () => {
      expect(analyzeTerminationReason('INVARIANT_VIOLATION')).toBe('INVARIANT_BLOCKED');
    });
  });

  describe('recommendEscalation', () => {
    it('ATP_INSUFFICIENT recommends ATP increase', () => {
      const rec = recommendEscalation('ATP_INSUFFICIENT');
      expect(rec.increaseATP).toBeGreaterThan(1);
      expect(rec.upgradeTier).toBe(true);
    });

    it('HORIZON_TOO_NARROW recommends horizon expansion', () => {
      const rec = recommendEscalation('HORIZON_TOO_NARROW');
      expect(rec.expandHorizon).toBeGreaterThan(1);
    });

    it('INVARIANT_BLOCKED recommends no escalation', () => {
      const rec = recommendEscalation('INVARIANT_BLOCKED');
      expect(rec.increaseATP).toBe(1);
      expect(rec.upgradeTier).toBe(false);
    });
  });

  describe('canEscalate', () => {
    it('returns false for INVARIANT_BLOCKED', () => {
      const signal = {
        bottleneck: 'INVARIANT_BLOCKED' as BottleneckType,
        recommendation: recommendEscalation('INVARIANT_BLOCKED'),
        confidence: 0.9,
        reason: 'test'
      };
      expect(canEscalate(signal)).toBe(false);
    });

    it('returns true for ATP_INSUFFICIENT', () => {
      const signal = {
        bottleneck: 'ATP_INSUFFICIENT' as BottleneckType,
        recommendation: recommendEscalation('ATP_INSUFFICIENT'),
        confidence: 0.9,
        reason: 'test'
      };
      expect(canEscalate(signal)).toBe(true);
    });
  });

  describe('analyzeFailure', () => {
    it('analyzes real navigation failure', () => {
      const observation = observeNavigation('chaos', 'order', {
        atpBudget: 50,
        maxDepth: 5
      });
      
      if (!observation.result.success) {
        const narrative = generateNarrative(observation);
        const signal = analyzeFailure(observation.result, narrative);
        
        expect(signal.bottleneck).toBeDefined();
        expect(signal.confidence).toBeGreaterThan(0);
        expect(signal.reason.length).toBeGreaterThan(0);
        
        console.log('\n=== FAILURE ANALYSIS ===');
        console.log(`Bottleneck: ${signal.bottleneck}`);
        console.log(`Confidence: ${signal.confidence}`);
        console.log(`Reason: ${signal.reason}`);
        console.log('========================\n');
      }
    });
  });
});

describe('RecursiveExecutor', () => {
  describe('execute', () => {
    it('attempts escalation on failure', () => {
      const executor = new RecursiveExecutor({
        maxEscalations: 3,
        maxTotalATP: 300,
        maxTotalStates: 5000
      });
      
      const result = executor.execute('chaos', 'order', {
        atpBudget: 50,
        maxDepth: 5,
        horizonRadius: 500
      });
      
      console.log('\n' + formatExecutionResult(result));
      
      expect(result.attempts.length).toBeGreaterThanOrEqual(1);
      expect(result.escalationHistory.length).toBeGreaterThan(0);
    });

    it('respects fatigue guard', () => {
      const executor = new RecursiveExecutor({
        maxEscalations: 2,
        maxTotalATP: 100,
        maxTotalStates: 200
      });
      
      const result = executor.execute('falsehood', 'wisdom', {
        atpBudget: 30,
        maxDepth: 3
      });
      
      console.log('\n' + formatExecutionResult(result));
      
      expect(result.attempts.length).toBeLessThanOrEqual(2);
      expect(
        result.terminationReason === 'MAX_ESCALATIONS_REACHED' ||
        result.terminationReason === 'FATIGUE_ATP_LIMIT' ||
        result.terminationReason === 'FATIGUE_STATES_LIMIT'
      ).toBe(true);
    });

    it('tracks total resources across attempts', () => {
      const executor = new RecursiveExecutor({
        maxEscalations: 3,
        maxTotalATP: 500,
        maxTotalStates: 5000
      });
      
      const result = executor.execute('ignorance', 'knowledge', {
        atpBudget: 50,
        maxDepth: 8
      });
      
      console.log('\n' + formatExecutionResult(result));
      
      expect(result.totalATPUsed).toBeGreaterThan(0);
      expect(result.totalStatesExplored).toBeGreaterThan(0);
      
      const sumATP = result.attempts.reduce((sum, a) => sum + a.result.atpUsed, 0);
      expect(result.totalATPUsed).toBeCloseTo(sumATP, 0.1);
    });
  });

  describe('Persistence of Will test', () => {
    it('Adam persists through multiple escalations', () => {
      const executor = new RecursiveExecutor({
        maxEscalations: 4,
        maxTotalATP: 1000,
        maxTotalStates: 10000
      });
      
      console.log('\n╔══════════════════════════════════════════════════════════════════╗');
      console.log('║  PERSISTENCE OF WILL TEST: chaos → order                         ║');
      console.log('╚══════════════════════════════════════════════════════════════════╝\n');
      
      const result = executor.execute('chaos', 'order', {
        atpBudget: 50,
        maxDepth: 6,
        horizonRadius: 500
      });
      
      console.log(formatExecutionResult(result));
      
      console.log('\n=== ATTEMPT NARRATIVES ===\n');
      for (const attempt of result.attempts) {
        console.log(`--- Attempt ${attempt.attemptNumber} ---`);
        console.log(`Config: ATP=${attempt.config.atpBudget}, Depth=${attempt.config.maxDepth}, Horizon=${attempt.config.horizonRadius}`);
        console.log(`Result: ${attempt.result.terminationReason}`);
        if (attempt.escalationSignal) {
          console.log(`Escalation: ${attempt.escalationSignal.bottleneck} → ${attempt.escalationSignal.reason}`);
        }
        console.log('');
      }
      
      expect(result.attempts.length).toBeGreaterThan(1);
    });
  });
});

describe('formatExecutionResult', () => {
  it('produces readable output', () => {
    const executor = new RecursiveExecutor();
    const result = executor.execute('neutral', 'truth', { atpBudget: 30 });
    const formatted = formatExecutionResult(result);
    
    expect(formatted).toContain('RECURSIVE EXECUTION RESULT');
    expect(formatted).toContain('ESCALATION HISTORY');
    expect(formatted.length).toBeGreaterThan(100);
  });
});
