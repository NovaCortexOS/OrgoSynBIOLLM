/**
 * Semantic Workspace - Phase 2
 * 
 * The "binding layer" that reads pool activations and produces a unified
 * deliberative state. This is where distributed neural activity becomes
 * unified representation.
 * 
 * PRINCIPLES:
 * 1. The workspace READS, it doesn't COMPUTE - all reasoning happened in network
 * 2. Deterministic and auditable - same inputs → same outputs
 * 3. The stateVector IS the full Babel coordinate, hash is just shorthand
 */

import { NeuronPool, PoolActivation } from '../training/network_training';

export interface PoolSignatures {
  SENSORY: number[];
  RELAY: number[];
  INTEGRATOR: number[];
  CRITIC: number[];
  VALIDATOR: number[];
  MEMORY: number[];
  OUTPUT: number[];
}

export interface WorkspaceState {
  stateVector: Float32Array;
  poolSignatures: PoolSignatures;
  arcPhase: string;
  babelCoordinate: string;
  timestamp: number;
  coherence: number;
  salience: number;
  integration: number;
}

export class SemanticWorkspace {
  private readonly poolOrder: NeuronPool[] = [
    NeuronPool.SENSORY,
    NeuronPool.RELAY,
    NeuronPool.INTEGRATOR,
    NeuronPool.CRITIC,
    NeuronPool.VALIDATOR,
    NeuronPool.MEMORY,
    NeuronPool.OUTPUT,
  ];

  /**
   * Bind pool activations into unified workspace state.
   * This is the core operation - taking distributed neural activity
   * and creating a unified representation.
   * 
   * CRITICAL: stateVector must contain FULL activation arrays, not means.
   * The Babel coordinate must reflect the complete activation signature.
   */
  public bind(poolActivations: PoolActivation[], arcPhase: string): WorkspaceState {
    const poolSignatures: PoolSignatures = {
      SENSORY: [],
      RELAY: [],
      INTEGRATOR: [],
      CRITIC: [],
      VALIDATOR: [],
      MEMORY: [],
      OUTPUT: [],
    };

    const stateComponents: number[] = [];

    for (const pool of this.poolOrder) {
      const pa = poolActivations.find(p => p.pool === pool);
      if (pa) {
        poolSignatures[pool as keyof PoolSignatures] = [...pa.activations];
        stateComponents.push(...pa.activations);
      }
    }

    const stateVector = new Float32Array(stateComponents);
    const babelCoordinate = this.getBabelAddress({ stateVector } as WorkspaceState);
    const coherence = this.computeCoherence({ poolSignatures } as WorkspaceState);
    const salience = this.computeSalience(poolActivations);
    const integration = this.computeIntegration({ poolSignatures } as WorkspaceState);

    return {
      stateVector,
      poolSignatures,
      arcPhase,
      babelCoordinate,
      timestamp: Date.now(),
      coherence,
      salience,
      integration,
    };
  }

  /**
   * Compute coherence - how internally consistent is the state?
   * High coherence = pools agree with each other
   * Low coherence = conflicting signals
   */
  public computeCoherence(state: WorkspaceState): number {
    const signatures = Object.values(state.poolSignatures);
    const activePools = signatures.filter(s => s.some((v: number) => Math.abs(v) > 0.01));
    
    if (activePools.length < 2) return 1.0;

    let totalSimilarity = 0;
    let comparisons = 0;

    for (let i = 0; i < activePools.length; i++) {
      for (let j = i + 1; j < activePools.length; j++) {
        totalSimilarity += this.vectorSimilarity(activePools[i], activePools[j]);
        comparisons++;
      }
    }

    return comparisons > 0 ? totalSimilarity / comparisons : 1.0;
  }

  /**
   * Compute salience - how "active" is the workspace overall?
   * High salience = strong activations across pools
   * Low salience = quiet state
   */
  private computeSalience(poolActivations: PoolActivation[]): number {
    let totalActive = 0;
    let totalNeurons = 0;

    for (const pa of poolActivations) {
      totalActive += pa.neuronsActive;
      totalNeurons += pa.activations.length;
    }

    return totalNeurons > 0 ? totalActive / totalNeurons : 0;
  }

  /**
   * Compute integration - how much cross-pool binding is happening?
   * High integration = multiple pools contributing
   * Low integration = isolated activity
   */
  public computeIntegration(state: WorkspaceState): number {
    const signatures = Object.values(state.poolSignatures);
    const activePools = signatures.filter(s => s.some((v: number) => Math.abs(v) > 0.01));
    return activePools.length / signatures.length;
  }

  /**
   * Compare two workspace states - for tracking progression across arc phases
   * Returns similarity score 0-1
   */
  public compareStates(s1: WorkspaceState, s2: WorkspaceState): number {
    return this.vectorSimilarity(
      Array.from(s1.stateVector),
      Array.from(s2.stateVector)
    );
  }

  /**
   * Get the Babel address of a workspace state.
   * This is the deterministic hash of the state vector.
   * Uses quantized values (not binary) to preserve input differentiation.
   */
  public getBabelAddress(state: WorkspaceState): string {
    let hash = 5381;
    for (let i = 0; i < state.stateVector.length; i++) {
      const quantized = Math.floor(state.stateVector[i] * 1000);
      hash = ((hash * 33) ^ quantized) >>> 0;
    }
    
    return hash.toString(36).slice(0, 6);
  }

  /**
   * Cosine similarity between two vectors
   */
  private vectorSimilarity(a: number[], b: number[]): number {
    const minLen = Math.min(a.length, b.length);
    if (minLen === 0) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < minLen; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}

export const globalWorkspace = new SemanticWorkspace();
