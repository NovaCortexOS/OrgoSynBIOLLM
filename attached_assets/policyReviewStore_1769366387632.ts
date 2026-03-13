// server/policy/policyReviewStore.ts
// 
// In-memory review store for human annotations of Policy Engine flags.
// This store only tracks human annotations. It does NOT clear flags in the Policy Engine.
// Only the engine's own logic calls clearFlag(...).
// 
// Forensic-grade: Full timestamp discipline for audit trails.

import { randomUUID } from 'crypto';
import type {
  PolicyFlagReview,
  PolicyReviewStats,
  ReviewStatus,
  ReviewCategory,
  PolicyFlagJurisprudence,
} from './policyReviewTypes';
import type { PolicyFlag } from './policyTypes';

const reviews: PolicyFlagReview[] = [];

export function createReviewForFlag(
  flag: PolicyFlag,
  reviewer?: string,
  notes?: string,
  category?: ReviewCategory
): PolicyFlagReview {
  const now = Date.now();
  const review: PolicyFlagReview = {
    id: randomUUID(),
    flagId: flag.id,
    flagTimestamp: flag.timestamp,
    createdAt: now,
    updatedAt: now,
    reviewer,
    status: 'OPEN',
    category,
    notes,
  };

  reviews.push(review);
  return review;
}

export function listReviews(limit = 100): PolicyFlagReview[] {
  return reviews.slice(-limit).reverse();
}

export function listOpenReviews(limit = 100): PolicyFlagReview[] {
  return reviews
    .filter(r => r.status === 'OPEN')
    .slice(-limit)
    .reverse();
}

export function listReviewsChronological(limit = 1000): PolicyFlagReview[] {
  return [...reviews]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, limit);
}

export function updateReviewStatus(
  id: string,
  status: ReviewStatus,
  reviewer?: string,
  notes?: string,
  category?: ReviewCategory
): PolicyFlagReview | null {
  const review = reviews.find(r => r.id === id);
  if (!review) return null;

  const now = Date.now();

  review.status = status;
  review.updatedAt = now;

  if (reviewer) review.reviewer = reviewer;
  if (notes !== undefined) review.notes = notes;
  if (category !== undefined) review.category = category;

  // Forensic timestamps - immutable once written
  if (status === 'ACKED') {
    review.ackedAt = now;
  }
  if (status === 'DISMISSED') {
    review.dismissedAt = now;
  }
  // OPEN clears neither forensic timestamp - no rewriting history

  return review;
}

export function getReviewStats(): PolicyReviewStats {
  const total = reviews.length;
  const openCount = reviews.filter(r => r.status === 'OPEN').length;
  const ackedCount = reviews.filter(r => r.status === 'ACKED').length;
  const dismissedCount = reviews.filter(r => r.status === 'DISMISSED').length;
  const lastReviewAt = reviews.reduce(
    (max, r) => (r.updatedAt > max ? r.updatedAt : max),
    0
  ) || undefined;

  return {
    totalReviews: total,
    openCount,
    ackedCount,
    dismissedCount,
    lastReviewAt,
  };
}

/**
 * Aggregated "jurisprudence" view: how humans have historically
 * interpreted each flagId. Still read-only and not referenced by
 * any executor or policy logic.
 * 
 * Includes full timestamp discipline for forensic analysis.
 */
export function getJurisprudenceByFlag(): PolicyFlagJurisprudence[] {
  const byFlag = new Map<string, PolicyFlagJurisprudence>();

  for (const r of reviews) {
    let entry = byFlag.get(r.flagId);
    if (!entry) {
      const baseCategories: Record<ReviewCategory, number> = {
        BENIGN_DRIFT: 0,
        INFRA_ISSUE: 0,
        FALSE_POSITIVE: 0,
        RISK_SIGNAL: 0,
        REQUIRES_INVESTIGATION: 0,
        OTHER: 0,
      };

      entry = {
        flagId: r.flagId,
        totalReviews: 0,
        firstReviewAt: undefined,
        lastReviewAt: undefined,
        firstAckAt: undefined,
        lastAckAt: undefined,
        firstDismissAt: undefined,
        lastDismissAt: undefined,
        byStatus: {
          OPEN: 0,
          ACKED: 0,
          DISMISSED: 0,
        },
        byCategory: { ...baseCategories },
      };
      byFlag.set(r.flagId, entry);
    }

    entry.totalReviews += 1;

    // Review timeline
    if (!entry.firstReviewAt || r.createdAt < entry.firstReviewAt) {
      entry.firstReviewAt = r.createdAt;
    }
    if (!entry.lastReviewAt || r.updatedAt > entry.lastReviewAt) {
      entry.lastReviewAt = r.updatedAt;
    }

    // Status and category counters
    entry.byStatus[r.status] += 1;
    if (r.category) {
      entry.byCategory[r.category] += 1;
    }

    // ACK timeline
    if (r.ackedAt) {
      if (!entry.firstAckAt || r.ackedAt < entry.firstAckAt) {
        entry.firstAckAt = r.ackedAt;
      }
      if (!entry.lastAckAt || r.ackedAt > entry.lastAckAt) {
        entry.lastAckAt = r.ackedAt;
      }
    }

    // DISMISS timeline
    if (r.dismissedAt) {
      if (!entry.firstDismissAt || r.dismissedAt < entry.firstDismissAt) {
        entry.firstDismissAt = r.dismissedAt;
      }
      if (!entry.lastDismissAt || r.dismissedAt > entry.lastDismissAt) {
        entry.lastDismissAt = r.dismissedAt;
      }
    }
  }

  return Array.from(byFlag.values());
}
