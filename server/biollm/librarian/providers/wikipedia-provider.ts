/**
 * WIKIPEDIA SEARCH PROVIDER
 * 
 * Free, reliable source for factual lookups.
 * Uses Wikipedia's REST API for page summaries and search.
 * 
 * Priority: 1 (First choice for factual queries)
 * Cost: Free
 * Rate Limit: Generous (100 req/s recommended max)
 */

import type { 
  SearchProvider, 
  SearchResult, 
  SearchOptions,
  RateLimitInfo 
} from '../search-provider';

const WIKIPEDIA_API = 'https://en.wikipedia.org/api/rest_v1';
const WIKIPEDIA_SEARCH_API = 'https://en.wikipedia.org/w/api.php';

export class WikipediaProvider implements SearchProvider {
  readonly name = 'WIKIPEDIA';
  readonly priority = 1;

  /**
   * Search Wikipedia for the given query
   */
  async search(query: string, options: SearchOptions = {}): Promise<SearchResult[]> {
    const limit = options.limit || 5;
    const searchId = `wiki_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    console.log(`[Wikipedia] Searching: "${query}"`);

    try {
      // Strategy 1: Try exact page summary first (best for proper nouns)
      const exactResult = await this.getPageSummary(query, searchId);
      if (exactResult) {
        console.log(`[Wikipedia] Exact match found: ${exactResult.title}`);
        return [exactResult];
      }

      // Strategy 2: Use opensearch API for fuzzy matching
      const searchResults = await this.openSearch(query, limit, searchId);
      if (searchResults.length > 0) {
        console.log(`[Wikipedia] Found ${searchResults.length} search results`);
        
        // Fetch summaries for top results to get snippets
        const enrichedResults = await Promise.all(
          searchResults.slice(0, 3).map(async (result, index) => {
            const summary = await this.getPageSummary(result.title, searchId);
            if (summary) {
              return {
                ...summary,
                rank: index + 1,
                confidence: Math.max(0.5, 0.9 - (index * 0.15)),
              };
            }
            return result;
          })
        );
        
        return enrichedResults.filter(Boolean) as SearchResult[];
      }

      // Strategy 3: Try with common query transformations
      const transformed = this.transformQuery(query);
      if (transformed !== query) {
        const transformedResult = await this.getPageSummary(transformed, searchId);
        if (transformedResult) {
          console.log(`[Wikipedia] Found via transformation: ${transformedResult.title}`);
          return [transformedResult];
        }
      }

      console.log(`[Wikipedia] No results found for: "${query}"`);
      return [];

    } catch (err) {
      console.error('[Wikipedia] Search failed:', err);
      return [];
    }
  }

  /**
   * Get page summary for exact title match
   */
  private async getPageSummary(title: string, searchId: string): Promise<SearchResult | null> {
    try {
      // Clean up the title for URL
      const cleanTitle = title.trim().replace(/\s+/g, '_');
      const url = `${WIKIPEDIA_API}/page/summary/${encodeURIComponent(cleanTitle)}`;
      
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'BioLLM-NovaLibrary/1.0',
        },
      });
      
      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error(`Wikipedia API error: ${response.status}`);
      }
      
      const data = await response.json();
      
      // Skip disambiguation pages
      if (data.type === 'disambiguation') {
        console.log(`[Wikipedia] "${title}" is a disambiguation page`);
        return null;
      }

      // Skip "not found" type
      if (data.type === 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found') {
        return null;
      }

      return {
        url: data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${cleanTitle}`,
        title: data.title || title,
        snippet: data.extract || data.description || '',
        fullText: data.extract,
        retrievedAt: Date.now(),
        provider: this.name,
        rank: 1,
        confidence: 0.95,
        provenance: { 
          query: title, 
          searchId,
        },
      };
    } catch (err) {
      // Silent fail for 404s, log others
      if (!(err instanceof Error && err.message.includes('404'))) {
        console.warn(`[Wikipedia] getPageSummary failed for "${title}":`, err);
      }
      return null;
    }
  }

  /**
   * Use Wikipedia's opensearch API for fuzzy search
   */
  private async openSearch(query: string, limit: number, searchId: string): Promise<SearchResult[]> {
    const params = new URLSearchParams({
      action: 'opensearch',
      search: query,
      limit: limit.toString(),
      format: 'json',
      origin: '*',
    });

    const url = `${WIKIPEDIA_SEARCH_API}?${params}`;
    
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'BioLLM-NovaLibrary/1.0',
        },
      });
      
      if (!response.ok) {
        throw new Error(`OpenSearch API error: ${response.status}`);
      }

      const [, titles, descriptions, urls] = await response.json();

      if (!titles || titles.length === 0) {
        return [];
      }

      return titles.map((title: string, index: number) => ({
        url: urls[index] || `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
        title,
        snippet: descriptions[index] || '',
        retrievedAt: Date.now(),
        provider: this.name,
        rank: index + 1,
        confidence: Math.max(0.4, 0.8 - (index * 0.1)),
        provenance: { query, searchId },
      }));
    } catch (err) {
      console.warn('[Wikipedia] OpenSearch failed:', err);
      return [];
    }
  }

  /**
   * Transform common query patterns for better Wikipedia matching
   */
  private transformQuery(query: string): string {
    // "where is X" → "X"
    let transformed = query.replace(/^where\s+(is|are)\s+/i, '');
    
    // "what is X" → "X"
    transformed = transformed.replace(/^what\s+(is|are)\s+(a|an|the)?\s*/i, '');
    
    // "who is X" → "X"
    transformed = transformed.replace(/^who\s+(is|was)\s+/i, '');
    
    // "define X" → "X"
    transformed = transformed.replace(/^define\s+/i, '');
    
    // Remove trailing question marks
    transformed = transformed.replace(/\?+$/, '');
    
    // Capitalize first letter (Wikipedia titles are case-sensitive)
    if (transformed.length > 0) {
      transformed = transformed.charAt(0).toUpperCase() + transformed.slice(1);
    }
    
    return transformed.trim();
  }

  isAvailable(): boolean {
    return true; // Wikipedia is always available
  }

  getRateLimit(): RateLimitInfo {
    return { 
      remaining: Infinity, 
      resetAt: 0 
    };
  }
}

export const wikipediaProvider = new WikipediaProvider();
export default wikipediaProvider;
