/**
 * Full Verification Script for Socratic Learning Bridge
 */

import {
  SocraticCorrector,
  CrossDialogueMemory,
  type SynthesisDeposit,
} from '../server/biollm/learning/socratic-learning-loop';

function createDialogue(overrides: any = {}) {
  return {
    id: 'test_' + Date.now(),
    thesis: 'Test thesis',
    turns: [
      { turnNumber: 1, speaker: 'COGITO', voice: 'REASONER', query: 'Test', selectedBasinId: 'BASIN_A', selectionProbability: 0.8, wasCompetitive: false, competitorBasinId: null, phase: 'SYNTHESIS', dialecticMove: 'PROPOSE', dialecticPressure: 0.2, coherenceScore: 0.8, blindSpots: [], temperature: 1, entropy: 0.5, branchSuggested: false, hebbianUpdate: true, rewardSignal: 0.1 },
      { turnNumber: 2, speaker: 'ERGO_SUM', voice: 'REFLECTOR', query: 'Test2', selectedBasinId: 'BASIN_B', selectionProbability: 0.85, wasCompetitive: false, competitorBasinId: null, phase: 'SYNTHESIS', dialecticMove: 'SYNTHESIZE', dialecticPressure: 0.1, coherenceScore: 0.8, blindSpots: [], temperature: 0.7, entropy: 0.3, branchSuggested: false, hebbianUpdate: true, rewardSignal: 0.15 },
    ],
    totalTurns: 2,
    phaseHistory: ['THESIS', 'SYNTHESIS'],
    reachedSynthesis: true,
    reachedAnamnesis: false,
    loopClosure: false,
    loopClosureConfidence: 0,
    finalCoherence: 0.8,
    finalEffectiveDistance: 150,
    initialEffectiveDistance: 200,
    peakDialecticPressure: 0.3,
    uniqueBasinsActivated: 2,
    branchesTriggered: 0,
    emergentStatements: [],
    startedAt: Date.now(),
    completedAt: Date.now() + 1000,
    durationMs: 1000,
    voiceDivergence: 0.1,
    voiceOverlap: 0.6,
    ...overrides,
  };
}

let passed = 0, failed = 0;
function assert(name: string, condition: boolean) {
  if (condition) { console.log(`   ✓ ${name}`); passed++; }
  else { console.log(`   ✗ ${name}`); failed++; }
}

async function main() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  SOCRATIC LEARNING BRIDGE - FULL VERIFICATION');
  console.log('═══════════════════════════════════════════════════════════════\n');

  // ── 1. COHERENCE GATE ────────────────────────────────────────────────────
  console.log('1. Coherence Gate');
  {
    const corrector = new SocraticCorrector();
    let blocked = false;
    corrector.wire({
      updateHebbianWeight: async () => {},
      emitLearningEvent: (t) => { if (t === 'COHERENCE_GATE_BLOCKED') blocked = true; },
      accelerateConvergence: async () => {},
    });
    
    const low = createDialogue({ finalCoherence: 0.65 });
    const high = createDialogue({ finalCoherence: 0.75 });
    
    const r1 = await corrector.applyCorrection(low as any, 'KNOWLEDGE');
    assert('Blocks coherence < 0.7', r1 === null && blocked);
    
    blocked = false;
    const r2 = await corrector.applyCorrection(high as any, 'KNOWLEDGE');
    assert('Allows coherence >= 0.7', r2 !== null && !blocked);
  }

  // ── 2. PROXIMITY GATE ────────────────────────────────────────────────────
  console.log('\n2. Proximity Gate');
  {
    const corrector = new SocraticCorrector();
    let blocked = false;
    corrector.wire({
      updateHebbianWeight: async () => {},
      emitLearningEvent: (t) => { if (t === 'PROXIMITY_GATE_BLOCKED') blocked = true; },
      accelerateConvergence: async () => {},
      getBasinCenter: (id) => {
        // BASIN_A at origin, BASIN_FAR far away, BASIN_NEAR close
        if (id === 'BASIN_A') return { u: 128, v: 128, w: 128 };
        if (id === 'BASIN_NEAR') return { u: 130, v: 128, w: 128 }; // Distance ~2
        if (id === 'BASIN_FAR') return { u: 250, v: 250, w: 250 }; // Distance ~212
        return null;
      },
    });
    
    const nearDialogue = createDialogue({
      finalCoherence: 0.8,
      turns: [
        { ...createDialogue().turns[0], selectedBasinId: 'BASIN_A', phase: 'SYNTHESIS', voice: 'REASONER' },
        { ...createDialogue().turns[1], selectedBasinId: 'BASIN_NEAR', phase: 'SYNTHESIS', voice: 'REFLECTOR' },
      ],
    });
    
    const farDialogue = createDialogue({
      finalCoherence: 0.8,
      turns: [
        { ...createDialogue().turns[0], selectedBasinId: 'BASIN_A', phase: 'SYNTHESIS', voice: 'REASONER' },
        { ...createDialogue().turns[1], selectedBasinId: 'BASIN_FAR', phase: 'SYNTHESIS', voice: 'REFLECTOR' },
      ],
    });
    
    const r1 = await corrector.applyCorrection(nearDialogue as any, 'KNOWLEDGE');
    assert('Allows nearby basins (dist ~2)', r1 !== null);
    
    blocked = false;
    const r2 = await corrector.applyCorrection(farDialogue as any, 'KNOWLEDGE');
    assert('Blocks distant basins (dist ~212)', r2 === null && blocked);
  }

  // ── 3. ATP GATE ──────────────────────────────────────────────────────────
  console.log('\n3. ATP Gate');
  {
    const corrector = new SocraticCorrector();
    let triaged = false, fullyBlocked = false;
    let checkCount = 0;
    
    corrector.wire({
      updateHebbianWeight: async () => {},
      emitLearningEvent: (t) => {
        if (t === 'ATP_GATE_TRIAGE') triaged = true;
        if (t === 'ATP_GATE_BLOCKED') fullyBlocked = true;
      },
      accelerateConvergence: async () => {},
      checkATP: async () => { checkCount++; return checkCount > 1; },
      spendATP: async () => true,
      getBasinCenter: () => ({ u: 128, v: 128, w: 128 }),
    });
    
    const multiBasin = createDialogue({
      finalCoherence: 0.8,
      turns: [
        { ...createDialogue().turns[0], selectedBasinId: 'A', phase: 'SYNTHESIS', voice: 'REASONER' },
        { ...createDialogue().turns[1], selectedBasinId: 'B', phase: 'SYNTHESIS', voice: 'REFLECTOR' },
        { ...createDialogue().turns[0], selectedBasinId: 'C', phase: 'SYNTHESIS', voice: 'REASONER' },
      ],
    });
    
    const r1 = await corrector.applyCorrection(multiBasin as any, 'KNOWLEDGE');
    assert('Triages to single corridor when ATP low', triaged && r1?.corridors.length === 1);

    const corrector2 = new SocraticCorrector();
    corrector2.wire({
      updateHebbianWeight: async () => {},
      emitLearningEvent: (t) => { if (t === 'ATP_GATE_BLOCKED') fullyBlocked = true; },
      accelerateConvergence: async () => {},
      checkATP: async () => false,
      getBasinCenter: () => ({ u: 128, v: 128, w: 128 }),
    });
    
    fullyBlocked = false;
    const singleBasin = createDialogue({
      finalCoherence: 0.8,
      turns: [{ ...createDialogue().turns[0], selectedBasinId: 'A', phase: 'SYNTHESIS', voice: 'REASONER' }],
    });
    const r2 = await corrector2.applyCorrection(singleBasin as any, 'KNOWLEDGE');
    assert('Fully blocks when completely depleted', fullyBlocked && r2 === null);
  }

  // ── 4. SIP IDENTITY ──────────────────────────────────────────────────────
  console.log('\n4. SIP Identity');
  {
    const corrector = new SocraticCorrector();
    corrector.wire({
      updateHebbianWeight: async () => {},
      emitLearningEvent: () => {},
      accelerateConvergence: async () => {},
    });
    
    const d1 = createDialogue({ thesis: 'Thesis A' });
    const d2 = createDialogue({ thesis: 'Thesis B' });
    
    const r1 = await corrector.applyCorrection(d1 as any, 'KNOWLEDGE');
    const r2 = await corrector.applyCorrection(d2 as any, 'KNOWLEDGE');
    
    assert('Generates SIP hash', !!r1?.sipHash && !!r2?.sipHash);
    assert('Different theses get different hashes', r1?.sipHash !== r2?.sipHash);
    assert('Serial number format correct', r1?.serialNumber?.full?.startsWith('KNOW-'));
  }

  // ── 5. ANAMNESIS DETECTION ───────────────────────────────────────────────
  console.log('\n5. Anamnesis Detection');
  {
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

    // Different thesis, overlapping basins
    const a1 = memory.checkForAnamnesis(
      createDialogue({ id: 'd2', thesis: 'Different thesis' }) as any,
      ['BASIN_A', 'BASIN_B'],
      0.85
    );
    assert('Detects anamnesis with overlapping basins', a1 !== null);
    assert('Identifies correct recognized thesis', a1?.recognizedThesis === 'Knowledge is navigation');

    // Same thesis - should NOT detect
    const a2 = memory.checkForAnamnesis(
      createDialogue({ id: 'd3', thesis: 'Knowledge is navigation' }) as any,
      ['BASIN_A', 'BASIN_B'],
      0.85
    );
    assert('Does NOT detect for same thesis', a2 === null);
  }

  // ── 6. CORRIDOR DIFFERENTIATION ──────────────────────────────────────────
  console.log('\n6. Corridor Differentiation');
  {
    const corrector = new SocraticCorrector();
    const weights = new Map<string, number>();
    
    corrector.wire({
      updateHebbianWeight: async (a, b, d) => {
        const k = `${a}|${b}`;
        weights.set(k, (weights.get(k) || 0) + d);
      },
      emitLearningEvent: () => {},
      accelerateConvergence: async () => {},
      getBasinCenter: () => ({ u: 128, v: 128, w: 128 }),
    });

    // Reinforce different corridors different amounts
    const pairs = [['A','B'],['A','B'],['A','B'],['B','C'],['B','C'],['C','D']];
    for (const [a, b] of pairs) {
      const d = createDialogue({
        finalCoherence: 0.8,
        turns: [
          { ...createDialogue().turns[0], selectedBasinId: a, phase: 'SYNTHESIS', voice: 'REASONER' },
          { ...createDialogue().turns[1], selectedBasinId: b, phase: 'SYNTHESIS', voice: 'REFLECTOR' },
        ],
      });
      await corrector.applyCorrection(d as any, 'KNOWLEDGE');
    }

    const abW = weights.get('A|B') || 0;
    const cdW = weights.get('C|D') || 0;
    assert('Creates multiple corridors', weights.size >= 3);
    assert('A|B stronger than C|D (3x vs 1x)', abW > cdW);
  }

  // ── SUMMARY ──────────────────────────────────────────────────────────────
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log(`  RESULTS: ${passed} passed, ${failed} failed`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  process.exit(failed > 0 ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });

// Add test for SynthesisEvidence
async function testEvidence() {
  console.log('\n7. SynthesisEvidence Payload');
  
  const corrector = new SocraticCorrector();
  let depositWithEvidence: any = null;
  
  corrector.wire({
    updateHebbianWeight: async () => {},
    emitLearningEvent: () => {},
    accelerateConvergence: async () => {},
    getBasinCenter: () => ({ u: 128, v: 128, w: 128 }),
  });
  
  const dialogue = createDialogue({ finalCoherence: 0.85 });
  depositWithEvidence = await corrector.applyCorrection(dialogue as any, 'KNOWLEDGE');
  
  const hasEvidence = depositWithEvidence?.evidence !== undefined;
  const hasKuramoto = depositWithEvidence?.evidence?.kuramotoOrder !== undefined;
  const hasTowerSnapshot = depositWithEvidence?.evidence?.towerSnapshot !== undefined;
  const hasRoutedBasins = Array.isArray(depositWithEvidence?.evidence?.routedBasins);
  
  console.log(`   ${hasEvidence ? '✓' : '✗'} Evidence payload exists`);
  console.log(`   ${hasKuramoto ? '✓' : '✗'} Contains kuramotoOrder`);
  console.log(`   ${hasTowerSnapshot ? '✓' : '✗'} Contains towerSnapshot`);
  console.log(`   ${hasRoutedBasins ? '✓' : '✗'} Contains routedBasins array`);
  
  return hasEvidence && hasKuramoto && hasTowerSnapshot && hasRoutedBasins;
}

testEvidence().then(ok => {
  if (!ok) console.log('   Evidence test failed');
}).catch(console.error);
