/**
 * CSN-3: Signaling Network (Cytokine Sentinel)
 * BioLLM Single-Node Governance Layer
 * 
 * CSN-3 provides inter-subsystem communication through biological signaling
 * patterns. It enables coordinated responses to threats and state changes.
 * 
 * Components:
 * - Signals: Type definitions for all signal families
 * - Emitter/Broadcaster: Signal emission and routing
 * - Receptor/Listener: Signal reception and handling
 * - Cascade Manager: Cytokine cascade orchestration
 * - Fever Response: System-wide stress response
 * - Chemotaxis: Threat localization gradients
 * 
 * Signal Modes:
 * - AUTOCRINE: Self-signaling (feedback loops)
 * - PARACRINE: Local signaling (nearby subsystems)
 * - ENDOCRINE: Broadcast signaling (system-wide)
 * - SYNAPTIC: Point-to-point (specific target)
 * 
 * @module csn3
 * @version 1.0.0
 */

// Re-export all submodules
export * from './signals';
export * from './emitter';
export * from './receptor';
export * from './cascade';
export * from './fever';
export * from './chemotaxis';
export * from './hardening';

// Import for initialization
import {
  initBroadcaster,
  startBroadcasting,
  stopBroadcasting,
  isBroadcasterInitialized,
} from './emitter';

import {
  startAllListeners,
  stopAllListeners,
  getListenerRegistryStats,
} from './receptor';

import {
  initCascadeManager,
  isCascadeManagerInitialized,
} from './cascade';

import {
  initFeverResponse,
  startFeverMonitoring,
  stopFeverMonitoring,
  handleATPExhaustion,
  isFeverResponseInitialized,
  FeverConfig,
} from './fever';

import {
  initChemotaxis,
  startGradientUpdates,
  stopGradientUpdates,
  isChemotaxisInitialized,
} from './chemotaxis';

import { SubsystemClass } from '../csn1/types';
import { setFeverCallback } from '../csn2/atp';

// =============================================================================
// CSN-3 CONFIGURATION
// =============================================================================

/**
 * CSN-3 initialization configuration
 */
export interface CSN3Config {
  /** Whether to auto-start broadcasting */
  autoStartBroadcasting: boolean;
  
  /** Whether to auto-start listeners */
  autoStartListeners: boolean;
  
  /** Whether to auto-start fever monitoring */
  autoStartFeverMonitoring: boolean;
  
  /** Whether to auto-start gradient updates */
  autoStartGradientUpdates: boolean;
  
  /** Whether to wire ATP fever callback */
  wireATPFeverCallback: boolean;
  
  /** Skeleton mode callback */
  onSkeletonMode?: () => Promise<void>;
  
  /** Fever configuration overrides */
  feverConfig?: Partial<FeverConfig>;
}

const DEFAULT_CONFIG: CSN3Config = {
  autoStartBroadcasting: true,
  autoStartListeners: true,
  autoStartFeverMonitoring: true,
  autoStartGradientUpdates: true,
  wireATPFeverCallback: true,
};

// =============================================================================
// CSN-3 STATE
// =============================================================================

let csn3Initialized = false;
let csn3Config: CSN3Config | null = null;

// =============================================================================
// CSN-3 INITIALIZATION
// =============================================================================

/**
 * Initialize all CSN-3 components
 */
export function initCSN3(config: Partial<CSN3Config> = {}): {
  componentsInitialized: string[];
} {
  if (csn3Initialized) {
    throw new Error('CSN-3 already initialized');
  }
  
  csn3Config = { ...DEFAULT_CONFIG, ...config };
  const componentsInitialized: string[] = [];
  
  // 1. Initialize Broadcaster
  initBroadcaster();
  componentsInitialized.push('Broadcaster');
  
  // 2. Initialize Cascade Manager
  initCascadeManager();
  componentsInitialized.push('CascadeManager');
  
  // 3. Initialize Fever Response
  initFeverResponse(csn3Config.feverConfig || {}, {
    onSkeletonMode: csn3Config.onSkeletonMode,
  });
  componentsInitialized.push('FeverResponse');
  
  // 4. Initialize Chemotaxis
  initChemotaxis();
  componentsInitialized.push('Chemotaxis');
  
  // 5. Wire ATP fever callback
  if (csn3Config.wireATPFeverCallback) {
    try {
      setFeverCallback(async (subsystem: SubsystemClass, level: number) => {
        await handleATPExhaustion(subsystem, level);
      });
      componentsInitialized.push('ATPFeverWiring');
    } catch (error) {
      // ATP may not be initialized
      console.warn('Could not wire ATP fever callback:', error);
    }
  }
  
  // 6. Auto-start services
  if (csn3Config.autoStartBroadcasting) {
    startBroadcasting();
    componentsInitialized.push('Broadcasting');
  }
  
  if (csn3Config.autoStartListeners) {
    startAllListeners();
    componentsInitialized.push('Listeners');
  }
  
  if (csn3Config.autoStartFeverMonitoring) {
    startFeverMonitoring();
    componentsInitialized.push('FeverMonitoring');
  }
  
  if (csn3Config.autoStartGradientUpdates) {
    startGradientUpdates();
    componentsInitialized.push('GradientUpdates');
  }
  
  csn3Initialized = true;
  
  return { componentsInitialized };
}

/**
 * Shutdown CSN-3
 */
export function shutdownCSN3(): void {
  if (!csn3Initialized) {
    return;
  }
  
  stopBroadcasting();
  stopAllListeners();
  stopFeverMonitoring();
  stopGradientUpdates();
  
  csn3Initialized = false;
  csn3Config = null;
}

// =============================================================================
// CSN-3 STATUS
// =============================================================================

/**
 * Get comprehensive CSN-3 status
 */
export function getCSN3Status(): {
  initialized: boolean;
  components: {
    broadcaster: boolean;
    cascadeManager: boolean;
    feverResponse: boolean;
    chemotaxis: boolean;
  };
  health: 'HEALTHY' | 'DEGRADED' | 'CRITICAL' | 'UNKNOWN';
  listenerStats: ReturnType<typeof getListenerRegistryStats>;
} {
  const components = {
    broadcaster: isBroadcasterInitialized(),
    cascadeManager: isCascadeManagerInitialized(),
    feverResponse: isFeverResponseInitialized(),
    chemotaxis: isChemotaxisInitialized(),
  };
  
  const allInitialized = Object.values(components).every(v => v);
  const someInitialized = Object.values(components).some(v => v);
  
  let health: 'HEALTHY' | 'DEGRADED' | 'CRITICAL' | 'UNKNOWN';
  if (!csn3Initialized) {
    health = 'UNKNOWN';
  } else if (allInitialized) {
    health = 'HEALTHY';
  } else if (someInitialized) {
    health = 'DEGRADED';
  } else {
    health = 'CRITICAL';
  }
  
  return {
    initialized: csn3Initialized,
    components,
    health,
    listenerStats: getListenerRegistryStats(),
  };
}

/**
 * Check if CSN-3 is initialized
 */
export function isCSN3Initialized(): boolean {
  return csn3Initialized;
}
