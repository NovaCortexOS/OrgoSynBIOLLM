/**
 * M0 Gates Module - Constitutional Invariant Checkpoints
 * 
 * @l5-compliant All components observer-only, no actuation
 * 
 * This module exports the complete M0 gate system:
 * - Gate taxonomy (10 explicit gates)
 * - Gate evaluators (pure, deterministic evaluation)
 * - Gate registry (hash-chained trace records)
 * - Silence detector (dead man's switch)
 */

export * from './gate-types';
export * from './gate-evaluators';
export * from './gate-registry';
export * from './silence-detector';
