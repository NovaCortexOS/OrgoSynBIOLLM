import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// --- Sentinel-X Constants ---

export const CONSTITUTIONAL_HASH = "6d17c85e47479b362f7f6dbe824b5108c4a29db4cf8dd8cdb8ce89bcf6479bf0";
export const SENTINEL_X_NODE_ID = "SENTINEL-X";
export const SENTINEL_X_VERSION = "2.0.0";
export const PROTOCOL_VERSION = "SENTINEL_v2";

export const RingLevel = {
  TGA1: -1,
  OBSERVER: 0,
  CONSTITUTIONAL: 1,
  GOVERNANCE: 2,
  OPERATIONAL: 3,
} as const;

export const NodeClass = {
  GOVERNANCE: "GOVERNANCE",
  COGNITION: "COGNITION",
  SECURITY: "SECURITY",
  MEMORY: "MEMORY",
  INFRASTRUCTURE: "INFRASTRUCTURE",
  APPLICATION: "APPLICATION",
  OBSERVER: "OBSERVER",
} as const;

export const NodeStatus = {
  HEALTHY: "HEALTHY",
  DEGRADED: "DEGRADED",
  UNREACHABLE: "UNREACHABLE",
  UNKNOWN: "UNKNOWN",
  SUSPECT: "SUSPECT",
  ROGUE: "ROGUE",
} as const;

export const WormChainStatus = {
  INTACT: "INTACT",
  DEGRADED: "DEGRADED",
  CORRUPTED: "CORRUPTED",
  UNKNOWN: "UNKNOWN",
} as const;

export const AlertSeverity = {
  CRITICAL: "CRITICAL",
  HIGH: "HIGH",
  MEDIUM: "MEDIUM",
  LOW: "LOW",
  INFO: "INFO",
} as const;

export const AlertCategory = {
  NODE_UNREACHABLE: "NODE_UNREACHABLE",
  NODE_DEGRADED: "NODE_DEGRADED",
  NODE_RECOVERED: "NODE_RECOVERED",
  WORM_SIGNATURE_INVALID: "WORM_SIGNATURE_INVALID",
  WORM_CHAIN_BROKEN: "WORM_CHAIN_BROKEN",
  WORM_HASH_MISMATCH: "WORM_HASH_MISMATCH",
  CONSTITUTIONAL_DRIFT: "CONSTITUTIONAL_DRIFT",
  CONSTITUTIONAL_HASH_MISMATCH: "CONSTITUTIONAL_HASH_MISMATCH",
  QUORUM_ANOMALY: "QUORUM_ANOMALY",
  VOTE_DISCREPANCY: "VOTE_DISCREPANCY",
  ANTIGEN_SPIKE: "ANTIGEN_SPIKE",
  FEVER_STATE_CHANGE: "FEVER_STATE_CHANGE",
  DSV_SUSPECT: "DSV_SUSPECT",
  DSV_ROGUE: "DSV_ROGUE",
  COGNITIVE_FAILURE: "COGNITIVE_FAILURE",
  DIALOGUE_DEADLOCK: "DIALOGUE_DEADLOCK",
  HALLUCINATION_DETECTED: "HALLUCINATION_DETECTED",
  GROUPTHINK_DETECTED: "GROUPTHINK_DETECTED",
  SEMANTIC_DRIFT_DETECTED: "SEMANTIC_DRIFT_DETECTED",
  BEHAVIORAL_ANOMALY: "BEHAVIORAL_ANOMALY",
  GHOST_INVARIANT: "GHOST_INVARIANT",
  TIMELINE_INCONSISTENCY: "TIMELINE_INCONSISTENCY",
  STATE_DIVERGENCE: "STATE_DIVERGENCE",
} as const;

// --- Zod Schemas ---

export const nodeHealthObservationSchema = z.object({
  nodeId: z.string(),
  nodeClass: z.nativeEnum(NodeClass),
  observedAt: z.number(),
  status: z.nativeEnum(NodeStatus),
  uptimeMs: z.number(),
  version: z.string(),
  constitutionalHash: z.string().optional(),
  signingKeyActive: z.boolean().optional(),
  lastError: z.string().optional(),
  deps: z.record(z.boolean()).optional(),
});

export const wormChainObservationSchema = z.object({
  nodeId: z.string(),
  observedAt: z.number(),
  lastReceiptId: z.string().nullable(),
  lastReceiptHash: z.string().nullable(),
  lastSequenceNumber: z.number(),
  totalReceipts: z.number(),
  chainIntegrity: z.nativeEnum(WormChainStatus),
  signingKeyId: z.string().optional(),
  signingKeyActive: z.boolean().optional(),
  constitutionalHash: z.string().optional(),
});

export const meshTopologyObservationSchema = z.object({
  observedAt: z.number(),
  nodes: z.array(nodeHealthObservationSchema),
  totalNodes: z.number(),
  activeNodes: z.number(),
  unreachableNodes: z.array(z.string()),
});

export const sentinelAlertSchema = z.object({
  alertId: z.string(),
  category: z.nativeEnum(AlertCategory),
  severity: z.nativeEnum(AlertSeverity),
  title: z.string(),
  description: z.string(),
  affectedNodes: z.array(z.string()),
  evidence: z.record(z.unknown()),
  detectedAt: z.number(),
  observationId: z.string().optional(),
  recommendations: z.array(z.string()).optional(),
  acknowledged: z.boolean(),
  acknowledgedAt: z.number().optional(),
  acknowledgedBy: z.string().optional(),
});

export const genesisManifestSchema = z.object({
  nodeId: z.literal("SENTINEL-X"),
  nodeClass: z.literal("OBSERVER"),
  nodeType: z.literal("SURVEILLANCE"),
  ringLevel: z.literal(0),
  lineage: z.literal("POST_CONSTITUTIONAL_SCRATCH_BUILD"),
  authority: z.object({
    canSign: z.literal(false),
    canIssueTokens: z.literal(false),
    canMutateState: z.literal(false),
    canExecute: z.literal(false),
    canVote: z.literal(false),
    canPropose: z.literal(false),
    canApprove: z.literal(false),
    canReject: z.literal(false),
    canQuarantine: z.literal(false),
    canEscalate: z.literal(false),
  }),
  scopes: z.array(z.string()),
  forbiddenScopes: z.array(z.string()),
  monitoringTargets: z.array(z.string()),
  reportingPath: z.literal("TGA1_SOVEREIGN_INTERFACE_ONLY"),
  invariants: z.array(z.string()),
  constitutionalBinding: z.object({
    hash: z.string(),
    role: z.literal("WITNESS_ONLY"),
    boundAt: z.string(),
  }),
  version: z.string(),
  protocolVersion: z.string(),
});

export const storeStatsSchema = z.object({
  uptimeMs: z.number(),
  nodesObserved: z.number(),
  totalObservations: z.number(),
  meshSnapshots: z.number().optional(),
  wormSnapshots: z.number().optional(),
  anomaliesDetected: z.number().optional(),
  lastObservationAt: z.number().nullable().optional(),
  unacknowledgedAlerts: z.number(),
  llmEnabled: z.boolean(),
  manifestValid: z.boolean(),
  manifestViolations: z.array(z.string()),
  ts: z.number(),
});

// --- Types ---

export type NodeHealthObservation = z.infer<typeof nodeHealthObservationSchema>;
export type WormChainObservation = z.infer<typeof wormChainObservationSchema>;
export type MeshTopologyObservation = z.infer<typeof meshTopologyObservationSchema>;
export type SentinelAlert = z.infer<typeof sentinelAlertSchema>;
export type GenesisManifest = z.infer<typeof genesisManifestSchema>;
export type StoreStats = z.infer<typeof storeStatsSchema>;

// --- Constants ---

export const GENESIS_MANIFEST: GenesisManifest = {
  nodeId: SENTINEL_X_NODE_ID,
  nodeClass: "OBSERVER",
  nodeType: "SURVEILLANCE",
  ringLevel: RingLevel.OBSERVER,
  lineage: "POST_CONSTITUTIONAL_SCRATCH_BUILD",
  
  authority: {
    canSign: false,
    canIssueTokens: false,
    canMutateState: false,
    canExecute: false,
    canVote: false,
    canPropose: false,
    canApprove: false,
    canReject: false,
    canQuarantine: false,
    canEscalate: false,
  },
  
  scopes: [
    "READ_TRACES",
    "READ_STATE",
    "READ_CONFIG",
    "READ_HEALTH",
    "READ_WORM_RECEIPTS",
    "READ_WORM_CHAIN_STATUS",
    "READ_MESH_TOPOLOGY",
    "READ_NODE_ENDPOINTS",
    "READ_FEVER_STATE",
    "READ_CONSTITUTIONAL_STATUS",
    "READ_GOVERNANCE_QUORUM",
    "READ_COGNITIVE_DIALOGUES",
    "READ_BILATERAL_PAIR_STATUS",
    "READ_ANTIGEN_GENERATION",
    "READ_HOX_DIRECTIVES",
  ],
  
  forbiddenScopes: [
    "WRITE_*",
    "EXECUTE_*",
    "MUTATE_*",
    "SIGN_*",
    "VOTE_*",
    "APPROVE_*",
    "REJECT_*",
    "QUARANTINE_*",
    "LOCKDOWN_*",
    "EMIT_WORM_RECEIPT",
    "ISSUE_NICS_TOKEN",
    "VALIDATE_NICS_TOKEN",
    "MODIFY_CONSTITUTION",
    "MODIFY_HOX",
    "ESCALATE_*",
    "PROPOSE_*",
    "CRITIQUE_*",
    "SYNTHESIZE_*",
  ],
  
  monitoringTargets: [
    "NGCN1",
    "DSMetaN",
    "CSN1",
    "CSN2",
    "STER",
    "TGA1",
  ],
  
  reportingPath: "TGA1_SOVEREIGN_INTERFACE_ONLY",
  
  invariants: [
    "ZERO_AUTHORITY_ENFORCEMENT",
    "ONTOLOGICAL_READ_ONLY_ISOLATION",
    "NO_PERSISTENT_DATABASE_GENES",
    "NO_SIGNING_KEY_GENES",
    "NO_NICS_GATE_GENES",
    "POST_CONSTITUTIONAL_LINEAGE",
  ],
  
  constitutionalBinding: {
    hash: CONSTITUTIONAL_HASH,
    role: "WITNESS_ONLY",
    boundAt: new Date().toISOString(),
  },
  
  version: SENTINEL_X_VERSION,
  protocolVersion: PROTOCOL_VERSION,
};
