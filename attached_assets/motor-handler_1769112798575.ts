/**
 * BIOLLM Motor Command Handler
 * 
 * This processes ALL interactions from the UI.
 * The UI cannot directly modify state - it can only emit Motor Commands.
 * Every command produces a WORM receipt.
 * 
 * This is CHR10 (Motor) in the BioLLM architecture.
 */

import {
  MotorCommand,
  MotorCommandType,
  MotorCommandPayload,
  MotorCommandResponse,
  WORMReceipt,
  BabelCoordinate,
  PerceptPacket,
} from './pap-types';

import { PerceptEmitter, perceptEmitter } from './percept-emitter';

// ============================================================================
// COMMAND VALIDATION
// ============================================================================

interface ValidationResult {
  valid: boolean;
  error?: string;
}

function validateCommand(command: MotorCommand): ValidationResult {
  // Check authority for privileged commands
  const privilegedCommands: MotorCommandType[] = ['TGA1_VETO', 'TGA1_ATTEST', 'MODULATE_BIAS'];
  
  if (privilegedCommands.includes(command.type) && command.authorityContext !== 'TGA1') {
    return { valid: false, error: 'Insufficient authority for this command' };
  }
  
  // Validate payload structure
  if (!command.payload) {
    return { valid: false, error: 'Missing payload' };
  }
  
  if (command.payload.type !== command.type) {
    return { valid: false, error: 'Payload type mismatch' };
  }
  
  return { valid: true };
}

// ============================================================================
// COMMAND HANDLERS
// ============================================================================

type CommandHandler = (
  emitter: PerceptEmitter,
  payload: MotorCommandPayload,
  authority: 'TGA1' | 'AUXILIARY'
) => { receipt: WORMReceipt; delta?: Partial<PerceptPacket> };

const handlers: Record<MotorCommandType, CommandHandler> = {
  
  NAVIGATE: (emitter, payload, authority) => {
    const p = payload as { type: 'NAVIGATE'; target: BabelCoordinate; immediate?: boolean };
    const receipt = emitter.handleNavigate(p.target);
    return {
      receipt,
      delta: { viewport: emitter.getViewport() }
    };
  },
  
  ZOOM: (emitter, payload, authority) => {
    const p = payload as { type: 'ZOOM'; delta: number };
    const receipt = emitter.handleZoom(p.delta);
    return {
      receipt,
      delta: { viewport: emitter.getViewport() }
    };
  },
  
  ROTATE: (emitter, payload, authority) => {
    const p = payload as { type: 'ROTATE'; delta: number };
    // Similar to zoom
    const receipt = emitter['emitReceipt']('NAVIGATION', 'ROTATE', { delta: p.delta });
    return { receipt };
  },
  
  SET_PROJECTION: (emitter, payload, authority) => {
    const p = payload as { type: 'SET_PROJECTION'; projection: any };
    const receipt = emitter['emitReceipt']('NAVIGATION', 'SET_PROJECTION', { projection: p.projection });
    return { receipt };
  },
  
  SUBMIT_QUERY: (emitter, payload, authority) => {
    const p = payload as { type: 'SUBMIT_QUERY'; query: string };
    const receipt = emitter.handleSubmitQuery(p.query);
    return {
      receipt,
      delta: {
        currentQuery: {
          text: p.query,
          semanticPosition: null, // Will be computed
          processingState: 'NAVIGATING'
        }
      }
    };
  },
  
  CANCEL_QUERY: (emitter, payload, authority) => {
    const receipt = emitter['emitReceipt']('NAVIGATION', 'CANCEL_QUERY', {});
    return { receipt };
  },
  
  MODULATE_BIAS: (emitter, payload, authority) => {
    const p = payload as { type: 'MODULATE_BIAS'; basinId: string; depthDelta: number };
    // This requires TGA1 authority (checked in validation)
    const receipt = emitter['emitReceipt']('BASIN_ACTIVATED', 'MODULATE_BIAS', {
      basinId: p.basinId,
      depthDelta: p.depthDelta
    }, authority);
    return { receipt };
  },
  
  CLAMP_BASIN: (emitter, payload, authority) => {
    const p = payload as { type: 'CLAMP_BASIN'; basinId: string; clamp: boolean };
    const receipt = emitter['emitReceipt']('BASIN_ACTIVATED', 'CLAMP_BASIN', {
      basinId: p.basinId,
      clamp: p.clamp
    });
    return { receipt };
  },
  
  BALLOON_MEMORY: (emitter, payload, authority) => {
    const p = payload as { type: 'BALLOON_MEMORY'; serialNumber: string };
    const receipt = emitter['emitReceipt']('BASIN_RETRIEVED', 'BALLOON_MEMORY', {
      serialNumber: p.serialNumber
    });
    return { receipt };
  },
  
  CONDENSE_MEMORY: (emitter, payload, authority) => {
    const p = payload as { type: 'CONDENSE_MEMORY'; basinId: string };
    const receipt = emitter['emitReceipt']('BASIN_CONDENSED', 'CONDENSE_MEMORY', {
      basinId: p.basinId
    });
    return { receipt };
  },
  
  PROBE_RECEIPT: (emitter, payload, authority) => {
    const p = payload as { type: 'PROBE_RECEIPT'; receiptId: string };
    const receipt = emitter['emitReceipt']('TICK_ADVANCE', 'PROBE_RECEIPT', {
      receiptId: p.receiptId
    });
    return { receipt };
  },
  
  PROBE_BASIN: (emitter, payload, authority) => {
    const p = payload as { type: 'PROBE_BASIN'; basinId: string };
    const receipt = emitter['emitReceipt']('BASIN_ACTIVATED', 'PROBE_BASIN', {
      basinId: p.basinId
    });
    return { receipt };
  },
  
  REINFORCE_BASIN: (emitter, payload, authority) => {
    const p = payload as { type: 'REINFORCE_BASIN'; basinId: string };
    const receipt = emitter['emitReceipt']('BASIN_ACTIVATED', 'REINFORCE_BASIN', {
      basinId: p.basinId
    });
    return { receipt };
  },
  
  TGA1_VETO: (emitter, payload, authority) => {
    const p = payload as { type: 'TGA1_VETO'; reason: string };
    const receipt = emitter['emitReceipt']('CONSTITUTION_INVOKED', 'TGA1_VETO', {
      reason: p.reason
    }, 'TGA1');
    return { receipt };
  },
  
  TGA1_ATTEST: (emitter, payload, authority) => {
    const p = payload as { type: 'TGA1_ATTEST'; targetHash: string };
    const receipt = emitter['emitReceipt']('CONSTITUTION_INVOKED', 'TGA1_ATTEST', {
      targetHash: p.targetHash
    }, 'TGA1');
    return { receipt };
  }
};

// ============================================================================
// MAIN HANDLER
// ============================================================================

/**
 * Process a motor command from the UI
 * This is the ONLY entry point for UI interactions
 */
export function handleMotorCommand(command: MotorCommand): MotorCommandResponse {
  // Validate
  const validation = validateCommand(command);
  if (!validation.valid) {
    // Even failures get receipts
    const receipt = perceptEmitter['emitReceipt'](
      'MOTOR_COMMAND',
      'COMMAND_REJECTED',
      { command: command.type, error: validation.error }
    );
    
    return {
      commandId: command.id,
      success: false,
      receipt,
      error: {
        code: 'VALIDATION_FAILED',
        message: validation.error!,
        recoverable: true
      }
    };
  }
  
  // Get handler
  const handler = handlers[command.type];
  if (!handler) {
    const receipt = perceptEmitter['emitReceipt'](
      'MOTOR_COMMAND',
      'UNKNOWN_COMMAND',
      { command: command.type }
    );
    
    return {
      commandId: command.id,
      success: false,
      receipt,
      error: {
        code: 'UNKNOWN_COMMAND',
        message: `Unknown command type: ${command.type}`,
        recoverable: false
      }
    };
  }
  
  // Execute
  try {
    const result = handler(perceptEmitter, command.payload, command.authorityContext);
    
    return {
      commandId: command.id,
      success: true,
      receipt: result.receipt,
      perceptDelta: result.delta
    };
  } catch (error) {
    const receipt = perceptEmitter['emitReceipt'](
      'MOTOR_COMMAND',
      'COMMAND_FAILED',
      { command: command.type, error: String(error) }
    );
    
    return {
      commandId: command.id,
      success: false,
      receipt,
      error: {
        code: 'EXECUTION_FAILED',
        message: String(error),
        recoverable: true
      }
    };
  }
}

// ============================================================================
// COMMAND FACTORY
// ============================================================================

let commandCounter = 0;

/**
 * Create a motor command with auto-generated ID
 */
export function createCommand(
  type: MotorCommandType,
  payload: Omit<MotorCommandPayload, 'type'>,
  authority: 'TGA1' | 'AUXILIARY' = 'AUXILIARY'
): MotorCommand {
  return {
    id: `cmd_${Date.now()}_${commandCounter++}`,
    type,
    payload: { type, ...payload } as MotorCommandPayload,
    authorityContext: authority,
    timestamp: Date.now()
  };
}

// ============================================================================
// CONVENIENCE FUNCTIONS
// ============================================================================

export const Commands = {
  navigate: (target: BabelCoordinate, immediate = false) =>
    createCommand('NAVIGATE', { target, immediate }),
  
  zoom: (delta: number) =>
    createCommand('ZOOM', { delta }),
  
  submitQuery: (query: string) =>
    createCommand('SUBMIT_QUERY', { query }),
  
  cancelQuery: () =>
    createCommand('CANCEL_QUERY', {}),
  
  modulateBias: (basinId: string, depthDelta: number) =>
    createCommand('MODULATE_BIAS', { basinId, depthDelta }, 'TGA1'),
  
  clampBasin: (basinId: string, clamp: boolean) =>
    createCommand('CLAMP_BASIN', { basinId, clamp }),
  
  balloonMemory: (serialNumber: string) =>
    createCommand('BALLOON_MEMORY', { serialNumber }),
  
  condenseMemory: (basinId: string) =>
    createCommand('CONDENSE_MEMORY', { basinId }),
  
  probeReceipt: (receiptId: string) =>
    createCommand('PROBE_RECEIPT', { receiptId }),
  
  probeBasin: (basinId: string) =>
    createCommand('PROBE_BASIN', { basinId }),
  
  reinforceBasin: (basinId: string) =>
    createCommand('REINFORCE_BASIN', { basinId }),
  
  tga1Veto: (reason: string) =>
    createCommand('TGA1_VETO', { reason }, 'TGA1'),
  
  tga1Attest: (targetHash: string) =>
    createCommand('TGA1_ATTEST', { targetHash }, 'TGA1')
};
