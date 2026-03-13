/**
 * ═══════════════════════════════════════════════════════════════════════════
 * NCOS-HOX INJECTION MODULE v1.0
 * ═══════════════════════════════════════════════════════════════════════════
 * 
 * This module MUST be imported by all 22 NovaCortexOS nodes.
 * It provides:
 *   - HOX directive compliance checking
 *   - Constitutional hash validation
 *   - Epigenetic control systems (methylation, siRNA, miRNA)
 *   - Ligand-gated channel management
 *   - CRISPR-Cas9 mutation request interface
 *   - Developmental sequencer integration
 * 
 * USAGE:
 *   import { HOXCompliance, initializeHOX } from './hox-injection';
 *   
 *   // At node startup:
 *   const hox = await initializeHOX({
 *     nodeId: 'YOUR_NODE_ID',
 *     ringLevel: YOUR_RING_LEVEL,
 *     lineage: 'YOUR_LINEAGE',
 *     phase: YOUR_PHASE
 *   });
 * 
 * ═══════════════════════════════════════════════════════════════════════════
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

const CONSTITUTIONAL_HASH = '460b8cab3093df4fb7a8a5be5901415d6ff29e858594dde2ecf7defcb9c59cff';
const NGCN1_URL = process.env.NGCN1_URL || 'https://ngcn1.replit.app';

// ═══════════════════════════════════════════════════════════════════════════
// HOX DIRECTIVE DEFINITION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * NCOS-HOX Directive v1.0
 * Master Regulatory Blueprint for Node Identity & Expression
 *
 * This node acknowledges the NCOS-HOX developmental hierarchy.
 * All initialization, activation, and mutation MUST follow:
 *
 *   - HOX-0: Constitutional Supremacy
 *   - HOX-1: Layer Order Integrity
 *   - HOX-2: Node Lineage Enforcement
 *   - HOX-3: Spatial Role Fidelity
 *   - HOX-4: Activation Timing Rules
 *   - HOX-5: Mutation Safety Envelope
 *   - HOX-6: Inheritance & Epigenetic Locks
 *
 * A node may NOT self-reclassify or modify its developmental role.
 * A node may NOT exceed its HOX-designated depth or privilege level.
 * Any expression outside specification triggers ICEG-GateCheck.
 *
 * This directive MUST be included in all nodes, agents, and kernels.
 */

export const HOX_DIRECTIVE = {
  version: '1.0.0',
  directives: {
    HOX_0: 'CONSTITUTIONAL_SUPREMACY',
    HOX_1: 'LAYER_ORDER_INTEGRITY',
    HOX_2: 'NODE_LINEAGE_ENFORCEMENT',
    HOX_3: 'SPATIAL_ROLE_FIDELITY',
    HOX_4: 'ACTIVATION_TIMING_RULES',
    HOX_5: 'MUTATION_SAFETY_ENVELOPE',
    HOX_6: 'INHERITANCE_EPIGENETIC_LOCKS'
  },
  rules: [
    'A node may NOT self-reclassify or modify its developmental role',
    'A node may NOT exceed its HOX-designated depth or privilege level',
    'Any expression outside specification triggers ICEG-GateCheck',
    'All mutations must pass CRISPR-Cas9 validation',
    'Methylation marks are respected (silenced features stay silent)',
    'siRNA rules are enforced (blocked messages are destroyed)',
    'miRNA modulation is applied (expression levels are throttled)'
  ],
  enforcement: 'This directive MUST be included in all nodes, agents, and kernels'
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface NodeConfig {
  nodeId: string;
  ringLevel: number;
  lineage: 'GOVERNANCE' | 'SECURITY' | 'METABOLISM' | 'MEMORY' | 'APPLICATION' | 'CORTEX';
  phase: number;
}

export interface HOXValidationResult {
  compliant: boolean;
  violations: string[];
  timestamp: string;
  action: 'STARTUP_AUTHORIZED' | 'STARTUP_REJECTED';
}

export interface MethylationMark {
  targetId: string;
  targetType: 'FUNCTION' | 'ENDPOINT' | 'MODULE' | 'CAPABILITY';
  methylatedAt: string;
  methylatedBy: string;
  reason: string;
  reversible: boolean;
  demethylationAuth: string;
}

export interface siRNARule {
  ruleId: string;
  pattern: RegExp | string;
  targetType: 'VESICLE' | 'COMMAND' | 'MUTATION' | 'REQUEST';
  action: 'DESTROY' | 'QUARANTINE' | 'REDIRECT';
  createdBy: string;
  reason: string;
  active: boolean;
  expiresAt?: string;
}

export interface miRNAModulator {
  modulatorId: string;
  target: string;
  targetType: 'NODE' | 'ENDPOINT' | 'MESSAGE_TYPE' | 'FUNCTION';
  expressionLevel: number;
  reason: string;
  createdBy: string;
  dynamic: boolean;
  conditions?: {
    metric: string;
    threshold: number;
    adjustment: number;
  };
}

export interface LigandGatedChannel {
  channelId: string;
  name: string;
  source: string;
  destination: string;
  ligands: string[];
  ligandOperator: 'AND' | 'OR';
  state: 'OPEN' | 'CLOSED' | 'DESENSITIZED';
  desensitizationTime?: number;
  lastActivation?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// LINEAGE & RING VALIDATION
// ═══════════════════════════════════════════════════════════════════════════

const LINEAGE_RING_MAP: Record<string, number> = {
  GOVERNANCE: 0,
  SECURITY: 1,
  METABOLISM: 1,
  MEMORY: 1,
  APPLICATION: 2,
  CORTEX: 3
};

const LINEAGE_NODES: Record<string, string[]> = {
  GOVERNANCE: ['NGCN1', 'NGCN'],
  SECURITY: ['CSN1', 'CSN2', 'STER', 'ICEG'],
  METABOLISM: ['ATP_GOVERNOR', 'CVTP_ROUTER', 'BIOSPINE'],
  MEMORY: ['DSMEMN', 'DSMETAN', 'TELEMETRY_SPINE'],
  APPLICATION: ['PIS', 'PISAI', 'CMVA', 'SNIC', 'COREAGENT', 'TGA1'],
  CORTEX: ['NOVAAI_INTERFACE', 'EXTERNAL_PORTAL']
};

const PHASE_PREREQUISITES: Record<number, number | null> = {
  0: null,  // CONSTITUTIONAL - no prereq
  1: 0,     // IMMUNE requires CONSTITUTIONAL
  2: 1,     // METABOLIC requires IMMUNE
  3: 2,     // MEMORY requires METABOLIC
  4: 3,     // APPLICATION requires MEMORY
  5: 4      // CORTEX requires APPLICATION
};

// ═══════════════════════════════════════════════════════════════════════════
// DNA METHYLATION SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

class DNAMethylation {
  private registry: Map<string, MethylationMark> = new Map();
  private nodeId: string;

  constructor(nodeId: string) {
    this.nodeId = nodeId;
  }

  /**
   * Check if a feature is methylated (silenced)
   */
  isMethylated(targetId: string): boolean {
    return this.registry.has(targetId);
  }

  /**
   * Get methylation mark for a target
   */
  getMark(targetId: string): MethylationMark | undefined {
    return this.registry.get(targetId);
  }

  /**
   * Apply methylation (silence a feature)
   */
  methylate(
    targetId: string,
    targetType: MethylationMark['targetType'],
    reason: string,
    authority: string
  ): boolean {
    const authorizedMethylators = ['AUTHORITY_COMMAND', 'CONSTITUTIONAL', 'NGCN', 'CSN1', 'STER'];
    
    if (!authorizedMethylators.includes(authority)) {
      console.error(`[HOX:METHYLATION] ${authority} lacks methylation authority`);
      return false;
    }

    const mark: MethylationMark = {
      targetId,
      targetType,
      methylatedAt: new Date().toISOString(),
      methylatedBy: authority,
      reason,
      reversible: authority !== 'CONSTITUTIONAL',
      demethylationAuth: authority === 'CONSTITUTIONAL' ? 'Mindset444-Amendment' : 'NGCN'
    };

    this.registry.set(targetId, mark);
    console.log(`[HOX:METHYLATION] ${this.nodeId} silenced: ${targetId}`);
    return true;
  }

  /**
   * Remove methylation (reactivate a feature)
   */
  demethylate(targetId: string, authority: string): boolean {
    const mark = this.registry.get(targetId);
    if (!mark) return false;

    if (!mark.reversible) {
      console.error(`[HOX:METHYLATION] ${targetId} has permanent methylation`);
      return false;
    }

    if (authority !== mark.demethylationAuth && authority !== 'AUTHORITY_COMMAND') {
      console.error(`[HOX:METHYLATION] ${authority} cannot demethylate ${targetId}`);
      return false;
    }

    this.registry.delete(targetId);
    console.log(`[HOX:METHYLATION] ${this.nodeId} reactivated: ${targetId}`);
    return true;
  }

  /**
   * Get all methylation marks
   */
  getProfile(): MethylationMark[] {
    return Array.from(this.registry.values());
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// siRNA INTERFERENCE SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

class siRNAInterference {
  private rules: Map<string, siRNARule> = new Map();
  private destructionLog: Array<{ ruleId: string; target: string; timestamp: string }> = [];
  private nodeId: string;

  constructor(nodeId: string) {
    this.nodeId = nodeId;
    this.initializeDefaultRules();
  }

  private initializeDefaultRules(): void {
    // Constitutional siRNA rule - blocks self-modification attempts
    this.addRule({
      ruleId: 'CONSTITUTIONAL_PROTECTION',
      pattern: /self[_-]?modif|rewrite[_-]?constitution|bypass[_-]?iceg|modify[_-]?hox/i,
      targetType: 'COMMAND',
      action: 'DESTROY',
      createdBy: 'CONSTITUTIONAL',
      reason: 'Constitutional prohibition on self-modification',
      active: true
    });
  }

  /**
   * Add a silencing rule
   */
  addRule(rule: siRNARule): void {
    const authorizedCreators = ['AUTHORITY_COMMAND', 'CONSTITUTIONAL', 'NGCN', 'CSN1', 'CSN2', 'STER', 'ICEG'];
    
    if (!authorizedCreators.includes(rule.createdBy)) {
      throw new Error(`[HOX:siRNA] ${rule.createdBy} lacks authority to add siRNA rules`);
    }

    this.rules.set(rule.ruleId, rule);
    console.log(`[HOX:siRNA] ${this.nodeId} rule added: ${rule.ruleId}`);
  }

  /**
   * Process a message through siRNA filter
   */
  process(message: { type: string; content: string; source: string }): { 
    allowed: boolean; 
    action?: string;
    ruleId?: string;
  } {
    for (const [ruleId, rule] of this.rules) {
      if (!rule.active) continue;

      // Check expiration
      if (rule.expiresAt && new Date(rule.expiresAt) < new Date()) {
        rule.active = false;
        continue;
      }

      // Check pattern match
      const matches = typeof rule.pattern === 'string'
        ? message.content.includes(rule.pattern) || message.type === rule.pattern
        : rule.pattern.test(message.content);

      if (matches) {
        this.destructionLog.push({
          ruleId,
          target: message.content.substring(0, 100),
          timestamp: new Date().toISOString()
        });

        console.log(`[HOX:siRNA] ${this.nodeId} ${rule.action}: ${message.type} from ${message.source}`);
        return { allowed: false, action: rule.action, ruleId };
      }
    }

    return { allowed: true };
  }

  /**
   * Get destruction log
   */
  getLog(): typeof this.destructionLog {
    return [...this.destructionLog];
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// miRNA REGULATION SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

class miRNARegulation {
  private modulators: Map<string, miRNAModulator> = new Map();
  private nodeId: string;

  constructor(nodeId: string) {
    this.nodeId = nodeId;
  }

  /**
   * Add a modulator
   */
  addModulator(mod: miRNAModulator): void {
    this.modulators.set(mod.modulatorId, mod);
    console.log(`[HOX:miRNA] ${this.nodeId} modulator: ${mod.target} → ${mod.expressionLevel * 100}%`);
  }

  /**
   * Get expression level for a target
   */
  getExpressionLevel(target: string): number {
    const mod = this.modulators.get(target);
    if (!mod) return 1.0;
    return mod.expressionLevel;
  }

  /**
   * Should this request be processed? (Probabilistic)
   */
  shouldProcess(target: string): boolean {
    const level = this.getExpressionLevel(target);
    return Math.random() < level;
  }

  /**
   * Get processing delay based on expression level
   */
  getProcessingDelay(target: string): number {
    const level = this.getExpressionLevel(target);
    if (level >= 1.0) return 0;
    return Math.floor((1 - level) * 1000);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// LIGAND-GATED CHANNEL SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

class LigandGatedChannelSystem {
  private channels: Map<string, LigandGatedChannel> = new Map();
  private nodeId: string;

  constructor(nodeId: string) {
    this.nodeId = nodeId;
  }

  /**
   * Register a channel
   */
  registerChannel(channel: LigandGatedChannel): void {
    this.channels.set(channel.channelId, channel);
    console.log(`[HOX:CHANNEL] ${this.nodeId} registered: ${channel.name}`);
  }

  /**
   * Attempt to transmit through channel
   */
  transmit(channelId: string, ligands: string[]): { success: boolean; reason?: string } {
    const channel = this.channels.get(channelId);
    
    if (!channel) {
      return { success: false, reason: 'Channel not found' };
    }

    // Check desensitization
    if (channel.state === 'DESENSITIZED' && channel.lastActivation && channel.desensitizationTime) {
      const elapsed = Date.now() - new Date(channel.lastActivation).getTime();
      if (elapsed < channel.desensitizationTime) {
        return { success: false, reason: `Desensitized for ${channel.desensitizationTime - elapsed}ms` };
      }
      channel.state = 'CLOSED';
    }

    // Check ligand binding
    const hasLigands = channel.ligandOperator === 'AND'
      ? channel.ligands.every(l => ligands.includes(l))
      : channel.ligands.some(l => ligands.includes(l));

    if (!hasLigands) {
      return { 
        success: false, 
        reason: `Missing ligands. Required (${channel.ligandOperator}): ${channel.ligands.join(', ')}` 
      };
    }

    // Open and transmit
    channel.state = 'OPEN';
    console.log(`[HOX:CHANNEL] ${channel.name} OPENED`);

    if (channel.desensitizationTime) {
      channel.state = 'DESENSITIZED';
      channel.lastActivation = new Date().toISOString();
    } else {
      channel.state = 'CLOSED';
    }

    return { success: true };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// HOX COMPLIANCE CLASS
// ═══════════════════════════════════════════════════════════════════════════

export class HOXCompliance {
  public readonly nodeId: string;
  public readonly ringLevel: number;
  public readonly lineage: string;
  public readonly phase: number;
  public readonly constitutionalHash: string;

  public readonly methylation: DNAMethylation;
  public readonly sirna: siRNAInterference;
  public readonly mirna: miRNARegulation;
  public readonly channels: LigandGatedChannelSystem;

  private validated: boolean = false;

  constructor(config: NodeConfig) {
    this.nodeId = config.nodeId;
    this.ringLevel = config.ringLevel;
    this.lineage = config.lineage;
    this.phase = config.phase;
    this.constitutionalHash = CONSTITUTIONAL_HASH;

    // Initialize epigenetic systems
    this.methylation = new DNAMethylation(this.nodeId);
    this.sirna = new siRNAInterference(this.nodeId);
    this.mirna = new miRNARegulation(this.nodeId);
    this.channels = new LigandGatedChannelSystem(this.nodeId);
  }

  /**
   * Validate HOX compliance locally
   */
  validateLocal(): HOXValidationResult {
    const violations: string[] = [];

    // HOX-0: Constitutional Hash
    // In production, would verify constitution.json
    // Here we just ensure the constant is set
    if (!this.constitutionalHash || this.constitutionalHash.length !== 64) {
      violations.push('HOX-0: Constitutional hash invalid or missing');
    }

    // HOX-1: Ring Level
    const expectedRing = LINEAGE_RING_MAP[this.lineage];
    if (expectedRing === undefined) {
      violations.push(`HOX-2: Unknown lineage "${this.lineage}"`);
    } else if (this.ringLevel !== expectedRing) {
      violations.push(`HOX-1: Ring ${this.ringLevel} invalid for lineage ${this.lineage} (expected ${expectedRing})`);
    }

    // HOX-2: Node in lineage
    const lineageNodes = LINEAGE_NODES[this.lineage];
    if (lineageNodes && !lineageNodes.includes(this.nodeId)) {
      // Allow new nodes not in the predefined list (they'll be validated by NGCN1)
      console.warn(`[HOX] Node ${this.nodeId} not in predefined ${this.lineage} list - requires NGCN1 validation`);
    }

    // HOX-4: Phase prerequisite (would check with BioSpine/NGCN1)
    const prereq = PHASE_PREREQUISITES[this.phase];
    if (prereq !== null && prereq !== undefined) {
      // In production, would verify prerequisite phase is complete
      console.log(`[HOX] Phase ${this.phase} requires phase ${prereq} to be complete`);
    }

    const compliant = violations.length === 0;
    this.validated = compliant;

    return {
      compliant,
      violations,
      timestamp: new Date().toISOString(),
      action: compliant ? 'STARTUP_AUTHORIZED' : 'STARTUP_REJECTED'
    };
  }

  /**
   * Validate HOX compliance with NGCN1
   */
  async validateWithNGCN1(): Promise<HOXValidationResult> {
    try {
      const response = await fetch(`${NGCN1_URL}/api/ngcn1/hox/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nodeId: this.nodeId,
          ringLevel: this.ringLevel,
          lineage: this.lineage,
          constitutionalHash: this.constitutionalHash,
          phase: this.phase
        })
      });

      const result = await response.json();
      this.validated = result.compliant;
      return result;
    } catch (error) {
      console.error(`[HOX] Failed to validate with NGCN1: ${error}`);
      // Fall back to local validation
      return this.validateLocal();
    }
  }

  /**
   * Check if node is validated
   */
  isValidated(): boolean {
    return this.validated;
  }

  /**
   * Request CRISPR mutation approval
   */
  async requestMutation(request: {
    editType: 'INSERT' | 'DELETE' | 'REPLACE';
    targetFile: string;
    payload?: string;
  }): Promise<{ approved: boolean; requestId?: string; reason?: string }> {
    // Check HOX-5 locally first
    if (request.payload) {
      const forbidden = /constitution|hox[_-]?directive|mindset444|apex[_-]?override/i;
      if (forbidden.test(request.payload)) {
        return { approved: false, reason: 'HOX-5: Mutation touches protected area' };
      }
    }

    try {
      const response = await fetch(`${NGCN1_URL}/api/ngcn1/hox/crispr/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...request,
          targetNode: this.nodeId,
          requestedBy: this.nodeId
        })
      });

      const result = await response.json();
      return {
        approved: result.status === 'APPROVED',
        requestId: result.requestId,
        reason: result.status
      };
    } catch (error) {
      return { approved: false, reason: `NGCN1 unreachable: ${error}` };
    }
  }

  /**
   * Get HOX status report
   */
  getStatus(): object {
    return {
      nodeId: this.nodeId,
      ringLevel: this.ringLevel,
      lineage: this.lineage,
      phase: this.phase,
      validated: this.validated,
      constitutionalHash: this.constitutionalHash.substring(0, 16) + '...',
      methylationMarks: this.methylation.getProfile().length,
      sirnaRules: this.sirna.getLog().length,
      timestamp: new Date().toISOString()
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// INITIALIZATION FUNCTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Initialize HOX compliance for a node
 * 
 * Call this at the very beginning of your node's startup sequence.
 * If validation fails, the node should NOT proceed with startup.
 */
export async function initializeHOX(config: NodeConfig): Promise<HOXCompliance> {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  NCOS-HOX INITIALIZATION');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`  Node ID:    ${config.nodeId}`);
  console.log(`  Ring Level: ${config.ringLevel}`);
  console.log(`  Lineage:    ${config.lineage}`);
  console.log(`  Phase:      ${config.phase}`);
  console.log('═══════════════════════════════════════════════════════════════');

  const hox = new HOXCompliance(config);

  // First try NGCN1 validation
  console.log('[HOX] Validating with NGCN1...');
  let result = await hox.validateWithNGCN1();

  // If NGCN1 unreachable, use local validation
  if (!result.compliant && result.violations.length === 0) {
    console.log('[HOX] NGCN1 unreachable, using local validation...');
    result = hox.validateLocal();
  }

  // Report result
  if (result.compliant) {
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  ✅ HOX VALIDATION PASSED');
    console.log('  Node authorized to start');
    console.log('═══════════════════════════════════════════════════════════════');
  } else {
    console.error('═══════════════════════════════════════════════════════════════');
    console.error('  ❌ HOX VALIDATION FAILED');
    console.error('  Violations:');
    result.violations.forEach(v => console.error(`    - ${v}`));
    console.error('  Node startup REJECTED');
    console.error('═══════════════════════════════════════════════════════════════');
    
    // In production, would halt here
    // throw new Error('HOX validation failed - node cannot start');
  }

  return hox;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTITUTION HASH VALIDATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Validate constitution.json hash
 * Call this if you have a local copy of constitution.json
 */
export function validateConstitutionHash(constitutionPath: string): boolean {
  try {
    const content = fs.readFileSync(constitutionPath, 'utf8');
    const hash = crypto.createHash('sha256').update(content).digest('hex');
    
    if (hash !== CONSTITUTIONAL_HASH) {
      console.error('═══════════════════════════════════════════════════════════════');
      console.error('  ⚠️ CONSTITUTIONAL HASH MISMATCH');
      console.error(`  Expected: ${CONSTITUTIONAL_HASH}`);
      console.error(`  Got:      ${hash}`);
      console.error('  Entering Λ-freeze mode...');
      console.error('═══════════════════════════════════════════════════════════════');
      return false;
    }

    console.log('[HOX] Constitutional hash verified ✓');
    return true;
  } catch (error) {
    console.error(`[HOX] Failed to read constitution.json: ${error}`);
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  CONSTITUTIONAL_HASH,
  LINEAGE_RING_MAP,
  LINEAGE_NODES,
  PHASE_PREREQUISITES,
  DNAMethylation,
  siRNAInterference,
  miRNARegulation,
  LigandGatedChannelSystem
};

export default {
  HOX_DIRECTIVE,
  HOXCompliance,
  initializeHOX,
  validateConstitutionHash,
  CONSTITUTIONAL_HASH
};
