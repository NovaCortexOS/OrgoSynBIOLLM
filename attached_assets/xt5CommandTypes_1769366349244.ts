// server/xt5/xt5CommandTypes.ts

/**
 * XT5 Command Terminal - Type Definitions
 * ========================================
 * 
 * The XT5 Command layer is the Motor Cortex of NovaCortexOS.
 * Commands execute ONLY after P-6 (Human Primacy) validation.
 * 
 * P-6 ENFORCEMENT: No command executes without valid humanSignature
 * P-1 ENFORCEMENT: Low epistemic confidence blocks execution
 */

export enum ExecutionTarget {
  FORGE_TRADE = 'FORGE_TRADE',
  FORGE_CONFIG = 'FORGE_CONFIG',
  FORGE_DEPLOY = 'FORGE_DEPLOY',
  XI_MUTATION = 'XI_MUTATION',
}

export interface HumanSignature {
  humanId: string;
  timestamp: number;
  token: string;
  expiresAt: number;
  validated: boolean;
  method: '2FA_TOTP' | '2FA_SMS' | 'HARDWARE_KEY' | 'BIOMETRIC' | 'MANUAL_OVERRIDE';
}

export type CommandStatus = 
  | 'DRAFT'
  | 'PENDING'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'BLOCKED_P6'
  | 'BLOCKED_P1'
  | 'FAILED'
  | 'EXPIRED';

export interface XT5Command {
  commandId: string;
  
  createdAt: number;
  updatedAt: number;
  signedAt?: number;
  executedAt?: number;
  
  status: CommandStatus;
  oracleBriefingId: string;
  target: ExecutionTarget;
  description: string;
  payload: Record<string, unknown>;
  
  humanSignature: HumanSignature | null;
  
  syntheticTrustScore: number;
  
  dmaContext: {
    query: string;
    lmhConfidence: number;
    rmhVigilance: number;
    mcSynthesis: string;
    dominantHemisphere: 'LMH' | 'RMH' | 'BALANCED';
  };
  
  result?: {
    success: boolean;
    response?: unknown;
    error?: string;
    blockedReason?: string;
  };
}

export interface CreateCommandInput {
  target: ExecutionTarget;
  description: string;
  payload: Record<string, unknown>;
  oracleBriefingId: string;
  syntheticTrustScore: number;
  dmaContext: XT5Command['dmaContext'];
}

export interface XT5CommandConfig {
  minTrustForTrade: number;
  minTrustForConfig: number;
  signatureExpirationMs: number;
  maxPendingCommands: number;
  requireElevatedForXiMutation: boolean;
}

export const DEFAULT_XT5_COMMAND_CONFIG: XT5CommandConfig = {
  minTrustForTrade: 0.70,
  minTrustForConfig: 0.60,
  signatureExpirationMs: 300000,
  maxPendingCommands: 10,
  requireElevatedForXiMutation: true,
};

export interface XT5CommandStats {
  totalDrafts: number;
  totalPending: number;
  totalCompleted: number;
  totalBlocked: number;
  totalFailed: number;
}
