// ═══════════════════════════════════════════════════════════════════════════════
// PROCESSING MODULE - Dual-Split Reflective Architecture
// ═══════════════════════════════════════════════════════════════════════════════
//
// THE KEY INSIGHT: The Reflector routes the TRACE, not the query.
//
// PATH A processes the user's question.
// PATH B processes what PATH A just did — the trace becomes a semantic object
// that routes through DIFFERENT basins (meta-cognitive basins).
//
// This is second-order routing. Newton's third law applied to cognition.
//
// ═══════════════════════════════════════════════════════════════════════════════

export {
  ReflectiveProcessingLoop,
  getReflectiveLoop,
  META_COGNITIVE_BASINS,
  type ReasoningTrace,
  type ReflectionAssessment,
  type SynthesizedResponse,
  type ReflectiveLoopConfig,
} from './reflective-loop';

export {
  getMetaCognitiveBasinRegistry,
  routeTraceToMetaBasins,
  META_COGNITIVE_BASIN_CONFIGS,
  type MetaCognitiveBasinConfig,
} from './meta-cognitive-basins';
