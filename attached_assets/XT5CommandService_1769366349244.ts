// server/xt5/XT5CommandService.ts

/**
 * XT5 Command Service - Execution Terminal
 * =========================================
 * 
 * P-6 ENFORCEMENT: No command executes without human signature.
 * P-1 ENFORCEMENT: Low-trust commands are blocked.
 * 
 * Lifecycle: DRAFT → PENDING (signed) → EXECUTING → COMPLETED/FAILED/BLOCKED
 * 
 * All state transitions are timestamped for forensic traceability.
 */

import { randomBytes, createHash } from 'crypto';
import {
  XT5Command,
  CommandStatus,
  ExecutionTarget,
  HumanSignature,
  CreateCommandInput,
  XT5CommandConfig,
  XT5CommandStats,
  DEFAULT_XT5_COMMAND_CONFIG,
} from './xt5CommandTypes';
import { getEventBus } from '../eventbus';

let serviceInstance: XT5CommandService | null = null;

export class XT5CommandService {
  private config: XT5CommandConfig;
  private commands: Map<string, XT5Command> = new Map();
  private commandHistory: XT5Command[] = [];

  constructor(config?: Partial<XT5CommandConfig>) {
    this.config = { ...DEFAULT_XT5_COMMAND_CONFIG, ...config };
    this.log('INFO', 'XT5 Command Service initialized - P-6 enforcement active');
  }

  createDraftCommand(input: CreateCommandInput): XT5Command {
    const commandId = this.generateCommandId();
    const now = Date.now();

    const command: XT5Command = {
      commandId,
      createdAt: now,
      updatedAt: now,
      status: 'DRAFT',
      oracleBriefingId: input.oracleBriefingId,
      target: input.target,
      description: input.description,
      payload: input.payload,
      humanSignature: null,
      syntheticTrustScore: input.syntheticTrustScore,
      dmaContext: input.dmaContext,
    };

    this.commands.set(commandId, command);
    this.emitCommandEvent('XT5_COMMAND_DRAFTED', command);
    this.log('INFO', `Draft command created: ${commandId} [${input.target}]`);

    return command;
  }

  signCommand(
    commandId: string,
    humanId: string,
    token: string,
    method: HumanSignature['method'] = '2FA_TOTP'
  ): { success: boolean; command?: XT5Command; error?: string } {
    const command = this.commands.get(commandId);

    if (!command) {
      return { success: false, error: 'Command not found' };
    }

    if (command.status !== 'DRAFT') {
      return { success: false, error: `Command is ${command.status}, not DRAFT` };
    }

    const isValidToken = this.validateToken(token, humanId);
    if (!isValidToken) {
      this.emitCommandEvent('XT5_SIGNATURE_REJECTED', command, {
        humanId,
        reason: 'Invalid token',
      });
      return { success: false, error: 'Invalid authentication token' };
    }

    const now = Date.now();
    command.humanSignature = {
      humanId,
      timestamp: now,
      token: this.hashToken(token),
      expiresAt: now + this.config.signatureExpirationMs,
      validated: true,
      method,
    };
    command.status = 'PENDING';
    command.updatedAt = now;
    command.signedAt = now;

    this.emitCommandEvent('XT5_COMMAND_SIGNED', command, {
      humanId,
      method,
      expiresAt: command.humanSignature.expiresAt,
    });

    this.log('INFO', `Command signed by ${humanId}: ${commandId}`);

    return { success: true, command };
  }

  async executeCommand(commandId: string): Promise<{
    success: boolean;
    command?: XT5Command;
    error?: string;
    blockedReason?: string;
  }> {
    const command = this.commands.get(commandId);

    if (!command) {
      return { success: false, error: 'Command not found' };
    }

    if (!command.humanSignature) {
      command.status = 'BLOCKED_P6';
      command.result = { success: false, blockedReason: 'P6_NO_SIGNATURE' };
      command.updatedAt = Date.now();

      this.emitCommandEvent('XT5_EXECUTION_BLOCKED', command, {
        policy: 'P-6',
        reason: 'Missing human signature',
      });
      this.log('ERROR', `P-6 VIOLATION: Command ${commandId} has no human signature`);

      return { success: false, blockedReason: 'P6_NO_SIGNATURE', command };
    }

    if (!command.humanSignature.validated) {
      command.status = 'BLOCKED_P6';
      command.result = { success: false, blockedReason: 'P6_INVALID_SIGNATURE' };
      command.updatedAt = Date.now();

      this.emitCommandEvent('XT5_EXECUTION_BLOCKED', command, {
        policy: 'P-6',
        reason: 'Invalid human signature',
      });
      this.log('ERROR', `P-6 VIOLATION: Command ${commandId} has invalid signature`);

      return { success: false, blockedReason: 'P6_INVALID_SIGNATURE', command };
    }

    if (Date.now() > command.humanSignature.expiresAt) {
      command.status = 'EXPIRED';
      command.result = { success: false, blockedReason: 'P6_SIGNATURE_EXPIRED' };
      command.updatedAt = Date.now();

      this.emitCommandEvent('XT5_EXECUTION_BLOCKED', command, {
        policy: 'P-6',
        reason: 'Human signature expired',
      });
      this.log('WARN', `Command ${commandId} signature expired`);

      return { success: false, blockedReason: 'P6_SIGNATURE_EXPIRED', command };
    }

    const minTrust = command.target === ExecutionTarget.FORGE_TRADE
      ? this.config.minTrustForTrade
      : this.config.minTrustForConfig;

    if (command.syntheticTrustScore < minTrust) {
      command.status = 'BLOCKED_P1';
      command.result = { success: false, blockedReason: 'P1_LOW_TRUST' };
      command.updatedAt = Date.now();

      this.emitCommandEvent('XT5_EXECUTION_BLOCKED', command, {
        policy: 'P-1',
        reason: `Trust score ${command.syntheticTrustScore} below threshold ${minTrust}`,
      });
      this.log('WARN', `P-1 ADVISORY: Command ${commandId} blocked (trust: ${command.syntheticTrustScore})`);

      return { success: false, blockedReason: 'P1_LOW_TRUST', command };
    }

    command.status = 'EXECUTING';
    const startedAt = Date.now();
    command.updatedAt = startedAt;
    command.executedAt = startedAt;

    this.emitCommandEvent('XT5_EXECUTION_STARTED', command);

    try {
      const result = await this.dispatchExecution(command);

      command.status = result.success ? 'COMPLETED' : 'FAILED';
      command.result = {
        success: result.success,
        response: result.response,
        error: result.error,
      };
      command.updatedAt = Date.now();

      this.commandHistory.push({ ...command });
      if (this.commandHistory.length > 1000) this.commandHistory.shift();

      this.emitCommandEvent(
        result.success ? 'XT5_EXECUTION_COMPLETED' : 'XT5_EXECUTION_FAILED',
        command
      );

      this.log(result.success ? 'INFO' : 'ERROR', `Command ${commandId} ${result.success ? 'completed' : 'failed'}`);

      return { success: result.success, command, error: result.error };

    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';

      command.status = 'FAILED';
      command.result = { success: false, error: msg };
      command.updatedAt = Date.now();

      this.emitCommandEvent('XT5_EXECUTION_FAILED', command, { error: msg });
      this.log('ERROR', `Command ${commandId} threw: ${msg}`);

      return { success: false, command, error: msg };
    }
  }

  private async dispatchExecution(command: XT5Command): Promise<{
    success: boolean;
    response?: unknown;
    error?: string;
  }> {
    this.log('INFO', `Dispatching ${command.target}: ${JSON.stringify(command.payload)}`);

    switch (command.target) {
      case ExecutionTarget.FORGE_TRADE:
        return { success: true, response: { message: 'Trade dispatched (stub)' } };
      case ExecutionTarget.FORGE_CONFIG:
        return { success: true, response: { message: 'Config updated (stub)' } };
      case ExecutionTarget.FORGE_DEPLOY:
        return { success: true, response: { message: 'Deploy triggered (stub)' } };
      case ExecutionTarget.XI_MUTATION:
        return { success: true, response: { message: 'Xi mutation applied (stub)' } };
      default:
        return { success: false, error: `Unknown target: ${command.target}` };
    }
  }

  getCommand(commandId: string): XT5Command | undefined {
    return this.commands.get(commandId);
  }

  getPendingCommands(): XT5Command[] {
    return Array.from(this.commands.values())
      .filter(c => c.status === 'DRAFT' || c.status === 'PENDING')
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  getDraftCommands(): XT5Command[] {
    return Array.from(this.commands.values())
      .filter(c => c.status === 'DRAFT')
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  getCommandHistory(limit: number = 50): XT5Command[] {
    return this.commandHistory.slice(-limit).reverse();
  }

  getStats(): XT5CommandStats {
    const all = Array.from(this.commands.values());
    return {
      totalDrafts: all.filter(c => c.status === 'DRAFT').length,
      totalPending: all.filter(c => c.status === 'PENDING').length,
      totalCompleted: all.filter(c => c.status === 'COMPLETED').length,
      totalBlocked: all.filter(c => c.status.startsWith('BLOCKED')).length,
      totalFailed: all.filter(c => c.status === 'FAILED').length,
    };
  }

  getConfig(): XT5CommandConfig {
    return { ...this.config };
  }

  private generateCommandId(): string {
    const timestamp = Date.now().toString(16);
    const random = randomBytes(8).toString('hex');
    return `xt5_${timestamp}_${random}`;
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex').substring(0, 16);
  }

  private validateToken(token: string, humanId: string): boolean {
    return token.length >= 6 && humanId.length > 0;
  }

  private emitCommandEvent(
    type: string,
    command: XT5Command,
    extra?: Record<string, unknown>
  ): void {
    const eventTimestamp = new Date().toISOString();
    const bus = getEventBus();

    bus.emit(
      'MOTOR',
      type as any,
      { nodeId: 'XT5_COMMAND_SERVICE', nodeRole: 'EXECUTION_TERMINAL' },
      {
        commandId: command.commandId,
        target: command.target,
        status: command.status,
        createdAt: command.createdAt,
        updatedAt: command.updatedAt,
        signedAt: command.signedAt,
        executedAt: command.executedAt,
        eventTimestamp,
        ...extra,
      },
      {
        priority: command.status.startsWith('BLOCKED') ? 'HIGH' : 'NORMAL',
        severity: command.status.startsWith('BLOCKED') ? 'WARNING' : 'INFO',
      }
    );
  }

  private log(level: 'INFO' | 'WARN' | 'ERROR', message: string): void {
    const ts = new Date().toISOString();
    console.log(`[${ts}] [XT5] [${level}] ${message}`);
  }
}

export function initializeXT5CommandService(config?: Partial<XT5CommandConfig>): XT5CommandService {
  if (!serviceInstance) {
    serviceInstance = new XT5CommandService(config);
  }
  return serviceInstance;
}

export function getXT5CommandService(): XT5CommandService {
  if (!serviceInstance) {
    throw new Error('XT5 Command Service not initialized. Call initializeXT5CommandService first.');
  }
  return serviceInstance;
}
