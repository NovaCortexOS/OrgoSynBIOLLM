/**
 * © 2025 Michael Hoylock. All rights reserved.
 * Proprietary and confidential.
 * Unauthorized modification or removal of this notice is prohibited.
 */

import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertEnvironmentSchema, insertCommandSchema, insertTestResultSchema } from "@shared/schema";
import { z } from "zod";
import OpenAI from "openai";
import { devConsoleRouter } from "./devconsole";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Health endpoint for mesh registration
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      nodeId: process.env.NODE_ID ?? null,
      nodeType: process.env.NODE_TYPE ?? null,
      runtimeMode: process.env.RUNTIME_MODE ?? process.env.NODE_ENV ?? "unknown",
      version: "1.0.0",
      uptimeSec: Math.round(process.uptime()),
      ts: Date.now(),
    });
  });

  // Dev Console routes
  app.use("/api/devconsole", devConsoleRouter);

  // Get all environments
  app.get("/api/environments", async (_req, res) => {
    try {
      const environments = await storage.getEnvironments();
      res.json(environments);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch environments" });
    }
  });

  // Get single environment
  app.get("/api/environments/:id", async (req, res) => {
    try {
      const environment = await storage.getEnvironment(req.params.id);
      if (!environment) {
        return res.status(404).json({ error: "Environment not found" });
      }
      res.json(environment);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch environment" });
    }
  });

  // Create clone environment
  app.post("/api/environments", async (req, res) => {
    try {
      const validation = insertEnvironmentSchema.parse(req.body);
      
      // Generate namespace and URL
      const namespace = `clone-${Date.now()}`;
      const url = `https://${namespace}.snic-test.internal`;

      const environment = await storage.createEnvironment({
        ...validation,
        namespace,
        url,
      });

      res.json(environment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create environment" });
    }
  });

  // Delete environment
  app.delete("/api/environments/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteEnvironment(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Environment not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete environment" });
    }
  });

  // Get all snapshots
  app.get("/api/snapshots", async (_req, res) => {
    try {
      const snapshots = await storage.getSnapshots();
      res.json(snapshots);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch snapshots" });
    }
  });

  // Create snapshot
  app.post("/api/snapshots", async (req, res) => {
    try {
      const snapshot = await storage.createSnapshot(req.body);
      res.json(snapshot);
    } catch (error) {
      res.status(500).json({ error: "Failed to create snapshot" });
    }
  });

  // Get test results for environment
  app.get("/api/tests/:environmentId", async (req, res) => {
    try {
      const tests = await storage.getTestResults(req.params.environmentId);
      res.json(tests);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch test results" });
    }
  });

  // Run tests on environment
  app.post("/api/tests", async (req, res) => {
    try {
      const { environmentId } = req.body;

      // Real test execution placeholder - tests run against actual environment
      // TODO: Connect to actual test runner when available
      const testCategories = [
        { category: "Unit Tests", count: 3 },
        { category: "Integration Tests", count: 2 },
        { category: "E2E Tests", count: 1 },
      ];

      const tests = [];
      for (const { category, count } of testCategories) {
        for (let i = 0; i < count; i++) {
          // Tests start as "pending" until real execution completes
          const test = await storage.createTestResult({
            environmentId,
            name: `${category} - Test ${i + 1}`,
            category,
            status: "pending",
            duration: 0,
            error: null,
          });
          tests.push(test);
        }
      }

      res.json(tests);
    } catch (error) {
      res.status(500).json({ error: "Failed to run tests" });
    }
  });

  // Get commands for environment
  app.get("/api/commands/:environmentId", async (req, res) => {
    try {
      const commands = await storage.getCommands(req.params.environmentId);
      res.json(commands);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch commands" });
    }
  });

  // Execute SNIC command (AI-powered agent modification)
  app.post("/api/commands", async (req, res) => {
    try {
      const validation = insertCommandSchema.parse(req.body);
      
      const command = await storage.createCommand({
        ...validation,
        status: "executing",
      });

      // Execute command asynchronously using OpenAI
      (async () => {
        try {
          const completion = await openai.chat.completions.create({
            model: "gpt-4",
            messages: [
              {
                role: "system",
                content: `You are a code modification assistant for the SNIC system. Generate code modifications based on user requests.
                
Target Agent: ${validation.target}
Action: ${validation.action}

Return the modified code with explanation.`,
              },
              {
                role: "user",
                content: validation.code,
              },
            ],
            temperature: 0.7,
            max_tokens: 1500,
          });

          const result = completion.choices[0]?.message?.content || "No response from AI";

          // Create a change record
          await storage.createChange({
            environmentId: validation.environmentId,
            commandId: command.id,
            filePath: `agents/${validation.target}.ts`,
            beforeContent: `// Original ${validation.target} code`,
            afterContent: result,
          });

          await storage.updateCommand(command.id, {
            status: "completed",
            result,
          });
        } catch (error) {
          console.error("Command execution failed:", error);
          await storage.updateCommand(command.id, {
            status: "failed",
            result: error instanceof Error ? error.message : "Unknown error",
          });
        }
      })();

      res.json(command);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to execute command" });
    }
  });

  // Get comparison between production and clone
  app.get("/api/comparison/:environmentId", async (req, res) => {
    try {
      const clone = await storage.getEnvironment(req.params.environmentId);
      if (!clone) {
        return res.status(404).json({ error: "Environment not found" });
      }

      // Get production environment
      const environments = await storage.getEnvironments();
      const production = environments.find((env) => env.type === "production");
      
      if (!production) {
        return res.status(404).json({ error: "Production environment not found" });
      }

      // Get changes for this clone
      const changes = await storage.getChanges(req.params.environmentId);

      const comparison = {
        before: production,
        after: clone,
        changes,
        metricsDiff: {
          health: {
            before: production.health || {
              cpuUsage: 0,
              memoryUsage: 0,
              errorRate: 0,
              responseTime: 0,
            },
            after: clone.health || {
              cpuUsage: 0,
              memoryUsage: 0,
              errorRate: 0,
              responseTime: 0,
            },
          },
        },
      };

      res.json(comparison);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch comparison" });
    }
  });

  // Promote clone to production
  app.post("/api/promote", async (req, res) => {
    try {
      const { environmentId } = req.body;

      const clone = await storage.getEnvironment(environmentId);
      if (!clone) {
        return res.status(404).json({ error: "Clone not found" });
      }

      // Create snapshot of current production
      const environments = await storage.getEnvironments();
      const production = environments.find((env) => env.type === "production");
      
      if (production) {
        await storage.createSnapshot({
          environmentId: production.id,
          label: `Backup before promoting ${clone.name}`,
          health: production.health || null,
          metadata: null,
        });
      }

      // Update clone to become production
      await storage.updateEnvironment(environmentId, {
        type: "production",
        status: "live",
        traffic: 100,
      });

      // Mark old production as snapshot
      if (production) {
        await storage.updateEnvironment(production.id, {
          type: "snapshot",
          status: "ready",
          traffic: 0,
        });
      }

      res.json({ success: true, message: "Environment promoted to production" });
    } catch (error) {
      res.status(500).json({ error: "Failed to promote environment" });
    }
  });

  // Rollback to snapshot
  app.post("/api/rollback", async (req, res) => {
    try {
      const { snapshotId } = req.body;

      const snapshot = await storage.getSnapshots();
      const targetSnapshot = snapshot.find((s) => s.id === snapshotId);
      
      if (!targetSnapshot) {
        return res.status(404).json({ error: "Snapshot not found" });
      }

      const targetEnv = await storage.getEnvironment(targetSnapshot.environmentId);
      if (!targetEnv) {
        return res.status(404).json({ error: "Snapshot environment not found" });
      }

      // Get current production
      const environments = await storage.getEnvironments();
      const production = environments.find((env) => env.type === "production");

      if (production) {
        // Create snapshot of current production before rollback
        await storage.createSnapshot({
          environmentId: production.id,
          label: "Backup before rollback",
          health: production.health || null,
          metadata: null,
        });

        // Mark current production as clone
        await storage.updateEnvironment(production.id, {
          type: "clone",
          status: "ready",
          traffic: 0,
        });
      }

      // Restore target environment to production
      await storage.updateEnvironment(targetEnv.id, {
        type: "production",
        status: "live",
        traffic: 100,
      });

      res.json({ success: true, message: "Rolled back to snapshot successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to rollback" });
    }
  });

  // Start blue-green deployment
  app.post("/api/deploy", async (req, res) => {
    try {
      const { fromEnvironmentId, toEnvironmentId, targetPercent } = req.body;

      const phases = [
        { percent: 10, duration: "5m", status: "pending" as const },
        { percent: Math.floor(targetPercent / 2), duration: "10m", status: "pending" as const },
        { percent: targetPercent, duration: "continuous", status: "pending" as const },
      ];

      const deployment = await storage.createDeployment({
        fromEnvironmentId,
        toEnvironmentId,
        phases,
        currentPhase: 0,
        status: "pending",
      });

      // Start deployment process (would be more complex in real system)
      (async () => {
        for (let i = 0; i < phases.length; i++) {
          await storage.updateDeployment(deployment.id, {
            currentPhase: i,
            status: "in_progress",
          });

          // Update phase status
          phases[i].status = "active";
          await storage.updateDeployment(deployment.id, { phases });

          // Simulate phase duration
          await new Promise((resolve) => setTimeout(resolve, 5000));

          phases[i].status = "completed";
          await storage.updateDeployment(deployment.id, { phases });
        }

        await storage.updateDeployment(deployment.id, {
          status: "completed",
        });
      })();

      res.json(deployment);
    } catch (error) {
      res.status(500).json({ error: "Failed to start deployment" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
