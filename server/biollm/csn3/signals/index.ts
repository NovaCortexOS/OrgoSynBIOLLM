/**
 * Signal Types Module
 * BioLLM Single-Node Governance Layer — CSN-3
 */

export {
  SignalMode,
  SignalFamily,
  SignalType,
  SignalPriority,
  FeverMode,
  CascadeType,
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
  SIGNAL_TEMPLATES,
  createSignal,
  isSignalExpired,
  getFeverMode,
  severityToPriority,
  nowMs,
} from './types';
