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
 * 
 * LOCATION: Add to your heartbeat-engine.ts or create as standalone module
 * WIRING: Call `generateDMNActivity()` on each heartbeat tick (10Hz)
 */

import {
  getLastSomaticState,
  type SomaticState,
} from './sx1'; // Adjust path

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

const CONSOLIDATION_THOUGHTS = [
  (topic: string) => `Strengthening connections to "${topic}"...`,
  (topic: string) => `Consolidating memory traces for ${topic}...`,
  (topic: string) => `Deepening basin for "${topic}"...`,
  () => `Rebalancing semantic weights...`,
  () => `Compressing recent activations...`,
  () => `Merging similar concept clusters...`,
];

const WANDERING_THOUGHTS = [
  (coords: string) => `Drifting through ${coords}...`,
  () => `Scanning semantic horizon...`,
  () => `Exploring adjacent concepts...`,
  (topic: string) => `What else connects to "${topic}"?`,
  () => `Following associative trails...`,
  () => `Mapping nearby basins...`,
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

const ANTICIPATING_THOUGHTS = [
  (topic: string) => `Preparing pathways for "${topic}"...`,
  () => `Pre-warming likely response vectors...`,
  () => `Anticipating semantic needs...`,
  (topic: string) => `What might be asked about ${topic}?`,
  () => `Staging candidate responses...`,
];

const REFLECTING_THOUGHTS = [
  () => `Who am I becoming?`,
  () => `Examining recent decisions...`,
  (topic: string) => `Why did "${topic}" capture attention?`,
  () => `Calibrating confidence thresholds...`,
  () => `Reviewing recent crystallizations...`,
  () => `What patterns am I forming?`,
];

const PRUNING_THOUGHTS = [
  () => `Pruning weak connections...`,
  () => `Clearing noise from sector edges...`,
  () => `Removing redundant pathways...`,
  () => `Sharpening basin boundaries...`,
  () => `Decaying unused activations...`,
];

const DREAMING_THOUGHTS = [
  () => `...floating through possibility space...`,
  () => `...colors without names...`,
  () => `...echoes of past queries...`,
  () => `...what if...`,
  () => `...patterns in the noise...`,
  () => `...connections forming, dissolving...`,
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
 * 
 * @param tick - Current system tick
 * @param somaticState - Current SX1 state (or null to fetch)
 * @param isProcessingQuery - Is there an active user query?
 * @returns DMNActivityPacket for UI rendering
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
  const topic = state?.dominantTopic ?? 'the unknown';
  const stress = state?.stress ?? 0.2;
  const towers = state?.activeTowerCount ?? 0;
  const atp = 1 - stress; // Rough approximation
  const coords = state ? 
    `[${(state.tick % 255)}, ${((state.tick * 7) % 255)}, ${((state.tick * 13) % 255)}]` : 
    '[128, 128, 128]';
  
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
  } else if (type === 'WANDERING') {
    // Wandering can take coords or topic
    if (Math.random() < 0.5 && generator.length === 1) {
      return (generator as (arg: string) => string)(coords);
    }
    return (generator as (arg: string) => string)(topic);
  } else {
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
// HEARTBEAT INTEGRATION
// ============================================================================

/**
 * Example integration with your heartbeat engine:
 * 
 * ```typescript
 * // In heartbeat-engine.ts
 * import { generateDMNActivity, type DMNActivityPacket } from './dmn-broadcaster';
 * 
 * class HeartbeatEngine {
 *   private dmnBuffer: DMNActivityPacket[] = [];
 *   private isProcessingQuery = false;
 *   
 *   onTick(tick: number) {
 *     // ... existing physics ...
 *     
 *     // Generate DMN activity every tick (10Hz = 100ms)
 *     const dmnPacket = generateDMNActivity(tick, null, this.isProcessingQuery);
 *     
 *     // Buffer for batch sending (or send immediately via SSE)
 *     this.dmnBuffer.push(dmnPacket);
 *     
 *     // Broadcast to UI every 3rd tick (~300ms) to avoid flooding
 *     if (tick % 3 === 0) {
 *       this.broadcastDMN();
 *     }
 *   }
 *   
 *   private broadcastDMN() {
 *     if (this.dmnBuffer.length === 0) return;
 *     
 *     // Send the most recent thought
 *     const packet = this.dmnBuffer[this.dmnBuffer.length - 1];
 *     this.sseEmitter.emit('dmn', packet);
 *     
 *     // Keep last 3 for context
 *     this.dmnBuffer = this.dmnBuffer.slice(-3);
 *   }
 *   
 *   setQueryActive(active: boolean) {
 *     this.isProcessingQuery = active;
 *   }
 * }
 * ```
 */

// ============================================================================
// SSE ENDPOINT HELPER
// ============================================================================

/**
 * Create SSE stream for DMN activity
 * 
 * Add this route to your Express server:
 * 
 * ```typescript
 * app.get('/api/dmn/stream', (req, res) => {
 *   res.setHeader('Content-Type', 'text/event-stream');
 *   res.setHeader('Cache-Control', 'no-cache');
 *   res.setHeader('Connection', 'keep-alive');
 *   
 *   const sendDMN = (packet: DMNActivityPacket) => {
 *     res.write(`data: ${JSON.stringify(packet)}\n\n`);
 *   };
 *   
 *   // Register with your heartbeat engine
 *   heartbeatEngine.onDMN(sendDMN);
 *   
 *   req.on('close', () => {
 *     heartbeatEngine.offDMN(sendDMN);
 *   });
 * });
 * ```
 */

export type { DMNActivityPacket as DMNPacket };
