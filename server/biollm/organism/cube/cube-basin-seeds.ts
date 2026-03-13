/**
 * CUBE BASIN SEEDS
 * 
 * Pre-seeds basins for common targets to enable convergence testing.
 * Call seedInitialBasins() on application startup.
 */

import { seedBasinForTarget } from './cube-manifold-bridge';
import { getGlobalBasinEngine } from '../basin/neural-basin';

/**
 * Initial seed targets for basin formation.
 * These create gravity wells that navigation can fall into.
 */
export const SEED_TARGETS: string[] = [
  'hello',
  'world', 
  'yes',
  'no',
  'help',
  'thank',
  'please',
  'sorry',
  'good',
  'bad',
];

let basinsSeeded = false;

/**
 * Seed initial basins for common targets.
 * Safe to call multiple times — only seeds once.
 */
export function seedInitialBasins(): void {
  if (basinsSeeded) {
    return;
  }
  
  for (const target of SEED_TARGETS) {
    seedBasinForTarget(target);
  }
  
  basinsSeeded = true;
}

/**
 * Get count of seeded basins.
 */
export function getSeededBasinCount(): number {
  return getGlobalBasinEngine().getAllBasins().length;
}

/**
 * Check if basins have been seeded.
 */
export function areBasinsSeeded(): boolean {
  return basinsSeeded;
}

/**
 * Reset seeding state (for testing).
 */
export function resetBasinSeeding(): void {
  basinsSeeded = false;
}
