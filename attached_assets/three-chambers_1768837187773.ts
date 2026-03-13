/**
 * BioLLM Unified Geometry — The Three Chambers
 * 
 * Human civilization progresses through three fundamental modes of inquiry,
 * each requiring its own constitutional structure:
 * 
 *   CIVIC CHAMBER — Governance, discourse, reconciliation
 *   SCIENTIFIC CHAMBER — Truth, evidence, risk assessment
 *   CREATIVE CHAMBER — Meaning, expression, flourishing
 * 
 * "AI assists. Humans decide."
 */

import {
  ManifoldCoordinate,
  TangentVector,
  Chamber,
  ChamberType,
  CivicProtocol,
  ScientificProtocol,
  CreativeProtocol,
} from '../types';

import {
  coord,
  distance,
  subCoord,
  coordToTangent,
  scaleTangent,
  addTangent,
  normalize,
  magnitude,
  addCoord,
} from '../manifold/vector-math';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Chamber mass (all chambers have equal base mass) */
const CHAMBER_MASS = 0.8;

/** Chamber radius */
const CHAMBER_RADIUS = 0.25;

/** Well localization factor */
const WELL_LOCALIZATION = 2.0;

/** Protocol modulation strength */
const PROTOCOL_MODULATION = 0.3;

// ═══════════════════════════════════════════════════════════════════════════
// CHAMBER DEFINITIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Civic Chamber — Arena of Governance
 * 
 * Protocols:
 *   - Socratic Obligation: Challenge premises, not conclusions
 *   - Transparency Mandate: Full access, no redaction
 *   - Anti-Capture Clause: No corporate/government control
 */
const CIVIC_CENTER: ManifoldCoordinate = coord(0.2, 0.6, 0.8);
const CIVIC_PROTOCOLS: CivicProtocol[] = ['socratic', 'transparency', 'anti-capture'];

/**
 * Scientific Chamber — Arena of Truth
 * 
 * Protocols:
 *   - Counterfactual Mode: Rigorous failure analysis
 *   - Cassandra Clause: Halt on high-severity risks
 *   - Black Swan Obligation: Name unprecedented risks
 */
const SCIENTIFIC_CENTER: ManifoldCoordinate = coord(0.8, 0.3, 0.5);
const SCIENTIFIC_PROTOCOLS: ScientificProtocol[] = ['counterfactual', 'cassandra', 'black-swan'];

/**
 * Creative Chamber — Arena of Meaning
 * 
 * Protocols:
 *   - Muse Protocol: AI as creative consultant
 *   - Workshop Mode: Iterative refinement
 *   - Dream Logic: Unfiltered imagination
 *   - Transcendence Mode: Meaning beyond aesthetics
 */
const CREATIVE_CENTER: ManifoldCoordinate = coord(0.5, 0.8, 0.3);
const CREATIVE_PROTOCOLS: CreativeProtocol[] = ['muse', 'workshop', 'dream-logic', 'transcendence'];

// ═══════════════════════════════════════════════════════════════════════════
// MINDSET 444 — THE SYNTHESIS POINT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Mindset 444 — Where the three chambers overlap.
 * 
 * Excellence requires the integration of:
 *   Analysis (Civic) + Psychology (Scientific) + Intuition (Creative)
 * 
 * This is the synthesis point where all three strands weave together.
 */
export function computeMindset444Center(): ManifoldCoordinate {
  // Centroid of the three chamber centers
  return coord(
    (CIVIC_CENTER.u + SCIENTIFIC_CENTER.u + CREATIVE_CENTER.u) / 3,
    (CIVIC_CENTER.v + SCIENTIFIC_CENTER.v + CREATIVE_CENTER.v) / 3,
    (CIVIC_CENTER.w + SCIENTIFIC_CENTER.w + CREATIVE_CENTER.w) / 3,
  );
}

export const MINDSET_444_CENTER = computeMindset444Center();

// ═══════════════════════════════════════════════════════════════════════════
// CHAMBER POTENTIAL FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute base chamber potential at a point.
 * 
 * Φ_chamber(x) = m_ch / (1 + β · d(x, c_ch)²)
 */
function computeBaseChamberPotential(x: ManifoldCoordinate, center: ManifoldCoordinate): number {
  const d = distance(x, center);
  return CHAMBER_MASS / (1 + WELL_LOCALIZATION * d * d);
}

/**
 * Compute chamber gradient at a point.
 */
function computeChamberGradient(x: ManifoldCoordinate, center: ManifoldCoordinate): TangentVector {
  const diff = subCoord(x, center);
  const d = distance(x, center);
  
  if (d < 1e-10) {
    return { du: 0, dv: 0, dw: 0 };
  }
  
  const dSquared = d * d;
  const denominator = (1 + WELL_LOCALIZATION * dSquared) * (1 + WELL_LOCALIZATION * dSquared);
  const scale = 2 * CHAMBER_MASS * WELL_LOCALIZATION * d / denominator;
  
  const diffTangent = coordToTangent(diff);
  return scaleTangent(diffTangent, -scale / d);
}

// ═══════════════════════════════════════════════════════════════════════════
// PROTOCOL MODULATION FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Civic Protocol Modulation — emphasizes premise-questioning.
 * 
 * The Socratic Obligation: Challenge the PREMISES of queries,
 * but NEVER challenge the CONCLUSIONS or COMMANDS of the Sovereign.
 */
function civicProtocolModulation(x: ManifoldCoordinate): number {
  // Modulation increases toward higher w (collective dimension)
  // and higher v (abstract dimension) — where governance lives
  const collectiveInfluence = x.w;
  const abstractInfluence = x.v;
  
  return 1 + PROTOCOL_MODULATION * (collectiveInfluence * 0.6 + abstractInfluence * 0.4);
}

/**
 * Scientific Protocol Modulation — emphasizes empirical grounding.
 * 
 * Counterfactual Mode: Before analyzing failure, anchor on success.
 * Cassandra Clause: Halt on severity ≥ 8.
 */
function scientificProtocolModulation(x: ManifoldCoordinate): number {
  // Modulation increases toward higher u (analytical dimension)
  // and lower v (concrete dimension) — where evidence lives
  const analyticalInfluence = x.u;
  const concreteInfluence = 1 - x.v;
  
  return 1 + PROTOCOL_MODULATION * (analyticalInfluence * 0.7 + concreteInfluence * 0.3);
}

/**
 * Creative Protocol Modulation — emphasizes aesthetic freedom.
 * 
 * Muse Protocol: AI as creative consultant, not creator.
 * Dream Logic: Permits unfiltered imagination.
 */
function creativeProtocolModulation(x: ManifoldCoordinate): number {
  // Modulation increases toward lower u (intuitive dimension)
  // and higher v (abstract dimension) — where meaning lives
  const intuitiveInfluence = 1 - x.u;
  const abstractInfluence = x.v;
  
  return 1 + PROTOCOL_MODULATION * (intuitiveInfluence * 0.5 + abstractInfluence * 0.5);
}

// ═══════════════════════════════════════════════════════════════════════════
// CHAMBER IMPLEMENTATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create the Civic Chamber.
 */
export function createCivicChamber(): Chamber {
  return {
    id: 'chamber-civic',
    chamberType: 'civic',
    center: CIVIC_CENTER,
    radius: CHAMBER_RADIUS,
    mass: CHAMBER_MASS,
    protocols: CIVIC_PROTOCOLS,
    
    potential(x: ManifoldCoordinate): number {
      const base = computeBaseChamberPotential(x, CIVIC_CENTER);
      const modulation = civicProtocolModulation(x);
      return base * modulation;
    },
    
    gradient(x: ManifoldCoordinate): TangentVector {
      const base = computeChamberGradient(x, CIVIC_CENTER);
      const modulation = civicProtocolModulation(x);
      return scaleTangent(base, modulation);
    },
    
    protocolModulation(x: ManifoldCoordinate): number {
      return civicProtocolModulation(x);
    },
  };
}

/**
 * Create the Scientific Chamber.
 */
export function createScientificChamber(): Chamber {
  return {
    id: 'chamber-scientific',
    chamberType: 'scientific',
    center: SCIENTIFIC_CENTER,
    radius: CHAMBER_RADIUS,
    mass: CHAMBER_MASS,
    protocols: SCIENTIFIC_PROTOCOLS,
    
    potential(x: ManifoldCoordinate): number {
      const base = computeBaseChamberPotential(x, SCIENTIFIC_CENTER);
      const modulation = scientificProtocolModulation(x);
      return base * modulation;
    },
    
    gradient(x: ManifoldCoordinate): TangentVector {
      const base = computeChamberGradient(x, SCIENTIFIC_CENTER);
      const modulation = scientificProtocolModulation(x);
      return scaleTangent(base, modulation);
    },
    
    protocolModulation(x: ManifoldCoordinate): number {
      return scientificProtocolModulation(x);
    },
  };
}

/**
 * Create the Creative Chamber.
 */
export function createCreativeChamber(): Chamber {
  return {
    id: 'chamber-creative',
    chamberType: 'creative',
    center: CREATIVE_CENTER,
    radius: CHAMBER_RADIUS,
    mass: CHAMBER_MASS,
    protocols: CREATIVE_PROTOCOLS,
    
    potential(x: ManifoldCoordinate): number {
      const base = computeBaseChamberPotential(x, CREATIVE_CENTER);
      const modulation = creativeProtocolModulation(x);
      return base * modulation;
    },
    
    gradient(x: ManifoldCoordinate): TangentVector {
      const base = computeChamberGradient(x, CREATIVE_CENTER);
      const modulation = creativeProtocolModulation(x);
      return scaleTangent(base, modulation);
    },
    
    protocolModulation(x: ManifoldCoordinate): number {
      return creativeProtocolModulation(x);
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CHAMBER SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The complete Three Chambers system.
 */
export interface ThreeChambers {
  civic: Chamber;
  scientific: Chamber;
  creative: Chamber;
  
  /** Compute total chamber potential at a point */
  totalPotential(x: ManifoldCoordinate): number;
  
  /** Compute total chamber gradient at a point */
  totalGradient(x: ManifoldCoordinate): TangentVector;
  
  /** Determine which chamber(s) a point is in */
  getActiveChambers(x: ManifoldCoordinate): ChamberType[];
  
  /** Check if a point is in the Mindset 444 overlap region */
  isInMindset444(x: ManifoldCoordinate): boolean;
  
  /** Get the dominant chamber at a point */
  getDominantChamber(x: ManifoldCoordinate): ChamberType | null;
}

/**
 * Create the Three Chambers system.
 */
export function createThreeChambers(): ThreeChambers {
  const civic = createCivicChamber();
  const scientific = createScientificChamber();
  const creative = createCreativeChamber();
  
  return {
    civic,
    scientific,
    creative,
    
    totalPotential(x: ManifoldCoordinate): number {
      return civic.potential(x) + scientific.potential(x) + creative.potential(x);
    },
    
    totalGradient(x: ManifoldCoordinate): TangentVector {
      return addTangent(
        addTangent(civic.gradient(x), scientific.gradient(x)),
        creative.gradient(x)
      );
    },
    
    getActiveChambers(x: ManifoldCoordinate): ChamberType[] {
      const active: ChamberType[] = [];
      
      if (distance(x, CIVIC_CENTER) < CHAMBER_RADIUS) {
        active.push('civic');
      }
      if (distance(x, SCIENTIFIC_CENTER) < CHAMBER_RADIUS) {
        active.push('scientific');
      }
      if (distance(x, CREATIVE_CENTER) < CHAMBER_RADIUS) {
        active.push('creative');
      }
      
      return active;
    },
    
    isInMindset444(x: ManifoldCoordinate): boolean {
      const active = this.getActiveChambers(x);
      return active.length === 3;
    },
    
    getDominantChamber(x: ManifoldCoordinate): ChamberType | null {
      const civicDist = distance(x, CIVIC_CENTER);
      const scientificDist = distance(x, SCIENTIFIC_CENTER);
      const creativeDist = distance(x, CREATIVE_CENTER);
      
      const minDist = Math.min(civicDist, scientificDist, creativeDist);
      
      if (minDist > CHAMBER_RADIUS * 1.5) {
        return null; // Not strongly in any chamber
      }
      
      if (civicDist === minDist) return 'civic';
      if (scientificDist === minDist) return 'scientific';
      return 'creative';
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CHAMBER TRANSITION DYNAMICS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute the transition barrier between chambers.
 * 
 * Moving between chambers has a small potential barrier
 * to ensure DELIBERATE transitions, not accidental drift.
 */
export function computeTransitionBarrier(
  from: ChamberType,
  to: ChamberType,
  position: ManifoldCoordinate
): number {
  if (from === to) return 0;
  
  // Base transition cost
  const baseCost = 0.1;
  
  // Distance from current position to midpoint between chambers
  const fromCenter = getChamberCenter(from);
  const toCenter = getChamberCenter(to);
  const midpoint = coord(
    (fromCenter.u + toCenter.u) / 2,
    (fromCenter.v + toCenter.v) / 2,
    (fromCenter.w + toCenter.w) / 2,
  );
  
  const distToMidpoint = distance(position, midpoint);
  
  // Barrier is highest at the midpoint between chambers
  const barrierHeight = baseCost * Math.exp(-distToMidpoint * distToMidpoint / 0.05);
  
  return barrierHeight;
}

/**
 * Get the center of a chamber by type.
 */
export function getChamberCenter(chamberType: ChamberType): ManifoldCoordinate {
  switch (chamberType) {
    case 'civic': return CIVIC_CENTER;
    case 'scientific': return SCIENTIFIC_CENTER;
    case 'creative': return CREATIVE_CENTER;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// PROTOCOL ACTIVATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get the active protocols at a position.
 */
export function getActiveProtocols(x: ManifoldCoordinate): string[] {
  const protocols: string[] = [];
  
  const civicDist = distance(x, CIVIC_CENTER);
  const scientificDist = distance(x, SCIENTIFIC_CENTER);
  const creativeDist = distance(x, CREATIVE_CENTER);
  
  // Add protocols based on proximity to each chamber
  if (civicDist < CHAMBER_RADIUS) {
    protocols.push(...CIVIC_PROTOCOLS);
  }
  if (scientificDist < CHAMBER_RADIUS) {
    protocols.push(...SCIENTIFIC_PROTOCOLS);
  }
  if (creativeDist < CHAMBER_RADIUS) {
    protocols.push(...CREATIVE_PROTOCOLS);
  }
  
  return protocols;
}

/**
 * Check if a specific protocol is active at a position.
 */
export function isProtocolActive(
  x: ManifoldCoordinate,
  protocol: CivicProtocol | ScientificProtocol | CreativeProtocol
): boolean {
  return getActiveProtocols(x).includes(protocol);
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  CIVIC_CENTER,
  SCIENTIFIC_CENTER,
  CREATIVE_CENTER,
  CIVIC_PROTOCOLS,
  SCIENTIFIC_PROTOCOLS,
  CREATIVE_PROTOCOLS,
  CHAMBER_MASS,
  CHAMBER_RADIUS,
};
