/**
 * Cube Control Listener
 * 
 * Maps Rubik's Cube moves to 1D Babel shifts using BigInt precision.
 * Each move is a discrete jump on the Hilbert ribbon.
 */

import { CUBE_OFFSETS, isValidMove, CubeMove } from './cube-constants';
import { encodeBabelAddress, BabelAddress } from '../../topology/babel-address';
import { ManifoldBridge } from '../../topology/manifold-bridge';
import { ManifoldStateGuard, StateValidation } from '../../topology/manifold-state-guard';

export interface CubePosition {
  address: bigint;
  babelAddress: BabelAddress;
  canvasCoords: { u: number; v: number; w: number };
  moveHistory: string[];
  locked: boolean;
  validation: StateValidation;
}

export interface TargetState {
  address: bigint;
  text: string;
  frequency: number;
  isLocked: boolean;
}

export class CubeControlListener {
  private currentAddress: bigint = 0n;
  private moveHistory: string[] = [];
  private lastMoveBlocked: boolean = false;
  private lastBlockReason: string | undefined = undefined;
  private targetState: TargetState | null = null;
  
  constructor(initialAddress?: bigint) {
    if (initialAddress !== undefined) {
      this.currentAddress = initialAddress;
    }
  }
  
  setTarget(address: bigint, text: string, frequency: number): void {
    this.targetState = {
      address,
      text,
      frequency,
      isLocked: true
    };
  }
  
  clearTarget(): void {
    this.targetState = null;
  }
  
  getTarget(): TargetState | null {
    return this.targetState;
  }
  
  getDistanceToTarget(): number {
    if (!this.targetState) return -1;
    const diff = this.targetState.address - this.currentAddress;
    return Number(diff < 0n ? -diff : diff);
  }
  
  getCurrentAddress(): bigint {
    return this.currentAddress;
  }
  
  getMoveHistory(): string[] {
    return [...this.moveHistory];
  }
  
  onCubeMove(moveCode: string): CubePosition | null {
    if (!isValidMove(moveCode)) {
      console.warn(`Invalid cube move: ${moveCode}`);
      return null;
    }
    
    const offset = CUBE_OFFSETS[moveCode];
    if (offset === undefined) {
      return null;
    }
    
    const candidateAddress = this.currentAddress + offset;
    const validation = ManifoldStateGuard.validate(candidateAddress);
    
    if (validation.locked) {
      console.warn(`[StateGuard] Move blocked: ${validation.reason}`);
      this.lastMoveBlocked = true;
      this.lastBlockReason = validation.reason;
      return this.getPosition();
    }
    
    this.lastMoveBlocked = false;
    this.lastBlockReason = undefined;
    this.currentAddress = candidateAddress;
    this.moveHistory.push(moveCode);
    
    return this.getPosition();
  }
  
  applySequence(moves: string[]): CubePosition | null {
    for (const move of moves) {
      const result = this.onCubeMove(move);
      if (!result) return null;
    }
    return this.getPosition();
  }
  
  getPosition(): CubePosition {
    const validation = ManifoldStateGuard.validate(this.currentAddress);
    const canvasCoords = ManifoldBridge.addressToCanvas(this.currentAddress);
    const babelAddress = encodeBabelAddress(canvasCoords.u, canvasCoords.v);
    
    const isLocked = validation.locked || this.lastMoveBlocked;
    const reason = validation.reason || this.lastBlockReason;
    
    return {
      address: this.currentAddress,
      babelAddress,
      canvasCoords,
      moveHistory: [...this.moveHistory],
      locked: isLocked,
      validation: isLocked && this.lastMoveBlocked 
        ? { valid: false, locked: true, reason } 
        : validation
    };
  }
  
  reset(): void {
    this.currentAddress = 0n;
    this.moveHistory = [];
    this.lastMoveBlocked = false;
    this.lastBlockReason = undefined;
  }
  
  setAddress(address: bigint): void {
    this.currentAddress = address;
  }
}

let globalListener: CubeControlListener | null = null;

export function getGlobalCubeListener(): CubeControlListener {
  if (!globalListener) {
    globalListener = new CubeControlListener();
  }
  return globalListener;
}

export function resetGlobalCubeListener(): void {
  globalListener = null;
}
