/**
 * Idempotent Reset Functions
 * BioLLM Single-Node Governance Layer — CSN-3 Hardening
 */

import { resetBroadcaster } from '../emitter';
import { resetListenerRegistry } from '../receptor';
import { resetCascadeManager, resetSpiralState } from '../cascade';
import { resetFeverResponse, resetFeverState } from '../fever';
import { resetChemotaxis } from '../chemotaxis';
import { resetSacredBoundary } from './sacred-boundary';
import { resetLockdown } from './lockdown';
import { resetGatedEmitter } from './gated-emitter';

export interface ResetPriority {
  component: string;
  priority: number;
  resetFn: () => void | Promise<void>;
}

const RESET_PRIORITIES: ResetPriority[] = [
  { component: 'LockdownProtocol', priority: 100, resetFn: resetLockdown },
  { component: 'SacredBoundary', priority: 99, resetFn: resetSacredBoundary },
  { component: 'GatedEmitter', priority: 80, resetFn: resetGatedEmitter },
  { component: 'Broadcaster', priority: 79, resetFn: resetBroadcaster },
  { component: 'CascadeManager', priority: 78, resetFn: resetCascadeManager },
  { component: 'SpiralState', priority: 77, resetFn: resetSpiralState },
  { component: 'FeverResponse', priority: 76, resetFn: resetFeverResponse },
  { component: 'ListenerRegistry', priority: 60, resetFn: resetListenerRegistry },
  { component: 'Chemotaxis', priority: 55, resetFn: resetChemotaxis },
];

export async function resetAllCSN3Components(): Promise<{
  success: boolean;
  componentsReset: string[];
  errors: Array<{ component: string; error: string }>;
}> {
  const sortedPriorities = [...RESET_PRIORITIES].sort((a, b) => b.priority - a.priority);
  const componentsReset: string[] = [];
  const errors: Array<{ component: string; error: string }> = [];
  
  for (const item of sortedPriorities) {
    try {
      await item.resetFn();
      componentsReset.push(item.component);
    } catch (error) {
      errors.push({
        component: item.component,
        error: (error as Error).message,
      });
    }
  }
  
  return {
    success: errors.length === 0,
    componentsReset,
    errors,
  };
}

export async function resetSignalingLayer(): Promise<void> {
  resetBroadcaster();
  resetListenerRegistry();
}

export async function resetCascadeLayer(): Promise<void> {
  resetCascadeManager();
  resetSpiralState();
}

export async function resetFeverLayer(): Promise<void> {
  await resetFeverState();
  resetFeverResponse();
}

export async function resetSecurityLayer(): Promise<void> {
  resetLockdown();
  resetSacredBoundary();
  resetGatedEmitter();
}

export function getResetPriorities(): ResetPriority[] {
  return [...RESET_PRIORITIES].sort((a, b) => b.priority - a.priority);
}

export function addResetPriority(
  component: string,
  priority: number,
  resetFn: () => void | Promise<void>
): void {
  const existing = RESET_PRIORITIES.findIndex(p => p.component === component);
  if (existing >= 0) {
    RESET_PRIORITIES[existing] = { component, priority, resetFn };
  } else {
    RESET_PRIORITIES.push({ component, priority, resetFn });
  }
}
