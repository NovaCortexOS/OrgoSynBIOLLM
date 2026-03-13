/**
 * BRAVE SEARCH PROVIDER
 * 
 * Primary web search provider using Brave's independent index.
 * Requires API key from https://api.search.brave.com
 * 
 * Priority: 2 (Used when Wikipedia doesn't have the answer)
 * Cost: $3/1000 queries (free tier: 2000 queries/month)
 * Rate Limit: Varies by plan
 */

import type { 
  SearchProvider, 
  SearchResult, 
  SearchOptions,
  RateLimitInfo 
} from '../search-provider';

const BRAVE_API = 'https://api.search.brave.com/res/v1/web/search';

export class BraveProvider implements SearchProvider {
  readonly name = 'BRAVE';
  readonly priority = 2;
  
  private rateLimit: RateLimitInfo = { remaining: 1000, resetAt: 0 };

  constructor() {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      console.log('[Brave] API key not configured. Set BRAVE_SEARCH_API_KEY to enable.');
    } else {
      console.log('[Brave] Provider initialized with API key');
    }
  }

  /**
   * Get API key (checks env var dynamically to support runtime config)
   */
  private getApiKey(): string | null {
    return process.env.BRAVE_SEARCH_API_KEY || null;
  }

  /**
   * Search the web via Brave Search API
   */
  async search(query: string, options: SearchOptions = {}): Promise<SearchResult[]> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      console.warn('[Brave] API key not configured, skipping');
      return [];
    }

    const limit = options.limit || 5;
    const searchId = `brave_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    console.log(`[Brave] Searching: "${query}"`);

    try {
      const params = new URLSearchParams({
        q: query,
        count: limit.toString(),
        safesearch: options.safeSearch !== false ? 'moderate' : 'off',
        text_decorations: 'false',
      });

      // Add freshness filter if specified
      if (options.freshness && options.freshness !== 'any') {
        // Brave uses: pd (past day), pw (past week), pm (past month)
        const freshnessMap: Record<string, string> = {
          day: 'pd',
          week: 'pw',
          month: 'pm',
        };
        params.set('freshness', freshnessMap[options.freshness] || '');
      }

      const response = await fetch(`${BRAVE_API}?${params}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Accept-Encoding': 'gzip',
          'X-Subscription-Token': apiKey,
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Brave API error ${response.status}: ${errorText}`);
      }

      const data = await response.json();

      // Update rate limit from response headers
      const remaining = response.headers.get('X-RateLimit-Remaining');
      const resetAt = response.headers.get('X-RateLimit-Reset');
      if (remaining) {
        this.rateLimit.remaining = parseInt(remaining, 10);
      }
      if (resetAt) {
        this.rateLimit.resetAt = parseInt(resetAt, 10) * 1000;
      }

      const webResults = data.web?.results || [];
      
      if (webResults.length === 0) {
        console.log(`[Brave] No results for: "${query}"`);
        return [];
      }

      console.log(`[Brave] Found ${webResults.length} results`);

      return webResults.map((result: any, index: number) => ({
        url: result.url,
        title: result.title || 'Untitled',
        snippet: result.description || '',
        fullText: result.description,
        retrievedAt: Date.now(),
        provider: this.name,
        rank: index + 1,
        confidence: this.calculateConfidence(result, index),
        provenance: { 
          query, 
          searchId,
        },
      }));

    } catch (err) {
      console.error('[Brave] Search failed:', err);
      return [];
    }
  }

  /**
   * Calculate confidence score based on result signals
   */
  private calculateConfidence(result: any, rank: number): number {
    let confidence = 0.9 - (rank * 0.08);
    
    // Boost for certain trusted domains
    const trustedDomains = [
      'wikipedia.org',
      'britannica.com',
      'stanford.edu',
      'mit.edu',
      'gov',
    ];
    
    const url = result.url?.toLowerCase() || '';
    if (trustedDomains.some(domain => url.includes(domain))) {
      confidence += 0.05;
    }
    
    // Boost for results with good descriptions
    if (result.description && result.description.length > 100) {
      confidence += 0.02;
    }
    
    return Math.min(0.95, Math.max(0.3, confidence));
  }

  isAvailable(): boolean {
    const apiKey = this.getApiKey();
    if (!apiKey) return false;
    if (this.rateLimit.remaining <= 0 && Date.now() < this.rateLimit.resetAt) {
      return false;
    }
    return true;
  }

  getRateLimit(): RateLimitInfo {
    return { ...this.rateLimit };
  }
}

export const braveProvider = new BraveProvider();
export default braveProvider;
