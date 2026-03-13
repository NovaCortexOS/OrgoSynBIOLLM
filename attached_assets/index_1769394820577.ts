/**
 * © 2025 Michael Hoylock. All rights reserved.
 * Proprietary and confidential.
 * Unauthorized modification or removal of this notice is prohibited.
 */

import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { DsmetaClient } from "./lib/dsmeta-client";

const app = express();

declare module 'http' {
  interface IncomingMessage {
    rawBody: unknown
  }
}
app.use(express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);

    // Bootstrap mesh registration
    const nodeId = process.env.NODE_ID;
    const nodeType = process.env.NODE_TYPE;
    const dsmetaUrl = process.env.DSMETA_URL;
    const dsmetaSecret = process.env.DSMETA_SECRET;
    const baseUrl = process.env.PUBLIC_BASE_URL || process.env.REPLIT_DEV_DOMAIN 
      ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
      : `http://localhost:${port}`;

    if (nodeId && nodeType && dsmetaUrl) {
      const mesh = new DsmetaClient({
        nodeId,
        nodeType,
        baseUrl,
        dsmetaUrl,
        dsmetaSecret,
        heartbeatMs: 60_000,
        enabled: false, // PAUSED - mesh participation disabled to reduce costs
      });
      // mesh.start().catch((e) => console.warn("[mesh] start error:", e));
      log(`[mesh] Node ${nodeId} (${nodeType}) PAUSED - mesh participation disabled`);
    } else {
      log("[mesh] Mesh registration skipped - missing NODE_ID, NODE_TYPE, or DSMETA_URL");
    }
  });
})();
