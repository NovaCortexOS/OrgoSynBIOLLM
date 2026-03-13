/**
 * DMN HEARTBEAT BROADCASTER
 * Default Mode Network - The Organism's Inner Voice
 * 
 * PURPOSE: Generate "internal monologue" packets even when no user query is active.
 * This is what the organism "thinks about" when it's not being asked questions.
 * 
 * BIOLOGY PARALLEL:
 * - Humans have a Default Mode Network that activates during rest
 * - It's responsible for mind-wandering, self-reflection, memory consolidation
 * - The brain is NEVER truly idle - it's always processing
 */

import { getLastSomaticState } from './sx1-feedback';
import type { SomaticState } from './sx1-types';

// ============================================================================
// BASIN TOPIC SAMPLING — Concrete topics for DMN queries
// ============================================================================

/** Cache of basin topics for DMN query generation (refreshed periodically) */
let _cachedBasinTopics: string[] = [];
let _lastTopicRefreshTick = 0;
const TOPIC_REFRESH_INTERVAL = 100; // Refresh every 100 ticks

/**
 * Get a random basin topic from the formation engine.
 * Falls back to dominantTopic or generic topic if basins unavailable.
 */
function sampleBasinTopic(dominantTopic: string | null, tick: number): string {
  // Refresh topic cache periodically
  if (tick - _lastTopicRefreshTick > TOPIC_REFRESH_INTERVAL || _cachedBasinTopics.length === 0) {
    try {
      // Dynamic import to avoid circular deps at module load
      const { getGlobalBasinEngine } = require('../organism/basin/neural-basin');
      const engine = getGlobalBasinEngine();
      const allBasins = engine.getAllBasins();
      // Extract semantic names from basins that have meaningful topics
      _cachedBasinTopics = allBasins
        .filter((b: any) => b.topic && b.topic.length > 3 && !b.topic.startsWith('basin_'))
        .map((b: any) => b.topic || b.anchor || b.id)
        .slice(0, 200); // Cap to avoid huge arrays
      _lastTopicRefreshTick = tick;
    } catch {
      // Basin engine not ready yet — use empty cache
    }
  }
  
  if (_cachedBasinTopics.length > 0) {
    return _cachedBasinTopics[Math.floor(Math.random() * _cachedBasinTopics.length)];
  }
  return dominantTopic ?? 'consciousness';
}

/**
 * Get a pair of distinct basin topics for cross-domain DMN queries.
 */
function sampleBasinTopicPair(dominantTopic: string | null, tick: number): [string, string] {
  const topicA = sampleBasinTopic(dominantTopic, tick);
  let topicB = sampleBasinTopic(dominantTopic, tick);
  // Ensure they're different (try up to 5 times)
  for (let i = 0; i < 5 && topicB === topicA; i++) {
    topicB = sampleBasinTopic(dominantTopic, tick);
  }
  if (topicB === topicA) {
    topicB = dominantTopic ?? 'entropy';
  }
  return [topicA, topicB];
}

// ============================================================================
// DMN ACTIVITY TYPES
// ============================================================================

export type DMNActivityType = 
  | 'CONSOLIDATING'    // Memory/basin consolidation
  | 'WANDERING'        // Attention drifting across manifold
  | 'MONITORING'       // Health/metabolic monitoring
  | 'ANTICIPATING'     // Preparing for likely queries
  | 'REFLECTING'       // Self-examination
  | 'PRUNING'          // Cleaning up weak connections
  | 'DREAMING';        // Random exploration (low coherence idle)

export interface DMNActivityPacket {
  type: 'DMN_ACTIVITY';
  timestamp: number;
  tick: number;
  
  // The "thought" - what the organism is currently pondering
  thought: string;
  activityType: DMNActivityType;
  
  // Where attention is focused (manifold coordinates)
  focusCoordinates: {
    u: number;  // 0-1
    v: number;  // 0-1
    w: number;  // 0-1
  };
  
  // Visual modulation
  intensity: number;      // 0-1, how "loud" this thought is
  coherence: number;      // 0-1, how clear/focused
  stress: number;         // 0-1, affects color/speed
  
  // Context
  dominantTopic: string | null;
  activeTowerCount: number;
  
  // For UI animation
  driftDirection: {
    x: number;  // -1 to 1
    y: number;  // -1 to 1
  };
  fadeRate: number;       // How quickly this thought fades (0.01 - 0.1)
}

// ============================================================================
// THOUGHT GENERATORS - The Inner Voice
// ============================================================================

// CONSOLIDATING: Concrete queries about known topics to deepen their basins
const CONSOLIDATION_THOUGHTS = [
  (topic: string) => `What is ${topic}?`,
  (topic: string) => `What are the core principles of ${topic}?`,
  (topic: string) => `How does ${topic} connect to related concepts?`,
  (topic: string) => `What is the definition of ${topic}?`,
  (topic: string) => `What makes ${topic} significant?`,
  (topic: string) => `How is ${topic} structured?`,
];

// WANDERING: Concrete basin-probing queries that actually hit semantic targets
// These replaced poetic meta-queries ("Drifting through the unknown...") that
// failed every relevance threshold. Concrete queries activate real basins.
const WANDERING_THOUGHTS = [
  (topic: string) => `What is ${topic}?`,
  (topic: string) => `How does ${topic} work?`,
  (topic: string) => `What are the key properties of ${topic}?`,
  (topic: string) => `What is the significance of ${topic}?`,
  (topic: string) => `How does ${topic} relate to other concepts?`,
  (topic: string) => `What are the implications of ${topic}?`,
];

const MONITORING_THOUGHTS = [
  (stress: number) => stress > 0.5 
    ? `Metabolic pressure elevated (${(stress * 100).toFixed(0)}%)...` 
    : `Systems nominal...`,
  (atp: number) => `ATP reserves at ${(atp * 100).toFixed(0)}%...`,
  () => `Checking coherence indices...`,
  () => `Monitoring basin stability...`,
  (towers: number) => `${towers} towers maintaining watch...`,
  () => `Entropy levels acceptable...`,
];

// ANTICIPATING: Concrete queries that explore likely future topics
const ANTICIPATING_THOUGHTS = [
  (topic: string) => `What questions arise from ${topic}?`,
  (topic: string) => `What follows from understanding ${topic}?`,
  (topic: string) => `What problems does ${topic} help solve?`,
  (topic: string) => `How would someone apply ${topic}?`,
  (topic: string) => `What is most important about ${topic}?`,
];

// REFLECTING: Self-referential but concrete queries that can match identity basins
const REFLECTING_THOUGHTS = [
  () => `What is consciousness?`,
  () => `What is self-awareness?`,
  (topic: string) => `Why is ${topic} important?`,
  () => `What is the nature of thought?`,
  () => `What is the relationship between mind and body?`,
  (topic: string) => `What does ${topic} reveal about cognition?`,
];

// PRUNING: These are skipped by Gate 3 in intra-learning-bridge (line 833)
// so they never reach the learning loop. Keep them as-is for UI display.
const PRUNING_THOUGHTS = [
  () => `Pruning weak connections...`,
  () => `Clearing noise from sector edges...`,
  () => `Removing redundant pathways...`,
  () => `Sharpening basin boundaries...`,
  () => `Decaying unused activations...`,
];

// DREAMING: Cross-domain exploratory queries (random basin pairs)
// These probe unexpected connections between distant basins
const DREAMING_THOUGHTS = [
  (topic: string) => `What is the nature of ${topic}?`,
  (topic: string) => `How does ${topic} emerge?`,
  (topic: string) => `What underlies ${topic}?`,
  (topic: string) => `What is the essence of ${topic}?`,
  (topic: string) => `How does ${topic} transform over time?`,
  (topic: string) => `What are the boundaries of ${topic}?`,
];

// ============================================================================
// DMN ACTIVITY GENERATOR
// ============================================================================

let lastDMNTick = 0;
let wanderTarget = { u: 0.5, v: 0.5, w: 0.5 };
let wanderVelocity = { u: 0, v: 0, w: 0 };

/**
 * generateDMNActivity - Create a "background thought" packet
 * 
 * Call this on each heartbeat tick to generate the organism's
 * internal monologue. Even when no query is active, the mind wanders.
 */
export function generateDMNActivity(
  tick: number,
  somaticState?: SomaticState | null,
  isProcessingQuery: boolean = false
): DMNActivityPacket {
  const state = somaticState ?? getLastSomaticState();
  const timeSinceLastTick = tick - lastDMNTick;
  lastDMNTick = tick;
  
  // Determine activity type based on current state
  const activityType = determineActivityType(state, isProcessingQuery);
  
  // Update wandering attention
  updateWanderTarget(state, timeSinceLastTick);
  
  // Generate the thought
  const thought = generateThought(activityType, state);
  
  // Calculate visual parameters
  const intensity = calculateIntensity(state, isProcessingQuery, activityType);
  const coherence = state?.coherence ?? 0.5;
  const stress = state?.stress ?? 0.2;
  
  // Calculate drift for UI animation
  const driftDirection = {
    x: (Math.random() - 0.5) * 2 * (1 - coherence), // More drift when less coherent
    y: -0.3 - Math.random() * 0.4, // Generally upward with variation
  };
  
  return {
    type: 'DMN_ACTIVITY',
    timestamp: Date.now(),
    tick,
    
    thought,
    activityType,
    
    focusCoordinates: { ...wanderTarget },
    
    intensity,
    coherence,
    stress,
    
    dominantTopic: state?.dominantTopic ?? null,
    activeTowerCount: state?.activeTowerCount ?? 0,
    
    driftDirection,
    fadeRate: isProcessingQuery ? 0.08 : 0.03, // Fade faster during active processing
  };
}

function determineActivityType(
  state: SomaticState | null, 
  isProcessingQuery: boolean
): DMNActivityType {
  if (isProcessingQuery) {
    // During active query, focus on relevant activities
    if (state?.stress && state.stress > 0.7) return 'MONITORING';
    if (state?.dominantTopic) return 'CONSOLIDATING';
    return 'ANTICIPATING';
  }
  
  // Idle state - true DMN activity
  if (!state) return 'WANDERING';
  
  const roll = Math.random();
  
  // High stress → monitoring
  if (state.stress > 0.6) {
    return roll < 0.6 ? 'MONITORING' : 'CONSOLIDATING';
  }
  
  // Low coherence → dreaming/wandering
  if (state.coherence < 0.3) {
    return roll < 0.4 ? 'DREAMING' : 'WANDERING';
  }
  
  // Recent topic → consolidating/reflecting
  if (state.dominantTopic) {
    if (roll < 0.35) return 'CONSOLIDATING';
    if (roll < 0.55) return 'REFLECTING';
    if (roll < 0.75) return 'ANTICIPATING';
  }
  
  // Default distribution
  if (roll < 0.25) return 'WANDERING';
  if (roll < 0.45) return 'MONITORING';
  if (roll < 0.60) return 'PRUNING';
  if (roll < 0.75) return 'REFLECTING';
  if (roll < 0.90) return 'CONSOLIDATING';
  return 'DREAMING';
}

function generateThought(type: DMNActivityType, state: SomaticState | null): string {
  const dominantTopic = state?.dominantTopic ?? null;
  const tick = state?.tick ?? 0;
  const stress = state?.stress ?? 0.2;
  const towers = state?.activeTowerCount ?? 0;
  const atp = 1 - stress; // Rough approximation
  
  const generators = {
    CONSOLIDATING: CONSOLIDATION_THOUGHTS,
    WANDERING: WANDERING_THOUGHTS,
    MONITORING: MONITORING_THOUGHTS,
    ANTICIPATING: ANTICIPATING_THOUGHTS,
    REFLECTING: REFLECTING_THOUGHTS,
    PRUNING: PRUNING_THOUGHTS,
    DREAMING: DREAMING_THOUGHTS,
  };
  
  const thoughtList = generators[type];
  const generator = thoughtList[Math.floor(Math.random() * thoughtList.length)];
  
  // Call generator with appropriate arguments
  if (generator.length === 0) {
    return (generator as () => string)();
  } else if (type === 'MONITORING') {
    // Monitoring generators take stress, atp, or towers
    const monitorGen = generator as (arg: number) => string;
    const args = [stress, atp, towers];
    return monitorGen(args[Math.floor(Math.random() * args.length)]);
  } else {
    // All semantic types: sample a real basin topic for concrete queries
    // This replaces the old poetic templates that failed every relevance threshold
    const topic = sampleBasinTopic(dominantTopic, tick);
    return (generator as (arg: string) => string)(topic);
  }
}

function updateWanderTarget(state: SomaticState | null, deltaTime: number): void {
  // Attention wanders through the manifold
  const wanderSpeed = state?.coherence ? (1 - state.coherence) * 0.02 : 0.01;
  
  // Add some brownian motion to velocity
  wanderVelocity.u += (Math.random() - 0.5) * 0.01;
  wanderVelocity.v += (Math.random() - 0.5) * 0.01;
  wanderVelocity.w += (Math.random() - 0.5) * 0.01;
  
  // Damping
  wanderVelocity.u *= 0.95;
  wanderVelocity.v *= 0.95;
  wanderVelocity.w *= 0.95;
  
  // Update position
  wanderTarget.u = Math.max(0, Math.min(1, wanderTarget.u + wanderVelocity.u * deltaTime * wanderSpeed));
  wanderTarget.v = Math.max(0, Math.min(1, wanderTarget.v + wanderVelocity.v * deltaTime * wanderSpeed));
  wanderTarget.w = Math.max(0, Math.min(1, wanderTarget.w + wanderVelocity.w * deltaTime * wanderSpeed));
  
  // If there's a dominant topic, bias toward center
  if (state?.dominantTopic) {
    wanderTarget.u += (0.5 - wanderTarget.u) * 0.1;
    wanderTarget.v += (0.5 - wanderTarget.v) * 0.1;
    wanderTarget.w += (0.5 - wanderTarget.w) * 0.1;
  }
}

function calculateIntensity(
  state: SomaticState | null, 
  isProcessingQuery: boolean,
  activityType: DMNActivityType
): number {
  // Base intensity
  let intensity = 0.3;
  
  // Active processing = brighter thoughts
  if (isProcessingQuery) intensity += 0.4;
  
  // Dreaming = faint
  if (activityType === 'DREAMING') intensity *= 0.5;
  
  // Monitoring during stress = bright
  if (activityType === 'MONITORING' && state?.stress && state.stress > 0.5) {
    intensity += 0.3;
  }
  
  // High coherence = clearer thoughts
  if (state?.coherence) {
    intensity += state.coherence * 0.2;
  }
  
  return Math.min(1, Math.max(0.1, intensity));
}

// ============================================================================
// SSE STREAM MANAGEMENT
// ============================================================================

type DMNClientCallback = (packet: DMNActivityPacket) => void;
const dmnClients = new Set<DMNClientCallback>();

export function addDMNClient(callback: DMNClientCallback): () => void {
  dmnClients.add(callback);
  return () => dmnClients.delete(callback);
}

export function broadcastDMN(packet: DMNActivityPacket): void {
  dmnClients.forEach(callback => {
    try {
      callback(packet);
    } catch (err) {
      // Client likely disconnected
    }
  });
}

export function getDMNClientCount(): number {
  return dmnClients.size;
}

export type { DMNActivityPacket as DMNPacket };
