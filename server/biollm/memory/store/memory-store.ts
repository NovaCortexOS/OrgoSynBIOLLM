/**
 * LOCAL MEMORY SUBSTRATE - In-Memory WORM Storage
 * 
 * ═══════════════════════════════════════════════════════════════════════
 * ⚠️  WARNING: IN-MEMORY ONLY - RESETS ON RESTART  ⚠️
 * ═══════════════════════════════════════════════════════════════════════
 * 
 * This store provides:
 *   - WORM receipt chain (append-only)
 *   - Witness events
 *   - Memory events
 * 
 * LIMITATION: All state is held in process memory.
 * Chain head, receipts, and witnesses are LOST on process restart.
 * 
 * For production persistence, implement one of:
 *   A) JSONL file persistence (receipts.jsonl) with replay on startup
 *   B) Database persistence via DSMemN wiring
 *   C) External persistence layer (Redis, PostgreSQL)
 * 
 * Current status: Phase 12E - Pipeline validation complete.
 * Persistence wiring deferred to Phase 14+.
 * ═══════════════════════════════════════════════════════════════════════
 */

import type { BioMemoryState } from '../types/state';
import type { BioMemoryEvent } from '../types/events';
import type { LocalWormReceipt } from '../types/receipt';
import type { WitnessEvent } from '../types/witness';
import { createInitialState } from '../types/state';
import { bioMemoryReducer, pushBounded } from './reducer';
import { MEMORY_CONSTANTS } from '../constants';

let globalState: BioMemoryState = createInitialState();

export class BioMemoryStore {
  private state: BioMemoryState;

  constructor(initialState?: BioMemoryState) {
    this.state = initialState ?? { ...globalState };
  }

  getState(): BioMemoryState {
    return this.state;
  }

  dispatch(event: BioMemoryEvent): void {
    this.state = bioMemoryReducer(this.state, event);
    globalState = this.state;
  }

  appendReceipt(receipt: LocalWormReceipt): void {
    const frozenReceipt = Object.freeze({ ...receipt });
    this.state = {
      ...this.state,
      receipts: pushBounded(this.state.receipts, frozenReceipt, MEMORY_CONSTANTS.MAX_RECEIPTS),
      updatedAt: Date.now()
    };
    globalState = this.state;
  }

  appendWitness(witness: WitnessEvent): void {
    const frozenWitness = Object.freeze({ ...witness });
    this.state = {
      ...this.state,
      witnesses: pushBounded(this.state.witnesses, frozenWitness, MEMORY_CONSTANTS.MAX_WITNESSES),
      updatedAt: Date.now()
    };
    globalState = this.state;
  }

  setChainHead(hash: string): void {
    this.state = {
      ...this.state,
      chainHead: hash,
      updatedAt: Date.now()
    };
    globalState = this.state;
  }

  getReceipt(episodeId: string): LocalWormReceipt | null {
    const found = this.state.receipts.find(r => r.episodeId === episodeId);
    return found ?? null;
  }

  getChainHead(): string | null {
    return this.state.chainHead;
  }

  getReceiptCount(): number {
    return this.state.receipts.length;
  }

  getEventCount(): number {
    return this.state.events.length;
  }

  getWitnessCount(): number {
    return this.state.witnesses.length;
  }
}

export function getGlobalStore(): BioMemoryStore {
  return new BioMemoryStore(globalState);
}

export function resetGlobalStore(): void {
  globalState = createInitialState();
}
