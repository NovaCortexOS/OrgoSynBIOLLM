/**
 * Signal Types Module
 * BioLLM Single-Node Governance Layer — CSN-3
 * 
 * @module csn3/signals
 * @version 1.0.0
 */

export {
  // Enums
  SignalMode,
  SignalFamily,
  SignalType,
  SignalPriority,
  FeverMode,
  CascadeType,
  
  // Types
  Signal,
  SignalPayload,
  SignalTemplate,
  SignalReceptor,
  ReceptorBinding,
  CytokineCascade,
  CascadeStage,
  FeverState,
  FeverTrigger,
  ChemotacticGradient,
  
  // Constants
  SIGNAL_TEMPLATES,
  
  // Utilities
  createSignal,
  isSignalExpired,
  getFeverMode,
  severityToPriority,
} from './types';
