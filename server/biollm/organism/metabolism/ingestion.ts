// ═══════════════════════════════════════════════════════════════
// INGESTION (EATING) - Adam receives semantic material
// "Not all food is nutritious"
// ═══════════════════════════════════════════════════════════════

import { 
  MetabolicState, 
  IngestedMaterial, 
  SemanticPayload, 
  METABOLIC_CONSTANTS as MC 
} from './metabolic-state';

// ═══════════════════════════════════════════════════════════════
// NUTRITION EVALUATION
// ═══════════════════════════════════════════════════════════════

export interface NutritionAnalysis {
  score: number;              // 0-1 overall nutrition
  components: {
    confidence: number;       // Reliability bonus
    validation: number;       // Verification bonus
    novelty: number;          // New but coherent bonus
    coherence: number;        // Fits existing knowledge
    noise: number;            // Penalty for noise/spam
    contradiction: number;    // Penalty for conflicts
  };
  warnings: string[];
}

export function evaluateNutrition(
  material: SemanticPayload,
  existingKnowledge?: SemanticPayload[]
): NutritionAnalysis {
  const components = {
    confidence: 0,
    validation: 0,
    novelty: 0,
    coherence: 0,
    noise: 0,
    contradiction: 0,
  };
  const warnings: string[] = [];
  
  // Base score
  let score = 0.5;
  
  // Confidence bonus (0 to +0.2)
  if (material.metadata?.confidence) {
    components.confidence = (material.metadata.confidence as number) * 0.2;
    score += components.confidence;
  }
  
  // Validation bonus (+0.2 if validated)
  if (material.metadata?.validated) {
    components.validation = 0.2;
    score += components.validation;
  }
  
  // Noise penalty (-0.4 for low-quality input)
  if (isNoise(material)) {
    components.noise = -0.4;
    score += components.noise;
    warnings.push('Low-quality input detected');
  }
  
  // Contradiction penalty (-0.3 for conflicts)
  if (existingKnowledge && detectContradiction(material, existingKnowledge)) {
    components.contradiction = -0.3;
    score += components.contradiction;
    warnings.push('Contradicts existing knowledge');
  }
  
  // Novelty bonus (+0.15 for new but coherent)
  if (existingKnowledge && isNovelButCoherent(material, existingKnowledge)) {
    components.novelty = 0.15;
    score += components.novelty;
  }
  
  // Coherence bonus (+0.1 for fitting existing patterns)
  if (existingKnowledge && fitsExistingPatterns(material, existingKnowledge)) {
    components.coherence = 0.1;
    score += components.coherence;
  }
  
  // Length-based bonus for substantive content
  const textLength = material.text?.length || 0;
  if (textLength > 50) {
    score += 0.1;
  } else if (textLength > 20) {
    score += 0.05;
  }
  
  return {
    score: Math.max(0, Math.min(1, score)),
    components,
    warnings
  };
}

function isNoise(material: SemanticPayload): boolean {
  const text = material.text || '';
  
  // Too short to be meaningful
  if (text.length < 3) return true;
  
  // Repetitive characters
  if (/(.)\1{4,}/.test(text)) return true;
  
  // No semantic content (just punctuation/numbers)
  if (!/[a-zA-Z]{2,}/.test(text)) return true;
  
  return false;
}

function detectContradiction(
  material: SemanticPayload,
  existing: SemanticPayload[]
): boolean {
  // Simplified contradiction detection
  // Full implementation would use semantic embeddings
  const negations = ['not', 'never', "don't", "isn't", "aren't", 'false', 'wrong'];
  const text = material.text?.toLowerCase() || '';
  const hasNegation = negations.some(n => text.includes(n));
  
  if (!hasNegation) return false;
  
  // Check if negating something in existing knowledge
  for (const known of existing) {
    const knownText = known.text?.toLowerCase() || '';
    // Simple word overlap check
    const words = knownText.split(/\s+/).filter(w => w.length > 3);
    const overlap = words.filter(w => text.includes(w));
    if (overlap.length >= 2 && hasNegation) {
      return true;
    }
  }
  
  return false;
}

function isNovelButCoherent(
  material: SemanticPayload,
  existing: SemanticPayload[]
): boolean {
  // Novel = not a repeat of existing content
  // Coherent = shares some semantic space
  const text = material.text?.toLowerCase() || '';
  
  for (const known of existing) {
    const knownText = known.text?.toLowerCase() || '';
    // Exact or near-exact match = not novel
    if (text === knownText) return false;
    if (text.includes(knownText) || knownText.includes(text)) return false;
  }
  
  // Check for some coherence (shared vocabulary)
  const textWords = new Set(text.split(/\s+/).filter(w => w.length > 3));
  let totalOverlap = 0;
  
  for (const known of existing) {
    const knownWords = (known.text || '').toLowerCase().split(/\s+/).filter(w => w.length > 3);
    const overlap = knownWords.filter(w => textWords.has(w)).length;
    totalOverlap += overlap;
  }
  
  // Some overlap but not too much = novel but coherent
  return totalOverlap > 0 && totalOverlap < textWords.size;
}

function fitsExistingPatterns(
  material: SemanticPayload,
  existing: SemanticPayload[]
): boolean {
  // Check if material comes from a region Adam has visited before
  if (material.sourceRegion) {
    return existing.some(k => k.sourceRegion === material.sourceRegion);
  }
  
  // Check type consistency
  const types = new Set(existing.map(k => k.type));
  return types.has(material.type);
}

// ═══════════════════════════════════════════════════════════════
// INGESTION (EATING)
// ═══════════════════════════════════════════════════════════════

export interface IngestResult {
  success: boolean;
  materialId: string;
  nutrition: NutritionAnalysis;
  potentialEnergyGained: number;
  warnings: string[];
}

export function ingest(
  state: MetabolicState,
  payload: SemanticPayload,
  source: string,
  currentTick: number
): IngestResult {
  // Cannot eat while sleeping
  if (state.state === 'SLEEPING' || state.state === 'DEEP_SLEEP') {
    return {
      success: false,
      materialId: '',
      nutrition: { 
        score: 0, 
        components: {
          confidence: 0,
          validation: 0,
          novelty: 0,
          coherence: 0,
          noise: 0,
          contradiction: 0
        }, 
        warnings: ['Cannot ingest while sleeping'] 
      },
      potentialEnergyGained: 0,
      warnings: ['Cannot ingest while sleeping']
    };
  }
  
  // Evaluate nutrition
  const existingKnowledge = state.ingestionBuffer.map(m => m.content);
  const nutrition = evaluateNutrition(payload, existingKnowledge);
  
  // Create ingested material
  const materialId = `ing_${currentTick}_${Math.random().toString(36).substr(2, 9)}`;
  const material: IngestedMaterial = {
    id: materialId,
    content: payload,
    provenance: source,
    confidence: nutrition.score,
    criticScore: 0, // Will be evaluated during navigation
    ingestedAt: currentTick,
    nutritionEstimate: nutrition.score,
    validated: payload.metadata?.validated as boolean || false
  };
  
  // Add to buffer (NOT directly to memory or ATP)
  state.ingestionBuffer.push(material);
  
  // Increase POTENTIAL energy (not ATP yet)
  const potentialGain = nutrition.score * 10; // Scale factor
  state.potentialEnergy += potentialGain;
  
  return {
    success: true,
    materialId,
    nutrition,
    potentialEnergyGained: potentialGain,
    warnings: nutrition.warnings
  };
}

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════

export function getBufferSummary(state: MetabolicState): {
  count: number;
  totalNutrition: number;
  averageNutrition: number;
  oldestAge: number;
  currentTick: number;
} {
  const buffer = state.ingestionBuffer;
  if (buffer.length === 0) {
    return {
      count: 0,
      totalNutrition: 0,
      averageNutrition: 0,
      oldestAge: 0,
      currentTick: 0
    };
  }
  
  const totalNutrition = buffer.reduce((sum, m) => sum + m.nutritionEstimate, 0);
  const oldest = Math.min(...buffer.map(m => m.ingestedAt));
  
  return {
    count: buffer.length,
    totalNutrition,
    averageNutrition: totalNutrition / buffer.length,
    oldestAge: state.ingestionBuffer.length > 0 ? Date.now() - oldest : 0,
    currentTick: 0
  };
}
