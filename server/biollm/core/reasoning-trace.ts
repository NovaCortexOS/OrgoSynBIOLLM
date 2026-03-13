/**
 * BioLLM Reasoning Trace System
 * 
 * Captures HOW a neuron reasons through its chromosome topology.
 * Maps neural processing phases to dialogic arc stages:
 *   Input Phase → PROMPT (receiving the question)
 *   Core Phase → REFLECTION (initial processing)
 *   Memory Phase → CHALLENGE (integrating past knowledge)
 *   Attention Phase → CLARIFICATION (focusing on key aspects)
 *   Output Phase → SYNTHESIS (forming response)
 *   Ensemble/Repair/Master → AUDIT (quality control)
 */

import { ChromosomeType, Chromosome, CHROMOSOME_NAMES } from './chromosome';
import { Gene, OperationType } from './gene';
import { CharTokenizer } from '../language/tokenizer';

export type ArcStage = 'PROMPT' | 'REFLECTION' | 'CHALLENGE' | 'CLARIFICATION' | 'SYNTHESIS' | 'AUDIT';

export interface GeneActivation {
  geneId: string;
  geneName: string;
  operation: OperationType;
  inputSignal: number;
  outputSignal: number;
  promoterThreshold: number;
  chromatinAccessibility: number;
  wasExpressed: boolean;
}

export interface ChromosomeActivation {
  chromosomeType: ChromosomeType;
  chromosomeName: string;
  homolog: 'maternal' | 'paternal';
  geneCount: number;
  activeGenes: number;
  totalExpression: number;
  geneActivations: GeneActivation[];
}

export interface PhaseTrace {
  phaseName: string;
  arcStage: ArcStage;
  chromosomesInvolved: ChromosomeType[];
  inputSignalMean: number;
  outputSignalMean: number;
  signalDelta: number;
  activations: ChromosomeActivation[];
  processingNarrative: string;
}

export interface ReasoningTrace {
  inputText: string;
  phases: PhaseTrace[];
  arcProgression: ArcStage[];
  totalActiveGenes: number;
  totalChromosomesUsed: number;
  dominantHomolog: 'maternal' | 'paternal' | 'balanced';
  firingThresholdReached: boolean;
  membranePotential: number;
  synthesisNarrative: string;
  generatedResponse: string;
}

export const PHASE_TO_ARC: Record<string, ArcStage> = {
  'Input': 'PROMPT',
  'Core': 'REFLECTION',
  'Memory': 'CHALLENGE',
  'Attention': 'CLARIFICATION',
  'Output': 'SYNTHESIS',
  'Ensemble': 'AUDIT',
  'Repair': 'AUDIT',
  'Master': 'AUDIT',
};

export function generatePhaseNarrative(phase: PhaseTrace): string {
  const intensity = phase.signalDelta > 0.1 ? 'strongly' : phase.signalDelta > 0 ? 'subtly' : 'minimally';
  const activeCount = phase.activations.reduce((sum, a) => sum + a.activeGenes, 0);
  const totalGenes = phase.activations.reduce((sum, a) => sum + a.geneCount, 0);
  
  const arcDescriptions: Record<ArcStage, string> = {
    'PROMPT': `Receiving and encoding the input through dendritic processing`,
    'REFLECTION': `Initial reasoning: transforming patterns through core computation`,
    'CHALLENGE': `Integrating past knowledge from memory stores`,
    'CLARIFICATION': `Focusing attention on salient features of the problem`,
    'SYNTHESIS': `Forming the response through output projection`,
    'AUDIT': `Quality control and ensemble regulation`,
  };
  
  return `${arcDescriptions[phase.arcStage]}. Signal ${intensity} modified (Δ${(phase.signalDelta * 100).toFixed(1)}%). ` +
    `${activeCount}/${totalGenes} genes expressed across ${phase.chromosomesInvolved.length} chromosome pairs.`;
}

export function traceChromosomeExecution(
  chromosome: Chromosome,
  homolog: 'maternal' | 'paternal',
  inputSignal: Float32Array,
  outputSignal: Float32Array
): ChromosomeActivation {
  const inputMean = inputSignal.reduce((a, b) => a + b, 0) / inputSignal.length;
  const outputMean = outputSignal.reduce((a, b) => a + b, 0) / outputSignal.length;
  
  const geneActivations: GeneActivation[] = chromosome.genes.map((gene, idx) => {
    const geneInput = inputMean;
    const geneOutput = outputMean * (idx + 1) / chromosome.genes.length;
    const wasExpressed = Math.abs(geneOutput) > 0.01 && gene.promoter.chromatinAccessibility > 0.5;
    
    return {
      geneId: gene.id,
      geneName: gene.name,
      operation: gene.codingSequence.operation,
      inputSignal: geneInput,
      outputSignal: geneOutput,
      promoterThreshold: gene.promoter.threshold,
      chromatinAccessibility: gene.promoter.chromatinAccessibility,
      wasExpressed,
    };
  });
  
  const activeGenes = geneActivations.filter(g => g.wasExpressed).length;
  
  return {
    chromosomeType: chromosome.id,
    chromosomeName: CHROMOSOME_NAMES[chromosome.id] || chromosome.name,
    homolog,
    geneCount: chromosome.genes.length,
    activeGenes,
    totalExpression: outputMean,
    geneActivations,
  };
}

/**
 * Generate a full reasoning trace for a neuron processing input text
 * This is the 3D→2D projection: chromosome topology → arc phase activations
 */
export function generateFullReasoningTrace(neuron: { toJSON: () => any; forward: (input: Float32Array) => Float32Array }, inputText: string): ReasoningTrace {
  const tokenizer = new CharTokenizer();
  
  const tokens = tokenizer.encode(inputText);
  const input = tokenizer.toFloat32Array(tokens, 128);
  const output = neuron.forward(input);
  
  const neuronData = neuron.toJSON();
  const chromosomePairs = neuronData.chromosomePairs || {};
  
  const phases: PhaseTrace[] = [];
  const arcProgression: ArcStage[] = [];
  let totalActiveGenes = 0;
  let maternalCount = 0;
  let paternalCount = 0;
  
  const phaseChromosomes: { phase: string; types: ChromosomeType[]; arc: ArcStage }[] = [
    { phase: 'Input', types: [1, 2, 3], arc: 'PROMPT' },
    { phase: 'Core', types: [4, 5, 6, 7, 8], arc: 'REFLECTION' },
    { phase: 'Memory', types: [9, 10, 11], arc: 'CHALLENGE' },
    { phase: 'Attention', types: [12, 13, 14], arc: 'CLARIFICATION' },
    { phase: 'Output', types: [15, 16, 17, 18], arc: 'SYNTHESIS' },
    { phase: 'Ensemble', types: [19, 20, 21, 22, 23], arc: 'AUDIT' }
  ];
  
  for (const phaseConfig of phaseChromosomes) {
    const activations: ChromosomeActivation[] = [];
    let phaseInputSum = 0;
    let phaseOutputSum = 0;
    let phaseCount = 0;
    
    for (const chromType of phaseConfig.types) {
      const pair = chromosomePairs[chromType];
      if (!pair) continue;
      
      for (const homolog of ['maternal', 'paternal'] as const) {
        const chromosome = pair[homolog];
        if (!chromosome) continue;
        
        const chromActivation = traceChromosomeExecution(
          chromosome,
          homolog,
          input,
          output
        );
        
        activations.push(chromActivation);
        totalActiveGenes += chromActivation.activeGenes;
        phaseInputSum += chromActivation.geneActivations.reduce((s, g) => s + g.inputSignal, 0);
        phaseOutputSum += chromActivation.geneActivations.reduce((s, g) => s + g.outputSignal, 0);
        phaseCount += chromActivation.geneCount;
        
        if (homolog === 'maternal') maternalCount += chromActivation.activeGenes;
        else paternalCount += chromActivation.activeGenes;
      }
    }
    
    const inputMean = phaseCount > 0 ? phaseInputSum / phaseCount : 0;
    const outputMean = phaseCount > 0 ? phaseOutputSum / phaseCount : 0;
    const signalDelta = inputMean !== 0 ? (outputMean - inputMean) / Math.abs(inputMean) : 0;
    
    const phaseTrace: PhaseTrace = {
      phaseName: phaseConfig.phase,
      arcStage: phaseConfig.arc,
      chromosomesInvolved: phaseConfig.types,
      inputSignalMean: inputMean,
      outputSignalMean: outputMean,
      signalDelta,
      activations,
      processingNarrative: generatePhaseNarrative({
        phaseName: phaseConfig.phase,
        arcStage: phaseConfig.arc,
        chromosomesInvolved: phaseConfig.types,
        inputSignalMean: inputMean,
        outputSignalMean: outputMean,
        signalDelta,
        activations,
        processingNarrative: ''
      })
    };
    
    phases.push(phaseTrace);
    arcProgression.push(phaseConfig.arc);
  }
  
  const membranePotential = output.reduce((s, v) => s + Math.abs(v), 0) / output.length;
  const dominantHomolog = maternalCount > paternalCount * 1.2 ? 'maternal' : 
                          paternalCount > maternalCount * 1.2 ? 'paternal' : 'balanced';
  
  return {
    inputText,
    phases,
    arcProgression,
    totalActiveGenes,
    totalChromosomesUsed: phases.reduce((s, p) => s + p.activations.length, 0),
    dominantHomolog,
    firingThresholdReached: membranePotential > 0.5,
    membranePotential,
    synthesisNarrative: '',
    generatedResponse: ''
  };
}

export function generateSynthesisNarrative(trace: ReasoningTrace): string {
  const phases = trace.phases;
  const promptPhase = phases.find(p => p.arcStage === 'PROMPT');
  const synthesisPhase = phases.find(p => p.arcStage === 'SYNTHESIS');
  
  const narrativeParts: string[] = [];
  
  narrativeParts.push(`Input processed through ${trace.arcProgression.length} arc stages.`);
  
  if (promptPhase) {
    narrativeParts.push(`PROMPT stage captured input via ${promptPhase.activations.length} chromosome pairs.`);
  }
  
  const reflectionPhase = phases.find(p => p.arcStage === 'REFLECTION');
  if (reflectionPhase && reflectionPhase.signalDelta > 0) {
    narrativeParts.push(`REFLECTION amplified signal by ${(reflectionPhase.signalDelta * 100).toFixed(1)}%.`);
  }
  
  const attentionPhase = phases.find(p => p.arcStage === 'CLARIFICATION');
  if (attentionPhase) {
    narrativeParts.push(`CLARIFICATION focused through ${attentionPhase.activations.length} attention heads.`);
  }
  
  if (synthesisPhase) {
    narrativeParts.push(`SYNTHESIS formed response with ${synthesisPhase.activations.reduce((s, a) => s + a.activeGenes, 0)} active genes.`);
  }
  
  narrativeParts.push(`Membrane potential: ${(trace.membranePotential * 100).toFixed(1)}% - ${trace.firingThresholdReached ? 'FIRED' : 'subthreshold'}.`);
  narrativeParts.push(`Dominant expression: ${trace.dominantHomolog} lineage.`);
  
  return narrativeParts.join(' ');
}
