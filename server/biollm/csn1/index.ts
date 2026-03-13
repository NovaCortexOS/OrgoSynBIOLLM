/**
 * CSN-1 Structural Sentinel
 * ==========================
 * 
 * Stage 1 of the 7-Stage Biological Seal
 * 
 * The "immune system of structure" that provides:
 * - Immutable audit trails (WORM chain)
 * - Integrity monitoring and drift detection
 * - Emergency handling (SKELETON, HALT)
 * - Sacred boundary enforcement
 * 
 * "Time replaces topology as the separation mechanism."
 */

// Re-export all types
export * from './types';
export * from './worm';
export * from './integrity';
export * from './emergency';
export * from './crypto';

import {
  Hash256,
  UniqueId,
  HealthState,
  CSN1Status,
  CognitiveMode,
  EMFieldState,
  SubsystemClass,
  GovernanceTier,
  createHash256,
  createEpochMs,
} from './types/primitives';
import { WORMStore, createWORMStore, GENESIS_HASH } from './worm/store';
import { WORMEventType, GenericPayload } from './worm/types';
import { NodeIntegrityService, createIntegrityService } from './integrity/service';
import { EmergencySystem, createEmergencySystem } from './emergency/system';
import { sha256, generateId } from './crypto';

// ============================================================================
// CSN-1 NODE
// ============================================================================

/**
 * Configuration for CSN-1 initialization.
 */
export interface CSN1Config {
  nodeId?: string;
  constitutionContent: string;
  signingKey: string;
  dataDir?: string;
}

/**
 * CSN-1 Structural Sentinel Node.
 * 
 * This is the main entry point for the governance layer.
 */
export class CSN1Node {
  readonly nodeId: UniqueId;
  readonly constitutionHash: Hash256;
  
  private wormStore: WORMStore;
  private integrityService: NodeIntegrityService;
  private emergencySystem: EmergencySystem;
  private initialized: boolean = false;
  private startTime: number = Date.now();
  private emFieldState?: EMFieldState;

  constructor(config: CSN1Config) {
    this.nodeId = generateId(config.nodeId || 'csn1');
    this.constitutionHash = sha256(config.constitutionContent);
    
    // Initialize WORM store
    this.wormStore = createWORMStore(
      this.constitutionHash,
      config.signingKey
    );

    // Initialize services
    this.integrityService = createIntegrityService(this.wormStore);
    this.emergencySystem = createEmergencySystem(this.wormStore);
  }

  // ==========================================================================
  // LIFECYCLE
  // ==========================================================================

  /**
   * Initialize the CSN-1 node.
   */
  async initialize(): Promise<{ success: boolean; error?: string }> {
    if (this.initialized) {
      return { success: true };
    }

    // Initialize WORM store
    const wormResult = await this.wormStore.initialize();
    if (!wormResult.success) {
      return wormResult;
    }

    // Emit system start receipt
    await this.wormStore.emit(
      WORMEventType.SYSTEM_START,
      {
        eventType: WORMEventType.SYSTEM_START,
        message: 'CSN-1 Structural Sentinel initialized',
        data: {
          nodeId: this.nodeId,
          constitutionHash: this.constitutionHash,
        },
      } as GenericPayload,
      GovernanceTier.TIER_II
    );

    this.initialized = true;
    return { success: true };
  }

  /**
   * Graceful shutdown.
   */
  async shutdown(): Promise<void> {
    await this.wormStore.emit(
      WORMEventType.SYSTEM_SHUTDOWN,
      {
        eventType: WORMEventType.SYSTEM_SHUTDOWN,
        message: 'CSN-1 Structural Sentinel shutting down',
        data: {
          uptimeMs: Date.now() - this.startTime,
          receiptCount: this.wormStore.receiptCount,
        },
      } as GenericPayload,
      GovernanceTier.TIER_II
    );
  }

  // ==========================================================================
  // STATUS
  // ==========================================================================

  /**
   * Get current CSN-1 status.
   */
  getStatus(): CSN1Status {
    const emergencyStatus = this.emergencySystem.getStatus();
    
    return {
      nodeId: this.nodeId,
      healthState: emergencyStatus.currentHealthState,
      uptime: Date.now() - this.startTime,
      receiptCount: this.wormStore.receiptCount,
      lastReceiptHash: this.wormStore.lastReceiptHash,
      constitutionHash: this.constitutionHash,
      emFieldState: this.emFieldState,
      activeMismatches: this.integrityService.getActiveMismatches(),
      skeletonMode: this.emergencySystem.isSkeletonMode,
    };
  }

  // ==========================================================================
  // WORM ACCESS
  // ==========================================================================

  /**
   * Emit a receipt to the WORM chain.
   */
  async emit(
    eventType: WORMEventType,
    payload: GenericPayload,
    tier: GovernanceTier = GovernanceTier.TIER_I
  ) {
    return this.wormStore.emit(eventType, payload, tier);
  }

  /**
   * Get WORM chain summary.
   */
  getChainSummary() {
    return this.wormStore.getSummary();
  }

  /**
   * Verify chain integrity.
   */
  verifyChain() {
    return this.wormStore.verifyCurrentChain();
  }

  /**
   * Query receipts.
   */
  queryReceipts(params: Parameters<typeof this.wormStore.query>[0]) {
    return this.wormStore.query(params);
  }

  // ==========================================================================
  // INTEGRITY ACCESS
  // ==========================================================================

  /**
   * Perform health check.
   */
  async healthCheck() {
    return this.integrityService.healthCheck();
  }

  /**
   * Perform integrity scan.
   */
  async scan(subsystems?: SubsystemClass[]) {
    return this.integrityService.scan(subsystems);
  }

  /**
   * Get integrity service.
   */
  get integrity(): NodeIntegrityService {
    return this.integrityService;
  }

  // ==========================================================================
  // EMERGENCY ACCESS
  // ==========================================================================

  /**
   * Enter skeleton mode.
   */
  async enterSkeletonMode(reason: string) {
    return this.emergencySystem.enterSkeletonMode(reason);
  }

  /**
   * Exit skeleton mode.
   */
  async exitSkeletonMode(reason: string) {
    return this.emergencySystem.exitSkeletonMode(reason);
  }

  /**
   * Gate an operation (check if allowed).
   */
  gateOperation(operation: string): boolean {
    return this.emergencySystem.gateOperation(operation);
  }

  /**
   * Halt the system.
   */
  async halt(reason: string) {
    return this.emergencySystem.halt(reason);
  }

  /**
   * Resume from halt.
   */
  async resume(reason: string) {
    return this.emergencySystem.resume(reason);
  }

  /**
   * Get emergency system.
   */
  get emergency(): EmergencySystem {
    return this.emergencySystem;
  }

  // ==========================================================================
  // EM FIELD (Scaffolding)
  // ==========================================================================

  /**
   * Update EM field state.
   * This is scaffolding for future EM/Lorenz integration.
   */
  async updateEMState(state: EMFieldState): Promise<void> {
    const previousState = this.emFieldState;
    this.emFieldState = state;

    // Log state change if significant
    if (previousState && previousState.cognitiveMode !== state.cognitiveMode) {
      await this.wormStore.emit(
        WORMEventType.MODE_CHANGE,
        {
          eventType: WORMEventType.MODE_CHANGE,
          previousMode: previousState.cognitiveMode,
          newMode: state.cognitiveMode,
          trigger: 'em_field_update',
        },
        GovernanceTier.TIER_I
      );
    }

    // Log EM state snapshot
    await this.wormStore.emit(
      WORMEventType.LORENZ_SNAPSHOT,
      {
        eventType: WORMEventType.LORENZ_SNAPSHOT,
        lorenzX: state.lorenzX,
        lorenzY: state.lorenzY,
        lorenzZ: state.lorenzZ,
        alpha: state.alpha,
        cognitiveMode: state.cognitiveMode,
        stabilityScore: state.stabilityScore,
      },
      GovernanceTier.TIER_I
    );
  }

  /**
   * Get current EM field state.
   */
  getEMState(): EMFieldState | undefined {
    return this.emFieldState;
  }

  // ==========================================================================
  // ACCESSORS
  // ==========================================================================

  get isInitialized(): boolean {
    return this.initialized;
  }

  get isSkeletonMode(): boolean {
    return this.emergencySystem.isSkeletonMode;
  }

  get isHalted(): boolean {
    return this.emergencySystem.isHalted;
  }

  get worm(): WORMStore {
    return this.wormStore;
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

let csn1Instance: CSN1Node | null = null;

/**
 * Initialize the global CSN-1 instance.
 */
export async function initializeCSN1(config: CSN1Config): Promise<CSN1Node> {
  if (csn1Instance) {
    return csn1Instance;
  }

  csn1Instance = new CSN1Node(config);
  await csn1Instance.initialize();
  return csn1Instance;
}

/**
 * Get the global CSN-1 instance.
 */
export function getCSN1(): CSN1Node | null {
  return csn1Instance;
}

/**
 * Reset the global CSN-1 instance (for testing).
 */
export function resetCSN1(): void {
  csn1Instance = null;
}

// ============================================================================
// DEFAULT CONSTITUTION
// ============================================================================

/**
 * The BioLLM constitutional text.
 * This defines the immutable invariants that govern system behavior.
 */
export const BIOLLM_CONSTITUTION = `
# BioLLM Constitutional Framework
# Version: 1.0
# Stage: CSN-1 Structural Sentinel

## E2 Constitutional Invariants
1. Mass is never destroyed, only transferred or transformed
2. All coordinates must exist within valid Babel space
3. Energy conservation must hold across cognitive operations
4. The sacred boundary between self-repair and TGA1 authority is inviolable

## NGCN (Negative Gradient Curiosity Norm)
- Curiosity gradient must flow toward understanding
- Exploration must not violate constitutional constraints

## Sacred Boundary
- CSN-1 MAY: RESET_STATE, RELOAD_CONFIG, RESTART_SUBSYSTEM, CLEAR_CACHE, 
              ENTER_SAFE_MODE, EMIT_RECEIPT, LOG_ANOMALY, REQUEST_ESCALATION,
              DAMP_EM_COUPLING, FORCE_CONSOLIDATE
- CSN-1 MAY NOT: PATCH_CODE, MODIFY_CONSTITUTION, MODIFY_HOX, ESCALATE_PRIVILEGE,
                  ALTER_REPAIR_POLICY, DEPLOY_AGENT, MODIFY_MANIFEST, OVERRIDE_QUORUM,
                  INCREASE_EM_COUPLING, MODIFY_LORENZ_PARAMS, DELETE_WORM_ENTRIES

## TGA1 Authority
- Michael is TGA1 (Terminal Governance Authority, Level 1)
- All Tier III actions require TGA1 authorization
- The WORM chain is the incorruptible witness of all actions
`;

/**
 * Create CSN-1 with default BioLLM constitution.
 */
export async function createDefaultCSN1(signingKey: string): Promise<CSN1Node> {
  return initializeCSN1({
    constitutionContent: BIOLLM_CONSTITUTION,
    signingKey,
  });
}
