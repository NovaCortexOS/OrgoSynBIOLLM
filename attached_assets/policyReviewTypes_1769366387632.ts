// server/policy/policyReviewTypes.ts

export type ReviewStatus = 'OPEN' | 'ACKED' | 'DISMISSED';

export type ReviewCategory =
  | 'BENIGN_DRIFT'
  | 'INFRA_ISSUE'
  | 'FALSE_POSITIVE'
  | 'RISK_SIGNAL'
  | 'REQUIRES_INVESTIGATION'
  | 'OTHER';

export interface PolicyFlagReview {
  id: string;
  flagId: string;
  flagTimestamp: number;
  createdAt: number;
  updatedAt: number;
  reviewer?: string;
  status: ReviewStatus;
  category?: ReviewCategory;
  notes?: string;
  ackedAt?: number;
  dismissedAt?: number;
}

export interface PolicyReviewStats {
  totalReviews: number;
  openCount: number;
  ackedCount: number;
  dismissedCount: number;
  lastReviewAt?: number;
}

export interface PolicyReviewCategoryStats {
  category: ReviewCategory;
  count: number;
}

export interface PolicyFlagJurisprudence {
  flagId: string;
  totalReviews: number;
  firstReviewAt?: number;
  lastReviewAt?: number;
  firstAckAt?: number;
  lastAckAt?: number;
  firstDismissAt?: number;
  lastDismissAt?: number;
  byStatus: {
    OPEN: number;
    ACKED: number;
    DISMISSED: number;
  };
  byCategory: Record<ReviewCategory, number>;
}
