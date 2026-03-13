/**
 * L5 Subsystem Status Tracker
 * 
 * Singleton that tracks which L5 subsystems are wired and active.
 * Components call these methods to register their activity.
 * The percept emitter reads this to populate SystemTruthFrame.
 * 
 * V4 Audit Requirement (C0): Subsystem activity tracking for UI overlay.
 * V5 Audit Requirement (C0.1): instanceId/deployId for topology identity.
 */

import type { SubsystemStatus } from './pap-types';
import { storage } from '../../storage';
import { randomBytes } from 'crypto';

/**
 * Generate a unique instance ID for this process.
 * Format: BIOLLM-{timestamp}-{random}
 * Stable across the entire process lifetime.
 */
function generateInstanceId(): string {
  const timestamp = Date.now().toString(36);
  const random = randomBytes(4).toString('hex');
  return `BIOLLM-${timestamp}-${random}`;
}

/**
 * Detect deployment ID from environment or git.
 * Priority: RAILWAY_GIT_COMMIT_SHA > GIT_COMMIT > RENDER_GIT_COMMIT > npm_package_version > fallback
 */
function detectDeployId(): string {
  // Railway deployment
  if (process.env.RAILWAY_GIT_COMMIT_SHA) {
    return process.env.RAILWAY_GIT_COMMIT_SHA.slice(0, 12);
  }
  // Generic git commit env var
  if (process.env.GIT_COMMIT) {
    return process.env.GIT_COMMIT.slice(0, 12);
  }
  // Render deployment
  if (process.env.RENDER_GIT_COMMIT) {
    return process.env.RENDER_GIT_COMMIT.slice(0, 12);
  }
  // Replit deployment
  if (process.env.REPL_ID) {
    return `repl-${process.env.REPL_ID.slice(0, 8)}`;
  }
  // Vercel deployment
  if (process.env.VERCEL_GIT_COMMIT_SHA) {
    return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 12);
  }
  // Package version fallback
  if (process.env.npm_package_version) {
    return `v${process.env.npm_package_version}`;
  }
  // Dev fallback: persist to disk so it survives restarts
  // This ensures TOPOLOGY_IDENTITY probe sees a stable ID
  const deployIdPath = 'data/deploy-id.txt';
  try {
    const fs = require('fs');
    if (fs.existsSync(deployIdPath)) {
      const persisted = fs.readFileSync(deployIdPath, 'utf-8').trim();
      if (persisted) return persisted;
    }
    const newId = `dev-${Date.now().toString(36)}`;
    try {
      fs.mkdirSync('data', { recursive: true });
      fs.writeFileSync(deployIdPath, newId, 'utf-8');
    } catch { /* write failure is non-fatal */ }
    return newId;
  } catch {
    return `dev-${Date.now().toString(36)}`;
  }
}

class SubsystemTracker {
  // V5 C0.1: Instance and deploy identity
  private readonly instanceId: string = generateInstanceId();
  private readonly deployId: string = detectDeployId();
  private readonly bootTime: number = Date.now();

  private status: SubsystemStatus = {
    heartbeatActive: false,
    gatesActive: false,
    ensembleActive: false,
    socraticV2Active: false,
    socraticV3Active: false,
    wormGenesis: false,
    coherencePropagation: false,
    lastGateEvaluation: 0,
    lastEnsembleComputation: 0,
    lastSocraticDialogue: 0,
    criticalGateFailures: 0,
  };

  private chainIndex: number = 0;
  private lastGenesisCheck: number = 0;
  private readonly GENESIS_CHECK_INTERVAL = 5000; // Check every 5s

  /**
   * Record heartbeat activity (V5 Phase 2)
   */
  recordHeartbeatActive(): void {
    this.status.heartbeatActive = true;
  }

  /**
   * Record gate evaluation activity
   */
  recordGateEvaluation(hadCriticalFailure: boolean = false): void {
    this.status.gatesActive = true;
    this.status.lastGateEvaluation = Date.now();
    if (hadCriticalFailure) {
      this.status.criticalGateFailures++;
    }
  }

  /**
   * Record ensemble meta score computation
   */
  recordEnsembleComputation(): void {
    this.status.ensembleActive = true;
    this.status.lastEnsembleComputation = Date.now();
  }

  /**
   * Record old Socratic controller activity (V2 - deprecated)
   */
  recordSocraticV2Activity(): void {
    this.status.socraticV2Active = true;
  }

  /**
   * Record new SocraticDialogueEngine activity (V3 - canonical)
   */
  recordSocraticV3Dialogue(): void {
    this.status.socraticV3Active = true;
    this.status.lastSocraticDialogue = Date.now();
  }

  /**
   * Record coherence propagation (tightening → selfCoherence)
   */
  recordCoherencePropagation(): void {
    this.status.coherencePropagation = true;
  }

  /**
   * Update chain index from WORM chain
   */
  setChainIndex(index: number): void {
    this.chainIndex = index;
  }

  /**
   * Get current chain index
   */
  getChainIndex(): number {
    return this.chainIndex;
  }

  /**
   * Check and cache WORM genesis status (with rate limiting)
   */
  async checkGenesisStatus(): Promise<void> {
    const now = Date.now();
    if (now - this.lastGenesisCheck < this.GENESIS_CHECK_INTERVAL) {
      return;
    }
    this.lastGenesisCheck = now;

    try {
      const genesis = await storage.getWormGenesis();
      this.status.wormGenesis = !!genesis;
      
      if (genesis) {
        const chainLength = await storage.getWormChainLength();
        this.chainIndex = chainLength;
      }
    } catch (err) {
      // Storage not available - leave status unchanged
      console.error('[SubsystemTracker] Error checking genesis:', err);
    }
  }

  /**
   * Set genesis status directly (called during initialization)
   */
  setGenesisStatus(exists: boolean, chainLength: number = 0): void {
    this.status.wormGenesis = exists;
    this.chainIndex = chainLength;
  }

  /**
   * Get current subsystem status
   */
  getStatus(): SubsystemStatus {
    return { ...this.status };
  }

  /**
   * V5 C0.1: Get instance ID (stable across process lifetime)
   */
  getInstanceId(): string {
    return this.instanceId;
  }

  /**
   * V5 C0.1: Get deploy ID (Git SHA or build identifier)
   */
  getDeployId(): string {
    return this.deployId;
  }

  /**
   * V5 C0.1: Get process boot time
   */
  getBootTime(): number {
    return this.bootTime;
  }

  /**
   * V5 C0.1: Get uptime in milliseconds
   */
  getUptime(): number {
    return Date.now() - this.bootTime;
  }

  /**
   * Check if system is in degraded mode (missing critical wiring)
   */
  isDegraded(): boolean {
    return (
      !this.status.gatesActive ||
      !this.status.ensembleActive ||
      !this.status.socraticV3Active ||
      !this.status.coherencePropagation ||
      !this.status.wormGenesis
    );
  }

  /**
   * Get truth quality based on subsystem status
   */
  getTruthQuality(): 'FULL' | 'DEGRADED' | 'OFFLINE' {
    if (!this.status.wormGenesis) {
      return 'OFFLINE';
    }
    if (this.isDegraded()) {
      return 'DEGRADED';
    }
    return 'FULL';
  }

  /**
   * Reset all status (for testing)
   */
  reset(): void {
    this.status = {
      heartbeatActive: false,
      gatesActive: false,
      ensembleActive: false,
      socraticV2Active: false,
      socraticV3Active: false,
      wormGenesis: false,
      coherencePropagation: false,
      lastGateEvaluation: 0,
      lastEnsembleComputation: 0,
      lastSocraticDialogue: 0,
      criticalGateFailures: 0,
    };
    this.chainIndex = 0;
  }

  /**
   * Get human-readable status summary
   */
  getSummary(): string {
    const lines: string[] = [
      `[SubsystemTracker] Status Summary:`,
      `  Gates: ${this.status.gatesActive ? 'ACTIVE' : 'INACTIVE'} (last: ${this.status.lastGateEvaluation || 'never'}, failures: ${this.status.criticalGateFailures})`,
      `  Ensemble: ${this.status.ensembleActive ? 'ACTIVE' : 'INACTIVE'} (last: ${this.status.lastEnsembleComputation || 'never'})`,
      `  Socratic V2: ${this.status.socraticV2Active ? 'ACTIVE (deprecated)' : 'INACTIVE'}`,
      `  Socratic V3: ${this.status.socraticV3Active ? 'ACTIVE' : 'INACTIVE'} (last: ${this.status.lastSocraticDialogue || 'never'})`,
      `  Coherence Propagation: ${this.status.coherencePropagation ? 'WIRED' : 'UNWIRED'}`,
      `  WORM Genesis: ${this.status.wormGenesis ? 'EXISTS' : 'MISSING'}`,
      `  Chain Index: ${this.chainIndex}`,
      `  Truth Quality: ${this.getTruthQuality()}`,
    ];
    return lines.join('\n');
  }
}

// Singleton instance
export const subsystemTracker = new SubsystemTracker();

// Convenience exports
export function recordHeartbeatActive(): void {
  subsystemTracker.recordHeartbeatActive();
}

export function recordGateEvaluation(hadCriticalFailure: boolean = false): void {
  subsystemTracker.recordGateEvaluation(hadCriticalFailure);
}

export function recordEnsembleComputation(): void {
  subsystemTracker.recordEnsembleComputation();
}

export function recordSocraticV3Dialogue(): void {
  subsystemTracker.recordSocraticV3Dialogue();
}

export function recordCoherencePropagation(): void {
  subsystemTracker.recordCoherencePropagation();
}

export function getSubsystemStatus(): SubsystemStatus {
  return subsystemTracker.getStatus();
}

export function getChainIndex(): number {
  return subsystemTracker.getChainIndex();
}

export function getTruthQuality(): 'FULL' | 'DEGRADED' | 'OFFLINE' {
  return subsystemTracker.getTruthQuality();
}

// V5 C0.1: Instance and deploy identity exports
export function getInstanceId(): string {
  return subsystemTracker.getInstanceId();
}

export function getDeployId(): string {
  return subsystemTracker.getDeployId();
}

export function getBootTime(): number {
  return subsystemTracker.getBootTime();
}

export function getUptime(): number {
  return subsystemTracker.getUptime();
}
