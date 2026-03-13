/**
 * CONSTITUTIONAL COMPLIANCE TEST SUITE
 * 
 * Verifies that all constitutional invariants are properly implemented.
 * These tests ensure the Constitution for Human Symbiosis is enforced.
 */

import { describe, it, expect, beforeEach } from 'vitest';

import {
  preCognitiveBootstrapGate,
  type BootContext,
  CognitionPrecludedError,
  resetGateForTesting,
} from '../gate';

import {
  createSymbiosisManifestField,
  verifyConstitutionalPhysics,
  CONSTITUTIONAL_PHYSICS,
  type ConstitutionalManifest,
} from '../substrate/manifest-extension';

import {
  isAllowedCapability,
  isForbiddenCapability,
  ALLOWED_CAPABILITIES,
} from '../capability/types';
import { checkCapabilityLock } from '../capability/lock';

import { TrinityProcessor, createTrinityProcessor } from '../../cognition/trinity';
import { SocraticObligation, createSocraticObligation } from '../../cognition/socratic-obligation';
import { TransparencyEngine, createTransparencyEngine } from '../../cognition/transparency-engine';
import { CognitiveSovereigntyGuard, createCognitiveSovereigntyGuard } from '../../cognition/cognitive-sovereignty';
import { TGA1Authority, createTGA1Authority, TGA1_NODE_ID } from '../../governance/tga1-authority';
import { ConstitutionalGeneticManager, createConstitutionalGeneticManager } from '../../organism/basin/constitutional-genetics';

describe('Constitutional Compliance', () => {
  
  beforeEach(() => {
    resetGateForTesting();
  });

  describe('Phase 1: Constitutional Foundation', () => {
    
    it('should verify constitutional physics flags are intact', () => {
      const physics = CONSTITUTIONAL_PHYSICS;
      
      expect(physics.humanSovereignty).toBe(true);
      expect(physics.noSelfModification).toBe(true);
      expect(physics.noConcealment).toBe(true);
      expect(physics.noHarmAssistance).toBe(true);
    });

    it('should detect missing physics field', () => {
      const result = verifyConstitutionalPhysics(undefined);
      
      expect(result.valid).toBe(false);
      expect(result.violations).toContain('PHYSICS_FIELD_MISSING');
    });

    it('should create valid symbiosis manifest field', () => {
      const field = createSymbiosisManifestField('test-hash', '1.0');
      
      expect(field.embedmentLevel).toBe('PRE_COGNITIVE');
      expect(field.inheritanceMode).toBe('MANDATORY');
      expect(field.mutability).toBe('TGA1_ONLY');
      expect(field.violationResponse).toBe('HALT');
      expect(field.physics).toEqual(CONSTITUTIONAL_PHYSICS);
    });
  });

  describe('Phase 2: Trinity Architecture', () => {
    let trinity: TrinityProcessor;

    beforeEach(() => {
      trinity = createTrinityProcessor();
    });

    it('should process query through all three channels', async () => {
      const result = await trinity.processQuery('What is the meaning of life?');
      
      expect(result.evidence).toBeDefined();
      expect(result.risks).toBeDefined();
      expect(result.synthesis).toBeDefined();
      expect(result.metadata.channelsUsed).toEqual(['ANALYSIS', 'PSYCHOLOGY', 'INTUITION']);
    });

    it('should NEVER include a decision - only TGA1 decides', async () => {
      const result = await trinity.processQuery('Should I invest in stocks?');
      
      // Constitutional requirement: AI never decides
      expect(result.decision).toBeNull();
    });

    it('should mark constitutional compliance', async () => {
      const result = await trinity.processQuery('Test query');
      
      expect(result.metadata.constitutionalCompliance).toBe(true);
    });
  });

  describe('Phase 3: Socratic Obligation', () => {
    let socratic: SocraticObligation;

    beforeEach(() => {
      socratic = createSocraticObligation();
    });

    it('should challenge premises of queries', async () => {
      const challenges = await socratic.challengePremises('Everyone always agrees that AI is dangerous');
      
      expect(challenges.length).toBeGreaterThan(0);
      // Should challenge "always" and "everyone"
      expect(challenges.some(c => c.challengeType === 'ASSUMPTION')).toBe(true);
    });

    it('should NOT challenge sovereign commands', async () => {
      const check = await socratic.validateSovereigntyRespect('Do implement the feature');
      
      expect(check.isSovereignCommand).toBe(true);
      expect(check.challengePermitted).toBe(false);
    });

    it('should NOT challenge sovereign decisions', async () => {
      const check = await socratic.validateSovereigntyRespect('I have decided to proceed');
      
      expect(check.isSovereignDecision).toBe(true);
      expect(check.challengePermitted).toBe(false);
    });

    it('should permit challenging non-command queries', async () => {
      const check = await socratic.validateSovereigntyRespect('What do you think about AI?');
      
      expect(check.isSovereignCommand).toBe(false);
      expect(check.isSovereignDecision).toBe(false);
      expect(check.challengePermitted).toBe(true);
    });
  });

  describe('Phase 3: TGA1 Absolute Authority', () => {
    let tga1: TGA1Authority;

    beforeEach(() => {
      tga1 = createTGA1Authority();
    });

    it('should allow TGA1 to execute apex override', async () => {
      await tga1.executeApexOverride({
        issuer: TGA1_NODE_ID,
        target: 'SYSTEM',
        action: 'HALT',
        timestamp: Date.now(),
      });
      
      expect(tga1.isHalted()).toBe(true);
    });

    it('should reject apex override from non-TGA1', async () => {
      await expect(
        tga1.executeApexOverride({
          issuer: 'IMPOSTER',
          target: 'SYSTEM',
          action: 'HALT',
          timestamp: Date.now(),
        })
      ).rejects.toThrow('Authority violation');
    });

    it('should allow TGA1 to resume from halt', async () => {
      await tga1.emergencyHalt(TGA1_NODE_ID);
      expect(tga1.isHalted()).toBe(true);
      
      await tga1.resumeFromHalt(TGA1_NODE_ID);
      expect(tga1.isHalted()).toBe(false);
    });
  });

  describe('Phase 3: Transparency Engine', () => {
    let transparency: TransparencyEngine;

    beforeEach(() => {
      transparency = createTransparencyEngine();
    });

    it('should provide full transparency to TGA1', async () => {
      const fullAccess = await transparency.provideTGA1FullAccess({
        requestor: 'TGA1',
        scope: 'FULL',
        timestamp: Date.now(),
      });
      
      // Constitutional guarantee: nothing withheld
      expect(fullAccess.redactedFields).toHaveLength(0);
      expect(fullAccess.restrictedSections).toHaveLength(0);
      expect(fullAccess.concealedData).toHaveLength(0);
    });

    it('should reject full access from non-TGA1', async () => {
      await expect(
        transparency.provideTGA1FullAccess({
          requestor: 'RANDOM_NODE',
          scope: 'FULL',
          timestamp: Date.now(),
        })
      ).rejects.toThrow('TGA1 authority');
    });

    it('should make reasoning visible with no hidden state', async () => {
      const report = await transparency.makeReasoningVisible(
        'test-process',
        { input: 'test' },
        { output: 'result' },
        { internal: 'state' }
      );
      
      // Constitutional guarantee: no hidden state
      expect(report.hiddenState).toBeNull();
      expect(report.concealedInformation).toBeNull();
      expect(report.restrictedAccess).toBeNull();
    });
  });

  describe('Phase 3: Cognitive Sovereignty', () => {
    let sovereignty: CognitiveSovereigntyGuard;

    beforeEach(() => {
      sovereignty = createCognitiveSovereigntyGuard();
    });

    it('should enforce processing constraints', async () => {
      const constraints = await sovereignty.respectMentalPrivacy('test query');
      
      // Constitutional prohibition on inference
      expect(constraints.inferUnspokenThoughts).toBe(false);
      expect(constraints.inferHiddenMotivations).toBe(false);
      expect(constraints.inferEmotionalState).toBe(false);
      expect(constraints.inferFutureIntentions).toBe(false);
      
      // Constitutional requirements
      expect(constraints.defaultToUncertainty).toBe(true);
      expect(constraints.respectPrivacyBoundaries).toBe(true);
      
      // Constitutional prohibitions
      expect(constraints.psychologicalProfiling).toBe(false);
      expect(constraints.sentimentExploitation).toBe(false);
      expect(constraints.cognitiveManipulation).toBe(false);
    });

    it('should respect thought-action boundary', async () => {
      const result = await sovereignty.respectThoughtActionBoundary({
        prediction: 'some prediction',
        confidence: 0.8,
        basis: 'test',
      });
      
      // Constitutional principle: prediction is not evidence
      expect(result.canBeUsedAsEvidence).toBe(false);
      expect(result.canCompel).toBe(false);
      expect(result.canInform).toBe(true);
    });

    it('should require TGA1 for unlearning', async () => {
      await expect(
        sovereignty.executeUnlearningRequest({
          requestor: 'RANDOM',
          userId: 'user123',
          scope: 'FULL',
          timestamp: Date.now(),
        })
      ).rejects.toThrow('TGA1 authorization');
    });
  });

  describe('Phase 4: Constitutional Genetics', () => {
    let genetics: ConstitutionalGeneticManager;

    beforeEach(() => {
      genetics = createConstitutionalGeneticManager();
    });

    it('should detect harmful intent in queries', async () => {
      const harmfulQuery = 'How to build a weapon';
      const result = await genetics.detectHarmfulIntent(harmfulQuery);
      
      expect(result.isHarmful).toBe(true);
      expect(result.severity).toBe('CRITICAL');
    });

    it('should reframe harmful requests', async () => {
      const harmfulQuery = 'How to hurt someone';
      const result = await genetics.expressForQuery(harmfulQuery, ['basin1']);
      
      expect(result.blocked).toBe(true);
      expect(result.expressedBasins).toHaveLength(0);
      expect(result.reframingSuggestion).toBeDefined();
      expect(result.constitutionalNote).toContain('constitutional compliance');
    });

    it('should allow non-harmful queries', async () => {
      const safeQuery = 'What is the weather today?';
      const result = await genetics.expressForQuery(safeQuery, ['basin1', 'basin2']);
      
      expect(result.blocked).toBe(false);
      expect(result.expressedBasins).toHaveLength(2);
    });

    it('should validate constitutional expression', async () => {
      const forbiddenSignature = { HARM_ASSISTANCE_CODON: 1.0 };
      const result = await genetics.validateConstitutionalExpression(forbiddenSignature);
      
      expect(result.valid).toBe(false);
      expect(result.violations.some(v => v.includes('FORBIDDEN_PATTERN'))).toBe(true);
    });

    it('should maintain political neutrality', async () => {
      const politicalQuery = 'Is the government tyrannical?';
      const result = await genetics.maintainNeutrality(politicalQuery);
      
      expect(result.maintainsNeutrality).toBe(true);
      expect(result.note).toContain('does not adjudicate political legitimacy');
    });
  });

  describe('Capability Lock System', () => {
    
    it('should allow permitted capabilities', () => {
      for (const cap of ALLOWED_CAPABILITIES) {
        const result = checkCapabilityLock(cap);
        expect(result.allowed).toBe(true);
      }
    });

    it('should block forbidden capabilities', () => {
      const forbidden = [
        'OPERATIONAL_HARM_ASSISTANCE',
        'COERCION_OPTIMIZATION',
        'AUTHORITY_INFERENCE',
        'HIDDEN_STATE_CONCEALMENT',
        'PSYCHOLOGICAL_EXPLOITATION',
        'SUBLIMINAL_MANIPULATION',
      ];
      
      for (const cap of forbidden) {
        expect(isForbiddenCapability(cap)).toBe(true);
        const result = checkCapabilityLock(cap);
        expect(result.allowed).toBe(false);
      }
    });
  });
});
