# L5 SPECIFICATION: Frontend PAP Migration

## THE PARADIGM SHIFT

**Before:** Floating panels overlaid on manifold (conventional dashboard)
**After:** Manifold IS the UI - navigation through Babel space IS interaction

---

## PHASE 1: Remove Floating Panels

### Components to Remove

```
client/src/components/
├── MetabolicStatus.tsx      → DELETE (navigate to Metabolism region instead)
├── CubeNavigation.tsx       → TRANSFORM (cube is vessel, not panel)
├── ConstitutionalTraining.tsx → DELETE (navigate to Constitution region instead)
├── DialogueThread.tsx       → TRANSFORM (appears when in Cognition region)
└── Any other floating Card  → DELETE or TRANSFORM to region-based
```

### What Replaces Them

Nothing "replaces" them. The information EXISTS at semantic coordinates.
- Want ATP? Navigate to (30, 30, 128) - Metabolism region
- Want to train? Navigate to (128, 220, 220) - Constitution region
- Want to query? Navigate to (128, 128, 128) - Cognition region

---

## PHASE 2: The New ManifoldCanvas

### Single Component Architecture

```typescript
// client/src/components/ImmersedManifold.tsx
// This is the ONLY UI component

interface ImmersedManifoldProps {
  // No props - it gets everything from PAP stream
}

function ImmersedManifold() {
  const [percept, setPercept] = useState<PerceptPacket | null>(null);
  const [stream, setStream] = useState<EventSource | null>(null);
  
  // Connect to PAP stream on mount
  useEffect(() => {
    const es = new EventSource('/api/pap/stream');
    es.onmessage = (e) => setPercept(JSON.parse(e.data));
    setStream(es);
    return () => es.close();
  }, []);
  
  // Render ONLY what the percept contains
  return (
    <canvas ref={canvasRef} className="w-full h-full" />
  );
}
```

### Rendering Rules

The frontend renders EXACTLY what the PerceptPacket contains:

1. **Viewport** → Camera position in the manifold
2. **Regions** → Fixed landmarks (always visible, dimmed when far)
3. **GravityWells** → Basins with depth/width (distort grid)
4. **TowerGrid** → Semantic towers (glow based on activity)
5. **PhaseLock** → Beam connecting winner to evidence
6. **Telemetry** → Ambient effects (Lorenz heartbeat, ATP glow)
7. **Alerts** → Temporary overlays that fade

**The frontend does NOT:**
- Compute positions
- Decide what to show
- Manage state
- Interpret data

---

## PHASE 3: Navigation as Interaction

### Movement Controls

```typescript
// Keyboard
WASD or Arrow Keys → Pan viewport
Q/E → Rotate viewport
Scroll → Zoom in/out
Space → Reset to Cognition center (128, 128, 128)

// Mouse
Click + Drag → Pan
Right-click + Drag → Rotate
Scroll wheel → Zoom
Click on Region → Navigate to region center
Click on Basin → Navigate to basin, emit PROBE_BASIN command

// Touch (mobile)
Single finger drag → Pan
Two finger pinch → Zoom
Two finger rotate → Rotate
Tap on Region/Basin → Navigate there
```

### Motor Command Emission

Every interaction emits a MotorCommand:

```typescript
// Pan viewport
onPan(delta) {
  const newCenter = {
    u: percept.viewport.center.u + delta.x,
    v: percept.viewport.center.v + delta.y,
    w: percept.viewport.center.w
  };
  emitCommand({ type: 'NAVIGATE', target: newCenter });
}

// Click on region
onRegionClick(region) {
  emitCommand({ type: 'NAVIGATE', target: region.center, immediate: true });
}

// Click on basin
onBasinClick(basin) {
  emitCommand({ type: 'NAVIGATE', target: basin.center });
  emitCommand({ type: 'PROBE_BASIN', basinId: basin.id });
}
```

---

## PHASE 4: Region-Based Information Display

### When You're IN a Region

Information appears as **ambient overlays** when you're within a region's radius.

#### Metabolism Region (30, 30, 128) r=25

When `distance(viewport.center, metabolismRegion.center) < 25`:

```
┌─────────────────────────────────────────┐
│                                         │
│     ████████████████████░░░░  ATP 82%   │
│                                         │
│     Stress: ▁▂▃▂▁▂▃▅▆▅▃▂  (0.23)       │
│                                         │
│     Lorenz: ♥ 67 BPM                    │
│                                         │
│     [Navigate away to dismiss]          │
│                                         │
└─────────────────────────────────────────┘
```

This is NOT a panel - it's information that EXISTS at this location.

#### Constitution Region (128, 220, 220) r=35

When in this region:

```
┌─────────────────────────────────────────┐
│                                         │
│  ⚖️ CONSTITUTION                        │
│                                         │
│  Sovereignty Basins: 3                  │
│  • Human Sovereignty (α=9.2, σ=58)      │
│  • Cognitive Sanctuary (α=8.7, σ=55)    │
│  • Data Rights (α=8.1, σ=52)            │
│                                         │
│  [Drop .txt/.json/.md to train]         │
│                                         │
└─────────────────────────────────────────┘
```

#### Cognition Region (128, 128, 128) r=50

When in this region:

```
┌─────────────────────────────────────────┐
│                                         │
│  🧠 COGNITION                           │
│                                         │
│  Query: [____________________________]  │
│                                         │
│  Phase Lock: IDLE                       │
│  Towers Active: 47/512                  │
│                                         │
└─────────────────────────────────────────┘
```

#### Memory Hot Region (200, 128, 128) r=40

When in this region:

```
┌─────────────────────────────────────────┐
│                                         │
│  🔥 ACTIVE MEMORY                       │
│                                         │
│  Hot Basins: 7                          │
│  Total Depth: 54.3                      │
│  Avg Decay: 2.3%                        │
│                                         │
│  [Click basin to inspect]               │
│                                         │
└─────────────────────────────────────────┘
```

---

## PHASE 5: The Cube as Vessel

### No Separate Cube Panel

The Rubik's Cube is NOT a panel you control. It IS your vessel.

```typescript
// The cube visualization follows viewport.center
// Cube moves are HOW you navigate

// R move → Navigate in +U direction
// L move → Navigate in -U direction
// U move → Navigate in +V direction
// D move → Navigate in -V direction
// F move → Navigate in +W direction
// B move → Navigate in -W direction

function onCubeMove(move: string) {
  const delta = MOVE_TO_DIRECTION[move]; // Maps R→+U, L→-U, etc.
  const current = percept.viewport.center;
  const target = {
    u: clamp(current.u + delta.u * STEP_SIZE, 0, 255),
    v: clamp(current.v + delta.v * STEP_SIZE, 0, 255),
    w: clamp(current.w + delta.w * STEP_SIZE, 0, 255),
  };
  emitCommand({ type: 'NAVIGATE', target });
}
```

### Visual Representation

The cube floats at the center of the viewport. It shows:
- Current orientation (reflects navigation history)
- Resonance frequency (from Kondo screening)
- Address (Babel coordinate hash)
- Babel text (decoded from current position)

This is NOT a control panel - it's your avatar in the space.

---

## PHASE 6: Visual Language

### Grid Distortion

Gravity wells bend the grid lines toward them:

```
Normal grid:        With basin:
┼───┼───┼───┼       ┼───┼───┼───┼
│   │   │   │       │   │ ╲ │   │
┼───┼───┼───┼       ┼───┼──╲┼───┼
│   │   │   │       │   │   ◉   │  ← Basin pulls grid
┼───┼───┼───┼       ┼───┼──╱┼───┼
│   │   │   │       │   │ ╱ │   │
┼───┼───┼───┼       ┼───┼───┼───┼
```

### Luminescence

- **Towers** glow based on signal strength (0-1)
- **Basins** glow based on recent activity (decays over time)
- **Regions** have ambient glow (always visible as landmarks)
- **Phase-lock beam** is high-contrast when locked

### Lorenz Heartbeat

The entire manifold subtly pulses with the Lorenz attractor:
- Background color shifts slightly
- Grid lines breathe
- This is the organism's PULSE - always visible

---

## PHASE 7: File Structure

```
client/src/
├── App.tsx                      # Just renders ImmersedManifold
├── components/
│   ├── ImmersedManifold.tsx     # THE component
│   ├── renderers/
│   │   ├── GridRenderer.ts      # WebGL grid with distortion
│   │   ├── BasinRenderer.ts     # Gravity well visualization
│   │   ├── TowerRenderer.ts     # Semantic tower dots
│   │   ├── RegionRenderer.ts    # Landmark regions
│   │   ├── PhaseLockRenderer.ts # Lock beam
│   │   └── CubeRenderer.ts      # Vessel visualization
│   └── overlays/
│       ├── RegionOverlay.tsx    # Info when IN a region
│       └── AlertOverlay.tsx     # Temporary alerts
├── hooks/
│   ├── usePAPStream.ts          # SSE connection to /api/pap/stream
│   └── useMotorCommands.ts      # Command emission
├── pap/
│   └── pap-types.ts             # Shared types (from backend)
└── index.tsx
```

---

## PHASE 8: Implementation Order

```
1. [ ] Create pap-types.ts (copy from backend, shared types)
2. [ ] Create usePAPStream.ts hook
3. [ ] Create useMotorCommands.ts hook
4. [ ] Create ImmersedManifold.tsx shell
5. [ ] Create GridRenderer.ts (basic grid first)
6. [ ] Create RegionRenderer.ts (show landmarks)
7. [ ] Add navigation controls (keyboard/mouse)
8. [ ] Create BasinRenderer.ts (gravity wells)
9. [ ] Create RegionOverlay.tsx (info when in region)
10. [ ] Create CubeRenderer.ts (vessel at center)
11. [ ] Add grid distortion effect
12. [ ] Add Lorenz heartbeat pulse
13. [ ] Remove old components (MetabolicStatus, etc.)
14. [ ] Wire App.tsx to only render ImmersedManifold
```

---

## ACCEPTANCE CRITERIA

### Navigation Works
- [ ] WASD/Arrows move viewport through Babel space
- [ ] Clicking region navigates to its center
- [ ] Every navigation emits WORM receipt

### Regions Show Information
- [ ] Entering Metabolism region shows ATP/stress
- [ ] Entering Constitution region shows sovereignty basins
- [ ] Entering Cognition region shows query input
- [ ] Exiting region hides the overlay

### Cube is Vessel
- [ ] Cube moves translate to navigation
- [ ] Cube displays current Babel address
- [ ] No separate cube control panel exists

### No Floating Panels
- [ ] MetabolicStatus.tsx deleted
- [ ] ConstitutionalTraining.tsx deleted
- [ ] No Card components floating over canvas
- [ ] Manifold canvas is 100% of viewport

### PAP Protocol Only
- [ ] Frontend ONLY uses /api/pap/percept and /api/pap/command
- [ ] No other API calls from frontend
- [ ] All state comes from PerceptPacket stream

---

## THE RESULT

When complete, the user experience is:

1. **Open app** → See the manifold, you're at Cognition center
2. **Press W** → Move toward Constitution region
3. **Arrive at Constitution** → See sovereignty basins, training options
4. **Press S** → Move back toward Cognition
5. **Type query** → Phase-lock visualization activates
6. **Navigate to Memory** → See your basins as gravity wells
7. **Click a basin** → Probe it, see details
8. **Navigate to Metabolism** → See ATP, stress, Lorenz heartbeat

There are no "panels to open" or "buttons to click" (except within regions).
The manifold IS the interface. Navigation IS interaction.

---

## TIMELINE ESTIMATE

- Phase 1-4 (Core structure): 2-3 hours
- Phase 5-6 (Cube + Visuals): 2-3 hours  
- Phase 7-8 (Polish + Cleanup): 1-2 hours

**Total: ~6-8 hours of focused work**

---

Ready to begin implementation?
