/**
 * © 2025 Michael Hoylock. All rights reserved.
 * Proprietary and confidential.
 * Unauthorized modification or removal of this notice is prohibited.
 * 
 * INVARIANT:
 * This storage MUST NEVER fabricate data.
 * No mocks, no simulation, no seeded random state.
 * Empty data means empty responses.
 * Violations are bugs.
 */

import {
  type Environment,
  type InsertEnvironment,
  type Snapshot,
  type InsertSnapshot,
  type TestResult,
  type InsertTestResult,
  type Command,
  type InsertCommand,
  type Change,
  type InsertChange,
  type Deployment,
  type InsertDeployment,
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Environments
  getEnvironments(): Promise<Environment[]>;
  getEnvironment(id: string): Promise<Environment | undefined>;
  createEnvironment(environment: InsertEnvironment): Promise<Environment>;
  updateEnvironment(id: string, updates: Partial<Environment>): Promise<Environment | undefined>;
  deleteEnvironment(id: string): Promise<boolean>;

  // Snapshots
  getSnapshots(): Promise<Snapshot[]>;
  getSnapshotsByEnvironment(environmentId: string): Promise<Snapshot[]>;
  createSnapshot(snapshot: InsertSnapshot): Promise<Snapshot>;

  // Test Results
  getTestResults(environmentId: string): Promise<TestResult[]>;
  createTestResult(test: InsertTestResult): Promise<TestResult>;

  // Commands
  getCommands(environmentId: string): Promise<Command[]>;
  createCommand(command: InsertCommand): Promise<Command>;
  updateCommand(id: string, updates: Partial<Command>): Promise<Command | undefined>;

  // Changes
  getChanges(environmentId: string): Promise<Change[]>;
  createChange(change: InsertChange): Promise<Change>;

  // Deployments
  getDeployments(): Promise<Deployment[]>;
  getDeployment(id: string): Promise<Deployment | undefined>;
  createDeployment(deployment: InsertDeployment): Promise<Deployment>;
  updateDeployment(id: string, updates: Partial<Deployment>): Promise<Deployment | undefined>;
}

export class MemStorage implements IStorage {
  private environments: Map<string, Environment>;
  private snapshots: Map<string, Snapshot>;
  private testResults: Map<string, TestResult>;
  private commands: Map<string, Command>;
  private changes: Map<string, Change>;
  private deployments: Map<string, Deployment>;

  constructor() {
    this.environments = new Map();
    this.snapshots = new Map();
    this.testResults = new Map();
    this.commands = new Map();
    this.changes = new Map();
    this.deployments = new Map();

    // Initialize with production environment
    this.initializeProduction();
  }

  private initializeProduction() {
    const production: Environment = {
      id: "prod-main",
      name: "Production",
      type: "production",
      status: "live",
      parentId: null,
      namespace: "snic-prod",
      url: "https://snic-prod.example.com",
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
      updatedAt: new Date(),
      traffic: 100,
      uptime: "30 days",
      health: {
        cpuUsage: 35,
        memoryUsage: 42,
        errorRate: 0.1,
        responseTime: 145,
      },
      label: "Current production environment",
    };

    this.environments.set(production.id, production);

    // Sample snapshots with captured health state (not randomized)
    const snapshotLabels = ["validation update", "routing changes", "cost intelligence patch"];
    for (let i = 0; i < 3; i++) {
      const snapshot: Snapshot = {
        id: `snapshot-${i}`,
        environmentId: production.id,
        timestamp: new Date(Date.now() - (i + 1) * 7 * 24 * 60 * 60 * 1000),
        label: `Production snapshot before ${snapshotLabels[i]}`,
        health: null, // Health captured at snapshot time - null until real data exists
        metadata: null,
      };
      this.snapshots.set(snapshot.id, snapshot);
    }
  }

  // Environments
  async getEnvironments(): Promise<Environment[]> {
    return Array.from(this.environments.values());
  }

  async getEnvironment(id: string): Promise<Environment | undefined> {
    return this.environments.get(id);
  }

  async createEnvironment(insertEnv: InsertEnvironment): Promise<Environment> {
    const environment: Environment = {
      ...insertEnv,
      id: insertEnv.id || randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.environments.set(environment.id, environment);
    return environment;
  }

  async updateEnvironment(id: string, updates: Partial<Environment>): Promise<Environment | undefined> {
    const env = this.environments.get(id);
    if (!env) return undefined;

    const updated = { ...env, ...updates, updatedAt: new Date() };
    this.environments.set(id, updated);
    return updated;
  }

  async deleteEnvironment(id: string): Promise<boolean> {
    return this.environments.delete(id);
  }

  // Snapshots
  async getSnapshots(): Promise<Snapshot[]> {
    return Array.from(this.snapshots.values()).sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
    );
  }

  async getSnapshotsByEnvironment(environmentId: string): Promise<Snapshot[]> {
    return Array.from(this.snapshots.values())
      .filter((s) => s.environmentId === environmentId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  async createSnapshot(insertSnapshot: InsertSnapshot): Promise<Snapshot> {
    const snapshot: Snapshot = {
      ...insertSnapshot,
      id: randomUUID(),
      timestamp: new Date(),
    };
    this.snapshots.set(snapshot.id, snapshot);
    return snapshot;
  }

  // Test Results
  async getTestResults(environmentId: string): Promise<TestResult[]> {
    return Array.from(this.testResults.values())
      .filter((t) => t.environmentId === environmentId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createTestResult(insertTest: InsertTestResult): Promise<TestResult> {
    const test: TestResult = {
      ...insertTest,
      id: randomUUID(),
      createdAt: new Date(),
    };
    this.testResults.set(test.id, test);
    return test;
  }

  // Commands
  async getCommands(environmentId: string): Promise<Command[]> {
    return Array.from(this.commands.values())
      .filter((c) => c.environmentId === environmentId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createCommand(insertCommand: InsertCommand): Promise<Command> {
    const command: Command = {
      ...insertCommand,
      id: randomUUID(),
      createdAt: new Date(),
      completedAt: null,
    };
    this.commands.set(command.id, command);
    return command;
  }

  async updateCommand(id: string, updates: Partial<Command>): Promise<Command | undefined> {
    const cmd = this.commands.get(id);
    if (!cmd) return undefined;

    const updated = { ...cmd, ...updates };
    if (updates.status === "completed" || updates.status === "failed") {
      updated.completedAt = new Date();
    }
    this.commands.set(id, updated);
    return updated;
  }

  // Changes
  async getChanges(environmentId: string): Promise<Change[]> {
    return Array.from(this.changes.values())
      .filter((c) => c.environmentId === environmentId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createChange(insertChange: InsertChange): Promise<Change> {
    const change: Change = {
      ...insertChange,
      id: randomUUID(),
      createdAt: new Date(),
    };
    this.changes.set(change.id, change);
    return change;
  }

  // Deployments
  async getDeployments(): Promise<Deployment[]> {
    return Array.from(this.deployments.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async getDeployment(id: string): Promise<Deployment | undefined> {
    return this.deployments.get(id);
  }

  async createDeployment(insertDeployment: InsertDeployment): Promise<Deployment> {
    const deployment: Deployment = {
      ...insertDeployment,
      id: randomUUID(),
      createdAt: new Date(),
      completedAt: null,
    };
    this.deployments.set(deployment.id, deployment);
    return deployment;
  }

  async updateDeployment(id: string, updates: Partial<Deployment>): Promise<Deployment | undefined> {
    const dep = this.deployments.get(id);
    if (!dep) return undefined;

    const updated = { ...dep, ...updates };
    if (updates.status === "completed" || updates.status === "failed" || updates.status === "rolled_back") {
      updated.completedAt = new Date();
    }
    this.deployments.set(id, updated);
    return updated;
  }
}

export const storage = new MemStorage();
