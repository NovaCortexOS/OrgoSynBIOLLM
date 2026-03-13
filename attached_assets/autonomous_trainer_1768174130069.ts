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
  // Corpora to cycle through (by ID)
  corporaIds: number[];
  
  // Generations per training session
  generationsPerSession: number;
  
  // Pause between sessions (ms)
  pauseBetweenSessions: number;
  
  // Minimum fitness to consider "converged"
  convergenceThreshold: number;
  
  // Max sessions before forcing corpus switch
  maxSessionsPerCorpus: number;
  
  // Auto-save interval (sessions)
  saveInterval: number;
  
  // Target cache size before slowing down
  targetCacheSize: number;
  
  // API base URL
  apiBase: string;
}

const DEFAULT_CONFIG: TrainingConfig = {
  corporaIds: [20, 1, 2, 3], // Start with big corpus, then cycle others
  generationsPerSession: 30,
  pauseBetweenSessions: 5000, // 5 seconds
  convergenceThreshold: 0.92,
  maxSessionsPerCorpus: 10,
  saveInterval: 5,
  targetCacheSize: 5000,
  apiBase: 'http://localhost:3000'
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

  /**
   * Start autonomous training loop
   */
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

    // Handle graceful shutdown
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
        await this.sleep(10000); // Wait 10s on error
      }
    }

    console.log('\nAutonomous training stopped.');
    this.printFinalStats();
  }

  /**
   * Stop the training loop
   */
  stop(): void {
    console.log('\nShutting down gracefully...');
    this.running = false;
  }

  /**
   * Run a single training session
   */
  private async runTrainingSession(): Promise<void> {
    const corpusId = this.config.corporaIds[this.currentCorpusIndex];
    this.totalSessions++;
    this.sessionsOnCurrentCorpus++;

    console.log(`\n[Session ${this.totalSessions}] Training on corpus ${corpusId}...`);

    try {
      const response = await fetch(`${this.config.apiBase}/api/biollm/train`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          corpusId,
          generations: this.config.generationsPerSession
        })
      });

      if (!response.ok) {
        throw new Error(`Training API returned ${response.status}`);
      }

      const result = await response.json();
      
      // Update stats
      this.stats.totalGenerations += this.config.generationsPerSession;
      if (result.bestFitness > this.stats.bestFitness) {
        this.stats.bestFitness = result.bestFitness;
      }

      console.log(`  Fitness: ${result.bestFitness?.toFixed(4) || 'N/A'}`);
      console.log(`  Generations: ${this.stats.totalGenerations} total`);

      // Check cache size
      await this.updateCacheStats();

      // Auto-save periodically
      if (this.totalSessions % this.config.saveInterval === 0) {
        await this.saveCheckpoint();
      }

    } catch (error) {
      console.error(`  Session failed:`, error);
    }
  }

  /**
   * Update cache statistics
   */
  private async updateCacheStats(): Promise<void> {
    try {
      const response = await fetch(`${this.config.apiBase}/api/biollm/decoder/cache`);
      if (response.ok) {
        const cache = await response.json();
        this.stats.cacheSize = cache.size || cache.entries?.length || 0;
        console.log(`  Cache size: ${this.stats.cacheSize} entries`);
      }
    } catch (error) {
      // Ignore cache stat errors
    }
  }

  /**
   * Check if we should rotate to next corpus
   */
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

  /**
   * Slow down if cache is getting full
   */
  private async maybeSlowDown(): Promise<void> {
    if (this.stats.cacheSize >= this.config.targetCacheSize) {
      console.log(`\nCache target reached (${this.stats.cacheSize}). Slowing down...`);
      await this.sleep(30000); // 30 second pause
    }
  }

  /**
   * Save checkpoint
   */
  private async saveCheckpoint(): Promise<void> {
    console.log('  Saving checkpoint...');
    try {
      await fetch(`${this.config.apiBase}/api/biollm/save`, { method: 'POST' });
      console.log('  ✓ Checkpoint saved');
    } catch (error) {
      console.error('  ✗ Checkpoint failed');
    }
  }

  /**
   * Print final statistics
   */
  private printFinalStats(): void {
    const runtime = (Date.now() - this.stats.startTime) / 1000 / 60; // minutes
    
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

// ============================================================================
// ALTERNATIVE: Cron-style scheduled training
// ============================================================================

class ScheduledTrainer {
  private trainer: AutonomousTrainer;
  private scheduleInterval: NodeJS.Timeout | null = null;

  constructor(config: Partial<TrainingConfig> = {}) {
    this.trainer = new AutonomousTrainer(config);
  }

  /**
   * Run training on a schedule
   * @param intervalMinutes Minutes between training runs
   * @param sessionsPerRun Sessions to run each time
   */
  schedule(intervalMinutes: number, sessionsPerRun: number = 5): void {
    console.log(`Scheduled training: ${sessionsPerRun} sessions every ${intervalMinutes} minutes`);
    
    // Run immediately
    this.runScheduledBatch(sessionsPerRun);
    
    // Then on interval
    this.scheduleInterval = setInterval(
      () => this.runScheduledBatch(sessionsPerRun),
      intervalMinutes * 60 * 1000
    );
  }

  private async runScheduledBatch(sessions: number): Promise<void> {
    console.log(`\n[${new Date().toISOString()}] Running scheduled training batch...`);
    
    for (let i = 0; i < sessions; i++) {
      try {
        const response = await fetch('http://localhost:3000/api/biollm/train', {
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
    await fetch('http://localhost:3000/api/biollm/save', { method: 'POST' });
  }

  stop(): void {
    if (this.scheduleInterval) {
      clearInterval(this.scheduleInterval);
    }
  }
}

// ============================================================================
// CLI Interface
// ============================================================================

async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--scheduled')) {
    // Scheduled mode: run every N minutes
    const intervalIndex = args.indexOf('--interval');
    const interval = intervalIndex >= 0 ? parseInt(args[intervalIndex + 1]) : 30;
    
    const trainer = new ScheduledTrainer();
    trainer.schedule(interval, 5);
    
  } else {
    // Continuous mode (default)
    const config: Partial<TrainingConfig> = {};
    
    // Parse CLI args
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

// Run if executed directly
main().catch(console.error);

export { AutonomousTrainer, ScheduledTrainer, TrainingConfig };
