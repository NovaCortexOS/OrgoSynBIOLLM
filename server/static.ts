import express, { type Express, type Request, type Response } from "express";
import fs from "fs";
import path from "path";

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  // BUT: Return proper 404 JSON for API routes that don't exist
  app.use("*", (req: Request, res: Response) => {
    // API routes should return JSON 404, not the SPA shell
    if (req.originalUrl.startsWith('/api/') || req.originalUrl.startsWith('/api')) {
      return res.status(404).json({
        error: 'API endpoint not found',
        path: req.originalUrl,
        message: 'This API endpoint does not exist. Check the path and method.',
      });
    }
    
    // For all other routes, serve the SPA
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
