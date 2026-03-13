import type { Express } from "express";
import { type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertProjectSchema, aiRefactorRequestSchema, exportConfigSchema, fileContentSchema, insertAgentMessageSchema } from "@shared/schema";
import type { ConsoleMessage, ProcessState, ExportArtifact, AgentEvent, AgentEventType, AgentMessage } from "@shared/schema";
import { createHash, randomUUID } from "crypto";
import { z } from "zod";
import { runAgentStep } from "./agentBrain";
import { runAgentStepGPT } from "./agentBrain_gpt";
import { runAgentStepGemini } from "./agentBrain_gemini";
import { runAgentStepNova, getBrainStatus } from "./agentBrain_nova";
import { getBrainQueue } from "./oracle/brainQueue";
import { ROUTING_POLICIES, BRAIN_REGISTRY, type RoutingPolicy } from "./oracle/brainTypes";
import { NICS_CORE } from "./nics/NICS";
import { createOperation } from "./nics/runtimeExecutor";
import {
  getLibraryBriefing,
  searchLibrary,
  getLibraryMarketCategory,
  getLibraryCalendar,
  getLibraryHealth,
} from "./libraryClient";
import { executeOracleTool } from "./lib/oracleTools";
import { getPolicyEngine, initializePolicyEngine, type PolicyId, type PolicySeverity } from "./policy/OraclePolicyEngine";
import {
  createReviewForFlag,
  listReviews,
  listOpenReviews,
  listReviewsChronological,
  updateReviewStatus,
  getReviewStats,
  getJurisprudenceByFlag,
} from './policy/policyReviewStore';
import {
  initializeXT5CommandService,
  getXT5CommandService,
} from './xt5/XT5CommandService';
import { ExecutionTarget } from './xt5/xt5CommandTypes';
import { getGTESubscriber } from './lib/gteSubscriber';
import {
  queryGTEEvents,
  getCorrelationIds,
  getCausalityChain,
  getEventDensity,
  getGTEStats,
  compareEvents,
} from './gte/gteEmitter';
import { mapCategoryToFamily, extractCorrelationId } from './gte/gteTypes';
import phiCoreApi from './phi-core/api/state';
import oracleRouter from './novaoracle/cockpit/oracle-router';
import { createOracleTruthRouter } from './novaoracle/truth/api';

const AGENT_PROVIDER = process.env.AGENT_PROVIDER ?? "claude";

const projectClients = new Map<string, Set<WebSocket>>();
const runningProcesses = new Map<string, NodeJS.Timeout>();
const agentClients = new Set<WebSocket>();
const serverStartTime = Date.now();

function emitAgentEvent(sessionId: string, type: AgentEventType, message: string) {
  const event: AgentEvent = {
    id: randomUUID(),
    sessionId,
    type,
    message,
    timestamp: new Date().toISOString(),
  };
  
  const payload = JSON.stringify(event);
  
  for (const ws of agentClients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function broadcastToProject(projectId: string, message: unknown) {
  const clients = projectClients.get(projectId);
  if (!clients) return;
  
  const data = JSON.stringify(message);
  clients.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(data);
    }
  });
}

function sendLog(projectId: string, type: ConsoleMessage["type"], content: string) {
  const message: ConsoleMessage = { type, content, timestamp: Date.now() };
  broadcastToProject(projectId, { type: "log", message });
}

function sendProcessState(projectId: string, state: ProcessState) {
  broadcastToProject(projectId, { type: "processState", state });
}

const saveFileSchema = z.object({
  path: z.string().min(1),
  content: z.string(),
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  const wss = new WebSocketServer({ noServer: true });
  
  httpServer.on("upgrade", (request, socket, head) => {
    const url = request.url || "";
    
    if (url.startsWith("/ws/console/")) {
      const projectId = url.replace("/ws/console/", "").split("?")[0];
      
      wss.handleUpgrade(request, socket, head, (ws) => {
        if (!projectClients.has(projectId)) {
          projectClients.set(projectId, new Set());
        }
        projectClients.get(projectId)!.add(ws);
        
        ws.on("close", () => {
          const clients = projectClients.get(projectId);
          if (clients) {
            clients.delete(ws);
            if (clients.size === 0) {
              projectClients.delete(projectId);
            }
          }
        });
        
        ws.on("error", (err) => {
          console.error("WebSocket error:", err);
          const clients = projectClients.get(projectId);
          if (clients) {
            clients.delete(ws);
          }
        });
        
        storage.getProcessState(projectId).then((state) => {
          if (state && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "processState", state }));
          }
        });
      });
    } else if (url === "/ws/agent") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        agentClients.add(ws);
        
        ws.on("close", () => {
          agentClients.delete(ws);
        });
        
        ws.on("error", () => {
          agentClients.delete(ws);
        });
      });
    }
  });
  
  // Health endpoint for mesh registration
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      nodeId: process.env.NODE_ID ?? "NOVA_ORACLE",
      nodeName: "NovaOracle Somatic Forge",
      nodeType: process.env.NODE_TYPE ?? "brain-router",
      runtimeMode: process.env.NODE_ENV ?? "development",
      baseURL: process.env.PUBLIC_BASE_URL
        ?? process.env.REPLIT_DEPLOYMENT_URL
        ?? process.env.REPLIT_DEV_DOMAIN
        ?? "unknown",
      ring: 1,
      lineage: "INTELLIGENCE",
      uptimeMs: Date.now() - serverStartTime,
      ts: Date.now(),
    });
  });
  
  // Phi-Core Observatory API
  app.use('/api/phi-core', phiCoreApi);
  
  // NovaOracle Cockpit API
  app.use('/api/novaoracle', oracleRouter);
  
  // NovaOracle Truth Export Layer
  app.use('/api/oracle', createOracleTruthRouter());
  
  app.get("/api/projects", async (_req, res) => {
    try {
      const projects = await storage.getProjects();
      res.json(projects);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.post("/api/projects", async (req, res) => {
    try {
      const parsed = insertProjectSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      const operation = createOperation('PROJECT_CREATE', 'FORGE', parsed.data as Record<string, unknown>);
      const result = await NICS_CORE.submitOperation(operation);
      
      if (!result.success) {
        return res.status(403).json({ error: result.error || 'Operation rejected by NICS' });
      }
      
      res.status(201).json(result.data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.get("/api/projects/:id", async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.json(project);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.get("/api/projects/:id/files", async (req, res) => {
    try {
      const projectId = req.params.id;
      const filePath = req.query.path as string | undefined;
      
      if (filePath) {
        const content = await storage.getFileContent(projectId, filePath);
        if (!content) {
          return res.status(404).json({ error: "File not found" });
        }
        res.json(content);
      } else {
        const tree = await storage.getFileTree(projectId);
        if (!tree) {
          return res.status(404).json({ error: "Project not found" });
        }
        res.json(tree);
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.put("/api/projects/:id/files", async (req, res) => {
    try {
      const projectId = req.params.id;
      
      const parsed = saveFileSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "path (string) and content (string) are required" });
      }
      
      const { path, content } = parsed.data;
      
      const operation = createOperation('FILE_WRITE', 'FORGE', { projectId, path, content });
      const result = await NICS_CORE.submitOperation(operation);
      
      if (!result.success) {
        return res.status(403).json({ error: result.error || 'File write rejected by NICS' });
      }
      
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.post("/api/projects/:id/run", async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      if (runningProcesses.has(projectId)) {
        return res.status(400).json({ error: "Process already running" });
      }
      
      const state: ProcessState = {
        projectId,
        status: "running",
        pid: Math.floor(Math.random() * 90000) + 10000,
        startedAt: Date.now(),
      };
      
      const stateOp = createOperation('PROCESS_STATE_SET', 'FORGE', { projectId, state });
      const stateResult = await NICS_CORE.submitOperation(stateOp);
      
      if (!stateResult.success) {
        return res.status(403).json({ error: stateResult.error || 'Process start rejected by NICS' });
      }
      
      sendProcessState(projectId, state);
      
      sendLog(projectId, "system", `Starting ${project.name}...`);
      sendLog(projectId, "stdout", `[${project.language}] Initializing project environment`);
      
      let tick = 0;
      const interval = setInterval(() => {
        tick++;
        
        if (tick === 1) {
          sendLog(projectId, "stdout", "Dependencies loaded successfully");
        } else if (tick === 2) {
          sendLog(projectId, "stdout", "Starting main process...");
          sendLog(projectId, "system", `Process running on PID ${state.pid}`);
        } else {
          const messages = [
            "Processing data batch...",
            `Heartbeat: ${Date.now()}`,
            "Waiting for incoming connections...",
            "Health check passed",
            `Memory usage: ${Math.floor(Math.random() * 100) + 50}MB`,
          ];
          const msg = messages[Math.floor(Math.random() * messages.length)];
          sendLog(projectId, "stdout", msg);
        }
      }, 3000);
      
      runningProcesses.set(projectId, interval);
      
      res.json({ success: true, pid: state.pid });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.post("/api/projects/:id/stop", async (req, res) => {
    try {
      const projectId = req.params.id;
      
      const interval = runningProcesses.get(projectId);
      if (interval) {
        clearInterval(interval);
        runningProcesses.delete(projectId);
      }
      
      const state: ProcessState = {
        projectId,
        status: "stopped",
        exitCode: 0,
      };
      
      const stateOp = createOperation('PROCESS_STATE_SET', 'FORGE', { projectId, state });
      const stateResult = await NICS_CORE.submitOperation(stateOp);
      
      if (!stateResult.success) {
        return res.status(403).json({ error: stateResult.error || 'Process stop rejected by NICS' });
      }
      
      sendProcessState(projectId, state);
      sendLog(projectId, "system", "Process stopped");
      
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.post("/api/projects/:id/export", async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      const parsed = exportConfigSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      const config = parsed.data;
      const tree = await storage.getFileTree(projectId);
      
      const manifest = {
        nodeType: config.nodeType,
        hoxClass: config.hoxClass,
        purpose: config.purpose,
        version: "1.0.0",
        createdAt: Date.now(),
      };
      
      const manifestJson = JSON.stringify(manifest);
      const manifestHash = createHash("sha256").update(manifestJson).digest("hex").slice(0, 16);
      const codeBundleHash = createHash("sha256").update(JSON.stringify(tree)).digest("hex").slice(0, 16);
      
      const artifact: ExportArtifact = {
        manifest,
        manifestHash,
        codeBundleHash,
        requestTemplate: {
          endpoint: `/genesis/nodes/${config.nodeType.toLowerCase().replace(/\s+/g, "-")}`,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Genesis-Node-Type": config.nodeType,
            "X-Genesis-HOX-Class": config.hoxClass,
          },
          body: {
            manifest: manifestHash,
            bundle: codeBundleHash,
          },
        },
      };
      
      const nextSteps = [
        "1. Review the generated manifest for accuracy",
        "2. Run bundle integrity verification",
        "3. Submit to Genesis coordinator for deployment",
        "4. Monitor deployment status in Genesis dashboard",
      ];
      
      res.json({ artifact, nextSteps });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.post("/api/ai/refactor", async (req, res) => {
    try {
      const parsed = aiRefactorRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      const { projectId, filePath, instruction, model, sessionId } = parsed.data;
      const sid = sessionId || randomUUID();
      
      emitAgentEvent(sid, "info", `Starting AI refactor session`);
      emitAgentEvent(sid, "action", `Opened ${filePath}`);
      
      const fileData = await storage.getFileContent(projectId, filePath);
      if (!fileData) {
        emitAgentEvent(sid, "error", `File not found: ${filePath}`);
        return res.status(404).json({ error: "File not found" });
      }
      
      emitAgentEvent(sid, "info", `Loaded file content (${fileData.content.length} chars)`);
      
      const systemPrompt = `You are an expert code refactoring assistant. You will be given code and an instruction to modify it. 
Return ONLY the modified code without any explanation, markdown formatting, or code blocks. 
Just the raw code that should replace the original file content.`;
      
      const userPrompt = `Here is the current code:

${fileData.content}

Instruction: ${instruction}

Return only the modified code:`;
      
      let updatedContent: string;
      
      const modelNames: Record<string, string> = {
        claude: "Claude (Anthropic)",
        gpt5: "GPT-4o (OpenAI)",
        gemini: "Gemini 2.0 Flash (Google)",
      };
      
      emitAgentEvent(sid, "action", `Calling ${modelNames[model] || model}...`);
      emitAgentEvent(sid, "info", `Instruction: "${instruction.slice(0, 50)}${instruction.length > 50 ? "..." : ""}"`);
      
      if (model === "claude") {
        const anthropicApiKey = process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY;
        if (!anthropicApiKey) {
          emitAgentEvent(sid, "error", "Claude API key not configured");
          return res.status(500).json({ error: "Claude API key not configured" });
        }
        
        const Anthropic = (await import("@anthropic-ai/sdk")).default;
        const anthropic = new Anthropic({ apiKey: anthropicApiKey });
        
        const response = await anthropic.messages.create({
          model: "claude-sonnet-4-20250514",
          max_tokens: 8192,
          system: systemPrompt,
          messages: [{ role: "user", content: userPrompt }],
        });
        
        const textBlock = response.content.find((b) => b.type === "text");
        updatedContent = textBlock ? textBlock.text : fileData.content;
        
        emitAgentEvent(sid, "info", `Received response from Claude`);
        
      } else if (model === "gpt5") {
        const openaiApiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
        if (!openaiApiKey) {
          emitAgentEvent(sid, "error", "OpenAI API key not configured");
          return res.status(500).json({ error: "OpenAI API key not configured" });
        }
        
        const OpenAI = (await import("openai")).default;
        const openai = new OpenAI({ apiKey: openaiApiKey });
        
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          max_tokens: 8192,
        });
        
        updatedContent = response.choices[0]?.message?.content || fileData.content;
        
        emitAgentEvent(sid, "info", `Received response from GPT-4o`);
        
      } else if (model === "gemini") {
        const geminiApiKey = process.env.AI_INTEGRATIONS_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
        if (!geminiApiKey) {
          emitAgentEvent(sid, "error", "Gemini API key not configured");
          return res.status(500).json({ error: "Gemini API key not configured" });
        }
        
        const { GoogleGenAI } = await import("@google/genai");
        const genai = new GoogleGenAI({ apiKey: geminiApiKey });
        
        const response = await genai.models.generateContent({
          model: "gemini-2.0-flash",
          contents: `${systemPrompt}\n\n${userPrompt}`,
        });
        
        updatedContent = response.text || fileData.content;
        
        emitAgentEvent(sid, "info", `Received response from Gemini`);
        
      } else {
        emitAgentEvent(sid, "error", `Unknown model: ${model}`);
        return res.status(400).json({ error: "Unknown model" });
      }
      
      if (updatedContent) {
        updatedContent = updatedContent
          .replace(/^```[\w]*\n?/, "")
          .replace(/\n?```$/, "")
          .trim();
      }
      
      emitAgentEvent(sid, "action", `Processing response...`);
      emitAgentEvent(sid, "success", `Applied changes to ${filePath}`);
      
      res.json({ updatedContent, sessionId: sid });
    } catch (err: any) {
      console.error("AI refactor error:", err);
      res.status(500).json({ error: err.message || "AI refactoring failed" });
    }
  });
  
  app.get("/api/agent/session/:projectId", async (req, res) => {
    try {
      const projectId = req.params.projectId;
      const sessionData = await storage.getAgentSession(projectId);
      
      if (!sessionData) {
        return res.status(404).json({ error: "No agent session found for this project" });
      }
      
      res.json(sessionData);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.post("/api/agent/messages", async (req, res) => {
    try {
      const parsed = insertAgentMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      const operation = createOperation('AGENT_MESSAGE_ADD', 'FORGE', parsed.data as Record<string, unknown>);
      const result = await NICS_CORE.submitOperation(operation);
      
      if (!result.success) {
        return res.status(403).json({ error: result.error || 'Message rejected by NICS' });
      }
      
      res.status(201).json(result.data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.post("/api/agent/checkpoints/:id/rollback", async (req, res) => {
    try {
      const checkpointId = req.params.id;
      
      const operation = createOperation('CHECKPOINT_ROLLBACK', 'FORGE', { checkpointId });
      const result = await NICS_CORE.submitOperation(operation);
      
      if (!result.success) {
        return res.status(403).json({ error: result.error || 'Rollback rejected by NICS' });
      }
      
      const rollbackResult = result.data as { success: boolean };
      if (!rollbackResult?.success) {
        return res.status(404).json({ error: "Checkpoint not found" });
      }
      
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  const agentMessageSchema = z.object({
    projectId: z.string().min(1),
    content: z.string().min(1),
  });
  
  app.post("/api/agent/message", async (req, res) => {
    try {
      const parsed = agentMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      const { projectId, content } = parsed.data;
      
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      let sessionData = await storage.getAgentSession(projectId);
      let sessionId: string;
      
      if (sessionData) {
        sessionId = sessionData.session.id;
      } else {
        // Route session creation through NICS
        const sessionOp = createOperation('AGENT_SESSION_CREATE', 'FORGE', { projectId });
        const sessionResult = await NICS_CORE.submitOperation(sessionOp);
        
        if (!sessionResult.success) {
          return res.status(403).json({ error: sessionResult.error || 'Session creation rejected by NICS' });
        }
        
        const resultData = sessionResult.data as { sessionId: string };
        sessionId = resultData.sessionId;
        sessionData = await storage.getAgentSession(projectId);
      }
      
      const providerNames: Record<string, string> = {
        gpt: "GPT-5",
        gemini: "Gemini",
        nova: "NovaOracle (The Crown)",
        claude: "Claude",
      };
      emitAgentEvent(sessionId, "info", `Processing your request with ${providerNames[AGENT_PROVIDER] || "Claude"}...`);
      
      let result;
      switch (AGENT_PROVIDER) {
        case "gpt":
          result = await runAgentStepGPT(projectId, sessionId, content);
          break;
        case "gemini":
          result = await runAgentStepGemini(projectId, sessionId, content);
          break;
        case "nova":
          console.log("[Routes] 👑 Routing to NovaOracle...");
          result = await runAgentStepNova(projectId, sessionId, content);
          break;
        case "claude":
        default:
          result = await runAgentStep(projectId, sessionId, content);
          break;
      }
      
      for (const msg of result.messages) {
        // Route message addition through NICS
        const msgOp = createOperation('AGENT_MESSAGE_ADD', 'FORGE', {
          sessionId: msg.sessionId,
          role: msg.role,
          content: msg.content,
          actionsCount: msg.actionsCount,
        });
        const msgResult = await NICS_CORE.submitOperation(msgOp);
        
        if (!msgResult.success) {
          return res.status(403).json({ error: msgResult.error || 'Message rejected by NICS' });
        }
      }
      
      if (result.toolsUsed.length > 0) {
        emitAgentEvent(sessionId, "action", `Used tools: ${result.toolsUsed.join(", ")}`);
      }
      
      emitAgentEvent(sessionId, "success", "Task completed");
      
      const updatedSession = await storage.getAgentSession(projectId);
      
      res.json({
        success: true,
        response: result.assistantResponse,
        toolsUsed: result.toolsUsed,
        session: updatedSession,
      });
    } catch (err: any) {
      console.error("Agent message error:", err);
      res.status(500).json({ error: err.message || "Failed to process message" });
    }
  });

  // ============================================================================
  // ORACLE ⇄ LIBRARY BRIDGE ENDPOINTS
  // ============================================================================
  //
  // These endpoints are consumed by the frontend and internally proxy to the
  // NovaLibrary service. No client ever sees the Library URL or token.

  app.get("/api/oracle/library/briefing", async (req, res) => {
    const result = await getLibraryBriefing();

    if (!result.ok) {
      const status = result.status && typeof result.status === "number" ? result.status : 503;
      return res.status(status).json({
        ok: false,
        source: "NovaLibrary",
        error: result.error,
        message: result.message,
      });
    }

    return res.json({
      ok: true,
      source: "NovaLibrary",
      briefing: result.data,
    });
  });

  app.get("/api/oracle/library/search", async (req, res) => {
    const q = (req.query.q as string) || "";

    if (!q.trim()) {
      return res.status(400).json({
        ok: false,
        error: "MISSING_QUERY",
        message: "Query parameter 'q' is required.",
      });
    }

    const result = await searchLibrary(q);

    if (!result.ok) {
      const status = result.status && typeof result.status === "number" ? result.status : 503;
      return res.status(status).json({
        ok: false,
        source: "NovaLibrary",
        error: result.error,
        message: result.message,
      });
    }

    return res.json({
      ok: true,
      source: "NovaLibrary",
      query: q,
      results: result.data,
    });
  });

  app.get("/api/oracle/library/market", async (req, res) => {
    const result = await getLibraryMarketCategory();

    if (!result.ok) {
      const status = result.status && typeof result.status === "number" ? result.status : 503;
      return res.status(status).json({
        ok: false,
        source: "NovaLibrary",
        error: result.error,
        message: result.message,
      });
    }

    return res.json({
      ok: true,
      source: "NovaLibrary",
      category: "MARKET",
      entries: result.data,
    });
  });

  app.get("/api/oracle/library/calendar", async (req, res) => {
    const result = await getLibraryCalendar();

    if (!result.ok) {
      const status = result.status && typeof result.status === "number" ? result.status : 503;
      return res.status(status).json({
        ok: false,
        source: "NovaLibrary",
        error: result.error,
        message: result.message,
      });
    }

    return res.json({
      ok: true,
      source: "NovaLibrary",
      entries: result.data,
    });
  });

  app.get("/api/oracle/library/health", async (req, res) => {
    const result = await getLibraryHealth();

    if (!result.ok) {
      const status = result.status && typeof result.status === "number" ? result.status : 503;
      return res.status(status).json({
        ok: false,
        source: "NovaLibrary",
        error: result.error,
        message: result.message,
      });
    }

    return res.json({
      ok: true,
      source: "NovaLibrary",
      health: result.data,
    });
  });

  app.post("/api/oracle/tool", async (req, res) => {
    const { tool, input } = req.body;

    if (!tool || typeof tool !== "string") {
      return res.status(400).json({
        ok: false,
        error: "MISSING_TOOL",
        message: "Tool name is required",
      });
    }

    try {
      const result = await executeOracleTool(tool, input || {});
      const parsed = JSON.parse(result);
      return res.json(parsed);
    } catch (error) {
      console.error("[Oracle] Tool execution error:", error);
      return res.status(500).json({
        ok: false,
        error: "TOOL_EXECUTION_ERROR",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // ===========================================================================
  // ORACLE POLICY ENGINE ROUTES
  // ===========================================================================

  initializePolicyEngine();
  console.log("[Oracle] Policy Engine initialized");

  app.get("/api/oracle/policy/flags", (req, res) => {
    const engine = getPolicyEngine();
    const limit = parseInt(req.query.limit as string) || 50;
    const flags = engine.getRecentFlags(limit);

    return res.json({
      ok: true,
      source: "PolicyEngine",
      count: flags.length,
      flags,
    });
  });

  app.get("/api/oracle/policy/stats", (req, res) => {
    const engine = getPolicyEngine();
    const stats = engine.getStats();

    return res.json({
      ok: true,
      source: "PolicyEngine",
      stats,
    });
  });

  app.get("/api/oracle/policy/flags/:policyId", (req, res) => {
    const engine = getPolicyEngine();
    const policyId = req.params.policyId as PolicyId;
    const limit = parseInt(req.query.limit as string) || 20;
    const flags = engine.getFlagsByPolicy(policyId, limit);

    return res.json({
      ok: true,
      source: "PolicyEngine",
      policyId,
      count: flags.length,
      flags,
    });
  });

  app.get("/api/oracle/policy/critical", (req, res) => {
    const engine = getPolicyEngine();
    const flags = engine.getCriticalFlags();

    return res.json({
      ok: true,
      source: "PolicyEngine",
      count: flags.length,
      flags,
    });
  });

  app.get("/api/oracle/policy/config", (req, res) => {
    const engine = getPolicyEngine();
    const config = engine.getConfig();

    return res.json({
      ok: true,
      source: "PolicyEngine",
      config,
    });
  });

  // ============================================================================
  // ORACLE POLICY REVIEW ENDPOINTS (HUMAN UX ONLY)
  // These endpoints are UX helpers only. They do NOT affect flag raising/clearing.
  // ============================================================================

  app.get("/api/oracle/policy/flags-with-review", (req, res) => {
    const engine = getPolicyEngine();
    const flags = engine.getActiveFlags();
    const allReviews = listReviews(500);

    const enriched = flags.map(flag => {
      const related = allReviews.filter(r => r.flagId === flag.id);
      return {
        flag,
        reviews: related,
      };
    });

    return res.json({
      ok: true,
      source: "PolicyEngine",
      count: enriched.length,
      items: enriched,
    });
  });

  app.get("/api/oracle/policy/reviews", (req, res) => {
    const onlyOpen = req.query.open === 'true';
    const items = onlyOpen ? listOpenReviews(200) : listReviews(200);

    return res.json({
      ok: true,
      source: "PolicyReview",
      stats: getReviewStats(),
      items,
    });
  });

  app.post("/api/oracle/policy/reviews", (req, res) => {
    const { flagId, reviewer, notes, category } = req.body || {};
    if (!flagId) {
      return res.status(400).json({
        ok: false,
        error: "MISSING_FLAG_ID",
        message: "flagId is required",
      });
    }

    const engine = getPolicyEngine();
    const flag = engine.getActiveFlags().find(f => f.id === flagId);
    if (!flag) {
      return res.status(404).json({
        ok: false,
        error: "FLAG_NOT_FOUND",
        message: `No active flag with id ${flagId}`,
      });
    }

    const review = createReviewForFlag(flag, reviewer, notes, category);
    return res.json({
      ok: true,
      review,
    });
  });

  app.post("/api/oracle/policy/reviews/:id/status", (req, res) => {
    const { id } = req.params;
    const { status, reviewer, notes, category } = req.body || {};

    if (!status || !['OPEN', 'ACKED', 'DISMISSED'].includes(status)) {
      return res.status(400).json({
        ok: false,
        error: "INVALID_STATUS",
        message: "status must be one of: OPEN, ACKED, DISMISSED",
      });
    }

    const updated = updateReviewStatus(id, status as 'OPEN' | 'ACKED' | 'DISMISSED', reviewer, notes, category);
    if (!updated) {
      return res.status(404).json({
        ok: false,
        error: "REVIEW_NOT_FOUND",
        message: `No review with id ${id}`,
      });
    }

    return res.json({
      ok: true,
      review: updated,
    });
  });

  // Aggregated human interpretation of flags (read-only analytics)
  app.get("/api/oracle/policy/review-insights", (req, res) => {
    const stats = getReviewStats();
    const jurisprudence = getJurisprudenceByFlag();

    return res.json({
      ok: true,
      source: "PolicyReviewAnalytics",
      stats,
      jurisprudence,
    });
  });

  // Chronological review ledger (most recent first) - for incident reviews and audits
  app.get("/api/oracle/policy/reviews/chronological", (req, res) => {
    const limit = parseInt(req.query.limit as string) || 1000;
    const items = listReviewsChronological(limit);
    
    return res.json({
      ok: true,
      source: "PolicyReviewChronology",
      count: items.length,
      items,
    });
  });

  // ===========================================================================
  // NOVA ORACLE MULTI-BRAIN ROUTING ENDPOINTS
  // ===========================================================================

  // Get current routing policy and available policies
  app.get("/api/oracle/routing/policy", (req, res) => {
    const currentPolicy = (process.env.ORACLE_ROUTING_POLICY as RoutingPolicy) || 'CLOUD_ONLY';
    return res.json({
      ok: true,
      currentPolicy,
      availablePolicies: Object.keys(ROUTING_POLICIES),
      policyDetails: ROUTING_POLICIES,
    });
  });

  // Set routing policy
  app.post("/api/oracle/routing/policy", (req, res) => {
    const { policy } = req.body;
    if (!ROUTING_POLICIES[policy as RoutingPolicy]) {
      return res.status(400).json({ 
        ok: false, 
        error: 'Invalid policy',
        validPolicies: Object.keys(ROUTING_POLICIES),
      });
    }
    
    process.env.ORACLE_ROUTING_POLICY = policy;
    console.log(`[ORACLE] Routing policy changed to: ${policy}`);
    
    return res.json({ 
      ok: true, 
      policy,
      config: ROUTING_POLICIES[policy as RoutingPolicy],
    });
  });

  // Brain queue status
  app.get("/api/oracle/queue", (req, res) => {
    const queue = getBrainQueue();
    return res.json({
      ok: true,
      status: queue.getStatus(),
    });
  });

  // Available brains and their status
  app.get("/api/oracle/brains", async (req, res) => {
    try {
      const status = await getBrainStatus();
      const queue = getBrainQueue();
      
      return res.json({
        ok: true,
        ...status,
        queueStatus: queue.getStatus(),
        registry: BRAIN_REGISTRY,
        currentPolicy: process.env.ORACLE_ROUTING_POLICY || 'CLOUD_ONLY',
      });
    } catch (error) {
      return res.status(500).json({ ok: false, error: 'Brain status check failed' });
    }
  });

  // Enhanced Oracle status
  app.get("/api/oracle/status", async (req, res) => {
    const brainStatus = await getBrainStatus();
    const queue = getBrainQueue();
    const currentPolicy = (process.env.ORACLE_ROUTING_POLICY as RoutingPolicy) || 'CLOUD_ONLY';
    
    return res.json({
      ok: true,
      oracle: 'NovaOracle',
      version: 'NCOS-V1.0-SOVEREIGN',
      status: 'ACTIVE',
      capabilities: ['query_library', 'query_xi', 'query_gte', 'run_dma', 'draft_xt5_command'],
      constraints: ['P-6', 'I-12', 'I-13', 'I-14', 'I-15'],
      routing: {
        currentPolicy,
        policyConfig: ROUTING_POLICIES[currentPolicy],
        availablePolicies: Object.keys(ROUTING_POLICIES),
      },
      brains: {
        available: brainStatus.availableBrains.filter(b => b.available).map(b => b.brain),
        recommended: brainStatus.recommendedBrain,
        ollamaRunning: brainStatus.ollamaRunning,
      },
      queue: queue.getStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  // Direct chat with Oracle (standalone endpoint)
  app.post("/api/oracle/chat", async (req, res) => {
    try {
      const { message, projectId, policyOverride } = req.body;
      
      if (!message) {
        return res.status(400).json({ ok: false, error: 'Message required' });
      }
      
      const sessionId = `oracle_${Date.now()}_${randomUUID().slice(0, 8)}`;
      const pid = projectId || 'default';
      
      const result = await runAgentStepNova(pid, sessionId, message, { policyOverride });
      
      return res.json({
        ok: true,
        sessionId,
        response: result.assistantResponse,
        toolsUsed: result.toolsUsed,
        brain: result.brain,
      });
    } catch (error) {
      console.error('[ORACLE] Chat error:', error);
      return res.status(500).json({ ok: false, error: 'Oracle chat failed' });
    }
  });

  // ===========================================================================
  // XT5 COMMAND TERMINAL ROUTES (P-6 ENFORCEMENT)
  // ===========================================================================

  initializeXT5CommandService();
  console.log('[STARTUP] XT5 Command Service initialized - P-6 enforcement active');

  app.get("/api/xt5/commands/pending", (req, res) => {
    const service = getXT5CommandService();
    const commands = service.getPendingCommands();
    
    return res.json({
      ok: true,
      source: "XT5CommandService",
      count: commands.length,
      commands,
    });
  });

  app.get("/api/xt5/commands/drafts", (req, res) => {
    const service = getXT5CommandService();
    const commands = service.getDraftCommands();
    
    return res.json({
      ok: true,
      source: "XT5CommandService",
      count: commands.length,
      commands,
    });
  });

  app.get("/api/xt5/commands/history", (req, res) => {
    const service = getXT5CommandService();
    const limit = parseInt(req.query.limit as string) || 50;
    const commands = service.getCommandHistory(limit);
    
    return res.json({
      ok: true,
      source: "XT5CommandService",
      count: commands.length,
      commands,
    });
  });

  app.get("/api/xt5/commands/stats", (req, res) => {
    const service = getXT5CommandService();
    const stats = service.getStats();
    const config = service.getConfig();
    
    return res.json({
      ok: true,
      source: "XT5CommandService",
      stats,
      config,
    });
  });

  app.get("/api/xt5/commands/:commandId", (req, res) => {
    const service = getXT5CommandService();
    const command = service.getCommand(req.params.commandId);
    
    if (!command) {
      return res.status(404).json({
        ok: false,
        error: "COMMAND_NOT_FOUND",
        message: `No command with id ${req.params.commandId}`,
      });
    }
    
    return res.json({
      ok: true,
      command,
    });
  });

  app.post("/api/xt5/commands/:commandId/sign", (req, res) => {
    const service = getXT5CommandService();
    const { humanId, token, method } = req.body || {};
    
    if (!humanId || !token) {
      return res.status(400).json({
        ok: false,
        error: "MISSING_SIGNATURE_DATA",
        message: "humanId and token are required for P-6 compliance",
      });
    }
    
    const result = service.signCommand(
      req.params.commandId,
      humanId,
      token,
      method || '2FA_TOTP'
    );
    
    if (!result.success) {
      return res.status(400).json({
        ok: false,
        error: "SIGN_FAILED",
        message: result.error,
      });
    }
    
    return res.json({
      ok: true,
      message: "Command signed - P-6 compliance achieved",
      command: result.command,
    });
  });

  app.post("/api/xt5/commands/:commandId/execute", async (req, res) => {
    const service = getXT5CommandService();
    const result = await service.executeCommand(req.params.commandId);
    
    if (!result.success) {
      const statusCode = result.blockedReason?.startsWith('P6') ? 403 : 400;
      return res.status(statusCode).json({
        ok: false,
        error: result.blockedReason || "EXECUTION_FAILED",
        message: result.error || `Blocked: ${result.blockedReason}`,
        command: result.command,
      });
    }
    
    return res.json({
      ok: true,
      message: "Command executed successfully",
      command: result.command,
    });
  });

  app.post("/api/xt5/commands/draft", (req, res) => {
    const service = getXT5CommandService();
    const { target, description, payload, oracleBriefingId, syntheticTrustScore, dmaContext } = req.body || {};
    
    if (!target || !description || !dmaContext) {
      return res.status(400).json({
        ok: false,
        error: "MISSING_COMMAND_DATA",
        message: "target, description, and dmaContext are required",
      });
    }
    
    if (!Object.values(ExecutionTarget).includes(target)) {
      return res.status(400).json({
        ok: false,
        error: "INVALID_TARGET",
        message: `target must be one of: ${Object.values(ExecutionTarget).join(', ')}`,
      });
    }
    
    const command = service.createDraftCommand({
      target,
      description,
      payload: payload || {},
      oracleBriefingId: oracleBriefingId || `manual-${Date.now()}`,
      syntheticTrustScore: syntheticTrustScore ?? 0.5,
      dmaContext,
    });
    
    return res.json({
      ok: true,
      message: "Draft command created - awaiting human signature",
      command,
    });
  });

  // ===========================================================================
  // GTE COMMAND TIMELINE ROUTES (FORENSIC, READ-ONLY)
  // ===========================================================================

  app.get("/api/gte/xt5/command/:commandId", (req, res) => {
    const gte = getGTESubscriber();
    const commandId = req.params.commandId;
    
    const events = gte.queryCommandTimeline(commandId);
    
    const enrichedTimeline = events.map(e => ({
      type: e.eventType,
      timestamp: e.isoTimestamp,
      timestampMs: e.timestamp,
      source: e.source,
      severity: e.severity,
      data: e.payload,
      gteHash: e.eventId,
    }));
    
    return res.json({
      ok: true,
      source: "GovernanceTraceEngine",
      commandId,
      eventCount: enrichedTimeline.length,
      timeline: enrichedTimeline,
    });
  });

  // ===========================================================================
  // CONSTITUTIONAL FORENSICS API (READ-ONLY)
  // ===========================================================================

  // A. Unified Timeline - chronological event feed
  app.get("/api/forensics/timeline", (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 200;
      const gte = getGTESubscriber();
      const result = gte.query({ limit, timeframe: 'last_day' });

      return res.json({
        ok: true,
        source: "ConstitutionalForensics",
        count: result.traces.length,
        timeline: result.traces.map(e => ({
          eventId: e.eventId,
          family: mapCategoryToFamily(e.category),
          type: e.eventType,
          timestamp: e.isoTimestamp,
          epoch: e.timestamp,
          node: e.source,
          role: e.sourceRole,
          correlationId: extractCorrelationId(e.payload),
          payload: e.payload,
        })),
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Timeline query failed' });
    }
  });

  // B. GTE Query Language (GQL) - flexible event query
  app.post("/api/forensics/query", (req, res) => {
    try {
      const {
        families,
        types,
        nodeIds,
        correlationId,
        after,
        before,
        limit = 100,
        offset = 0,
      } = req.body;

      const events = queryGTEEvents({
        families,
        types,
        nodeIds,
        correlationId,
        after,
        before,
        limit,
        offset,
      });

      return res.json({
        ok: true,
        source: "GTEQueryLanguage",
        query: req.body,
        returned: events.length,
        events,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Query execution failed' });
    }
  });

  // C. Causality chain by correlationId
  app.get("/api/forensics/causality/:correlationId", (req, res) => {
    try {
      const chain = getCausalityChain(req.params.correlationId);
      
      return res.json({
        ok: true,
        source: "CausalityTracer",
        correlationId: req.params.correlationId,
        eventCount: chain.length,
        chain,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Causality query failed' });
    }
  });

  // D. Available correlation IDs
  app.get("/api/forensics/correlations", (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const ids = getCorrelationIds(limit);
      
      return res.json({
        ok: true,
        source: "CorrelationRegistry",
        count: ids.length,
        correlationIds: ids,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Correlation query failed' });
    }
  });

  // E. Event density for heatmap
  app.get("/api/forensics/density", (req, res) => {
    try {
      const windowMs = parseInt(req.query.windowMs as string) || 60000;
      const windowCount = parseInt(req.query.windowCount as string) || 60;
      
      const density = getEventDensity(windowMs, windowCount);
      
      return res.json({
        ok: true,
        source: "CrisisHeatmap",
        windowMs,
        windowCount,
        density,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Density query failed' });
    }
  });

  // F. GTE stats summary
  app.get("/api/forensics/stats", (req, res) => {
    try {
      const stats = getGTEStats();
      
      return res.json({
        ok: true,
        source: "GTEStats",
        stats,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Stats query failed' });
    }
  });

  // G. Event comparison (diff viewer)
  app.post("/api/forensics/compare", (req, res) => {
    try {
      const { eventIdA, eventIdB } = req.body || {};
      
      if (!eventIdA || !eventIdB) {
        return res.status(400).json({
          ok: false,
          error: "MISSING_EVENT_IDS",
          message: "eventIdA and eventIdB are required",
        });
      }
      
      const result = compareEvents(eventIdA, eventIdB);
      
      return res.json({
        ok: true,
        source: "DiffViewer",
        ...result,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Compare failed' });
    }
  });
  
  return httpServer;
}
