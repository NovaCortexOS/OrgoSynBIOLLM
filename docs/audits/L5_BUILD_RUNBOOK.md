# L5 BUILD RUNBOOK — BioLLM
## Audit Date: 2026-02-18

---

## 1. Build Commands

| Command | Purpose |
|---------|---------|
| npm install | Install dependencies |
| npm run dev | Development server (tsx server/index.ts, NODE_ENV=development) |
| npm run build | Production build (tsx script/build.ts) |
| npm run start | Production server (node dist/index.cjs, NODE_ENV=production) |
| npm run check | TypeScript type checking (tsc) |
| npm run db:push | Push Drizzle schema to database (drizzle-kit push) |

## 2. Runtime

- Node.js: v20 (from Dockerfile: node:20-slim)
- Module system: ESM (package.json type: "module")
- Production: CJS bundle at dist/index.cjs
- Development: tsx for TypeScript execution
- Port: process.env.PORT or 5000 (default)
- Host: 0.0.0.0

## 3. Environment Variables

### Required

| Variable | Purpose | Source |
|----------|---------|--------|
| DATABASE_URL | PostgreSQL connection (Neon) | server/db.ts |
| PORT | Server port (default: 5000) | server/index.ts:820 |

### Optional

| Variable | Purpose | Default |
|----------|---------|---------|
| NODE_ENV | Environment mode | development |
| SESSION_SECRET | CSN-1 signing key | dev-csn1-signing-key |
| BILATERAL_PEER_URL | V3NSE hemisphere URL | (none) |
| BRAVE_SEARCH_API_KEY | Librarian web search | (none) |
| GOOGLE_CSE_API_KEY | Google search | (none) |
| GOOGLE_CSE_CX | Google search engine ID | (none) |
| BING_SEARCH_API_KEY | Bing search | (none) |
| NEURO_CVTPR_TRACE | Debug tracing | 0 |
| NODE_OPTIONS | Node runtime flags | --max-old-space-size=4096 (prod) |

## 4. Railway Deployment

### railway.toml
```toml
[build]
builder = "dockerfile"
dockerfilePath = "./Dockerfile"

[deploy]
healthcheckPath = "/api/biollm/status"
healthcheckTimeout = 300
restartPolicyType = "on_failure"
restartPolicyMaxRetries = 3
```

### Dockerfile (multi-stage)
```
Stage 1 (builder): node:20-slim
  - npm install
  - npm run build
  - Copy constitution file to dist/

Stage 2 (runner): node:20-slim
  - Copy dist/, node_modules/, package.json
  - NODE_ENV=production
  - NODE_OPTIONS="--max-old-space-size=4096"
  - CMD: npm run start
```

## 5. Nondeterminism Sources

| Source | Location | Controlled? |
|--------|----------|-------------|
| Lorenz attractor evolution | organism-heartbeat.ts | Seeded but chaotic |
| Math.random() in basin seeding | autonomous-basin-seeder.ts | No seed control |
| Timestamps (Date.now()) | Throughout | Inherent |
| JL random projection matrix | jl-procrustes.ts | Seeded (42 for 16D, 43 for 64D) |
| WORM receipt hashing | worm-service.ts | Deterministic given inputs |
| Embedding model inference | embedding-organ.ts | Deterministic (ONNX) |
| Network I/O (bridge packets) | hemisphere-bridge.ts | Timing-dependent |

## 6. Database

- Provider: Neon PostgreSQL (serverless)
- ORM: Drizzle
- Migration: Auto-migration via CREATE TABLE IF NOT EXISTS in server/index.ts
- Schema push: drizzle-kit push (npm run db:push)
- 13 tables defined in shared/schema.ts

## 7. Build Failures and Patches

### Known Issue: Constitution File
The Dockerfile copies `server/biollm/constitutional/substrate/symbiosis_constitution_v1.0.txt` to `dist/` because the constitutional bootstrap gate reads it at runtime. If this file is missing, the server exits with code 1.

### Known Issue: Heap Size
Production requires NODE_OPTIONS="--max-old-space-size=4096" due to 10K+ basins in memory. Without this, OOM crashes occur at ~2GB default heap.
