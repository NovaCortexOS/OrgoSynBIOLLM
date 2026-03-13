/**
 * SEARCH PROVIDER INTERFACE
 * 
 * Defines the contract for all external knowledge providers.
 * Nova Library is the ONLY path for the organism to access external knowledge.
 * 
 * Constitutional Compliance:
 * - I-12: Oracle cannot access internet directly — must query Librarian
 * - I-14: All searches are logged in tamper-evident chain
 */

// ============================================================================
// TYPES
// ============================================================================

export interface SearchResult {
  url: string;
  title: string;
  snippet: string;
  fullText?: string;           // Full content if fetched
  retrievedAt: number;
  provider: string;
  rank: number;
  confidence: number;          // 0-1, based on relevance signals
  provenance: {
    query: string;
    searchId: string;
    chainHash?: string;
  };
}

export interface SearchOptions {
  limit?: number;              // Max results (default: 5)
  freshness?: 'day' | 'week' | 'month' | 'any';
  language?: string;
  safeSearch?: boolean;
}

export interface RateLimitInfo {
  remaining: number;
  resetAt: number;
}

// ============================================================================
// SEARCH PROVIDER INTERFACE
// ============================================================================

export interface SearchProvider {
  /** Provider name (e.g., 'WIKIPEDIA', 'BRAVE', 'GOOGLE') */
  readonly name: string;
  
  /** Priority order (lower = higher priority) */
  readonly priority: number;
  
  /** Execute search query */
  search(query: string, options?: SearchOptions): Promise<SearchResult[]>;
  
  /** Check if provider is available (API key configured, not rate limited) */
  isAvailable(): boolean;
  
  /** Get current rate limit status */
  getRateLimit(): RateLimitInfo;
}

// ============================================================================
// QUERY CLASSIFICATION
// ============================================================================

export type QueryType = 
  | 'FACTUAL'      // "where is California", "what is photosynthesis"
  | 'DEFINITIONAL' // "define entropy", "what does X mean"
  | 'TEMPORAL'     // "when did X happen", "current price of Y"
  | 'PROCEDURAL'   // "how to X", "steps to Y"
  | 'OPINION'      // "best X", "should I Y"
  | 'PERSONAL'     // "what do you think", "how are you"
  | 'UNKNOWN';

export interface ClassifiedQuery {
  type: QueryType;
  confidence: number;
  shouldSearchWeb: boolean;
  extractedEntity?: string;
  normalizedQuery: string;
}

// ============================================================================
// LIBRARIAN RESPONSE
// ============================================================================

export interface LibrarianResponse {
  success: boolean;
  results: SearchResult[];
  classification: ClassifiedQuery;
  provider: string;
  searchId: string;
  canDigest: boolean;          // Can these results be ingested via gastric system?
  atpCostToDigest?: number;    // Estimated ATP cost if user wants to digest
  message?: string;
}

// ============================================================================
// SEARCH LOG (Audit Trail)
// ============================================================================

export interface SearchLogEntry {
  searchId: string;
  query: string;
  normalizedQuery: string;
  classification: ClassifiedQuery;
  provider: string;
  resultCount: number;
  topResultUrl?: string;
  timestamp: number;
  hash: string;
  prevHash: string | null;
}
