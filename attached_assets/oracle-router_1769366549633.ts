/**
 * NOVAORACLE COCKPIT ROUTER
 * Command interface endpoints for interacting with the Oracle
 * Implements: Query, Directive workflow, Arming
 */

import { Router } from 'express';
import { nanoid } from 'nanoid';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import type {
  SnapshotEnvelope,
  DirectiveFrame,
  ImpactReceipt,
  EvidenceItem,
  OracleQueryResponse,
  SecurityLevel,
  DirectiveStatus,
} from '../../../shared/cockpit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

const frameStore = new Map<string, DirectiveFrame>();
const armingTokens = new Map<string, { expiresAt: number; frameId?: string }>();

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

async function buildSnapshotEnvelope(): Promise<SnapshotEnvelope> {
  const WORM_PATH = path.resolve(__dirname, '../../phi-core/worm/stage-a.jsonl');
  
  let wormHead = { headHash: 'genesis', prevHash: 'genesis', recordCount: 0 };
  let lastRecord: any = null;
  
  if (fs.existsSync(WORM_PATH)) {
    const lines = fs.readFileSync(WORM_PATH, 'utf-8').trim().split('\n').filter(Boolean);
    wormHead.recordCount = lines.length;
    if (lines.length > 0) {
      lastRecord = JSON.parse(lines[lines.length - 1]);
      wormHead.headHash = lastRecord.recordHash || 'unknown';
      wormHead.prevHash = lastRecord.prevRecordHash || 'genesis';
    }
  }

  const now = Date.now();
  const snapshotId = `snap_${now}`;

  const state = {
    stage: (lastRecord?.type?.includes('STAGE_A') ? 'A' : 'UNKNOWN') as 'A' | 'B' | 'C' | 'UNKNOWN',
    genesisLock: (lastRecord?.genesisLocked ? 'FROZEN' : 'OPEN') as 'OPEN' | 'FROZEN' | 'LOCKED',
    ratchetPhase: lastRecord?.phase || 1,
    health: 'OK' as const,
    generation: lastRecord?.totalGenerations || 0,
    bestFitness: lastRecord?.bestFitness || 0,
    speciesCount: 0,
    compliantAnchors: lastRecord?.compliantCount || 0,
  };

  const telemetryHash = sha256(JSON.stringify(state));
  const constitutionHash = lastRecord?.constitutionHash || '0d793d686825c1d914fcc1e2a3e0d586acecfb65cb6f571db52057f0d6c2c4be';

  return {
    snapshotId,
    timestamp: now,
    state,
    worm: wormHead,
    constitutionHash,
    telemetryHash,
  };
}

function parseSecurityLevel(instruction: string): SecurityLevel {
  const lower = instruction.toLowerCase();
  if (lower.includes('genesis') || lower.includes('freeze') || lower.includes('constitution')) {
    return 3;
  }
  if (lower.includes('run') || lower.includes('execute') || lower.includes('modify')) {
    return 2;
  }
  return 1;
}

function parseIntent(instruction: string): string {
  const lower = instruction.toLowerCase();
  if (lower.includes('status')) return 'Query system status';
  if (lower.includes('run stage a') || lower.includes('run evolution')) return 'Execute Stage A evolution';
  if (lower.includes('analyze')) return 'Analyze current system state';
  if (lower.includes('why')) return 'Explain current behavior';
  if (lower.includes('next')) return 'Recommend next actions';
  return 'General inquiry';
}

async function generateEvidence(envelope: SnapshotEnvelope): Promise<EvidenceItem[]> {
  const evidence: EvidenceItem[] = [];
  
  evidence.push({
    metric: 'stage',
    value: envelope.state.stage,
    snapshotId: envelope.snapshotId,
    ok: envelope.state.stage !== 'UNKNOWN',
  });
  
  evidence.push({
    metric: 'bestFitness',
    value: envelope.state.bestFitness,
    threshold: 0.55,
    snapshotId: envelope.snapshotId,
    ok: envelope.state.bestFitness >= 0.55,
  });
  
  evidence.push({
    metric: 'compliantAnchors',
    value: envelope.state.compliantAnchors,
    threshold: 10,
    snapshotId: envelope.snapshotId,
    ok: envelope.state.compliantAnchors >= 10,
  });
  
  evidence.push({
    metric: 'genesisLock',
    value: envelope.state.genesisLock,
    snapshotId: envelope.snapshotId,
    ok: envelope.state.genesisLock === 'FROZEN',
  });

  return evidence;
}

async function generateOracleResponse(query: string, envelope: SnapshotEnvelope): Promise<string> {
  const { state, worm } = envelope;
  const lower = query.toLowerCase();
  
  if (lower.includes('status')) {
    return `System Status Report:
- Stage: ${state.stage} (Ratchet Phase ${state.ratchetPhase})
- Genesis Lock: ${state.genesisLock}
- Health: ${state.health}
- Best Fitness: ${state.bestFitness.toFixed(4)}
- Compliant Anchors: ${state.compliantAnchors}/10
- WORM Records: ${worm.recordCount}
- Constitution: ${envelope.constitutionHash.slice(0, 16)}...

${state.compliantAnchors >= 10 ? 'Stage A complete. Ready for Phase 2 or Stage B.' : `Need ${10 - state.compliantAnchors} more compliant anchors to complete Stage A.`}`;
  }
  
  if (lower.includes('why') && (lower.includes('0 anchor') || lower.includes('no anchor'))) {
    return `Bottleneck Analysis:
The evolution is finding high-fitness topologies but they're not passing the cross-task compliance threshold.

Current Status:
- Best Fitness: ${state.bestFitness.toFixed(4)}
- Compliant Anchors: ${state.compliantAnchors}

Possible causes:
1. Draft threshold (0.55) may be too high for early runs
2. Cross-task averaging is harder than single-task fitness
3. Species diversity may be collapsing (check speciesCount)

Recommendations:
- Run more evolution cycles (currently ${worm.recordCount} WORM records)
- Consider lowering draft threshold temporarily
- Increase population size for more exploration`;
  }
  
  if (lower.includes('next') || lower.includes('recommend')) {
    if (state.compliantAnchors >= 10) {
      return `Stage A Complete! Next Steps:
1. Review the 10 compliant anchors in WORM chain
2. Move to Phase 2 (ratchet threshold 0.75) for quality refinement
3. Or proceed to Stage B: Metabolic Audit

Genesis Lock is ${state.genesisLock}. Constitutional anchor is preserved.`;
    }
    
    return `Recommended Actions:
1. Run another Stage A evolution cycle
2. Current progress: ${state.compliantAnchors}/10 anchors
3. Best fitness so far: ${state.bestFitness.toFixed(4)}

Command: [DIRECTIVE] Run Stage A evolution with current parameters`;
  }
  
  if (lower.includes('evolution') || lower.includes('health')) {
    return `Evolution Health Check:
- Generation Count: ${state.generation}
- Best Fitness: ${state.bestFitness.toFixed(4)}
- Species Count: ${state.speciesCount}
- Compliant Anchors: ${state.compliantAnchors}

${state.bestFitness < 0.5 ? 'Evolution may be stalled. Consider parameter adjustments.' : 'Evolution is progressing normally.'}
${state.speciesCount < 2 ? 'WARNING: Species diversity collapsed. Consider lowering speciesThreshold.' : ''}`;
  }
  
  return `NovaOracle Analysis:
Query: "${query}"

Current System State:
- Stage: ${state.stage}
- Health: ${state.health}
- Progress: ${state.compliantAnchors}/10 anchors
- Best Fitness: ${state.bestFitness.toFixed(4)}

How can I help you proceed?`;
}

router.post('/query', async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Query required' });
    }

    const envelope = await buildSnapshotEnvelope();
    const traceId = `trace_${nanoid(8)}`;
    const isDirective = query.startsWith('[DIRECTIVE]');

    if (isDirective) {
      const instruction = query.replace('[DIRECTIVE]', '').trim();
      const frame: DirectiveFrame = {
        frameId: `frame_${nanoid(12)}`,
        traceId,
        envelope,
        instruction,
        intent: parseIntent(instruction),
        status: 'DRAFT',
        securityLevel: parseSecurityLevel(instruction),
        requiresApproval: parseSecurityLevel(instruction) >= 3,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      frameStore.set(frame.frameId, frame);

      const response: OracleQueryResponse = {
        message: `Directive drafted: "${instruction}"\nIntent: ${frame.intent}\nSecurity Level: ${frame.securityLevel}\n\nUse /simulate to preview impact, or /execute if armed.`,
        traceId,
        snapshotId: envelope.snapshotId,
        directiveFrame: frame,
      };

      return res.json(response);
    }

    const message = await generateOracleResponse(query, envelope);
    const evidence = await generateEvidence(envelope);
    
    const confidence = evidence.filter(e => e.ok).length / evidence.length;

    const response: OracleQueryResponse = {
      message,
      traceId,
      snapshotId: envelope.snapshotId,
      analysis: {
        systemState: envelope.state.health,
        recommendation: envelope.state.compliantAnchors < 10 
          ? 'Continue evolution to reach 10 compliant anchors'
          : 'Stage A complete. Consider Phase 2 or Stage B.',
        confidence,
        evidence,
      },
    };

    res.json(response);
  } catch (error: any) {
    console.error('Oracle query error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/snapshot', async (_req, res) => {
  try {
    const envelope = await buildSnapshotEnvelope();
    res.json(envelope);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/directive/draft', async (req, res) => {
  try {
    const { instruction } = req.body;
    if (!instruction) {
      return res.status(400).json({ error: 'Instruction required' });
    }

    const envelope = await buildSnapshotEnvelope();
    const frame: DirectiveFrame = {
      frameId: `frame_${nanoid(12)}`,
      traceId: `trace_${nanoid(8)}`,
      envelope,
      instruction,
      intent: parseIntent(instruction),
      status: 'DRAFT',
      securityLevel: parseSecurityLevel(instruction),
      requiresApproval: parseSecurityLevel(instruction) >= 3,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    frameStore.set(frame.frameId, frame);
    res.json(frame);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/directive/:frameId/simulate', async (req, res) => {
  try {
    const { frameId } = req.params;
    const frame = frameStore.get(frameId);
    
    if (!frame) {
      return res.status(404).json({ error: 'Frame not found' });
    }

    const envelope = await buildSnapshotEnvelope();
    const evidence = await generateEvidence(envelope);
    const lower = frame.instruction.toLowerCase();
    
    const willRunEvolution = lower.includes('run') && (lower.includes('stage') || lower.includes('evolution'));
    
    const impact: ImpactReceipt = {
      frameId,
      traceId: frame.traceId,
      predictedOutcome: willRunEvolution 
        ? 'Evolution cycle will run, potentially adding WORM record' 
        : 'Query operation, no state mutation',
      affectedComponents: willRunEvolution 
        ? ['phi-core/evolution', 'worm/stage-a.jsonl'] 
        : [],
      invariants: {
        maintained: true,
        violations: [],
      },
      wouldCommitWorm: willRunEvolution,
      requiresApproval: frame.securityLevel >= 3,
      securityLevel: frame.securityLevel,
      rollback: {
        feasible: true,
        path: 'Restore from previous WORM checkpoint',
      },
      evidence,
      confidence: evidence.filter(e => e.ok).length / evidence.length,
    };

    frame.status = 'SIMULATED';
    frame.impact = impact;
    frame.updatedAt = Date.now();
    frameStore.set(frameId, frame);

    res.json({ frame, impact });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/arm', async (req, res) => {
  try {
    const token = `arm_${nanoid(16)}`;
    const expiresAt = Date.now() + 30000;
    armingTokens.set(token, { expiresAt });
    
    setTimeout(() => armingTokens.delete(token), 30000);
    
    res.json({ 
      token, 
      expiresAt, 
      message: 'Armed for 30 seconds. Use this token to execute directives.' 
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/directive/:frameId/execute', async (req, res) => {
  try {
    const { frameId } = req.params;
    const { armingToken } = req.body;
    
    const frame = frameStore.get(frameId);
    if (!frame) {
      return res.status(404).json({ error: 'Frame not found' });
    }

    const tokenData = armingTokens.get(armingToken);
    if (!tokenData || tokenData.expiresAt < Date.now()) {
      return res.status(403).json({ error: 'Invalid or expired arming token. Call /arm first.' });
    }

    if (frame.requiresApproval && !frame.approvedBy) {
      return res.status(403).json({ error: 'This directive requires TGA1 approval' });
    }

    const lower = frame.instruction.toLowerCase();
    let result = { ok: false, message: 'Unknown directive' };

    if (lower.includes('run') && (lower.includes('stage a') || lower.includes('evolution'))) {
      const { spawn } = await import('child_process');
      spawn('npx', ['tsx', 'server/phi-core/run-stage-a.ts'], {
        cwd: process.cwd(),
        stdio: 'inherit',
        detached: true,
      }).unref();
      
      result = { ok: true, message: 'Stage A evolution started in background. Check WORM chain for results.' };
    }

    frame.status = result.ok ? 'EXECUTED' : 'FAILED';
    frame.updatedAt = Date.now();
    frameStore.set(frameId, frame);

    armingTokens.delete(armingToken);

    res.json({ frame, result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/frames', async (_req, res) => {
  try {
    const frames = Array.from(frameStore.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 50);
    res.json(frames);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/status', async (_req, res) => {
  try {
    const envelope = await buildSnapshotEnvelope();
    res.json({
      online: true,
      mode: `Stage ${envelope.state.stage} Evolution`,
      stage: envelope.state.stage,
      health: envelope.state.health,
      genesisLock: envelope.state.genesisLock,
      timestamp: Date.now(),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
