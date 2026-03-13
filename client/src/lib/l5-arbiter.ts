/**
 * L5 Arbiter - Client-side enforcement of L5 specification rules
 * 
 * This module ensures the UI refuses to display crystallized output unless
 * the query was legitimately entitled to crystallize. It enforces fail-closed
 * behavior on the frontend.
 */

export interface QueryResult {
  query: string;
  crystallizedOutput?: string | null;
  winningTower?: string | null;
  towersAligned: number;
  towerCount: number;
  snrMinimum?: number;
  phaseLockThreshold?: number;
  basinsLoaded?: boolean;
  atpCost?: number;
  decodeEvidence?: {
    cubeDistance: number;
    expressionRate: number;
    alignedCount: number;
    totalChars: number;
  };
  queryIntent?: string;
  topKTowers?: Array<{
    towerId: string;
    alignment: number;
    similarity: number;
    distance: number;
  }>;
  normalizedVariants?: string[];
  fallbackUsed?: boolean;
  fallbackReason?: string;
  // L5 FAIL-CLOSED: Backend-provided routing status for frontend enforcement
  routingStatus?: 'MATCH' | 'NO_MATCH' | 'PHATIC' | 'IDENTITY';
}

export interface EntitlementResult {
  entitled: boolean;
  reason: string;
  displayMode: 'CRYSTALLIZED' | 'NO_MATCH' | 'IDENTITY' | 'MEDITATION';
  suggestions?: string[];
}

const IDENTITY_ALLOWLIST = ['IDENTITY_BASIN', 'IDENTITY_ROUTE'];

export function checkCrystallizationEntitlement(result: QueryResult): EntitlementResult {
  if (!result) {
    return {
      entitled: false,
      reason: 'No result provided',
      displayMode: 'NO_MATCH',
    };
  }

  // L5 FAIL-CLOSED: Use backend routingStatus as primary source of truth
  // This ensures frontend enforcement matches backend routing decisions
  if (result.routingStatus) {
    switch (result.routingStatus) {
      case 'IDENTITY':
        return {
          entitled: true,
          reason: 'Identity routing - system identity response',
          displayMode: 'IDENTITY',
        };
      case 'PHATIC':
        return {
          entitled: true,
          reason: 'Phatic routing - conversational response',
          displayMode: 'CRYSTALLIZED',
        };
      case 'NO_MATCH':
        return {
          entitled: false,
          reason: 'NO_MATCH: Backend fail-closed routing',
          displayMode: 'NO_MATCH',
          suggestions: generateNormalizedSuggestions(result.query),
        };
      case 'MATCH':
        if (!result.crystallizedOutput) {
          return {
            entitled: false,
            reason: 'MATCH status but no crystallized output',
            displayMode: 'NO_MATCH',
          };
        }
        return {
          entitled: true,
          reason: 'Query matched and entitled to crystallization',
          displayMode: 'CRYSTALLIZED',
        };
    }
  }

  // Fallback to legacy checks if routingStatus not provided
  const intent = result.queryIntent?.toUpperCase();

  if (intent === 'IDENTITY') {
    const isIdentityWinner = IDENTITY_ALLOWLIST.includes(result.winningTower || '');
    if (isIdentityWinner && result.crystallizedOutput) {
      return {
        entitled: true,
        reason: 'Identity intent with entitled tower',
        displayMode: 'IDENTITY',
      };
    }
    if (!isIdentityWinner) {
      return {
        entitled: false,
        reason: 'Identity query routed to non-identity tower',
        displayMode: 'NO_MATCH',
        suggestions: generateNormalizedSuggestions(result.query),
      };
    }
  }

  if (intent === 'MEDITATION') {
    return {
      entitled: true,
      reason: 'Explicit meditation intent allows COGITO_ROOT',
      displayMode: 'MEDITATION',
    };
  }

  if (result.towersAligned === 0) {
    return {
      entitled: false,
      reason: 'ALIGNMENT_ZERO: No towers aligned to query',
      displayMode: 'NO_MATCH',
      suggestions: generateNormalizedSuggestions(result.query),
    };
  }

  if (result.winningTower === 'COGITO_ROOT' && intent !== 'MEDITATION') {
    return {
      entitled: false,
      reason: 'COGITO_ROOT fallback without meditation intent',
      displayMode: 'NO_MATCH',
      suggestions: generateNormalizedSuggestions(result.query),
    };
  }

  if (result.fallbackUsed) {
    return {
      entitled: false,
      reason: result.fallbackReason || 'Fallback routing used',
      displayMode: 'NO_MATCH',
      suggestions: generateNormalizedSuggestions(result.query),
    };
  }

  if (!result.crystallizedOutput) {
    return {
      entitled: false,
      reason: 'No crystallized output produced',
      displayMode: 'NO_MATCH',
    };
  }

  return {
    entitled: true,
    reason: 'Query entitled to crystallization',
    displayMode: 'CRYSTALLIZED',
  };
}

function generateNormalizedSuggestions(query: string): string[] {
  if (!query) return [];
  
  const suggestions: string[] = [];
  const normalized = query.toLowerCase().trim();
  
  const cleaned = normalized
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  
  if (cleaned !== normalized) {
    suggestions.push(cleaned);
  }
  
  const words = cleaned.split(' ').filter(w => w.length > 2);
  if (words.length > 0 && words.length < 5) {
    suggestions.push(`what is ${words.join(' ')}`);
  }
  
  if (normalized.includes('your') && normalized.includes('name')) {
    suggestions.push('what is your name');
  }
  
  return [...new Set(suggestions)];
}

export interface TrainingStopLossResult {
  shouldStop: boolean;
  reason: string;
  severity: 'info' | 'warning' | 'critical';
  requiresTGA1Override: boolean;
}

export function checkTrainingStopLoss(params: {
  totalSessions: number;
  collapsedSessions: number;
  resonantSessions: number;
  coherenceGain: number;
  energySpent: number;
  energyThreshold?: number;
  windowSize?: number;
}): TrainingStopLossResult {
  const {
    totalSessions,
    collapsedSessions,
    resonantSessions,
    coherenceGain,
    energySpent,
    energyThreshold = 100,
    windowSize = 10,
  } = params;

  if (totalSessions < windowSize) {
    return {
      shouldStop: false,
      reason: 'Insufficient data for stop-loss evaluation',
      severity: 'info',
      requiresTGA1Override: false,
    };
  }

  const collapseRate = totalSessions > 0 ? collapsedSessions / totalSessions : 0;

  if (collapseRate > 0.8 && coherenceGain <= 0) {
    return {
      shouldStop: true,
      reason: `Training ineffective: ${(collapseRate * 100).toFixed(0)}% collapse rate with zero coherence gain`,
      severity: 'critical',
      requiresTGA1Override: true,
    };
  }

  if (energySpent > energyThreshold && coherenceGain <= 0) {
    return {
      shouldStop: true,
      reason: `Energy cap exceeded: ${energySpent.toFixed(1)} spent with no coherence gain`,
      severity: 'critical',
      requiresTGA1Override: true,
    };
  }

  if (collapseRate > 0.6 && coherenceGain <= 0.01) {
    return {
      shouldStop: false,
      reason: `High collapse rate (${(collapseRate * 100).toFixed(0)}%) with minimal gain`,
      severity: 'warning',
      requiresTGA1Override: false,
    };
  }

  return {
    shouldStop: false,
    reason: 'Training within acceptable parameters',
    severity: 'info',
    requiresTGA1Override: false,
  };
}

export function clampATP(atp: number): number {
  return Math.max(0, atp);
}
