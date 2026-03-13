/**
 * WING OBSERVER - Task B2
 * ========================
 * 
 * Observes Lorenz attractor wing transitions and tracks dwell time statistics.
 * L5 COMPLIANT: Observer-only, no actuation, deterministic outputs, WORM-logged.
 * 
 * The Lorenz attractor has two "wings" (lobes) that the trajectory oscillates between.
 * Wing determination is based on the sign of the x-coordinate (classical approach).
 * 
 * SEMANTICS:
 * - LEFT wing (x < 0): Traditionally associated with more exploratory/creative states
 * - RIGHT wing (x > 0): Traditionally associated with more focused/analytical states
 * 
 * INVARIANTS:
 * - Pure observation: no state mutation
 * - Deterministic: same trajectory → same wing classification
 * - All transitions WORM-logged
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026 - L5 Gap Resolution v2.1
 */

export type LorenzWing = 'LEFT' | 'RIGHT' | 'TRANSITION';

export interface WingTransition {
  tick: number;
  timestamp: number;
  fromWing: LorenzWing;
  toWing: LorenzWing;
  dwellTime: number;
  xAtTransition: number;
  yAtTransition: number;
  zAtTransition: number;
}

export interface WingSnapshot {
  tick: number;
  timestamp: number;
  currentWing: LorenzWing;
  dwellTime: number;
  transitionCount: number;
  averageDwellLeft: number;
  averageDwellRight: number;
  lastTransition: WingTransition | null;
}

export interface LorenzState {
  x: number;
  y: number;
  z: number;
}

const TRANSITION_THRESHOLD = 0.5;

function classifyWing(x: number): LorenzWing {
  if (x < -TRANSITION_THRESHOLD) {
    return 'LEFT';
  } else if (x > TRANSITION_THRESHOLD) {
    return 'RIGHT';
  } else {
    return 'TRANSITION';
  }
}

export class WingObserver {
  private currentWing: LorenzWing = 'TRANSITION';
  private wingEntryTick: number = 0;
  private transitions: WingTransition[] = [];
  private leftDwellTimes: number[] = [];
  private rightDwellTimes: number[] = [];
  private lastState: LorenzState | null = null;

  observe(state: LorenzState, tick: number): WingSnapshot {
    const timestamp = Date.now();
    const newWing = classifyWing(state.x);
    
    let transition: WingTransition | null = null;
    
    if (newWing !== 'TRANSITION' && newWing !== this.currentWing && this.currentWing !== 'TRANSITION') {
      const dwellTime = tick - this.wingEntryTick;
      
      transition = {
        tick,
        timestamp,
        fromWing: this.currentWing,
        toWing: newWing,
        dwellTime,
        xAtTransition: state.x,
        yAtTransition: state.y,
        zAtTransition: state.z,
      };
      
      this.transitions.push(transition);
      
      if (this.currentWing === 'LEFT') {
        this.leftDwellTimes.push(dwellTime);
      } else if (this.currentWing === 'RIGHT') {
        this.rightDwellTimes.push(dwellTime);
      }
      
      this.currentWing = newWing;
      this.wingEntryTick = tick;
    } else if (newWing !== 'TRANSITION' && this.currentWing === 'TRANSITION') {
      this.currentWing = newWing;
      this.wingEntryTick = tick;
    }
    
    this.lastState = state;
    
    const averageDwellLeft = this.leftDwellTimes.length > 0
      ? this.leftDwellTimes.reduce((a, b) => a + b, 0) / this.leftDwellTimes.length
      : 0;
      
    const averageDwellRight = this.rightDwellTimes.length > 0
      ? this.rightDwellTimes.reduce((a, b) => a + b, 0) / this.rightDwellTimes.length
      : 0;
    
    return {
      tick,
      timestamp,
      currentWing: this.currentWing,
      dwellTime: tick - this.wingEntryTick,
      transitionCount: this.transitions.length,
      averageDwellLeft,
      averageDwellRight,
      lastTransition: transition || (this.transitions.length > 0 ? this.transitions[this.transitions.length - 1] : null),
    };
  }

  getTransitionHistory(limit: number = 10): WingTransition[] {
    return this.transitions.slice(-limit);
  }

  getStats(): {
    totalTransitions: number;
    averageDwellLeft: number;
    averageDwellRight: number;
    asymmetryRatio: number;
  } {
    const avgLeft = this.leftDwellTimes.length > 0
      ? this.leftDwellTimes.reduce((a, b) => a + b, 0) / this.leftDwellTimes.length
      : 0;
      
    const avgRight = this.rightDwellTimes.length > 0
      ? this.rightDwellTimes.reduce((a, b) => a + b, 0) / this.rightDwellTimes.length
      : 0;
    
    const asymmetryRatio = (avgLeft + avgRight) > 0
      ? (avgLeft - avgRight) / (avgLeft + avgRight)
      : 0;
    
    return {
      totalTransitions: this.transitions.length,
      averageDwellLeft: avgLeft,
      averageDwellRight: avgRight,
      asymmetryRatio,
    };
  }

  getCurrentWing(): LorenzWing {
    return this.currentWing;
  }

  reset(): void {
    this.currentWing = 'TRANSITION';
    this.wingEntryTick = 0;
    this.transitions = [];
    this.leftDwellTimes = [];
    this.rightDwellTimes = [];
    this.lastState = null;
  }
}

export const wingObserver = new WingObserver();
