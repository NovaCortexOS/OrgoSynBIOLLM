import type { Project, InsertProject, FileNode, FileContent, ProcessState, AgentSession, AgentTask, Checkpoint, AgentMessage, InsertAgentMessage } from "@shared/schema";
import { LANGUAGE_INFO } from "@shared/schema";
import { randomUUID } from "crypto";
import * as path from "path";

export interface AgentSessionData {
  session: AgentSession;
  tasks: AgentTask[];
  checkpoints: Checkpoint[];
  messages: AgentMessage[];
}

export interface IStorage {
  getProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  createProject(data: InsertProject): Promise<Project>;
  updateProject(id: string, data: Partial<InsertProject>): Promise<Project | undefined>;
  deleteProject(id: string): Promise<boolean>;
  
  getFileTree(projectId: string): Promise<FileNode | undefined>;
  getFileContent(projectId: string, filePath: string): Promise<FileContent | undefined>;
  saveFileContent(projectId: string, filePath: string, content: string): Promise<boolean>;
  
  getProcessState(projectId: string): Promise<ProcessState | undefined>;
  setProcessState(projectId: string, state: ProcessState): Promise<void>;
  
  getAgentSession(projectId: string): Promise<AgentSessionData | undefined>;
  createAgentSession(projectId: string): Promise<string>;
  addAgentMessage(message: InsertAgentMessage): Promise<AgentMessage>;
  rollbackToCheckpoint(checkpointId: string): Promise<boolean>;
}

export class MemStorage implements IStorage {
  private projects: Map<string, Project>;
  private projectFiles: Map<string, Map<string, string>>;
  private processStates: Map<string, ProcessState>;
  private agentSessions: Map<string, AgentSession>;
  private agentTasks: Map<string, AgentTask[]>;
  private checkpoints: Map<string, Checkpoint[]>;
  private agentMessages: Map<string, AgentMessage[]>;

  /**
   * INVARIANT:
   * This store MUST NEVER fabricate data.
   * No mocks, no simulation, no seeded state.
   * Empty data means empty UI.
   * Violations are bugs.
   */
  constructor() {
    this.projects = new Map();
    this.projectFiles = new Map();
    this.processStates = new Map();
    this.agentSessions = new Map();
    this.agentTasks = new Map();
    this.checkpoints = new Map();
    this.agentMessages = new Map();
  }

  async getProjects(): Promise<Project[]> {
    return Array.from(this.projects.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getProject(id: string): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async createProject(data: InsertProject): Promise<Project> {
    const id = randomUUID();
    const now = Date.now();
    
    const project: Project = {
      ...data,
      id,
      createdAt: now,
      updatedAt: now,
    };
    
    this.projects.set(id, project);
    
    const files = new Map<string, string>();
    const langInfo = LANGUAGE_INFO[data.language];
    const ext = langInfo.extension;
    
    if (data.language === "node-ts") {
      files.set("src/index.ts", `console.log("Hello from ${data.name}!");
`);
      files.set("package.json", `{
  "name": "${data.name}",
  "version": "1.0.0",
  "type": "module",
  "main": "dist/index.js",
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "dev": "tsx src/index.ts"
  }
}
`);
      files.set("tsconfig.json", `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "outDir": "dist",
    "strict": true
  },
  "include": ["src"]
}
`);
    } else if (data.language === "node-js") {
      files.set("src/index.js", `console.log("Hello from ${data.name}!");
`);
      files.set("package.json", `{
  "name": "${data.name}",
  "version": "1.0.0",
  "type": "module",
  "main": "src/index.js",
  "scripts": {
    "start": "node src/index.js"
  }
}
`);
    } else if (data.language === "python") {
      files.set("main.py", `print("Hello from ${data.name}!")
`);
      files.set("requirements.txt", "");
    } else if (data.language === "rust") {
      files.set("src/main.rs", `fn main() {
    println!("Hello from ${data.name}!");
}
`);
      files.set("Cargo.toml", `[package]
name = "${data.name}"
version = "0.1.0"
edition = "2021"

[dependencies]
`);
    }
    
    this.projectFiles.set(id, files);
    this.processStates.set(id, { projectId: id, status: "stopped" });
    
    return project;
  }

  async updateProject(id: string, data: Partial<InsertProject>): Promise<Project | undefined> {
    const project = this.projects.get(id);
    if (!project) return undefined;
    
    const updated: Project = {
      ...project,
      ...data,
      updatedAt: Date.now(),
    };
    
    this.projects.set(id, updated);
    return updated;
  }

  async deleteProject(id: string): Promise<boolean> {
    const existed = this.projects.has(id);
    this.projects.delete(id);
    this.projectFiles.delete(id);
    this.processStates.delete(id);
    return existed;
  }

  async getFileTree(projectId: string): Promise<FileNode | undefined> {
    const files = this.projectFiles.get(projectId);
    if (!files) return undefined;
    
    const root: FileNode = {
      name: "",
      path: "",
      type: "directory",
      children: [],
    };
    
    const sortedPaths = Array.from(files.keys()).sort();
    
    for (const filePath of sortedPaths) {
      const parts = filePath.split("/");
      let currentNode = root;
      
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const currentPath = parts.slice(0, i + 1).join("/");
        const isFile = i === parts.length - 1;
        
        let existingChild = currentNode.children?.find((c) => c.name === part);
        
        if (!existingChild) {
          existingChild = {
            name: part,
            path: currentPath,
            type: isFile ? "file" : "directory",
            children: isFile ? undefined : [],
          };
          currentNode.children = currentNode.children || [];
          currentNode.children.push(existingChild);
        }
        
        if (!isFile) {
          currentNode = existingChild;
        }
      }
    }
    
    const sortChildren = (node: FileNode) => {
      if (node.children) {
        node.children.sort((a, b) => {
          if (a.type !== b.type) {
            return a.type === "directory" ? -1 : 1;
          }
          return a.name.localeCompare(b.name);
        });
        node.children.forEach(sortChildren);
      }
    };
    
    sortChildren(root);
    
    return root;
  }

  async getFileContent(projectId: string, filePath: string): Promise<FileContent | undefined> {
    const files = this.projectFiles.get(projectId);
    if (!files) return undefined;
    
    if (!files.has(filePath)) return undefined;
    const content = files.get(filePath) ?? "";
    
    const ext = path.extname(filePath).slice(1);
    const languageMap: Record<string, string> = {
      ts: "typescript",
      tsx: "typescript",
      js: "javascript",
      jsx: "javascript",
      py: "python",
      rs: "rust",
      json: "json",
      md: "markdown",
      toml: "toml",
      yaml: "yaml",
      yml: "yaml",
      txt: "plaintext",
    };
    
    return {
      path: filePath,
      content,
      language: languageMap[ext] || "plaintext",
    };
  }

  async saveFileContent(projectId: string, filePath: string, content: string): Promise<boolean> {
    const files = this.projectFiles.get(projectId);
    if (!files) return false;
    
    files.set(filePath, content);
    
    const project = this.projects.get(projectId);
    if (project) {
      project.updatedAt = Date.now();
    }
    
    return true;
  }

  async getProcessState(projectId: string): Promise<ProcessState | undefined> {
    return this.processStates.get(projectId);
  }

  async setProcessState(projectId: string, state: ProcessState): Promise<void> {
    this.processStates.set(projectId, state);
  }

  async getAgentSession(projectId: string): Promise<AgentSessionData | undefined> {
    const session = this.agentSessions.get(projectId);
    if (!session) return undefined;
    
    const tasks = this.agentTasks.get(session.id) || [];
    const checkpoints = this.checkpoints.get(session.id) || [];
    const messages = this.agentMessages.get(session.id) || [];
    
    return { session, tasks, checkpoints, messages };
  }

  async createAgentSession(projectId: string): Promise<string> {
    const sessionId = randomUUID();
    const now = Date.now();
    
    const session: AgentSession = {
      id: sessionId,
      projectId,
      startedAt: now,
      lastActiveAt: now,
      status: "idle",
      workDuration: 0,
    };
    
    this.agentSessions.set(projectId, session);
    this.agentTasks.set(sessionId, []);
    this.checkpoints.set(sessionId, []);
    this.agentMessages.set(sessionId, []);
    
    return sessionId;
  }

  async addAgentMessage(message: InsertAgentMessage): Promise<AgentMessage> {
    const newMessage: AgentMessage = {
      id: randomUUID(),
      sessionId: message.sessionId,
      role: message.role,
      content: message.content,
      timestamp: Date.now(),
      actionsCount: message.actionsCount,
    };
    
    const messages = this.agentMessages.get(message.sessionId) || [];
    messages.push(newMessage);
    this.agentMessages.set(message.sessionId, messages);
    
    const sessionEntry = Array.from(this.agentSessions.entries()).find(([_, s]) => s.id === message.sessionId);
    if (sessionEntry) {
      sessionEntry[1].lastActiveAt = Date.now();
    }
    
    return newMessage;
  }

  async rollbackToCheckpoint(checkpointId: string): Promise<boolean> {
    for (const [sessionId, cps] of this.checkpoints.entries()) {
      const checkpoint = cps.find(cp => cp.id === checkpointId);
      if (checkpoint) {
        const cpIndex = cps.indexOf(checkpoint);
        this.checkpoints.set(sessionId, cps.slice(0, cpIndex + 1));
        
        const messages = this.agentMessages.get(sessionId) || [];
        const filteredMessages = messages.filter(m => m.timestamp <= checkpoint.createdAt);
        this.agentMessages.set(sessionId, filteredMessages);
        
        return true;
      }
    }
    return false;
  }
}

export const storage = new MemStorage();
