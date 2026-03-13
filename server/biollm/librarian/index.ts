/**
 * NOVA LIBRARY — EPISTEMIC GATEWAY
 * 
 * The organism's ONLY path to external knowledge.
 * 
 * Constitutional Compliance:
 * - I-12: Oracle cannot access internet directly — must query Librarian
 * - I-14: All searches are logged in tamper-evident audit chain
 * 
 * Architecture:
 * - Query enters → Classify → Search providers (priority order) → Return with provenance
 * - All results tagged with source, timestamp, confidence
 * - Optional: "Digest this?" → Gastric system assimilation
 */

import { createHash } from 'crypto';
import type { 
  SearchResult, 
  SearchProvider, 
  SearchOptions,
  SearchLogEntry,
  LibrarianResponse,
  ClassifiedQuery,
} from './search-provider';
import { classifyQuery, normalizeQuery } from './query-classifier';
import { wikipediaProvider } from './providers/wikipedia-provider';
import { braveProvider } from './providers/brave-provider';
import { cacheSearchResult } from './digest-bridge';

// ============================================================================
// PROVIDER REGISTRY
// ============================================================================

const providers: SearchProvider[] = [
  wikipediaProvider,
  braveProvider,
  // Add more providers here as needed (Google, Bing, etc.)
].sort((a, b) => a.priority - b.priority);

// ============================================================================
// SEARCH CHAIN (Audit Trail)
// ============================================================================

const searchChain: SearchLogEntry[] = [];
let chainHead: string = '0'.repeat(64); // Genesis hash

/**
 * Log a search to the audit chain (Constitutional I-14)
 */
function logSearch(
  searchId: string,
  query: string,
  normalizedQuery: string,
  classification: ClassifiedQuery,
  provider: string,
  resultCount: number,
  topResultUrl?: string
): string {
  const entry: Omit<SearchLogEntry, 'hash'> = {
    searchId,
    query,
    normalizedQuery,
    classification,
    provider,
    resultCount,
    topResultUrl,
    timestamp: Date.now(),
    prevHash: chainHead,
  };

  // Create hash of entry + previous hash
  const hash = createHash('sha256')
    .update(JSON.stringify(entry))
    .update(chainHead)
    .digest('hex');

  const fullEntry: SearchLogEntry = { ...entry, hash };
  searchChain.push(fullEntry);
  chainHead = hash;

  // Keep chain bounded (last 10000 entries)
  if (searchChain.length > 10000) {
    searchChain.shift();
  }

  console.log(`[Librarian] Search logged: ${searchId} → ${provider} (${resultCount} results)`);
  return hash;
}

// ============================================================================
// PUBLIC API
// ============================================================================

/**
 * Search for knowledge via the epistemic gateway.
 * This is the ONLY legitimate path for the organism to access external knowledge.
 */
export async function searchKnowledge(
  rawQuery: string,
  options: SearchOptions = {}
): Promise<LibrarianResponse> {
  const searchId = `search_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const startTime = Date.now();

  // Step 1: Normalize and classify the query
  const normalizedQuery = normalizeQuery(rawQuery);
  const classification = classifyQuery(rawQuery);

  console.log(`[Librarian] ════════════════════════════════════════════════════════════════`);
  console.log(`[Librarian] Query: "${rawQuery}"`);
  console.log(`[Librarian] Normalized: "${normalizedQuery}"`);
  console.log(`[Librarian] Type: ${classification.type} (confidence: ${classification.confidence.toFixed(2)})`);
  console.log(`[Librarian] Entity: ${classification.extractedEntity || '(none)'}`);
  console.log(`[Librarian] Should search: ${classification.shouldSearchWeb}`);

  // Step 2: Check if we should search
  if (!classification.shouldSearchWeb) {
    console.log(`[Librarian] Skipping web search (query type: ${classification.type})`);
    
    logSearch(searchId, rawQuery, normalizedQuery, classification, 'NONE', 0);
    
    return {
      success: false,
      results: [],
      classification,
      provider: 'NONE',
      searchId,
      canDigest: false,
      message: `Query type "${classification.type}" does not require web search`,
    };
  }

  // Step 3: Determine search query (use extracted entity if available)
  const searchQuery = classification.extractedEntity || normalizedQuery;

  // Step 4: Try each provider in priority order
  for (const provider of providers) {
    if (!provider.isAvailable()) {
      console.log(`[Librarian] Skipping ${provider.name} (not available)`);
      continue;
    }

    try {
      console.log(`[Librarian] Trying ${provider.name}...`);
      const results = await provider.search(searchQuery, options);

      if (results.length > 0) {
        const elapsed = Date.now() - startTime;
        const topResult = results[0];
        
        // Log to audit chain
        const chainHash = logSearch(
          searchId, 
          rawQuery, 
          normalizedQuery, 
          classification, 
          provider.name, 
          results.length,
          topResult.url
        );

        // Add chain hash to provenance
        results.forEach(r => {
          r.provenance.chainHash = chainHash;
        });

        console.log(`[Librarian] ✓ Found ${results.length} results via ${provider.name} (${elapsed}ms)`);
        console.log(`[Librarian] Top result: ${topResult.title}`);
        console.log(`[Librarian] ════════════════════════════════════════════════════════════════`);

        // Estimate ATP cost if user wants to digest
        const totalTextLength = results.reduce((sum, r) => sum + (r.fullText?.length || r.snippet.length), 0);
        const estimatedAtpCost = Math.ceil(totalTextLength / 500); // 1 ATP per 500 chars

        const response: LibrarianResponse = {
          success: true,
          results,
          classification,
          provider: provider.name,
          searchId,
          canDigest: true,
          atpCostToDigest: estimatedAtpCost,
          message: `Found ${results.length} result(s) via ${provider.name}`,
        };

        // Cache for potential digestion via DIGEST_EXTERNAL command
        cacheSearchResult(response);

        return response;
      }
    } catch (err) {
      console.error(`[Librarian] ${provider.name} failed:`, err);
    }
  }

  // Step 5: No results from any provider
  console.log(`[Librarian] ✗ No results from any provider`);
  console.log(`[Librarian] ════════════════════════════════════════════════════════════════`);
  
  logSearch(searchId, rawQuery, normalizedQuery, classification, 'NONE', 0);

  return {
    success: false,
    results: [],
    classification,
    provider: 'NONE',
    searchId,
    canDigest: false,
    message: 'No results found from any provider',
  };
}

/**
 * Get the search audit chain (for Constitutional I-14 compliance)
 */
export function getSearchChain(limit: number = 100): SearchLogEntry[] {
  return searchChain.slice(-limit);
}

/**
 * Get the current chain head hash
 */
export function getChainHead(): string {
  return chainHead;
}

/**
 * Verify chain integrity
 */
export function verifyChainIntegrity(): { valid: boolean; length: number; head: string } {
  if (searchChain.length === 0) {
    return { valid: true, length: 0, head: chainHead };
  }

  let expectedPrevHash = '0'.repeat(64);
  
  for (const entry of searchChain) {
    if (entry.prevHash !== expectedPrevHash) {
      return { valid: false, length: searchChain.length, head: chainHead };
    }
    
    // Recompute hash
    const { hash, ...rest } = entry;
    const computed = createHash('sha256')
      .update(JSON.stringify(rest))
      .update(expectedPrevHash)
      .digest('hex');
    
    if (computed !== hash) {
      return { valid: false, length: searchChain.length, head: chainHead };
    }
    
    expectedPrevHash = hash;
  }

  return { valid: true, length: searchChain.length, head: chainHead };
}

/**
 * Get provider status
 */
export function getProviderStatus(): Array<{
  name: string;
  priority: number;
  available: boolean;
  rateLimit: { remaining: number; resetAt: number };
}> {
  return providers.map(p => ({
    name: p.name,
    priority: p.priority,
    available: p.isAvailable(),
    rateLimit: p.getRateLimit(),
  }));
}

// ============================================================================
// INITIALIZATION
// ============================================================================

export function initializeLibrarian(): void {
  console.log('[Librarian] ╔════════════════════════════════════════════════════════════════╗');
  console.log('[Librarian] ║          NOVA LIBRARY — EPISTEMIC GATEWAY                      ║');
  console.log('[Librarian] ╚════════════════════════════════════════════════════════════════╝');
  
  console.log('[Librarian] Available providers:');
  for (const provider of providers) {
    const status = provider.isAvailable() ? '✓' : '✗';
    console.log(`[Librarian]   ${status} ${provider.name} (priority: ${provider.priority})`);
  }
  
  console.log('[Librarian] Epistemic gateway ONLINE');
}

// ============================================================================
// EXPORTS
// ============================================================================

export const librarian = {
  search: searchKnowledge,
  getChain: getSearchChain,
  getChainHead,
  verifyChain: verifyChainIntegrity,
  getProviders: getProviderStatus,
  classify: classifyQuery,
  normalize: normalizeQuery,
  initialize: initializeLibrarian,
};

export { classifyQuery, normalizeQuery };
export type { LibrarianResponse, SearchResult, ClassifiedQuery };

export default librarian;
