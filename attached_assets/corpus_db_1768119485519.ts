/**
 * Corpus Database Interface
 * 
 * Connects to the PostgreSQL corpus to pull training samples.
 * The corpus contains arc-labeled dialogue turns from the mathematical
 * training sessions.
 */

import { TrainingSample, DialogueTurn, ArcPhase } from './corpus_train';

/**
 * Corpus query options
 */
export interface CorpusQueryOptions {
  corpusId?: number;           // Filter by corpus ID
  arcPhases?: ArcPhase[];      // Filter by arc phases
  minTurns?: number;           // Minimum turns per sample
  maxTurns?: number;           // Maximum turns per sample
  limit?: number;              // Max samples to return
  offset?: number;             // For pagination
  quality?: 'high' | 'medium' | 'all';  // Quality filter
}

/**
 * Raw database row from training_turns table
 */
interface TurnRow {
  id: number;
  corpus_id: number;
  turn_index: number;
  role: string;
  content: string;
  arc_phase: string;
  session_id?: string;
  created_at: string;
}

/**
 * Corpus statistics
 */
export interface CorpusStats {
  totalTurns: number;
  totalSessions: number;
  turnsByArcPhase: Record<ArcPhase, number>;
  turnsByCorpus: Record<number, number>;
}

/**
 * The Corpus Database class
 * 
 * In production, this connects to PostgreSQL.
 * For testing, it can use mock data.
 */
export class CorpusDatabase {
  private connectionString: string;
  private connected: boolean = false;
  
  constructor(connectionString?: string) {
    this.connectionString = connectionString || process.env.DATABASE_URL || '';
  }
  
  /**
   * Connect to the database
   */
  public async connect(): Promise<void> {
    if (!this.connectionString) {
      console.log('No database connection string, using mock mode');
      this.connected = false;
      return;
    }
    
    // In production, this would establish a connection
    // For now, we'll use mock data
    console.log('Database connection would be established here');
    this.connected = true;
  }
  
  /**
   * Query training samples from the corpus
   */
  public async querySamples(options: CorpusQueryOptions = {}): Promise<TrainingSample[]> {
    if (!this.connected) {
      console.log('Using mock corpus data');
      return this.getMockSamples(options);
    }
    
    // In production, this would execute SQL:
    /*
    SELECT 
      t.id, t.corpus_id, t.turn_index, t.role, t.content, t.arc_phase,
      t.session_id, t.created_at
    FROM training_turns t
    WHERE 
      ($1::int IS NULL OR t.corpus_id = $1)
      AND ($2::text[] IS NULL OR t.arc_phase = ANY($2))
    ORDER BY t.session_id, t.turn_index
    LIMIT $3 OFFSET $4
    */
    
    return this.getMockSamples(options);
  }
  
  /**
   * Get corpus statistics
   */
  public async getStats(): Promise<CorpusStats> {
    // In production, this would query the database
    // For now, return mock stats based on what we know
    return {
      totalTurns: 1552,
      totalSessions: 50,  // Estimated
      turnsByArcPhase: {
        [ArcPhase.PROMPT]: 119,
        [ArcPhase.CLARIFICATION]: 191,
        [ArcPhase.CHALLENGE]: 46,
        [ArcPhase.REFLECTION]: 424,
        [ArcPhase.SYNTHESIS]: 174,
        [ArcPhase.AUDIT]: 100,
      },
      turnsByCorpus: {
        12: 836,   // Mathematical training (Ch. 2-6)
        13: 285,   // Secondary corpus
        5: 266,    // Earlier training
        11: 89,    // Supporting material
      },
    };
  }
  
  /**
   * Get mock samples for testing
   */
  private getMockSamples(options: CorpusQueryOptions): TrainingSample[] {
    const limit = options.limit || 100;
    const samples: TrainingSample[] = [];
    
    // Generate mock mathematical training samples
    const mathTopics = [
      'Hadamard product and elementwise operations',
      'Adjoint operators and backpropagation',
      'Chain rule composition',
      'MLP forward and backward pass',
      'CNN tensor product formulation',
      'DAE weight sharing with τ operator',
      'RNN hidden state evolution',
      'BPTT recursion formula',
      'RTRL forward gradient propagation',
      'LSTM gating mechanisms',
    ];
    
    for (let i = 0; i < limit; i++) {
      const topic = mathTopics[i % mathTopics.length];
      const turnCount = 4 + Math.floor(Math.random() * 4);
      const turns: DialogueTurn[] = [];
      
      // Generate a realistic arc phase progression
      const arcSequence: ArcPhase[] = [
        ArcPhase.PROMPT,
        ArcPhase.CLARIFICATION,
        ArcPhase.SYNTHESIS,
        ArcPhase.REFLECTION,
        ArcPhase.AUDIT,
        ArcPhase.SYNTHESIS,
      ];
      
      for (let t = 0; t < turnCount; t++) {
        const phase = arcSequence[Math.min(t, arcSequence.length - 1)];
        
        // Skip if filtering by arc phase
        if (options.arcPhases && !options.arcPhases.includes(phase)) {
          continue;
        }
        
        turns.push({
          id: `mock_${i}_${t}`,
          role: t % 2 === 0 ? 'user' : 'assistant',
          content: this.generateMockContent(topic, phase, t),
          arcPhase: phase,
        });
      }
      
      if (turns.length >= (options.minTurns || 1)) {
        samples.push({
          id: `sample_${i}`,
          turns,
          metadata: {
            corpusId: options.corpusId || 12,
            sessionId: `session_${Math.floor(i / 10)}`,
            quality: 0.7 + Math.random() * 0.3,
          },
        });
      }
    }
    
    return samples;
  }
  
  /**
   * Generate mock content based on topic and phase
   */
  private generateMockContent(topic: string, phase: ArcPhase, turnIndex: number): string {
    const contentByPhase: Record<ArcPhase, string[]> = {
      [ArcPhase.PROMPT]: [
        `Explain ${topic}`,
        `How does ${topic} work?`,
        `Show me the mathematics of ${topic}`,
      ],
      [ArcPhase.CLARIFICATION]: [
        `Let me break down ${topic}. First, we consider the basic structure...`,
        `The key insight about ${topic} is the operator composition...`,
        `To understand ${topic}, we start with the forward pass...`,
      ],
      [ArcPhase.CHALLENGE]: [
        `What about edge cases in ${topic}?`,
        `How does this handle the gradient flow in ${topic}?`,
        `Can you prove the adjoint relationship for ${topic}?`,
      ],
      [ArcPhase.REFLECTION]: [
        `Looking at ${topic}, we see the pattern: operator → adjoint → gradient...`,
        `The ${topic} formula connects to the generic framework via...`,
        `This relates to the chain rule structure we established...`,
      ],
      [ArcPhase.SYNTHESIS]: [
        `Combining ${topic} with the previous results, we get the complete algorithm...`,
        `The unified view of ${topic} shows how all pieces fit together...`,
        `From first principles through ${topic}, the derivation is now complete.`,
      ],
      [ArcPhase.AUDIT]: [
        `Verifying ${topic}: the dimensions match, the adjoints reverse, the gradients flow correctly.`,
        `Cross-checking ${topic} against the framework confirms the implementation.`,
        `The ${topic} derivation is mathematically sound and training-ready.`,
      ],
    };
    
    const options = contentByPhase[phase];
    return options[turnIndex % options.length];
  }
  
  /**
   * Close the database connection
   */
  public async close(): Promise<void> {
    this.connected = false;
  }
}

/**
 * Load training samples from database
 */
export async function loadTrainingSamples(
  options: CorpusQueryOptions = {}
): Promise<TrainingSample[]> {
  const db = new CorpusDatabase();
  await db.connect();
  const samples = await db.querySamples(options);
  await db.close();
  return samples;
}

/**
 * Print corpus statistics
 */
export async function printCorpusStats(): Promise<void> {
  const db = new CorpusDatabase();
  await db.connect();
  const stats = await db.getStats();
  await db.close();
  
  console.log('╔' + '═'.repeat(50) + '╗');
  console.log('║  Corpus Statistics                               ║');
  console.log('╚' + '═'.repeat(50) + '╝');
  console.log();
  console.log(`Total turns: ${stats.totalTurns}`);
  console.log(`Total sessions: ${stats.totalSessions}`);
  console.log();
  console.log('By Arc Phase:');
  for (const [phase, count] of Object.entries(stats.turnsByArcPhase)) {
    const bar = '█'.repeat(Math.floor(count / 20));
    console.log(`  ${phase.padEnd(15)} ${count.toString().padStart(4)} ${bar}`);
  }
  console.log();
  console.log('By Corpus:');
  for (const [id, count] of Object.entries(stats.turnsByCorpus)) {
    console.log(`  Corpus ${id}: ${count} turns`);
  }
}

// Test if run directly
if (require.main === module) {
  printCorpusStats().catch(console.error);
}
