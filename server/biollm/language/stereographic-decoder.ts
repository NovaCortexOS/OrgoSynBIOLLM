/**
 * Stereographic Projection Decoder
 * 
 * Based on Einstein's "Geometry and Experience" (pages 244-245):
 * "The shadow-geometry on the plane agrees with the disc-geometry on the sphere."
 * 
 * Maps chromosome topology (3D sphere) → language space (2D plane) → tokens (1D)
 * 
 * Properties preserved:
 * - Adjacency: related genes → related tokens
 * - Proportion: strong activation → more elaboration  
 * - Structure: arc phase sequence → discourse coherence
 */

import { OperationType } from '../core/gene';
import { TurnFunction } from '../../../shared/schema';
import { ArcStage } from '../core/reasoning-trace';

export interface GeneVector3D {
  x: number;  // Operation embedding dimension
  y: number;  // Regulatory gain dimension  
  z: number;  // Signal delta dimension
}

export interface PlaneCoord {
  u: number;
  v: number;
  magnitude: number;
}

export interface PhaseProjection {
  phase: ArcStage;
  coords: PlaneCoord;
  complex: { real: number; imag: number };
}

export interface TokenCenter {
  id: number;
  char: string;
  center: PlaneCoord;
  sigma: number;
  alpha: number;
}

const OPERATION_EMBEDDINGS: Record<OperationType, GeneVector3D> = {
  'LINEAR': { x: 0.1, y: 0.0, z: 0.0 },
  'RELU': { x: 0.2, y: 0.3, z: 0.1 },
  'SIGMOID': { x: 0.0, y: 0.5, z: 0.2 },
  'TANH': { x: -0.1, y: 0.4, z: 0.15 },
  'SIN': { x: 0.3, y: 0.0, z: -0.2 },
  'COS': { x: 0.3, y: 0.1, z: -0.15 },
  'EXP': { x: 0.5, y: 0.6, z: 0.4 },
  'LOG': { x: -0.3, y: 0.2, z: 0.1 },
  'SQRT': { x: 0.15, y: 0.25, z: 0.05 },
  'ABS': { x: 0.0, y: 0.1, z: 0.0 },
  'STEP': { x: 0.4, y: 0.0, z: 0.3 },
  'GAUSSIAN': { x: 0.0, y: 0.0, z: 0.5 },
  'ATTENTION': { x: 0.6, y: 0.4, z: 0.3 },
  'MEMORY': { x: -0.4, y: 0.2, z: -0.1 },
  'GATE': { x: -0.4, y: 0.3, z: 0.2 },
  'ROUTE': { x: 0.2, y: -0.3, z: 0.1 },
  'INVERT': { x: -0.2, y: 0.0, z: -0.1 },
  'SQUARE': { x: 0.3, y: 0.4, z: 0.2 },
  'IDENTITY': { x: 0.0, y: 0.0, z: 0.0 },
};

export class StereographicDecoder {
  private tokenCenters: TokenCenter[] = [];
  private phaseVocabBias: Map<ArcStage, number[]> = new Map();
  private trained: boolean = false;

  constructor() {
    this.initializeTokenCenters();
    this.initializePhaseVocabBias();
  }

  private initializeTokenCenters(): void {
    const vocab = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~";
    
    for (let i = 0; i < vocab.length; i++) {
      const angle = (2 * Math.PI * i) / vocab.length;
      const radius = 0.5 + (i % 10) * 0.05;
      
      this.tokenCenters.push({
        id: i,
        char: vocab[i],
        center: {
          u: radius * Math.cos(angle),
          v: radius * Math.sin(angle),
          magnitude: radius
        },
        sigma: 0.3,
        alpha: 1.0
      });
    }
  }

  private initializePhaseVocabBias(): void {
    const phases: ArcStage[] = ['PROMPT', 'REFLECTION', 'CHALLENGE', 'CLARIFICATION', 'SYNTHESIS', 'AUDIT'];
    
    phases.forEach(phase => {
      const bias = new Array(this.tokenCenters.length).fill(0);
      this.phaseVocabBias.set(phase, bias);
    });
  }

  geneToVector3D(
    operation: OperationType,
    regulatoryGain: number,
    signalDelta: number
  ): GeneVector3D {
    const opEmbed = OPERATION_EMBEDDINGS[operation] || { x: 0, y: 0, z: 0 };
    
    return {
      x: opEmbed.x + regulatoryGain * 0.2,
      y: opEmbed.y + Math.abs(signalDelta) * 0.3,
      z: opEmbed.z + Math.tanh(signalDelta) * 0.4
    };
  }

  l2Normalize(vec: GeneVector3D): GeneVector3D {
    const norm = Math.sqrt(vec.x * vec.x + vec.y * vec.y + vec.z * vec.z);
    if (norm < 1e-8) {
      return { x: 0, y: 0, z: 1 };
    }
    return {
      x: vec.x / norm,
      y: vec.y / norm,
      z: vec.z / norm
    };
  }

  stereographicProject(spherePoint: GeneVector3D): PlaneCoord {
    const normalized = this.l2Normalize(spherePoint);
    
    const epsilon = 0.01;
    const z = Math.min(normalized.z, 1 - epsilon);
    
    const u = normalized.x / (1 - z);
    const v = normalized.y / (1 - z);
    
    const maxRadius = 5.0;
    const rawMag = Math.sqrt(u * u + v * v);
    const clippedMag = Math.min(rawMag, maxRadius);
    const scale = rawMag > maxRadius ? maxRadius / rawMag : 1;
    
    return {
      u: u * scale,
      v: v * scale,
      magnitude: Math.log1p(clippedMag)
    };
  }

  projectPhase(
    geneActivations: Array<{
      operation: OperationType;
      regulatoryGain: number;
      signalDelta: number;
      wasExpressed: boolean;
    }>,
    phase: ArcStage
  ): PhaseProjection {
    const activeGenes = geneActivations.filter(g => g.wasExpressed);
    
    if (activeGenes.length === 0) {
      return {
        phase,
        coords: { u: 0, v: 0, magnitude: 0 },
        complex: { real: 0, imag: 0 }
      };
    }
    
    let sumX = 0, sumY = 0, sumZ = 0;
    
    for (const gene of activeGenes) {
      const vec = this.geneToVector3D(
        gene.operation,
        gene.regulatoryGain,
        gene.signalDelta
      );
      sumX += vec.x;
      sumY += vec.y;
      sumZ += vec.z;
    }
    
    const aggregated: GeneVector3D = {
      x: sumX / activeGenes.length,
      y: sumY / activeGenes.length,
      z: sumZ / activeGenes.length
    };
    
    const projected = this.stereographicProject(aggregated);
    
    return {
      phase,
      coords: projected,
      complex: {
        real: projected.u,
        imag: projected.v
      }
    };
  }

  rbfTokenLogits(planeCoord: PlaneCoord, phase: ArcStage): number[] {
    const logits: number[] = [];
    const phaseBias = this.phaseVocabBias.get(phase) || [];
    
    for (let i = 0; i < this.tokenCenters.length; i++) {
      const center = this.tokenCenters[i];
      const du = planeCoord.u - center.center.u;
      const dv = planeCoord.v - center.center.v;
      const distSq = du * du + dv * dv;
      
      const rbf = center.alpha * Math.exp(-distSq / (2 * center.sigma * center.sigma));
      
      const magnitudeBoost = planeCoord.magnitude * 0.1;
      
      const bias = phaseBias[i] || 0;
      
      logits.push(rbf + magnitudeBoost + bias);
    }
    
    return logits;
  }

  softmax(logits: number[]): number[] {
    const maxLogit = Math.max(...logits);
    const expLogits = logits.map(l => Math.exp(l - maxLogit));
    const sumExp = expLogits.reduce((a, b) => a + b, 0);
    return expLogits.map(e => e / sumExp);
  }

  sampleToken(probs: number[], temperature: number = 1.0): number {
    if (temperature < 0.01) {
      return probs.indexOf(Math.max(...probs));
    }
    
    const scaled = probs.map(p => Math.pow(p, 1 / temperature));
    const sum = scaled.reduce((a, b) => a + b, 0);
    const normalized = scaled.map(p => p / sum);
    
    let cumulative = 0;
    const rand = Math.random();
    for (let i = 0; i < normalized.length; i++) {
      cumulative += normalized[i];
      if (rand < cumulative) {
        return i;
      }
    }
    
    return normalized.length - 1;
  }

  decodePhaseToTokens(
    projection: PhaseProjection,
    numTokens: number = 10,
    temperature: number = 0.7
  ): string {
    const result: string[] = [];
    
    let currentCoord = { ...projection.coords };
    
    for (let i = 0; i < numTokens; i++) {
      const logits = this.rbfTokenLogits(currentCoord, projection.phase);
      const probs = this.softmax(logits);
      const tokenIdx = this.sampleToken(probs, temperature);
      
      if (tokenIdx < this.tokenCenters.length) {
        result.push(this.tokenCenters[tokenIdx].char);
        
        const drift = 0.1;
        currentCoord.u += (Math.random() - 0.5) * drift;
        currentCoord.v += (Math.random() - 0.5) * drift;
      }
    }
    
    return result.join('');
  }

  trainOnCorpus(
    turns: Array<{
      turnFunction: TurnFunction | null;
      content: string;
      role: string;
    }>,
    epochs: number = 10,
    learningRate: number = 0.05
  ): { totalLoss: number; finalLoss: number } {
    const phaseTexts = new Map<ArcStage, string[]>();
    
    for (const turn of turns) {
      if (turn.turnFunction && turn.role === 'ai') {
        const phase = turn.turnFunction as ArcStage;
        const existing = phaseTexts.get(phase) || [];
        existing.push(turn.content);
        phaseTexts.set(phase, existing);
      }
    }
    
    const trainingSamples: Array<{
      phase: ArcStage;
      targetCharIdx: number;
      coord: PlaneCoord;
    }> = [];
    
    const vocab = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~";
    const charToIdx = new Map<string, number>();
    for (let i = 0; i < vocab.length; i++) {
      charToIdx.set(vocab[i], i);
    }
    
    const phases: ArcStage[] = ['PROMPT', 'REFLECTION', 'CHALLENGE', 'CLARIFICATION', 'SYNTHESIS', 'AUDIT'];
    
    phaseTexts.forEach((texts, phase) => {
      const phaseIdx = phases.indexOf(phase);
      const angleOffset = (2 * Math.PI * phaseIdx) / phases.length;
      
      for (const text of texts) {
        for (let i = 0; i < text.length; i++) {
          const char = text[i];
          const idx = charToIdx.get(char);
          if (idx !== undefined) {
            const posInText = i / (text.length || 1);
            const radius = 0.5 + posInText * 1.0;
            
            trainingSamples.push({
              phase,
              targetCharIdx: idx,
              coord: {
                u: radius * Math.cos(angleOffset + posInText * 0.5),
                v: radius * Math.sin(angleOffset + posInText * 0.5),
                magnitude: Math.log1p(radius)
              }
            });
          }
        }
      }
    });
    
    let totalLoss = 0;
    let finalLoss = 0;
    
    for (let epoch = 0; epoch < epochs; epoch++) {
      let epochLoss = 0;
      
      for (const sample of trainingSamples) {
        const logits = this.rbfTokenLogits(sample.coord, sample.phase);
        const probs = this.softmax(logits);
        
        const targetProb = Math.max(probs[sample.targetCharIdx], 1e-10);
        const loss = -Math.log(targetProb);
        epochLoss += loss;
        
        const targetCenter = this.tokenCenters[sample.targetCharIdx];
        const du = sample.coord.u - targetCenter.center.u;
        const dv = sample.coord.v - targetCenter.center.v;
        
        targetCenter.center.u += learningRate * du * (1 - probs[sample.targetCharIdx]);
        targetCenter.center.v += learningRate * dv * (1 - probs[sample.targetCharIdx]);
        targetCenter.alpha = Math.min(2.0, targetCenter.alpha + learningRate * 0.1);
        targetCenter.sigma = Math.max(0.1, Math.min(1.0, 
          targetCenter.sigma - learningRate * 0.05 * (1 - probs[sample.targetCharIdx])
        ));
        
        for (let k = 0; k < this.tokenCenters.length; k++) {
          if (k !== sample.targetCharIdx && probs[k] > 0.1) {
            const wrongCenter = this.tokenCenters[k];
            const dwu = sample.coord.u - wrongCenter.center.u;
            const dwv = sample.coord.v - wrongCenter.center.v;
            
            wrongCenter.center.u -= learningRate * 0.5 * dwu * probs[k];
            wrongCenter.center.v -= learningRate * 0.5 * dwv * probs[k];
          }
        }
      }
      
      totalLoss += epochLoss;
      finalLoss = epochLoss / (trainingSamples.length || 1);
    }
    
    phaseTexts.forEach((texts, phase) => {
      const charCounts = new Map<string, number>();
      let totalChars = 0;
      
      for (const text of texts) {
        for (const char of text) {
          charCounts.set(char, (charCounts.get(char) || 0) + 1);
          totalChars++;
        }
      }
      
      const bias = this.phaseVocabBias.get(phase) || [];
      for (let i = 0; i < this.tokenCenters.length; i++) {
        const char = this.tokenCenters[i].char;
        const count = charCounts.get(char) || 0;
        const freq = count / (totalChars || 1);
        bias[i] = Math.log(freq + 0.01) * 0.5;
      }
      this.phaseVocabBias.set(phase, bias);
    });
    
    this.trained = true;
    console.log(`[StereographicDecoder] Trained on ${trainingSamples.length} samples over ${epochs} epochs. Final loss: ${finalLoss.toFixed(4)}`);
    
    return { totalLoss, finalLoss };
  }

  private adjustCentersForPhase(phase: ArcStage, texts: string[]): void {
    const charPositions = new Map<string, { sumU: number; sumV: number; count: number }>();
    
    for (const text of texts) {
      const words = text.split(/\s+/);
      for (let wi = 0; wi < words.length; wi++) {
        const word = words[wi];
        const wordPos = wi / (words.length || 1);
        
        for (let ci = 0; ci < word.length; ci++) {
          const char = word[ci];
          const charPos = ci / (word.length || 1);
          
          const existing = charPositions.get(char) || { sumU: 0, sumV: 0, count: 0 };
          existing.sumU += (wordPos - 0.5) * 2;
          existing.sumV += (charPos - 0.5) * 2;
          existing.count++;
          charPositions.set(char, existing);
        }
      }
    }
    
    charPositions.forEach((pos, char) => {
      const center = this.tokenCenters.find(tc => tc.char === char);
      if (center && pos.count > 0) {
        const learningRate = 0.1;
        center.center.u += learningRate * (pos.sumU / pos.count);
        center.center.v += learningRate * (pos.sumV / pos.count);
      }
    });
  }

  decodeArcSequence(
    projections: PhaseProjection[],
    tokensPerPhase: number = 15,
    temperature: number = 0.7
  ): string[] {
    return projections.map(proj => 
      this.decodePhaseToTokens(proj, tokensPerPhase, temperature)
    );
  }

  generateResponse(
    projections: PhaseProjection[],
    maxLength: number = 128
  ): string {
    const synthProjection = projections.find(p => p.phase === 'SYNTHESIS');
    
    if (synthProjection) {
      const numTokens = Math.min(maxLength, 50 + Math.floor(synthProjection.coords.magnitude * 30));
      return this.decodePhaseToTokens(synthProjection, numTokens, 0.7);
    }
    
    const allOutputs = this.decodeArcSequence(projections, 20);
    return allOutputs.join(' ').slice(0, maxLength);
  }

  isTrainedToState(): boolean {
    return this.trained;
  }
}

export const stereographicDecoder = new StereographicDecoder();
