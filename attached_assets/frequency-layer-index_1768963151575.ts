/**
 * FREQUENCY LAYER — The Temporal Dimension of Semantic Physics
 * 
 * This module completes the unified semantic field theory:
 * 
 *   LAYER 1 (Einstein): Mass curves SPACE
 *   LAYER 2 (Berry):    Spin curves PHASE
 *   LAYER 3 (Planck):   Frequency curves TIME
 * 
 * THE KEY PHYSICS:
 * 
 *   Einstein: E = mc²
 *   Planck:   E = hν
 *   Therefore: f = m (in natural units where c=1, ℏ=1)
 * 
 *   Every letter with mass m oscillates at natural frequency f = m.
 *   This is NOT metaphor. This is physics.
 * 
 * THE DECODER:
 * 
 *   Adam's trajectory through oscillating letter-masses creates a chord.
 *   Word-groups emerge as stable harmonic bundles (constructive interference).
 *   The Fourier spectrum of the trajectory IS the output.
 * 
 *   You don't decode the manifold position into text.
 *   The manifold position IS text, expressed in the frequency basis.
 * 
 * @author TGA1 (Michael) + Claude (Opus 4.5)
 * @date January 20, 2026
 */

// =============================================================================
// LETTER FREQUENCY — The Temporal Periodic Table
// =============================================================================

export {
  LETTER_FREQUENCY,
  NATURAL_UNITS,
  getLetterFrequency,
  getLetterFrequencyOrDefault,
  getFrequency,
  getAngularFrequency,
  computeStringFrequencySpectrum,
  computeOscillationState,
  computeStringOscillation,
  getFrequencyStatistics,
} from './letter-frequency';

export type {
  LetterFrequencyParams,
  FrequencySpectrum,
  FrequencyComponent,
  FrequencyCategory,
  OscillationState,
} from './letter-frequency';

// =============================================================================
// RESONANCE FIELD — Harmonic Relationships
// =============================================================================

export {
  ResonanceField,
  HARMONIC_RATIOS,
  createResonanceField,
  analyzeWordResonance,
  computeDissonance,
  isHarmonic,
  computeBeatFrequency,
  isHarmonicBundle,
} from './resonance-field';

export type {
  ResonanceResult,
  HarmonicInterval,
  WordGroupResonance,
} from './resonance-field';

// =============================================================================
// FOURIER DECODER — Trajectory → Word-Groups
// =============================================================================

export {
  FourierDecoder,
  createFourierDecoder,
  DEFAULT_FOURIER_DECODER_CONFIG,
} from './fourier-decoder';

export type {
  TrajectoryFrequencyPoint,
  TrajectorySpectrum,
  SpectralComponent,
  DominantMode,
  DecodedWordGroup,
  DecodedOutput,
  FourierDecoderConfig,
} from './fourier-decoder';

// =============================================================================
// FREQUENCY STRESS-ENERGY — Temporal Contribution to Tμν
// =============================================================================

export {
  FrequencyStressEnergyOperator,
  createFrequencyStressEnergyOperator,
  DEFAULT_FREQUENCY_STRESS_ENERGY_CONFIG,
} from './frequency-stress-energy';

export type {
  FrequencyStressEnergy,
  UnifiedStressEnergy,
  FrequencyStressEnergyConfig,
} from './frequency-stress-energy';

// =============================================================================
// RESONANT EINSTEIN ENGINE — The Complete Unified Engine
// =============================================================================

export {
  ResonantEinsteinEngine,
  createResonantEinsteinEngine,
  DEFAULT_RESONANT_EINSTEIN_CONFIG,
} from './resonant-einstein-engine';

export type {
  ResonantEinsteinConfig,
  ResonantGeodesicStepResult,
  ResonantTelemetry,
} from './resonant-einstein-engine';
