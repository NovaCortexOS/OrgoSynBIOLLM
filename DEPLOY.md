# BioLLM Deployment Guide

## Current State (January 30, 2026)

### DEPLOYED ON RAILWAY ✅

**BioLLM is now live on Railway!**

- **Project**: `innovative-tranquility`
- **Service**: `PHA-5555-BIOLLM-5-Migration-1-`
- **Status**: ACTIVE
- **GitHub**: `NovaCortexOS/PHA-5555-BIOLLM-5-Migration-1-`
- **Railway Token** (for CLI): `5259c928-767e-417c-a558-939c315e5d0d`

### What's Working
- Constitutional bootstrap gate PASSES
- 14 L1 semantic basins seeded (water, light, dark, time, body, death, love, fear, truth, form, void, order)
- 23 L1 primitives active
- Server running on port 8080
- WORM audit chain active

### Known Issues
- Database DNS: `postgres.railway.internal` has intermittent resolution issues
- Fix: Use `DATABASE_PUBLIC_URL` from Postgres service instead of internal URL
- Database tables need migration: Run `npm run db:push` as pre-deploy step

### Railway CLI Access
```bash
# Install Railway CLI
npm install -g @railway/cli

# Set token and check status
RAILWAY_TOKEN="5259c928-767e-417c-a558-939c315e5d0d" railway status

# View logs
RAILWAY_TOKEN="5259c928-767e-417c-a558-939c315e5d0d" railway logs -s "PHA-5555-BIOLLM-5-Migration-1-"
```

---

## Port Handling

The server includes robust port handling:
- **EADDRINUSE** is caught by a persistent handler attached immediately after `createServer()`
- On first failure: logs "Port 5000 in use; retrying once in 2s..." and retries
- On second failure: logs clear message and exits with code 1
- **Graceful shutdown** via SIGTERM/SIGINT releases the port properly

---

## Replit Usage (Legacy - Now using Railway)

### The Problem
Replit's model expects a single process started by the Run button. If you also run `npm run dev` in the Shell (or a previous run is still stopping), two processes fight for port 5000 → EADDRINUSE.

### How to Avoid
1. **Use ONLY the Run button** OR **ONLY the Shell** - not both
2. After stopping, wait 2-3 seconds before starting again
3. If stuck, the server will retry once automatically, then exit cleanly

### If Port Is Wedged
```bash
# Find what's holding the port
lsof -nP -iTCP:5000 -sTCP:LISTEN

# Kill it
kill -9 <PID>

# Or use a different port
PORT=5001 npm run dev
```

---

## Migrating to Fly.io

Fly.io runs each deploy in its own environment and replaces the old process automatically - no port conflicts from previous runs.

### Steps
1. Install flyctl: `curl -L https://fly.io/install.sh | sh`
2. Create `Dockerfile`:
```dockerfile
FROM node:20-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 5000
ENV PORT=5000
CMD ["node", "dist/index.cjs"]
```
3. `fly launch` (creates fly.toml)
4. `fly deploy`
5. Set secrets: `fly secrets set OPENAI_API_KEY=sk-...`

### fly.toml (minimal)
```toml
app = "biollm"
primary_region = "ord"

[http_service]
  internal_port = 5000
  force_https = true

[[services]]
  internal_port = 5000
  protocol = "tcp"

  [[services.ports]]
    port = 80
    handlers = ["http"]

  [[services.ports]]
    port = 443
    handlers = ["tls", "http"]
```

---

## Migrating to Railway

Railway auto-detects Node.js and runs your start script. PORT is injected automatically.

### Steps
1. Connect your GitHub repo to Railway
2. Railway detects `package.json` and runs `npm start`
3. Ensure `package.json` has: `"start": "node dist/index.cjs"`
4. Set environment variables in Railway dashboard
5. Deploy

### Notes
- Railway injects `PORT` - your code already uses `process.env.PORT`
- No Dockerfile needed (Railway uses Nixpacks)
- Automatic SSL/HTTPS

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | Server port (default: 5000) |
| `NODE_ENV` | No | `development` or `production` |
| `OPENAI_API_KEY` | Yes | For embedding/LLM calls |
| `DATABASE_URL` | Depends | If using external DB |

---

## Health Check

Both Fly.io and Railway can use:
```
GET /api/health
```

The server responds with `200 OK` when operational.

---

## Why Migrate?

| Issue | Replit | Fly.io/Railway |
|-------|--------|----------------|
| Port conflicts | Common (Run + Shell) | Rare (process replacement) |
| Cold starts | Slower | Faster |
| Persistent disk | Limited | Volumes available |
| Custom domains | Paid | Included |
| Background workers | Tricky | Native support |

**Recommendation**: If EADDRINUSE keeps frustrating you, migration is straightforward and the same code will run without changes.

---

*Last updated: January 29, 2026*
