/**
 * L5 ORBITAL DIAGNOSTICS - Phase 0 Forensic Instrumentation
 * 
 * Provides diagnostic functions for detecting semantic singularities (black holes)
 * and decomposing tower selection scores.
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026
 */

export interface TowerScoreDecomposition {
  towerId: string;
  coordinate: { u: number; v: number; w: number };
  distanceTerm: number;      // Distance-based score component
  alignmentTerm: number;     // Semantic alignment component  
  massTerm: number;          // Basin mass influence (future: from fatigue)
  fatigueTerm: number;       // Neural fatigue penalty (Phase 2)
  totalScore: number;        // Final combined score
  isLocked: boolean;
}

export interface QueryDiagnostics {
  query: string;
  queryHash: number;
  baseCoord: { u: number; v: number; w: number };
  topK: TowerScoreDecomposition[];
  winner: string | null;
  runnerUp: string | null;
  margin: number;
  uniquenessScore: number;   // How distinct is this query position?
  timestamp: number;
}

export interface DiversityMetrics {
  uniqueTowers: number;        // Distinct winners in window
  monopolyRate: number;        // Top tower win percentage
  coordinateVariance: number;  // Std dev of landing coordinates
  dominantTower: string | null;
  isBlackHole: boolean;
}

const RECENT_WINNERS_WINDOW = 50;
const BLACK_HOLE_THRESHOLD = 0.80;  // 80% monopoly = black hole

class OrbitalDiagnostics {
  private recentWinners: string[] = [];
  private recentCoordinates: Array<{ u: number; v: number; w: number }> = [];
  private queryHistory: QueryDiagnostics[] = [];
  private lastBlackHoleAlert: number = 0;
  
  /**
   * Record a query result for diagnostics
   */
  recordQueryResult(
    query: string,
    queryPosition: { u: number; v: number; w: number },
    winnerId: string | null,
    topK: TowerScoreDecomposition[]
  ): QueryDiagnostics {
    const hash = this.hashString(query);
    const runnerUp = topK.length > 1 ? topK[1]?.towerId : null;
    const margin = topK.length > 1 
      ? (topK[0]?.totalScore || 0) - (topK[1]?.totalScore || 0)
      : 1.0;
    
    const uniquenessScore = this.calculateUniqueness(queryPosition);
    
    const diagnostics: QueryDiagnostics = {
      query: query.slice(0, 50),
      queryHash: hash,
      baseCoord: queryPosition,
      topK: topK.slice(0, 5),
      winner: winnerId,
      runnerUp,
      margin,
      uniquenessScore,
      timestamp: Date.now(),
    };
    
    if (winnerId) {
      this.recentWinners.push(winnerId);
      this.recentCoordinates.push(queryPosition);
      
      if (this.recentWinners.length > RECENT_WINNERS_WINDOW) {
        this.recentWinners.shift();
        this.recentCoordinates.shift();
      }
    }
    
    this.queryHistory.push(diagnostics);
    if (this.queryHistory.length > 100) {
      this.queryHistory.shift();
    }
    
    const diversity = this.getDiversityMetrics();
    if (diversity.isBlackHole && Date.now() - this.lastBlackHoleAlert > 60000) {
      console.warn('[ORBITAL] BLACK HOLE DETECTED:', {
        dominantTower: diversity.dominantTower,
        monopolyRate: `${(diversity.monopolyRate * 100).toFixed(1)}%`,
        uniqueTowers: diversity.uniqueTowers,
      });
      this.lastBlackHoleAlert = Date.now();
    }
    
    return diagnostics;
  }
  
  /**
   * Detect if a semantic black hole exists
   * A black hole is when one tower monopolizes >80% of queries
   */
  detectBlackHole(threshold = BLACK_HOLE_THRESHOLD): boolean {
    if (this.recentWinners.length < 10) return false;
    
    const counts = new Map<string, number>();
    for (const w of this.recentWinners) {
      counts.set(w, (counts.get(w) || 0) + 1);
    }
    
    const maxRate = Math.max(...counts.values()) / this.recentWinners.length;
    return maxRate > threshold;
  }
  
  /**
   * Get diversity metrics for the recent query window
   */
  getDiversityMetrics(): DiversityMetrics {
    if (this.recentWinners.length === 0) {
      return {
        uniqueTowers: 0,
        monopolyRate: 0,
        coordinateVariance: 0,
        dominantTower: null,
        isBlackHole: false,
      };
    }
    
    const counts = new Map<string, number>();
    for (const w of this.recentWinners) {
      counts.set(w, (counts.get(w) || 0) + 1);
    }
    
    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const dominantTower = sorted[0]?.[0] || null;
    const monopolyRate = sorted[0] ? sorted[0][1] / this.recentWinners.length : 0;
    
    const variance = this.calculateCoordinateVariance();
    
    return {
      uniqueTowers: counts.size,
      monopolyRate,
      coordinateVariance: variance,
      dominantTower,
      isBlackHole: this.detectBlackHole(),
    };
  }
  
  /**
   * Get score decomposition for logging
   */
  getLastDiagnostics(): QueryDiagnostics | null {
    return this.queryHistory[this.queryHistory.length - 1] || null;
  }
  
  /**
   * Get recent query history
   */
  getQueryHistory(limit = 10): QueryDiagnostics[] {
    return this.queryHistory.slice(-limit);
  }
  
  /**
   * Calculate how unique a query position is (distance from recent positions)
   */
  private calculateUniqueness(pos: { u: number; v: number; w: number }): number {
    if (this.recentCoordinates.length === 0) return 1.0;
    
    let totalDistance = 0;
    for (const recent of this.recentCoordinates.slice(-10)) {
      const d = Math.sqrt(
        Math.pow(pos.u - recent.u, 2) +
        Math.pow(pos.v - recent.v, 2) +
        Math.pow(pos.w - recent.w, 2)
      );
      totalDistance += d;
    }
    
    const avgDistance = totalDistance / Math.min(10, this.recentCoordinates.length);
    const maxDistance = Math.sqrt(3 * 255 * 255);
    return avgDistance / maxDistance;
  }
  
  /**
   * Calculate variance of recent coordinate landings
   */
  private calculateCoordinateVariance(): number {
    if (this.recentCoordinates.length < 2) return 0;
    
    const n = this.recentCoordinates.length;
    const meanU = this.recentCoordinates.reduce((s, c) => s + c.u, 0) / n;
    const meanV = this.recentCoordinates.reduce((s, c) => s + c.v, 0) / n;
    const meanW = this.recentCoordinates.reduce((s, c) => s + c.w, 0) / n;
    
    let variance = 0;
    for (const c of this.recentCoordinates) {
      variance += Math.pow(c.u - meanU, 2);
      variance += Math.pow(c.v - meanV, 2);
      variance += Math.pow(c.w - meanW, 2);
    }
    
    return variance / n;
  }
  
  /**
   * Simple string hash
   */
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }
  
  /**
   * Reset diagnostics (for testing)
   */
  reset(): void {
    this.recentWinners = [];
    this.recentCoordinates = [];
    this.queryHistory = [];
    this.lastBlackHoleAlert = 0;
  }
  
  /**
   * Export state for WORM logging
   */
  export(): {
    recentWinners: string[];
    diversity: DiversityMetrics;
    lastQueries: QueryDiagnostics[];
  } {
    return {
      recentWinners: [...this.recentWinners],
      diversity: this.getDiversityMetrics(),
      lastQueries: this.queryHistory.slice(-5),
    };
  }
}

export const orbitalDiagnostics = new OrbitalDiagnostics();

/**
 * Build score decomposition from tower data
 * Used for forensic logging during tower selection
 */
export function buildScoreDecomposition(
  tower: {
    id: string;
    coordinate: { u: number; v: number; w: number };
    semanticAlignment: number;
    phaseCoherence: number;
    basinDepth: number;
    isLocked: boolean;
  },
  queryPosition: { u: number; v: number; w: number },
  fatigueFactor: number = 0
): TowerScoreDecomposition {
  const distance = Math.sqrt(
    Math.pow(tower.coordinate.u - queryPosition.u, 2) +
    Math.pow(tower.coordinate.v - queryPosition.v, 2) +
    Math.pow(tower.coordinate.w - queryPosition.w, 2)
  );
  const maxDistance = Math.sqrt(3 * 255 * 255);
  const distanceTerm = 1 - (distance / maxDistance);
  
  const alignmentTerm = tower.semanticAlignment;
  
  // L5 Phase 2: Apply fatigue to mass term using LTD formula
  // effectiveMass = baseMass / (1 + τ × recentHits)
  // fatigueFactor is 1 - (1 / (1 + τ × recentHits)) = reduction ratio
  const baseMassTerm = tower.basinDepth > 0 ? 0.1 * tower.basinDepth : 0;
  const massTerm = baseMassTerm * (1 - fatigueFactor);  // Reduced by fatigue
  const fatigueTerm = baseMassTerm * fatigueFactor;     // Amount subtracted
  
  const totalScore = alignmentTerm + massTerm;
  
  return {
    towerId: tower.id,
    coordinate: tower.coordinate,
    distanceTerm,
    alignmentTerm,
    massTerm,
    fatigueTerm,
    totalScore,
    isLocked: tower.isLocked,
  };
}

/**
 * Log detailed score decomposition for Phase 0 forensics
 */
export function logScoreDecomposition(
  query: string,
  queryPosition: { u: number; v: number; w: number },
  topK: TowerScoreDecomposition[],
  winner: string | null
): void {
  if (process.env.ORBITAL_DEBUG === 'true') {
    console.log('[ORBITAL P0] Score Decomposition:', {
      query: query.slice(0, 30),
      queryPosition,
      topK: topK.slice(0, 5).map(t => ({
        id: t.towerId,
        align: t.alignmentTerm.toFixed(4),
        mass: t.massTerm.toFixed(4),
        total: t.totalScore.toFixed(4),
        locked: t.isLocked,
      })),
      winner,
      margin: topK.length > 1 
        ? (topK[0].totalScore - topK[1].totalScore).toFixed(4)
        : 'N/A',
    });
  }
}
