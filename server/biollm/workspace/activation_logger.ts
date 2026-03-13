/**
 * BioLLM Activation Signature Logger
 * 
 * Phase 1 of cognition architecture: Instrumentation
 * 
 * Captures activation patterns per pool per arc phase.
 * These signatures become the "Babel coordinates" - input to the decoder.
 * 
 * Purpose:
 *   - Log (signature, input, target) triples
 *   - Build dataset for decoder training
 *   - Pure observation, no learning yet
 */

import { NeuronPool } from '../training/network_training';
import { ArcPhase } from '../training/corpus_train';
import * as fs from 'fs';
import * as path from 'path';

export interface PoolSignature {
  pool: NeuronPool;
  activations: number[];
  meanActivation: number;
  maxActivation: number;
  neuronsActive: number;
  totalNeurons: number;
}

export interface ActivationSignature {
  id: string;
  timestamp: number;
  arcPhase: ArcPhase;
  poolSignatures: Record<NeuronPool, PoolSignature>;
  aggregatedVector: number[];
  inputHash: string;
  inputPreview: string;
  totalNeuronsActivated: number;
  totalNeurons: number;
  diversity: number;
  inhibitoryBalance: number;
  babelCoordinate: string;
}

export interface SignatureRecord {
  signature: ActivationSignature;
  inputText: string;
  targetText?: string;
  context?: string;
}

const LOG_DIR = path.join(process.cwd(), 'data', 'activation_logs');
const LOG_FILE = path.join(LOG_DIR, 'signatures.jsonl');
const MAX_MEMORY_RECORDS = 1000;

function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function hashInput(input: Float32Array): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const val = Math.floor(input[i] * 1000);
    hash = ((hash * 31) + val) % 0x7FFFFFFF;
  }
  return hash.toString(36);
}

function computeBabelCoordinate(
  poolSignatures: Record<NeuronPool, PoolSignature>,
  arcPhase: ArcPhase
): string {
  const pools = Object.values(NeuronPool);
  let hash = 5381;
  
  for (const pool of pools) {
    const sig = poolSignatures[pool];
    if (sig) {
      for (const a of sig.activations) {
        const quantized = Math.floor(a * 1000);
        hash = ((hash * 33) ^ quantized) >>> 0;
      }
    }
  }
  
  const phaseIndex = Object.values(ArcPhase).indexOf(arcPhase);
  hash = ((hash * 33) ^ phaseIndex) >>> 0;
  
  return hash.toString(36).slice(0, 6);
}

export class ActivationLogger {
  private records: SignatureRecord[] = [];
  private recordCount: number = 0;
  private enabled: boolean = true;
  
  constructor() {
    ensureLogDir();
  }
  
  public enable(): void {
    this.enabled = true;
  }
  
  public disable(): void {
    this.enabled = false;
  }
  
  public isEnabled(): boolean {
    return this.enabled;
  }
  
  public logSignature(
    arcPhase: ArcPhase,
    poolOutputs: Map<NeuronPool, Map<string, Float32Array>>,
    input: Float32Array,
    inputText: string,
    targetText?: string,
    diversity: number = 0,
    inhibitoryBalance: number = 0.5
  ): ActivationSignature {
    const timestamp = Date.now();
    const id = `sig_${timestamp}_${this.recordCount++}`;
    
    const poolSignatures: Record<NeuronPool, PoolSignature> = {} as Record<NeuronPool, PoolSignature>;
    const aggregatedVector: number[] = [];
    let totalActive = 0;
    let totalNeurons = 0;
    
    for (const pool of Object.values(NeuronPool)) {
      const poolNeuronOutputs = poolOutputs.get(pool as NeuronPool);
      const activations: number[] = [];
      let neuronsActive = 0;
      
      if (poolNeuronOutputs) {
        for (const [, output] of Array.from(poolNeuronOutputs.entries())) {
          const mean = output.reduce((a, b) => a + b, 0) / output.length;
          activations.push(mean);
          if (Math.abs(mean) > 0.01) {
            neuronsActive++;
            totalActive++;
          }
          totalNeurons++;
        }
      }
      
      const meanActivation = activations.length > 0 
        ? activations.reduce((a, b) => a + b, 0) / activations.length 
        : 0;
      const maxActivation = activations.length > 0 
        ? Math.max(...activations.map(Math.abs)) 
        : 0;
      
      poolSignatures[pool as NeuronPool] = {
        pool: pool as NeuronPool,
        activations,
        meanActivation,
        maxActivation,
        neuronsActive,
        totalNeurons: activations.length,
      };
      
      aggregatedVector.push(meanActivation);
    }
    
    const signature: ActivationSignature = {
      id,
      timestamp,
      arcPhase,
      poolSignatures,
      aggregatedVector,
      inputHash: hashInput(input),
      inputPreview: inputText.slice(0, 50),
      totalNeuronsActivated: totalActive,
      totalNeurons,
      diversity,
      inhibitoryBalance,
      babelCoordinate: computeBabelCoordinate(poolSignatures, arcPhase),
    };
    
    if (this.enabled) {
      const record: SignatureRecord = {
        signature,
        inputText,
        targetText,
      };
      
      this.records.push(record);
      if (this.records.length > MAX_MEMORY_RECORDS) {
        this.records.shift();
      }
      
      this.persistRecord(record);
    }
    
    return signature;
  }
  
  private persistRecord(record: SignatureRecord): void {
    try {
      const line = JSON.stringify(record) + '\n';
      fs.appendFileSync(LOG_FILE, line);
    } catch (err) {
    }
  }
  
  public getRecentRecords(count: number = 100): SignatureRecord[] {
    return this.records.slice(-count);
  }
  
  public getRecordCount(): number {
    return this.recordCount;
  }
  
  public getSignatureStats(): {
    totalRecords: number;
    byPhase: Record<ArcPhase, number>;
    avgNeuronsActivated: number;
    avgDiversity: number;
  } {
    const byPhase: Record<ArcPhase, number> = {} as Record<ArcPhase, number>;
    for (const phase of Object.values(ArcPhase)) {
      byPhase[phase as ArcPhase] = 0;
    }
    
    let totalActivated = 0;
    let totalDiversity = 0;
    
    for (const record of this.records) {
      byPhase[record.signature.arcPhase]++;
      totalActivated += record.signature.totalNeuronsActivated;
      totalDiversity += record.signature.diversity;
    }
    
    return {
      totalRecords: this.records.length,
      byPhase,
      avgNeuronsActivated: this.records.length > 0 ? totalActivated / this.records.length : 0,
      avgDiversity: this.records.length > 0 ? totalDiversity / this.records.length : 0,
    };
  }
  
  public exportDataset(outputPath?: string): string {
    const exportPath = outputPath || path.join(LOG_DIR, `dataset_${Date.now()}.json`);
    const dataset = {
      exportedAt: new Date().toISOString(),
      recordCount: this.records.length,
      records: this.records.map(r => ({
        signature: r.signature.aggregatedVector,
        babelCoordinate: r.signature.babelCoordinate,
        arcPhase: r.signature.arcPhase,
        inputText: r.inputText,
        targetText: r.targetText,
        neuronsActivated: r.signature.totalNeuronsActivated,
        diversity: r.signature.diversity,
      })),
    };
    
    fs.writeFileSync(exportPath, JSON.stringify(dataset, null, 2));
    return exportPath;
  }
  
  public clear(): void {
    this.records = [];
    this.recordCount = 0;
  }
}

export const globalActivationLogger = new ActivationLogger();
