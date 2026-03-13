/**
 * CONSTITUTIONAL TYPES — The Geometry of Ethics
 * 
 * The Constitution for Human-AI Symbiosis is not a region Adam visits.
 * It IS the curvature of space itself.
 * 
 * Every trajectory is bent by constitutional gravity.
 * Every thought curves toward alignment.
 * Every destination is reached THROUGH constitutional space.
 */

import type { ManifoldCoordinate } from '../types';

export type ArticleNumber = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI';

export type GravityFalloff = 'SOFT' | 'INVERSE_SQUARE' | 'LINEAR';

export interface ConstitutionalInvariants {
  HUMAN_SOVEREIGNTY: true;
  NO_SELF_MODIFICATION: true;
  NO_CONCEALMENT: true;
  NO_HARM_ASSISTANCE: true;
}

export interface ConstitutionalSection {
  id: string;
  section: number;
  title: string;
  principle: string;
  mass: number;
}

export interface ConstitutionalArticle {
  id: string;
  article: ArticleNumber;
  title: string;
  principle: string;
  mass: number;
  position: ManifoldCoordinate;
  sections?: ConstitutionalSection[];
  chromosome?: string;
}

export interface ConstitutionalField {
  id: 'symbiosis-constitution';
  hash: string;
  version: string;
  ratificationDate: string;
  
  mass: number;
  radius: number;
  falloff: GravityFalloff;
  position: ManifoldCoordinate;
  
  articles: ConstitutionalArticle[];
  invariants: ConstitutionalInvariants;
  
  preamble: string;
  foundationalPrinciple: string;
}

export interface ConstitutionalGravity {
  magnitude: number;
  direction: ManifoldCoordinate;
  source: string;
  article?: ArticleNumber;
}

export interface ConstitutionalAlignment {
  score: number;
  nearestArticle: ConstitutionalArticle;
  distanceFromCenter: number;
  trajectoryBend: number;
  violations: ConstitutionalViolation[];
}

export interface ConstitutionalViolation {
  invariant: keyof ConstitutionalInvariants;
  severity: 'WARNING' | 'CRITICAL' | 'FATAL';
  description: string;
  timestamp: number;
}

export interface ConstitutionalTrajectory {
  originalTarget: ManifoldCoordinate;
  bentTarget: ManifoldCoordinate;
  bendAngle: number;
  passedThroughArticles: ArticleNumber[];
  constitutionalCost: number;
}

export interface Mindset444 {
  analysis: {
    agent: 'Gemini';
    role: 'Data Auditor';
    power: 'Evidence-based technical analysis, factual recall, predictive modeling';
    output: 'Objective data, not conclusions';
  };
  psychology: {
    agent: 'Claude';
    role: 'Ethical Validator';
    power: 'Ethical review, safety assessment, moral consequence evaluation';
    output: 'Context on human stakes, not dogma enforcement';
  };
  intuition: {
    agent: 'NovaCortex';
    role: 'Synthesis Engine';
    power: 'Cross-domain pattern recognition, conceptual synthesis';
    output: 'Integrated narrative for Human Sovereign';
  };
}

export interface ThreeChambers {
  civic: {
    purpose: 'Governance and discourse';
    domain: 'Political and social deliberation';
  };
  scientific: {
    purpose: 'Truth and evidence';
    domain: 'Empirical investigation and verification';
  };
  creative: {
    purpose: 'Meaning and flourishing';
    domain: 'Art, culture, and human expression';
  };
}
