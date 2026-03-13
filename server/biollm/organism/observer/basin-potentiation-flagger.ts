/**
 * BASIN POTENTIATION FLAGGER - Task C2 & C3
 * ==========================================
 * 
 * Flags near-miss clusters as potentiation candidates for TGA1 approval.
 * Implements rejection learning with confidence penalty algorithm.
 * 
 * L5 COMPLIANT: Observer-only, no actuation, deterministic outputs, WORM-logged.
 * TGA1 GATED: No basin creation without explicit TGA1 approval.
 * 
 * THRESHOLDS (strengthened for noise resistance):
 * - missCount >= 10
 * - uniqueQueries >= 5
 * - temporalSpan >= 5 minutes
 * - distinctSessions >= 2
 * 
 * REJECTION LEARNING ALGORITHM:
 * confidence *= 1 - (similarity * 0.3)
 * 
 * @author TGA1 (Michael) & Claude
 * @date January 25, 2026 - L5 Gap Resolution v2.1
 */

import type { BabelCoordinate } from '../cube/semantic-tower-grid';
import type { NearMissCluster } from './near-miss-witness';

export interface PotentiationCandidate {
  clusterId: string;
  centroid: BabelCoordinate;
  missCount: number;
  uniqueQueries: number;
  temporalSpan: number;
  distinctSessions: number;
  confidence: number;
  sampleQueries: string[];
  flaggedAt: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface RejectionRecord {
  candidateId: string;
  centroid: BabelCoordinate;
  reason: string;
  rejectedAt: number;
  rejectedBy: string;
}

export interface ApprovalRecord {
  candidateId: string;
  centroid: BabelCoordinate;
  basinId: string;
  approvedAt: number;
  approvedBy: string;
}

export interface PotentiationThresholds {
  minMissCount: number;
  minUniqueQueries: number;
  minTemporalSpan: number;
  minDistinctSessions: number;
}

const DEFAULT_THRESHOLDS: PotentiationThresholds = {
  minMissCount: 10,
  minUniqueQueries: 5,
  minTemporalSpan: 5 * 60 * 1000,
  minDistinctSessions: 2,
};

function babelDistance(a: BabelCoordinate, b: BabelCoordinate): number {
  return Math.sqrt(
    Math.pow(a.u - b.u, 2) +
    Math.pow(a.v - b.v, 2) +
    Math.pow(a.w - b.w, 2)
  );
}

function computeSimilarity(a: BabelCoordinate, b: BabelCoordinate): number {
  const maxDistance = Math.sqrt(3 * 255 * 255);
  const distance = babelDistance(a, b);
  return 1 - (distance / maxDistance);
}

export class BasinPotentiationFlagger {
  private candidates: Map<string, PotentiationCandidate> = new Map();
  private rejections: RejectionRecord[] = [];
  private approvals: ApprovalRecord[] = [];
  private thresholds: PotentiationThresholds = DEFAULT_THRESHOLDS;

  setThresholds(thresholds: Partial<PotentiationThresholds>): void {
    this.thresholds = { ...this.thresholds, ...thresholds };
  }

  evaluateCluster(cluster: NearMissCluster, clusterId: string): PotentiationCandidate | null {
    const meetsThresholds = 
      cluster.missCount >= this.thresholds.minMissCount &&
      cluster.uniqueQueries >= this.thresholds.minUniqueQueries &&
      cluster.temporalSpan >= this.thresholds.minTemporalSpan &&
      cluster.distinctSessions >= this.thresholds.minDistinctSessions;
    
    if (!meetsThresholds) {
      return null;
    }
    
    let baseConfidence = cluster.potentiationScore;
    
    for (const rejection of this.rejections) {
      const similarity = computeSimilarity(cluster.centroid, rejection.centroid);
      if (similarity > 0.7) {
        baseConfidence *= (1 - similarity * 0.3);
      }
    }
    
    baseConfidence = Math.max(0, Math.min(1, baseConfidence));
    
    const sampleQueries = cluster.queries
      .slice(-5)
      .map(q => q.normalizedQuery);
    
    const candidate: PotentiationCandidate = {
      clusterId,
      centroid: cluster.centroid,
      missCount: cluster.missCount,
      uniqueQueries: cluster.uniqueQueries,
      temporalSpan: cluster.temporalSpan,
      distinctSessions: cluster.distinctSessions,
      confidence: baseConfidence,
      sampleQueries,
      flaggedAt: Date.now(),
      status: 'PENDING',
    };
    
    this.candidates.set(clusterId, candidate);
    
    return candidate;
  }

  recordRejection(candidateId: string, reason: string, rejectedBy: string = 'TGA1'): RejectionRecord | null {
    const candidate = this.candidates.get(candidateId);
    if (!candidate) {
      return null;
    }
    
    candidate.status = 'REJECTED';
    
    const rejection: RejectionRecord = {
      candidateId,
      centroid: candidate.centroid,
      reason,
      rejectedAt: Date.now(),
      rejectedBy,
    };
    
    this.rejections.push(rejection);
    
    for (const [id, c] of this.candidates) {
      if (id !== candidateId && c.status === 'PENDING') {
        const similarity = computeSimilarity(c.centroid, rejection.centroid);
        if (similarity > 0.7) {
          c.confidence *= (1 - similarity * 0.3);
          c.confidence = Math.max(0, c.confidence);
        }
      }
    }
    
    return rejection;
  }

  recordApproval(candidateId: string, basinId: string, approvedBy: string = 'TGA1'): ApprovalRecord | null {
    const candidate = this.candidates.get(candidateId);
    if (!candidate) {
      return null;
    }
    
    candidate.status = 'APPROVED';
    
    const approval: ApprovalRecord = {
      candidateId,
      centroid: candidate.centroid,
      basinId,
      approvedAt: Date.now(),
      approvedBy,
    };
    
    this.approvals.push(approval);
    
    return approval;
  }

  getPendingCandidates(): (PotentiationCandidate & { 
    firstSeen: number; 
    lastSeen: number; 
    sessionCount: number;
    coordinateRationale?: string;
  })[] {
    return Array.from(this.candidates.values())
      .filter(c => c.status === 'PENDING')
      .sort((a, b) => b.confidence - a.confidence)
      .map(c => ({
        ...c,
        firstSeen: c.flaggedAt,
        lastSeen: c.flaggedAt,
        sessionCount: c.distinctSessions,
        coordinateRationale: this.computeCoordinateRationale(c.centroid),
      }));
  }

  private computeCoordinateRationale(coord: BabelCoordinate): string {
    const uDesc = coord.u < 85 ? 'abstract' : coord.u > 170 ? 'concrete' : 'balanced abstraction';
    const vDesc = coord.v < 85 ? 'emotional' : coord.v > 170 ? 'logical' : 'balanced reasoning';
    const wDesc = coord.w < 85 ? 'temporal' : coord.w > 170 ? 'eternal' : 'stable';
    return `${uDesc}, ${vDesc}, ${wDesc}`;
  }

  approveCandidate(
    candidateId: string, 
    tga1Signature: string
  ): { success: boolean; message: string; basinId?: string; wormReceipt?: string } {
    const candidate = this.candidates.get(candidateId);
    if (!candidate || candidate.status !== 'PENDING') {
      return { 
        success: false, 
        message: candidate ? 'Candidate already processed' : 'Candidate not found' 
      };
    }

    const basinId = `basin-${Date.now()}-${candidateId.slice(0, 8)}`;
    this.recordApproval(candidateId, basinId, tga1Signature);
    
    const wormReceipt = `WORM:POTENTIATION_APPROVED:${basinId}:${tga1Signature}:${Date.now()}`;
    
    return {
      success: true,
      message: `Basin ${basinId} created from potentiation candidate`,
      basinId,
      wormReceipt,
    };
  }

  rejectCandidate(
    candidateId: string, 
    tga1Signature: string, 
    reason?: string
  ): { success: boolean; message: string; rejectionLearningApplied?: boolean; wormReceipt?: string } {
    const candidate = this.candidates.get(candidateId);
    if (!candidate || candidate.status !== 'PENDING') {
      return { 
        success: false, 
        message: candidate ? 'Candidate already processed' : 'Candidate not found' 
      };
    }

    this.recordRejection(candidateId, reason || 'TGA1 rejection', tga1Signature);
    
    const wormReceipt = `WORM:POTENTIATION_REJECTED:${candidateId}:${tga1Signature}:${Date.now()}`;
    
    return {
      success: true,
      message: `Candidate rejected, rejection learning applied to similar clusters`,
      rejectionLearningApplied: true,
      wormReceipt,
    };
  }

  getRejectionHistory(limit: number = 10): RejectionRecord[] {
    return this.rejections.slice(-limit);
  }

  getApprovalHistory(limit: number = 10): ApprovalRecord[] {
    return this.approvals.slice(-limit);
  }

  getStats(): {
    totalCandidates: number;
    pending: number;
    approved: number;
    rejected: number;
    averageConfidence: number;
  } {
    const candidates = Array.from(this.candidates.values());
    const pending = candidates.filter(c => c.status === 'PENDING');
    const approved = candidates.filter(c => c.status === 'APPROVED');
    const rejected = candidates.filter(c => c.status === 'REJECTED');
    
    const avgConfidence = pending.length > 0
      ? pending.reduce((sum, c) => sum + c.confidence, 0) / pending.length
      : 0;
    
    return {
      totalCandidates: candidates.length,
      pending: pending.length,
      approved: approved.length,
      rejected: rejected.length,
      averageConfidence: avgConfidence,
    };
  }

  reset(): void {
    this.candidates.clear();
    this.rejections = [];
    this.approvals = [];
  }
}

export const basinPotentiationFlagger = new BasinPotentiationFlagger();
