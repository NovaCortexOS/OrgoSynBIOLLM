import { NetworkCorpusTrainer } from './network_training.js';
import { broadcastTrainingUpdate } from './training_sse.js';

interface TrainingConfig {
  generations: number;
  populationSize: number;
  batchSize: number;
  corpusId: number;
}

async function runTraining(config: TrainingConfig) {
  console.log('[WORKER] Training worker started');
  
  const trainer = new NetworkCorpusTrainer({
    generations: config.generations,
    populationSize: config.populationSize,
    batchSize: config.batchSize,
    eliteCount: 5,
    synapseMutationRates: {
      addSynapse: 0.15,
      removeSynapse: 0.05,
      flipType: 0.1,
      perturbDelay: 0.1,
    },
    onGeneration: (gen, fitness, network) => {
      const update = {
        generation: gen,
        fitness: fitness.totalFitness,
        arcConsistency: fitness.arcConsistency,
        contentQuality: fitness.contentQuality,
        diversity: fitness.diversity,
        inhibitoryBalance: fitness.inhibitoryBalance,
        neuronsActivated: fitness.avgNeuronsActivated,
        collapseDetected: fitness.collapseDetected,
        networkId: network.id,
        timestamp: Date.now(),
      };
      
      if (process.send) {
        process.send({ type: 'generation', data: update });
      }
      console.log(`[WORKER] Generation ${gen} complete, fitness: ${fitness.totalFitness}`);
    },
  });

  try {
    console.log(`[WORKER] Loading corpus ${config.corpusId}...`);
    const result = await trainer.train(
      config.generations,
      config.populationSize,
      config.batchSize,
      config.corpusId
    );
    console.log('[WORKER] Training complete');
    if (process.send) {
      process.send({ 
        type: 'complete', 
        data: { 
          bestFitness: result.bestFitness.totalFitness,
          generations: config.generations 
        } 
      });
    }
  } catch (error) {
    console.error('[WORKER] Training error:', error);
    if (process.send) {
      process.send({ type: 'error', data: String(error) });
    }
  }
}

process.on('message', (msg: { type: string; config?: TrainingConfig }) => {
  if (msg.type === 'start' && msg.config) {
    runTraining(msg.config);
  }
});

console.log('[WORKER] Training worker ready, waiting for start signal...');
