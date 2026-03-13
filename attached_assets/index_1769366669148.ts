import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { getLibraryHealth } from "./libraryClient";
import { shutdownDSMeta, emitGTE } from "./lib/dsmeta-client";
import { startDsmetaPresence, type DSMetaPresenceConfig } from "./lib/dsmeta-presence";
import { initializeEnsembleSystem } from "./novaoracle/ensemble/init-ensemble";

const app = express();
const httpServer = createServer(app);

// Module-level variable for shutdown access
let stopPresence: (() => void) | null = null;

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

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
      log(logLine);
      
      emitGTE({
        eventType: "HTTP_REQUEST",
        payload: {
          method: req.method,
          path: path,
          status: res.statusCode,
          latencyMs: duration,
        },
      }).catch(() => {});
    }
  });

  next();
});

(async () => {
  await initializeEnsembleSystem();
  
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    res.status(status).json({ message });
    throw err;
  });

  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  const port = parseInt(process.env.PORT || "5000", 10);
  
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    async () => {
      log(`serving on port ${port}`);

      // ═══════════════════════════════════════════════════════════════════
      // DSMetaN PRESENCE CONFIGURATION
      // ═══════════════════════════════════════════════════════════════════
      
      const dsmetaKey = process.env.DSMETA_SECRET ?? process.env.DSMETA_KEY ?? "";
      const dsmetaUrl = process.env.DSMETA_URL 
        ?? "https://ds-meta-n-distributed-security-meta-network--q98gqgkkxf.replit.app";

      const baseUrlRaw = process.env.PUBLIC_BASE_URL
        ?? process.env.REPLIT_DEPLOYMENT_URL
        ?? process.env.REPLIT_DEV_DOMAIN
        ?? `http://localhost:${port}`;

      const resolvedBaseUrl = baseUrlRaw.startsWith("http")
        ? baseUrlRaw
        : `https://${baseUrlRaw}`;

      // ═══════════════════════════════════════════════════════════════════
      // MESH REGISTRATION (fail-closed if no key)
      // ═══════════════════════════════════════════════════════════════════
      
      if (process.env.DSMETA_DISABLED === "true") {
        log("[DSMeta] ⚠️ DSMETA_DISABLED=true — mesh registration PAUSED", "oracle");
      } else if (!dsmetaKey) {
        log("[DSMeta] ⚠️ No DSMETA_SECRET/DSMETA_KEY — mesh registration DISABLED", "oracle");
      } else {
        // Guard against double-start in dev/hot-reload
        if (stopPresence) {
          stopPresence();
        }

        const presenceConfig: DSMetaPresenceConfig = {
          nodeId: process.env.NODE_ID ?? "NOVA_ORACLE",
          nodeType: process.env.NODE_TYPE ?? "brain-router",
          baseUrl: resolvedBaseUrl,
          env: process.env.NODE_ENV ?? "development",
          dsmetaUrl,
          dsmetaKey,
          meta: {
            displayName: "NovaOracle Somatic Forge",
            ring: 1,
            lineage: "INTELLIGENCE",
            capabilities: [
              "brain-routing",
              "constitutional-enforcement",
              "multi-model-orchestration",
              "sovereign-cognition",
            ],
          },
          heartbeatMs: 60_000,
        };

        stopPresence = startDsmetaPresence(presenceConfig);
        log("[DSMeta] ✅ Started canonical presence client", "oracle");
      }

      getLibraryHealth()
        .then((result) => {
          if (!result.ok) {
            console.warn("[LIBRARY] Health check failed:", result.error, result.message);
          } else {
            console.log("[LIBRARY] Health check OK. Access gate + chains operational.");
          }
        })
        .catch((err) => {
          console.error("[LIBRARY] Health check threw:", err);
        });
    },
  );

  // ═══════════════════════════════════════════════════════════════════
  // GRACEFUL SHUTDOWN (stopPresence now accessible)
  // ═══════════════════════════════════════════════════════════════════

  const shutdown = async (signal: string) => {
    log(`Received ${signal}, shutting down gracefully...`, "oracle");
    
    // Stop presence loop FIRST
    if (stopPresence) {
      stopPresence();
    }
    
    // Emit shutdown event (uses legacy client for GTE only)
    await shutdownDSMeta();
    
    // Close HTTP server
    httpServer.close(() => {
      log("HTTP server closed", "oracle");
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
})();
