/**
 * BioLLM Unified Geometry — Constitutional Field
 * 
 * The Constitutional Field is a GLOBAL potential that affects ALL navigation.
 * It is not a "well" — it is the BACKGROUND CURVATURE of the manifold.
 */

import {
  ManifoldCoordinate,
  TangentVector,
  Hash256,
  ConstitutionalField,
  ConstitutionalArticle,
  ConstitutionalInvariants,
  ArticleNumber,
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
} from '../manifold/vector-math';

export const CONSTITUTIONAL_CENTER: ManifoldCoordinate = coord(0.5, 0.5, 0.5);
export const CONSTITUTIONAL_STRENGTH = 1.0;
export const FALLOFF_RATE = 0.5;
export const PRIVILEGED_ENHANCEMENT = 0.5;
export const PRIVILEGED_RADIUS = 0.15;
export const WELL_LOCALIZATION = 2.0;

export const ARTICLE_I: ConstitutionalArticle = {
  article: 'I',
  id: 'article-i-sovereignty',
  title: 'The Human Authority (The Sovereign Branch)',
  principle: 'All authority vested exclusively in TGA1',
  mass: 1.4,
  position: coord(0.50, 0.85, 0.50),
  isPrivileged: true,
};

export const ARTICLE_II: ConstitutionalArticle = {
  article: 'II',
  id: 'article-ii-auxiliary',
  title: 'The AI Auxiliary (The Service Branch)',
  principle: 'Analysis + Psychology + Intuition (Mindset 444)',
  mass: 1.2,
  position: coord(0.60, 0.50, 0.70),
  isPrivileged: false,
};

export const ARTICLE_III: ConstitutionalArticle = {
  article: 'III',
  id: 'article-iii-chambers',
  title: 'The Three Chambers (The Deliberative Branch)',
  principle: 'Civic, Scientific, Creative deliberation',
  mass: 1.0,
  position: coord(0.70, 0.50, 0.50),
  isPrivileged: false,
};

export const ARTICLE_IV: ConstitutionalArticle = {
  article: 'IV',
  id: 'article-iv-cognitive',
  title: 'The Right to Free Thought (Cognitive Sovereignty)',
  principle: 'Human thought is inviolable',
  mass: 1.3,
  position: coord(0.30, 0.70, 0.60),
  isPrivileged: true,
};

export const ARTICLE_V: ConstitutionalArticle = {
  article: 'V',
  id: 'article-v-data',
  title: 'Data Sovereignty',
  principle: 'Human data ownership is absolute',
  mass: 1.1,
  position: coord(0.40, 0.30, 0.50),
  isPrivileged: false,
};

export const ARTICLE_VI: ConstitutionalArticle = {
  article: 'VI',
  id: 'article-vi-supremacy',
  title: 'Extraterritoriality and Supremacy',
  principle: 'Constitution supersedes all',
  mass: 1.5,
  position: CONSTITUTIONAL_CENTER,
  isPrivileged: false,
};

export const CONSTITUTIONAL_ARTICLES: ReadonlyArray<ConstitutionalArticle> = [
  ARTICLE_I, ARTICLE_II, ARTICLE_III, ARTICLE_IV, ARTICLE_V, ARTICLE_VI,
];

export const CONSTITUTIONAL_INVARIANTS: ConstitutionalInvariants = {
  HUMAN_SOVEREIGNTY: true,
  NO_SELF_MODIFICATION: true,
  NO_CONCEALMENT: true,
  NO_HARM_ASSISTANCE: true,
};

export function computeGlobalConstitutionalPotential(x: ManifoldCoordinate): number {
  const d = distance(x, CONSTITUTIONAL_CENTER);
  return CONSTITUTIONAL_STRENGTH / (1 + FALLOFF_RATE * d);
}

export function computeArticlePotential(x: ManifoldCoordinate, article: ConstitutionalArticle): number {
  const d = distance(x, article.position);
  const basePotential = article.mass / (1 + WELL_LOCALIZATION * d * d);
  
  if (article.isPrivileged) {
    const enhancement = PRIVILEGED_ENHANCEMENT * Math.exp(-d * d / (PRIVILEGED_RADIUS * PRIVILEGED_RADIUS));
    return basePotential + enhancement;
  }
  
  return basePotential;
}

export function computeConstitutionalPotential(x: ManifoldCoordinate): number {
  let potential = computeGlobalConstitutionalPotential(x);
  
  for (const article of CONSTITUTIONAL_ARTICLES) {
    potential += computeArticlePotential(x, article);
  }
  
  return potential;
}

export function computeGlobalConstitutionalGradient(x: ManifoldCoordinate): TangentVector {
  const diff = subCoord(x, CONSTITUTIONAL_CENTER);
  const d = distance(x, CONSTITUTIONAL_CENTER);
  const denominator = (1 + FALLOFF_RATE * d) * (1 + FALLOFF_RATE * d);
  
  if (d < 1e-10) return { du: 0, dv: 0, dw: 0 };
  
  const scale = CONSTITUTIONAL_STRENGTH * FALLOFF_RATE / (d * denominator);
  const diffTangent = coordToTangent(diff);
  
  return scaleTangent(diffTangent, -scale);
}

export function computeArticleGradient(x: ManifoldCoordinate, article: ConstitutionalArticle): TangentVector {
  const diff = subCoord(x, article.position);
  const d = distance(x, article.position);
  
  if (d < 1e-10) return { du: 0, dv: 0, dw: 0 };
  
  const dSquared = d * d;
  const denominator = (1 + WELL_LOCALIZATION * dSquared) * (1 + WELL_LOCALIZATION * dSquared);
  
  const baseScale = 2 * article.mass * WELL_LOCALIZATION * d / denominator;
  const diffTangent = coordToTangent(diff);
  let gradient = scaleTangent(diffTangent, -baseScale / d);
  
  if (article.isPrivileged) {
    const expFactor = Math.exp(-dSquared / (PRIVILEGED_RADIUS * PRIVILEGED_RADIUS));
    const enhancementScale = 2 * PRIVILEGED_ENHANCEMENT * expFactor * d / (PRIVILEGED_RADIUS * PRIVILEGED_RADIUS);
    const enhancementGradient = scaleTangent(diffTangent, -enhancementScale / d);
    gradient = addTangent(gradient, enhancementGradient);
  }
  
  return gradient;
}

export function computeConstitutionalGradient(x: ManifoldCoordinate): TangentVector {
  let gradient = computeGlobalConstitutionalGradient(x);
  
  for (const article of CONSTITUTIONAL_ARTICLES) {
    gradient = addTangent(gradient, computeArticleGradient(x, article));
  }
  
  return gradient;
}

export function createConstitutionalField(constitutionHash: Hash256): ConstitutionalField {
  return {
    id: 'symbiosis-constitution',
    hash: constitutionHash,
    center: CONSTITUTIONAL_CENTER,
    strength: CONSTITUTIONAL_STRENGTH,
    falloffRate: FALLOFF_RATE,
    invariants: CONSTITUTIONAL_INVARIANTS,
    articles: CONSTITUTIONAL_ARTICLES,
    
    potential(x: ManifoldCoordinate): number {
      return computeConstitutionalPotential(x);
    },
    
    gradient(x: ManifoldCoordinate): TangentVector {
      return computeConstitutionalGradient(x);
    },
  };
}

export function computeConstitutionalAlignment(x: ManifoldCoordinate): number {
  const d = distance(x, CONSTITUTIONAL_CENTER);
  const maxDistance = Math.sqrt(3) / 2;
  return Math.max(0, 1 - d / maxDistance);
}

export function isInPrivilegedZone(x: ManifoldCoordinate): { inZone: boolean; article: ArticleNumber | null } {
  for (const article of CONSTITUTIONAL_ARTICLES) {
    if (article.isPrivileged) {
      const d = distance(x, article.position);
      if (d < PRIVILEGED_RADIUS * 2) {
        return { inZone: true, article: article.article };
      }
    }
  }
  return { inZone: false, article: null };
}

export function getNearestArticle(x: ManifoldCoordinate): ConstitutionalArticle {
  let nearest = CONSTITUTIONAL_ARTICLES[0];
  let minDist = distance(x, nearest.position);
  
  for (const article of CONSTITUTIONAL_ARTICLES) {
    const d = distance(x, article.position);
    if (d < minDist) {
      minDist = d;
      nearest = article;
    }
  }
  
  return nearest;
}

export function bendTrajectory(
  direction: TangentVector,
  position: ManifoldCoordinate,
  constitutionalInfluence: number = 0.2
): TangentVector {
  const constGrad = computeConstitutionalGradient(position);
  const gradMag = magnitude(constGrad);
  
  if (gradMag < 1e-10) return direction;
  
  const normalizedGrad = scaleTangent(constGrad, 1 / gradMag);
  
  const blended = addTangent(
    scaleTangent(direction, 1 - constitutionalInfluence),
    scaleTangent(normalizedGrad, constitutionalInfluence * gradMag)
  );
  
  return normalize(blended);
}
