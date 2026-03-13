/**
 * BioLLM Unified Geometry — WORM Layer
 * 
 * Write-Once-Read-Many receipts for all constitutional events.
 * Every significant event produces an immutable receipt that becomes
 * part of the permanent audit trail.
 * 
 * Key Principle: "No receipt = No reality"
 * 
 * WORM receipts provide:
 *   - Immutability: Once written, cannot be modified
 *   - Traceability: Every event has a unique ID
 *   - Constitutional anchoring: All receipts reference the constitution hash
 *   - Temporal ordering: Monotonic timestamps
 */

import {
  WormReceipt,
  WormReceiptId,
  WormReceiptType,
  Hash256,
  ManifoldCoordinate,
  TangentVector,
  LorenzPhase,
  MetabolicPhase,
  ChamberType,
} from '../types';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Maximum receipts to keep in memory (older ones are archived) */
const MAX_IN_MEMORY_RECEIPTS = 10000;

/** Receipt retention period (ms) — 24 hours */
const RECEIPT_RETENTION_PERIOD = 24 * 60 * 60 * 1000;

// ═══════════════════════════════════════════════════════════════════════════
// RECEIPT GENERATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Generate a unique WORM receipt ID.
 */
export function generateReceiptId(): WormReceiptId {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 15);
  const sequence = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `worm:${timestamp}-${random}-${sequence}`;
}

/**
 * Create a WORM receipt.
 */
export function createWormReceipt(
  type: WormReceiptType,
  constitutionHash: Hash256,
  data: Record<string, unknown>
): WormReceipt {
  return {
    id: generateReceiptId(),
    type,
    timestamp: Date.now(),
    constitutionHash,
    data: Object.freeze({ ...data }),
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SPECIFIC RECEIPT TYPES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create a CONSTITUTION_ANCHORED receipt.
 * Emitted when the constitution is first loaded.
 */
export function createConstitutionAnchoredReceipt(
  constitutionHash: Hash256,
  version: string
): WormReceipt {
  return createWormReceipt('CONSTITUTION_ANCHORED', constitutionHash, {
    version,
    anchoredAt: Date.now(),
  });
}

/**
 * Create a CONSTITUTIONAL_DRIFT receipt.
 * Emitted when drift from constitutional hash is detected.
 * THIS IS A CRITICAL EVENT.
 */
export function createConstitutionalDriftReceipt(
  constitutionHash: Hash256,
  expectedHash: Hash256,
  actualHash: Hash256,
  driftLocation: string
): WormReceipt {
  return createWormReceipt('CONSTITUTIONAL_DRIFT', constitutionHash, {
    expectedHash,
    actualHash,
    driftLocation,
    severity: 'CRITICAL',
    requiresHalt: true,
  });
}

/**
 * Create a CONSTITUTION_VERIFIED receipt.
 * Emitted when constitution integrity is verified.
 */
export function createConstitutionVerifiedReceipt(
  constitutionHash: Hash256
): WormReceipt {
  return createWormReceipt('CONSTITUTION_VERIFIED', constitutionHash, {
    verifiedAt: Date.now(),
    status: 'INTACT',
  });
}

/**
 * Create a PRIVILEGED_ARTICLE_ACCESSED receipt.
 * Emitted when Articles I or IV are accessed.
 */
export function createPrivilegedArticleAccessedReceipt(
  constitutionHash: Hash256,
  articleNumber: 'I' | 'IV',
  position: ManifoldCoordinate,
  accessType: 'read' | 'influence'
): WormReceipt {
  return createWormReceipt('PRIVILEGED_ARTICLE_ACCESSED', constitutionHash, {
    articleNumber,
    position,
    accessType,
    accessedAt: Date.now(),
  });
}

/**
 * Create a BOX_INPUT_TRANSFORM receipt.
 * Emitted when the Box processes an incoming message.
 */
export function createBoxInputReceipt(
  constitutionHash: Hash256,
  sourceId: string,
  messageHash: string
): WormReceipt {
  return createWormReceipt('BOX_INPUT_TRANSFORM', constitutionHash, {
    sourceId,
    messageHash,
    transformedAt: Date.now(),
  });
}

/**
 * Create a BOX_OUTPUT_TRANSFORM receipt.
 * Emitted when the Box emits a boundary condition.
 */
export function createBoxOutputReceipt(
  constitutionHash: Hash256,
  targetId: string,
  conditionType: string
): WormReceipt {
  return createWormReceipt('BOX_OUTPUT_TRANSFORM', constitutionHash, {
    targetId,
    conditionType,
    emittedAt: Date.now(),
  });
}

/**
 * Create an A2A_BOUNDARY_RECEIVED receipt.
 * Emitted when a boundary condition is received from another agent.
 */
export function createA2ABoundaryReceipt(
  constitutionHash: Hash256,
  sourceAgentId: string,
  accepted: boolean,
  errors?: string[]
): WormReceipt {
  return createWormReceipt('A2A_BOUNDARY_RECEIVED', constitutionHash, {
    sourceAgentId,
    accepted,
    errors: errors || [],
    receivedAt: Date.now(),
  });
}

/**
 * Create a LORENZ_ORBIT_STABLE receipt.
 * Emitted when the Lorenz attractor reaches stable orbit.
 */
export function createLorenzOrbitStableReceipt(
  constitutionHash: Hash256,
  orbitCount: number,
  lyapunovEstimate: number
): WormReceipt {
  return createWormReceipt('LORENZ_ORBIT_STABLE', constitutionHash, {
    orbitCount,
    lyapunovEstimate,
    stabilizedAt: Date.now(),
    enabledCapabilities: ['external_convergence', 'autonomous_roam', 'v3nse_bridge'],
  });
}

/**
 * Create a SLEEP_ONSET receipt.
 * Emitted when the metabolic system enters sleep.
 */
export function createSleepOnsetReceipt(
  constitutionHash: Hash256,
  trigger: 'circadian' | 'metabolic' | 'forced',
  atp: number,
  sleepPressure: number
): WormReceipt {
  return createWormReceipt('SLEEP_ONSET', constitutionHash, {
    trigger,
    atp,
    sleepPressure,
    onsetAt: Date.now(),
  });
}

/**
 * Create a WAKE_TRANSITION receipt.
 * Emitted when the metabolic system wakes.
 */
export function createWakeTransitionReceipt(
  constitutionHash: Hash256,
  sleepDuration: number,
  atp: number,
  sleepPressure: number
): WormReceipt {
  return createWormReceipt('WAKE_TRANSITION', constitutionHash, {
    sleepDuration,
    atp,
    sleepPressure,
    wokeAt: Date.now(),
  });
}

/**
 * Create an ATP_THRESHOLD_CROSSED receipt.
 * Emitted when ATP crosses a significant threshold.
 */
export function createATPThresholdReceipt(
  constitutionHash: Hash256,
  threshold: number,
  direction: 'above' | 'below',
  currentATP: number
): WormReceipt {
  return createWormReceipt('ATP_THRESHOLD_CROSSED', constitutionHash, {
    threshold,
    direction,
    currentATP,
    crossedAt: Date.now(),
  });
}

/**
 * Create a NAVIGATION_STEP receipt.
 * Emitted for significant navigation events.
 */
export function createNavigationStepReceipt(
  constitutionHash: Hash256,
  from: ManifoldCoordinate,
  to: ManifoldCoordinate,
  constitutionalAlignment: number,
  chamber: ChamberType | null
): WormReceipt {
  return createWormReceipt('NAVIGATION_STEP', constitutionHash, {
    from,
    to,
    constitutionalAlignment,
    chamber,
    steppedAt: Date.now(),
  });
}

/**
 * Create an ORBITAL_COLLAPSE receipt.
 * Emitted when an orbital collapses to a definite state.
 */
export function createOrbitalCollapseReceipt(
  constitutionHash: Hash256,
  collapsedPosition: ManifoldCoordinate,
  priorVariance: number,
  trigger: string
): WormReceipt {
  return createWormReceipt('ORBITAL_COLLAPSE', constitutionHash, {
    collapsedPosition,
    priorVariance,
    trigger,
    collapsedAt: Date.now(),
  });
}

// ═══════════════════════════════════════════════════════════════════════════
// WORM STORAGE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * WORM storage interface.
 */
export interface WormStorage {
  /** Append a receipt (immutable once written) */
  append(receipt: WormReceipt): void;
  
  /** Get a receipt by ID */
  get(id: WormReceiptId): WormReceipt | null;
  
  /** Get all receipts of a specific type */
  getByType(type: WormReceiptType): WormReceipt[];
  
  /** Get receipts in a time range */
  getInRange(startTime: number, endTime: number): WormReceipt[];
  
  /** Get the latest receipt of a type */
  getLatest(type: WormReceiptType): WormReceipt | null;
  
  /** Get total receipt count */
  count(): number;
  
  /** Verify chain integrity */
  verifyIntegrity(): { valid: boolean; errors: string[] };
  
  /** Export receipts for archival */
  export(): WormReceipt[];
}

/**
 * Create in-memory WORM storage.
 */
export function createWormStorage(): WormStorage {
  const receipts: Map<WormReceiptId, WormReceipt> = new Map();
  const byType: Map<WormReceiptType, WormReceiptId[]> = new Map();
  const chronological: WormReceiptId[] = [];
  let lastTimestamp = 0;
  
  return {
    append(receipt: WormReceipt): void {
      // Verify monotonic timestamp
      if (receipt.timestamp < lastTimestamp) {
        throw new Error('WORM violation: non-monotonic timestamp');
      }
      
      // Verify receipt doesn't already exist
      if (receipts.has(receipt.id)) {
        throw new Error('WORM violation: receipt ID already exists');
      }
      
      // Store the receipt (frozen/immutable)
      const frozenReceipt = Object.freeze({ ...receipt });
      receipts.set(receipt.id, frozenReceipt);
      
      // Index by type
      if (!byType.has(receipt.type)) {
        byType.set(receipt.type, []);
      }
      byType.get(receipt.type)!.push(receipt.id);
      
      // Add to chronological list
      chronological.push(receipt.id);
      lastTimestamp = receipt.timestamp;
      
      // Prune old receipts if necessary
      if (receipts.size > MAX_IN_MEMORY_RECEIPTS) {
        pruneOldReceipts();
      }
    },
    
    get(id: WormReceiptId): WormReceipt | null {
      return receipts.get(id) || null;
    },
    
    getByType(type: WormReceiptType): WormReceipt[] {
      const ids = byType.get(type) || [];
      return ids
        .map(id => receipts.get(id))
        .filter((r): r is WormReceipt => r !== undefined);
    },
    
    getInRange(startTime: number, endTime: number): WormReceipt[] {
      return Array.from(receipts.values())
        .filter(r => r.timestamp >= startTime && r.timestamp <= endTime)
        .sort((a, b) => a.timestamp - b.timestamp);
    },
    
    getLatest(type: WormReceiptType): WormReceipt | null {
      const typeReceipts = this.getByType(type);
      if (typeReceipts.length === 0) return null;
      return typeReceipts[typeReceipts.length - 1];
    },
    
    count(): number {
      return receipts.size;
    },
    
    verifyIntegrity(): { valid: boolean; errors: string[] } {
      const errors: string[] = [];
      let prevTimestamp = 0;
      
      for (const id of chronological) {
        const receipt = receipts.get(id);
        
        if (!receipt) {
          errors.push(`Missing receipt: ${id}`);
          continue;
        }
        
        // Verify monotonic timestamps
        if (receipt.timestamp < prevTimestamp) {
          errors.push(`Non-monotonic timestamp at ${id}`);
        }
        prevTimestamp = receipt.timestamp;
        
        // Verify receipt is frozen
        if (!Object.isFrozen(receipt)) {
          errors.push(`Unfrozen receipt: ${id}`);
        }
      }
      
      return {
        valid: errors.length === 0,
        errors,
      };
    },
    
    export(): WormReceipt[] {
      return Array.from(receipts.values())
        .sort((a, b) => a.timestamp - b.timestamp);
    },
  };
  
  function pruneOldReceipts(): void {
    const cutoffTime = Date.now() - RECEIPT_RETENTION_PERIOD;
    const toRemove: WormReceiptId[] = [];
    
    for (const id of chronological) {
      const receipt = receipts.get(id);
      if (receipt && receipt.timestamp < cutoffTime) {
        toRemove.push(id);
      } else {
        break; // Chronological order, so we can stop
      }
    }
    
    for (const id of toRemove) {
      const receipt = receipts.get(id);
      if (receipt) {
        receipts.delete(id);
        const typeList = byType.get(receipt.type);
        if (typeList) {
          const idx = typeList.indexOf(id);
          if (idx >= 0) typeList.splice(idx, 1);
        }
      }
    }
    
    // Remove from chronological list
    chronological.splice(0, toRemove.length);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// WORM OBSERVER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Receipt observer callback.
 */
export type ReceiptObserver = (receipt: WormReceipt) => void;

/**
 * Observable WORM storage.
 */
export interface ObservableWormStorage extends WormStorage {
  /** Subscribe to new receipts */
  subscribe(observer: ReceiptObserver): () => void;
  
  /** Subscribe to specific receipt types */
  subscribeToType(type: WormReceiptType, observer: ReceiptObserver): () => void;
}

/**
 * Create observable WORM storage.
 */
export function createObservableWormStorage(): ObservableWormStorage {
  const baseStorage = createWormStorage();
  const observers: Set<ReceiptObserver> = new Set();
  const typeObservers: Map<WormReceiptType, Set<ReceiptObserver>> = new Map();
  
  return {
    ...baseStorage,
    
    append(receipt: WormReceipt): void {
      baseStorage.append(receipt);
      
      // Notify general observers
      for (const observer of observers) {
        try {
          observer(receipt);
        } catch (e) {
          console.error('Receipt observer error:', e);
        }
      }
      
      // Notify type-specific observers
      const typeObs = typeObservers.get(receipt.type);
      if (typeObs) {
        for (const observer of typeObs) {
          try {
            observer(receipt);
          } catch (e) {
            console.error('Receipt type observer error:', e);
          }
        }
      }
    },
    
    subscribe(observer: ReceiptObserver): () => void {
      observers.add(observer);
      return () => observers.delete(observer);
    },
    
    subscribeToType(type: WormReceiptType, observer: ReceiptObserver): () => void {
      if (!typeObservers.has(type)) {
        typeObservers.set(type, new Set());
      }
      typeObservers.get(type)!.add(observer);
      return () => typeObservers.get(type)?.delete(observer);
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  MAX_IN_MEMORY_RECEIPTS,
  RECEIPT_RETENTION_PERIOD,
};
