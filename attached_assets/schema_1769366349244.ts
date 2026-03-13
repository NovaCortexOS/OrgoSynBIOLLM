import { z } from "zod";

export const projectLanguages = ["node-ts", "node-js", "python", "rust"] as const;
export type ProjectLanguage = typeof projectLanguages[number];

export const processStatuses = ["running", "stopped", "crashed"] as const;
export type ProcessStatus = typeof processStatuses[number];

export const consoleMessageTypes = ["stdout", "stderr", "system"] as const;
export type ConsoleMessageType = typeof consoleMessageTypes[number];

export const aiModels = ["claude", "gpt5", "gemini"] as const;
export type AIModel = typeof aiModels[number];

export const hoxClasses = [
  "SOMATIC_FORGE",
  "MOTOR_SANDBOX",
  "SENSORY_NODE",
  "GOVERNANCE_NODE",
  "MEMORY_NODE",
  "INFRASTRUCTURE_NODE",
  "TRADING_NODE",
  "WEATHER_NODE",
] as const;
export type HoxClass = typeof hoxClasses[number];

export const projectSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  language: z.enum(projectLanguages),
  createdAt: z.number(),
  updatedAt: z.number(),
  description: z.string().optional(),
  hoxClass: z.enum(hoxClasses).optional(),
});

export type Project = z.infer<typeof projectSchema>;

export const insertProjectSchema = projectSchema.omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProject = z.infer<typeof insertProjectSchema>;

export const fileNodeSchema: z.ZodType<FileNode> = z.lazy(() =>
  z.object({
    name: z.string(),
    path: z.string(),
    type: z.enum(["file", "directory"]),
    children: z.array(fileNodeSchema).optional(),
  })
);

export interface FileNode {
  name: string;
  path: string;
  type: "file" | "directory";
  children?: FileNode[];
}

export const fileContentSchema = z.object({
  path: z.string(),
  content: z.string(),
  language: z.string(),
});

export type FileContent = z.infer<typeof fileContentSchema>;

export const processStateSchema = z.object({
  projectId: z.string(),
  status: z.enum(processStatuses),
  pid: z.number().optional(),
  startedAt: z.number().optional(),
  exitCode: z.number().optional(),
});

export type ProcessState = z.infer<typeof processStateSchema>;

export const consoleMessageSchema = z.object({
  type: z.enum(consoleMessageTypes),
  content: z.string(),
  timestamp: z.number(),
});

export type ConsoleMessage = z.infer<typeof consoleMessageSchema>;

export const aiRefactorRequestSchema = z.object({
  projectId: z.string(),
  filePath: z.string(),
  instruction: z.string().min(1),
  model: z.enum(aiModels),
  sessionId: z.string().optional(),
});

export type AIRefactorRequest = z.infer<typeof aiRefactorRequestSchema>;

export const exportConfigSchema = z.object({
  nodeType: z.string().min(1),
  hoxClass: z.enum(hoxClasses),
  purpose: z.string().min(1),
});

export type ExportConfig = z.infer<typeof exportConfigSchema>;

export const exportArtifactSchema = z.object({
  manifest: z.object({
    nodeType: z.string(),
    hoxClass: z.enum(hoxClasses),
    purpose: z.string(),
    version: z.string(),
    createdAt: z.number(),
  }),
  manifestHash: z.string(),
  codeBundleHash: z.string(),
  requestTemplate: z.record(z.unknown()),
});

export type ExportArtifact = z.infer<typeof exportArtifactSchema>;

export const HOX_CLASS_INFO: Record<HoxClass, { name: string; description: string }> = {
  SOMATIC_FORGE: { name: "Somatic Forge", description: "Development tools and forges" },
  MOTOR_SANDBOX: { name: "Motor Sandbox", description: "Execution engines (trading, motor control)" },
  SENSORY_NODE: { name: "Sensory Node", description: "Input processing (weather, market data)" },
  GOVERNANCE_NODE: { name: "Governance Node", description: "Constitutional governance" },
  MEMORY_NODE: { name: "Memory Node", description: "Memory and storage systems" },
  INFRASTRUCTURE_NODE: { name: "Infrastructure Node", description: "Network and protocol infrastructure" },
  TRADING_NODE: { name: "Trading Node", description: "Trading and financial operations" },
  WEATHER_NODE: { name: "Weather Node", description: "Weather and environmental data" },
};

export const LANGUAGE_INFO: Record<ProjectLanguage, { name: string; extension: string }> = {
  "node-ts": { name: "TypeScript (Node)", extension: "ts" },
  "node-js": { name: "JavaScript (Node)", extension: "js" },
  python: { name: "Python", extension: "py" },
  rust: { name: "Rust", extension: "rs" },
};

export const agentEventTypes = ["info", "action", "warning", "error", "success"] as const;
export type AgentEventType = typeof agentEventTypes[number];

export const agentEventSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  type: z.enum(agentEventTypes),
  message: z.string(),
  timestamp: z.string(),
});

export type AgentEvent = z.infer<typeof agentEventSchema>;

export const taskStatuses = ["pending", "in_progress", "completed", "failed"] as const;
export type TaskStatus = typeof taskStatuses[number];

export const agentTaskSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  title: z.string(),
  status: z.enum(taskStatuses),
  createdAt: z.number(),
  completedAt: z.number().optional(),
});

export type AgentTask = z.infer<typeof agentTaskSchema>;

export const checkpointSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  description: z.string(),
  createdAt: z.number(),
  filesChanged: z.number(),
});

export type Checkpoint = z.infer<typeof checkpointSchema>;

export const agentMessageRoles = ["user", "agent"] as const;
export type AgentMessageRole = typeof agentMessageRoles[number];

export const agentMessageSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  role: z.enum(agentMessageRoles),
  content: z.string(),
  timestamp: z.number(),
  actionsCount: z.number().optional(),
});

export type AgentMessage = z.infer<typeof agentMessageSchema>;

export const agentSessionSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  startedAt: z.number(),
  lastActiveAt: z.number(),
  status: z.enum(["active", "idle", "working"]),
  workDuration: z.number(),
});

export type AgentSession = z.infer<typeof agentSessionSchema>;

export const insertAgentMessageSchema = agentMessageSchema.omit({ id: true, timestamp: true });
export type InsertAgentMessage = z.infer<typeof insertAgentMessageSchema>;
