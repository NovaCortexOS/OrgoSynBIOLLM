/**
 * L5 ORGANISM HEARTBEAT - Type Definitions
 * 
 * "The L5 semantic manifold evolves continuously. Queries sample the living state;
 * they do not resurrect a frozen one."
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026
 * @status APPROVED FOR EXECUTION
 */

import { LorenzState } from '../../unified-geometry/types';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

export const HEARTBEAT_INTERVAL_MS = 1000;       // 1 Hz organism pulse (was 10Hz — event loop starvation)
export const CHECKPOINT_INTERVAL_TICKS = 10;     // WORM receipt every 10 seconds (at 1Hz)
export const WATCHDOG_TIMEOUT_MS = 12000;        // 2x DEEP interval + jitter margin

// Lorenz Evolution
export const LORENZ_DT = 0.01;                   // Integration timestep

// Fatigue Decay (continuous - slower than query-time)
export const CONTINUOUS_FATIGUE_DECAY = 0.995;   // Per-tick decay factor
export const FATIGUE_FLOOR = 0.0;                // Minimum fatigue value

// Basin Drift
export const MAX_PHASE_DRIFT_PER_TICK = 0.001;   // Radians per tick
export const DRIFT_ENABLED = true;               // Feature flag

// Sleep Pressure & Consolidation
export const SLEEP_PRESSURE_ACCUMULATION = 0.001;   // Per-tick sleep pressure increase (10x at 1Hz)
export const SLEEP_PRESSURE_DECAY_ON_QUERY = 0.1;   // Reset on activity
export const MAX_IDLE_TICKS = 3600;                  // 1 hour at 1Hz → trigger consolidation

// Pressure Field (CD-7 - feature-flagged)
export const PRESSURE_FIELD_ENABLED = true;      // ENABLED - pressure field active
export const PRESSURE_DECAY_RATE = 0.01;         // Per-tick decay (10x at 1Hz)
export const TRIBUTARY_THRESHOLD = 10.0;         // Pressure needed to propose
export const MIN_BASIN_SEPARATION = 15.0;        // Min distance between basins
export const HOTSPOT_CHECK_INTERVAL = 10;        // Ticks (10s at 1Hz) between tributary scans
export const PRUNE_INTERVAL = 60;                // Ticks (1 min at 1Hz) between cell pruning

// Wikipedia River (CD-9 - continuous knowledge streaming)
export const RIVER_ENABLED = true;               // ENABLED - river flows with heartbeat
export const RIVER_PROCESS_INTERVAL = 1;         // Ticks (1 second at 1Hz) between river processing

// L5 Autonomous Learning (hierarchical basin genetics)
export const LEARNING_ENABLED = true;            // ENABLED - autonomous learning active
export const LEARNING_BPTT_INTERVAL = 10;        // Ticks (10s at 1Hz) between BPTT cycles
export const LEARNING_POLLINATION_INTERVAL = 50;  // Ticks (50s at 1Hz) between pollination checks

// Socratic Training (COGITO↔ERGO_SUM dialogic learning)
// L5: DISABLED BY DEFAULT - Runs but fails (0% consensus, 0.00% coherence gain)
// Re-enable only when measurable gain proven (TGA1 override required)
export const SOCRATIC_TRAINING_ENABLED = false;  // DISABLED - collapses with no gain

// Socratic Controller (dual-trajectory anamnesis protocol)
// L5: DISABLED BY DEFAULT - Runs but fails until gains proven
export const SOCRATIC_CONTROLLER_ENABLED = false;  // DISABLED - awaiting proof of measurable gain
export const SOCRATIC_CONTROLLER_INTERVAL = 20;   // Ticks (20s at 1Hz) between dialogues

// NEW: Socratic Dialogue Engine (COGITO proposes, ERGO_SUM challenges)
// Routes through REAL probability field, Reflector shaping, Hebbian learning
// Phases: THESIS → ELENCHUS → APORIA → SYNTHESIS → ANAMNESIS
export const SOCRATIC_DIALOGUE_ENABLED = true;    // ENABLED - new engine with full pipeline
export const SOCRATIC_DIALOGUE_INTERVAL = 300;    // Ticks (5 min at 1Hz) between autonomous dialogues

// SEC EDGAR Gatherer (autonomous filing ingestion)
export const SEC_GATHERER_ENABLED = true;          // ENABLED - autonomous SEC filing ingestion
export const SEC_GATHERER_INTERVAL = 1800;         // Ticks (30 min at 1Hz) between EDGAR fetches

// Geological Shift (24-hour basin hardening/pruning cycle)
export const GEOLOGICAL_SHIFT_ENABLED = true;     // ENABLED - 24hr geological processing
export const GEOLOGICAL_CHECK_INTERVAL = 3600;    // Ticks (1 hour at 1Hz) - check if 24hr cycle due

// ═══════════════════════════════════════════════════════════════════════════
// INTERFACES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Core heartbeat state - the organism's vital signs
 */
export interface HeartbeatState {
  // Timing
  tick: number;                    // Monotonically increasing
  lastHeartbeatMs: number;         // Wall-clock timestamp
  
  // Lorenz (evolved continuously)
  lorenz: LorenzState;
  
  // Homeostasis
  sleepPressure: number;           // 0-1, accumulates during idle
  idleTickCount: number;           // Ticks since last query
  ticksSinceLastQuery: number;     // Alias for idleTickCount (SX1 compatibility)
  
  // Mode Layer v1: Current cognitive mode (DMN, CEN, SALIENCE, VALUATION)
  currentMode?: import('../mode-layer/mode-types').ModeState;
  
  // Status
  isRunning: boolean;
  isPaused: boolean;
}

/**
 * WORM receipt for periodic heartbeat checkpoints
 */
export interface HeartbeatCheckpoint {
  type: 'HEARTBEAT_CHECKPOINT';
  tick: number;
  timestamp: number;
  
  // Lorenz state snapshot
  lorenzState: LorenzState;
  
  // Fatigue summary
  fatigueSnapshot: {
    activeTowers: number;
    totalFatigue: number;
    mostFatigued: string | null;
  };
  
  // Homeostasis
  sleepPressure: number;
  idleTickCount: number;
  
  // Basin drift summary (if enabled)
  basinDrift?: {
    driftedBasins: number;
    totalPhaseChange: number;
  };
  
  // Chain link for WORM integrity
  previousCheckpointHash: string;
  hash: string;
}

/**
 * Fatigue snapshot for WORM checkpoints
 */
export interface FatigueSnapshot {
  activeTowers: number;
  totalFatigue: number;
  mostFatigued: string | null;
}

/**
 * Basin drift summary
 */
export interface BasinDriftSummary {
  driftedBasins: number;
  totalPhaseChange: number;
}

/**
 * Consolidation trigger event
 */
export interface ConsolidationTrigger {
  reason: 'IDLE_THRESHOLD' | 'MANUAL' | 'SLEEP_PRESSURE';
  idleTicks: number;
  sleepPressure: number;
  timestamp?: number;
}

/**
 * Health status for monitoring endpoint
 */
export interface HeartbeatHealth {
  isAlive: boolean;
  tick: number;
  lastPulseMs: number;
  timeSinceLastPulse: number;
  lorenzState: LorenzState;
  sleepPressure: number;
  idleTickCount: number;
  nextCheckpointIn: number;
  watchdogTriggered: boolean;
}

/**
 * Heartbeat update for telemetry
 */
export interface HeartbeatTelemetryUpdate {
  tick: number;
  lorenz: LorenzState;
  sleepPressure: number;
  idleTickCount: number;
  isAlive: boolean;
}
