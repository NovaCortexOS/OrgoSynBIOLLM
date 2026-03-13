#!/usr/bin/env npx tsx
/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║                                                                              ║
 * ║                         SOCRATIC TRAINING MODULE                             ║
 * ║                                                                              ║
 * ║  "I cannot teach anybody anything. I can only make them think."              ║
 * ║                                                    — Socrates                ║
 * ║                                                                              ║
 * ║  The Socratic method doesn't inject knowledge.                               ║
 * ║  It navigates toward knowledge through questioning.                          ║
 * ║                                                                              ║
 * ║  This IS the Babel principle applied to dialogue:                            ║
 * ║    - Questions are navigation vectors                                        ║
 * ║    - Answers are coordinates                                                 ║
 * ║    - Contradiction reveals wrong paths                                       ║
 * ║    - Synthesis is finding the meaningful region                              ║
 * ║                                                                              ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { LiveBioNetwork, NeuronPool } from './network_training';
import { ArcPhase, TrainingSample, DialogueTurn, createMockCorpus } from './corpus_train';
import { 
  BabelCoordinate, 
  computeCoordinate, 
  BabelTrainer,
  NavigationResult,
  SelectionGradient,
  computeSelectionGradient,
} from './babel_training';

// ═══════════════════════════════════════════════════════════════════════════════
// THE SOCRATIC DIALECTIC
// ═══════════════════════════════════════════════════════════════════════════════

export enum SocraticPhase {
  THESIS = "THESIS",
  ELENCHUS = "ELENCHUS",
  APORIA = "APORIA",
  SYNTHESIS = "SYNTHESIS",
  ANAMNESIS = "ANAMNESIS",
}

export const SOCRATIC_TO_ARC: Record<SocraticPhase, ArcPhase> = {
  [SocraticPhase.THESIS]: ArcPhase.PROMPT,
  [SocraticPhase.ELENCHUS]: ArcPhase.CHALLENGE,
  [SocraticPhase.APORIA]: ArcPhase.REFLECTION,
  [SocraticPhase.SYNTHESIS]: ArcPhase.SYNTHESIS,
  [SocraticPhase.ANAMNESIS]: ArcPhase.AUDIT,
};

export const SOCRATIC_TO_POOLS: Record<SocraticPhase, NeuronPool[]> = {
  [SocraticPhase.THESIS]: [NeuronPool.SENSORY, NeuronPool.MEMORY],
  [SocraticPhase.ELENCHUS]: [NeuronPool.CRITIC, NeuronPool.VALIDATOR],
  [SocraticPhase.APORIA]: [NeuronPool.MEMORY, NeuronPool.RELAY],
  [SocraticPhase.SYNTHESIS]: [NeuronPool.INTEGRATOR, NeuronPool.OUTPUT],
  [SocraticPhase.ANAMNESIS]: [NeuronPool.VALIDATOR, NeuronPool.OUTPUT],
};

// ═══════════════════════════════════════════════════════════════════════════════
// SOCRATIC QUESTION TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export enum QuestionType {
  CLARIFY = "CLARIFY",
  PROBE_ASSUMPTION = "PROBE_ASSUMPTION",
  PROBE_REASON = "PROBE_REASON",
  VIEWPOINT = "VIEWPOINT",
  IMPLICATION = "IMPLICATION",
  META = "META",
}

export interface SocraticQuestion {
  type: QuestionType;
  content: string;
  phase: SocraticPhase;
  direction: 'explore' | 'challenge' | 'synthesize';
  pressure: number;
}

export function generateQuestion(
  currentPhase: SocraticPhase,
  previousResponse: string,
  depth: number
): SocraticQuestion {
  const questionTemplates: Record<SocraticPhase, SocraticQuestion[]> = {
    [SocraticPhase.THESIS]: [
      { type: QuestionType.CLARIFY, content: "What do you mean by that?", phase: SocraticPhase.THESIS, direction: 'explore', pressure: 0.3 },
      { type: QuestionType.PROBE_ASSUMPTION, content: "What are you assuming here?", phase: SocraticPhase.THESIS, direction: 'explore', pressure: 0.4 },
    ],
    [SocraticPhase.ELENCHUS]: [
      { type: QuestionType.PROBE_REASON, content: "What is your evidence for this?", phase: SocraticPhase.ELENCHUS, direction: 'challenge', pressure: 0.7 },
      { type: QuestionType.VIEWPOINT, content: "What would someone who disagrees say?", phase: SocraticPhase.ELENCHUS, direction: 'challenge', pressure: 0.8 },
    ],
    [SocraticPhase.APORIA]: [
      { type: QuestionType.META, content: "Do you see the contradiction?", phase: SocraticPhase.APORIA, direction: 'challenge', pressure: 0.9 },
      { type: QuestionType.CLARIFY, content: "What do we actually know?", phase: SocraticPhase.APORIA, direction: 'explore', pressure: 0.5 },
    ],
    [SocraticPhase.SYNTHESIS]: [
      { type: QuestionType.IMPLICATION, content: "What follows from this understanding?", phase: SocraticPhase.SYNTHESIS, direction: 'synthesize', pressure: 0.6 },
      { type: QuestionType.PROBE_REASON, content: "How does this resolve the earlier contradiction?", phase: SocraticPhase.SYNTHESIS, direction: 'synthesize', pressure: 0.7 },
    ],
    [SocraticPhase.ANAMNESIS]: [
      { type: QuestionType.META, content: "Did you not know this all along?", phase: SocraticPhase.ANAMNESIS, direction: 'synthesize', pressure: 0.4 },
      { type: QuestionType.IMPLICATION, content: "What else must be true?", phase: SocraticPhase.ANAMNESIS, direction: 'explore', pressure: 0.5 },
    ],
  };
  
  const templates = questionTemplates[currentPhase];
  const selected = templates[depth % templates.length];
  
  return { ...selected, pressure: selected.pressure * (1 + depth * 0.1) };
}

// ═══════════════════════════════════════════════════════════════════════════════
// THE SOCRATIC DIALOGUE
// ═══════════════════════════════════════════════════════════════════════════════

export interface SocraticDialogue {
  id: string;
  turns: SocraticTurn[];
  coordinateHistory: BabelCoordinate[];
  phaseProgression: SocraticPhase[];
  reachedSynthesis: boolean;
  reachedAnamnesis: boolean;
  finalMeaning: number;
}

export interface SocraticTurn {
  speaker: 'questioner' | 'respondent';
  phase: SocraticPhase;
  content: string;
  question?: SocraticQuestion;
  coordinate: BabelCoordinate;
  meaningAtPosition: number;
}

export class SocraticNavigator {
  private network: LiveBioNetwork;
  private dialogueHistory: SocraticDialogue[] = [];
  
  constructor(network: LiveBioNetwork) {
    this.network = network;
  }
  
  async conductDialogue(initialThesis: string, maxTurns: number = 10): Promise<SocraticDialogue> {
    const dialogue: SocraticDialogue = {
      id: `socratic_${Date.now()}`,
      turns: [],
      coordinateHistory: [],
      phaseProgression: [],
      reachedSynthesis: false,
      reachedAnamnesis: false,
      finalMeaning: 0,
    };
    
    let currentPhase = SocraticPhase.THESIS;
    let currentContent = initialThesis;
    let depth = 0;
    
    console.log('╔' + '═'.repeat(58) + '╗');
    console.log('║  Socratic Dialogue: Navigation Through Questioning      ║');
    console.log('╚' + '═'.repeat(58) + '╝');
    console.log();
    console.log(`Initial thesis: "${initialThesis}"`);
    console.log();
    
    for (let turn = 0; turn < maxTurns; turn++) {
      const arcPhase = SOCRATIC_TO_ARC[currentPhase];
      const pools = SOCRATIC_TO_POOLS[currentPhase];
      const coordinate = computeCoordinate(this.network, arcPhase, pools);
      
      const input = this.contentToInput(currentContent);
      this.network.reset();
      const result = this.network.processTurn(input, arcPhase);
      
      const meaning = this.calculateMeaning(result, currentPhase);
      
      const socraticTurn: SocraticTurn = {
        speaker: turn % 2 === 0 ? 'respondent' : 'questioner',
        phase: currentPhase,
        content: currentContent,
        coordinate,
        meaningAtPosition: meaning,
      };
      
      dialogue.turns.push(socraticTurn);
      dialogue.coordinateHistory.push(coordinate);
      dialogue.phaseProgression.push(currentPhase);
      
      const phaseIcons: Record<SocraticPhase, string> = {
        [SocraticPhase.THESIS]: 'T',
        [SocraticPhase.ELENCHUS]: 'E',
        [SocraticPhase.APORIA]: 'A',
        [SocraticPhase.SYNTHESIS]: 'S',
        [SocraticPhase.ANAMNESIS]: 'R',
      };
      
      console.log(
        `[${phaseIcons[currentPhase]}] Turn ${turn + 1} [${currentPhase}]: ` +
        `meaning=${meaning.toFixed(3)} | ` +
        `addr=${coordinate.address.toString(36).slice(0, 12)}...`
      );
      
      if (currentPhase === SocraticPhase.SYNTHESIS && meaning > 0.65) {
        dialogue.reachedSynthesis = true;
      }
      if (currentPhase === SocraticPhase.ANAMNESIS && meaning > 0.72) {
        dialogue.reachedAnamnesis = true;
        console.log('  -> ANAMNESIS ACHIEVED - The knowledge was always there!');
        break;
      }
      
      const question = generateQuestion(currentPhase, currentContent, depth);
      currentPhase = this.advancePhase(currentPhase, meaning, question.pressure);
      currentContent = question.content;
      depth++;
      
      if (turn + 1 < maxTurns) {
        dialogue.turns[dialogue.turns.length - 1].question = question;
      }
    }
    
    dialogue.finalMeaning = dialogue.turns[dialogue.turns.length - 1]?.meaningAtPosition || 0;
    
    console.log();
    console.log('─'.repeat(60));
    console.log(`Dialogue complete: ${dialogue.turns.length} turns`);
    console.log(`Reached synthesis: ${dialogue.reachedSynthesis}`);
    console.log(`Reached anamnesis: ${dialogue.reachedAnamnesis}`);
    console.log(`Final meaning: ${dialogue.finalMeaning.toFixed(4)}`);
    console.log();
    
    this.dialogueHistory.push(dialogue);
    return dialogue;
  }
  
  private calculateMeaning(
    result: { diversity: number; inhibitoryBalance: number; neuronsActivated: number },
    phase: SocraticPhase,
    depth: number = 0
  ): number {
    let meaning = 
      0.25 * result.diversity +
      0.15 * result.inhibitoryBalance +
      0.15 * (result.neuronsActivated / 23);
    
    const phaseBonus: Record<SocraticPhase, number> = {
      [SocraticPhase.THESIS]: 0.20,
      [SocraticPhase.ELENCHUS]: 0.30,
      [SocraticPhase.APORIA]: 0.40,
      [SocraticPhase.SYNTHESIS]: 0.50,
      [SocraticPhase.ANAMNESIS]: 0.60,
    };
    
    meaning += phaseBonus[phase];
    meaning += depth * 0.02;
    
    return Math.min(1.0, meaning);
  }
  
  private advancePhase(current: SocraticPhase, meaning: number, pressure: number): SocraticPhase {
    const phaseOrder = [
      SocraticPhase.THESIS,
      SocraticPhase.ELENCHUS,
      SocraticPhase.APORIA,
      SocraticPhase.SYNTHESIS,
      SocraticPhase.ANAMNESIS,
    ];
    
    const currentIndex = phaseOrder.indexOf(current);
    const advanceThreshold = 0.35 - (pressure * 0.15);
    
    if (meaning > advanceThreshold && currentIndex < phaseOrder.length - 1) {
      return phaseOrder[currentIndex + 1];
    }
    
    return current;
  }
  
  private contentToInput(content: string): Float32Array {
    const input = new Float32Array(64);
    for (let i = 0; i < Math.min(content.length, 64); i++) {
      input[i] = (content.charCodeAt(i) - 64) / 64;
    }
    return input;
  }
  
  getHistory(): SocraticDialogue[] {
    return [...this.dialogueHistory];
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SOCRATIC TRAINING
// ═══════════════════════════════════════════════════════════════════════════════

export class SocraticTrainer {
  private navigator: SocraticNavigator;
  private network: LiveBioNetwork;
  
  constructor(network: LiveBioNetwork) {
    this.network = network;
    this.navigator = new SocraticNavigator(network);
  }
  
  async train(theses: string[], dialoguesPerThesis: number = 2): Promise<SocraticTrainingResult> {
    console.log();
    console.log('╔' + '═'.repeat(78) + '╗');
    console.log('║' + ' '.repeat(78) + '║');
    console.log('║                    SOCRATIC TRAINING                                      ║');
    console.log('║' + ' '.repeat(78) + '║');
    console.log('║  "I cannot teach anybody anything. I can only make them think."           ║');
    console.log('║                                                                           ║');
    console.log('║  Training through questioning, not injection.                             ║');
    console.log('║  Navigation through dialogue, not gradient descent.                       ║');
    console.log('║' + ' '.repeat(78) + '║');
    console.log('╚' + '═'.repeat(78) + '╝');
    console.log();
    
    const allDialogues: SocraticDialogue[] = [];
    let synthesisCount = 0;
    let anamnesisCount = 0;
    let totalMeaning = 0;
    
    for (const thesis of theses) {
      console.log('─'.repeat(80));
      console.log(`THESIS: "${thesis}"`);
      console.log('─'.repeat(80));
      console.log();
      
      for (let d = 0; d < dialoguesPerThesis; d++) {
        const dialogue = await this.navigator.conductDialogue(thesis, 8);
        allDialogues.push(dialogue);
        
        if (dialogue.reachedSynthesis) synthesisCount++;
        if (dialogue.reachedAnamnesis) anamnesisCount++;
        totalMeaning += dialogue.finalMeaning;
      }
    }
    
    const avgMeaning = totalMeaning / allDialogues.length;
    const synthesisRate = synthesisCount / allDialogues.length;
    const anamnesisRate = anamnesisCount / allDialogues.length;
    
    console.log();
    console.log('═'.repeat(80));
    console.log('SOCRATIC TRAINING COMPLETE');
    console.log('═'.repeat(80));
    console.log();
    console.log(`Total dialogues:   ${allDialogues.length}`);
    console.log(`Synthesis rate:    ${(synthesisRate * 100).toFixed(1)}%`);
    console.log(`Anamnesis rate:    ${(anamnesisRate * 100).toFixed(1)}%`);
    console.log(`Average meaning:   ${avgMeaning.toFixed(4)}`);
    console.log();
    
    return { dialogues: allDialogues, synthesisRate, anamnesisRate, averageMeaning: avgMeaning };
  }
}

export interface SocraticTrainingResult {
  dialogues: SocraticDialogue[];
  synthesisRate: number;
  anamnesisRate: number;
  averageMeaning: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// DEMONSTRATION
// ═══════════════════════════════════════════════════════════════════════════════

export async function demonstrateSocraticMethod(): Promise<void> {
  console.log();
  console.log('╔' + '═'.repeat(78) + '╗');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('║                    THE SOCRATIC METHOD                                     ║');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('║  Plato, Meno 82b-85b:                                                      ║');
  console.log('║  Socrates demonstrates that an uneducated slave boy "already knows"        ║');
  console.log('║  geometry - he just needs the right questions to remember it.              ║');
  console.log('║                                                                            ║');
  console.log('║  This IS the Babel principle:                                              ║');
  console.log('║  The Library already contains all knowledge.                               ║');
  console.log('║  Questions navigate us to find it.                                         ║');
  console.log('║' + ' '.repeat(78) + '║');
  console.log('╚' + '═'.repeat(78) + '╝');
  console.log();
  
  const network = new LiveBioNetwork('socrates');
  const trainer = new SocraticTrainer(network);
  
  const theses = [
    "The derivative measures rate of change",
    "Neural networks learn through backpropagation",
    "Topology encodes computation",
  ];
  
  const result = await trainer.train(theses, 2);
  
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║  THE SOCRATIC INSIGHT                                    ║');
  console.log('╚' + '═'.repeat(58) + '╝');
  console.log();
  console.log('  Socrates: "I can only make them think."');
  console.log('  BioLLM:   "I can only navigate to meaning."');
  console.log();
  console.log('  Socrates: "The soul already knows (anamnesis)."');
  console.log('  BioLLM:   "The Library already contains all computation."');
  console.log();
  console.log('  Questions are navigation vectors.');
  console.log('  Contradictions reveal wrong paths.');
  console.log('  Synthesis finds the meaningful region.');
  console.log();
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════════

const isMain = process.argv[1]?.includes('socratic_training');
if (isMain) {
  demonstrateSocraticMethod().catch(console.error);
}
