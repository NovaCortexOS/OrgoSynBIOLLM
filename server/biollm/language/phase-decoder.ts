import { TurnFunction } from '../../../shared/schema';
import { ReasoningTrace, PhaseTrace, ArcStage, GeneActivation as TraceGeneActivation, ChromosomeActivation } from '../core/reasoning-trace';

export interface PhaseVocabulary {
  phase: TurnFunction;
  triggerWords: string[];
  connectives: string[];
  patterns: string[];
}

const PHASE_VOCABULARY: PhaseVocabulary[] = [
  {
    phase: 'PROMPT',
    triggerWords: ['what', 'how', 'why', 'when', 'where', 'who', 'which', 'can', 'could', 'would', 'should', 'is', 'are', 'does', 'do'],
    connectives: ['?', 'about', 'explain', 'describe', 'tell me', 'help me understand'],
    patterns: ['What is', 'How does', 'Why is', 'Can you', 'Could you', 'What makes']
  },
  {
    phase: 'REFLECTION',
    triggerWords: ['consider', 'observe', 'note', 'see', 'appear', 'seem', 'suggest', 'indicate', 'show', 'reveal', 'emerge'],
    connectives: ['First,', 'Initially,', 'Looking at', 'Considering', 'Upon examination', 'When we look at'],
    patterns: ['We can see that', 'This shows', 'Looking at this', 'It appears that', 'The data suggests']
  },
  {
    phase: 'CHALLENGE',
    triggerWords: ['but', 'however', 'although', 'despite', 'yet', 'still', 'problem', 'issue', 'concern', 'difficulty', 'question'],
    connectives: ['But', 'However,', 'Yet', 'Despite this,', 'The challenge is', 'The problem is'],
    patterns: ['But what about', 'However this', 'The issue is', 'This raises questions about', 'How can we address']
  },
  {
    phase: 'CLARIFICATION',
    triggerWords: ['specifically', 'particularly', 'namely', 'precisely', 'detail', 'explain', 'elaborate', 'means', 'because'],
    connectives: ['Specifically,', 'To be precise,', 'In detail,', 'More specifically,', 'This means that'],
    patterns: ['Specifically,', 'To elaborate,', 'This works by', 'The mechanism is', 'In practice,']
  },
  {
    phase: 'SYNTHESIS',
    triggerWords: ['therefore', 'thus', 'consequently', 'overall', 'together', 'combines', 'integrates', 'achieves', 'enables', 'allows'],
    connectives: ['Therefore,', 'Thus,', 'In summary,', 'Overall,', 'Together, these', 'This enables'],
    patterns: ['In summary,', 'This achieves', 'Together these', 'The result is', 'This enables', 'By combining']
  },
  {
    phase: 'AUDIT',
    triggerWords: ['verify', 'confirm', 'check', 'ensure', 'validate', 'test', 'measure', 'evaluate', 'assess', 'compare'],
    connectives: ['To verify,', 'Checking this,', 'Upon validation,', 'The tests show', 'Measurements indicate'],
    patterns: ['We can verify', 'Testing shows', 'Validation confirms', 'Assessment reveals', 'Comparing results']
  }
];

export interface GeneActivationSummary {
  operation: string;
  signal: number;
  delta: number;
}

export interface PhaseActivation {
  phase: TurnFunction;
  activeGenes: GeneActivationSummary[];
  signalDelta: number;
  dominantOperations: string[];
}

export class PhaseDecoder {
  private phaseVocab: Map<TurnFunction, PhaseVocabulary>;
  private trainedPatterns: Map<TurnFunction, string[]>;
  
  constructor() {
    this.phaseVocab = new Map();
    PHASE_VOCABULARY.forEach(pv => this.phaseVocab.set(pv.phase, pv));
    this.trainedPatterns = new Map();
  }

  trainOnCorpus(turns: Array<{ turnFunction: TurnFunction | null; content: string; role: string }>): void {
    const phaseTexts = new Map<TurnFunction, string[]>();
    
    for (const turn of turns) {
      if (turn.turnFunction && turn.role === 'ai') {
        const existing = phaseTexts.get(turn.turnFunction) || [];
        existing.push(turn.content);
        phaseTexts.set(turn.turnFunction, existing);
      }
    }
    
    phaseTexts.forEach((texts, phase) => {
      const patterns = this.extractPatterns(texts);
      this.trainedPatterns.set(phase, patterns);
    });
    
    console.log(`[PhaseDecoder] Trained on ${turns.length} turns`);
    this.trainedPatterns.forEach((patterns, phase) => {
      console.log(`  ${phase}: ${patterns.length} patterns extracted`);
    });
  }

  private extractPatterns(texts: string[]): string[] {
    const patterns: string[] = [];
    
    for (const text of texts) {
      const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
      for (const sentence of sentences) {
        const trimmed = sentence.trim();
        if (trimmed.length > 20 && trimmed.length < 200) {
          patterns.push(trimmed);
        }
      }
    }
    
    return patterns;
  }

  decodePhaseActivation(activation: PhaseActivation, reasoningTrace?: ReasoningTrace): string {
    const vocab = this.phaseVocab.get(activation.phase);
    if (!vocab) {
      return this.fallbackDecode(activation);
    }
    
    const trainedPatterns = this.trainedPatterns.get(activation.phase) || [];
    
    if (trainedPatterns.length > 0) {
      const patternIndex = this.selectPatternByActivation(activation, trainedPatterns.length);
      let pattern = trainedPatterns[patternIndex];
      
      pattern = this.modulateBySignalDelta(pattern, activation.signalDelta);
      
      return pattern;
    }
    
    return this.generateFromVocab(vocab, activation);
  }

  private selectPatternByActivation(activation: PhaseActivation, numPatterns: number): number {
    let hash = 0;
    for (const gene of activation.activeGenes) {
      hash += Math.abs(gene.signal * 1000) | 0;
      hash += gene.operation.charCodeAt(0);
    }
    hash += Math.abs(activation.signalDelta * 100) | 0;
    
    return hash % numPatterns;
  }

  private modulateBySignalDelta(pattern: string, delta: number): string {
    if (delta > 20) {
      return pattern.replace(/\b(is|are|was|were)\b/gi, (match) => {
        const replacements: Record<string, string> = {
          'is': 'strongly indicates',
          'are': 'clearly demonstrate',
          'was': 'significantly showed',
          'were': 'definitively established'
        };
        return replacements[match.toLowerCase()] || match;
      });
    } else if (delta < -10) {
      return pattern.replace(/\b(is|are|was|were)\b/gi, (match) => {
        const replacements: Record<string, string> = {
          'is': 'may be',
          'are': 'appear to be',
          'was': 'seemed to be',
          'were': 'appeared to be'
        };
        return replacements[match.toLowerCase()] || match;
      });
    }
    return pattern;
  }

  private generateFromVocab(vocab: PhaseVocabulary, activation: PhaseActivation): string {
    const patternIdx = Math.abs(activation.signalDelta * 10) % vocab.patterns.length | 0;
    const connIdx = Math.abs(activation.activeGenes.length) % vocab.connectives.length | 0;
    
    return `${vocab.connectives[connIdx]} ${vocab.patterns[patternIdx].toLowerCase()}...`;
  }

  private fallbackDecode(activation: PhaseActivation): string {
    const opStr = activation.dominantOperations.slice(0, 3).join(', ');
    const deltaSign = activation.signalDelta >= 0 ? '+' : '';
    return `[${activation.phase}] Active: ${opStr} (Δ${deltaSign}${activation.signalDelta.toFixed(1)}%)`;
  }

  mapArcStageToTurnFunction(arcStage: ArcStage): TurnFunction {
    return arcStage as TurnFunction;
  }

  extractPhaseActivation(trace: ReasoningTrace, phaseIndex: number): PhaseActivation {
    const phaseData = trace.phases[phaseIndex];
    
    if (!phaseData) {
      return {
        phase: 'SYNTHESIS',
        activeGenes: [],
        signalDelta: 0,
        dominantOperations: []
      };
    }
    
    const activeGenes: GeneActivationSummary[] = [];
    for (const chromActivation of phaseData.activations) {
      for (const geneAct of chromActivation.geneActivations) {
        if (geneAct.wasExpressed) {
          activeGenes.push({
            operation: geneAct.operation,
            signal: geneAct.outputSignal,
            delta: geneAct.outputSignal - geneAct.inputSignal
          });
        }
      }
    }
    
    const dominantOps = activeGenes
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 3)
      .map(g => g.operation);
    
    return {
      phase: this.mapArcStageToTurnFunction(phaseData.arcStage),
      activeGenes,
      signalDelta: phaseData.signalDelta * 100,
      dominantOperations: dominantOps
    };
  }

  decodeReasoningTrace(trace: ReasoningTrace): string[] {
    const outputs: string[] = [];
    
    for (let i = 0; i < trace.phases.length; i++) {
      const activation = this.extractPhaseActivation(trace, i);
      const decoded = this.decodePhaseActivation(activation, trace);
      outputs.push(decoded);
    }
    
    return outputs;
  }

  decodeFullResponse(trace: ReasoningTrace): string {
    const phaseOutputs = this.decodeReasoningTrace(trace);
    
    const synthPhases = trace.phases.filter(p => p.arcStage === 'SYNTHESIS');
    if (synthPhases.length > 0) {
      const synthIdx = trace.phases.indexOf(synthPhases[0]);
      return phaseOutputs[synthIdx] || phaseOutputs.join(' ');
    }
    
    return phaseOutputs.join(' ');
  }
}

export const phaseDecoder = new PhaseDecoder();
