/**
 * LIVE TRAINING SSE ENDPOINT
 * ==========================
 * 
 * Server-Sent Events for real-time training visualization.
 */

import { Request, Response, Application } from 'express';

const clients: Set<Response> = new Set();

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
  corpusName: '',
  maxSessions: 100,
  generationsPerSession: 30,
};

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

export function addTrainingLog(message: string): void {
  const now = new Date();
  const date = now.toISOString().split('T')[0];
  const time = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  const logEntry = `[${date} ${time}] ${message}`;
  
  trainingState.recentLogs = [
    logEntry,
    ...trainingState.recentLogs.slice(0, 49)
  ];
  
  broadcastTrainingUpdate({ recentLogs: trainingState.recentLogs });
}

export function setupTrainingSSE(app: Application): void {
  
  app.get('/api/biollm/training/live', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    
    // Send actual cache size on connect
    try {
      const { globalEmbeddingCache } = await import('../decoder/embedding_cache');
      trainingState.cacheSize = globalEmbeddingCache.getStats().size;
    } catch (e) {}
    
    res.write(`data: ${JSON.stringify(trainingState)}\n\n`);
    
    clients.add(res);
    
    req.on('close', () => {
      clients.delete(res);
    });
  });

  app.post('/api/biollm/training/start', async (req: Request, res: Response) => {
    if (trainingState.running) {
      return res.json({ error: 'Training already running' });
    }
    
    const { corpusId = 20, generations = 30, sessions = 100 } = req.body;
    
    trainingState.running = true;
    trainingState.startTime = Date.now();
    trainingState.corpusId = corpusId;
    trainingState.session = 0;
    trainingState.maxSessions = sessions;
    trainingState.generationsPerSession = generations;
    trainingState.bestFitness = 0;
    
    addTrainingLog(`Starting autonomous training on corpus ${corpusId}`);
    
    runAutonomousTraining(corpusId, generations, sessions).catch(console.error);
    
    res.json({ status: 'started', corpusId, sessions });
  });

  app.post('/api/biollm/training/stop', (req: Request, res: Response) => {
    trainingState.running = false;
    addTrainingLog('Training stopped by user');
    res.json({ status: 'stopped' });
  });

  app.get('/api/biollm/training/status', (req: Request, res: Response) => {
    res.json(trainingState);
  });
}

export async function runAutonomousTraining(
  corpusId: number,
  generationsPerSession: number,
  maxSessions: number
): Promise<void> {
  const { NetworkCorpusTrainer } = await import('./network_training');
  const { saveAll } = await import('../decoder/persistence');
  const { globalEmbeddingCache } = await import('../decoder/embedding_cache');
  
  for (let session = 1; session <= maxSessions && trainingState.running; session++) {
    trainingState.session = session;
    addTrainingLog(`Session ${session}/${maxSessions} starting...`);
    
    try {
      const trainer = new NetworkCorpusTrainer({
        generations: generationsPerSession,
        populationSize: 50,
        onGeneration: (gen, fitness, network) => {
          trainingState.generation = gen;
          trainingState.fitness = fitness.totalFitness;
          trainingState.bestFitness = Math.max(trainingState.bestFitness, fitness.totalFitness);
          trainingState.neuronsActive = Math.round(fitness.avgNeuronsActivated);
          
          trainingState.poolActivations = {
            SENSORY: { active: Math.min(4, Math.round(fitness.avgNeuronsActivated * 0.18)), total: 4 },
            CRITIC: { active: Math.round(fitness.inhibitoryBalance * 3), total: 3 },
            INTEGRATOR: { active: Math.min(4, Math.round(fitness.diversity * 400)), total: 4 },
            VALIDATOR: { active: Math.round(fitness.arcConsistency * 2), total: 2 },
            MEMORY: { active: Math.min(3, Math.round(fitness.contentQuality * 3)), total: 3 },
            RELAY: { active: Math.min(4, Math.round(fitness.avgNeuronsActivated * 0.18)), total: 4 },
            OUTPUT: { active: fitness.collapseDetected ? 1 : 2, total: 2 }
          };
          
          broadcastTrainingUpdate({});
        }
      });
      
      const result = await trainer.train(generationsPerSession, 50, 8, corpusId);
      
      trainingState.cacheSize = globalEmbeddingCache.getStats().size;
      
      if (session % 5 === 0) {
        saveAll();
        addTrainingLog(`Checkpoint saved at session ${session}`);
      }
      
      addTrainingLog(`Session ${session} complete. Fitness: ${result.bestFitness.totalFitness.toFixed(4)}, Cache: ${trainingState.cacheSize}`);
      
    } catch (error) {
      addTrainingLog(`Session ${session} error: ${error}`);
    }
    
    await sleep(1000);
  }
  
  trainingState.running = false;
  saveAll();
  addTrainingLog('Training complete! Final save done.');
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export { trainingState };
