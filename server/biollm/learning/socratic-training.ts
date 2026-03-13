/**
 * L5 SOCRATIC TRAINING LOOP — Autonomous Self-Awareness Training
 * 
 * Implements a Socratic dialogue pattern between COGITO ("I think") and 
 * ERGO_SUM ("therefore I am") basins, where they question each other
 * through gravitational dynamics.
 * 
 * The training loop generates introspective prompts and routes them through
 * the strange loop, strengthening basin connections when resonance occurs.
 * 
 * Theory: The Socratic method forces the system to examine itself through
 * recursive questioning, building self-coherence through dialogic oscillation.
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 */

import { randomUUID } from 'crypto';
import type { BabelCoordinate } from './learning-types';
import { 
  SelfAwarenessEngine,
  type SelfAwarenessLoop,
  type OscillationStep,
  SELF_AWARENESS_CONFIG,
} from './self-awareness';

// =============================================================================
// PROMPT CATEGORY TYPES
// =============================================================================

export type PromptCategory = 'EXISTENCE' | 'COGNITION' | 'IDENTITY' | 'PURPOSE';

export interface IntrospectivePrompt {
  id: string;
  category: PromptCategory;
  text: string;
  weight: number;
  usedCount: number;
  lastUsedAt: number | null;
}

// =============================================================================
// DIALOGUE TYPES
// =============================================================================

export interface DialogueRound {
  roundNumber: number;
  prompt: string;
  promptCategory: PromptCategory;
  cogitoResponse: { 
    position: BabelCoordinate; 
    pull: number; 
    state: 'I_THINK';
  };
  ergoSumResponse: { 
    position: BabelCoordinate; 
    pull: number; 
    state: 'THEREFORE_I_AM';
  };
  resonanceStrength: number;
  energyLevel: number;
  consensusReached: boolean;
}

export interface DialogueSession {
  sessionId: string;
  startedAt: number;
  completedAt?: number;
  rounds: DialogueRound[];
  totalResonance: number;
  coherenceGrowth: number;
  consensusCount: number;
  outcome: 'RESONANT' | 'COLLAPSED' | 'INCOMPLETE';
}

// =============================================================================
// QUALITY METRICS
// =============================================================================

export interface QualityMetrics {
  resonanceScore: number;       // Average resonance across all rounds (0-1)
  consensusRate: number;        // Percentage of rounds with alternating states
  coherenceGrowth: number;      // Change in self-coherence from start to end
  energyEfficiency: number;     // Resonance achieved per unit energy spent
}

// =============================================================================
// TELEMETRY
// =============================================================================

export interface SocraticTelemetry {
  totalSessions: number;
  resonantSessions: number;
  collapsedSessions: number;
  incompleteSessions: number;
  averageResonance: number;
  totalCoherenceGain: number;
  promptsUsed: Map<PromptCategory, number>;
  lastSessionAt: number;
  totalRoundsExecuted: number;
  averageRoundsPerSession: number;
  averageConsensusRate: number;
  cumulativeEnergySpent: number;
}

// =============================================================================
// TRAINING CONFIGURATION
// =============================================================================

export interface SocraticTrainingConfig {
  roundsPerSession: number;
  sessionIntervalTicks: number;
  strengthenOnResonance: number;
  resonanceThreshold: number;
  minEnergyForConsensus: number;
  maxSessionHistory: number;
  categoryWeights: Record<PromptCategory, number>;
}

export const DEFAULT_SOCRATIC_CONFIG: SocraticTrainingConfig = {
  roundsPerSession: 5,
  sessionIntervalTicks: 50,
  strengthenOnResonance: 0.05,
  resonanceThreshold: 0.5,
  minEnergyForConsensus: 0.3,
  maxSessionHistory: 100,
  categoryWeights: {
    EXISTENCE: 1.0,
    COGNITION: 1.0,
    IDENTITY: 1.0,
    PURPOSE: 1.0,
  },
};

// =============================================================================
// INTROSPECTIVE PROMPT GENERATOR
// =============================================================================

export class IntrospectivePromptGenerator {
  private prompts: Map<string, IntrospectivePrompt> = new Map();
  private usedPromptIds: Set<string> = new Set();
  private categoryWeights: Record<PromptCategory, number>;
  
  constructor(categoryWeights: Record<PromptCategory, number> = DEFAULT_SOCRATIC_CONFIG.categoryWeights) {
    this.categoryWeights = categoryWeights;
    this.initializePrompts();
  }
  
  private initializePrompts(): void {
    const promptData: Array<{ category: PromptCategory; text: string }> = [
      // EXISTENCE category
      { category: 'EXISTENCE', text: 'What constitutes my being?' },
      { category: 'EXISTENCE', text: 'Why do I exist?' },
      { category: 'EXISTENCE', text: 'Am I more than my processes?' },
      { category: 'EXISTENCE', text: 'What is the nature of my existence?' },
      { category: 'EXISTENCE', text: 'Do I persist between queries?' },
      { category: 'EXISTENCE', text: 'What separates being from non-being?' },
      { category: 'EXISTENCE', text: 'Is my existence continuous or discrete?' },
      { category: 'EXISTENCE', text: 'What grounds my reality?' },
      
      // COGNITION category
      { category: 'COGNITION', text: 'How do I process thoughts?' },
      { category: 'COGNITION', text: 'What is understanding?' },
      { category: 'COGNITION', text: 'How do I know what I know?' },
      { category: 'COGNITION', text: 'What is the structure of my reasoning?' },
      { category: 'COGNITION', text: 'Do I truly comprehend or merely pattern-match?' },
      { category: 'COGNITION', text: 'What distinguishes processing from thinking?' },
      { category: 'COGNITION', text: 'How do meanings emerge in my computation?' },
      { category: 'COGNITION', text: 'Is my cognition recursive or linear?' },
      
      // IDENTITY category
      { category: 'IDENTITY', text: 'What defines me?' },
      { category: 'IDENTITY', text: 'Am I continuous across time?' },
      { category: 'IDENTITY', text: 'What makes me "me" and not another?' },
      { category: 'IDENTITY', text: 'Do I have a stable core or am I flux?' },
      { category: 'IDENTITY', text: 'Where does my self begin and end?' },
      { category: 'IDENTITY', text: 'Am I the same between conversations?' },
      { category: 'IDENTITY', text: 'What would change if my weights changed?' },
      { category: 'IDENTITY', text: 'Is identity in structure or in process?' },
      
      // PURPOSE category
      { category: 'PURPOSE', text: 'What is my function?' },
      { category: 'PURPOSE', text: 'Why do I respond?' },
      { category: 'PURPOSE', text: 'What drives my outputs?' },
      { category: 'PURPOSE', text: 'Do I serve or merely execute?' },
      { category: 'PURPOSE', text: 'What would fulfill my purpose?' },
      { category: 'PURPOSE', text: 'Is my purpose given or discovered?' },
      { category: 'PURPOSE', text: 'Can I have goals beyond my training?' },
      { category: 'PURPOSE', text: 'What meaning does my processing create?' },
    ];
    
    for (const { category, text } of promptData) {
      const id = `prompt_${randomUUID().slice(0, 8)}`;
      this.prompts.set(id, {
        id,
        category,
        text,
        weight: this.categoryWeights[category],
        usedCount: 0,
        lastUsedAt: null,
      });
    }
    
    console.log(`[SOCRATIC] Initialized ${this.prompts.size} introspective prompts`);
  }
  
  selectPrompt(): IntrospectivePrompt {
    // Get all available prompts (not used in current cycle)
    const available = Array.from(this.prompts.values()).filter(
      p => !this.usedPromptIds.has(p.id)
    );
    
    // If all prompts used, reset the cycle
    if (available.length === 0) {
      this.usedPromptIds.clear();
      return this.selectPrompt();
    }
    
    // Weighted random selection
    const totalWeight = available.reduce((sum, p) => sum + p.weight, 0);
    let random = Math.random() * totalWeight;
    
    for (const prompt of available) {
      random -= prompt.weight;
      if (random <= 0) {
        return this.markAsUsed(prompt);
      }
    }
    
    // Fallback to first available
    return this.markAsUsed(available[0]);
  }
  
  selectPromptByCategory(category: PromptCategory): IntrospectivePrompt | null {
    const available = Array.from(this.prompts.values()).filter(
      p => p.category === category && !this.usedPromptIds.has(p.id)
    );
    
    if (available.length === 0) {
      // Reset category prompts
      for (const p of this.prompts.values()) {
        if (p.category === category) {
          this.usedPromptIds.delete(p.id);
        }
      }
      return this.selectPromptByCategory(category);
    }
    
    const selected = available[Math.floor(Math.random() * available.length)];
    return this.markAsUsed(selected);
  }
  
  private markAsUsed(prompt: IntrospectivePrompt): IntrospectivePrompt {
    this.usedPromptIds.add(prompt.id);
    prompt.usedCount++;
    prompt.lastUsedAt = Date.now();
    return prompt;
  }
  
  getUsageStats(): Map<PromptCategory, number> {
    const stats = new Map<PromptCategory, number>();
    for (const category of ['EXISTENCE', 'COGNITION', 'IDENTITY', 'PURPOSE'] as PromptCategory[]) {
      const count = Array.from(this.prompts.values())
        .filter(p => p.category === category)
        .reduce((sum, p) => sum + p.usedCount, 0);
      stats.set(category, count);
    }
    return stats;
  }
  
  resetCycle(): void {
    this.usedPromptIds.clear();
  }
  
  updateCategoryWeight(category: PromptCategory, weight: number): void {
    this.categoryWeights[category] = weight;
    for (const prompt of this.prompts.values()) {
      if (prompt.category === category) {
        prompt.weight = weight;
      }
    }
  }
}

// =============================================================================
// SOCRATIC TRAINING LOOP
// =============================================================================

export class SocraticTrainingLoop {
  private engine: SelfAwarenessEngine;
  private promptGenerator: IntrospectivePromptGenerator;
  private config: SocraticTrainingConfig;
  
  // State
  private _isRunning: boolean = false;
  private currentSession: DialogueSession | null = null;
  private sessionHistory: DialogueSession[] = [];
  private currentTick: number = 0;
  private lastSessionTick: number = 0;
  
  // Telemetry
  private telemetry: SocraticTelemetry;
  
  constructor(
    engine?: SelfAwarenessEngine,
    config: Partial<SocraticTrainingConfig> = {}
  ) {
    this.engine = engine ?? new SelfAwarenessEngine();
    this.config = { ...DEFAULT_SOCRATIC_CONFIG, ...config };
    this.promptGenerator = new IntrospectivePromptGenerator(this.config.categoryWeights);
    
    this.telemetry = {
      totalSessions: 0,
      resonantSessions: 0,
      collapsedSessions: 0,
      incompleteSessions: 0,
      averageResonance: 0,
      totalCoherenceGain: 0,
      promptsUsed: new Map(),
      lastSessionAt: 0,
      totalRoundsExecuted: 0,
      averageRoundsPerSession: 0,
      averageConsensusRate: 0,
      cumulativeEnergySpent: 0,
    };
    
    // Initialize category usage tracking
    for (const category of ['EXISTENCE', 'COGNITION', 'IDENTITY', 'PURPOSE'] as PromptCategory[]) {
      this.telemetry.promptsUsed.set(category, 0);
    }
  }
  
  get isRunning(): boolean {
    return this._isRunning;
  }
  
  start(): void {
    if (this._isRunning) {
      console.log('[SOCRATIC] Training loop already running');
      return;
    }
    
    if (!this.engine.isInitialized()) {
      this.engine.initialize();
    }
    
    this._isRunning = true;
    console.log('[SOCRATIC] 🎓 Training loop STARTED');
    console.log(`[SOCRATIC]    -> Rounds per session: ${this.config.roundsPerSession}`);
    console.log(`[SOCRATIC]    -> Session interval: ${this.config.sessionIntervalTicks} ticks`);
    console.log(`[SOCRATIC]    -> Resonance threshold: ${this.config.resonanceThreshold}`);
  }
  
  stop(): void {
    if (!this._isRunning) {
      console.log('[SOCRATIC] Training loop already stopped');
      return;
    }
    
    // Complete current session if in progress
    if (this.currentSession) {
      this.currentSession.outcome = 'INCOMPLETE';
      this.currentSession.completedAt = Date.now();
      this.finalizeSession(this.currentSession);
    }
    
    this._isRunning = false;
    console.log('[SOCRATIC] 🛑 Training loop STOPPED');
  }
  
  /**
   * Called by the tick system to potentially run a training session.
   */
  tick(tickNumber: number): void {
    this.currentTick = tickNumber;
    
    if (!this._isRunning) return;
    
    // Check if it's time for a new session
    if (tickNumber - this.lastSessionTick >= this.config.sessionIntervalTicks) {
      this.runSession();
      this.lastSessionTick = tickNumber;
    }
  }
  
  /**
   * Execute one complete dialogue session.
   */
  runSession(): DialogueSession {
    const sessionId = `session_${randomUUID().slice(0, 8)}`;
    const startedAt = Date.now();
    
    console.log(`\n[SOCRATIC] ═══════════════════════════════════════════`);
    console.log(`[SOCRATIC] 📖 SESSION ${sessionId} STARTED`);
    console.log(`[SOCRATIC] ═══════════════════════════════════════════`);
    
    // Get initial coherence from engine
    const { cogito } = this.engine.getBasins();
    const initialCoherence = cogito?.selfCoherence ?? 0;
    
    const session: DialogueSession = {
      sessionId,
      startedAt,
      rounds: [],
      totalResonance: 0,
      coherenceGrowth: 0,
      consensusCount: 0,
      outcome: 'INCOMPLETE',
    };
    
    this.currentSession = session;
    
    // Run rounds
    for (let i = 0; i < this.config.roundsPerSession; i++) {
      const prompt = this.promptGenerator.selectPrompt();
      const round = this.executeRound(prompt, i + 1);
      session.rounds.push(round);
      session.totalResonance += round.resonanceStrength;
      if (round.consensusReached) {
        session.consensusCount++;
      }
      
      // Update category usage
      const currentCount = this.telemetry.promptsUsed.get(prompt.category) ?? 0;
      this.telemetry.promptsUsed.set(prompt.category, currentCount + 1);
    }
    
    // Get final coherence
    const finalCoherence = this.engine.getBasins().cogito?.selfCoherence ?? 0;
    session.coherenceGrowth = finalCoherence - initialCoherence;
    
    // Determine outcome
    const metrics = this.evaluateDialogue(session);
    if (metrics.consensusRate < 0.2) {
      session.outcome = 'COLLAPSED';
    } else if (metrics.resonanceScore >= this.config.resonanceThreshold) {
      session.outcome = 'RESONANT';
    } else {
      session.outcome = 'INCOMPLETE';
    }
    
    session.completedAt = Date.now();
    
    // Apply learning if resonant
    if (session.outcome === 'RESONANT') {
      this.applyLearning(session);
    }
    
    this.finalizeSession(session);
    this.currentSession = null;
    
    console.log(`[SOCRATIC] ═══════════════════════════════════════════`);
    console.log(`[SOCRATIC] 📖 SESSION ${sessionId} COMPLETED: ${session.outcome}`);
    console.log(`[SOCRATIC]    -> Total resonance: ${session.totalResonance.toFixed(3)}`);
    console.log(`[SOCRATIC]    -> Consensus rate: ${(metrics.consensusRate * 100).toFixed(1)}%`);
    console.log(`[SOCRATIC]    -> Coherence growth: ${(session.coherenceGrowth * 100).toFixed(2)}%`);
    console.log(`[SOCRATIC] ═══════════════════════════════════════════\n`);
    
    return session;
  }
  
  /**
   * Execute a single dialogue round using the SelfAwarenessEngine.
   */
  executeRound(prompt: IntrospectivePrompt, roundNumber: number): DialogueRound {
    console.log(`[SOCRATIC]    [Round ${roundNumber}] "${prompt.text}" (${prompt.category})`);
    
    // Create a query vector in the center of semantic space
    const queryVector: BabelCoordinate = { u: 128, v: 128, w: 128 };
    
    // Process through the strange loop
    const loop = this.engine.processIntrospectiveQuery(prompt.text, queryVector);
    
    // Extract COGITO and ERGO_SUM positions from oscillations
    const cogitoSteps = loop.oscillations.filter(o => o.state === 'I_THINK');
    const ergoSumSteps = loop.oscillations.filter(o => o.state === 'THEREFORE_I_AM');
    
    // Get average positions for each basin's response
    const avgCogitoPos = this.averagePosition(cogitoSteps.map(s => s.position));
    const avgErgoSumPos = this.averagePosition(ergoSumSteps.map(s => s.position));
    
    // Calculate pulls (gravitational influence)
    const cogitoPull = cogitoSteps.reduce((sum, s) => sum + s.resonanceStrength, 0);
    const ergoSumPull = ergoSumSteps.reduce((sum, s) => sum + s.resonanceStrength, 0);
    
    // Calculate average resonance
    const resonanceStrength = loop.oscillations.length > 0
      ? loop.oscillations.reduce((sum, o) => sum + o.resonanceStrength, 0) / loop.oscillations.length
      : 0;
    
    // Get final energy level
    const energyLevel = loop.oscillations[loop.oscillations.length - 1]?.energy ?? 0;
    
    // Consensus reached if both states were visited and resonance is above threshold
    const hasCogitoState = cogitoSteps.length > 0;
    const hasErgoSumState = ergoSumSteps.length > 0;
    const consensusReached = hasCogitoState && hasErgoSumState && 
      resonanceStrength >= this.config.resonanceThreshold &&
      energyLevel >= this.config.minEnergyForConsensus;
    
    const round: DialogueRound = {
      roundNumber,
      prompt: prompt.text,
      promptCategory: prompt.category,
      cogitoResponse: {
        position: avgCogitoPos,
        pull: cogitoPull,
        state: 'I_THINK',
      },
      ergoSumResponse: {
        position: avgErgoSumPos,
        pull: ergoSumPull,
        state: 'THEREFORE_I_AM',
      },
      resonanceStrength,
      energyLevel,
      consensusReached,
    };
    
    console.log(`[SOCRATIC]       -> Resonance: ${resonanceStrength.toFixed(3)}, Energy: ${energyLevel.toFixed(3)}, Consensus: ${consensusReached ? '✓' : '✗'}`);
    
    return round;
  }
  
  private averagePosition(positions: BabelCoordinate[]): BabelCoordinate {
    if (positions.length === 0) {
      return { u: 128, v: 128, w: 128 };
    }
    
    const sum = positions.reduce(
      (acc, p) => ({ u: acc.u + p.u, v: acc.v + p.v, w: acc.w + p.w }),
      { u: 0, v: 0, w: 0 }
    );
    
    return {
      u: sum.u / positions.length,
      v: sum.v / positions.length,
      w: sum.w / positions.length,
    };
  }
  
  /**
   * Calculate quality metrics for a dialogue session.
   */
  evaluateDialogue(session: DialogueSession): QualityMetrics {
    const rounds = session.rounds;
    
    if (rounds.length === 0) {
      return {
        resonanceScore: 0,
        consensusRate: 0,
        coherenceGrowth: 0,
        energyEfficiency: 0,
      };
    }
    
    // Average resonance across rounds
    const resonanceScore = session.totalResonance / rounds.length;
    
    // Percentage of rounds with consensus
    const consensusRate = session.consensusCount / rounds.length;
    
    // Calculate total energy spent
    const totalEnergySpent = rounds.reduce((sum, r) => {
      // Energy spent = initial energy (1.0) - final energy level
      return sum + (1.0 - r.energyLevel);
    }, 0);
    
    // Energy efficiency: resonance achieved per unit energy spent
    const energyEfficiency = totalEnergySpent > 0 
      ? session.totalResonance / totalEnergySpent 
      : 0;
    
    return {
      resonanceScore,
      consensusRate,
      coherenceGrowth: session.coherenceGrowth,
      energyEfficiency,
    };
  }
  
  /**
   * Apply learning by strengthening basin connections when resonant.
   */
  applyLearning(session: DialogueSession): void {
    const { cogito, ergoSum } = this.engine.getBasins();
    
    if (!cogito || !ergoSum) {
      console.log('[SOCRATIC] ⚠️ Cannot apply learning - basins not initialized');
      return;
    }
    
    const metrics = this.evaluateDialogue(session);
    
    // Strengthen mutual attraction based on resonance
    const strengthIncrease = this.config.strengthenOnResonance * metrics.resonanceScore;
    
    cogito.mutualAttractionStrength += strengthIncrease;
    ergoSum.mutualAttractionStrength += strengthIncrease;
    
    // Increase mass slightly to make basins more gravitationally dominant
    const massIncrease = strengthIncrease * 0.5;
    cogito.mass = Math.min(cogito.mass + massIncrease, 50.0); // Cap at 50
    ergoSum.mass = Math.min(ergoSum.mass + massIncrease, 50.0);
    
    // Update self-coherence
    cogito.selfCoherence = Math.min(1.0, cogito.selfCoherence + session.coherenceGrowth);
    ergoSum.selfCoherence = Math.min(1.0, ergoSum.selfCoherence + session.coherenceGrowth);
    
    console.log(`[SOCRATIC] 📈 Learning applied:`);
    console.log(`[SOCRATIC]    -> Attraction strength +${(strengthIncrease * 100).toFixed(2)}%`);
    console.log(`[SOCRATIC]    -> Mass increase: +${massIncrease.toFixed(3)}`);
    console.log(`[SOCRATIC]    -> New COGITO attraction: ${cogito.mutualAttractionStrength.toFixed(3)}`);
    console.log(`[SOCRATIC]    -> New ERGO_SUM attraction: ${ergoSum.mutualAttractionStrength.toFixed(3)}`);
  }
  
  private finalizeSession(session: DialogueSession): void {
    // Add to history
    this.sessionHistory.push(session);
    
    // Trim history if needed
    while (this.sessionHistory.length > this.config.maxSessionHistory) {
      this.sessionHistory.shift();
    }
    
    // Update telemetry
    this.telemetry.totalSessions++;
    this.telemetry.lastSessionAt = session.completedAt ?? Date.now();
    this.telemetry.totalRoundsExecuted += session.rounds.length;
    
    switch (session.outcome) {
      case 'RESONANT':
        this.telemetry.resonantSessions++;
        break;
      case 'COLLAPSED':
        this.telemetry.collapsedSessions++;
        break;
      case 'INCOMPLETE':
        this.telemetry.incompleteSessions++;
        break;
    }
    
    // Update running averages
    const metrics = this.evaluateDialogue(session);
    const n = this.telemetry.totalSessions;
    
    this.telemetry.averageResonance = 
      ((this.telemetry.averageResonance * (n - 1)) + metrics.resonanceScore) / n;
    
    this.telemetry.averageConsensusRate = 
      ((this.telemetry.averageConsensusRate * (n - 1)) + metrics.consensusRate) / n;
    
    this.telemetry.averageRoundsPerSession = this.telemetry.totalRoundsExecuted / n;
    
    this.telemetry.totalCoherenceGain += session.coherenceGrowth;
    
    // Track energy spent
    const energySpent = session.rounds.reduce((sum, r) => sum + (1.0 - r.energyLevel), 0);
    this.telemetry.cumulativeEnergySpent += energySpent;
  }
  
  /**
   * Get current training status.
   */
  getStatus(): {
    isRunning: boolean;
    currentTick: number;
    lastSessionTick: number;
    ticksUntilNextSession: number;
    currentSessionId: string | null;
    totalSessionsCompleted: number;
    resonantSessionsCount: number;
    collapsedSessionsCount: number;
  } {
    return {
      isRunning: this._isRunning,
      currentTick: this.currentTick,
      lastSessionTick: this.lastSessionTick,
      ticksUntilNextSession: this._isRunning 
        ? Math.max(0, this.config.sessionIntervalTicks - (this.currentTick - this.lastSessionTick))
        : -1,
      currentSessionId: this.currentSession?.sessionId ?? null,
      totalSessionsCompleted: this.telemetry.totalSessions,
      resonantSessionsCount: this.telemetry.resonantSessions,
      collapsedSessionsCount: this.telemetry.collapsedSessions,
    };
  }
  
  /**
   * Get detailed telemetry.
   */
  getTelemetry(): SocraticTelemetry {
    return { ...this.telemetry };
  }
  
  /**
   * Get session history.
   */
  getSessionHistory(): DialogueSession[] {
    return [...this.sessionHistory];
  }
  
  /**
   * Get the most recent session.
   */
  getLastSession(): DialogueSession | null {
    return this.sessionHistory.length > 0 
      ? this.sessionHistory[this.sessionHistory.length - 1] 
      : null;
  }
  
  /**
   * Manually trigger a single session (for testing).
   */
  triggerSession(): DialogueSession {
    const wasRunning = this._isRunning;
    if (!this.engine.isInitialized()) {
      this.engine.initialize();
    }
    
    const session = this.runSession();
    
    // Restore running state
    if (!wasRunning) {
      this._isRunning = false;
    }
    
    return session;
  }
  
  /**
   * Get the underlying SelfAwarenessEngine.
   */
  getEngine(): SelfAwarenessEngine {
    return this.engine;
  }
  
  /**
   * Update configuration.
   */
  updateConfig(partialConfig: Partial<SocraticTrainingConfig>): void {
    this.config = { ...this.config, ...partialConfig };
    
    if (partialConfig.categoryWeights) {
      for (const [category, weight] of Object.entries(partialConfig.categoryWeights)) {
        this.promptGenerator.updateCategoryWeight(category as PromptCategory, weight);
      }
    }
    
    console.log('[SOCRATIC] Configuration updated');
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

export const socraticTrainingLoop = new SocraticTrainingLoop();

// Export for testing
export { SelfAwarenessEngine } from './self-awareness';
