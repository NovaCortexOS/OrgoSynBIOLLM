/**
 * L5 WIKIPEDIA RIVER - Persistence Layer
 * 
 * Atomic file writes with hash verification.
 * The river survives server restarts.
 */

import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { 
  RiverState, 
  RiverStatus,
  DEFAULT_RIVER_CONFIG,
  RIVER_CONSTANTS 
} from './river-types';

const STATE_FILE = RIVER_CONSTANTS.STATE_FILE;

function computeStateHash(state: Omit<RiverState, 'stateHash'>): string {
  const content = JSON.stringify(state);
  return createHash('sha256').update(content).digest('hex').slice(0, 16);
}

function createEmptyState(): RiverState {
  const baseState = {
    status: 'idle' as RiverStatus,
    config: { ...DEFAULT_RIVER_CONFIG },
    cursor: {
      currentCategoryIndex: 0,
      continueToken: null,
      itemsProcessed: 0,
      lastTitle: null,
      lastRevisionId: null,
      lastUpdated: Date.now(),
    },
    stats: {
      totalBasinsCreated: 0,
      duplicatesSkipped: 0,
      errors: 0,
      startTime: 0,
      lastSuccessTime: 0,
    },
    errorCount: 0,
    lastError: null,
    backoffUntilMs: null,
    stateVersion: 1 as const,
  };
  
  return {
    ...baseState,
    stateHash: computeStateHash(baseState),
  };
}

export function ensureRiverDirectory(): void {
  const dir = path.dirname(STATE_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`[River] Created directory: ${dir}`);
  }
}

export function loadRiverState(): RiverState {
  ensureRiverDirectory();
  
  if (!fs.existsSync(STATE_FILE)) {
    console.log('[River] No state file found, creating empty state');
    const emptyState = createEmptyState();
    saveRiverState(emptyState);
    return emptyState;
  }
  
  try {
    const content = fs.readFileSync(STATE_FILE, 'utf-8');
    const state = JSON.parse(content) as RiverState;
    
    const { stateHash, ...rest } = state;
    const computedHash = computeStateHash(rest);
    
    if (computedHash !== stateHash) {
      console.error(`[River] STATE CORRUPTION DETECTED! Expected ${stateHash}, got ${computedHash}`);
      const errorState = createEmptyState();
      errorState.status = 'error';
      errorState.lastError = 'State file corruption detected on load';
      saveRiverState(errorState);
      return errorState;
    }
    
    console.log(`[River] Loaded state: status=${state.status}, processed=${state.cursor.itemsProcessed}, basins=${state.stats.totalBasinsCreated}`);
    return state;
    
  } catch (error) {
    console.error('[River] Failed to load state:', error);
    const errorState = createEmptyState();
    errorState.status = 'error';
    errorState.lastError = `Failed to parse state file: ${error}`;
    saveRiverState(errorState);
    return errorState;
  }
}

export function saveRiverState(state: RiverState): boolean {
  ensureRiverDirectory();
  
  const { stateHash: _, ...rest } = state;
  const newHash = computeStateHash(rest);
  const stateWithHash: RiverState = {
    ...rest,
    stateHash: newHash,
  };
  
  const tempFile = STATE_FILE + '.tmp';
  
  try {
    fs.writeFileSync(tempFile, JSON.stringify(stateWithHash, null, 2), 'utf-8');
    fs.renameSync(tempFile, STATE_FILE);
    return true;
  } catch (error) {
    console.error('[River] Failed to save state:', error);
    try {
      if (fs.existsSync(tempFile)) {
        fs.unlinkSync(tempFile);
      }
    } catch {}
    return false;
  }
}

export function updateCursor(
  state: RiverState,
  updates: Partial<RiverState['cursor']>
): RiverState {
  return {
    ...state,
    cursor: {
      ...state.cursor,
      ...updates,
      lastUpdated: Date.now(),
    },
  };
}

export function updateStats(
  state: RiverState,
  updates: Partial<RiverState['stats']>
): RiverState {
  return {
    ...state,
    stats: {
      ...state.stats,
      ...updates,
    },
  };
}

export function setRiverStatus(state: RiverState, status: RiverStatus): RiverState {
  return {
    ...state,
    status,
  };
}

export function setRiverError(state: RiverState, error: string): RiverState {
  return {
    ...state,
    status: 'error',
    errorCount: state.errorCount + 1,
    lastError: error,
  };
}

export function setBackoff(state: RiverState, backoffMs: number): RiverState {
  return {
    ...state,
    backoffUntilMs: Date.now() + backoffMs,
  };
}

export function clearBackoff(state: RiverState): RiverState {
  return {
    ...state,
    backoffUntilMs: null,
  };
}
