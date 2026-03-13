/**
 * THE RIBOSOME — Translation Engine
 *
 * Reads the organism's continuous state, discretizes it into the four bases,
 * builds a codon, and translates it into an amino acid via the frozen table.
 *
 * The ribosome also expresses proteins: sequences of amino acids terminated
 * by stop codons. A protein IS a behavior chain.
 *
 * Forward: State → Codon → Amino Acid → Protein → Behavior
 */

import {
  type Mode, type Motion, type Certainty, type Arousal,
  type TickState, type AminoAcid,
  CODON_TABLE, buildCodon,
} from './codon-table';

// ═══════════════════════════════════════════════════════════════════════════
// BASE DISCRETIZERS — Snap continuous signals to categorical states
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Discretize cognitive mode from the mode layer.
 * Already categorical — pass through with validation.
 */
export function discretizeMode(activeMode: string): Mode {
  const valid: Mode[] = ['CEN', 'DMN', 'SALIENCE', 'VALUATION'];
  if (valid.includes(activeMode as Mode)) return activeMode as Mode;
  return 'CEN';
}

/**
 * Discretize motion from orbital classification and velocity.
 * CAPTURE/high-velocity-toward → APPROACH
 * ESCAPE/moving-away → RETREAT
 * ORBIT/circling → ORBIT
 * No movement/low energy → STILL
 */
export function discretizeMotion(
  orbitClass: string | null,
  velocityMagnitude: number,
  energyDelta: number,
): Motion {
  if (!orbitClass || velocityMagnitude < 0.01) return 'STILL';
  if (orbitClass === 'CAPTURE') return 'APPROACH';
  if (orbitClass === 'ESCAPE') return 'RETREAT';
  if (orbitClass === 'ORBIT') return 'ORBIT';
  if (energyDelta < -0.1) return 'APPROACH';
  if (energyDelta > 0.1) return 'RETREAT';
  return 'STILL';
}

/**
 * Discretize certainty from routing confidence and null hypothesis.
 * genuineCollapse + high confidence → CONFIDENT
 * genuineCollapse + low confidence → UNCERTAIN
 * !genuineCollapse (noise lottery) → CONFLICTED
 * No routing result → NULL
 */
export function discretizeCertainty(
  confidence: number | null,
  genuineCollapse: boolean | null,
  hasRoutingResult: boolean,
): Certainty {
  if (!hasRoutingResult || confidence === null) return 'NULL';
  if (genuineCollapse === false) return 'CONFLICTED';
  if (confidence >= 0.6) return 'CONFIDENT';
  if (confidence >= 0.2) return 'UNCERTAIN';
  return 'NULL';
}

/**
 * Discretize arousal from telemetry arousal value and NE spike detection.
 * NE spike or arousal > 0.7 → SPIKE
 * arousal > 0.3 → ELEVATED
 * arousal > -0.3 → BASELINE
 * arousal <= -0.3 → SUPPRESSED
 */
export function discretizeArousal(
  arousalValue: number,
  neSpike: boolean = false,
): Arousal {
  if (neSpike || arousalValue > 0.7) return 'SPIKE';
  if (arousalValue > 0.3) return 'ELEVATED';
  if (arousalValue > -0.3) return 'BASELINE';
  return 'SUPPRESSED';
}

// ═══════════════════════════════════════════════════════════════════════════
// THE RIBOSOME — Translate state to behavior
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Build a TickState from the organism's continuous signals.
 */
export function readTickState(signals: {
  activeMode: string;
  orbitClass: string | null;
  velocityMagnitude: number;
  energyDelta: number;
  confidence: number | null;
  genuineCollapse: boolean | null;
  hasRoutingResult: boolean;
  arousalValue: number;
  neSpike?: boolean;
  tick: number;
}): TickState {
  return {
    mode: discretizeMode(signals.activeMode),
    motion: discretizeMotion(signals.orbitClass, signals.velocityMagnitude, signals.energyDelta),
    certainty: discretizeCertainty(signals.confidence, signals.genuineCollapse, signals.hasRoutingResult),
    arousal: discretizeArousal(signals.arousalValue, signals.neSpike),
    tick: signals.tick,
  };
}

/**
 * Translate a single tick state into an amino acid.
 * SUPPRESSED arousal forces STOP3_SLEEP regardless of codon.
 */
export function translate(tick: TickState): AminoAcid {
  if (tick.arousal === 'SUPPRESSED') return 'STOP3_SLEEP';

  const codon = buildCodon(tick.mode, tick.motion, tick.certainty);
  const aa = CODON_TABLE[codon];

  if (!aa) {
    console.error(`[RIBOSOME] Transcription error: unknown codon ${codon}`);
    return 'STOP1_ABSTAIN';
  }

  return aa;
}

/**
 * Express a protein from a sequence of tick states.
 * Transcription terminates at the first stop codon.
 */
export function expressProtein(ticks: TickState[]): AminoAcid[] {
  const protein: AminoAcid[] = [];

  for (const tick of ticks) {
    const aa = translate(tick);
    protein.push(aa);
    if (aa.startsWith('STOP')) break;
  }

  return protein;
}

/**
 * Describe a protein as a human-readable behavior narrative.
 */
export function describeProtein(protein: AminoAcid[]): string {
  const DESCRIPTIONS: Record<AminoAcid, string> = {
    GLY_HOLD: 'wait', ALA_GROUND: 'return to base', VAL_ANCHOR: 'anchor here',
    LEU_STEP: 'cautious advance', ILE_LEAP: 'commit', PRO_PIVOT: 'change direction',
    PHE_BRIDGE: 'connect ideas', TRP_BIND: 'strengthen corridor', MET_SEED: 'deposit knowledge',
    SER_TASTE: 'sample', THR_TEST: 'test hypothesis', TYR_WEIGH: 'evaluate conviction',
    ASP_SPEAK: 'articulate', GLU_SIGNAL: 'emit signal', ASN_MARK: 'mark trail',
    LYS_GATE: 'check constitution', ARG_BLOCK: 'refuse', HIS_WARN: 'flag anomaly',
    CYS_SYNC: 'sync hemispheres', GLN_REFLECT: 'introspect',
    STOP1_ABSTAIN: 'abstain', STOP2_CLOSE: 'close position', STOP3_SLEEP: 'sleep',
  };
  return protein.map(aa => DESCRIPTIONS[aa] || aa).join(' → ');
}

// ═══════════════════════════════════════════════════════════════════════════
// TICK STATE SINGLETON — Cached for genome expression reads
// ═══════════════════════════════════════════════════════════════════════════

let lastTickState: TickState | null = null;

export function setLastTickState(ts: TickState): void {
  lastTickState = ts;
}

export function getLastTickState(): TickState | null {
  return lastTickState;
}
