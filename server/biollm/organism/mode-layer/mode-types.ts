/**
 * Mode Layer v1 — Type Definitions
 *
 * Cognitive mode modulation types derived from the Codon Map's
 * Mode-Family Coupling matrix. Four network modes modulate basin
 * scoring so the same query routes differently depending on the
 * organism's cognitive state.
 *
 * Formula: w_eff = w_hebb + g(mode) * w_mode
 */

/** Four network-level cognitive modes (v1 subset). */
export type CognitiveNetwork = 'DMN' | 'CEN' | 'SALIENCE' | 'VALUATION';

/** Seven semantic codon families from the Codon Map columns. */
export type CodonFamily =
  | 'META'
  | 'EXIST'
  | 'RELATION'
  | 'STRUCT'
  | 'KNOW'
  | 'VALUE'
  | 'ACTION';

/** Per-mode gain vector — how strongly each network mode is active right now. */
export type ModeGainVector = Record<CognitiveNetwork, number>;

/** Per-basin affinity vector — how strongly this basin responds to each mode. */
export type ModeAffinityVector = Record<CognitiveNetwork, number>;

/** Organism-level mode state, tracked in the heartbeat. */
export interface ModeState {
  /** Dominant mode (highest gain). */
  activeMode: CognitiveNetwork;
  /** Full gain vector for all four modes. */
  gains: ModeGainVector;
  /** Tick at which this mode was detected. */
  detectedAtTick: number;
  /** Human-readable signal that triggered this mode. */
  signal: string;
}

/** All four cognitive network modes. */
export const COGNITIVE_NETWORKS: readonly CognitiveNetwork[] = [
  'DMN',
  'CEN',
  'SALIENCE',
  'VALUATION',
] as const;

/** All seven codon families. */
export const CODON_FAMILIES: readonly CodonFamily[] = [
  'META',
  'EXIST',
  'RELATION',
  'STRUCT',
  'KNOW',
  'VALUE',
  'ACTION',
] as const;

// ═══════════════════════════════════════════════════════════════════════
// CONNECTOME NETWORK TYPES
// NetworkId = connectome structure (which regions wire together, 9 nets)
// CognitiveNetwork = mode detector output (4 modes, unchanged)
// VALUATION mode maps to the LIMBIC network internally.
// ═══════════════════════════════════════════════════════════════════════

export type NetworkId =
  | 'DMN' | 'CEN' | 'SALIENCE' | 'LIMBIC'
  | 'LANGUAGE' | 'VISUAL' | 'SENSORIMOTOR' | 'DAN' | 'VAN';

export const ALL_NETWORK_IDS: readonly NetworkId[] = [
  'DMN', 'CEN', 'SALIENCE', 'LIMBIC',
  'LANGUAGE', 'VISUAL', 'SENSORIMOTOR', 'DAN', 'VAN',
] as const;

export type NetworkActivations = Record<NetworkId, number>;

export interface BrainRegion {
  id: string;
  name: string;
  system: string;
  brodmannArea: string | null;
  coupling: Record<CodonFamily, number>;
  primaryNetwork: NetworkId | null;
  secondaryNetwork: NetworkId | null;
  notes: string;
}

/** Map CognitiveNetwork (4 modes) to NetworkId (9 networks). */
export const MODE_TO_NETWORK: Record<CognitiveNetwork, NetworkId> = {
  DMN: 'DMN',
  CEN: 'CEN',
  SALIENCE: 'SALIENCE',
  VALUATION: 'LIMBIC',
};
