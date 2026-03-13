/**
 * CSN-3: Signaling Network (Cytokine Sentinel)
 * BioLLM Single-Node Governance Layer
 */

export * from './signals';
export * from './emitter';
export * from './receptor';
export * from './cascade';
export * from './fever';
export * from './chemotaxis';

import {
  initBroadcaster,
  startBroadcasting,
  stopBroadcasting,
  isBroadcasterInitialized,
  resetBroadcaster,
} from './emitter';

import {
  startAllListeners,
  stopAllListeners,
  getListenerRegistryStats,
  resetListenerRegistry,
} from './receptor';

import {
  initCascadeManager,
  isCascadeManagerInitialized,
  resetCascadeManager,
} from './cascade';

import {
  initFeverResponse,
  startFeverMonitoring,
  stopFeverMonitoring,
  handleATPExhaustion,
  isFeverResponseInitialized,
  FeverConfig,
  resetFeverResponse,
} from './fever';

import {
  initChemotaxis,
  startGradientUpdates,
  stopGradientUpdates,
  isChemotaxisInitialized,
  resetChemotaxis,
} from './chemotaxis';

import { SubsystemClass } from '../csn1/types/primitives';

export interface CSN3Config {
  autoStartBroadcasting: boolean;
  autoStartListeners: boolean;
  autoStartFeverMonitoring: boolean;
  autoStartGradientUpdates: boolean;
  wireATPFeverCallback: boolean;
  onSkeletonMode?: () => Promise<void>;
  feverConfig?: Partial<FeverConfig>;
}

const DEFAULT_CONFIG: CSN3Config = {
  autoStartBroadcasting: true,
  autoStartListeners: true,
  autoStartFeverMonitoring: true,
  autoStartGradientUpdates: true,
  wireATPFeverCallback: true,
};

let csn3Initialized = false;
let csn3Config: CSN3Config | null = null;

export function initCSN3(config: Partial<CSN3Config> = {}): {
  componentsInitialized: string[];
} {
  if (csn3Initialized) {
    throw new Error('CSN-3 already initialized');
  }
  
  csn3Config = { ...DEFAULT_CONFIG, ...config };
  const componentsInitialized: string[] = [];
  
  initBroadcaster();
  componentsInitialized.push('Broadcaster');
  
  initCascadeManager();
  componentsInitialized.push('CascadeManager');
  
  initFeverResponse(csn3Config.feverConfig || {}, {
    onSkeletonMode: csn3Config.onSkeletonMode,
  });
  componentsInitialized.push('FeverResponse');
  
  initChemotaxis();
  componentsInitialized.push('Chemotaxis');
  
  if (csn3Config.wireATPFeverCallback) {
    try {
      const { setFeverCallback } = require('../csn2/atp');
      setFeverCallback(async (subsystem: SubsystemClass, level: number) => {
        await handleATPExhaustion(subsystem, level);
      });
      componentsInitialized.push('ATPFeverWiring');
    } catch (error) {
      console.warn('Could not wire ATP fever callback:', error);
    }
  }
  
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

export function resetCSN3(): void {
  shutdownCSN3();
  resetBroadcaster();
  resetListenerRegistry();
  resetCascadeManager();
  resetFeverResponse();
  resetChemotaxis();
}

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

export function isCSN3Initialized(): boolean {
  return csn3Initialized;
}
