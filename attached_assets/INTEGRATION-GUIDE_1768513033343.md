# BioLLM Telemetry Frontend Integration Guide

## Overview

This guide provides step-by-step instructions for integrating the Telemetry Dashboard frontend with the BioLLM backend. It is designed for the Replit agent to follow precisely.

## Package Contents

```
biollm-telemetry-frontend/
├── index.ts                  # Module exports
├── TelemetryDashboard.jsx    # Main React dashboard component
├── telemetry-hooks.ts        # React hooks for data access
├── telemetry-types.ts        # TypeScript type definitions
├── telemetry-routes.ts       # Express API routes
└── INTEGRATION-GUIDE.md      # This file
```

## Integration Steps

### Step 1: Copy Files to Project

```bash
# Copy frontend components to client
cp TelemetryDashboard.jsx /path/to/client/src/components/
cp telemetry-hooks.ts /path/to/client/src/hooks/
cp telemetry-types.ts /path/to/client/src/types/
cp index.ts /path/to/client/src/telemetry/

# Copy backend routes to server
cp telemetry-routes.ts /path/to/server/biollm/routes/
```

### Step 2: Install Dependencies

The frontend requires these dependencies (likely already installed):

```bash
# Client-side
npm install react recharts three

# Server-side (Express)
npm install express
```

### Step 3: Register Backend Routes

In your main server file (e.g., `server/index.ts` or `server/app.ts`):

```typescript
import express from 'express';
import telemetryRoutes from './biollm/routes/telemetry-routes';

const app = express();

// Parse JSON
app.use(express.json());

// IMPORTANT: Register telemetry routes
app.use('/api/biollm/telemetry', telemetryRoutes);

// ... rest of your server setup
```

### Step 4: Wire Telemetry Spine Exports

Ensure the telemetry routes can import from the telemetry spine. In `server/biollm/telemetry/index.ts`, verify these exports exist:

```typescript
// Core spine access
export { getStatus } from './telemetry-spine';
export { getEvents, getStats } from './event-store';
export { getCurrentHomeostasis, getLorenzTelemetry } from './telemetry-spine';
export { getNavigationLog, getWORMReceipts } from './telemetry-spine';

// Fluorescent tracker
export { 
  getAllProbes, 
  getProbeHistory, 
  getChromosomeVisualization,
  getExpressionTrends 
} from './fluorescent-tracker';

// Telemetry adapter
export {
  getMeshMetrics,
  getNodeHealth,
  getDetectedAnomalies,
  getModulatedLorenzParams,
  getModulatedResistance,
  getModulatedCurvatureThreshold,
  getModulatedE2Strictness,
} from './telemetry-adapter';

// Subscription system
export { subscribe, unsubscribe } from './telemetry-spine';

// Types
export type { TelemetrySSEEvent, EventQueryParams } from './types';
```

### Step 5: Add Frontend Route

In your React router configuration:

```tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import TelemetryDashboard from './components/TelemetryDashboard';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* ... other routes */}
        <Route path="/telemetry" element={<TelemetryDashboard />} />
      </Routes>
    </BrowserRouter>
  );
}
```

### Step 6: Configure CORS (if needed)

If frontend and backend run on different ports during development:

```typescript
import cors from 'cors';

app.use(cors({
  origin: 'http://localhost:5173', // Vite default
  credentials: true,
}));
```

## API Endpoint Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/biollm/telemetry/status` | Overall telemetry status |
| GET | `/api/biollm/telemetry/events` | Query event store |
| GET | `/api/biollm/telemetry/homeostasis` | Current HomeostasisPacket |
| GET | `/api/biollm/telemetry/lorenz` | Lorenz attractor state |
| GET | `/api/biollm/telemetry/probes` | All fluorescent probes |
| GET | `/api/biollm/telemetry/probes/:geneId` | Specific probe + history |
| GET | `/api/biollm/telemetry/chromosome/:id` | Chromosome visualization |
| GET | `/api/biollm/telemetry/mesh-metrics` | Mesh metrics snapshot |
| GET | `/api/biollm/telemetry/node-health` | Node health data |
| GET | `/api/biollm/telemetry/worm-receipts` | Recent WORM receipts |
| GET | `/api/biollm/telemetry/anomalies` | Detected anomalies |
| GET | `/api/biollm/telemetry/navigation-log` | Navigation queries |
| GET | `/api/biollm/telemetry/modulation` | Physics modulation state |
| GET | `/api/biollm/telemetry/stream` | SSE event stream |

## Query Parameters

### GET /events

| Param | Type | Description |
|-------|------|-------------|
| nodeId | string | Filter by node ID |
| eventType | string | Filter by event type |
| category | string | lifecycle, governance, cognition, security, performance |
| severity | string | info, warning, critical, fatal |
| startTime | number | Events after this timestamp |
| endTime | number | Events before this timestamp |
| traceId | string | Filter by trace ID |
| limit | number | Max results (default 100, max 1000) |

### GET /worm-receipts

| Param | Type | Description |
|-------|------|-------------|
| limit | number | Max results (default 50, max 100) |

## SSE Event Types

The `/stream` endpoint emits these event types:

```typescript
type TelemetrySSEEvent =
  | { type: 'connected', timestamp: number }
  | { type: 'heartbeat', timestamp: number }
  | { type: 'organism_state', state: string, stage: number, timestamp: number }
  | { type: 'lorenz_step', state: LorenzState, params?: LorenzParams, timestamp: number }
  | { type: 'probe_update', geneId: string, intensity: number, wavelength: number, timestamp: number }
  | { type: 'worm_receipt', receipt: WORMReceipt, timestamp: number }
  | { type: 'protein_crystallized', proteinId: string, geneId: string, operatorCount: number, energy: number, timestamp: number }
  | { type: 'navigation_query', query: string, address: string, coordinates: ManifoldCoordinate, probability: number, entropy: number, atpConsumed: number, timestamp: number }
  | { type: 'homeostasis', packet: HomeostasisPacket, timestamp: number }
  | { type: 'anomaly_detected', anomaly: DetectedAnomaly, timestamp: number };
```

## Verification Checklist

After integration, verify:

- [ ] Navigate to `/telemetry` in browser
- [ ] Dashboard loads without errors
- [ ] Connection indicator shows "Live" (green dot)
- [ ] Homeostasis gauges display values
- [ ] Probe spectrum shows gene expression
- [ ] Lorenz attractor renders 3D visualization
- [ ] Event stream shows recent events
- [ ] WORM chain viewer shows receipts
- [ ] Anomaly alerts appear when detected

## Troubleshooting

### SSE Connection Fails

1. Check CORS configuration
2. Verify `/api/biollm/telemetry/stream` endpoint is registered
3. Check browser console for connection errors
4. Ensure `subscribe()` and `unsubscribe()` are exported from telemetry spine

### No Data Displayed

1. Verify telemetry spine is initialized (`initOrganismTelemetry()`)
2. Check API endpoints return valid JSON
3. Ensure organism has booted (state = LIVE)
4. Check browser network tab for failed requests

### 3D Lorenz Not Rendering

1. Verify Three.js is installed
2. Check for WebGL support in browser
3. Ensure container has explicit dimensions

### Type Errors

1. Ensure `telemetry-types.ts` is imported correctly
2. Check for circular import issues
3. Verify TypeScript version compatibility

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (React)                            │
│                                                                     │
│  ┌──────────────────┐   ┌──────────────────┐   ┌────────────────┐  │
│  │ TelemetryDashboard│   │  React Hooks     │   │  Types         │  │
│  │                  │◄──│                  │◄──│                │  │
│  │ - Gauges         │   │ - useHomeostasis │   │ - HomeostasisP │  │
│  │ - Probes         │   │ - useLorenz      │   │ - LorenzState  │  │
│  │ - Lorenz 3D      │   │ - useProbes      │   │ - FluorescentP │  │
│  │ - Events         │   │ - useSSE         │   │ - WORMReceipt  │  │
│  │ - WORM Chain     │   │ - usePolledData  │   │ - ...          │  │
│  └──────────────────┘   └──────────────────┘   └────────────────┘  │
│           │                      │                                  │
│           │    HTTP/SSE          │                                  │
└───────────┼──────────────────────┼──────────────────────────────────┘
            │                      │
            ▼                      ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         BACKEND (Express)                           │
│                                                                     │
│  ┌──────────────────┐                                              │
│  │ telemetry-routes │                                              │
│  │                  │                                              │
│  │ GET /status      │                                              │
│  │ GET /homeostasis │                                              │
│  │ GET /lorenz      │                                              │
│  │ GET /probes      │                                              │
│  │ GET /events      │                                              │
│  │ GET /stream (SSE)│                                              │
│  └────────┬─────────┘                                              │
│           │                                                        │
│           ▼                                                        │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                    TELEMETRY SPINE                           │  │
│  │                                                              │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │  │
│  │  │ Event Store │  │ Fluorescent │  │ Telemetry Adapter   │  │  │
│  │  │             │  │ Tracker     │  │ Layer (TAL)         │  │  │
│  │  │ - GTE Store │  │             │  │                     │  │  │
│  │  │ - Query     │  │ - Probes    │  │ - MeshMetrics       │  │  │
│  │  │ - Stats     │  │ - Loci      │  │ - HomeostasisPacket │  │  │
│  │  └─────────────┘  │ - Trends    │  │ - Anomaly Detection │  │  │
│  │                   └─────────────┘  │ - Physics Modulation│  │  │
│  │                                    └─────────────────────┘  │  │
│  │                                                              │  │
│  │  ┌─────────────────────────────────────────────────────────┐│  │
│  │  │              Subscription System (SSE)                  ││  │
│  │  │  subscribe() → broadcast() → unsubscribe()              ││  │
│  │  └─────────────────────────────────────────────────────────┘│  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
            │
            ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         ORGANISM                                    │
│                                                                     │
│  Boot → Genome → Chromatin → Transcription → Translation →         │
│  Navigation → LIVE                                                  │
│                                                                     │
│  Hooks: onGenomeLoaded(), onProteinCrystallized(), onLorenzStep()  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## Performance Notes

- SSE connection uses automatic reconnection
- Event store limited to 10K events (5MB)
- Trajectory limited to 500 points
- Polling intervals: 5s (default), 30s (slow), 1s (fast)
- Heartbeat every 30s to keep SSE alive

## Security Considerations

- SSE endpoint should be authenticated in production
- Consider rate limiting on API endpoints
- WORM receipts are immutable audit logs
- No sensitive data exposed via telemetry

---

**Document Version**: 1.0
**Last Updated**: 2026-01-15
**Author**: Claude Opus 4.5 for BioLLM Project
