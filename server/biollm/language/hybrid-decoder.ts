/**
 * Hybrid Decoder: Template Selection Guided by Stereographic Projection
 * 
 * Combines the working template-based approach with Einstein's stereographic model:
 * - Templates provide readable text grounded in corpus
 * - Stereographic projection guides selection and ordering
 * - Arc phase determines which template pool to sample from
 * - Projection magnitude influences response length/elaboration
 */

import { OperationType } from '../core/gene';
import { TurnFunction } from '../../../shared/schema';
import { ArcStage } from '../core/reasoning-trace';
import { hoxGeneLayer, Domain } from '../core/hox-genes';
import { criticFeedback } from '../feedback/critic-feedback';

export interface PhaseProjection {
  phase: ArcStage;
  u: number;
  v: number;
  magnitude: number;
  activeGeneCount: number;
}

interface PhaseTemplate {
  text: string;
  centroid: { u: number; v: number };
  frequency: number;
  embedding?: Float32Array;  // Text embedding for semantic matching
  corpusId?: number;  // Track which corpus this template came from
  domain?: 'DNN_MATH' | 'NEUROSCIENCE' | 'GENERAL';  // Content domain
}

/**
 * Classify template content into domains based on keywords
 */
function classifyTemplateDomain(text: string): 'DNN_MATH' | 'NEUROSCIENCE' | 'GENERAL' {
  const lower = text.toLowerCase();
  
  // DNN/ML keywords (includes paper-specific terms)
  const dnnKeywords = [
    'gradient', 'backprop', 'loss function', 'neural network', 'activation',
    'derivative', 'chain rule', 'weight', 'layer', 'lstm', 'rnn', 'cnn',
    'gan', 'discriminator', 'generator', 'optimizer', 'learning rate',
    'softmax', 'sigmoid', 'relu', 'tanh', 'jacobian', 'hessian', 'epoch',
    'batch', 'forward pass', 'backward pass', 'tensor', 'matrix',
    'inner product', 'parameter space', 'error signal', 'attention head',
    // Paper-specific mathematical terms
    'theorem', 'lemma', 'algorithm', 'head map', 'tail map', 'convolution',
    'adjoint', 'composition', 'recursive', 'bptt', 'regression', 'classification',
    'mlp', 'dae', 'autoencoder', 'gru', 'nabla', 'partial derivative'
  ];
  
  // Neuroscience/brain imaging keywords
  const neuroKeywords = [
    'axon', 'brain', 'lsfm', 'allen atlas', 'voxel', 'cortex', 'neuron',
    'projection', 'fluorescence', 'mri', 'registration', 'd-lmbmap',
    'anatomical', 'dendrite', 'synapse', 'cerebellum', 'hippocampus',
    'whole-brain', 'cross-modality', 'atlas reference', 'segmentation'
  ];
  
  let dnnScore = 0;
  let neuroScore = 0;
  
  for (const kw of dnnKeywords) {
    if (lower.includes(kw)) dnnScore++;
  }
  
  for (const kw of neuroKeywords) {
    if (lower.includes(kw)) neuroScore++;
  }
  
  if (dnnScore > neuroScore && dnnScore > 0) return 'DNN_MATH';
  if (neuroScore > dnnScore && neuroScore > 0) return 'NEUROSCIENCE';
  return 'GENERAL';
}

/**
 * Simple text embedding using character n-grams
 * Creates a fixed-size vector from text for semantic comparison
 */
export function computeTextEmbedding(text: string, dim: number = 128): Float32Array {
  const embedding = new Float32Array(dim);
  const normalized = text.toLowerCase().replace(/[^a-z0-9\s]/g, '');
  const words = normalized.split(/\s+/).filter(w => w.length > 0);
  
  // Character trigram hashing
  for (let i = 0; i < text.length - 2; i++) {
    const trigram = text.slice(i, i + 3).toLowerCase();
    let hash = 0;
    for (let j = 0; j < trigram.length; j++) {
      hash = ((hash << 5) - hash + trigram.charCodeAt(j)) | 0;
    }
    const idx = Math.abs(hash) % dim;
    embedding[idx] += 1;
  }
  
  // Word-level features with position weighting
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    let hash = 0;
    for (let j = 0; j < word.length; j++) {
      hash = ((hash << 5) - hash + word.charCodeAt(j)) | 0;
    }
    const idx = Math.abs(hash) % dim;
    // Position weighting: earlier words matter more
    const positionWeight = 1 + (1 - i / words.length);
    embedding[idx] += positionWeight;
  }
  
  // Normalize to unit vector
  let norm = 0;
  for (let i = 0; i < dim; i++) {
    norm += embedding[i] * embedding[i];
  }
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < dim; i++) {
    embedding[i] /= norm;
  }
  
  return embedding;
}

/**
 * Cosine similarity between two embeddings
 */
export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export class HybridDecoder {
  private phaseTemplates: Map<ArcStage, PhaseTemplate[]> = new Map();
  private trained: boolean = false;

  constructor() {
    const phases: ArcStage[] = ['PROMPT', 'REFLECTION', 'CHALLENGE', 'CLARIFICATION', 'SYNTHESIS', 'AUDIT'];
    for (const phase of phases) {
      this.phaseTemplates.set(phase, []);
    }
  }

  /**
   * Clear all templates, optionally only for a specific corpus
   */
  clearTemplates(corpusId?: number): void {
    const phases: ArcStage[] = ['PROMPT', 'REFLECTION', 'CHALLENGE', 'CLARIFICATION', 'SYNTHESIS', 'AUDIT'];
    for (const phase of phases) {
      if (corpusId !== undefined) {
        // Remove only templates from this corpus
        const templates = this.phaseTemplates.get(phase) || [];
        this.phaseTemplates.set(phase, templates.filter(t => t.corpusId !== corpusId));
      } else {
        // Clear all templates
        this.phaseTemplates.set(phase, []);
      }
    }
    if (corpusId === undefined) {
      this.trained = false;
    }
  }

  trainOnCorpus(
    turns: Array<{
      turnFunction: TurnFunction | null;
      content: string;
      role: string;
    }>,
    corpusId?: number,
    clearFirst: boolean = false
  ): { templatesPerPhase: Record<string, number> } {
    // Optionally clear templates before loading
    if (clearFirst) {
      this.clearTemplates(corpusId);  // Clear only this corpus's templates, or all if corpusId undefined
    }
    const phases: ArcStage[] = ['PROMPT', 'REFLECTION', 'CHALLENGE', 'CLARIFICATION', 'SYNTHESIS', 'AUDIT'];
    const result: Record<string, number> = {};

    for (const turn of turns) {
      if (turn.turnFunction && turn.role === 'ai') {
        const phase = turn.turnFunction as ArcStage;
        const templates = this.phaseTemplates.get(phase) || [];
        
        const sentences = turn.content.split(/(?<=[.!?])\s+/).filter(s => s.length > 5);
        
        const phaseIdx = phases.indexOf(phase);
        const baseAngle = (2 * Math.PI * phaseIdx) / phases.length;
        
        for (let i = 0; i < sentences.length; i++) {
          const posRatio = i / (sentences.length || 1);
          const radius = 0.5 + posRatio * 0.5 + Math.random() * 0.2;
          const sentenceText = sentences[i].trim();
          
          templates.push({
            text: sentenceText,
            centroid: {
              u: radius * Math.cos(baseAngle + posRatio * 0.3),
              v: radius * Math.sin(baseAngle + posRatio * 0.3)
            },
            frequency: 1,
            embedding: computeTextEmbedding(sentenceText),  // Compute semantic embedding
            corpusId,  // Track source corpus
            domain: classifyTemplateDomain(sentenceText)  // Classify content domain
          });
        }
        
        this.phaseTemplates.set(phase, templates);
      }
    }

    for (const phase of phases) {
      result[phase] = this.phaseTemplates.get(phase)?.length || 0;
    }

    this.trained = true;
    console.log(`[HybridDecoder] Trained. Templates per phase:`, result);
    return { templatesPerPhase: result };
  }

  selectTemplateByProjection(
    projection: PhaseProjection,
    count: number = 2,
    inputText?: string  // NEW: input text for semantic matching
  ): string[] {
    let templates = this.phaseTemplates.get(projection.phase) || [];
    
    if (templates.length === 0) {
      return [`[${projection.phase}: No templates available]`];
    }

    // Domain filtering: detect query domain and filter templates
    if (inputText) {
      const queryDomain = classifyTemplateDomain(inputText);
      
      // Filter to matching domain, fall back to GENERAL if no matches
      const domainMatched = templates.filter(t => t.domain === queryDomain);
      const generalMatched = templates.filter(t => t.domain === 'GENERAL');
      
      if (domainMatched.length > 0) {
        templates = domainMatched;
      } else if (generalMatched.length > 0) {
        templates = generalMatched;
      }
      // If no domain/general matches, use all templates
    }

    // Compute input embedding if provided
    const inputEmbedding = inputText ? computeTextEmbedding(inputText) : null;

    const scored = templates.map((t, idx) => {
      // Semantic similarity score (primary factor when input provided)
      let semanticScore = 0;
      if (inputEmbedding && t.embedding) {
        semanticScore = cosineSimilarity(inputEmbedding, t.embedding);
      }
      
      // Projection-based score (secondary factor)
      const normalizedU = projection.u / (Math.abs(projection.u) + 1);
      const normalizedV = projection.v / (Math.abs(projection.v) + 1);
      const du = normalizedU - t.centroid.u;
      const dv = normalizedV - t.centroid.v;
      const dist = Math.sqrt(du * du + dv * dv);
      const projectionScore = 1 / (dist + 0.1);
      
      // Length bonus for elaborate responses
      const lengthBonus = projection.magnitude > 0.8 
        ? Math.min(t.text.length / 100, 1) * 0.1 
        : 0;
      
      // CRITIC weight from feedback loop (reinforced templates score higher)
      const criticWeight = criticFeedback.getWeightMultiplier(t.text);
      
      // Combined score: semantic similarity dominates when input is provided
      const baseScore = inputEmbedding 
        ? semanticScore * 0.8 + projectionScore * 0.1 + lengthBonus
        : projectionScore + lengthBonus;
      
      // Apply CRITIC weight (learned preference)
      const score = baseScore * criticWeight;
      
      return {
        template: t,
        score,
        semanticScore,
        idx
      };
    });

    scored.sort((a, b) => b.score - a.score);
    
    const uniqueSelected: string[] = [];
    const usedIdx = new Set<number>();
    
    for (const s of scored) {
      if (uniqueSelected.length >= count) break;
      if (!usedIdx.has(s.idx)) {
        uniqueSelected.push(s.template.text);
        usedIdx.add(s.idx);
      }
    }

    return uniqueSelected;
  }

  /**
   * Search ALL templates across ALL phases for the single best semantic match
   * This avoids phase restrictions that can miss relevant content
   */
  selectBestTemplateGlobally(inputText: string): { text: string; phase: string; score: number } | null {
    const phases: ArcStage[] = ['PROMPT', 'REFLECTION', 'CHALLENGE', 'CLARIFICATION', 'SYNTHESIS', 'AUDIT'];
    const inputEmbedding = computeTextEmbedding(inputText);
    
    let bestMatch: { text: string; phase: string; score: number } | null = null;
    
    for (const phase of phases) {
      const templates = this.phaseTemplates.get(phase) || [];
      
      for (const t of templates) {
        if (!t.embedding) continue;
        
        const semanticScore = cosineSimilarity(inputEmbedding, t.embedding);
        
        // Apply CRITIC weight boost if available
        const weight = criticFeedback.getTemplateWeight(t.text) as unknown as number;
        const finalScore = semanticScore * weight;
        
        if (!bestMatch || finalScore > bestMatch.score) {
          bestMatch = {
            text: t.text,
            phase,
            score: finalScore
          };
        }
      }
    }
    
    return bestMatch;
  }

  generateResponse(
    projections: PhaseProjection[],
    options: {
      maxSentences?: number;
      includePhaseLabels?: boolean;
      primaryPhases?: ArcStage[];
      inputText?: string;  // NEW: for semantic matching
    } = {}
  ): {
    response: string;
    phaseContributions: Record<string, string[]>;
    projectionDetails: Array<{ phase: string; u: string; v: string; magnitude: string }>;
  } {
    const {
      maxSentences = 3,
      includePhaseLabels = false,
      primaryPhases = ['SYNTHESIS'],
      inputText
    } = options;

    const phaseContributions: Record<string, string[]> = {};
    const allSentences: string[] = [];

    for (const proj of projections) {
      const isPrimary = primaryPhases.includes(proj.phase);
      const count = isPrimary ? maxSentences : 1;
      
      // Pass inputText for semantic matching
      const selected = this.selectTemplateByProjection(proj, count, inputText);
      phaseContributions[proj.phase] = selected;
      
      if (isPrimary) {
        for (const s of selected) {
          if (includePhaseLabels) {
            allSentences.push(`[${proj.phase}] ${s}`);
          } else {
            allSentences.push(s);
          }
        }
      }
    }

    const response = allSentences.join(' ');

    return {
      response,
      phaseContributions,
      projectionDetails: projections.map(p => ({
        phase: p.phase,
        u: p.u.toFixed(4),
        v: p.v.toFixed(4),
        magnitude: p.magnitude.toFixed(4)
      }))
    };
  }

  generateFullArcResponse(
    projections: PhaseProjection[],
    prompt?: string
  ): {
    arcSequence: Array<{ phase: string; text: string }>;
    fullText: string;
    detectedDomain?: Domain;
  } {
    let detectedDomain: Domain = 'NEUROSCIENCE';
    
    if (prompt) {
      detectedDomain = hoxGeneLayer.detectDomain(prompt);
      hoxGeneLayer.activateDomain(detectedDomain);
    }
    
    const arcSequence: Array<{ phase: string; text: string }> = [];
    
    for (const proj of projections) {
      // Pass prompt for semantic matching
      const sentences = this.selectTemplateByProjection(proj, 1, prompt);
      let text = sentences[0] || '';
      
      if (detectedDomain !== 'NEUROSCIENCE' && text) {
        text = hoxGeneLayer.transformOutput(text, detectedDomain);
      }
      
      arcSequence.push({
        phase: proj.phase,
        text
      });
    }

    const fullText = arcSequence.map(a => a.text).filter(t => t).join(' ');

    return { arcSequence, fullText, detectedDomain };
  }

  isTrainedToState(): boolean {
    return this.trained;
  }

  exportTemplates(): {
    trained: boolean;
    templates: Record<string, Array<{ text: string; centroid: { u: number; v: number }; frequency: number }>>;
  } {
    const templates: Record<string, Array<{ text: string; centroid: { u: number; v: number }; frequency: number }>> = {};
    
    for (const [phase, phaseTemplates] of this.phaseTemplates) {
      templates[phase] = phaseTemplates.map(t => ({
        text: t.text,
        centroid: { u: t.centroid.u, v: t.centroid.v },
        frequency: t.frequency
      }));
    }
    
    return { trained: this.trained, templates };
  }

  importTemplates(data: {
    trained: boolean;
    templates: Record<string, Array<{ text: string; centroid: { u: number; v: number }; frequency: number }>>;
  }): void {
    this.trained = data.trained;
    
    for (const [phase, templates] of Object.entries(data.templates)) {
      const phaseKey = phase as ArcStage;
      this.phaseTemplates.set(phaseKey, templates.map(t => ({
        text: t.text,
        centroid: { u: t.centroid.u, v: t.centroid.v },
        frequency: t.frequency,
        embedding: computeTextEmbedding(t.text)  // Recompute embeddings on load
      })));
    }
    
    let totalTemplates = 0;
    for (const templates of this.phaseTemplates.values()) {
      totalTemplates += templates.length;
    }
    console.log(`[HybridDecoder] Imported ${totalTemplates} templates with embeddings across ${this.phaseTemplates.size} phases`);
  }

  getTemplateCount(): number {
    let total = 0;
    for (const templates of this.phaseTemplates.values()) {
      total += templates.length;
    }
    return total;
  }
}

export const hybridDecoder = new HybridDecoder();
