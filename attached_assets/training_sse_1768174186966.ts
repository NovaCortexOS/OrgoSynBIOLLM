/**
 * LIVE TRAINING SSE ENDPOINT
 * ==========================
 * 
 * Server-Sent Events for real-time training visualization.
 * 
 * Add to your Express routes:
 *   import { setupTrainingSSE } from './training_sse';
 *   setupTrainingSSE(app);
 */

import { Request, Response, Application } from 'express';

// Store connected clients
const clients: Set<Response> = new Set();

// Training state
let trainingState = {
  running: false,
  session: 0,
  generation: 0,
  fitness: 0,
  bestFitness: 0,
  cacheSize: 0,
  neuronsActive: 0,
  totalNeurons: 22,
  poolActivations: {} as Record<string, { active: number; total: number }>,
  recentLogs: [] as string[],
  startTime: 0,
  corpusId: 0,
  corpusName: ''
};

/**
 * Broadcast update to all connected clients
 */
export function broadcastTrainingUpdate(update: Partial<typeof trainingState>): void {
  trainingState = { ...trainingState, ...update };
  
  const message = `data: ${JSON.stringify(trainingState)}\n\n`;
  
  clients.forEach(client => {
    try {
      client.write(message);
    } catch (e) {
      clients.delete(client);
    }
  });
}

/**
 * Add a log message
 */
export function addTrainingLog(message: string): void {
  const timestamp = new Date().toLocaleTimeString();
  const logEntry = `[${timestamp}] ${message}`;
  
  trainingState.recentLogs = [
    logEntry,
    ...trainingState.recentLogs.slice(0, 49) // Keep last 50
  ];
  
  broadcastTrainingUpdate({ recentLogs: trainingState.recentLogs });
}

/**
 * Setup SSE endpoint
 */
export function setupTrainingSSE(app: Application): void {
  
  // SSE endpoint for live updates
  app.get('/api/biollm/training/live', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    
    // Send initial state
    res.write(`data: ${JSON.stringify(trainingState)}\n\n`);
    
    // Add to clients
    clients.add(res);
    
    // Remove on disconnect
    req.on('close', () => {
      clients.delete(res);
    });
  });

  // Start autonomous training
  app.post('/api/biollm/training/start', async (req: Request, res: Response) => {
    if (trainingState.running) {
      return res.json({ error: 'Training already running' });
    }
    
    const { corpusId = 20, generations = 30, sessions = 100 } = req.body;
    
    trainingState.running = true;
    trainingState.startTime = Date.now();
    trainingState.corpusId = corpusId;
    trainingState.session = 0;
    
    addTrainingLog(`Starting autonomous training on corpus ${corpusId}`);
    
    // Run training in background
    runAutonomousTraining(corpusId, generations, sessions).catch(console.error);
    
    res.json({ status: 'started', corpusId, sessions });
  });

  // Stop training
  app.post('/api/biollm/training/stop', (req: Request, res: Response) => {
    trainingState.running = false;
    addTrainingLog('Training stopped by user');
    res.json({ status: 'stopped' });
  });

  // Get current state
  app.get('/api/biollm/training/status', (req: Request, res: Response) => {
    res.json(trainingState);
  });
}

/**
 * Run autonomous training with live updates
 */
async function runAutonomousTraining(
  corpusId: number,
  generationsPerSession: number,
  maxSessions: number
): Promise<void> {
  
  for (let session = 1; session <= maxSessions && trainingState.running; session++) {
    trainingState.session = session;
    addTrainingLog(`Session ${session}/${maxSessions} starting...`);
    
    // Simulate generation-by-generation training
    for (let gen = 1; gen <= generationsPerSession && trainingState.running; gen++) {
      trainingState.generation = gen;
      
      // Call your actual training function here
      // const result = await trainOneGeneration(corpusId);
      
      // Simulated update (replace with real training call)
      const fitness = 0.85 + Math.random() * 0.10;
      trainingState.fitness = fitness;
      trainingState.bestFitness = Math.max(trainingState.bestFitness, fitness);
      
      // Simulated pool activations
      trainingState.poolActivations = {
        SENSORY: { active: Math.floor(Math.random() * 4) + 1, total: 4 },
        CRITIC: { active: Math.floor(Math.random() * 3), total: 3 },
        INTEGRATOR: { active: Math.floor(Math.random() * 4) + 1, total: 4 },
        VALIDATOR: { active: Math.floor(Math.random() * 2), total: 2 },
        MEMORY: { active: Math.floor(Math.random() * 3) + 1, total: 3 },
        RELAY: { active: Math.floor(Math.random() * 4) + 1, total: 4 },
        OUTPUT: { active: Math.floor(Math.random() * 2) + 1, total: 2 }
      };
      
      trainingState.neuronsActive = Object.values(trainingState.poolActivations)
        .reduce((sum, p) => sum + p.active, 0);
      
      broadcastTrainingUpdate({});
      
      // Small delay between generations
      await sleep(100);
    }
    
    // Update cache size
    trainingState.cacheSize += Math.floor(Math.random() * 5) + 1;
    
    addTrainingLog(`Session ${session} complete. Fitness: ${trainingState.fitness.toFixed(4)}, Cache: ${trainingState.cacheSize}`);
    
    // Pause between sessions
    await sleep(2000);
  }
  
  trainingState.running = false;
  addTrainingLog('Training complete!');
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export { trainingState };
