import { pgTable, text, serial, integer, boolean, timestamp, jsonb, real, varchar, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// === TABLE DEFINITIONS ===

export const trainingSessions = pgTable("training_sessions", {
  id: serial("id").primaryKey(),
  taskName: text("task_name").notNull(), // XOR, CartPole, Pattern
  status: text("status").notNull(), // running, completed, failed
  config: jsonb("config").notNull(), // EvolutionConfig
  createdAt: timestamp("created_at").defaultNow(),
  endedAt: timestamp("ended_at"),
});

export const generations = pgTable("generations", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull(),
  generationNumber: integer("generation_number").notNull(),
  bestFitness: real("best_fitness").notNull(),
  avgFitness: real("avg_fitness").notNull(),
  bestNeuronId: text("best_neuron_id").notNull(),
  bestNeuronData: jsonb("best_neuron_data").notNull(), // Serialized neuron
  createdAt: timestamp("created_at").defaultNow(),
});

// === SCHEMAS ===

export const insertSessionSchema = createInsertSchema(trainingSessions).omit({ id: true, createdAt: true, endedAt: true });
export const insertGenerationSchema = createInsertSchema(generations).omit({ id: true, createdAt: true });

// === TYPES ===

export type TrainingSession = typeof trainingSessions.$inferSelect;
export type Generation = typeof generations.$inferSelect;
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type InsertGeneration = z.infer<typeof insertGenerationSchema>;

// === DIALOGUE CORPUS ===

// Arc types for dialogic training
export const ARC_TYPES = ['insight_emergence', 'tension_resolution', 'concept_building', 'challenge_response', 'synthesis'] as const;
export type ArcType = typeof ARC_TYPES[number];

// Turn functions in dialogic arcs (Bakhtin-inspired)
export const TURN_FUNCTIONS = ['PROMPT', 'REFLECTION', 'CHALLENGE', 'CLARIFICATION', 'SYNTHESIS', 'AUDIT'] as const;
export type TurnFunction = typeof TURN_FUNCTIONS[number];

export const dialogueCorpus = pgTable("dialogue_corpus", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  totalTurns: integer("total_turns").default(0),
  arcType: text("arc_type"), // Type of dialogic arc
  insightEmerged: boolean("insight_emerged").default(false), // Did insight emerge?
  insightTurn: integer("insight_turn"), // Which turn had the insight
  createdAt: timestamp("created_at").defaultNow(),
});

export const dialogueTurns = pgTable("dialogue_turns", {
  id: serial("id").primaryKey(),
  corpusId: integer("corpus_id").notNull(),
  turnIndex: integer("turn_index").notNull(),
  role: text("role").notNull(), // 'human' | 'ai'
  content: text("content").notNull(),
  turnFunction: text("turn_function"), // PROMPT, REFLECTION, CHALLENGE, CLARIFICATION, SYNTHESIS, AUDIT
  parentTurnId: integer("parent_turn_id"), // For threading
  metadata: jsonb("metadata"), // Tone, phase, etc.
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCorpusSchema = createInsertSchema(dialogueCorpus).omit({ id: true, createdAt: true });
export const insertTurnSchema = createInsertSchema(dialogueTurns).omit({ id: true, createdAt: true });

export type DialogueCorpus = typeof dialogueCorpus.$inferSelect;
export type DialogueTurn = typeof dialogueTurns.$inferSelect;
export type InsertCorpus = z.infer<typeof insertCorpusSchema>;
export type InsertTurn = z.infer<typeof insertTurnSchema>;

// Task definitions for the frontend to know what's available
export const TASKS = ['XOR', 'CartPole', 'Pattern', 'Dialogue'] as const;
export type TaskName = typeof TASKS[number];

// === EMERGENCE PERSISTENCE ===

// Event types for emergence tracking
export const EMERGENCE_EVENT_TYPES = [
  'basinCreated', 'basinUpdated', 'pollination', 'crossLineage',
  'loopIteration', 'trainingStep', 'alignmentFail', 'alignmentSuccess',
  'crystallize', 'queryRouted', 'socraticSession', 'recursiveStrengthening'
] as const;
export type EmergenceEventType = typeof EMERGENCE_EVENT_TYPES[number];

// Persisted basins for state restoration
export const emergenceBasins = pgTable("emergence_basins", {
  id: serial("id").primaryKey(),
  basinId: text("basin_id").notNull().unique(), // Semantic ID like "COGITO×time×void"
  semanticName: text("semantic_name").notNull(), // Human-readable name
  lineage: text("lineage").notNull(), // 'COGITO' | 'ERGO_SUM' | 'BRIDGE' | 'NEUTRAL'
  level: integer("level").notNull(), // L1-L5
  centerU: real("center_u").notNull(),
  centerV: real("center_v").notNull(),
  centerW: real("center_w").notNull(),
  mass: real("mass").notNull(),
  depth: real("depth").notNull(),
  parentIds: jsonb("parent_ids").$type<string[]>(), // Parent basin IDs for lineage tracking
  serialNumber: text("serial_number"), // Currency-style serial
  activationCount: integer("activation_count").default(0),
  // Fitness Ledger columns (L5 Spec)
  wins: integer("wins").default(0), // Times selected as winner
  trials: integer("trials").default(0), // Total candidate appearances
  winRate: real("win_rate").default(0), // wins/trials (cached for query speed)
  netGainEMA: real("net_gain_ema").default(0), // Exponential moving average of utility
  lastQueries: jsonb("last_queries").$type<number[]>(), // Last N query trace IDs
  penalties: integer("penalties").default(0), // Penalty count (low relevance, wrong answer)
  promotedAt: timestamp("promoted_at"), // When basin was last promoted to higher level
  createdByQfsId: integer("created_by_qfs_id"), // Linked QFS event that triggered creation
  createdByQueryTraceId: integer("created_by_query_trace_id"), // Linked query trace ID
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Emergence event log (last 10000 events kept)
export const emergenceEvents = pgTable("emergence_events", {
  id: serial("id").primaryKey(),
  eventType: text("event_type").notNull(), // EmergenceEventType
  basinId: text("basin_id"), // Related basin if applicable
  payload: jsonb("payload").notNull(), // Event-specific data
  parentLineage: text("parent_lineage"), // For tracing creation chain
  createdAt: timestamp("created_at").defaultNow(),
});

// Periodic telemetry snapshots (health gauges)
export const telemetrySnapshots = pgTable("telemetry_snapshots", {
  id: serial("id").primaryKey(),
  atp: real("atp").notNull(),
  entropy: real("entropy").notNull(),
  pressure: real("pressure").notNull(),
  selfCoherence: real("self_coherence").notNull(),
  towersAligned: integer("towers_aligned").notNull(),
  totalBasins: integer("total_basins").notNull(),
  cogitoLineageCount: integer("cogito_lineage_count").notNull(),
  ergoSumLineageCount: integer("ergo_sum_lineage_count").notNull(),
  bridgeBasinCount: integer("bridge_basin_count").notNull(),
  trainingGeneration: integer("training_generation").notNull(),
  trainingFitness: real("training_fitness"),
  snrMargin: real("snr_margin"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Canary test results for acceptance testing
export const canaryResults = pgTable("canary_results", {
  id: serial("id").primaryKey(),
  canarySetId: text("canary_set_id").notNull(), // Which test set
  query: text("query").notNull(),
  expectedTarget: text("expected_target").notNull(), // Expected routing target
  actualTarget: text("actual_target").notNull(), // Where it actually routed
  isCorrect: boolean("is_correct").notNull(),
  relevanceScore: real("relevance_score"),
  entailmentScore: real("entailment_score"),
  identityHit: boolean("identity_hit"), // Did identity query route correctly?
  driftScore: real("drift_score"), // Lower is better
  iledScore: real("iled_score"), // Relevance × Entailment × Identity × (1-Drift)
  createdAt: timestamp("created_at").defaultNow(),
});

// Query traces for debugging and transparency
export const queryTraces = pgTable("query_traces", {
  id: serial("id").primaryKey(),
  query: text("query").notNull(),
  normalizedQuery: text("normalized_query"),
  queryIntent: text("query_intent"), // CONSTITUTIONAL, INFORMATIONAL, PHATIC, IDENTITY
  routingMode: text("routing_mode"), // IDENTITY_ROUTE, GENETIC_PHATIC, etc.
  topKTowers: jsonb("top_k_towers").$type<{
    towerId: string;
    similarity: number;
    alignment: number;
    distance: number;
    score: number;
  }[]>(),
  winningTower: text("winning_tower"),
  winnerReason: text("winner_reason"), // Why this tower won
  fallbackUsed: boolean("fallback_used").default(false),
  fallbackReason: text("fallback_reason"),
  crystallizedOutput: text("crystallized_output"),
  processingTimeMs: integer("processing_time_ms"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas
export const insertEmergenceBasinSchema = createInsertSchema(emergenceBasins).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEmergenceEventSchema = createInsertSchema(emergenceEvents).omit({ id: true, createdAt: true });
export const insertTelemetrySnapshotSchema = createInsertSchema(telemetrySnapshots).omit({ id: true, createdAt: true });
export const insertCanaryResultSchema = createInsertSchema(canaryResults).omit({ id: true, createdAt: true });
export const insertQueryTraceSchema = createInsertSchema(queryTraces).omit({ id: true, createdAt: true });

// Types
export type EmergenceBasin = typeof emergenceBasins.$inferSelect;
export type EmergenceEvent = typeof emergenceEvents.$inferSelect;
export type TelemetrySnapshot = typeof telemetrySnapshots.$inferSelect;
export type CanaryResult = typeof canaryResults.$inferSelect;
export type QueryTrace = typeof queryTraces.$inferSelect;
export type InsertEmergenceBasin = z.infer<typeof insertEmergenceBasinSchema>;
export type InsertEmergenceEvent = z.infer<typeof insertEmergenceEventSchema>;
export type InsertTelemetrySnapshot = z.infer<typeof insertTelemetrySnapshotSchema>;
export type InsertCanaryResult = z.infer<typeof insertCanaryResultSchema>;
export type InsertQueryTrace = z.infer<typeof insertQueryTraceSchema>;

// === WORM RECEIPTS (L5 Audit Trail) ===

export const WORM_RECEIPT_TYPES = [
  'GENESIS',
  'QUERY_CRYSTALLIZATION',
  'BASIN_PROMOTION',
  'SEAL_CANONICAL',
  'POLICY_GATE_COMMIT',
  'ESCALATION_APPROVED',
  'IDENTITY_SEED_ACTIVATED',
] as const;
export type WORMReceiptType = typeof WORM_RECEIPT_TYPES[number];

export const wormReceipts = pgTable("worm_receipts", {
  id: serial("id").primaryKey(),
  receiptId: text("receipt_id").notNull().unique(),
  receiptType: text("receipt_type").notNull(), // WORMReceiptType
  contentHash: text("content_hash").notNull(),
  prevHash: text("prev_hash"), // Previous receipt hash for chain integrity
  chainIndex: integer("chain_index").notNull(), // Position in canonical chain
  payload: jsonb("payload").notNull(), // Receipt-specific data
  tick: integer("tick").notNull(),
  sealedAt: timestamp("sealed_at"),
  canonicalAt: timestamp("canonical_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWormReceiptSchema = createInsertSchema(wormReceipts).omit({ id: true, createdAt: true });
export type WormReceipt = typeof wormReceipts.$inferSelect;
export type InsertWormReceipt = z.infer<typeof insertWormReceiptSchema>;

// === QFS EVENTS (L5 Query Failure Signals) ===

export const QFS_SIGNAL_TYPES = [
  'RELEVANCE_FAIL',
  'ALIGNMENT_FAIL', 
  'CANARY_FAIL',
  'WRONG_BASIN',
  'GENERICITY',
] as const;
export type QFSSignalType = typeof QFS_SIGNAL_TYPES[number];

export const QFS_STATUS = ['PENDING', 'CONSUMED', 'REJECTED'] as const;
export type QFSStatus = typeof QFS_STATUS[number];

export const qfsEvents = pgTable("qfs_events", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(), // QFSSignalType
  query: text("query").notNull(),
  normalizedQuery: text("normalized_query").notNull(),
  topAlignment: real("top_alignment").notNull(),
  suggestedTopic: text("suggested_topic"),
  status: text("status").notNull().default('PENDING'), // PENDING, CONSUMED, REJECTED
  rejectReason: text("reject_reason"), // L5: DEDUP_JACCARD_X, NO_NOVELTY, POLICY_BLOCK, etc.
  consumedBy: text("consumed_by"), // L5: AUTO | TGA1_FORCE (chain-of-custody)
  consumedAt: timestamp("consumed_at"),
  createdBasinId: text("created_basin_id"), // Linked basin if created
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertQfsEventSchema = createInsertSchema(qfsEvents).omit({ id: true, createdAt: true, consumedAt: true });
export type QfsEvent = typeof qfsEvents.$inferSelect;
export type InsertQfsEvent = z.infer<typeof insertQfsEventSchema>;

// === DEVELOPMENTAL STATE PERSISTENCE ===
// Single-row-per-instance table that stores the organism's accumulated developmental state.
// This survives Railway container restarts — the organism's genome memory.

export const developmentalState = pgTable("developmental_state", {
  id: serial("id").primaryKey(),
  instanceId: text("instance_id").notNull().default('BIOLLM'),
  corridorWeights: jsonb("corridor_weights").$type<Record<string, { weight: number; lastReinforced: number }>>(),
  coactivationMatrix: jsonb("coactivation_matrix").$type<Record<string, number>>(),
  selfCoherence: real("self_coherence").default(0.5),
  hebbianBaseline: jsonb("hebbian_baseline").$type<{
    baselineScore: number;
    baselineConvergence: number;
    totalUpdates: number;
    addressHistory: Record<string, number>;
  }>(),
  proteinRegistry: jsonb("protein_registry"),
  atpBalance: real("atp_balance").default(1000),
  lastTick: integer("last_tick").default(0),
  savedAt: timestamp("saved_at").defaultNow(),
});

export const insertDevelopmentalStateSchema = createInsertSchema(developmentalState).omit({ id: true, savedAt: true });
export type DevelopmentalState = typeof developmentalState.$inferSelect;
export type InsertDevelopmentalState = z.infer<typeof insertDevelopmentalStateSchema>;

// === ORGANISM TRAJECTORIES (Self-Referential Loop Records) ===
// Each record captures a full Q -> A -> B trajectory:
//   Forward pass: observation Q routes through manifold to attractor A
//   Return pass: A's vec16d is scored as a query, landing on attractor B
//   delta_ba = ||B - A|| is the self-referential signal:
//     small = SYNTHESIS (geometry confirms itself)
//     large = APORIA (geometry contradicts itself)
// Table name matches V3NSE for bilateral trajectory comparison.

export const organismTrajectories = pgTable("organism_trajectories", {
  id: serial("id").primaryKey(),
  tick: integer("tick").notNull(),
  source: varchar("source", { length: 30 }).notNull(),
  queryText: text("query_text").notNull(),
  phase: varchar("phase", { length: 20 }),

  // Forward pass: Q -> A
  queryVector16d: jsonb("query_vector_16d").$type<number[]>(),
  winnerBasinId: text("winner_basin_id").notNull(),
  winnerScore: real("winner_score"),
  winnerDistance: real("winner_distance"),
  runnerUpBasinId: text("runner_up_basin_id"),
  runnerUpScore: real("runner_up_score"),
  competitiveGap: real("competitive_gap"),
  activatedBasinIds: jsonb("activated_basin_ids").$type<string[]>(),
  tierUsed: integer("tier_used").default(16),
  deltaAQ: real("delta_aq"),

  // Return pass: A -> B
  returnWinnerBasinId: text("return_winner_basin_id"),
  returnWinnerScore: real("return_winner_score"),
  returnActivatedBasinIds: jsonb("return_activated_basin_ids").$type<string[]>(),
  deltaBA: real("delta_ba"),
  deltaBQ: real("delta_bq"),
  returnNeighborhood: varchar("return_neighborhood", { length: 50 }),

  // Phase angles in Babel (u,v) space — pure observation columns
  deltaAqPhase: real("delta_aq_phase"),   // atan2(a_v - q_v, a_u - q_u)
  deltaBaPhase: real("delta_ba_phase"),   // atan2(b_v - a_v, b_u - a_u)
  qPhase: real("q_phase"),   // atan2(q_v, q_u) — where Q sits
  aPhase: real("a_phase"),   // atan2(a_v, a_u) — where A sits
  bPhase: real("b_phase"),   // atan2(b_v, b_u) — where B sits

  // Convergence
  passCount: integer("pass_count").default(2),
  converged: boolean("converged").default(false),
  coherence: real("coherence"),
  regionActivations: jsonb("region_activations").$type<number[]>(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  tickIdx: index("trajectories_tick_idx").on(table.tick),
  sourceIdx: index("trajectories_source_idx").on(table.source),
  winnerIdx: index("trajectories_winner_idx").on(table.winnerBasinId),
}));

export const insertOrganismTrajectorySchema = createInsertSchema(organismTrajectories).omit({ id: true, createdAt: true });
export type OrganismTrajectory = typeof organismTrajectories.$inferSelect;
export type InsertOrganismTrajectory = z.infer<typeof insertOrganismTrajectorySchema>;

// === BASIN PHRASE MEMORY (Semantic Decoder Substrate) ===
// Every routed interaction deposits an exemplar phrase into the winning basin.
// Retrieval-based decoding: basin wins -> retrieve top exemplars -> compose response.

export const BPM_SOURCES = ['QUERY', 'INGEST', 'SOCRATIC', 'GOLD'] as const;
export type BPMSource = typeof BPM_SOURCES[number];

export const basinPhraseMemory = pgTable("basin_phrase_memory", {
  id: serial("id").primaryKey(),
  basinId: text("basin_id").notNull(),
  queryText: text("query_text").notNull(),
  responseText: text("response_text"),
  normalizedQuery: text("normalized_query"),
  alignment: real("alignment").notNull(),
  recurrence: integer("recurrence").default(1),
  validated: boolean("validated").default(false),
  source: text("source").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  basinIdx: index("bpm_basin_idx").on(table.basinId),
  recurrenceIdx: index("bpm_recurrence_idx").on(table.recurrence),
  basinSourceIdx: index("bpm_basin_source_idx").on(table.basinId, table.source),
}));

export const insertBasinPhraseMemorySchema = createInsertSchema(basinPhraseMemory).omit({ id: true, createdAt: true, updatedAt: true });
export type BasinPhraseMemory = typeof basinPhraseMemory.$inferSelect;
export type InsertBasinPhraseMemory = z.infer<typeof insertBasinPhraseMemorySchema>;


// === ARTICULATION LOG (Broca's Area Phase 1) ===
// Every SIV-to-text pair is logged for Phase 4 native decoder training.
// Broca's area is output-only. It translates. It does not think.

export const ARTICULATION_SOURCES = ['CLAUDE_ARTICULATION', 'TEMPLATE', 'CACHED'] as const;
export type ArticulationSource = typeof ARTICULATION_SOURCES[number];

export const articulationLog = pgTable("articulation_log", {
  id: serial("id").primaryKey(),
  queryText: text("query_text").notNull(),
  winningBasinId: text("winning_basin_id").notNull(),
  sivHash: text("siv_hash"),
  articulatedText: text("articulated_text").notNull(),
  source: text("source").notNull(),
  coherence: real("coherence"),
  entropy: real("entropy"),
  mode: text("mode"),
  routingConfidence: real("routing_confidence"),
  exemplarCount: integer("exemplar_count").default(0),
  latencyMs: integer("latency_ms"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  basinIdx: index("artlog_basin_idx").on(table.winningBasinId),
  sourceIdx: index("artlog_source_idx").on(table.source),
}));

export const insertArticulationLogSchema = createInsertSchema(articulationLog).omit({ id: true, createdAt: true });
export type ArticulationLog = typeof articulationLog.$inferSelect;
export type InsertArticulationLog = z.infer<typeof insertArticulationLogSchema>;
