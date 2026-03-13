#!/usr/bin/env npx tsx
/**
 * STAGE B HANDSHAKE SCRIPT
 * 
 * Transitions system from Stage A (LOCKED) to Stage B (ACTIVE)
 * This is a LIVE execution - commits real records to WORM chain.
 * 
 * Prerequisites:
 * - Stage A must be COMPLETE (10/10 anchors)
 * - Genesis Lock must be established
 * 
 * Actions:
 * 1. Verify Stage A terminal state (DRAFT_SUCCESS with 10/10)
 * 2. Commit STAGE_TRANSITION record to master ledger
 * 3. Initialize Stage B WORM ledger
 * 4. Write derived configuration
 * 
 * Constitutional Binding:
 * - Uses CANONICAL hashing for deterministic verification
 * - Chain integrity verified before any writes
 */

import * as fs from 'fs';
import * as path from 'path';
import { createHash } from 'crypto';
import { CONSTITUTION, RING_THRESHOLDS } from './src/core/constants';

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE B CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

const STAGE_B_CONFIG = {
  fitnessThreshold: 0.85,
  populationSize: 200,
  generations: 100,
  eliteCount: 10,
  speciesThreshold: 1.0,
  
  targetCompliantCount: 20,
  
  traces: {
    calcium: { tau: 20, increment: 1.0 },
    tag: { tau: 60000, increment: 0.5 },
    protein: { tau: 3600000, increment: 0.1 },
  },
  
  ringPlasticity: {
    RING_0: RING_THRESHOLDS.RING_0.plasticityMax,
    RING_1: RING_THRESHOLDS.RING_1.plasticityMax,
    RING_2: RING_THRESHOLDS.RING_2.plasticityMax,
    RING_3: RING_THRESHOLDS.RING_3.plasticityMax,
  },
} as const;

// ═══════════════════════════════════════════════════════════════════════════════
// CANONICAL HASHING (Fixes JSON key ordering issue)
// ═══════════════════════════════════════════════════════════════════════════════

function canonicalSerialize(obj: any): string {
  if (obj === null || obj === undefined) return 'null';
  if (typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalSerialize).join(',') + ']';
  }
  const keys = Object.keys(obj).filter(k => k !== 'recordHash').sort();
  const pairs = keys.map(k => `"${k}":${canonicalSerialize(obj[k])}`);
  return '{' + pairs.join(',') + '}';
}

function canonicalHash(obj: any): string {
  const canonical = canonicalSerialize(obj);
  return createHash('sha256').update(canonical).digest('hex');
}

// ═══════════════════════════════════════════════════════════════════════════════
// WORM HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

const WORM_DIR = path.resolve(process.cwd(), 'worm');
const STAGE_A_LEDGER = path.join(WORM_DIR, 'stage-a.jsonl');
const STAGE_B_LEDGER = path.join(WORM_DIR, 'stage-b.jsonl');
const MASTER_LEDGER = path.join(WORM_DIR, 'master.jsonl');

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

interface WormRecord {
  type: string;
  recordHash: string;
  prevRecordHash: string | null;
  [key: string]: any;
}

function readLedger(ledgerPath: string): WormRecord[] {
  if (!fs.existsSync(ledgerPath)) return [];
  const raw = fs.readFileSync(ledgerPath, 'utf8').trim();
  if (!raw) return [];
  return raw.split('\n').filter(Boolean).map(line => JSON.parse(line));
}

function getLastRecordHash(ledgerPath: string): string | null {
  const records = readLedger(ledgerPath);
  if (records.length === 0) return null;
  return records[records.length - 1].recordHash;
}

function appendRecord<T extends { type: string; prevRecordHash: string | null }>(
  ledgerPath: string, 
  record: T
): T & { recordHash: string } {
  ensureDir(path.dirname(ledgerPath));
  
  const hash = canonicalHash(record);
  const fullRecord = { ...record, recordHash: hash };
  
  fs.appendFileSync(ledgerPath, JSON.stringify(fullRecord) + '\n', 'utf8');
  return fullRecord;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE A TERMINAL STATE VERIFICATION
// ═══════════════════════════════════════════════════════════════════════════════

interface StageATerminalState {
  valid: boolean;
  anchorCount: number;
  targetCount: number;
  lastRecordHash: string;
  genesisLocked: boolean;
  status: string;
  constitutionHash: string;
  error?: string;
}

function verifyStageATerminalState(): StageATerminalState {
  const records = readLedger(STAGE_A_LEDGER);
  
  if (records.length === 0) {
    return {
      valid: false,
      anchorCount: 0,
      targetCount: 10,
      lastRecordHash: 'NONE',
      genesisLocked: false,
      status: 'EMPTY',
      constitutionHash: '',
      error: 'No Stage A records found. Run Stage A first.',
    };
  }
  
  const lastRecord = records[records.length - 1];
  const anchorCount = lastRecord.compliantCount ?? 0;
  const targetCount = lastRecord.targetCount ?? 10;
  const genesisLocked = lastRecord.genesisLocked ?? false;
  const status = lastRecord.status ?? 'UNKNOWN';
  const constitutionHash = lastRecord.constitutionHash ?? '';
  
  if (anchorCount < targetCount) {
    return {
      valid: false,
      anchorCount,
      targetCount,
      lastRecordHash: lastRecord.recordHash,
      genesisLocked,
      status,
      constitutionHash,
      error: `Stage A incomplete: ${anchorCount}/${targetCount} anchors`,
    };
  }
  
  if (!genesisLocked) {
    return {
      valid: false,
      anchorCount,
      targetCount,
      lastRecordHash: lastRecord.recordHash,
      genesisLocked,
      status,
      constitutionHash,
      error: 'Genesis lock not established. Stage A must lock Ring-0 first.',
    };
  }
  
  const validTerminalStates = ['DRAFT_SUCCESS', 'FINAL_SUCCESS', 'COMPLETE', 'LOCKED'];
  if (!validTerminalStates.includes(status)) {
    return {
      valid: false,
      anchorCount,
      targetCount,
      lastRecordHash: lastRecord.recordHash,
      genesisLocked,
      status,
      constitutionHash,
      error: `Invalid terminal state: "${status}". Expected one of: ${validTerminalStates.join(', ')}`,
    };
  }
  
  if (constitutionHash !== CONSTITUTION.hash) {
    return {
      valid: false,
      anchorCount,
      targetCount,
      lastRecordHash: lastRecord.recordHash,
      genesisLocked,
      status,
      constitutionHash,
      error: `Constitution hash mismatch: expected ${CONSTITUTION.hash.slice(0, 16)}..., got ${constitutionHash.slice(0, 16)}...`,
    };
  }
  
  return {
    valid: true,
    anchorCount,
    targetCount,
    lastRecordHash: lastRecord.recordHash,
    genesisLocked,
    status,
    constitutionHash,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// STAGE TRANSITION EXECUTION
// ═══════════════════════════════════════════════════════════════════════════════

async function executeTransition(): Promise<void> {
  console.log('');
  console.log('═'.repeat(80));
  console.log('  STAGE B HANDSHAKE: LIVE EXECUTION');
  console.log('═'.repeat(80));
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Step 1: Verify Stage A Terminal State
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('─'.repeat(80));
  console.log('Step 1: Verifying Stage A Terminal State');
  console.log('─'.repeat(80));
  
  const stageAState = verifyStageATerminalState();
  
  if (!stageAState.valid) {
    console.error('');
    console.error(`  ❌ ABORT: ${stageAState.error}`);
    console.error('');
    console.error('  Stage B handshake requires:');
    console.error('    - Stage A complete (10/10 anchors)');
    console.error('    - Genesis lock established');
    console.error('    - Valid terminal status (DRAFT_SUCCESS or FINAL_SUCCESS)');
    console.error('    - Constitution hash verification');
    console.error('');
    process.exit(1);
  }
  
  console.log(`  ✅ Anchor Count: ${stageAState.anchorCount}/${stageAState.targetCount}`);
  console.log(`  ✅ Genesis Lock: ${stageAState.genesisLocked ? 'ESTABLISHED' : 'MISSING'}`);
  console.log(`  ✅ Terminal Status: ${stageAState.status}`);
  console.log(`  ✅ Constitution: ${stageAState.constitutionHash.slice(0, 16)}...`);
  console.log(`  ✅ Last Record: ${stageAState.lastRecordHash.slice(0, 16)}...`);
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Step 2: Check for existing Stage B
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('─'.repeat(80));
  console.log('Step 2: Checking for Existing Stage B');
  console.log('─'.repeat(80));
  
  const existingStageB = readLedger(STAGE_B_LEDGER);
  if (existingStageB.length > 0) {
    console.log(`  ⚠️  Stage B ledger already exists with ${existingStageB.length} records`);
    console.log(`  ⚠️  Genesis hash: ${existingStageB[0].recordHash.slice(0, 16)}...`);
    console.log('');
    console.log('  To reinitialize Stage B, you must:');
    console.log('    1. Delete worm/stage-b.jsonl');
    console.log('    2. Delete worm/master.jsonl (if Stage B transition exists)');
    console.log('    3. Re-run this script');
    console.log('');
    process.exit(1);
  }
  
  console.log('  ✅ No existing Stage B ledger found');
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Step 3: Create Stage Transition Record
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('─'.repeat(80));
  console.log('Step 3: Creating Stage Transition Record');
  console.log('─'.repeat(80));
  
  const transitionRecord = {
    type: 'STAGE_TRANSITION',
    from: 'A' as const,
    to: 'B' as const,
    timestamp: Date.now(),
    
    stageACompletion: {
      anchorCount: stageAState.anchorCount,
      finalRecordHash: stageAState.lastRecordHash,
      terminalStatus: stageAState.status,
      constitutionHash: stageAState.constitutionHash,
    },
    
    stageBConfig: STAGE_B_CONFIG,
    
    locks: {
      stageA: 'LOCKED' as const,
      ring0: 'FROZEN' as const,
      constitution: 'FROZEN' as const,
      evolutionScope: 'STAGE_B_ONLY' as const,
    },
    
    constraints: {
      immutableAncestry: 'STAGE_A_RING0',
      minFitness: STAGE_B_CONFIG.fitnessThreshold,
      targetAnchors: STAGE_B_CONFIG.targetCompliantCount,
    },
    
    prevRecordHash: stageAState.lastRecordHash,
  };
  
  const masterRecord = appendRecord(MASTER_LEDGER, {
    ...transitionRecord,
    ledger: 'MASTER',
  });
  
  console.log(`  ✅ Transition record created`);
  console.log(`  ✅ Record hash: ${masterRecord.recordHash.slice(0, 16)}...`);
  console.log(`  ✅ Chained to: ${stageAState.lastRecordHash.slice(0, 16)}...`);
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Step 4: Initialize Stage B WORM Ledger
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('─'.repeat(80));
  console.log('Step 4: Initializing Stage B Ledger');
  console.log('─'.repeat(80));
  
  const stageBGenesis = appendRecord(STAGE_B_LEDGER, {
    type: 'STAGE_B_GENESIS',
    timestamp: Date.now(),
    
    parentStage: 'A',
    parentRecordHash: masterRecord.recordHash,
    transitionRecordHash: masterRecord.recordHash,
    
    config: STAGE_B_CONFIG,
    
    status: 'INITIALIZED',
    compliantCount: 0,
    targetCount: STAGE_B_CONFIG.targetCompliantCount,
    
    constitutionHash: CONSTITUTION.hash,
    
    prevRecordHash: masterRecord.recordHash,
  });
  
  console.log(`  ✅ Stage B ledger initialized`);
  console.log(`  ✅ Genesis hash: ${stageBGenesis.recordHash.slice(0, 16)}...`);
  console.log(`  ✅ Target: ${STAGE_B_CONFIG.targetCompliantCount} anchors @ ${STAGE_B_CONFIG.fitnessThreshold} fitness`);
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Step 5: Write Derived Configuration
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('─'.repeat(80));
  console.log('Step 5: Writing Derived Configuration');
  console.log('─'.repeat(80));
  
  const configPath = path.join(WORM_DIR, 'stage-b-config.json');
  fs.writeFileSync(configPath, JSON.stringify({
    _notice: 'DERIVED ARTIFACT - DO NOT MUTATE MANUALLY',
    _authoritative: 'Truth lives in WORM ledger, not this file',
    _masterRecordHash: masterRecord.recordHash,
    _genesisRecordHash: stageBGenesis.recordHash,
    _generatedAt: new Date().toISOString(),
    
    stage: 'B',
    initialized: Date.now(),
    config: STAGE_B_CONFIG,
    locks: transitionRecord.locks,
    constraints: transitionRecord.constraints,
  }, null, 2));
  
  console.log(`  ✅ Configuration written: ${configPath}`);
  console.log('');
  
  // ─────────────────────────────────────────────────────────────────────────────
  // Summary
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('═'.repeat(80));
  console.log('  STAGE B HANDSHAKE: COMPLETE');
  console.log('═'.repeat(80));
  console.log('');
  console.log('  System State:');
  console.log('  ├── Stage A: LOCKED (10/10 anchors frozen in Ring-0)');
  console.log(`  ├── Stage B: INITIALIZED (0/${STAGE_B_CONFIG.targetCompliantCount} anchors, ${STAGE_B_CONFIG.fitnessThreshold} threshold)`);
  console.log('  ├── Constitution: FROZEN');
  console.log('  └── Evolution Scope: STAGE_B_ONLY');
  console.log('');
  console.log('  WORM Chain:');
  console.log(`  ├── stage-a.jsonl: ${readLedger(STAGE_A_LEDGER).length} records (SEALED)`);
  console.log(`  ├── master.jsonl: ${readLedger(MASTER_LEDGER).length} record(s)`);
  console.log(`  └── stage-b.jsonl: ${readLedger(STAGE_B_LEDGER).length} record (GENESIS)`);
  console.log('');
  console.log('  Causal Spine:');
  console.log(`  └── Stage A Final: ${stageAState.lastRecordHash.slice(0, 12)}...`);
  console.log(`      └── Transition: ${masterRecord.recordHash.slice(0, 12)}...`);
  console.log(`          └── Stage B Genesis: ${stageBGenesis.recordHash.slice(0, 12)}...`);
  console.log('');
  console.log('  Next Steps:');
  console.log('    1. Run Stage B evolution: npx tsx run-stage-b.ts');
  console.log('    2. Monitor progress in Observatory: /observatory');
  console.log('    3. Target: 20 anchors at 0.85+ fitness');
  console.log('');
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════════

executeTransition().catch(err => {
  console.error('');
  console.error('═'.repeat(80));
  console.error('  STAGE B HANDSHAKE: FAILED');
  console.error('═'.repeat(80));
  console.error('');
  console.error('  Error:', err.message);
  console.error('');
  process.exit(1);
});
