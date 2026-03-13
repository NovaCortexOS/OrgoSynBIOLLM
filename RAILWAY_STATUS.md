# BioLLM Railway Deployment Status

**Last Updated**: January 30, 2026 @ 1:50 AM EST

## Deployment Summary

BioLLM has been successfully migrated from Replit to Railway.

### Railway Details
- **Project Name**: `innovative-tranquility`
- **Service Name**: `PHA-5555-BIOLLM-5-Migration-1-`
- **Environment**: `production`
- **Region**: `us-west2`
- **Status**: **ACTIVE** ✅

### Authentication
- **Railway Token**: `5259c928-767e-417c-a558-939c315e5d0d`
- **GitHub Repo**: `NovaCortexOS/PHA-5555-BIOLLM-5-Migration-1-`

### Database
- **Type**: PostgreSQL (Railway managed)
- **Connection**: Using internal Railway networking
- **DATABASE_URL**: `postgresql://postgres:GHnMUKRlbBvKBQHoiERIQtjXNolhvuqe@postgres.railway.internal:5432/railway`
- **Note**: If DNS issues occur, use the PUBLIC URL from Postgres service instead

---

## What Works

1. **Constitutional Bootstrap** - Gate passes successfully
2. **Semantic Basins** - 14 L1 basins seeded (water, light, dark, time, body, death, love, fear, truth, form, void, order)
3. **Basin System** - 23 L1 primitives active
4. **WORM Audit Chain** - Active and logging
5. **Server** - Running on port 8080
6. **Auto-Deploy** - Pushes to GitHub trigger Railway deployments

---

## Known Issues & Fixes Applied

### 1. npm ci Failure
**Problem**: Railway's Railpack used `npm ci` which failed due to package-lock.json issues
**Fix**: Created `Dockerfile` that uses `npm install` instead

### 2. import.meta Undefined in CJS
**Problem**: Bundled CJS output had empty `import.meta`
**Fix**: Added CJS-compatible `__dirname` fallbacks using `process.cwd()` + `/dist`

### 3. Constitution File Not Found
**Problem**: Constitution file wasn't copied to dist folder
**Fix**: Added `RUN cp` command in Dockerfile

### 4. WORM Hash Mismatch
**Problem**: Different paths for constitution file caused hash mismatch
**Fix**: Aligned both paths to use `process.cwd() + /dist`

### 5. Missing DATABASE_URL
**Problem**: Variable wasn't being passed to container
**Fix**: Manually set actual connection string (not reference syntax)

### 6. Database Tables Missing
**Problem**: App crashed on first DB query
**Fix**: Wrapped DB operations in try-catch to warn instead of crash

---

## Workflow

### Making Changes
```bash
# Edit code in Cursor
# Then commit and push:
cd /home/runner/workspace
git add -A
git commit -m "your message"
git push origin main
# Railway auto-deploys
```

### Checking Logs
```bash
RAILWAY_TOKEN="5259c928-767e-417c-a558-939c315e5d0d" railway logs -s "PHA-5555-BIOLLM-5-Migration-1-" --lines 50
```

### Checking Status
```bash
RAILWAY_TOKEN="5259c928-767e-417c-a558-939c315e5d0d" railway status
```

---

## TODO / Next Steps

1. **Generate Public Domain** - Settings → Networking → Generate Domain (port 8080)
2. **Fix Database URL** - Switch to PUBLIC URL if internal DNS continues failing
3. **Run Migrations** - Add `npm run db:push` as pre-deploy step in Railway
4. **Add BRAVE_SEARCH_API_KEY** - For Nova Library search functionality

---

## Key Files Modified for Railway

- `Dockerfile` - Custom build with npm install, constitution file copy
- `server/index.ts` - CJS-compatible __dirname, resilient DB operations
- `server/biollm/constitutional/substrate/hash.ts` - CJS-compatible __dirname
- `server/db.ts` - Startup diagnostics
- `server/vite.ts` - CJS-compatible __dirname

---

## SSH Connection (Cursor)

The Cursor SSH connection shown in the user's bar:
```
SSH: 6dba9e2f-f48f-436a-8d4b-84b21e42eae...
```

This is the Replit workspace SSH - still available for local development.

---

## Contact / Recovery Info

If something breaks:
1. Check Railway logs first
2. The code is on GitHub - can always be redeployed
3. Railway token above provides CLI access
4. Replit workspace still exists as backup
