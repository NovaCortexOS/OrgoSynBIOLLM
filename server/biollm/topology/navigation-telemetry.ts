/**
 * NAVIGATION TELEMETRY - Step 4
 * 
 * Comprehensive logging and statistics for soft navigation queries.
 * Tracks query patterns, entropy distributions, and neighbor contributions.
 */

export interface NavigationLogEntry {
  timestamp: number;
  query: string;
  centerAddress: string;
  centerU: number;
  centerV: number;
  centerProbability: number;
  entropy: number;
  neighborCount: number;
  neighborsWithContent: number;
  hasSignificantNeighbors: boolean;  // any neighbor > 0.10 probability
  topAddresses: Array<{ address: string; probability: number }>;
}

export interface NavigationStats {
  totalQueries: number;
  avgEntropy: number;
  avgNeighborsWithContent: number;
  neighborContributionRate: number;  // % of queries where any neighbor > 0.10
  significantNeighborQueries: number;
  recentQueries: NavigationLogEntry[];
}

const MAX_LOG_SIZE = 100;
const RECENT_LIMIT = 10;

class NavigationTelemetry {
  private logs: NavigationLogEntry[] = [];
  
  log(entry: Omit<NavigationLogEntry, 'timestamp'>): void {
    const fullEntry: NavigationLogEntry = {
      ...entry,
      timestamp: Date.now()
    };
    
    this.logs.push(fullEntry);
    
    // Trim to max size
    if (this.logs.length > MAX_LOG_SIZE) {
      this.logs = this.logs.slice(-MAX_LOG_SIZE);
    }
  }
  
  getStats(): NavigationStats {
    if (this.logs.length === 0) {
      return {
        totalQueries: 0,
        avgEntropy: 0,
        avgNeighborsWithContent: 0,
        neighborContributionRate: 0,
        significantNeighborQueries: 0,
        recentQueries: []
      };
    }
    
    const totalQueries = this.logs.length;
    const avgEntropy = this.logs.reduce((sum, e) => sum + e.entropy, 0) / totalQueries;
    const avgNeighborsWithContent = this.logs.reduce((sum, e) => sum + e.neighborsWithContent, 0) / totalQueries;
    const significantNeighborQueries = this.logs.filter(e => e.hasSignificantNeighbors).length;
    const neighborContributionRate = (significantNeighborQueries / totalQueries) * 100;
    
    // Get recent queries (last 10)
    const recentQueries = this.logs.slice(-RECENT_LIMIT).reverse();
    
    return {
      totalQueries,
      avgEntropy,
      avgNeighborsWithContent,
      neighborContributionRate,
      significantNeighborQueries,
      recentQueries
    };
  }
  
  clear(): void {
    this.logs = [];
  }
  
  getLogCount(): number {
    return this.logs.length;
  }
}

// Singleton instance
export const navigationTelemetry = new NavigationTelemetry();

/**
 * Log a navigation query result.
 */
export function logNavigation(
  query: string,
  centerAddress: string,
  centerU: number,
  centerV: number,
  centerProbability: number,
  entropy: number,
  neighborContributions: Array<{ address: string; probability: number; hasContent: boolean }>
): void {
  const neighborsWithContent = neighborContributions.filter(n => n.hasContent).length;
  const hasSignificantNeighbors = neighborContributions.some(n => n.probability > 0.10);
  const topAddresses = neighborContributions.slice(0, 3).map(n => ({
    address: n.address,
    probability: n.probability
  }));
  
  navigationTelemetry.log({
    query,
    centerAddress,
    centerU,
    centerV,
    centerProbability,
    entropy,
    neighborCount: neighborContributions.length,
    neighborsWithContent,
    hasSignificantNeighbors,
    topAddresses
  });
}

/**
 * Get navigation statistics.
 */
export function getNavigationStats(): NavigationStats {
  return navigationTelemetry.getStats();
}
