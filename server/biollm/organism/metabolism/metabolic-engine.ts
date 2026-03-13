// ═══════════════════════════════════════════════════════════════
// METABOLIC ENGINE - Main Controller
// "Adam eats to store potential, sleeps to convert it, and wakes to spend it."
// ═══════════════════════════════════════════════════════════════

import type { ManifoldCoordinate } from '../types';
import { 
  MetabolicState, 
  AdamState, 
  SemanticPayload, 
  CriticEpisode, 
  METABOLIC_CONSTANTS as MC,
  createInitialMetabolicState
} from './metabolic-state';
import { 
  calculateSleepPressure, 
  determineState, 
  SleepPressureResult 
} from './sleep-pressure';
import { ingest, IngestResult } from './ingestion';
import { executeSleepCycle, SleepCycleResult, SLEEP_PERMISSIONS } from './sleep-cycle';

// ═══════════════════════════════════════════════════════════════
// EVENT TYPES
// ═══════════════════════════════════════════════════════════════

export type MetabolicEvent = 
  | { type: 'stateChange'; from: AdamState; to: AdamState }
  | { type: 'sleep'; result: SleepCycleResult }
  | { type: 'ingest'; result: IngestResult }
  | { type: 'atpSpent'; amount: number; remaining: number }
  | { type: 'atpDebt'; amount: number; totalDebt: number }
  | { type: 'criticEpisode'; episode: CriticEpisode }
  | { type: 'positionUpdate'; position: ManifoldCoordinate }
  | { type: 'tick'; tick: number; pressure: SleepPressureResult };

export type MetabolicEventType = MetabolicEvent['type'];

interface MetabolicListener {
  event: MetabolicEventType;
  callback: (data: any) => void;
}

export interface TickResult {
  tick: number;
  event: 'TICK' | 'SLEEP_CYCLE';
  pressure?: SleepPressureResult;
  sleepResult?: SleepCycleResult;
}

// ═══════════════════════════════════════════════════════════════
// METABOLIC ENGINE
// ═══════════════════════════════════════════════════════════════

export class MetabolicEngine {
  private state: MetabolicState;
  private currentTick: number = 0;
  private listeners: MetabolicListener[] = [];
  
  constructor(initialPosition: ManifoldCoordinate = { u: 0, v: 0, w: 0 }) {
    this.state = createInitialMetabolicState(initialPosition);
  }
  
  // ─────────────────────────────────────────────────────────────
  // TICK (Called each game tick)
  // ─────────────────────────────────────────────────────────────
  async tick(): Promise<TickResult> {
    this.currentTick++;
    
    // If currently sleeping, don't advance wakeful counters
    if (this.state.state === 'SLEEPING' || this.state.state === 'DEEP_SLEEP') {
      // Sleeping tick - just emit and return
      const pressure = calculateSleepPressure(this.state);
      this.emit('tick', { tick: this.currentTick, pressure });
      return { tick: this.currentTick, event: 'TICK', pressure };
    }
    
    // Update circadian phase (bounded 0-1)
    this.state.ticksSinceWake++;
    this.state.circadianPhase = (this.state.ticksSinceWake % this.state.circadianPeriod) / this.state.circadianPeriod;
    
    // Decay critic fatigue slowly
    this.state.criticDensity = Math.max(0, this.state.criticDensity - MC.CRITIC_FATIGUE_DECAY);
    
    // Calculate sleep pressure
    const pressure = calculateSleepPressure(this.state);
    const newState = determineState(pressure);
    
    // State transition
    if (newState !== this.state.state) {
      const oldState = this.state.state;
      
      // Check if transitioning to sleep (geometry forces sleep)
      if ((newState === 'SLEEPING' || newState === 'DEEP_SLEEP') && 
          (oldState === 'AWAKE' || oldState === 'DROWSY')) {
        
        // Emit transition to sleep
        this.emit('stateChange', { from: oldState, to: newState });
        
        // Execute sleep cycle (this will set state to sleeping, then back to awake)
        const sleepResult = await executeSleepCycle(this.state, this.currentTick);
        
        // Emit sleep completion
        this.emit('sleep', sleepResult);
        
        // Emit wake transition
        this.emit('stateChange', { from: newState, to: 'AWAKE' });
        
        this.emit('tick', { tick: this.currentTick, pressure });
        return { tick: this.currentTick, event: 'SLEEP_CYCLE', sleepResult, pressure };
      }
      
      // Normal state transition (e.g., AWAKE -> DROWSY)
      this.state.state = newState;
      this.state.lastStateChange = this.currentTick;
      this.emit('stateChange', { from: oldState, to: newState });
    }
    
    this.emit('tick', { tick: this.currentTick, pressure });
    return { tick: this.currentTick, event: 'TICK', pressure };
  }
  
  // ─────────────────────────────────────────────────────────────
  // INGEST (Eating)
  // ─────────────────────────────────────────────────────────────
  eat(payload: SemanticPayload, source: string): IngestResult {
    const result = ingest(this.state, payload, source, this.currentTick);
    if (result.success) {
      this.emit('ingest', result);
    }
    return result;
  }
  
  // ─────────────────────────────────────────────────────────────
  // SPEND ATP (Navigation cost)
  // ─────────────────────────────────────────────────────────────
  spendATP(amount: number): boolean {
    if (this.state.state === 'SLEEPING' || this.state.state === 'DEEP_SLEEP') {
      return false; // Cannot spend while sleeping
    }
    
    if (this.state.atp >= amount) {
      this.state.atp -= amount;
      this.emit('atpSpent', { amount, remaining: this.state.atp });
      return true;
    } else {
      // Overspending creates debt
      const deficit = amount - this.state.atp;
      this.state.atp = 0;
      this.state.atpDebt += deficit;
      this.emit('atpDebt', { amount: deficit, totalDebt: this.state.atpDebt });
      return true; // Allow but create debt
    }
  }
  
  // ─────────────────────────────────────────────────────────────
  // REGEN ATP (Band-aware regeneration from heartbeat tick)
  // Independent of sleep cycle recovery — parallel pathway.
  // ─────────────────────────────────────────────────────────────
  regenATP(amount: number): void {
    this.state.atp = Math.min(this.state.atp + amount, this.state.maxAtp);
  }

  getATPBalance(): number {
    return this.state.atp;
  }

  getATPPercentage(): number {
    return this.state.maxAtp > 0 ? (this.state.atp / this.state.maxAtp) * 100 : 0;
  }

  // ─────────────────────────────────────────────────────────────
  // RECORD CRITIC EPISODE (For dream replay)
  // ─────────────────────────────────────────────────────────────
  recordCriticEpisode(episode: Omit<CriticEpisode, 'replayCount'>): void {
    this.state.dreamReplayQueue.push({ ...episode, replayCount: 0 });
    this.state.criticDensity += 1;
    this.emit('criticEpisode', { ...episode, replayCount: 0 });
  }
  
  // ─────────────────────────────────────────────────────────────
  // UPDATE POSITION
  // ─────────────────────────────────────────────────────────────
  updatePosition(position: ManifoldCoordinate): void {
    if (this.state.state === 'SLEEPING' || this.state.state === 'DEEP_SLEEP') {
      return; // Cannot move while sleeping
    }
    this.state.position = position;
    this.emit('positionUpdate', position);
  }
  
  // ─────────────────────────────────────────────────────────────
  // FORCE SLEEP (Only allowed if pressure threshold met)
  // "Adam will not sleep because we tell him to — he will sleep because the geometry makes wakefulness impossible"
  // ─────────────────────────────────────────────────────────────
  async forceSleep(type: 'LIGHT' | 'DEEP' = 'LIGHT'): Promise<SleepCycleResult | { error: string; pressure: number }> {
    const pressure = calculateSleepPressure(this.state);
    
    // Must meet minimum drowsy threshold to initiate any sleep
    if (pressure.total < MC.DROWSY_THRESHOLD) {
      return { 
        error: 'Cannot sleep - pressure too low. Geometry does not permit rest yet.',
        pressure: pressure.total
      };
    }
    
    // Deep sleep requires higher threshold
    if (type === 'DEEP' && pressure.total < MC.SLEEP_THRESHOLD) {
      // Allow light sleep instead
      type = 'LIGHT';
    }
    
    const oldState = this.state.state;
    const targetState = type === 'DEEP' ? 'DEEP_SLEEP' : 'SLEEPING';
    
    this.emit('stateChange', { from: oldState, to: targetState });
    
    const result = await executeSleepCycle(this.state, this.currentTick);
    this.emit('sleep', result);
    
    this.emit('stateChange', { from: targetState, to: 'AWAKE' });
    
    return result;
  }
  
  // ─────────────────────────────────────────────────────────────
  // GETTERS
  // ─────────────────────────────────────────────────────────────
  getState(): Readonly<MetabolicState> {
    return { ...this.state };
  }
  
  getSleepPressure(): SleepPressureResult {
    return calculateSleepPressure(this.state);
  }
  
  getCurrentTick(): number {
    return this.currentTick;
  }
  
  canAct(): boolean {
    return this.state.state === 'AWAKE' || this.state.state === 'DROWSY';
  }
  
  isAwake(): boolean {
    return this.state.state === 'AWAKE';
  }
  
  isDrowsy(): boolean {
    return this.state.state === 'DROWSY';
  }
  
  isSleeping(): boolean {
    return this.state.state === 'SLEEPING' || this.state.state === 'DEEP_SLEEP';
  }
  
  getPosition(): ManifoldCoordinate {
    return { ...this.state.position };
  }
  
  // ─────────────────────────────────────────────────────────────
  // SERIALIZATION (For persistence)
  // ─────────────────────────────────────────────────────────────
  serialize(): string {
    return JSON.stringify({
      state: this.state,
      currentTick: this.currentTick
    });
  }
  
  static deserialize(json: string, listeners: MetabolicListener[] = []): MetabolicEngine {
    const data = JSON.parse(json);
    const engine = new MetabolicEngine();
    engine.state = data.state;
    engine.currentTick = data.currentTick;
    engine.listeners = listeners;
    return engine;
  }
  
  // ─────────────────────────────────────────────────────────────
  // EVENTS
  // ─────────────────────────────────────────────────────────────
  on(event: MetabolicEventType, callback: (data: any) => void): () => void {
    const listener = { event, callback };
    this.listeners.push(listener);
    return () => {
      const idx = this.listeners.indexOf(listener);
      if (idx > -1) this.listeners.splice(idx, 1);
    };
  }
  
  private emit(event: MetabolicEventType, data: any): void {
    for (const listener of this.listeners) {
      if (listener.event === event) {
        try {
          listener.callback(data);
        } catch (e) {
          console.error(`[MetabolicEngine] Listener error for ${event}:`, e);
        }
      }
    }
  }
}

// ═══════════════════════════════════════════════════════════════
// SINGLETON INSTANCE
// ═══════════════════════════════════════════════════════════════

let globalEngine: MetabolicEngine | null = null;

export function getMetabolicEngine(): MetabolicEngine {
  if (!globalEngine) {
    globalEngine = new MetabolicEngine();
  }
  return globalEngine;
}

export function resetMetabolicEngine(position?: ManifoldCoordinate): MetabolicEngine {
  globalEngine = new MetabolicEngine(position);
  return globalEngine;
}
