import { describe, it, expect } from 'vitest';
import { getVerb, getGerund, getDescription, SEMANTIC_LEXICON } from '../semantic-lexicon';
import { determineTone, toneFromOAM, toneFromDistance } from '../rhetorical-tone';
import { generateNarrative } from '../narrative-generator';
import { observeNavigation } from '../../diagnostics/adam-observer';
import { SemanticMoveName } from '../../semantic/semantic-moves';

describe('SemanticLexicon', () => {
  describe('SEMANTIC_LEXICON', () => {
    it('has entries for all 10 moves', () => {
      const moves: SemanticMoveName[] = [
        'CONTRAST', 'CLARIFY', 'EXPLAIN', 'GENERALIZE', 'SPECIALIZE',
        'REFRAME', 'ANALOGIZE', 'NEGATE', 'STRENGTHEN', 'WEAKEN'
      ];
      
      for (const move of moves) {
        expect(SEMANTIC_LEXICON[move]).toBeDefined();
        expect(SEMANTIC_LEXICON[move].verbs.length).toBeGreaterThan(0);
        expect(SEMANTIC_LEXICON[move].gerunds.length).toBeGreaterThan(0);
        expect(SEMANTIC_LEXICON[move].descriptions.length).toBeGreaterThan(0);
      }
    });
  });

  describe('getVerb', () => {
    it('returns a verb for CLARIFY', () => {
      const verb = getVerb('CLARIFY');
      expect(['clarify', 'verify', 'confirm', 'validate']).toContain(verb);
    });
  });

  describe('getGerund', () => {
    it('returns a gerund for EXPLAIN', () => {
      const gerund = getGerund('EXPLAIN');
      expect(['explaining', 'elaborating', 'tracing', 'connecting']).toContain(gerund);
    });
  });

  describe('getDescription', () => {
    it('returns a description for CONTRAST', () => {
      const desc = getDescription('CONTRAST');
      expect(desc.length).toBeGreaterThan(0);
    });
  });
});

describe('RhetoricalTone', () => {
  describe('toneFromOAM', () => {
    it('UNSTABLE produces URGENT', () => {
      expect(toneFromOAM('UNSTABLE')).toBe('URGENT');
    });

    it('CAPTURED produces CONFIDENT', () => {
      expect(toneFromOAM('CAPTURED')).toBe('CONFIDENT');
    });

    it('FLOWING produces FLOWING', () => {
      expect(toneFromOAM('FLOWING')).toBe('FLOWING');
    });
  });

  describe('toneFromDistance', () => {
    it('large distance produces URGENT', () => {
      expect(toneFromDistance(0.9)).toBe('URGENT');
    });

    it('small distance produces CONFIDENT', () => {
      expect(toneFromDistance(0.05)).toBe('CONFIDENT');
    });
  });

  describe('determineTone', () => {
    it('returns most urgent tone among factors', () => {
      const tone = determineTone('CAPTURED', 0.9, 10, 100);
      expect(tone.register).toBe('URGENT');
    });

    it('returns CONFIDENT when all factors are good', () => {
      const tone = determineTone('CAPTURED', 0.05, 90, 100);
      expect(tone.register).toBe('CONFIDENT');
    });
  });
});

describe('NarrativeGenerator', () => {
  describe('generateNarrative', () => {
    it('generates narrative from observation', () => {
      const observation = observeNavigation('neutral', 'truth', {
        maxDepth: 5,
        atpBudget: 50,
        horizonRadius: 500
      });
      
      const narrative = generateNarrative(observation);
      
      expect(narrative.opening).toBeDefined();
      expect(narrative.opening.length).toBeGreaterThan(0);
      expect(narrative.segments).toBeDefined();
      expect(narrative.conclusion).toBeDefined();
      expect(narrative.fullNarrative).toBeDefined();
      
      console.log('\n=== ADAM SPEAKS ===\n');
      console.log(narrative.fullNarrative);
      console.log('\n=== END ===\n');
    });

    it('generates different narratives for different journeys', () => {
      const obs1 = observeNavigation('ignorance', 'knowledge', { atpBudget: 50 });
      const obs2 = observeNavigation('chaos', 'order', { atpBudget: 50 });
      
      const narr1 = generateNarrative(obs1);
      const narr2 = generateNarrative(obs2);
      
      expect(narr1.fullNarrative).not.toBe(narr2.fullNarrative);
    });

    it('narrative reflects success or failure', () => {
      const observation = observeNavigation('falsehood', 'wisdom', {
        atpBudget: 10,
        maxDepth: 3
      });
      
      const narrative = generateNarrative(observation);
      
      expect(
        narrative.conclusion.includes('depleted') ||
        narrative.conclusion.includes('unable') ||
        narrative.conclusion.includes('limit') ||
        narrative.conclusion.includes('stop')
      ).toBe(true);
      
      console.log('\n=== ADAM STRUGGLES ===\n');
      console.log(narrative.fullNarrative);
      console.log('\n=== END ===\n');
    });
  });

  describe('segment details', () => {
    it('each segment has tone and internal state', () => {
      const observation = observeNavigation('neutral', 'order', { atpBudget: 30 });
      const narrative = generateNarrative(observation);
      
      for (const segment of narrative.segments) {
        expect(segment.tone).toBeDefined();
        expect(segment.tone.register).toBeDefined();
        expect(segment.internal).toBeDefined();
        expect(segment.utterance).toBeDefined();
      }
    });
  });
});

describe('Full Dialogue Test', () => {
  it('Adam describes the path from Chaos to Order', () => {
    const observation = observeNavigation('chaos', 'order', {
      maxDepth: 12,
      atpBudget: 100,
      horizonRadius: 1500
    });
    
    const narrative = generateNarrative(observation);
    
    console.log('\n╔══════════════════════════════════════════════════════════════════╗');
    console.log('║  DIALOGUE TEST: "Describe the path from Chaos to Order"         ║');
    console.log('╠══════════════════════════════════════════════════════════════════╣');
    console.log('');
    console.log(narrative.fullNarrative);
    console.log('');
    console.log('╚══════════════════════════════════════════════════════════════════╝');
    
    expect(narrative.fullNarrative.length).toBeGreaterThan(100);
  });
});
