/**
 * COUNSEL SYSTEM — The Organism's Endocrine System
 * 
 * The Counsel reads the organism's state through SX1 witness data and
 * diagnostic metrics, writes morphogenic packets with gene-level opcodes,
 * and executes them against the existing genetic control system under
 * ATP budget with SX1 witnessing every execution.
 * 
 * Kill switch defaults to OBSERVE_ONLY on boot. The organism never
 * self-modifies without explicit human authorization.
 */

// Types
export type { CounselPacket, CounselOp, CounselOpResult, CounselExecResult, CounselMailboxStats, CounselMode } from './counsel-types';
export { MUTATIVE_OPS, READONLY_OPS } from './counsel-types';

// Governance (Kill Switch)
export { getCounselMode, setCounselMode, isMutationPermitted, isConsumptionPermitted, getCounselGovernanceStatus } from './counsel-governance';

// Mailbox
export { enqueueCounselPacket, dequeueCounselPacket, peekPendingPackets, getExecutionHistory, getRejectionHistory, getMailboxStats, generatePacketId, generateContextHash } from './counsel-mailbox';

// VM (Executor)
export { executeCounselTick, getCounselVMStatus } from './counsel-vm';

// Diagnostics (Packet Generator)
export { runCounselDiagnostics, getCounselDiagnosticStatus } from './counsel-diagnostics';
