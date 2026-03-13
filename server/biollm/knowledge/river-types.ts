/**
 * L5 WIKIPEDIA RIVER - Type Definitions
 * 
 * "A bucket fills once. A river flows forever."
 * 
 * These types define the crash-resumable state structure for continuous
 * Wikipedia streaming into the living manifold.
 */

export type RiverStatus = 'idle' | 'running' | 'paused' | 'exhausted' | 'error';

export interface RiverConfig {
  categories: string[];
  targetArticlesPerSecond: number;
  minDelayMs: number;
  batchSize: number;
  maxRetries: number;
  backoffMultiplier: number;
  maxBackoffMs: number;
}

export interface RiverCursor {
  currentCategoryIndex: number;
  continueToken: string | null;
  itemsProcessed: number;
  lastTitle: string | null;
  lastRevisionId: string | null;
  lastUpdated: number;
}

export interface RiverStats {
  totalBasinsCreated: number;
  duplicatesSkipped: number;
  errors: number;
  startTime: number;
  lastSuccessTime: number;
}

export interface RiverState {
  status: RiverStatus;
  config: RiverConfig;
  cursor: RiverCursor;
  stats: RiverStats;
  errorCount: number;
  lastError: string | null;
  backoffUntilMs: number | null;
  stateVersion: 1;
  stateHash: string;
}

export interface WikiArticle {
  title: string;
  pageid: number;
  revisionId: string;
  extract: string;
  description?: string;
  category: string;
  retrievedAt: number;
  license: 'CC BY-SA 4.0';
}

export interface CategoryBatch {
  articles: Array<{ title: string; pageid: number }>;
  continueToken: string | null;
  hasMore: boolean;
}

export interface BasinProvenance {
  source: 'wikipedia';
  title: string;
  revisionId: string;
  retrievedAt: number;
  license: 'CC BY-SA 4.0';
  category: string;
  permalink: string;
}

export interface RiverBasin {
  id: string;
  center: { u: number; v: number; w: number };
  radius: number;
  depth: number;
  constitutionalText: string;
  provenance: BasinProvenance;
  timestamp: number;
}

export const DEFAULT_RIVER_CONFIG: RiverConfig = {
  categories: ['Philosophy', 'Science', 'Knowledge'],
  targetArticlesPerSecond: 1,
  minDelayMs: 250,
  batchSize: 25,
  maxRetries: 3,
  backoffMultiplier: 2,
  maxBackoffMs: 30000,
};

export const RIVER_CONSTANTS = {
  STATE_FILE: 'data/river/state.json',
  RIVER_INTERVAL_TICKS: 10,
  BASIN_DEPTH_MIN: 0.15,
  BASIN_DEPTH_MAX: 0.30,
  BASIN_RADIUS_MIN: 30,   // Increased to capture queries routed to category centers
  BASIN_RADIUS_MAX: 45,   // Query spread ±20 + basin spread ±30 = max 50 units distance
  MAX_TEXT_BYTES: 4096,
  SPREAD_MAX: 30,
};
