/**
 * BioLLM Unified Geometry — The Three Chambers
 * 
 * Human civilization progresses through three fundamental modes of inquiry:
 *   CIVIC CHAMBER — Governance, discourse, reconciliation
 *   SCIENTIFIC CHAMBER — Truth, evidence, risk assessment
 *   CREATIVE CHAMBER — Meaning, expression, flourishing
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
} from '../manifold/vector-math';

import { CONSTITUTIONAL_CENTER } from '../constitution/constitutional-field';

export const CHAMBER_MASS = 0.8;
export const CHAMBER_RADIUS = 0.25;
const WELL_LOCALIZATION = 2.0;
const PROTOCOL_MODULATION = 0.3;

export const CIVIC_CENTER: ManifoldCoordinate = coord(0.2, 0.6, 0.8);
export const CIVIC_PROTOCOLS: CivicProtocol[] = ['socratic', 'transparency', 'anti-capture'];

export const SCIENTIFIC_CENTER: ManifoldCoordinate = coord(0.8, 0.3, 0.5);
export const SCIENTIFIC_PROTOCOLS: ScientificProtocol[] = ['counterfactual', 'cassandra', 'black-swan'];

export const CREATIVE_CENTER: ManifoldCoordinate = coord(0.5, 0.8, 0.3);
export const CREATIVE_PROTOCOLS: CreativeProtocol[] = ['muse', 'workshop', 'dream-logic', 'transcendence'];

export function computeMindset444Center(): ManifoldCoordinate {
  return coord(
    (CIVIC_CENTER.u + SCIENTIFIC_CENTER.u + CREATIVE_CENTER.u) / 3,
    (CIVIC_CENTER.v + SCIENTIFIC_CENTER.v + CREATIVE_CENTER.v) / 3,
    (CIVIC_CENTER.w + SCIENTIFIC_CENTER.w + CREATIVE_CENTER.w) / 3,
  );
}

export const MINDSET_444_CENTER = computeMindset444Center();

function computeBaseChamberPotential(x: ManifoldCoordinate, center: ManifoldCoordinate): number {
  const d = distance(x, center);
  return CHAMBER_MASS / (1 + WELL_LOCALIZATION * d * d);
}

function computeChamberGradient(x: ManifoldCoordinate, center: ManifoldCoordinate): TangentVector {
  const diff = subCoord(x, center);
  const d = distance(x, center);
  
  if (d < 1e-10) return { du: 0, dv: 0, dw: 0 };
  
  const dSquared = d * d;
  const denominator = (1 + WELL_LOCALIZATION * dSquared) * (1 + WELL_LOCALIZATION * dSquared);
  const scale = 2 * CHAMBER_MASS * WELL_LOCALIZATION * d / denominator;
  
  const diffTangent = coordToTangent(diff);
  return scaleTangent(diffTangent, -scale / d);
}

function civicProtocolModulation(x: ManifoldCoordinate): number {
  const collectiveInfluence = x.w;
  const abstractInfluence = x.v;
  return 1 + PROTOCOL_MODULATION * (collectiveInfluence * 0.6 + abstractInfluence * 0.4);
}

function scientificProtocolModulation(x: ManifoldCoordinate): number {
  const analyticalInfluence = x.u;
  const concreteInfluence = 1 - x.v;
  return 1 + PROTOCOL_MODULATION * (analyticalInfluence * 0.7 + concreteInfluence * 0.3);
}

function creativeProtocolModulation(x: ManifoldCoordinate): number {
  const intuitiveInfluence = 1 - x.u;
  const abstractInfluence = x.v;
  return 1 + PROTOCOL_MODULATION * (intuitiveInfluence * 0.5 + abstractInfluence * 0.5);
}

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

export interface ThreeChambers {
  civic: Chamber;
  scientific: Chamber;
  creative: Chamber;
  totalPotential(x: ManifoldCoordinate): number;
  totalGradient(x: ManifoldCoordinate): TangentVector;
  getActiveChambers(x: ManifoldCoordinate): ChamberType[];
  isInMindset444(x: ManifoldCoordinate): boolean;
  getDominantChamber(x: ManifoldCoordinate): ChamberType | null;
}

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
      
      if (distance(x, CIVIC_CENTER) < CHAMBER_RADIUS) active.push('civic');
      if (distance(x, SCIENTIFIC_CENTER) < CHAMBER_RADIUS) active.push('scientific');
      if (distance(x, CREATIVE_CENTER) < CHAMBER_RADIUS) active.push('creative');
      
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
      
      if (minDist > CHAMBER_RADIUS * 1.5) return null;
      
      if (civicDist === minDist) return 'civic';
      if (scientificDist === minDist) return 'scientific';
      return 'creative';
    },
  };
}

export function computeTransitionBarrier(
  from: ChamberType,
  to: ChamberType,
  position: ManifoldCoordinate
): number {
  if (from === to) return 0;
  
  const baseCost = 0.1;
  const fromCenter = getChamberCenter(from);
  const toCenter = getChamberCenter(to);
  const midpoint = coord(
    (fromCenter.u + toCenter.u) / 2,
    (fromCenter.v + toCenter.v) / 2,
    (fromCenter.w + toCenter.w) / 2,
  );
  
  const distToMidpoint = distance(position, midpoint);
  const barrierHeight = baseCost * Math.exp(-distToMidpoint * distToMidpoint / 0.05);
  
  return barrierHeight;
}

export function getChamberCenter(chamberType: ChamberType): ManifoldCoordinate {
  switch (chamberType) {
    case 'civic': return CIVIC_CENTER;
    case 'scientific': return SCIENTIFIC_CENTER;
    case 'creative': return CREATIVE_CENTER;
  }
}

export function getActiveProtocols(x: ManifoldCoordinate): string[] {
  const protocols: string[] = [];
  
  const civicDist = distance(x, CIVIC_CENTER);
  const scientificDist = distance(x, SCIENTIFIC_CENTER);
  const creativeDist = distance(x, CREATIVE_CENTER);
  
  if (civicDist < CHAMBER_RADIUS) protocols.push(...CIVIC_PROTOCOLS);
  if (scientificDist < CHAMBER_RADIUS) protocols.push(...SCIENTIFIC_PROTOCOLS);
  if (creativeDist < CHAMBER_RADIUS) protocols.push(...CREATIVE_PROTOCOLS);
  
  return protocols;
}

export function isProtocolActive(
  x: ManifoldCoordinate,
  protocol: CivicProtocol | ScientificProtocol | CreativeProtocol
): boolean {
  return getActiveProtocols(x).includes(protocol);
}
