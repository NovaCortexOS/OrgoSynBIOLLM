/**
 * Socratic Phase Regimes — i-Rotation Map
 *
 * Maps each Socratic phase to the NEXT phase (multiplication by i)
 * and returns the cognitive mode gains for that rotated phase.
 *
 * The return pass routes under the next phase's gravity field:
 *   THESIS    (i^0) → return under ELENCHUS  (i^1)
 *   ELENCHUS  (i^1) → return under APORIA    (i^2)
 *   APORIA    (i^2) → return under SYNTHESIS  (i^3)
 *   SYNTHESIS (i^3) → return under ANAMNESIS  (i^4 = i^0)
 *   ANAMNESIS       → return under THESIS     (cycle closes)
 *
 * This breaks the 100% convergence by scoring A's vector under a
 * rotated cognitive regime, making divergence structurally possible.
 */

import type { ModeGainVector } from '../organism/mode-layer/mode-types';

const PHASE_ROTATION: Record<string, string> = {
  THESIS: 'ELENCHUS',
  ELENCHUS: 'APORIA',
  APORIA: 'SYNTHESIS',
  SYNTHESIS: 'ANAMNESIS',
  ANAMNESIS: 'THESIS',
};

const PHASE_MODE_GAINS: Record<string, ModeGainVector> = {
  THESIS:    { DMN: 0.10, CEN: 0.60, SALIENCE: 0.20, VALUATION: 0.10 },
  ELENCHUS:  { DMN: 0.05, CEN: 0.35, SALIENCE: 0.55, VALUATION: 0.05 },
  APORIA:    { DMN: 0.70, CEN: 0.10, SALIENCE: 0.10, VALUATION: 0.10 },
  SYNTHESIS: { DMN: 0.05, CEN: 0.15, SALIENCE: 0.10, VALUATION: 0.70 },
  ANAMNESIS: { DMN: 0.10, CEN: 0.60, SALIENCE: 0.20, VALUATION: 0.10 },
};

/**
 * Get the mode gains for the i-rotated return pass.
 * Forward phase X → return under phase X+1's gravity field.
 */
export function getReturnPassModeGains(forwardPhase: string): ModeGainVector | null {
  const nextPhase = PHASE_ROTATION[forwardPhase];
  if (!nextPhase) return null;
  return PHASE_MODE_GAINS[nextPhase] ?? null;
}
