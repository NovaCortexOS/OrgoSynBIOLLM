# PAP MANIFOLD BRIDGE: Specification → Railway Reality

## What PAP Was Supposed To Be

The Percept-Action Protocol defines a radical UI paradigm:
"The UI is an organ of BioLLM, not a client of BioLLM."

Three endpoints. No floating panels. The manifold IS the interface.

```
GET  /api/pap/percept   → PerceptPacket (everything the retina sees)
POST /api/pap/command   → MotorCommand → WORMReceipt (every action audited)
GET  /api/pap/stream    → SSE (live percept deltas at 20Hz)
```

Semantic regions are PLACES you navigate to — not tabs you click:
- Metabolism at (30, 30, 128) — ATP, stress, homeostasis
- Active Memory at (200, 128, 128) — hot basins
- Memory Archive at (230, 128, 60) — cold storage
- Constitution at (128, 220, 220) — sovereign principles
- Cognition at (128, 128, 128) — query processing, tower grid
- Crystallization at (128, 60, 128) — output formation
- Audit Trail at (60, 200, 128) — WORM receipts
- Telemetry at (60, 128, 200) — Kondo, SNR, phase coherence
- Lorenz Heart at (128, 128, 30) — chaotic heartbeat


## What Actually Happened

The Replit agent couldn't maintain the PAP contract across sessions.
Instead of a manifold-native UI, it built a traditional tab-based
dashboard (Overview, Self-Awareness, L5 Observers, Policies, Gates,
WORM, Socratic Training) that polls scattered endpoints. The tabs
show mostly zeros because the wiring between UI and organism broke
repeatedly.

What IS working:
- WORM tab: 2,527 real chain entries including ANAMNESIS_CORRECTION
  events from the Socratic learning loop
- Self-Awareness tab: Shows COGITO/ERGO_SUM basins at initial
  positions with correct mass/attraction values
- Genesis anchor: Correctly recorded (1/28/2026, symbiosis_constitution_v1.0)

What is NOT working:
- Overview: All zeros (no events flowing to UI)
- Socratic Training: Stopped, 0 sessions (backend runs via heartbeat
  but UI doesn't connect to its API)
- Integrity: "Invalid" (hash chain verification failing)
- Self-Coherence: 0% (strange loop not converging through UI path)
- All tab-based — no manifold navigation, no spatial interaction


## What the Railway API Actually Exposes

### PAP Core (from pap-routes.ts — DEPLOYED)
```
GET  /api/pap/percept   → PerceptPacket
POST /api/pap/command   → MotorCommandResponse
GET  /api/pap/stream    → SSE
```

### Somatic (from pap-server-somatic.ts — DEPLOYED)
```
GET  /api/somatic         → Full somatic state (winner, coherence,
                             entropy, orbit, stress, cognitive load)
GET  /api/somatic/summary → Dashboard-optimized summary
```

### Learning Loop (from socratic-learning-loop.ts — DESIGNED, NOT WIRED)
```
GET  /api/learning/socratic-loop/stats   → Loop statistics
POST /api/learning/socratic-loop/cycle   → Trigger dialogue cycle
POST /api/learning/socratic-loop/single  → Run single thesis
```

### Ingestion (from ingest-routes.ts — DEPLOYED)
```
POST /api/ingest/analyze     → Analyze document
POST /api/ingest/pdf         → Begin PDF digestion
POST /api/ingest/text        → Begin text digestion
GET  /api/ingest/progress/:id → Digestion progress
GET  /api/ingest/active      → Active digestions
POST /api/ingest/cancel/:id  → Cancel digestion
GET  /api/ingest/stream      → SSE for digestion
```


## The Real Problem

The PAP specification is architecturally correct — the PerceptPacket
contains EVERYTHING the UI needs (telemetry, basins, tower grid,
phase-lock state, crystallization progress, WORM receipts, alerts).
The SSE stream pushes updates at 20Hz. Motor commands provide the
complete interaction vocabulary.

The problem is that the Replit UI never connected to these endpoints.
Instead it built a parallel set of tab-specific fetches to scattered
endpoints, many of which return empty data because they're not wired
to the organism internals.

The fix isn't to patch the tab UI. The fix is to build a frontend
that actually consumes the PAP contract — connecting to /api/pap/percept
and /api/pap/stream and rendering whatever the organism sends.


## What a PAP-Native Dashboard Needs

### Phase 1: Instrument Panel (What to build now)

Before the full manifold navigation UI, the organism needs a dashboard
that actually shows live data from the running system. This connects
to the PAP endpoints that exist and renders the PerceptPacket fields
that carry real information.

The dashboard should show:

**Vital Signs** (from PerceptPacket.telemetry):
- ATP level and capacity
- Stress level
- Coherence
- Kondo temperature / screening / conductance
- Global SNR
- Vote ratio
- Lorenz state visualization
- Heartbeat BPM

**Basin Map** (from PerceptPacket.gravityWells):
- All gravity wells with position, depth, width
- Denomination (CONSTITUTIONAL, REFLEX, KNOWLEDGE, EPHEMERAL)
- Decay ratio and activation count
- Luminescence (recent activity)

**Tower Grid** (from PerceptPacket.towerGrid):
- Total vs active towers
- Decoherence state and phase
- Phase-lock status

**Query State** (from PerceptPacket.currentQuery):
- Current query text and semantic position
- Processing state (IDLE → NAVIGATING → LOCKED → CRYSTALLIZING)
- Crystallization progress

**Learning Loop** (from /api/learning/socratic-loop/stats):
- Total dialogues, syntheses, anamneses, aporias
- Corridor weights (Hebbian table state)
- CrossDialogueMemory deposits
- Current thesis and phase

**WORM Chain** (from PerceptPacket.recentReceipts):
- Chain length and head
- Recent receipts with transition types
- Genesis anchor info

**Self-Awareness** (from /api/somatic/summary):
- COGITO and ERGO_SUM basin positions
- Strange loop status
- Self-coherence metric
- Basin distance


### Phase 2: Manifold View (What to build next)

The spatial manifold where you navigate to semantic regions.
This is the full PAP vision — no tabs, just space:

- 2D projection of Babel space (UV plane default)
- Semantic regions as gravitational zones with colored halos
- Basins as gravity wells that distort the grid
- Towers as a grid of dots with luminescence
- Query trajectory visualization
- Navigation via click/drag (emits NAVIGATE motor commands)
- Basin interaction via hover/click (emits PROBE_BASIN)
- Query submission at Cognition region center


### Phase 3: Motor Commands (What to build last)

Full motor command vocabulary:
- NAVIGATE, ZOOM, ROTATE, SET_PROJECTION
- SUBMIT_QUERY, CANCEL_QUERY
- MODULATE_BIAS, CLAMP_BASIN
- BALLOON_MEMORY, CONDENSE_MEMORY
- PROBE_RECEIPT, PROBE_BASIN
- REINFORCE_BASIN
- TGA1_VETO, TGA1_ATTEST


## Integration Path for Cursor Agent

### Step 1: Create /client/src/hooks/usePAP.ts

```typescript
/**
 * React hook that connects to PAP endpoints.
 * Returns live PerceptPacket and motor command dispatcher.
 */
export function usePAP() {
  const [percept, setPercept] = useState<PerceptPacket | null>(null);
  const [connected, setConnected] = useState(false);
  
  useEffect(() => {
    // Initial fetch
    fetch('/api/pap/percept').then(r => r.json()).then(setPercept);
    
    // SSE stream for live updates
    const eventSource = new EventSource('/api/pap/stream');
    eventSource.onmessage = (e) => {
      const event = JSON.parse(e.data);
      if (event.type === 'PERCEPT_FULL') {
        setPercept(event.percept);
      } else if (event.type === 'PERCEPT_DELTA') {
        setPercept(prev => prev ? { ...prev, ...event.delta } : prev);
      }
    };
    eventSource.onopen = () => setConnected(true);
    eventSource.onerror = () => setConnected(false);
    
    return () => eventSource.close();
  }, []);
  
  const sendCommand = async (payload: MotorCommandPayload) => {
    const response = await fetch('/api/pap/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: payload.type,
        payload,
        authorityContext: 'AUXILIARY',
      }),
    });
    return response.json();
  };
  
  return { percept, connected, sendCommand };
}
```

### Step 2: Create /client/src/hooks/useLearningLoop.ts

```typescript
/**
 * Polls the learning loop stats endpoint.
 */
export function useLearningLoop(intervalMs = 5000) {
  const [stats, setStats] = useState(null);
  
  useEffect(() => {
    const poll = async () => {
      try {
        const r = await fetch('/api/learning/socratic-loop/stats');
        const data = await r.json();
        if (data.success) setStats(data.data);
      } catch {}
    };
    poll();
    const id = setInterval(poll, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  
  return stats;
}
```

### Step 3: Wire Learning Loop Endpoints (SERVER SIDE)

The learning loop endpoints are commented out in the wiring guide.
Uncomment and wire them in the Express app:

```typescript
// In server/routes.ts or equivalent:
import { learningLoop } from './integration/organism-wiring';

app.get('/api/learning/socratic-loop/stats', (req, res) => {
  res.json({ success: true, data: learningLoop.getStats() });
});

app.post('/api/learning/socratic-loop/cycle', async (req, res) => {
  await learningLoop.runDialogueCycle();
  res.json({ success: true, data: learningLoop.getStats() });
});

app.post('/api/learning/socratic-loop/single', async (req, res) => {
  const { thesis } = req.body;
  const dialogue = await learningLoop.runSingle(thesis);
  res.json({ success: true, data: dialogue });
});
```

### Step 4: Build the Dashboard Component

See the React artifact built alongside this document.
It connects to the PAP endpoints and renders live organism state.
