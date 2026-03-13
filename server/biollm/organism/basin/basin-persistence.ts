/**
 * Basin Persistence — Save and Load Basin State
 * 
 * Basins persist across restarts so Adam's learning accumulates.
 */

import * as fs from 'fs';
import * as path from 'path';
import type { NeuralBasin, BasinSeed } from './neural-basin';
import { BasinFormationEngine, getGlobalBasinEngine } from './neural-basin';

const DATA_DIR = 'data/basins';
const BASIN_FILE = path.join(DATA_DIR, 'basins.json');

interface PersistedBasinState {
  version: number;
  savedAt: number;
  basins: NeuralBasin[];
  seeds: [string, BasinSeed[]][];
  stats: {
    totalActivations: number;
    totalBerryPhase: number;
  };
}

export function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function saveBasinState(): void {
  ensureDataDir();
  
  const engine = getGlobalBasinEngine();
  const exported = engine.exportState();
  const stats = engine.getStats();
  
  const state: PersistedBasinState = {
    version: 1,
    savedAt: Date.now(),
    basins: exported.basins,
    seeds: exported.seeds,
    stats: {
      totalActivations: stats.totalActivations,
      totalBerryPhase: stats.totalBerryPhase,
    },
  };
  
  fs.writeFileSync(BASIN_FILE, JSON.stringify(state, null, 2));
  console.log(`[Basin] Saved ${state.basins.length} basins to disk`);
}

export function loadBasinState(): boolean {
  if (!fs.existsSync(BASIN_FILE)) {
    console.log('[Basin] No saved basin state found');
    return false;
  }
  
  try {
    const data = fs.readFileSync(BASIN_FILE, 'utf-8');
    const state: PersistedBasinState = JSON.parse(data);
    
    const engine = getGlobalBasinEngine();
    engine.importState({
      basins: state.basins,
      seeds: state.seeds,
    });
    
    console.log(`[Basin] Loaded ${state.basins.length} basins from disk (saved ${new Date(state.savedAt).toISOString()})`);
    return true;
  } catch (error) {
    console.error('[Basin] Failed to load basin state:', error);
    return false;
  }
}

export function autoSaveBasins(): void {
  setInterval(() => {
    const engine = getGlobalBasinEngine();
    const stats = engine.getStats();
    if (stats.totalBasins > 0) {
      saveBasinState();
    }
  }, 60000);
}
