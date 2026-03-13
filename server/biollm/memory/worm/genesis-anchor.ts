/**
 * Genesis Anchor & Replay Validator - L5 Compliant Immutable Root
 * 
 * @provenance server/xi/worm/genesis-anchor.ts
 * @l5-compliant Observer-only - anchor is immutable once set, replay validates without modifying
 * 
 * The Genesis Anchor provides an immutable root hash for the entire WORM chain,
 * enabling deterministic replay verification from the beginning of time.
 * 
 * L5 Invariant: Genesis is set once and never modified. Replay reads but never writes.
 * Rollback Strategy: Genesis cannot be rolled back - it's the ultimate anchor
 */

import { canonicalHash, createChainLink, GENESIS_HASH } from '../../utils/canonical-hash';
import { SealStage, type StagedReceipt } from './staged-sealing';

/**
 * Genesis Anchor - the root of all hash chains
 */
export interface GenesisAnchor {
  /** The genesis hash - root of all chains */
  readonly hash: string;
  /** Constitution hash at genesis */
  readonly constitutionHash: string;
  /** Timestamp when genesis was created */
  readonly timestamp: number;
  /** Version of the anchor format */
  readonly version: number;
  /** Human-readable description */
  readonly description: string;
  /** Verification signature */
  readonly signature: string;
}

/**
 * Replay step result
 */
export interface ReplayStep {
  /** Index in the chain */
  readonly index: number;
  /** Receipt ID */
  readonly receiptId: string;
  /** Whether this step is valid */
  readonly valid: boolean;
  /** Content hash at this step */
  readonly contentHash: string;
  /** Expected previous hash */
  readonly expectedPrevHash: string | null;
  /** Actual previous hash */
  readonly actualPrevHash: string | null;
  /** Error message if invalid */
  readonly error?: string;
}

/**
 * Full replay result
 */
export interface ReplayResult {
  /** Whether the full replay succeeded */
  readonly success: boolean;
  /** Total number of steps */
  readonly totalSteps: number;
  /** Number of valid steps */
  readonly validSteps: number;
  /** First failed step (if any) */
  readonly failedAt?: number;
  /** Error message if failed */
  readonly error?: string;
  /** Genesis anchor used */
  readonly genesisAnchor: GenesisAnchor;
  /** Final chain hash */
  readonly finalHash: string | null;
  /** All replay steps */
  readonly steps: readonly ReplayStep[];
}

/**
 * Create a genesis anchor
 * 
 * @l5-compliant Pure function
 */
function createGenesisAnchor(
  constitutionHash: string,
  description: string,
  timestamp: number
): GenesisAnchor {
  const signaturePayload = {
    hash: GENESIS_HASH,
    constitutionHash,
    timestamp,
    description
  };
  
  return {
    hash: GENESIS_HASH,
    constitutionHash,
    timestamp,
    version: 1,
    description,
    signature: canonicalHash(signaturePayload)
  };
}

/**
 * Verify a genesis anchor
 * 
 * @l5-compliant Pure function
 */
function verifyGenesisAnchor(anchor: GenesisAnchor): boolean {
  const signaturePayload = {
    hash: anchor.hash,
    constitutionHash: anchor.constitutionHash,
    timestamp: anchor.timestamp,
    description: anchor.description
  };
  
  const expectedSignature = canonicalHash(signaturePayload);
  return anchor.signature === expectedSignature && anchor.hash === GENESIS_HASH;
}

/**
 * Genesis Anchor Registry
 * 
 * @provenance server/xi/worm/genesis-anchor.ts::GenesisRegistry
 * @l5-compliant Immutable once set - can verify but not modify genesis
 */
export class GenesisAnchorRegistry {
  private genesisAnchor: GenesisAnchor | null = null;
  private isLocked: boolean = false;
  
  /**
   * Set the genesis anchor (can only be done once)
   * 
   * @l5-compliant Sets anchor, locks registry
   */
  setGenesis(
    constitutionHash: string,
    description: string = 'BioLLM Genesis Anchor'
  ): GenesisAnchor | null {
    if (this.isLocked) {
      return null;
    }
    
    this.genesisAnchor = createGenesisAnchor(
      constitutionHash,
      description,
      Date.now()
    );
    
    this.isLocked = true;
    
    return this.genesisAnchor;
  }
  
  /**
   * Get the genesis anchor
   * 
   * @l5-compliant Pure accessor
   */
  getGenesis(): GenesisAnchor | null {
    return this.genesisAnchor;
  }
  
  /**
   * Check if genesis is set
   * 
   * @l5-compliant Pure accessor
   */
  hasGenesis(): boolean {
    return this.genesisAnchor !== null;
  }
  
  /**
   * Check if registry is locked
   * 
   * @l5-compliant Pure accessor
   */
  isGenesisLocked(): boolean {
    return this.isLocked;
  }
  
  /**
   * Verify the genesis anchor
   * 
   * @l5-compliant Pure verification
   */
  verifyGenesis(): boolean {
    if (!this.genesisAnchor) return false;
    return verifyGenesisAnchor(this.genesisAnchor);
  }
  
  /**
   * Get genesis hash
   * 
   * @l5-compliant Pure accessor
   */
  getGenesisHash(): string | null {
    return this.genesisAnchor?.hash ?? null;
  }
}

/**
 * Replay Validator
 * 
 * @provenance server/xi/worm/genesis-anchor.ts::ReplayValidator
 * @l5-compliant Read-only validation - never modifies chain
 */
export class ReplayValidator {
  private readonly registry: GenesisAnchorRegistry;
  
  constructor(registry: GenesisAnchorRegistry) {
    this.registry = registry;
  }
  
  /**
   * Replay and validate a chain of receipts from genesis
   * 
   * @l5-compliant Pure validation - reads chain but never modifies it
   * 
   * Validation includes:
   * 1. All receipts must be CANONICAL (fail-fast on non-canonical)
   * 2. Previous hash linkage verification
   * 3. Sequence number ordering
   * 4. Hash recomputation (verifies contentHash was used to derive link hash)
   */
  replayFromGenesis(receipts: readonly StagedReceipt[]): ReplayResult {
    const genesis = this.registry.getGenesis();
    
    if (!genesis) {
      return {
        success: false,
        totalSteps: receipts.length,
        validSteps: 0,
        error: 'No genesis anchor set',
        genesisAnchor: null as unknown as GenesisAnchor,
        finalHash: null,
        steps: []
      };
    }
    
    if (!this.registry.verifyGenesis()) {
      return {
        success: false,
        totalSteps: receipts.length,
        validSteps: 0,
        error: 'Genesis anchor verification failed',
        genesisAnchor: genesis,
        finalHash: null,
        steps: []
      };
    }
    
    const steps: ReplayStep[] = [];
    let currentHash: string = genesis.hash;
    let validCount = 0;
    
    for (let i = 0; i < receipts.length; i++) {
      const receipt = receipts[i];
      
      if (receipt.stage !== SealStage.CANONICAL) {
        const step: ReplayStep = {
          index: i,
          receiptId: receipt.receiptId,
          valid: false,
          contentHash: receipt.contentHash,
          expectedPrevHash: currentHash,
          actualPrevHash: receipt.chainLink?.previousHash ?? null,
          error: `Receipt not canonical: ${receipt.stage}`
        };
        steps.push(step);
        
        return {
          success: false,
          totalSteps: receipts.length,
          validSteps: validCount,
          failedAt: i,
          error: step.error,
          genesisAnchor: genesis,
          finalHash: currentHash,
          steps
        };
      }
      
      if (!receipt.chainLink) {
        const step: ReplayStep = {
          index: i,
          receiptId: receipt.receiptId,
          valid: false,
          contentHash: receipt.contentHash,
          expectedPrevHash: currentHash,
          actualPrevHash: null,
          error: 'Missing chain link'
        };
        steps.push(step);
        
        return {
          success: false,
          totalSteps: receipts.length,
          validSteps: validCount,
          failedAt: i,
          error: step.error,
          genesisAnchor: genesis,
          finalHash: currentHash,
          steps
        };
      }
      
      const expectedPrevHash = currentHash;
      const actualPrevHash = receipt.chainLink.previousHash;
      
      const prevHashMatch = expectedPrevHash === actualPrevHash;
      
      if (!prevHashMatch) {
        const step: ReplayStep = {
          index: i,
          receiptId: receipt.receiptId,
          valid: false,
          contentHash: receipt.contentHash,
          expectedPrevHash,
          actualPrevHash,
          error: 'Previous hash mismatch'
        };
        steps.push(step);
        
        return {
          success: false,
          totalSteps: receipts.length,
          validSteps: validCount,
          failedAt: i,
          error: step.error,
          genesisAnchor: genesis,
          finalHash: currentHash,
          steps
        };
      }
      
      if (receipt.chainLink.sequence !== i) {
        const step: ReplayStep = {
          index: i,
          receiptId: receipt.receiptId,
          valid: false,
          contentHash: receipt.contentHash,
          expectedPrevHash,
          actualPrevHash,
          error: `Sequence mismatch: expected ${i}, got ${receipt.chainLink.sequence}`
        };
        steps.push(step);
        
        return {
          success: false,
          totalSteps: receipts.length,
          validSteps: validCount,
          failedAt: i,
          error: step.error,
          genesisAnchor: genesis,
          finalHash: currentHash,
          steps
        };
      }
      
      const expectedLink = createChainLink(
        receipt.contentHash,
        expectedPrevHash,
        i
      );
      
      if (receipt.chainLink.hash !== expectedLink.hash) {
        const step: ReplayStep = {
          index: i,
          receiptId: receipt.receiptId,
          valid: false,
          contentHash: receipt.contentHash,
          expectedPrevHash,
          actualPrevHash,
          error: 'Hash recomputation failed - content may have been tampered'
        };
        steps.push(step);
        
        return {
          success: false,
          totalSteps: receipts.length,
          validSteps: validCount,
          failedAt: i,
          error: step.error,
          genesisAnchor: genesis,
          finalHash: currentHash,
          steps
        };
      }
      
      const step: ReplayStep = {
        index: i,
        receiptId: receipt.receiptId,
        valid: true,
        contentHash: receipt.contentHash,
        expectedPrevHash,
        actualPrevHash
      };
      
      steps.push(step);
      validCount++;
      currentHash = receipt.chainLink.hash;
    }
    
    return {
      success: true,
      totalSteps: receipts.length,
      validSteps: validCount,
      genesisAnchor: genesis,
      finalHash: currentHash,
      steps
    };
  }
  
  /**
   * Verify a single receipt against expected previous hash
   * 
   * @l5-compliant Pure verification
   */
  verifyReceipt(
    receipt: StagedReceipt,
    expectedPrevHash: string | null
  ): { valid: boolean; error?: string } {
    if (receipt.stage !== SealStage.CANONICAL) {
      return { valid: false, error: `Not canonical: ${receipt.stage}` };
    }
    
    if (!receipt.chainLink) {
      return { valid: false, error: 'Missing chain link' };
    }
    
    if (receipt.chainLink.previousHash !== expectedPrevHash) {
      return { 
        valid: false, 
        error: `Previous hash mismatch: expected ${expectedPrevHash}, got ${receipt.chainLink.previousHash}` 
      };
    }
    
    return { valid: true };
  }
  
  /**
   * Get expected chain length from genesis to head
   * 
   * @l5-compliant Pure calculation
   */
  getExpectedChainLength(receipts: readonly StagedReceipt[]): number {
    return receipts.filter(r => r.stage === SealStage.CANONICAL).length;
  }
}

/**
 * Singleton registry instance
 */
let registryInstance: GenesisAnchorRegistry | null = null;

/**
 * Get the global genesis anchor registry
 */
export function getGenesisAnchorRegistry(): GenesisAnchorRegistry {
  if (!registryInstance) {
    registryInstance = new GenesisAnchorRegistry();
  }
  return registryInstance;
}

/**
 * Get a replay validator for the global registry
 */
export function getReplayValidator(): ReplayValidator {
  return new ReplayValidator(getGenesisAnchorRegistry());
}

/**
 * Reset the global registry (for testing only)
 * 
 * @l5-compliant Only for testing - in production, genesis is immutable
 */
export function resetGenesisAnchorRegistry(): void {
  registryInstance = null;
}
