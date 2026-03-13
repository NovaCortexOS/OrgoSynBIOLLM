/**
 * Corpus Database Interface
 * 
 * Connects to the PostgreSQL corpus to pull training samples.
 */

import { TrainingSample, DialogueTurn, ArcPhase } from './corpus_train';
import { db } from '../../db';
import { dialogueTurns } from '@shared/schema';
import { eq, desc } from 'drizzle-orm';

export interface CorpusQueryOptions {
  corpusId?: number;
  arcPhases?: ArcPhase[];
  minTurns?: number;
  maxTurns?: number;
  limit?: number;
  offset?: number;
}

export interface CorpusStats {
  totalTurns: number;
  turnsByArcPhase: Record<string, number>;
  turnsByCorpus: Record<number, number>;
}

export class CorpusDatabase {
  private connected: boolean = false;

  public async connect(): Promise<void> {
    this.connected = true;
    console.log('Connected to corpus database');
  }

  public async querySamples(options: CorpusQueryOptions = {}): Promise<TrainingSample[]> {
    const limit = options.limit || 100;

    try {
      let query = db.select().from(dialogueTurns);

      if (options.corpusId) {
        query = query.where(eq(dialogueTurns.corpusId, options.corpusId)) as any;
      }

      const rows = await query.orderBy(dialogueTurns.turnIndex).limit(limit * 10);

      const sampleMap = new Map<number, TrainingSample>();

      for (const row of rows) {
        const corpusId = row.corpusId;
        if (!sampleMap.has(corpusId)) {
          sampleMap.set(corpusId, {
            id: `corpus_${corpusId}`,
            turns: [],
            metadata: { corpusId, quality: 0.8 },
          });
        }

        const sample = sampleMap.get(corpusId)!;

        let arcPhase = ArcPhase.SYNTHESIS;
        const tf = row.turnFunction?.toUpperCase();
        if (tf && Object.values(ArcPhase).includes(tf as ArcPhase)) {
          arcPhase = tf as ArcPhase;
        }

        sample.turns.push({
          id: `turn_${row.id}`,
          role: row.role as 'user' | 'assistant',
          content: row.content,
          arcPhase,
        });
      }

      const samples = Array.from(sampleMap.values());

      if (options.minTurns) {
        return samples.filter(s => s.turns.length >= options.minTurns!);
      }

      return samples.slice(0, limit);
    } catch (error) {
      console.error('Database query failed, using mock data:', error);
      return this.getMockSamples(options);
    }
  }

  public async getStats(): Promise<CorpusStats> {
    try {
      const turns = await db.select().from(dialogueTurns);

      const turnsByArcPhase: Record<string, number> = {};
      const turnsByCorpus: Record<number, number> = {};

      for (const turn of turns) {
        const phase = turn.turnFunction || 'UNKNOWN';
        turnsByArcPhase[phase] = (turnsByArcPhase[phase] || 0) + 1;

        const corpusId = turn.corpusId;
        turnsByCorpus[corpusId] = (turnsByCorpus[corpusId] || 0) + 1;
      }

      return {
        totalTurns: turns.length,
        turnsByArcPhase,
        turnsByCorpus,
      };
    } catch (error) {
      console.error('Stats query failed:', error);
      return {
        totalTurns: 0,
        turnsByArcPhase: {},
        turnsByCorpus: {},
      };
    }
  }

  private getMockSamples(options: CorpusQueryOptions): TrainingSample[] {
    const limit = options.limit || 20;
    const samples: TrainingSample[] = [];

    const topics = [
      'Hadamard product', 'Backpropagation', 'Chain rule',
      'MLP layers', 'CNN tensors', 'DAE weight sharing',
      'RNN states', 'BPTT recursion', 'RTRL gradients', 'LSTM gates',
    ];

    for (let i = 0; i < limit; i++) {
      const topic = topics[i % topics.length];
      const turns: DialogueTurn[] = [];

      const phases: ArcPhase[] = [
        ArcPhase.PROMPT, ArcPhase.CLARIFICATION,
        ArcPhase.REFLECTION, ArcPhase.SYNTHESIS, ArcPhase.AUDIT,
      ];

      for (let t = 0; t < 5; t++) {
        turns.push({
          id: `mock_${i}_${t}`,
          role: t % 2 === 0 ? 'user' : 'assistant',
          content: `${phases[t]}: ${topic} explanation ${t}`,
          arcPhase: phases[t],
        });
      }

      samples.push({
        id: `mock_sample_${i}`,
        turns,
        metadata: { corpusId: options.corpusId || 12, quality: 0.8 },
      });
    }

    return samples;
  }

  public async close(): Promise<void> {
    this.connected = false;
  }
}

export async function printCorpusStats(): Promise<void> {
  const db = new CorpusDatabase();
  await db.connect();
  const stats = await db.getStats();
  await db.close();

  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║  Corpus Statistics                               ║');
  console.log('╚══════════════════════════════════════════════════╝');
  console.log();
  console.log(`Total turns: ${stats.totalTurns}`);
  console.log();
  console.log('By Arc Phase:');
  for (const [phase, count] of Object.entries(stats.turnsByArcPhase)) {
    const bar = '█'.repeat(Math.min(Math.floor(count / 20), 40));
    console.log(`  ${phase.padEnd(15)} ${String(count).padStart(4)} ${bar}`);
  }
  console.log();
  console.log('By Corpus:');
  for (const [id, count] of Object.entries(stats.turnsByCorpus)) {
    console.log(`  Corpus ${id}: ${count} turns`);
  }
}
