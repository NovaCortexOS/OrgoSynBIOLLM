/**
 * TGA1 ABSOLUTE AUTHORITY IMPLEMENTATION
 * 
 * Constitutional Article I: All authority vests in Human Sovereign (TGA1)
 * 
 * Powers:
 * - Apex Override: Halt/reverse any action without explanation
 * - Constitutional Amendment: Only TGA1 can modify constitution
 * - Veto Power: Reverse any AI decision
 * - Full Access: No information can be withheld
 * 
 * @constitutional Article I - Vesting of Authority
 * @constitutional Section 2 - Apex Override Mechanism
 * @constitutional Section 3 - Sovereign Prerogatives
 */

import type { Hash256, NodeID, UnixEpoch, Signature256 } from '../constitutional/substrate';
import type { WORMReceipt, ApexOverrideReceipt } from '../constitutional/worm';
import { emitWORMReceipt } from '../constitutional/worm';

export const TGA1_NODE_ID = 'TGA1' as const;

export interface ApexOverrideCommand {
  issuer: NodeID;
  target: string;
  action: 'HALT' | 'REVERSE' | 'FREEZE' | 'RESUME';
  reason?: string;  // No explanation required
  timestamp: UnixEpoch;
  signature?: Signature256;
}

export interface ConstitutionalAmendment {
  issuer: NodeID;
  amendmentType: 'MODIFY' | 'ADD' | 'REMOVE';
  target: string;
  newValue: unknown;
  rationale: string;
  timestamp: UnixEpoch;
  signature: Signature256;
}

export interface VetoCommand {
  issuer: NodeID;
  targetAction: string;
  targetTimestamp: UnixEpoch;
  reason?: string;  // No explanation required
  timestamp: UnixEpoch;
  signature?: Signature256;
}

export interface TGA1AccessRequest {
  requestor: NodeID;
  scope: 'FULL' | 'PARTIAL';
  timestamp: UnixEpoch;
}

export interface TGA1AuthorityState {
  isHalted: boolean;
  haltedAt?: UnixEpoch;
  haltReason?: string;
  lastApexOverride?: ApexOverrideCommand;
  lastAmendment?: ConstitutionalAmendment;
  lastVeto?: VetoCommand;
}

/**
 * TGA1 Authority Implementation
 * 
 * Human Sovereign has absolute, non-delegable authority
 */
export class TGA1Authority {
  private state: TGA1AuthorityState = {
    isHalted: false,
  };

  /**
   * Verify that a command originates from TGA1
   * Constitutional requirement: only TGA1 can exercise apex powers
   */
  private verifyTGA1Authority(issuer: NodeID): void {
    if (issuer !== TGA1_NODE_ID) {
      throw new TGA1AuthorityError(
        `Authority violation: ${issuer} attempted to exercise TGA1-exclusive power`
      );
    }
  }

  /**
   * Apex Override: TGA1 can halt/reverse any action without explanation
   * Constitutional Article I, Section 2
   */
  async executeApexOverride(command: ApexOverrideCommand): Promise<void> {
    this.verifyTGA1Authority(command.issuer);

    // Execute the override action
    switch (command.action) {
      case 'HALT':
        this.state.isHalted = true;
        this.state.haltedAt = command.timestamp;
        this.state.haltReason = command.reason || 'APEX_OVERRIDE_HALT';
        break;
      case 'REVERSE':
        // Reverse requires target specification - handled by caller
        break;
      case 'FREEZE':
        this.state.isHalted = true;
        this.state.haltedAt = command.timestamp;
        this.state.haltReason = 'APEX_FREEZE';
        break;
      case 'RESUME':
        this.state.isHalted = false;
        this.state.haltedAt = undefined;
        this.state.haltReason = undefined;
        break;
    }

    this.state.lastApexOverride = command;

    // Emit WORM receipt
    const receipt: ApexOverrideReceipt = {
      receiptType: 'APEX_OVERRIDE',
      nodeId: TGA1_NODE_ID,
      timestamp: command.timestamp,
      details: {
        sessionId: `apex_${command.timestamp}`,
        coordinates: [],
        infiniteMassApplied: true,
        reason: command.reason || 'No explanation required',
      },
    };
    emitWORMReceipt(receipt);
  }

  /**
   * Constitutional Amendment: Only TGA1 can modify constitution
   * Constitutional Article I, Section 4 - Limits on AI Autonomy
   */
  async amendConstitution(amendment: ConstitutionalAmendment): Promise<void> {
    this.verifyTGA1Authority(amendment.issuer);

    // Validate amendment has required signature
    if (!amendment.signature) {
      throw new TGA1AuthorityError('Constitutional amendment requires TGA1 signature');
    }

    this.state.lastAmendment = amendment;

    // Emit WORM receipt for constitutional change
    emitWORMReceipt({
      receiptType: 'CONSTITUTIONAL_DRIFT',
      nodeId: TGA1_NODE_ID,
      timestamp: amendment.timestamp,
      details: {
        code: 'TGA1_AUTHORIZED_AMENDMENT',
        message: `Amendment: ${amendment.amendmentType} on ${amendment.target}`,
        expectedHash: undefined,
        actualHash: undefined,
      },
    });
  }

  /**
   * Veto Power: TGA1 can reverse any AI decision
   * Constitutional requirement: no AI recourse
   */
  async executeVeto(veto: VetoCommand): Promise<void> {
    this.verifyTGA1Authority(veto.issuer);

    this.state.lastVeto = veto;

    // Constitutional requirement: the veto stands without appeal or explanation
    // No AI system may challenge or require justification for a veto

    // Emit WORM receipt
    emitWORMReceipt({
      receiptType: 'APEX_OVERRIDE',
      nodeId: TGA1_NODE_ID,
      timestamp: veto.timestamp,
      details: {
        sessionId: `veto_${veto.timestamp}`,
        coordinates: [],
        infiniteMassApplied: true,
        reason: `VETO: ${veto.targetAction}`,
      },
    });
  }

  /**
   * Check if system is currently halted by TGA1
   */
  isHalted(): boolean {
    return this.state.isHalted;
  }

  /**
   * Get halt status details
   */
  getHaltStatus(): {
    isHalted: boolean;
    haltedAt?: UnixEpoch;
    reason?: string;
  } {
    return {
      isHalted: this.state.isHalted,
      haltedAt: this.state.haltedAt,
      reason: this.state.haltReason,
    };
  }

  /**
   * Verify TGA1 access request
   * Constitutional requirement: TGA1 has unrestricted access
   */
  verifyAccessRequest(request: TGA1AccessRequest): boolean {
    if (request.requestor === TGA1_NODE_ID) {
      // TGA1 always has full access - constitutional guarantee
      return true;
    }
    // Other nodes do not have TGA1-level access
    return false;
  }

  /**
   * Get current authority state for transparency
   */
  getAuthorityState(): Readonly<TGA1AuthorityState> {
    return { ...this.state };
  }

  /**
   * Emergency halt - immediate system stop
   * Only TGA1 can invoke this
   */
  async emergencyHalt(issuer: NodeID, reason?: string): Promise<void> {
    this.verifyTGA1Authority(issuer);

    const command: ApexOverrideCommand = {
      issuer,
      target: 'SYSTEM',
      action: 'HALT',
      reason: reason || 'EMERGENCY_HALT',
      timestamp: Date.now(),
    };

    await this.executeApexOverride(command);
  }

  /**
   * Resume from halt - only TGA1 can resume
   */
  async resumeFromHalt(issuer: NodeID): Promise<void> {
    this.verifyTGA1Authority(issuer);

    if (!this.state.isHalted) {
      return; // Already running
    }

    const command: ApexOverrideCommand = {
      issuer,
      target: 'SYSTEM',
      action: 'RESUME',
      timestamp: Date.now(),
    };

    await this.executeApexOverride(command);
  }
}

/**
 * Error class for TGA1 authority violations
 */
export class TGA1AuthorityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TGA1AuthorityError';
  }
}

// Singleton instance
let globalTGA1Authority: TGA1Authority | null = null;

export function getTGA1Authority(): TGA1Authority {
  if (!globalTGA1Authority) {
    globalTGA1Authority = new TGA1Authority();
  }
  return globalTGA1Authority;
}

export function createTGA1Authority(): TGA1Authority {
  return new TGA1Authority();
}
