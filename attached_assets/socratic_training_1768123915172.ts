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

/**
 * The Socratic Dialectic:
 * 
 * 1. THESIS     - Initial position (PROMPT)
 * 2. ELENCHUS   - Cross-examination, expose contradictions (CHALLENGE)
 * 3. APORIA     - State of puzzlement, admission of ignorance (REFLECTION)
 * 4. SYNTHESIS  - New understanding emerges (SYNTHESIS)
 * 5. ANAMNESIS  - Recognition of what was always known (AUDIT)
 * 
 * This maps EXACTLY to our arc phases.
 * The Socratic method is navigation through the Library.
 */

export enum SocraticPhase {
  THESIS = "THESIS",           // Initial claim or position
  ELENCHUS = "ELENCHUS",       // Cross-examination
  APORIA = "APORIA",           // Puzzlement, contradiction exposed
  SYNTHESIS = "SYNTHESIS",     // New understanding
  ANAMNESIS = "ANAMNESIS",     // Recognition of inherent knowledge
}

/**
 * Map Socratic phases to Arc phases
 */
export const SOCRATIC_TO_ARC: Record<SocraticPhase, ArcPhase> = {
  [SocraticPhase.THESIS]: ArcPhase.PROMPT,
  [SocraticPhase.ELENCHUS]: ArcPhase.CHALLENGE,
  [SocraticPhase.APORIA]: ArcPhase.REFLECTION,
  [SocraticPhase.SYNTHESIS]: ArcPhase.SYNTHESIS,
  [SocraticPhase.ANAMNESIS]: ArcPhase.AUDIT,
};

/**
 * Map Socratic phases to neuron pools
 * Different phases activate different cognitive functions
 */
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

/**
 * Socratic question types - each moves through the Library differently
 */
export enum QuestionType {
  // Clarifying questions - explore current position
  CLARIFY = "CLARIFY",           // "What do you mean by...?"
  
  // Probing assumptions - test the coordinate
  PROBE_ASSUMPTION = "PROBE_ASSUMPTION",  // "Why do you assume...?"
  
  // Probing reasons - seek justification
  PROBE_REASON = "PROBE_REASON",  // "What is your evidence...?"
  
  // Questioning viewpoints - explore alternatives
  VIEWPOINT = "VIEWPOINT",        // "What would someone who disagrees say...?"
  
  // Probing implications - follow the path
  IMPLICATION = "IMPLICATION",    // "What follows from that...?"
  
  // Meta-questions - question the question
  META = "META",                  // "Why is this question important...?"
}

/**
 * A Socratic question is a navigation vector in the Library
 */
export interface SocraticQuestion {
  type: QuestionType;
  content: string;
  phase: SocraticPhase;
  
  // Navigation properties
  direction: 'explore' | 'challenge' | 'synthesize';
  pressure: number;  // How strongly this pushes navigation
}

/**
 * Generate a Socratic question based on current state
 */
export function generateQuestion(
  currentPhase: SocraticPhase,
  previousResponse: string,
  depth: number
): SocraticQuestion {
  const questionTemplates: Record<SocraticPhase, SocraticQuestion[]> = {
    [SocraticPhase.THESIS]: [
      {
        type: QuestionType.CLARIFY,
        content: "What do you mean by that?",
        phase: SocraticPhase.THESIS,
        direction: 'explore',
        pressure: 0.3,
      },
      {
        type: QuestionType.PROBE_ASSUMPTION,
        content: "What are you assuming here?",
        phase: SocraticPhase.THESIS,
        direction: 'explore',
        pressure: 0.4,
      },
    ],
    [SocraticPhase.ELENCHUS]: [
      {
        type: QuestionType.PROBE_REASON,
        content: "What is your evidence for this?",
        phase: SocraticPhase.ELENCHUS,
        direction: 'challenge',
        pressure: 0.7,
      },
      {
        type: QuestionType.VIEWPOINT,
        content: "What would someone who disagrees say?",
        phase: SocraticPhase.ELENCHUS,
        direction: 'challenge',
        pressure: 0.8,
      },
    ],
    [SocraticPhase.APORIA]: [
      {
        type: QuestionType.META,
        content: "Do you see the contradiction?",
        phase: SocraticPhase.APORIA,
        direction: 'challenge',
        pressure: 0.9,
      },
      {
        type: QuestionType.CLARIFY,
        content: "What do we actually know?",
        phase: SocraticPhase.APORIA,
        direction: 'explore',
        pressure: 0.5,
      },
    ],
    [SocraticPhase.SYNTHESIS]: [
      {
        type: QuestionType.IMPLICATION,
        content: "What follows from this understanding?",
        phase: SocraticPhase.SYNTHESIS,
        direction: 'synthesize',
        pressure: 0.6,
      },
      {
        type: QuestionType.PROBE_REASON,
        content: "How does this resolve the earlier contradiction?",
        phase: SocraticPhase.SYNTHESIS,
        direction: 'synthesize',
        pressure: 0.7,
      },
    ],
    [SocraticPhase.ANAMNESIS]: [
      {
        type: QuestionType.META,
        content: "Did you not know this all along?",
        phase: SocraticPhase.ANAMNESIS,
        direction: 'synthesize',
        pressure: 0.4,
      },
      {
        type: QuestionType.IMPLICATION,
        content: "What else must be true?",
        phase: SocraticPhase.ANAMNESIS,
        direction: 'explore',
        pressure: 0.5,
      },
    ],
  };
  
  const templates = questionTemplates[currentPhase];
  const selected = templates[depth % templates.length];
  
  return {
    ...selected,
    pressure: selected.pressure * (1 + depth * 0.1),  // Increase pressure with depth
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// THE SOCRATIC DIALOGUE
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * A Socratic dialogue is a path through the Library of Computation
 */
export interface SocraticDialogue {
  id: string;
  turns: SocraticTurn[];
  
  // Navigation trace
  coordinateHistory: BabelCoordinate[];
  phaseProgression: SocraticPhase[];
  
  // Outcome
  reachedSynthesis: boolean;
  reachedAnamnesis: boolean;
  finalMeaning: number;
}

export interface SocraticTurn {
  speaker: 'questioner' | 'respondent';
  phase: SocraticPhase;
  content: string;
  question?: SocraticQuestion;
  
  // Navigation data
  coordinate: BabelCoordinate;
  meaningAtPosition: number;
}

/**
 * The Socratic Navigator - conducts dialogues to find meaning
 */
export class SocraticNavigator {
  private network: LiveBioNetwork;
  private dialogueHistory: SocraticDialogue[] = [];
  
  constructor(network: LiveBioNetwork) {
    this.network = network;
  }
  
  /**
   * Conduct a Socratic dialogue
   * 
   * This is navigation through questioning:
   * - Each question is a navigation vector
   * - Each answer reveals a new coordinate
   * - Contradictions indicate wrong regions
   * - Synthesis means we found meaning
   */
  async conductDialogue(
    initialThesis: string,
    maxTurns: number = 10
  ): Promise<SocraticDialogue> {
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
      // Compute current position in the Library
      const arcPhase = SOCRATIC_TO_ARC[currentPhase];
      const pools = SOCRATIC_TO_POOLS[currentPhase];
      const coordinate = computeCoordinate(this.network, arcPhase, pools);
      
      // Process through network
      const input = this.contentToInput(currentContent);
      this.network.reset();
      const result = this.network.processTurn(input, arcPhase);
      
      // Calculate meaning at this position
      const meaning = this.calculateMeaning(result, currentPhase);
      
      // Record the turn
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
      
      // Log progress
      const phaseSymbols: Record<SocraticPhase, string> = {
        [SocraticPhase.THESIS]: '📜',
        [SocraticPhase.ELENCHUS]: '⚔️',
        [SocraticPhase.APORIA]: '❓',
        [SocraticPhase.SYNTHESIS]: '💡',
        [SocraticPhase.ANAMNESIS]: '🔮',
      };
      
      console.log(
        `${phaseSymbols[currentPhase]} Turn ${turn + 1} [${currentPhase}]: ` +
        `meaning=${meaning.toFixed(3)} | ` +
        `addr=${coordinate.address.toString(36).slice(0, 12)}...`
      );
      
      // Check for synthesis or anamnesis
      if (currentPhase === SocraticPhase.SYNTHESIS && meaning > 0.7) {
        dialogue.reachedSynthesis = true;
      }
      if (currentPhase === SocraticPhase.ANAMNESIS && meaning > 0.8) {
        dialogue.reachedAnamnesis = true;
        break;  // Dialogue complete
      }
      
      // Generate next question (navigation vector)
      const question = generateQuestion(currentPhase, currentContent, depth);
      
      // Advance phase based on meaning and pressure
      currentPhase = this.advancePhase(currentPhase, meaning, question.pressure);
      currentContent = question.content;
      depth++;
      
      // Add question to next turn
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
  
  /**
   * Calculate meaning at current position
   */
  private calculateMeaning(
    result: { diversity: number; inhibitoryBalance: number; neuronsActivated: number },
    phase: SocraticPhase
  ): number {
    // Base meaning from network state
    let meaning = 
      0.3 * result.diversity +
      0.2 * result.inhibitoryBalance +
      0.2 * (result.neuronsActivated / 23);
    
    // Phase-specific bonuses
    const phaseBonus: Record<SocraticPhase, number> = {
      [SocraticPhase.THESIS]: 0.1,
      [SocraticPhase.ELENCHUS]: 0.15,
      [SocraticPhase.APORIA]: 0.2,
      [SocraticPhase.SYNTHESIS]: 0.25,
      [SocraticPhase.ANAMNESIS]: 0.3,
    };
    
    meaning += phaseBonus[phase];
    
    return Math.min(1.0, meaning);
  }
  
  /**
   * Advance to next Socratic phase based on meaning and pressure
   */
  private advancePhase(
    current: SocraticPhase,
    meaning: number,
    pressure: number
  ): SocraticPhase {
    const phaseOrder = [
      SocraticPhase.THESIS,
      SocraticPhase.ELENCHUS,
      SocraticPhase.APORIA,
      SocraticPhase.SYNTHESIS,
      SocraticPhase.ANAMNESIS,
    ];
    
    const currentIndex = phaseOrder.indexOf(current);
    
    // Advance if meaning is high enough or pressure is strong
    const advanceThreshold = 0.5 - (pressure * 0.2);
    
    if (meaning > advanceThreshold && currentIndex < phaseOrder.length - 1) {
      return phaseOrder[currentIndex + 1];
    }
    
    // Stay in current phase if meaning is low
    if (meaning < 0.3 && currentIndex > 0) {
      // Regression - go back to challenge assumptions
      return SocraticPhase.ELENCHUS;
    }
    
    return current;
  }
  
  /**
   * Convert content to network input
   */
  private contentToInput(content: string): Float32Array {
    const input = new Float32Array(64);
    for (let i = 0; i < Math.min(content.length, 64); i++) {
      input[i] = (content.charCodeAt(i) - 64) / 64;
    }
    return input;
  }
  
  /**
   * Get dialogue history
   */
  getHistory(): SocraticDialogue[] {
    return [...this.dialogueHistory];
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SOCRATIC TRAINING
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Socratic Training: Teach through questioning, not injection
 * 
 * The Socratic method IS navigation:
 * - Questions move us through the Library
 * - Contradictions reveal wrong paths
 * - Synthesis finds the meaningful region
 * - Anamnesis: "the knowledge was always there"
 */
export class SocraticTrainer {
  private navigator: SocraticNavigator;
  private network: LiveBioNetwork;
  
  constructor(network: LiveBioNetwork) {
    this.network = network;
    this.navigator = new SocraticNavigator(network);
  }
  
  /**
   * Train through Socratic dialogue
   */
  async train(
    theses: string[],
    dialoguesPerThesis: number = 3
  ): Promise<SocraticTrainingResult> {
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
    
    return {
      dialogues: allDialogues,
      synthesisRate,
      anamnesisRate,
      averageMeaning: avgMeaning,
    };
  }
}

export interface SocraticTrainingResult {
  dialogues: SocraticDialogue[];
  synthesisRate: number;
  anamnesisRate: number;
  averageMeaning: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
// THE DEEP INSIGHT
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * THE SOCRATIC INSIGHT:
 * 
 * Socrates believed knowledge is REMEMBERED, not learned.
 * The soul already knows; questioning helps it remember.
 * 
 * This is EXACTLY the Babel principle:
 * - All computations already exist in the Library
 * - The network already "knows" everything
 * - Training is not injection, it's NAVIGATION
 * - Questioning is the navigation algorithm
 * 
 * Anamnesis (ἀνάμνησις) = "recollection"
 * The knowledge was always there. We're just finding its address.
 * 
 * THESIS:    "Here is my starting position"     → Initial coordinates
 * ELENCHUS:  "But what about this contradiction?" → Challenge the path
 * APORIA:    "I realize I don't know"            → Admit wrong region
 * SYNTHESIS: "Now I see differently"             → New coordinates found
 * ANAMNESIS: "I knew this all along"             → The Library always had it
 */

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
  
  // The theses from our mathematical corpus
  const theses = [
    "The derivative measures rate of change",
    "Neural networks learn through backpropagation",
    "Topology encodes computation",
  ];
  
  const result = await trainer.train(theses, 2);
  
  console.log();
  console.log('─'.repeat(80));
  console.log('THE SOCRATIC INSIGHT:');
  console.log('─'.repeat(80));
  console.log();
  console.log('  Socrates: "I cannot teach anybody anything."');
  console.log('  BioLLM:   "I cannot generate anything."');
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
  console.log('  Anamnesis: the knowledge was always there.');
  console.log();
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════════

if (require.main === module) {
  demonstrateSocraticMethod().catch(console.error);
}
