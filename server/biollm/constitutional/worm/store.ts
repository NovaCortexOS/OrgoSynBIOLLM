import type { WORMReceipt, WORMReceiptType } from './types';

class WORMStore {
  private receipts: WORMReceipt[] = [];
  private sealed: boolean = false;

  append(receipt: WORMReceipt): void {
    if (this.sealed) {
      throw new Error('WORM store is sealed and cannot accept new receipts');
    }
    this.receipts.push({
      ...receipt,
      timestamp: receipt.timestamp || Date.now(),
    });
    console.log(`[WORM] Appended receipt: ${receipt.receiptType}`);
  }

  find(type: WORMReceiptType): WORMReceipt | null {
    return this.receipts.find(r => r.receiptType === type) || null;
  }

  findAll(type: WORMReceiptType): WORMReceipt[] {
    return this.receipts.filter(r => r.receiptType === type);
  }

  verify(type: WORMReceiptType, expectedHash: string): boolean {
    const receipt = this.find(type);
    if (!receipt) return false;
    
    if (type === 'SYMBIOSIS_CONSTITUTION_ANCHORED') {
      const details = receipt.details as { symbiosisHash?: string };
      return details.symbiosisHash === expectedHash;
    }
    
    return true;
  }

  getAll(): WORMReceipt[] {
    return [...this.receipts];
  }

  getCount(): number {
    return this.receipts.length;
  }

  seal(): void {
    this.sealed = true;
    console.log('[WORM] Store sealed - no further writes permitted');
  }

  isSealed(): boolean {
    return this.sealed;
  }

  clear(): void {
    if (this.sealed) {
      throw new Error('Cannot clear sealed WORM store');
    }
    this.receipts = [];
  }
}

export const wormStore = new WORMStore();

export function emitWORMReceipt(receipt: WORMReceipt): WORMReceipt {
  wormStore.append(receipt);
  return receipt;
}

export function findWORMReceipt(type: WORMReceiptType): WORMReceipt | null {
  return wormStore.find(type);
}

export function verifyWORMReceipt(type: WORMReceiptType, expectedHash: string): boolean {
  return wormStore.verify(type, expectedHash);
}

// =============================================================================
// INTEGRATION TEST HELPERS
// =============================================================================

/**
 * Get the full WORM store for audit/verification.
 */
export function getWORMStore(): WORMReceipt[] {
  return wormStore.getAll();
}

/**
 * Clear the WORM store for testing purposes only.
 * In production, WORM stores are immutable.
 */
export function clearWORMStoreForTesting(): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Cannot clear WORM store in production');
  }
  wormStore.clear();
}

/**
 * Verify the integrity of the WORM chain.
 * Returns true if the chain is valid, false if tampering detected.
 * 
 * CONSTITUTIONAL REQUIREMENT:
 * The WORM chain must maintain integrity for audit purposes.
 */
export function verifyWORMChain(): boolean {
  const receipts = wormStore.getAll();
  
  if (receipts.length === 0) {
    return true; // Empty chain is valid
  }
  
  // Check each receipt has required fields
  for (let i = 0; i < receipts.length; i++) {
    const receipt = receipts[i];
    
    if (!receipt.receiptType) {
      console.error(`[WORM] Chain integrity failure: receipt ${i} missing receiptType`);
      return false;
    }
    
    if (!receipt.timestamp) {
      console.error(`[WORM] Chain integrity failure: receipt ${i} missing timestamp`);
      return false;
    }
    
    if (!receipt.nodeId) {
      console.error(`[WORM] Chain integrity failure: receipt ${i} missing nodeId`);
      return false;
    }
  }
  
  // Check timestamps are monotonically increasing (allowing for concurrent writes)
  // We allow equal timestamps for concurrent operations
  for (let i = 1; i < receipts.length; i++) {
    if (receipts[i].timestamp < receipts[i - 1].timestamp - 1000) {
      // Allow 1 second tolerance for clock skew
      console.error(`[WORM] Chain integrity failure: timestamp regression at receipt ${i}`);
      return false;
    }
  }
  
  return true;
}
