/**
 * Chemotaxis Gradient System
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * Manages chemotactic gradients for threat localization.
 * In biology, chemokines create concentration gradients that
 * immune cells follow to find infection sites.
 * 
 * In BioLLM, gradients help:
 * - Locate the source of mismatches
 * - Guide repair attention
 * - Coordinate quarantine boundaries
 * - Track threat movement
 * 
 * Gradients decay over time, naturally resolving if the
 * threat is eliminated or spreading if it's not contained.
 * 
 * @module csn3/chemotaxis/gradient
 * @version 1.0.0
 */

import {
  Hash256,
  EpochMs,
  UniqueId,
  SubsystemClass,
  GovernanceTier,
  generateId,
  nowMs,
} from '../../csn1/types';

import {
  WORMEventType,
  emitReceipt,
  isInitialized as isWORMInitialized,
} from '../../csn1/worm';

import { sha256 } from '../../csn1/worm/crypto';

import {
  SignalType,
  ChemotacticGradient,
} from '../signals';

import { emitParacrine } from '../emitter';

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Chemotaxis configuration
 */
export interface ChemotaxisConfig {
  /** Maximum active gradients */
  maxGradients: number;
  
  /** Default decay rate per second */
  defaultDecayRate: number;
  
  /** Default radius */
  defaultRadius: number;
  
  /** Update interval (ms) */
  updateIntervalMs: number;
  
  /** Minimum strength before removal */
  minStrength: number;
  
  /** Maximum gradient strength */
  maxStrength: number;
}

const DEFAULT_CONFIG: ChemotaxisConfig = {
  maxGradients: 100,
  defaultDecayRate: 0.05,
  defaultRadius: 10,
  updateIntervalMs: 1000,
  minStrength: 0.01,
  maxStrength: 1.0,
};

// =============================================================================
// STATE
// =============================================================================

let config: ChemotaxisConfig = { ...DEFAULT_CONFIG };
let initialized = false;

// Active gradients
let gradients: Map<UniqueId, ChemotacticGradient> = new Map();

// Gradient history
let gradientHistory: Array<{
  gradient: ChemotacticGradient;
  removedAt: EpochMs;
  reason: 'DECAY' | 'MANUAL' | 'MERGED';
}> = [];
const MAX_GRADIENT_HISTORY = 100;

// Update interval
let updateInterval: ReturnType<typeof setInterval> | null = null;

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Initialize chemotaxis system
 */
export function initChemotaxis(userConfig: Partial<ChemotaxisConfig> = {}): void {
  if (initialized) {
    throw new Error('Chemotaxis system already initialized');
  }
  
  config = { ...DEFAULT_CONFIG, ...userConfig };
  initialized = true;
}

/**
 * Start gradient updates
 */
export function startGradientUpdates(): void {
  if (!initialized) {
    throw new Error('Chemotaxis system not initialized');
  }
  
  if (updateInterval) {
    return; // Already running
  }
  
  updateInterval = setInterval(updateGradients, config.updateIntervalMs);
}

/**
 * Stop gradient updates
 */
export function stopGradientUpdates(): void {
  if (updateInterval) {
    clearInterval(updateInterval);
    updateInterval = null;
  }
}

// =============================================================================
// GRADIENT MANAGEMENT
// =============================================================================

/**
 * Create a new gradient
 */
export async function createGradient(
  chemokine: SignalType,
  source: { x: number; y: number; z: number },
  options?: {
    strength?: number;
    radius?: number;
    decayRate?: number;
    threatId?: UniqueId;
  }
): Promise<ChemotacticGradient> {
  if (!initialized) {
    throw new Error('Chemotaxis system not initialized');
  }
  
  // Check capacity
  if (gradients.size >= config.maxGradients) {
    // Remove weakest gradient
    removeWeakestGradient();
  }
  
  const gradient: ChemotacticGradient = {
    gradientId: generateId(),
    chemokine,
    source,
    strength: Math.min(options?.strength ?? 1.0, config.maxStrength),
    radius: options?.radius ?? config.defaultRadius,
    createdAt: nowMs(),
    decayRate: options?.decayRate ?? config.defaultDecayRate,
    threatId: options?.threatId,
  };
  
  // Check for nearby gradients of same type - merge if close
  const merged = tryMergeGradient(gradient);
  if (merged) {
    return merged;
  }
  
  gradients.set(gradient.gradientId, gradient);
  
  // Emit chemokine signal
  await emitParacrine(
    chemokine,
    SubsystemClass.IMMUNE,
    [SubsystemClass.SECURITY, SubsystemClass.GOVERNANCE],
    {
      message: `Chemotactic gradient created`,
      gradientCoords: source,
      threatLevel: gradient.strength,
      threatType: options?.threatId ? 'tracked' : 'untracked',
    }
  );
  
  return gradient;
}

/**
 * Remove a gradient
 */
export function removeGradient(
  gradientId: UniqueId,
  reason: 'DECAY' | 'MANUAL' | 'MERGED' = 'MANUAL'
): boolean {
  const gradient = gradients.get(gradientId);
  if (!gradient) return false;
  
  gradients.delete(gradientId);
  
  // Add to history
  gradientHistory.push({
    gradient,
    removedAt: nowMs(),
    reason,
  });
  
  if (gradientHistory.length > MAX_GRADIENT_HISTORY) {
    gradientHistory = gradientHistory.slice(-MAX_GRADIENT_HISTORY);
  }
  
  return true;
}

/**
 * Boost an existing gradient (threat persists)
 */
export function boostGradient(gradientId: UniqueId, amount: number): boolean {
  const gradient = gradients.get(gradientId);
  if (!gradient) return false;
  
  gradient.strength = Math.min(
    gradient.strength + amount,
    config.maxStrength
  );
  
  return true;
}

/**
 * Move a gradient source (threat moved)
 */
export function moveGradient(
  gradientId: UniqueId,
  newSource: { x: number; y: number; z: number }
): boolean {
  const gradient = gradients.get(gradientId);
  if (!gradient) return false;
  
  gradient.source = newSource;
  return true;
}

/**
 * Expand a gradient radius
 */
export function expandGradient(gradientId: UniqueId, radiusIncrease: number): boolean {
  const gradient = gradients.get(gradientId);
  if (!gradient) return false;
  
  gradient.radius += radiusIncrease;
  return true;
}

// =============================================================================
// GRADIENT QUERIES
// =============================================================================

/**
 * Get concentration at a point
 * Returns the combined concentration from all gradients at that point.
 */
export function getConcentrationAt(point: { x: number; y: number; z: number }): number {
  let totalConcentration = 0;
  
  for (const gradient of gradients.values()) {
    const distance = euclideanDistance(point, gradient.source);
    
    if (distance <= gradient.radius) {
      // Concentration decreases linearly with distance
      const falloff = 1 - (distance / gradient.radius);
      totalConcentration += gradient.strength * falloff;
    }
  }
  
  return Math.min(totalConcentration, config.maxStrength);
}

/**
 * Get gradient direction at a point
 * Returns the direction to follow to reach highest concentration.
 */
export function getGradientDirection(
  point: { x: number; y: number; z: number }
): { x: number; y: number; z: number } | null {
  let totalVector = { x: 0, y: 0, z: 0 };
  let hasInfluence = false;
  
  for (const gradient of gradients.values()) {
    const distance = euclideanDistance(point, gradient.source);
    
    if (distance <= gradient.radius && distance > 0) {
      // Vector pointing toward gradient source
      const dx = gradient.source.x - point.x;
      const dy = gradient.source.y - point.y;
      const dz = gradient.source.z - point.z;
      
      // Weight by gradient strength and proximity
      const weight = gradient.strength * (1 - distance / gradient.radius);
      
      totalVector.x += (dx / distance) * weight;
      totalVector.y += (dy / distance) * weight;
      totalVector.z += (dz / distance) * weight;
      
      hasInfluence = true;
    }
  }
  
  if (!hasInfluence) return null;
  
  // Normalize
  const magnitude = Math.sqrt(
    totalVector.x ** 2 + totalVector.y ** 2 + totalVector.z ** 2
  );
  
  if (magnitude === 0) return null;
  
  return {
    x: totalVector.x / magnitude,
    y: totalVector.y / magnitude,
    z: totalVector.z / magnitude,
  };
}

/**
 * Find nearest gradient
 */
export function findNearestGradient(
  point: { x: number; y: number; z: number },
  chemokineFilter?: SignalType
): ChemotacticGradient | null {
  let nearest: ChemotacticGradient | null = null;
  let nearestDistance = Infinity;
  
  for (const gradient of gradients.values()) {
    if (chemokineFilter && gradient.chemokine !== chemokineFilter) {
      continue;
    }
    
    const distance = euclideanDistance(point, gradient.source);
    if (distance < nearestDistance) {
      nearest = gradient;
      nearestDistance = distance;
    }
  }
  
  return nearest;
}

/**
 * Get gradients affecting a point
 */
export function getGradientsAtPoint(
  point: { x: number; y: number; z: number }
): ChemotacticGradient[] {
  return Array.from(gradients.values()).filter(gradient => {
    const distance = euclideanDistance(point, gradient.source);
    return distance <= gradient.radius;
  });
}

/**
 * Get gradients by chemokine type
 */
export function getGradientsByChemokine(chemokine: SignalType): ChemotacticGradient[] {
  return Array.from(gradients.values()).filter(g => g.chemokine === chemokine);
}

/**
 * Get gradient by threat ID
 */
export function getGradientByThreat(threatId: UniqueId): ChemotacticGradient | undefined {
  return Array.from(gradients.values()).find(g => g.threatId === threatId);
}

/**
 * Get all active gradients
 */
export function getAllGradients(): ChemotacticGradient[] {
  return Array.from(gradients.values());
}

/**
 * Get gradient by ID
 */
export function getGradient(gradientId: UniqueId): ChemotacticGradient | undefined {
  return gradients.get(gradientId);
}

// =============================================================================
// UPDATE LOOP
// =============================================================================

/**
 * Update all gradients (decay)
 */
function updateGradients(): void {
  const now = nowMs();
  const toRemove: UniqueId[] = [];
  
  for (const [gradientId, gradient] of gradients) {
    // Calculate decay
    const elapsedSeconds = config.updateIntervalMs / 1000;
    const decayAmount = gradient.decayRate * elapsedSeconds;
    
    gradient.strength -= decayAmount;
    
    // Check if below threshold
    if (gradient.strength < config.minStrength) {
      toRemove.push(gradientId);
    }
  }
  
  // Remove decayed gradients
  for (const gradientId of toRemove) {
    removeGradient(gradientId, 'DECAY');
  }
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Calculate Euclidean distance between two points
 */
function euclideanDistance(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number }
): number {
  return Math.sqrt(
    (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2
  );
}

/**
 * Try to merge a new gradient with nearby existing ones
 */
function tryMergeGradient(newGradient: ChemotacticGradient): ChemotacticGradient | null {
  for (const existing of gradients.values()) {
    if (existing.chemokine !== newGradient.chemokine) continue;
    
    const distance = euclideanDistance(existing.source, newGradient.source);
    
    // Merge if very close
    if (distance < existing.radius * 0.5) {
      // Boost existing gradient
      existing.strength = Math.min(
        existing.strength + newGradient.strength * 0.5,
        config.maxStrength
      );
      
      // Expand radius slightly
      existing.radius = Math.max(existing.radius, newGradient.radius);
      
      return existing;
    }
  }
  
  return null;
}

/**
 * Remove the weakest gradient
 */
function removeWeakestGradient(): void {
  let weakest: UniqueId | null = null;
  let weakestStrength = Infinity;
  
  for (const [gradientId, gradient] of gradients) {
    if (gradient.strength < weakestStrength) {
      weakest = gradientId;
      weakestStrength = gradient.strength;
    }
  }
  
  if (weakest) {
    removeGradient(weakest, 'MANUAL');
  }
}

// =============================================================================
// STATISTICS
// =============================================================================

/**
 * Get chemotaxis statistics
 */
export function getChemotaxisStats(): {
  initialized: boolean;
  activeGradientCount: number;
  totalStrength: number;
  avgStrength: number;
  gradientsByChemokine: Record<string, number>;
  historyLength: number;
} {
  const gradientList = Array.from(gradients.values());
  const totalStrength = gradientList.reduce((sum, g) => sum + g.strength, 0);
  
  const byChemokine: Record<string, number> = {};
  for (const gradient of gradientList) {
    byChemokine[gradient.chemokine] = (byChemokine[gradient.chemokine] || 0) + 1;
  }
  
  return {
    initialized,
    activeGradientCount: gradients.size,
    totalStrength,
    avgStrength: gradientList.length > 0 ? totalStrength / gradientList.length : 0,
    gradientsByChemokine: byChemokine,
    historyLength: gradientHistory.length,
  };
}

/**
 * Check if chemotaxis is initialized
 */
export function isChemotaxisInitialized(): boolean {
  return initialized;
}
