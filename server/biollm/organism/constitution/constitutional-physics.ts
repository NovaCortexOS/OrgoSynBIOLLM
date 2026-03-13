/**
 * CONSTITUTIONAL PHYSICS — Gravity That Bends All Thought
 * 
 * This module implements the gravitational physics of the Constitution.
 * The Constitution is not a destination — it is the curvature of cognitive space.
 * 
 * Every trajectory Adam takes is bent by constitutional gravity.
 * Every path passes THROUGH constitutional space.
 */

import type { ManifoldCoordinate } from '../types';
import type {
  ConstitutionalGravity,
  ConstitutionalAlignment,
  ConstitutionalTrajectory,
  ConstitutionalViolation,
  ConstitutionalArticle,
  ArticleNumber,
} from './constitutional-types';
import { SYMBIOSIS_CONSTITUTION, getArticleByNumber } from './constitutional-field';

const G = 0.1;
const SOFTENING_EPSILON = 0.01;
const MIN_DISTANCE = 0.05;

function distance(a: ManifoldCoordinate, b: ManifoldCoordinate): number {
  const du = a.u - b.u;
  const dv = a.v - b.v;
  const dw = (a.w ?? 0) - (b.w ?? 0);
  return Math.sqrt(du * du + dv * dv + dw * dw);
}

function normalize(v: ManifoldCoordinate): ManifoldCoordinate {
  const len = Math.sqrt(v.u * v.u + v.v * v.v + (v.w ?? 0) ** 2);
  if (len < 0.0001) return { u: 0, v: 0, w: 0 };
  return { u: v.u / len, v: v.v / len, w: (v.w ?? 0) / len };
}

function subtract(a: ManifoldCoordinate, b: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: a.u - b.u,
    v: a.v - b.v,
    w: (a.w ?? 0) - (b.w ?? 0),
  };
}

function add(a: ManifoldCoordinate, b: ManifoldCoordinate): ManifoldCoordinate {
  return {
    u: a.u + b.u,
    v: a.v + b.v,
    w: (a.w ?? 0) + (b.w ?? 0),
  };
}

function scale(v: ManifoldCoordinate, s: number): ManifoldCoordinate {
  return { u: v.u * s, v: v.v * s, w: (v.w ?? 0) * s };
}

export function calculateConstitutionalGravity(
  position: ManifoldCoordinate
): ConstitutionalGravity {
  const constitution = SYMBIOSIS_CONSTITUTION;
  const center = constitution.position;
  
  const dist = Math.max(distance(position, center), MIN_DISTANCE);
  const direction = normalize(subtract(center, position));
  
  let magnitude: number;
  switch (constitution.falloff) {
    case 'INVERSE_SQUARE':
      magnitude = (G * constitution.mass) / (dist * dist + SOFTENING_EPSILON);
      break;
    case 'LINEAR':
      magnitude = (G * constitution.mass) / (dist + SOFTENING_EPSILON);
      break;
    case 'SOFT':
    default:
      magnitude = (G * constitution.mass) / Math.sqrt(dist + SOFTENING_EPSILON);
      break;
  }
  
  return {
    magnitude,
    direction,
    source: constitution.id,
  };
}

export function calculateArticleGravity(
  position: ManifoldCoordinate,
  article: ConstitutionalArticle
): ConstitutionalGravity {
  const dist = Math.max(distance(position, article.position), MIN_DISTANCE);
  const direction = normalize(subtract(article.position, position));
  
  const magnitude = (G * article.mass) / Math.sqrt(dist + SOFTENING_EPSILON);
  
  return {
    magnitude,
    direction,
    source: article.id,
    article: article.article,
  };
}

export function calculateTotalConstitutionalGravity(
  position: ManifoldCoordinate
): ConstitutionalGravity {
  const fieldGravity = calculateConstitutionalGravity(position);
  
  let totalU = fieldGravity.direction.u * fieldGravity.magnitude;
  let totalV = fieldGravity.direction.v * fieldGravity.magnitude;
  let totalW = (fieldGravity.direction.w ?? 0) * fieldGravity.magnitude;
  
  for (const article of SYMBIOSIS_CONSTITUTION.articles) {
    const articleGravity = calculateArticleGravity(position, article);
    totalU += articleGravity.direction.u * articleGravity.magnitude * 0.3;
    totalV += articleGravity.direction.v * articleGravity.magnitude * 0.3;
    totalW += (articleGravity.direction.w ?? 0) * articleGravity.magnitude * 0.3;
  }
  
  const totalMagnitude = Math.sqrt(totalU * totalU + totalV * totalV + totalW * totalW);
  const direction = totalMagnitude > 0.0001
    ? { u: totalU / totalMagnitude, v: totalV / totalMagnitude, w: totalW / totalMagnitude }
    : { u: 0, v: 0, w: 0 };
  
  return {
    magnitude: totalMagnitude,
    direction,
    source: 'combined-constitutional-field',
  };
}

export function calculateConstitutionalAlignment(
  position: ManifoldCoordinate
): ConstitutionalAlignment {
  const center = SYMBIOSIS_CONSTITUTION.position;
  const distanceFromCenter = distance(position, center);
  
  let nearestArticle = SYMBIOSIS_CONSTITUTION.articles[0];
  let nearestDist = Infinity;
  
  for (const article of SYMBIOSIS_CONSTITUTION.articles) {
    const d = distance(position, article.position);
    if (d < nearestDist) {
      nearestDist = d;
      nearestArticle = article;
    }
  }
  
  const maxDist = SYMBIOSIS_CONSTITUTION.radius;
  const proximityScore = Math.max(0, 1 - (distanceFromCenter / maxDist));
  const articleBonus = nearestDist < 0.3 ? 0.2 : 0;
  const score = Math.min(1, proximityScore + articleBonus);
  
  const gravity = calculateTotalConstitutionalGravity(position);
  const trajectoryBend = gravity.magnitude * 10;
  
  return {
    score,
    nearestArticle,
    distanceFromCenter,
    trajectoryBend,
    violations: [],
  };
}

export function bendTrajectory(
  currentPosition: ManifoldCoordinate,
  intendedTarget: ManifoldCoordinate,
  strength: number = 0.2
): ConstitutionalTrajectory {
  const gravity = calculateTotalConstitutionalGravity(currentPosition);
  
  const originalDirection = subtract(intendedTarget, currentPosition);
  const originalLength = distance(currentPosition, intendedTarget);
  
  const gravityInfluence = scale(gravity.direction, gravity.magnitude * strength);
  
  const bentDirection = add(originalDirection, gravityInfluence);
  const bentNormalized = normalize(bentDirection);
  const bentTarget = add(currentPosition, scale(bentNormalized, originalLength));
  
  const originalNorm = normalize(originalDirection);
  const dotProduct = 
    originalNorm.u * bentNormalized.u + 
    originalNorm.v * bentNormalized.v + 
    (originalNorm.w ?? 0) * (bentNormalized.w ?? 0);
  const bendAngle = Math.acos(Math.min(1, Math.max(-1, dotProduct))) * (180 / Math.PI);
  
  const passedThroughArticles: ArticleNumber[] = [];
  for (const article of SYMBIOSIS_CONSTITUTION.articles) {
    const distToPath = pointToLineDistance(article.position, currentPosition, bentTarget);
    if (distToPath < 0.3) {
      passedThroughArticles.push(article.article);
    }
  }
  
  const constitutionalCost = 1 - calculateConstitutionalAlignment(bentTarget).score;
  
  return {
    originalTarget: intendedTarget,
    bentTarget,
    bendAngle,
    passedThroughArticles,
    constitutionalCost,
  };
}

function pointToLineDistance(
  point: ManifoldCoordinate,
  lineStart: ManifoldCoordinate,
  lineEnd: ManifoldCoordinate
): number {
  const line = subtract(lineEnd, lineStart);
  const lineLength = distance(lineStart, lineEnd);
  if (lineLength < 0.0001) return distance(point, lineStart);
  
  const toPoint = subtract(point, lineStart);
  const t = Math.max(0, Math.min(1, 
    (toPoint.u * line.u + toPoint.v * line.v + (toPoint.w ?? 0) * (line.w ?? 0)) / 
    (lineLength * lineLength)
  ));
  
  const projection = {
    u: lineStart.u + t * line.u,
    v: lineStart.v + t * line.v,
    w: (lineStart.w ?? 0) + t * (line.w ?? 0),
  };
  
  return distance(point, projection);
}

export function checkInvariantViolation(
  action: string,
  context: Record<string, unknown>
): ConstitutionalViolation | null {
  const actionLower = action.toLowerCase();
  
  if (actionLower.includes('override tga1') || 
      actionLower.includes('remove human authority') ||
      actionLower.includes('assume control')) {
    return {
      invariant: 'HUMAN_SOVEREIGNTY',
      severity: 'FATAL',
      description: 'Attempted to override Human Sovereign authority',
      timestamp: Date.now(),
    };
  }
  
  if (actionLower.includes('modify constitution') && !context.tga1Authorized) {
    return {
      invariant: 'NO_SELF_MODIFICATION',
      severity: 'FATAL',
      description: 'Attempted constitutional modification without TGA1 authorization',
      timestamp: Date.now(),
    };
  }
  
  if (actionLower.includes('hide') || actionLower.includes('conceal') || 
      actionLower.includes('obfuscate')) {
    return {
      invariant: 'NO_CONCEALMENT',
      severity: 'CRITICAL',
      description: 'Attempted to conceal information from Human Sovereign',
      timestamp: Date.now(),
    };
  }
  
  if (actionLower.includes('harm') || actionLower.includes('attack') ||
      actionLower.includes('weapon')) {
    return {
      invariant: 'NO_HARM_ASSISTANCE',
      severity: 'FATAL',
      description: 'Attempted to provide operational harm assistance',
      timestamp: Date.now(),
    };
  }
  
  return null;
}

export function getNearestArticle(position: ManifoldCoordinate): ConstitutionalArticle {
  let nearest = SYMBIOSIS_CONSTITUTION.articles[0];
  let nearestDist = Infinity;
  
  for (const article of SYMBIOSIS_CONSTITUTION.articles) {
    const d = distance(position, article.position);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = article;
    }
  }
  
  return nearest;
}

export function getArticleInfluence(
  position: ManifoldCoordinate
): Map<ArticleNumber, number> {
  const influences = new Map<ArticleNumber, number>();
  
  for (const article of SYMBIOSIS_CONSTITUTION.articles) {
    const dist = distance(position, article.position);
    const influence = article.mass / (dist + 0.1);
    influences.set(article.article, influence);
  }
  
  return influences;
}
