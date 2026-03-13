/**
 * Chemotaxis Gradient System
 * BioLLM Single-Node Governance Layer — CSN-3
 */

import {
  EpochMs,
  UniqueId,
  GovernanceTier,
} from '../../csn1/types/primitives';
import { WORMEventType, GenericPayload } from '../../csn1/worm/types';
import { generateId } from '../../csn1/crypto';
import { getCSN1 } from '../../csn1';
import { SignalType, ChemotacticGradient, nowMs } from '../signals';

export interface GradientConfig {
  defaultDecayMs: number;
  defaultRadius: number;
  defaultStrength: number;
  maxGradients: number;
  updateIntervalMs: number;
}

const DEFAULT_CONFIG: GradientConfig = {
  defaultDecayMs: 30000,
  defaultRadius: 10,
  defaultStrength: 1.0,
  maxGradients: 100,
  updateIntervalMs: 1000,
};

let config: GradientConfig = { ...DEFAULT_CONFIG };
let initialized = false;
let updating = false;
let updateInterval: ReturnType<typeof setInterval> | null = null;

const gradients: Map<UniqueId, ChemotacticGradient> = new Map();

let stats = {
  totalCreated: 0,
  totalDecayed: 0,
  totalRemoved: 0,
};

export function initChemotaxis(userConfig: Partial<GradientConfig> = {}): void {
  if (initialized) return;
  config = { ...DEFAULT_CONFIG, ...userConfig };
  initialized = true;
}

export function isChemotaxisInitialized(): boolean {
  return initialized;
}

export function startGradientUpdates(): void {
  if (!initialized) throw new Error('Chemotaxis not initialized');
  if (updating) return;
  
  updating = true;
  updateInterval = setInterval(updateGradients, config.updateIntervalMs);
}

export function stopGradientUpdates(): void {
  if (updateInterval) {
    clearInterval(updateInterval);
    updateInterval = null;
  }
  updating = false;
}

async function updateGradients(): Promise<void> {
  const now = nowMs();
  const expired: UniqueId[] = [];
  
  for (const [id, gradient] of gradients.entries()) {
    if (now >= gradient.decaysAt) {
      expired.push(id);
    }
  }
  
  for (const id of expired) {
    gradients.delete(id);
    stats.totalDecayed++;
    
    const csn1 = getCSN1();
    if (csn1) {
      await csn1.emit(
        WORMEventType.GRADIENT_DECAY,
        {
          eventType: WORMEventType.GRADIENT_DECAY,
          message: `Gradient decayed`,
          data: { gradientId: id },
        } as GenericPayload,
        GovernanceTier.TIER_I
      );
    }
  }
}

export async function createGradient(
  signalType: SignalType,
  origin: { x: number; y: number; z: number },
  options?: {
    strength?: number;
    radius?: number;
    decayMs?: number;
    threatId?: UniqueId;
  }
): Promise<ChemotacticGradient> {
  if (!initialized) throw new Error('Chemotaxis not initialized');
  
  if (gradients.size >= config.maxGradients) {
    const oldest = [...gradients.values()].sort((a, b) => a.createdAt - b.createdAt)[0];
    if (oldest) {
      gradients.delete(oldest.gradientId);
      stats.totalRemoved++;
    }
  }
  
  const now = nowMs();
  const decayMs = options?.decayMs ?? config.defaultDecayMs;
  
  const gradient: ChemotacticGradient = {
    gradientId: generateId('gradient'),
    signalType,
    origin,
    strength: options?.strength ?? config.defaultStrength,
    radius: options?.radius ?? config.defaultRadius,
    createdAt: now,
    decaysAt: (now + decayMs) as EpochMs,
    threatId: options?.threatId,
  };
  
  gradients.set(gradient.gradientId, gradient);
  stats.totalCreated++;
  
  return gradient;
}

export function getConcentrationAt(
  point: { x: number; y: number; z: number },
  signalType?: SignalType
): number {
  let totalConcentration = 0;
  
  for (const gradient of gradients.values()) {
    if (signalType && gradient.signalType !== signalType) continue;
    
    const distance = Math.sqrt(
      Math.pow(point.x - gradient.origin.x, 2) +
      Math.pow(point.y - gradient.origin.y, 2) +
      Math.pow(point.z - gradient.origin.z, 2)
    );
    
    if (distance <= gradient.radius) {
      const falloff = 1 - (distance / gradient.radius);
      totalConcentration += gradient.strength * falloff;
    }
  }
  
  return totalConcentration;
}

export function getGradientDirection(
  point: { x: number; y: number; z: number },
  signalType?: SignalType
): { x: number; y: number; z: number } | null {
  let totalVector = { x: 0, y: 0, z: 0 };
  let totalWeight = 0;
  
  for (const gradient of gradients.values()) {
    if (signalType && gradient.signalType !== signalType) continue;
    
    const dx = gradient.origin.x - point.x;
    const dy = gradient.origin.y - point.y;
    const dz = gradient.origin.z - point.z;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    
    if (distance <= gradient.radius && distance > 0) {
      const weight = gradient.strength * (1 - distance / gradient.radius);
      totalVector.x += (dx / distance) * weight;
      totalVector.y += (dy / distance) * weight;
      totalVector.z += (dz / distance) * weight;
      totalWeight += weight;
    }
  }
  
  if (totalWeight === 0) return null;
  
  const magnitude = Math.sqrt(
    totalVector.x * totalVector.x +
    totalVector.y * totalVector.y +
    totalVector.z * totalVector.z
  );
  
  if (magnitude === 0) return null;
  
  return {
    x: totalVector.x / magnitude,
    y: totalVector.y / magnitude,
    z: totalVector.z / magnitude,
  };
}

export function findNearestGradient(
  point: { x: number; y: number; z: number },
  signalType?: SignalType
): ChemotacticGradient | null {
  let nearest: ChemotacticGradient | null = null;
  let minDistance = Infinity;
  
  for (const gradient of gradients.values()) {
    if (signalType && gradient.signalType !== signalType) continue;
    
    const distance = Math.sqrt(
      Math.pow(point.x - gradient.origin.x, 2) +
      Math.pow(point.y - gradient.origin.y, 2) +
      Math.pow(point.z - gradient.origin.z, 2)
    );
    
    if (distance < minDistance) {
      minDistance = distance;
      nearest = gradient;
    }
  }
  
  return nearest;
}

export function getGradientsByThreat(threatId: UniqueId): ChemotacticGradient[] {
  return [...gradients.values()].filter(g => g.threatId === threatId);
}

export function getAllGradients(): ChemotacticGradient[] {
  return [...gradients.values()];
}

export function removeGradient(gradientId: UniqueId): boolean {
  const removed = gradients.delete(gradientId);
  if (removed) stats.totalRemoved++;
  return removed;
}

export function getChemotaxisStats(): {
  initialized: boolean;
  updating: boolean;
  activeGradientCount: number;
  totalCreated: number;
  totalDecayed: number;
  totalRemoved: number;
} {
  return {
    initialized,
    updating,
    activeGradientCount: gradients.size,
    ...stats,
  };
}

export function resetChemotaxis(): void {
  stopGradientUpdates();
  gradients.clear();
  stats = { totalCreated: 0, totalDecayed: 0, totalRemoved: 0 };
  config = { ...DEFAULT_CONFIG };
  initialized = false;
}
