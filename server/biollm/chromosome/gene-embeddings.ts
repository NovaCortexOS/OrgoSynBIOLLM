/**
 * Gene Embeddings for Input-Dependent Modulation
 * 
 * Each of 46 genes has a 64-dimensional embedding that represents its
 * "preferred query type". When processing a query, genes with embeddings
 * similar to the query embedding fire strongly; dissimilar genes are suppressed.
 * 
 * This creates INPUT-DEPENDENT variation across genes, raising effective
 * dimensionality from ~2-3 to 20-30+.
 * 
 * Domain organization (matching biological chromosome territories):
 *   Genes 0-14:  MATH/DNN domain preference
 *   Genes 15-29: NEUROSCIENCE domain preference  
 *   Genes 30-45: GENERAL/mixed domain preference
 * 
 * CRITIC FEEDBACK LOOP:
 *   After each response, CRITIC score modulates gene embeddings:
 *   - Good answers (score > baseline): genes that fired become MORE sensitive to similar queries
 *   - Bad answers (score < baseline): genes that fired become LESS sensitive to those queries
 *   This makes genes specialize based on what works.
 */

import * as fs from 'fs';
import * as path from 'path';

const EMBEDDING_DIM = 64;
const NUM_GENES = 46;
const LEARNING_RATE = 0.001;  // Small for stable drift
const BASELINE_DECAY = 0.95;  // Moving average decay for reward baseline
const PERSISTENCE_PATH = 'data/decoder/gene_embeddings.json';

export const GENE_EMBEDDINGS: Float32Array[] = [];

let rewardBaseline = 0.7;  // Running average of CRITIC scores
let totalUpdates = 0;

function initializeGeneEmbeddings(): void {
  const seededRandom = (seed: number): number => {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  };

  for (let i = 0; i < NUM_GENES; i++) {
    const embedding = new Float32Array(EMBEDDING_DIM);
    
    for (let j = 0; j < EMBEDDING_DIM; j++) {
      embedding[j] = (seededRandom(i * EMBEDDING_DIM + j + 42) - 0.5) * 2;
      
      if (i < 15) {
        if (j < 20) embedding[j] += 0.5;
      } else if (i < 30) {
        if (j >= 20 && j < 40) embedding[j] += 0.5;
      } else {
        if (j >= 40) embedding[j] += 0.5;
      }
    }
    
    let norm = 0;
    for (let j = 0; j < EMBEDDING_DIM; j++) {
      norm += embedding[j] * embedding[j];
    }
    norm = Math.sqrt(norm) || 1;
    for (let j = 0; j < EMBEDDING_DIM; j++) {
      embedding[j] /= norm;
    }
    
    GENE_EMBEDDINGS.push(embedding);
  }
}

initializeGeneEmbeddings();

export function computeGeneModulation(
  queryEmbedding: Float32Array,
  geneIndex: number
): number {
  if (geneIndex < 0 || geneIndex >= GENE_EMBEDDINGS.length) {
    return 1.0;
  }
  
  const geneEmb = GENE_EMBEDDINGS[geneIndex];
  const len = Math.min(queryEmbedding.length, geneEmb.length);
  
  let dot = 0;
  for (let i = 0; i < len; i++) {
    dot += queryEmbedding[i] * geneEmb[i];
  }
  
  return 0.1 + 1.9 / (1 + Math.exp(-dot * 3));
}

export function computeQueryEmbedding(query: string): Float32Array {
  const embedding = new Float32Array(EMBEDDING_DIM);
  const normalized = query.toLowerCase();
  
  for (let i = 0; i < normalized.length - 2; i++) {
    const trigram = normalized.slice(i, i + 3);
    let hash = 0;
    for (let j = 0; j < trigram.length; j++) {
      hash = ((hash << 5) - hash + trigram.charCodeAt(j)) | 0;
    }
    const idx = Math.abs(hash) % EMBEDDING_DIM;
    embedding[idx] += 1;
  }
  
  const mathKeywords = ['theorem', 'lemma', 'gradient', 'backprop', 'lstm', 'convolution', 'algorithm', 'derivative'];
  const neuroKeywords = ['axon', 'brain', 'neuron', 'cortex', 'synapse', 'dendrite', 'lsfm', 'registration'];
  
  for (const kw of mathKeywords) {
    if (normalized.includes(kw)) {
      for (let j = 0; j < 20; j++) {
        embedding[j] += 2.0;
      }
    }
  }
  
  for (const kw of neuroKeywords) {
    if (normalized.includes(kw)) {
      for (let j = 20; j < 40; j++) {
        embedding[j] += 2.0;
      }
    }
  }
  
  let norm = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    norm += embedding[i] * embedding[i];
  }
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    embedding[i] /= norm;
  }
  
  return embedding;
}

export function getGeneActivationDiagnostic(
  queryEmbedding: Float32Array
): { min: number; max: number; spread: number; modulations: number[] } {
  const modulations: number[] = [];
  
  for (let i = 0; i < NUM_GENES; i++) {
    modulations.push(computeGeneModulation(queryEmbedding, i));
  }
  
  const min = Math.min(...modulations);
  const max = Math.max(...modulations);
  const spread = max - min;
  
  return { min, max, spread, modulations };
}

/**
 * CRITIC → Gene Embedding Learning
 * 
 * Update gene embeddings based on CRITIC score using Hebbian learning:
 *   g_i += η * δR * ρ_i * q
 * 
 * Where:
 *   δR = R - baseline (centered reward)
 *   ρ_i = responsibility of gene i (how much it fired)
 *   q = query embedding
 *   η = learning rate
 */
export function updateGeneEmbeddingsFromCritic(
  queryEmbedding: Float32Array,
  criticScore: number,
  geneResponsibilities?: number[]
): { 
  deltaReward: number; 
  genesUpdated: number; 
  newBaseline: number;
  totalUpdates: number;
} {
  const deltaR = criticScore - rewardBaseline;
  
  rewardBaseline = BASELINE_DECAY * rewardBaseline + (1 - BASELINE_DECAY) * criticScore;
  
  const responsibilities = geneResponsibilities || 
    getGeneActivationDiagnostic(queryEmbedding).modulations;
  
  const maxResp = Math.max(...responsibilities);
  const normalizedResp = responsibilities.map(r => r / (maxResp || 1));
  
  let genesUpdated = 0;
  
  for (let i = 0; i < NUM_GENES; i++) {
    const responsibility = normalizedResp[i];
    
    if (Math.abs(responsibility) < 0.1) continue;
    
    const geneEmb = GENE_EMBEDDINGS[i];
    
    for (let j = 0; j < EMBEDDING_DIM; j++) {
      geneEmb[j] += LEARNING_RATE * deltaR * responsibility * queryEmbedding[j];
    }
    
    let norm = 0;
    for (let j = 0; j < EMBEDDING_DIM; j++) {
      norm += geneEmb[j] * geneEmb[j];
    }
    norm = Math.sqrt(norm) || 1;
    for (let j = 0; j < EMBEDDING_DIM; j++) {
      geneEmb[j] /= norm;
    }
    
    genesUpdated++;
  }
  
  totalUpdates++;
  
  if (totalUpdates % 10 === 0) {
    saveGeneEmbeddings();
  }
  
  return {
    deltaReward: deltaR,
    genesUpdated,
    newBaseline: rewardBaseline,
    totalUpdates
  };
}

function saveGeneEmbeddings(): void {
  try {
    const dir = path.dirname(PERSISTENCE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    const data = {
      embeddings: GENE_EMBEDDINGS.map(emb => Array.from(emb)),
      rewardBaseline,
      totalUpdates,
      savedAt: new Date().toISOString()
    };
    
    fs.writeFileSync(PERSISTENCE_PATH, JSON.stringify(data, null, 2));
    console.log(`[GeneEmbeddings] Saved ${NUM_GENES} embeddings after ${totalUpdates} updates`);
  } catch (err) {
    console.error('[GeneEmbeddings] Failed to save:', err);
  }
}

function loadGeneEmbeddings(): boolean {
  try {
    if (!fs.existsSync(PERSISTENCE_PATH)) {
      return false;
    }
    
    const data = JSON.parse(fs.readFileSync(PERSISTENCE_PATH, 'utf-8'));
    
    if (data.embeddings && data.embeddings.length === NUM_GENES) {
      for (let i = 0; i < NUM_GENES; i++) {
        const loaded = data.embeddings[i];
        for (let j = 0; j < EMBEDDING_DIM && j < loaded.length; j++) {
          GENE_EMBEDDINGS[i][j] = loaded[j];
        }
      }
      
      rewardBaseline = data.rewardBaseline || 0.7;
      totalUpdates = data.totalUpdates || 0;
      
      console.log(`[GeneEmbeddings] Loaded ${NUM_GENES} embeddings (${totalUpdates} prior updates, baseline=${rewardBaseline.toFixed(3)})`);
      return true;
    }
  } catch (err) {
    console.error('[GeneEmbeddings] Failed to load:', err);
  }
  return false;
}

export function getGeneEmbeddingStats(): {
  totalUpdates: number;
  rewardBaseline: number;
  numGenes: number;
  embeddingDim: number;
} {
  return {
    totalUpdates,
    rewardBaseline,
    numGenes: NUM_GENES,
    embeddingDim: EMBEDDING_DIM
  };
}

export function forceSaveGeneEmbeddings(): void {
  saveGeneEmbeddings();
}

setTimeout(() => {
  loadGeneEmbeddings();
}, 100);
