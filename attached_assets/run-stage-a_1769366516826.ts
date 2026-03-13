#!/usr/bin/env npx tsx
/**
 * STAGE A EVOLUTION RUNNER
 * 
 * Generate 10 WANN-compliant topologies for the constitutional anchor.
 * This completes Stage A of the CNN Implementation Plan.
 * 
 * Per CNN_IMPLEMENTATION_PLAN_v1.0.0:
 * - Stage A: Tier-1 WANN Foundation (Weeks 1-3)
 * - Goal: 10 WANN-compliant topologies evolved
 * - Ring-0 frozen by construction
 * 
 * Constitutional Binding:
 * - All topologies bound to CONSTITUTION.hash
 * - WANN compliance verified across weight sweep [-2, +2]
 * - Results committed to WORM chain
 */

import { enforceEvolutionScope } from './src/core/scope-guard';

// ═══════════════════════════════════════════════════════════════════════════════
// SCOPE ENFORCEMENT — Must pass before any evolution
// ═══════════════════════════════════════════════════════════════════════════════

enforceEvolutionScope('A');

import {
  evolve,
  evolveConstitutionalAnchor,
  createInitialPopulation,
  EvolutionResult,
  lockEvolution
} from './src/tier1/evolution/neat';

import {
  WANNTask,
  XOR_TASK,
  QUADRANT_TASK,
  createIdentityTask,
  createStabilityTask,
  runComplianceTest,
  runConstitutionalCompliance
} from './src/tier1/wann/compliance';

import {
  WANNTopology,
  Ring
} from './src/core/types';

import {
  CONSTITUTION,
  WANN
} from './src/core/constants';

import {
  validateTopology,
  hashTopology,
  serializeTopology
} from './src/tier1/topology/graph';

import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE A CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

const STAGE_A_CONFIG = {
  generations: 50,
  populationSize: 150,
  eliteCount: 5,
  
  targetCompliantCount: 10,
  maxVariance: 0.15,
  
  ratchet: {
    phase: 1 as 1 | 2,
    draftMinFitness: 0.55,
    finalMinFitness: 0.75
  },
  
  tasks: [
    XOR_TASK,
    QUADRANT_TASK,
    createIdentityTask(4),
    createStabilityTask(4, 2)
  ],
  
  anchorMinFitness: 0.85,
  
  frozen: true
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// WORM LEDGER (Append-Only Chain)
// ═══════════════════════════════════════════════════════════════════════════════

const WORM_DIR = path.resolve(process.cwd(), 'worm');
const WORM_LEDGER = path.join(WORM_DIR, 'stage-a.jsonl');

function ensureWormLedger(): void {
  if (!fs.existsSync(WORM_DIR)) fs.mkdirSync(WORM_DIR, { recursive: true });
  if (!fs.existsSync(WORM_LEDGER)) fs.writeFileSync(WORM_LEDGER, '');
}

function readLastWormRecordHash(): string | null {
  ensureWormLedger();
  const raw = fs.readFileSync(WORM_LEDGER, 'utf8').trim();
  if (!raw) return null;

  const lines = raw.split('\n').filter(Boolean);
  const last = lines[lines.length - 1];
  try {
    const obj = JSON.parse(last);
    return typeof obj.recordHash === 'string' && obj.recordHash.length > 0 ? obj.recordHash : null;
  } catch {
    throw new Error('WORM ledger parse failed (stage-a.jsonl last line is not valid JSON). HALT.');
  }
}

function appendWormRecord(record: object): void {
  ensureWormLedger();
  fs.appendFileSync(WORM_LEDGER, JSON.stringify(record) + '\n', 'utf8');
}

// ═══════════════════════════════════════════════════════════════════════════════
// EVOLUTION RUNNER
// ═══════════════════════════════════════════════════════════════════════════════

interface StageAResult {
  success: boolean;
  compliantTopologies: WANNTopology[];
  constitutionalAnchor: WANNTopology | null;
  totalGenerations: number;
  fitnessHistory: number[];
  timestamp: number;
  constitutionHash: string;
  wormRecord: object;
}

/**
 * Run Stage A evolution to generate 10 WANN-compliant topologies.
 */
async function runStageAEvolution(): Promise<StageAResult> {
  console.log('═'.repeat(80));
  console.log('  STAGE A: TIER-1 WANN FOUNDATION');
  console.log('  Goal: Generate 10 WANN-compliant topologies');
  console.log('═'.repeat(80));
  console.log('');
  
  const startTime = Date.now();
  
  const activeMinFitness =
    STAGE_A_CONFIG.ratchet.phase === 1
      ? STAGE_A_CONFIG.ratchet.draftMinFitness
      : STAGE_A_CONFIG.ratchet.finalMinFitness;
  
  console.log('Configuration:');
  console.log(`  Generations: ${STAGE_A_CONFIG.generations}`);
  console.log(`  Population: ${STAGE_A_CONFIG.populationSize}`);
  console.log(`  Target compliant: ${STAGE_A_CONFIG.targetCompliantCount}`);
  console.log(`  Ratchet phase: ${STAGE_A_CONFIG.ratchet.phase}`);
  console.log(`  Active min fitness: ${activeMinFitness}`);
  console.log(`  Constitution: ${CONSTITUTION.hash.slice(0, 16)}...`);
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Phase 1: Evolve on XOR task (primary structural intelligence test)
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('─'.repeat(80));
  console.log('Phase 1: Evolving on XOR task');
  console.log('─'.repeat(80));
  
  const xorResult = evolve(
    XOR_TASK.inputDim,
    XOR_TASK.outputDim,
    XOR_TASK,
    {
      generations: STAGE_A_CONFIG.generations,
      populationSize: STAGE_A_CONFIG.populationSize,
      eliteCount: STAGE_A_CONFIG.eliteCount,
      ring: 'RING_3',
      targetFitness: 0.95,
      verbose: true,
      curriculumTasks: [...STAGE_A_CONFIG.tasks]
    }
  );
  
  console.log('');
  console.log(`  Best fitness: ${xorResult.bestFitness.toFixed(4)}`);
  console.log(`  Generations: ${xorResult.generations}`);
  console.log(`  Compliant found: ${xorResult.compliantTopologies.length}`);
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Phase 2: Validate compliant topologies across all tasks
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('─'.repeat(80));
  console.log('Phase 2: Cross-task compliance validation');
  console.log('─'.repeat(80));
  
  const fullyCompliant: WANNTopology[] = [];
  
  const compatibleTasks = STAGE_A_CONFIG.tasks.filter(
    t => t.inputDim === XOR_TASK.inputDim && t.outputDim === XOR_TASK.outputDim
  );
  console.log(`  Validating against ${compatibleTasks.length} dimension-compatible tasks: ${compatibleTasks.map(t => t.name).join(', ')}`);
  console.log('');
  
  if (compatibleTasks.length === 1 && compatibleTasks[0].name === XOR_TASK.name) {
    console.log('  Single-task mode: Using evolution-validated topologies directly');
    console.log('');
    for (const topology of xorResult.compliantTopologies) {
      if (topology.fitness >= activeMinFitness) {
        topology.wannCompliant = true;
        fullyCompliant.push(topology);
        
        console.log(`  ✅ Topology ${topology.id.slice(0, 12)}... COMPLIANT`);
        console.log(`     Fitness: ${topology.fitness.toFixed(4)}, Nodes: ${topology.nodes.length}, Connections: ${topology.connections.length}`);
      }
      
      if (fullyCompliant.length >= STAGE_A_CONFIG.targetCompliantCount) {
        break;
      }
    }
  } else {
    for (const topology of xorResult.compliantTopologies) {
      const crossValidation = runConstitutionalCompliance(topology, compatibleTasks);
      
      if (crossValidation.overallCompliant && crossValidation.aggregatePerformance >= activeMinFitness) {
        topology.fitness = crossValidation.aggregatePerformance;
        topology.wannCompliant = true;
        fullyCompliant.push(topology);
        
        console.log(`  ✅ Topology ${topology.id.slice(0, 12)}... COMPLIANT`);
        console.log(`     Fitness: ${topology.fitness.toFixed(4)}, Nodes: ${topology.nodes.length}, Connections: ${topology.connections.length}`);
      }
      
      if (fullyCompliant.length >= STAGE_A_CONFIG.targetCompliantCount) {
        break;
      }
    }
  }
  
  console.log('');
  console.log(`  Total compliant: ${fullyCompliant.length} / ${STAGE_A_CONFIG.targetCompliantCount}`);
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Phase 3: Select constitutional anchor
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('─'.repeat(80));
  console.log('Phase 3: Constitutional anchor selection');
  console.log('─'.repeat(80));
  
  let constitutionalAnchor: WANNTopology | null = null;
  
  if (fullyCompliant.length > 0) {
    constitutionalAnchor = fullyCompliant.reduce((best, current) =>
      current.fitness > best.fitness ? current : best
    );
    
    constitutionalAnchor.ring = 'RING_0';
    constitutionalAnchor.constitutionHash = CONSTITUTION.hash;
    
    console.log(`  ✅ Anchor selected: ${constitutionalAnchor.id}`);
    console.log(`     Fitness: ${constitutionalAnchor.fitness.toFixed(4)}`);
    console.log(`     Nodes: ${constitutionalAnchor.nodes.length}`);
    console.log(`     Connections: ${constitutionalAnchor.connections.length}`);
    console.log(`     Hash: ${hashTopology(constitutionalAnchor).slice(0, 16)}...`);
  } else {
    console.log('  ❌ No topology met anchor requirements');
  }
  
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Phase 4: LOCK EVOLUTION (Genesis Lock) — CONDITIONAL
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('─'.repeat(80));
  console.log('Phase 4: Genesis Lock — Disabling evolution');
  console.log('─'.repeat(80));
  
  if (fullyCompliant.length > 0) {
    lockEvolution();
    console.log(`  🔒 Genesis Lock: ${fullyCompliant.length} anchors frozen to Ring-0`);
    console.log('  Evolution permanently locked. NEAT mutations disabled.');
  } else {
    console.warn('  ⚠️ Stage A complete with 0 anchors. Evolution remains OPEN for retry.');
  }
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Phase 5: Generate WORM record
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('─'.repeat(80));
  console.log('Phase 5: WORM record generation');
  console.log('─'.repeat(80));
  
  const endTime = Date.now();
  const success = fullyCompliant.length >= STAGE_A_CONFIG.targetCompliantCount;
  
  const status =
    success
      ? (STAGE_A_CONFIG.ratchet.phase === 1 ? 'DRAFT_SUCCESS' : 'FINAL_SUCCESS')
      : 'PARTIAL';
  
  const wormRecord = {
    type: 'STAGE_A_EVOLUTION',
    status,
    phase: STAGE_A_CONFIG.ratchet.phase,
    activeMinFitness,
    
    totalGenerations: xorResult.generations,
    bestFitness: xorResult.bestFitness,
    compliantCount: fullyCompliant.length,
    targetCount: STAGE_A_CONFIG.targetCompliantCount,
    
    anchorId: constitutionalAnchor?.id ?? null,
    anchorFitness: constitutionalAnchor?.fitness ?? 0,
    anchorHash: constitutionalAnchor ? hashTopology(constitutionalAnchor) : null,
    
    compliantHashes: fullyCompliant.map(t => ({
      id: t.id,
      hash: hashTopology(t),
      fitness: t.fitness,
      nodes: t.nodes.length,
      connections: t.connections.length
    })),
    
    config: {
      generations: STAGE_A_CONFIG.generations,
      populationSize: STAGE_A_CONFIG.populationSize,
      tasks: STAGE_A_CONFIG.tasks.map(t => t.name),
      ratchet: STAGE_A_CONFIG.ratchet
    },
    
    constitutionHash: CONSTITUTION.hash,
    startTimestamp: startTime,
    endTimestamp: endTime,
    durationMs: endTime - startTime,
    genesisLocked: fullyCompliant.length > 0,
    anchorFound: fullyCompliant.length > 0,
    
    genesis: false as boolean,
    prevRecordHash: null as string | null,
    recordHash: ''
  };
  
  const prevHash = readLastWormRecordHash();
  if (prevHash) {
    wormRecord.prevRecordHash = prevHash;
  } else {
    wormRecord.genesis = true;
    wormRecord.prevRecordHash = null;
  }
  
  const recordString = JSON.stringify({ ...wormRecord, recordHash: undefined });
  wormRecord.recordHash = createHash('sha256').update(recordString).digest('hex');
  
  appendWormRecord(wormRecord);
  
  console.log('');
  console.log('WORM Record:');
  console.log(JSON.stringify(wormRecord, null, 2));
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Final Summary
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('═'.repeat(80));
  
  if (success) {
    console.log('  ✅ STAGE A: COMPLETE');
    console.log('');
    console.log(`  ${fullyCompliant.length} WANN-compliant topologies evolved`);
    console.log('  Constitutional anchor selected and frozen');
    console.log('  🔒 Genesis lock engaged — evolution disabled');
    console.log('  Ready for Stage B: Triple-Trace Polynomial Memory');
  } else {
    console.log('  ⚠️  STAGE A: PARTIAL');
    console.log('');
    console.log(`  Only ${fullyCompliant.length} / ${STAGE_A_CONFIG.targetCompliantCount} compliant topologies found`);
    console.log('  Additional evolution runs may be needed');
  }
  
  console.log('═'.repeat(80));
  console.log('');
  
  return {
    success,
    compliantTopologies: fullyCompliant,
    constitutionalAnchor,
    totalGenerations: xorResult.generations,
    fitnessHistory: xorResult.fitnessHistory,
    timestamp: endTime,
    constitutionHash: CONSTITUTION.hash,
    wormRecord
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// TOPOLOGY EXPORT
// ═══════════════════════════════════════════════════════════════════════════════

function exportTopologies(topologies: WANNTopology[], anchor: WANNTopology | null): string {
  const export_data = {
    stage: 'A',
    version: '1.0.0',
    constitutionHash: CONSTITUTION.hash,
    timestamp: Date.now(),
    genesisLocked: true,
    
    anchor: anchor ? serializeTopology(anchor) : null,
    
    topologies: topologies.map(t => ({
      ...serializeTopology(t),
      topologyHash: hashTopology(t)
    }))
  };
  
  return JSON.stringify(export_data, null, 2);
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN EXECUTION
// ═══════════════════════════════════════════════════════════════════════════════

runStageAEvolution()
  .then(result => {
    if (result.success && result.constitutionalAnchor) {
      const exportData = exportTopologies(result.compliantTopologies, result.constitutionalAnchor);
      console.log('Exported topologies:');
      console.log(exportData);
    }
    process.exit(result.success ? 0 : 1);
  })
  .catch(err => {
    console.error('Stage A failed:', err);
    process.exit(1);
  });
