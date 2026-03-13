/**
 * NEAR-MISS WITNESS - Task C1
 * ============================
 * 
 * Tracks queries that fail to match a basin (near-misses).
 * Implements session tracking with distinctSessions counter for L5 learning loop.
 * 
 * L5 COMPLIANT: Observer-only, no actuation, deterministic outputs, WORM-logged.
 * 
 * INVARIANTS:
 * - Pure observation: no basin creation (that requires TGA1 approval)
 * - Session tracking via sessionId and sessionHash
 * - Deterministic aggregation
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026 - L5 Gap Resolution v2.1
 */

import type { BabelCoordinate } from '../cube/semantic-tower-grid';

export interface NearMissRecord {
  queryHash: number;
  normalizedQuery: string;
  semanticPosition: BabelCoordinate;
  nearestBasinId: string | null;
  nearestBasinDistance: number;
  confidence: number;
  sessionId: string;
  sessionHash: string;
  timestamp: number;
  tick: number;
}

export interface NearMissCluster {
  centroid: BabelCoordinate;
  queries: NearMissRecord[];
  missCount: number;
  uniqueQueries: number;
  distinctSessions: number;
  firstSeen: number;
  lastSeen: number;
  temporalSpan: number;
  potentiationScore: number;
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  return Math.sqrt(
    Math.pow(a.u - b.u, 2) +
    Math.pow(a.v - b.v, 2) +
    Math.pow(a.w - b.w, 2)
  );
}

function computeCentroid(records: NearMissRecord[]): BabelCoordinate {
  if (records.length === 0) {
    return { u: 128, v: 128, w: 128 };
  }
  
  const sum = records.reduce(
    (acc, r) => ({
      u: acc.u + r.semanticPosition.u,
      v: acc.v + r.semanticPosition.v,
      w: acc.w + r.semanticPosition.w,
    }),
    { u: 0, v: 0, w: 0 }
  );
  
  return {
    u: sum.u / records.length,
    v: sum.v / records.length,
    w: sum.w / records.length,
  };
}

const CLUSTER_RADIUS = 30;

export class NearMissWitness {
  private records: NearMissRecord[] = [];
  private clusters: Map<string, NearMissCluster> = new Map();
  private currentSessionId: string = '';
  private currentSessionHash: string = '';

  setSession(sessionId: string, sessionHash: string): void {
    this.currentSessionId = sessionId;
    this.currentSessionHash = sessionHash;
  }

  recordMiss(
    normalizedQuery: string,
    semanticPosition: BabelCoordinate,
    nearestBasinId: string | null,
    nearestBasinDistance: number,
    confidence: number,
    tick: number
  ): NearMissRecord {
    const timestamp = Date.now();
    const queryHash = hashString(normalizedQuery);
    
    const record: NearMissRecord = {
      queryHash,
      normalizedQuery,
      semanticPosition,
      nearestBasinId,
      nearestBasinDistance,
      confidence,
      sessionId: this.currentSessionId,
      sessionHash: this.currentSessionHash,
      timestamp,
      tick,
    };
    
    this.records.push(record);
    this.updateClusters(record);
    
    return record;
  }

  private updateClusters(record: NearMissRecord): void {
    let foundCluster: NearMissCluster | null = null;
    let foundKey: string | null = null;
    
    for (const [key, cluster] of this.clusters) {
      const distance = babelDistance(cluster.centroid, record.semanticPosition);
      if (distance < CLUSTER_RADIUS) {
        foundCluster = cluster;
        foundKey = key;
        break;
      }
    }
    
    if (foundCluster && foundKey) {
      foundCluster.queries.push(record);
      foundCluster.missCount++;
      foundCluster.lastSeen = record.timestamp;
      foundCluster.temporalSpan = foundCluster.lastSeen - foundCluster.firstSeen;
      
      const uniqueHashes = new Set(foundCluster.queries.map(q => q.queryHash));
      foundCluster.uniqueQueries = uniqueHashes.size;
      
      const uniqueSessions = new Set(foundCluster.queries.map(q => q.sessionId));
      foundCluster.distinctSessions = uniqueSessions.size;
      
      foundCluster.centroid = computeCentroid(foundCluster.queries);
      foundCluster.potentiationScore = this.computePotentiationScore(foundCluster);
    } else {
      const key = `cluster_${record.timestamp}_${record.queryHash}`;
      const newCluster: NearMissCluster = {
        centroid: record.semanticPosition,
        queries: [record],
        missCount: 1,
        uniqueQueries: 1,
        distinctSessions: 1,
        firstSeen: record.timestamp,
        lastSeen: record.timestamp,
        temporalSpan: 0,
        potentiationScore: 0,
      };
      this.clusters.set(key, newCluster);
    }
  }

  private computePotentiationScore(cluster: NearMissCluster): number {
    const missWeight = Math.min(cluster.missCount / 10, 1.0);
    const uniqueWeight = Math.min(cluster.uniqueQueries / 5, 1.0);
    const temporalWeight = Math.min(cluster.temporalSpan / (5 * 60 * 1000), 1.0);
    const sessionWeight = Math.min(cluster.distinctSessions / 2, 1.0);
    
    return (missWeight * 0.3) + (uniqueWeight * 0.3) + (temporalWeight * 0.2) + (sessionWeight * 0.2);
  }

  getClusters(): NearMissCluster[] {
    return Array.from(this.clusters.values());
  }

  getPotentiationCandidates(threshold: number = 0.8): NearMissCluster[] {
    return this.getClusters()
      .filter(c => c.potentiationScore >= threshold)
      .sort((a, b) => b.potentiationScore - a.potentiationScore);
  }

  getClusterMeetingThresholds(): NearMissCluster[] {
    return this.getClusters().filter(cluster =>
      cluster.missCount >= 10 &&
      cluster.uniqueQueries >= 5 &&
      cluster.temporalSpan >= 5 * 60 * 1000 &&
      cluster.distinctSessions >= 2
    );
  }

  getRecentMisses(limit: number = 10): NearMissRecord[] {
    return this.records.slice(-limit);
  }

  /**
   * Get recent clusters sorted by last seen time.
   * CRITICAL FIX: This method was missing, breaking /api/introspection/l5-observers
   */
  getRecentClusters(limit: number = 10): NearMissCluster[] {
    return Array.from(this.clusters.values())
      .sort((a, b) => b.lastSeen - a.lastSeen)
      .slice(0, limit);
  }

  getStats(): {
    totalMisses: number;
    clusterCount: number;
    potentiationCandidates: number;
    averageDistance: number;
  } {
    const avgDistance = this.records.length > 0
      ? this.records.reduce((sum, r) => sum + r.nearestBasinDistance, 0) / this.records.length
      : 0;
    
    return {
      totalMisses: this.records.length,
      clusterCount: this.clusters.size,
      potentiationCandidates: this.getClusterMeetingThresholds().length,
      averageDistance: avgDistance,
    };
  }

  reset(): void {
    this.records = [];
    this.clusters.clear();
  }
}

export const nearMissWitness = new NearMissWitness();
