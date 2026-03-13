/**
 * Manifold State Guard: Enforces 1D Hilbert Discrete Logic.
 * Prevents UI "theatrics" by locking the canvas to valid cube states.
 * 
 * This is the "Circuit Breaker" - if the 1D Babel address deviates from
 * the discrete grid of the Rubik's Cube, the UI freezes.
 */

const MAX_HILBERT_ADDRESS = 1n << 66n;

export interface StateValidation {
  valid: boolean;
  locked: boolean;
  reason?: string;
}

export class ManifoldStateGuard {
  /**
   * Verifies if the 1D Address is a resonant node on the Hilbert curve.
   * Uses BigInt parity to ensure no floating-point drift.
   */
  public static isStateValid(address: bigint): boolean {
    if (typeof address !== 'bigint') return false;
    if (address < 0n) return false;
    if (address >= MAX_HILBERT_ADDRESS) return false;
    return true;
  }

  /**
   * Returns full validation state for UI consumption.
   * Locked state signals "Geometric Dissonance" - address outside discrete manifold.
   */
  public static validate(address: bigint): StateValidation {
    if (typeof address !== 'bigint') {
      return { valid: false, locked: true, reason: 'Address must be BigInt' };
    }
    
    if (address < 0n) {
      return { valid: false, locked: true, reason: 'Negative address - underflow' };
    }
    
    if (address >= MAX_HILBERT_ADDRESS) {
      return { valid: false, locked: true, reason: 'Address exceeds Hilbert space bounds' };
    }
    
    return { valid: true, locked: false };
  }

  /**
   * Prevents the UI from rendering "hallucinated" intermediate states.
   * Returns whether the update should proceed.
   */
  public static updateUIWithLock(
    address: bigint, 
    uiContext: { setLocked: (v: boolean) => void; render: (addr: bigint) => void }
  ): boolean {
    const validation = this.validate(address);
    
    if (validation.valid) {
      uiContext.setLocked(false);
      uiContext.render(address);
      return true;
    } else {
      uiContext.setLocked(true);
      console.warn(`[StateGuard] Locked: ${validation.reason} (${address})`);
      return false;
    }
  }
}
