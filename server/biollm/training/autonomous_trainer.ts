/**
 * AUTONOMOUS TRAINING DAEMON
 * ==========================
 * 
 * Runs continuously, cycling through corpora, evolving the network,
 * and populating the decoder cache without human intervention.
 * 
 * Usage:
 *   npx tsx server/biollm/training/autonomous_trainer.ts
 * 
 * Or add to package.json:
 *   "scripts": { "train:auto": "tsx server/biollm/training/autonomous_trainer.ts" }
 */

interface TrainingConfig {
  corporaIds: number[];
  generationsPerSession: number;
  pauseBetweenSessions: number;
  convergenceThreshold: number;
  maxSessionsPerCorpus: number;
  saveInterval: number;
  targetCacheSize: number;
  apiBase: string;
}

const DEFAULT_CONFIG: TrainingConfig = {
  corporaIds: [20, 1, 3, 5, 11, 13, 15, 16, 17], // All available corpora
  generationsPerSession: 30,
  pauseBetweenSessions: 3000, // 3 seconds
  convergenceThreshold: 0.92,
  maxSessionsPerCorpus: 10,
  saveInterval: 5,
  targetCacheSize: 5000,
  apiBase: 'http://localhost:5000' // Replit uses port 5000
};

class AutonomousTrainer {
  private config: TrainingConfig;
  private currentCorpusIndex: number = 0;
  private sessionsOnCurrentCorpus: number = 0;
  private totalSessions: number = 0;
  private running: boolean = false;
  private stats: {
    totalGenerations: number;
    bestFitness: number;
    cacheSize: number;
    startTime: number;
  };

  constructor(config: Partial<TrainingConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.stats = {
      totalGenerations: 0,
      bestFitness: 0,
      cacheSize: 0,
      startTime: Date.now()
    };
  }

  async start(): Promise<void> {
    this.running = true;
    console.log('═'.repeat(70));
    console.log('AUTONOMOUS TRAINING DAEMON STARTED');
    console.log('═'.repeat(70));
    console.log(`Corpora queue: ${this.config.corporaIds.join(', ')}`);
    console.log(`Generations per session: ${this.config.generationsPerSession}`);
    console.log(`Convergence threshold: ${this.config.convergenceThreshold}`);
    console.log(`Target cache size: ${this.config.targetCacheSize}`);
    console.log('═'.repeat(70));
    console.log('Press Ctrl+C to stop\n');

    process.on('SIGINT', () => this.stop());
    process.on('SIGTERM', () => this.stop());

    while (this.running) {
      try {
        await this.runTrainingSession();
        await this.checkAndRotateCorpus();
        await this.maybeSlowDown();
        await this.sleep(this.config.pauseBetweenSessions);
      } catch (error) {
        console.error('Training error:', error);
        await this.sleep(10000);
      }
    }

    console.log('\nAutonomous training stopped.');
    this.printFinalStats();
  }

  stop(): void {
    console.log('\nShutting down gracefully...');
    this.running = false;
  }

  private async runTrainingSession(): Promise<void> {
    const corpusId = this.config.corporaIds[this.currentCorpusIndex];
    this.totalSessions++;
    this.sessionsOnCurrentCorpus++;

    console.log(`\n[Session ${this.totalSessions}] Training on corpus ${corpusId}...`);

    // Import SSE broadcast functions for live dashboard
    const { broadcastTrainingUpdate, addTrainingLog } = await import('./training_sse');
    
    // Broadcast session start to live dashboard
    broadcastTrainingUpdate({
      running: true,
      session: this.totalSessions,
      generation: 0,
      corpusId,
      maxSessions: 100,
      generationsPerSession: this.config.generationsPerSession,
      startTime: this.stats.startTime,
    });
    addTrainingLog(`Session ${this.totalSessions}: Training on corpus ${corpusId}`);

    try {
      const response = await fetch(`${this.config.apiBase}/api/biollm/train`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          corpusId,
          generations: this.config.generationsPerSession,
          population: 4, // Smaller population for responsiveness
          samples: 5, // Fewer samples per batch
        })
      });

      if (!response.ok) {
        throw new Error(`Training API returned ${response.status}`);
      }

      const result = await response.json();
      
      this.stats.totalGenerations += this.config.generationsPerSession;
      if (result.bestFitness > this.stats.bestFitness) {
        this.stats.bestFitness = result.bestFitness;
      }

      console.log(`  Fitness: ${result.bestFitness?.toFixed(4) || 'N/A'}`);
      console.log(`  Generations: ${this.stats.totalGenerations} total`);

      // Broadcast fitness update to live dashboard
      broadcastTrainingUpdate({
        generation: this.config.generationsPerSession,
        fitness: result.bestFitness || 0,
        bestFitness: this.stats.bestFitness,
      });
      addTrainingLog(`  Fitness: ${result.bestFitness?.toFixed(4) || 'N/A'} | Total gen: ${this.stats.totalGenerations}`);

      await this.updateCacheStats();

      if (this.totalSessions % this.config.saveInterval === 0) {
        await this.saveCheckpoint();
        addTrainingLog(`Checkpoint saved (session ${this.totalSessions})`);
      }

    } catch (error) {
      console.error(`  Session failed:`, error);
      addTrainingLog(`Session ${this.totalSessions} failed: ${error}`);
    }
  }

  private async updateCacheStats(): Promise<void> {
    try {
      const response = await fetch(`${this.config.apiBase}/api/biollm/decoder/cache`);
      if (response.ok) {
        const cache = await response.json();
        this.stats.cacheSize = cache.size || cache.entries?.length || 0;
        console.log(`  Cache size: ${this.stats.cacheSize} entries`);
        
        // Broadcast cache size to live dashboard
        const { broadcastTrainingUpdate } = await import('./training_sse');
        broadcastTrainingUpdate({ cacheSize: this.stats.cacheSize });
      }
    } catch (error) {
      // Ignore cache stat errors
    }
  }

  private async checkAndRotateCorpus(): Promise<void> {
    const shouldRotate = 
      this.sessionsOnCurrentCorpus >= this.config.maxSessionsPerCorpus ||
      this.stats.bestFitness >= this.config.convergenceThreshold;

    if (shouldRotate) {
      this.currentCorpusIndex = (this.currentCorpusIndex + 1) % this.config.corporaIds.length;
      this.sessionsOnCurrentCorpus = 0;
      
      const nextCorpus = this.config.corporaIds[this.currentCorpusIndex];
      console.log(`\n→ Rotating to corpus ${nextCorpus}`);
    }
  }

  private async maybeSlowDown(): Promise<void> {
    if (this.stats.cacheSize >= this.config.targetCacheSize) {
      console.log(`\nCache target reached (${this.stats.cacheSize}). Slowing down...`);
      await this.sleep(30000);
    }
  }

  private async saveCheckpoint(): Promise<void> {
    console.log('  Saving checkpoint...');
    try {
      await fetch(`${this.config.apiBase}/api/biollm/save`, { method: 'POST' });
      console.log('  ✓ Checkpoint saved');
    } catch (error) {
      console.error('  ✗ Checkpoint failed');
    }
  }

  private printFinalStats(): void {
    const runtime = (Date.now() - this.stats.startTime) / 1000 / 60;
    
    console.log('\n' + '═'.repeat(70));
    console.log('TRAINING SUMMARY');
    console.log('═'.repeat(70));
    console.log(`Total sessions: ${this.totalSessions}`);
    console.log(`Total generations: ${this.stats.totalGenerations}`);
    console.log(`Best fitness: ${this.stats.bestFitness.toFixed(4)}`);
    console.log(`Final cache size: ${this.stats.cacheSize}`);
    console.log(`Runtime: ${runtime.toFixed(1)} minutes`);
    console.log('═'.repeat(70));
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

class ScheduledTrainer {
  private trainer: AutonomousTrainer;
  private scheduleInterval: NodeJS.Timeout | null = null;

  constructor(config: Partial<TrainingConfig> = {}) {
    this.trainer = new AutonomousTrainer(config);
  }

  schedule(intervalMinutes: number, sessionsPerRun: number = 5): void {
    console.log(`Scheduled training: ${sessionsPerRun} sessions every ${intervalMinutes} minutes`);
    
    this.runScheduledBatch(sessionsPerRun);
    
    this.scheduleInterval = setInterval(
      () => this.runScheduledBatch(sessionsPerRun),
      intervalMinutes * 60 * 1000
    );
  }

  private async runScheduledBatch(sessions: number): Promise<void> {
    console.log(`\n[${new Date().toISOString()}] Running scheduled training batch...`);
    
    for (let i = 0; i < sessions; i++) {
      try {
        const response = await fetch('http://localhost:5000/api/biollm/train', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ generations: 30 })
        });
        
        if (response.ok) {
          const result = await response.json();
          console.log(`  Session ${i + 1}/${sessions}: fitness ${result.bestFitness?.toFixed(4)}`);
        }
      } catch (error) {
        console.error(`  Session ${i + 1} failed`);
      }
    }
    
    console.log('Batch complete. Saving...');
    await fetch('http://localhost:5000/api/biollm/save', { method: 'POST' });
  }

  stop(): void {
    if (this.scheduleInterval) {
      clearInterval(this.scheduleInterval);
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--scheduled')) {
    const intervalIndex = args.indexOf('--interval');
    const interval = intervalIndex >= 0 ? parseInt(args[intervalIndex + 1]) : 30;
    
    const trainer = new ScheduledTrainer();
    trainer.schedule(interval, 5);
    
  } else {
    const config: Partial<TrainingConfig> = {};
    
    const corpusIndex = args.indexOf('--corpus');
    if (corpusIndex >= 0) {
      config.corporaIds = args[corpusIndex + 1].split(',').map(Number);
    }
    
    const genIndex = args.indexOf('--generations');
    if (genIndex >= 0) {
      config.generationsPerSession = parseInt(args[genIndex + 1]);
    }
    
    const trainer = new AutonomousTrainer(config);
    await trainer.start();
  }
}

// Only run main() when executed directly, not when imported
const isMainModule = import.meta?.url === `file://${process.argv[1]}`;
if (isMainModule) {
  main().catch(console.error);
}

export { AutonomousTrainer, ScheduledTrainer, TrainingConfig };
