/**
 * Verification Script for Socratic Learning Bridge
 */

import {
  SocraticCorrector,
  CrossDialogueMemory,
  type SynthesisDeposit,
} from '../server/biollm/learning/socratic-learning-loop';

async function main() {
  console.log('Socratic Learning Bridge - Verification\n');

  // Test 1: Coherence Gate
  console.log('1. Testing Coherence Gate...');
  const corrector = new SocraticCorrector();
  let blockedCount = 0;
  
  corrector.wire({
    updateHebbianWeight: async () => {},
    emitLearningEvent: (type) => { if (type === 'COHERENCE_GATE_BLOCKED') blockedCount++; },
    accelerateConvergence: async () => {},
  });

  const lowCoherenceDialogue = {
    id: 'test1',
    thesis: 'Test',
    turns: [{ turnNumber: 1, speaker: 'COGITO', voice: 'REASONER', query: 'Test', selectedBasinId: 'A', selectionProbability: 0.8, wasCompetitive: false, competitorBasinId: null, phase: 'SYNTHESIS', dialecticMove: 'PROPOSE', dialecticPressure: 0.2, coherenceScore: 0.65, blindSpots: [], temperature: 1, entropy: 0.5, branchSuggested: false, hebbianUpdate: true, rewardSignal: 0.1 }],
    totalTurns: 1,
    phaseHistory: ['SYNTHESIS'],
    reachedSynthesis: true,
    reachedAnamnesis: false,
    loopClosure: false,
    loopClosureConfidence: 0,
    finalCoherence: 0.65,
    finalEffectiveDistance: 150,
    initialEffectiveDistance: 200,
    peakDialecticPressure: 0.3,
    uniqueBasinsActivated: 1,
    branchesTriggered: 0,
    emergentStatements: [],
    startedAt: Date.now(),
    completedAt: Date.now(),
    durationMs: 1000,
    voiceDivergence: 0.1,
    voiceOverlap: 0.6,
  };

  const result1 = await corrector.applyCorrection(lowCoherenceDialogue as any, 'KNOWLEDGE');
  console.log(`   Coherence 0.65: ${result1 === null && blockedCount === 1 ? 'BLOCKED ✓' : 'FAILED ✗'}`);

  // Test 2: SIP Identity
  console.log('2. Testing SIP Identity...');
  const corrector2 = new SocraticCorrector();
  corrector2.wire({
    updateHebbianWeight: async () => {},
    emitLearningEvent: () => {},
    accelerateConvergence: async () => {},
  });

  const dialogue2 = { ...lowCoherenceDialogue, finalCoherence: 0.8 };
  const result2 = await corrector2.applyCorrection(dialogue2 as any, 'KNOWLEDGE');
  console.log(`   SIP Hash exists: ${result2?.sipHash ? 'YES ✓' : 'NO ✗'}`);
  console.log(`   Serial format: ${result2?.serialNumber?.full?.match(/^KNOW-/) ? 'VALID ✓' : 'INVALID ✗'}`);

  // Test 3: Anamnesis Detection
  console.log('3. Testing Anamnesis Detection...');
  const memory = new CrossDialogueMemory();
  
  const deposit: SynthesisDeposit = {
    dialogueId: 'd1',
    thesis: 'Knowledge is navigation',
    timestamp: Date.now(),
    sipHash: 'h1',
    serialNumber: { denomination: 'KNOWLEDGE', series: '2026A', coordinateHash: 'A', checkDigit: 'AB', full: 'KNOW-2026A-A-AB' },
    convergenceBasins: ['BASIN_A', 'BASIN_B', 'BASIN_C'],
    corridors: [],
    finalCoherence: 0.8,
    voiceDivergenceAtSynthesis: 0.1,
    voiceOverlapAtSynthesis: 0.6,
    tightening: 0.1,
    thesisCategory: 'KNOWLEDGE',
    isHighStressThesis: false,
    highStressType: null,
    strangeLoopDistanceBefore: null,
    strangeLoopDistanceAfter: null,
    strangeLoopDelta: null,
    temperaturePhaseCrossings: 0,
  };
  memory.registerSynthesis(deposit);

  const anamnesis = memory.checkForAnamnesis(
    { ...lowCoherenceDialogue, thesis: 'Different thesis' } as any,
    ['BASIN_A', 'BASIN_B'],
    0.85
  );
  console.log(`   Anamnesis detected: ${anamnesis ? 'YES ✓' : 'NO ✗'}`);

  console.log('\nVerification complete!');
}

main().catch(console.error);
