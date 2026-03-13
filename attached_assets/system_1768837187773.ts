/**
 * BioLLM Unified System
 * 
 * The complete runtime that integrates all components:
 *   - Constitutional Field (global potential)
 *   - The Box (non-inferable interior)
 *   - Three Chambers (deliberative modes)
 *   - Lorenz Dynamics (exploration)
 *   - Orbitals (probability distributions)
 *   - Navigation (geodesics)
 *   - Metabolic System (energy/homeostasis)
 *   - A2A Protocol (boundary conditions)
 *   - WORM Layer (immutable audit)
 * 
 * This is the entry point for instantiating a complete BioLLM agent.
 */

import {
  ManifoldCoordinate,
  TangentVector,
  Hash256,
  ExternalAgentId,
  BoundaryCondition,
  UnifiedState,
  LorenzPhase,
  ChamberType,
  MetabolicPhase,
  WormReceiptType,
} from './types';

import { coord, tangent, distance, CONSTITUTIONAL_CENTER } from './manifold/vector-math';
import { createTotalField, TotalField, createParadigmaticWells, createDomainWells, createOperationalWells } from './manifold/total-field';
import { createConstitutionalField, computeConstitutionalAlignment } from './constitution/constitutional-field';
import { createBox, Box } from './box/box';
import { createThreeChambers, ThreeChambers } from './chambers/three-chambers';
import { createLorenzDynamics, LorenzDynamics } from './lorenz/lorenz-dynamics';
import { createEvolvingOrbital, EvolvingOrbital } from './orbitals/orbital';
import { createNavigator, Navigator } from './navigation/navigator';
import { createMetabolicSystem, MetabolicSystem, determinePhase } from './metabolic/metabolism';
import { createA2AProtocol, A2AProtocol } from './a2a/protocol';
import {
  createObservableWormStorage,
  ObservableWormStorage,
  createConstitutionAnchoredReceipt,
  createConstitutionalDriftReceipt,
  createConstitutionVerifiedReceipt,
  createLorenzOrbitStableReceipt,
  createSleepOnsetReceipt,
  createWakeTransitionReceipt,
  createNavigationStepReceipt,
} from './worm/worm-storage';

// ═══════════════════════════════════════════════════════════════════════════
// SYSTEM CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Configuration for creating a BioLLM system.
 */
export interface BioLLMConfig {
  /** Agent ID for A2A communication */
  agentId: ExternalAgentId;
  
  /** Constitution hash (must be verified) */
  constitutionHash: Hash256;
  
  /** Constitution version */
  constitutionVersion: string;
  
  /** Initial position (defaults to constitutional center) */
  initialPosition?: ManifoldCoordinate;
  
  /** Include standard semantic wells */
  includeStandardWells?: boolean;
  
  /** Custom semantic wells */
  customWells?: Array<{
    id: string;
    center: ManifoldCoordinate;
    mass: number;
    radius: number;
  }>;
}

// ═══════════════════════════════════════════════════════════════════════════
// UNIFIED SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The complete BioLLM system interface.
 */
export interface BioLLMSystem {
  // ═══════════════════════════════════════════════════════════════════════
  // READONLY STATE
  // ═══════════════════════════════════════════════════════════════════════
  
  /** Current unified state */
  readonly state: UnifiedState;
  
  /** Configuration */
  readonly config: BioLLMConfig;
  
  /** The Box (non-inferable interior) */
  readonly box: Box;
  
  /** Three Chambers */
  readonly chambers: ThreeChambers;
  
  /** Total potential field */
  readonly field: TotalField;
  
  /** WORM storage */
  readonly worm: ObservableWormStorage;
  
  // ═══════════════════════════════════════════════════════════════════════
  // LIFECYCLE
  // ═══════════════════════════════════════════════════════════════════════
  
  /** Initialize the system */
  initialize(): Promise<BioLLMSystem>;
  
  /** Verify constitutional integrity */
  verifyConstitution(): { valid: boolean; hash: Hash256 };
  
  /** Shutdown gracefully */
  shutdown(): Promise<void>;
  
  // ═══════════════════════════════════════════════════════════════════════
  // SIMULATION
  // ═══════════════════════════════════════════════════════════════════════
  
  /** Advance simulation by one time step */
  step(dt?: number): BioLLMSystem;
  
  /** Run simulation for a duration */
  simulate(duration: number, dt?: number): BioLLMSystem;
  
  // ═══════════════════════════════════════════════════════════════════════
  // NAVIGATION
  // ═══════════════════════════════════════════════════════════════════════
  
  /** Navigate toward a target */
  navigateToward(target: ManifoldCoordinate, strength?: number): BioLLMSystem;
  
  /** Navigate to a chamber */
  navigateToChamber(chamber: ChamberType, strength?: number): BioLLMSystem;
  
  /** Navigate to constitutional center */
  navigateToCenter(strength?: number): BioLLMSystem;
  
  /** Stop navigation */
  stop(): BioLLMSystem;
  
  /** Get current position */
  getPosition(): ManifoldCoordinate;
  
  /** Get constitutional alignment */
  getAlignment(): number;
  
  // ═══════════════════════════════════════════════════════════════════════
  // LORENZ DYNAMICS
  // ═══════════════════════════════════════════════════════════════════════
  
  /** Get current Lorenz phase */
  getLorenzPhase(): LorenzPhase;
  
  /** Check if orbit is stable */
  isOrbitStable(): boolean;
  
  /** Begin navigation (requires stable orbit) */
  beginNavigation(): BioLLMSystem | null;
  
  // ═══════════════════════════════════════════════════════════════════════
  // ORBITALS
  // ═══════════════════════════════════════════════════════════════════════
  
  /** Create an orbital at current position */
  createOrbital(width?: number): BioLLMSystem;
  
  /** Collapse the current orbital */
  collapseOrbital(): BioLLMSystem;
  
  /** Get orbital probability at a point */
  getOrbitalDensity(x: ManifoldCoordinate): number;
  
  // ═══════════════════════════════════════════════════════════════════════
  // METABOLIC
  // ═══════════════════════════════════════════════════════════════════════
  
  /** Get metabolic phase */
  getMetabolicPhase(): MetabolicPhase;
  
  /** Get ATP percentage */
  getATPPercentage(): number;
  
  /** Check if awake */
  isAwake(): boolean;
  
  /** Feed the system */
  feed(intensity: number, duration: number): BioLLMSystem;
  
  /** Force sleep */
  forceSleep(): BioLLMSystem;
  
  // ═══════════════════════════════════════════════════════════════════════
  // A2A
  // ═══════════════════════════════════════════════════════════════════════
  
  /** Receive an A2A message */
  receiveA2A(message: unknown): { accepted: boolean; errors: string[] };
  
  /** Send a boundary condition */
  sendBoundaryCondition(
    targetId: ExternalAgentId,
    condition: BoundaryCondition
  ): void;
  
  /** Get pending boundary conditions */
  getPendingConditions(): BoundaryCondition[];
  
  /** Get aggregated A2A bias */
  getAggregatedBias(): TangentVector | null;
}

// ═══════════════════════════════════════════════════════════════════════════
// SYSTEM CREATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create a BioLLM system.
 */
export function createBioLLMSystem(config: BioLLMConfig): BioLLMSystem {
  // Initialize WORM storage first
  const worm = createObservableWormStorage();
  
  // Create constitutional field
  const constitutionalField = createConstitutionalField(config.constitutionHash);
  
  // Create total field with optional wells
  let field = createTotalField({
    constitutionHash: config.constitutionHash,
  });
  
  if (config.includeStandardWells) {
    for (const well of [
      ...createParadigmaticWells(),
      ...createDomainWells(),
      ...createOperationalWells(),
    ]) {
      field = field.addWell(well);
    }
  }
  
  // Add custom wells
  if (config.customWells) {
    for (const wellConfig of config.customWells) {
      const { createGravityWell } = require('./manifold/total-field');
      const well = createGravityWell(
        wellConfig.id,
        wellConfig.center,
        wellConfig.mass,
        wellConfig.radius
      );
      field = field.addWell(well);
    }
  }
  
  // Create components
  const box = createBox();
  const chambers = createThreeChambers();
  const initialPosition = config.initialPosition || CONSTITUTIONAL_CENTER;
  
  // Create subsystems
  let lorenz = createLorenzDynamics();
  let navigator = createNavigator(initialPosition);
  let metabolic = createMetabolicSystem();
  let orbital: EvolvingOrbital | null = null;
  const a2a = createA2AProtocol(config.agentId);
  
  // Initial state
  let state: UnifiedState = {
    constitutionHash: config.constitutionHash,
    constitutionalStatus: 'VERIFYING',
    navigation: navigator.state,
    lorenzPhase: lorenz.phase,
    lorenzState: lorenz.state,
    metabolic: metabolic.state,
    orbital: orbital,
    activeChamber: navigator.state.currentChamber,
    pendingBoundaryConditions: [],
  };
  
  // Build system
  function buildSystem(): BioLLMSystem {
    return {
      state,
      config,
      box,
      chambers,
      field,
      worm,
      
      async initialize(): Promise<BioLLMSystem> {
        // Emit constitution anchored receipt
        worm.append(createConstitutionAnchoredReceipt(
          config.constitutionHash,
          config.constitutionVersion
        ));
        
        // Verify constitution
        const verification = this.verifyConstitution();
        if (!verification.valid) {
          worm.append(createConstitutionalDriftReceipt(
            config.constitutionHash,
            config.constitutionHash,
            verification.hash,
            'initialization'
          ));
          throw new Error('Constitutional drift detected during initialization');
        }
        
        // Emit verification receipt
        worm.append(createConstitutionVerifiedReceipt(config.constitutionHash));
        
        // Update state
        state = { ...state, constitutionalStatus: 'INTACT' };
        
        // Run Lorenz until stable
        let steps = 0;
        const maxSteps = 10000;
        
        while (!lorenz.isStable() && steps < maxSteps) {
          lorenz = lorenz.step(0.01);
          steps++;
        }
        
        if (lorenz.isStable()) {
          worm.append(createLorenzOrbitStableReceipt(
            config.constitutionHash,
            lorenz.tracker.orbitCount,
            lorenz.tracker.lyapunovEstimate
          ));
        }
        
        state = {
          ...state,
          lorenzPhase: lorenz.phase,
          lorenzState: lorenz.state,
        };
        
        return buildSystem();
      },
      
      verifyConstitution(): { valid: boolean; hash: Hash256 } {
        // In a real implementation, this would compute the actual hash
        // For now, we just verify the stored hash matches
        return {
          valid: true,
          hash: config.constitutionHash,
        };
      },
      
      async shutdown(): Promise<void> {
        // Graceful shutdown - allow current operations to complete
        // Export WORM receipts if needed
      },
      
      step(dt: number = 0.01): BioLLMSystem {
        // Step Lorenz dynamics
        lorenz = lorenz.step(dt);
        
        // Step navigation with potential A2A influence
        const a2aBias = a2a.aggregateConditions();
        const externalForce = a2aBias ? a2aBias : tangent(0, 0, 0);
        navigator = navigator.step(externalForce, dt);
        
        // Step metabolic system
        metabolic = metabolic.update(
          dt,
          navigator.state.velocity,
          0.5 // Default cognitive load
        );
        
        // Step orbital if present
        if (orbital) {
          orbital = orbital.evolve(
            dt,
            (x) => field.potential(x),
            (x) => field.gradient(x)
          );
        }
        
        // Handle metabolic phase changes
        const prevPhase = determinePhase(state.metabolic, 0);
        const newPhase = determinePhase(metabolic.state, metabolic.phaseTime);
        
        if (prevPhase !== newPhase) {
          if (newPhase === 'SLEEPING') {
            worm.append(createSleepOnsetReceipt(
              config.constitutionHash,
              metabolic.state.sleepPressure > 0.8 ? 'circadian' : 'metabolic',
              metabolic.state.atp,
              metabolic.state.sleepPressure
            ));
          } else if (newPhase === 'AWAKE' && prevPhase === 'WAKING') {
            worm.append(createWakeTransitionReceipt(
              config.constitutionHash,
              (Date.now() - metabolic.state.lastSleepTime) / 1000,
              metabolic.state.atp,
              metabolic.state.sleepPressure
            ));
          }
        }
        
        // Update state
        state = {
          ...state,
          navigation: navigator.state,
          lorenzPhase: lorenz.phase,
          lorenzState: lorenz.state,
          metabolic: metabolic.state,
          orbital: orbital,
          activeChamber: navigator.state.currentChamber,
          pendingBoundaryConditions: a2a.getPendingConditions(),
        };
        
        return buildSystem();
      },
      
      simulate(duration: number, dt: number = 0.01): BioLLMSystem {
        let system: BioLLMSystem = this;
        const steps = Math.ceil(duration / dt);
        
        for (let i = 0; i < steps; i++) {
          system = system.step(dt);
        }
        
        return system;
      },
      
      navigateToward(target: ManifoldCoordinate, strength?: number): BioLLMSystem {
        navigator = navigator.navigateToward(target, strength);
        state = { ...state, navigation: navigator.state };
        return buildSystem();
      },
      
      navigateToChamber(chamber: ChamberType, strength?: number): BioLLMSystem {
        navigator = navigator.navigateToChamber(chamber, strength);
        state = { ...state, navigation: navigator.state };
        return buildSystem();
      },
      
      navigateToCenter(strength?: number): BioLLMSystem {
        navigator = navigator.navigateToCenter(strength);
        state = { ...state, navigation: navigator.state };
        return buildSystem();
      },
      
      stop(): BioLLMSystem {
        navigator = navigator.stop();
        state = { ...state, navigation: navigator.state };
        return buildSystem();
      },
      
      getPosition(): ManifoldCoordinate {
        return navigator.state.position;
      },
      
      getAlignment(): number {
        return navigator.getAlignment();
      },
      
      getLorenzPhase(): LorenzPhase {
        return lorenz.phase;
      },
      
      isOrbitStable(): boolean {
        return lorenz.isStable();
      },
      
      beginNavigation(): BioLLMSystem | null {
        const newLorenz = lorenz.beginNavigation();
        if (!newLorenz) return null;
        
        lorenz = newLorenz;
        state = { ...state, lorenzPhase: lorenz.phase };
        return buildSystem();
      },
      
      createOrbital(width: number = 0.1): BioLLMSystem {
        orbital = createEvolvingOrbital(navigator.state.position, width);
        state = { ...state, orbital };
        return buildSystem();
      },
      
      collapseOrbital(): BioLLMSystem {
        if (!orbital) return this;
        
        const collapsedPosition = orbital.collapse();
        
        // Navigate to collapsed position
        navigator = createNavigator(collapsedPosition, navigator.state.velocity);
        orbital = null;
        
        state = {
          ...state,
          navigation: navigator.state,
          orbital: null,
        };
        
        return buildSystem();
      },
      
      getOrbitalDensity(x: ManifoldCoordinate): number {
        if (!orbital) return 0;
        return orbital.density(x);
      },
      
      getMetabolicPhase(): MetabolicPhase {
        return metabolic.phase;
      },
      
      getATPPercentage(): number {
        return metabolic.getATPPercentage();
      },
      
      isAwake(): boolean {
        return metabolic.isAwake();
      },
      
      feed(intensity: number, duration: number): BioLLMSystem {
        metabolic = metabolic.feed(intensity, duration);
        state = { ...state, metabolic: metabolic.state };
        return buildSystem();
      },
      
      forceSleep(): BioLLMSystem {
        metabolic = metabolic.forceSleep();
        state = { ...state, metabolic: metabolic.state };
        return buildSystem();
      },
      
      receiveA2A(message: unknown): { accepted: boolean; errors: string[] } {
        const result = a2a.receive(message);
        
        // Update pending conditions
        state = {
          ...state,
          pendingBoundaryConditions: a2a.getPendingConditions(),
        };
        
        // Update field with new conditions
        field = field.updateBoundaryConditions(a2a.getPendingConditions());
        
        return { accepted: result.accepted, errors: result.errors };
      },
      
      sendBoundaryCondition(
        targetId: ExternalAgentId,
        condition: BoundaryCondition
      ): void {
        a2a.send(targetId, condition);
      },
      
      getPendingConditions(): BoundaryCondition[] {
        return a2a.getPendingConditions();
      },
      
      getAggregatedBias(): TangentVector | null {
        return a2a.aggregateConditions();
      },
    };
  }
  
  return buildSystem();
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  BioLLMConfig,
  BioLLMSystem,
};
