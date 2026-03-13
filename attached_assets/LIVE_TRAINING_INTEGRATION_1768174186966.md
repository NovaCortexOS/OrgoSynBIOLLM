# Live Training Dashboard Integration

## What You Get

A real-time dashboard showing:
- **Fitness chart** - Live graph of training progress
- **Session/Generation counters** - Current position in training
- **Neuron visualization** - Which neurons are firing
- **Pool activations** - Per-pool breakdown with color coding
- **Cache size** - Growing knowledge base
- **Live logs** - Streaming training output

## Files to Add

```
server/
  biollm/
    training/
      training_sse.ts       ← Server-Sent Events endpoint
      
client/
  components/
    LiveTrainingDashboard.tsx  ← React component
```

## Backend Integration

### 1. Add SSE endpoint to your Express app

```typescript
// In server/index.ts or routes file:
import { setupTrainingSSE, broadcastTrainingUpdate, addTrainingLog } from './biollm/training/training_sse';

// After creating Express app:
setupTrainingSSE(app);
```

### 2. Hook into your actual training loop

```typescript
// In your training manager, emit updates:
import { broadcastTrainingUpdate, addTrainingLog } from './training_sse';

async function trainGeneration(corpusId: number, generation: number) {
  // Your existing training code...
  const result = await evolve(population);
  
  // Broadcast update
  broadcastTrainingUpdate({
    generation,
    fitness: result.bestFitness,
    bestFitness: Math.max(state.bestFitness, result.bestFitness),
    neuronsActive: result.activeNeurons,
    poolActivations: result.poolBreakdown,
    cacheSize: decoderCache.size
  });
  
  // Log milestone
  if (generation % 10 === 0) {
    addTrainingLog(`Gen ${generation}: fitness ${result.bestFitness.toFixed(4)}`);
  }
}
```

## Frontend Integration

### 1. Add route for dashboard

```typescript
// In your router:
import LiveTrainingDashboard from './components/LiveTrainingDashboard';

<Route path="/training" element={<LiveTrainingDashboard />} />
```

### 2. Or embed in existing page

```tsx
import LiveTrainingDashboard from './components/LiveTrainingDashboard';

function App() {
  return (
    <div>
      <YourExistingUI />
      <LiveTrainingDashboard />
    </div>
  );
}
```

## API Endpoints Created

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/biollm/training/live` | GET | SSE stream of training updates |
| `/api/biollm/training/start` | POST | Start autonomous training |
| `/api/biollm/training/stop` | POST | Stop training |
| `/api/biollm/training/status` | GET | Current training state |

## Start Training Request

```bash
curl -X POST http://localhost:3000/api/biollm/training/start \
  -H "Content-Type: application/json" \
  -d '{
    "corpusId": 20,
    "sessions": 100,
    "generations": 30
  }'
```

## What the UI Shows

```
┌─────────────────────────────────────────────────────────────────────────┐
│ 🧠 BioLLM Live Training                        ● TRAINING    [Stop]    │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  Progress          │  Fitness Over Time            │  Pool Activations  │
│  ────────          │  ══════════════════           │  ────────────────  │
│  Session: 47/100   │     ▄▄▅▅▆▆▇▇▇█               │  SENSORY   ●●●○    │
│  ████████████░░░░  │    ▃▄▄▅▅▆▆▇▇▇▇               │  CRITIC    ●●○     │
│                    │   ▂▃▃▄▄▅▅▆▆▇▇▇               │  INTEGR    ●●●●    │
│  Generation: 24/30 │  ▁▂▂▃▃▄▄▅▅▆▆▆▇               │  VALID     ●○      │
│  ████████████████░ │ ▁▁▂▂▃▃▄▄▅▅▆▆▆▇               │  MEMORY    ●●●     │
│                    │ ──────────────────            │  RELAY     ●●●○    │
│  Metrics           │ 0%        50%       100%      │  OUTPUT    ●●      │
│  ────────          │                               │                    │
│  Fitness: 94.2%    │                               │                    │
│  Best:    95.1%    │                               │                    │
│  Cache:   1,247    │                               │                    │
│  Runtime: 23m      │                               │                    │
│                                                                         │
├─────────────────────────────────────────────────────────────────────────┤
│ Training Log                                                            │
│ [12:34:56] Session 47 complete. Fitness: 0.9423, Cache: 1247           │
│ [12:34:51] Gen 30: fitness 0.9423                                       │
│ [12:34:45] Gen 20: fitness 0.9398                                       │
│ [12:34:39] Gen 10: fitness 0.9301                                       │
└─────────────────────────────────────────────────────────────────────────┘
```

## Colors

- **Green**: SENSORY pool, positive metrics
- **Red**: CRITIC pool
- **Blue**: INTEGRATOR pool  
- **Purple**: VALIDATOR pool
- **Amber**: MEMORY pool
- **Cyan**: RELAY pool
- **Pink**: OUTPUT pool

Watch the neurons light up as your system learns.
