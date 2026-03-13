import { pgTable, text, varchar, timestamp, jsonb, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Environment status types
export type EnvironmentStatus = 'live' | 'testing' | 'ready' | 'failed' | 'deploying';
export type EnvironmentType = 'production' | 'clone' | 'snapshot';

// Test result types
export type TestStatus = 'passed' | 'failed' | 'running' | 'pending';

// Deployment phase types
export type DeploymentPhase = {
  percent: number;
  duration: string;
  status: 'pending' | 'active' | 'completed' | 'failed';
};

// Environment health metrics
export type HealthMetrics = {
  cpuUsage: number;
  memoryUsage: number;
  errorRate: number;
  responseTime: number;
};

// Environments table
export const environments = pgTable("environments", {
  id: varchar("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull().$type<EnvironmentType>(),
  status: text("status").notNull().$type<EnvironmentStatus>(),
  parentId: varchar("parent_id"),
  namespace: text("namespace").notNull(),
  url: text("url").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  traffic: integer("traffic").notNull().default(0),
  uptime: text("uptime"),
  health: jsonb("health").$type<HealthMetrics>(),
  label: text("label"),
});

// Snapshots table
export const snapshots = pgTable("snapshots", {
  id: varchar("id").primaryKey(),
  environmentId: varchar("environment_id").notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  label: text("label").notNull(),
  health: jsonb("health").$type<HealthMetrics>(),
  metadata: jsonb("metadata"),
});

// Test results table
export const testResults = pgTable("test_results", {
  id: varchar("id").primaryKey(),
  environmentId: varchar("environment_id").notNull(),
  name: text("name").notNull(),
  status: text("status").notNull().$type<TestStatus>(),
  category: text("category").notNull(),
  duration: integer("duration"),
  error: text("error"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// SNIC commands table
export const commands = pgTable("commands", {
  id: varchar("id").primaryKey(),
  environmentId: varchar("environment_id").notNull(),
  target: text("target").notNull(),
  action: text("action").notNull(),
  code: text("code").notNull(),
  status: text("status").notNull().$type<'pending' | 'executing' | 'completed' | 'failed'>(),
  result: text("result"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

// Changes tracking table
export const changes = pgTable("changes", {
  id: varchar("id").primaryKey(),
  environmentId: varchar("environment_id").notNull(),
  commandId: varchar("command_id"),
  filePath: text("file_path").notNull(),
  beforeContent: text("before_content"),
  afterContent: text("after_content").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Deployment history table
export const deployments = pgTable("deployments", {
  id: varchar("id").primaryKey(),
  fromEnvironmentId: varchar("from_environment_id").notNull(),
  toEnvironmentId: varchar("to_environment_id").notNull(),
  phases: jsonb("phases").$type<DeploymentPhase[]>(),
  currentPhase: integer("current_phase").notNull().default(0),
  status: text("status").notNull().$type<'pending' | 'in_progress' | 'completed' | 'failed' | 'rolled_back'>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

// Zod schemas for validation
export const insertEnvironmentSchema = createInsertSchema(environments).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertSnapshotSchema = createInsertSchema(snapshots).omit({
  timestamp: true,
});

export const insertTestResultSchema = createInsertSchema(testResults).omit({
  createdAt: true,
});

export const insertCommandSchema = createInsertSchema(commands).omit({
  createdAt: true,
  completedAt: true,
});

export const insertChangeSchema = createInsertSchema(changes).omit({
  createdAt: true,
});

export const insertDeploymentSchema = createInsertSchema(deployments).omit({
  createdAt: true,
  completedAt: true,
});

// TypeScript types
export type Environment = typeof environments.$inferSelect;
export type InsertEnvironment = z.infer<typeof insertEnvironmentSchema>;

export type Snapshot = typeof snapshots.$inferSelect;
export type InsertSnapshot = z.infer<typeof insertSnapshotSchema>;

export type TestResult = typeof testResults.$inferSelect;
export type InsertTestResult = z.infer<typeof insertTestResultSchema>;

export type Command = typeof commands.$inferSelect;
export type InsertCommand = z.infer<typeof insertCommandSchema>;

export type Change = typeof changes.$inferSelect;
export type InsertChange = z.infer<typeof insertChangeSchema>;

export type Deployment = typeof deployments.$inferSelect;
export type InsertDeployment = z.infer<typeof insertDeploymentSchema>;

// Frontend-specific types
export type CloneWithTests = Environment & {
  testResults?: TestResult[];
  changes?: Change[];
  commands?: Command[];
};

export type ComparisonData = {
  before: Environment;
  after: Environment;
  changes: Change[];
  metricsDiff: {
    health: {
      before: HealthMetrics;
      after: HealthMetrics;
    };
  };
};
