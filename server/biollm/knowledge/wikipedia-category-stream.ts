/**
 * L5 WIKIPEDIA RIVER - Category Stream
 * 
 * AsyncGenerator that paginates through Wikipedia categories.
 * Tracks revision IDs for provenance and idempotency.
 */

import { 
  WikiArticle, 
  CategoryBatch,
  RIVER_CONSTANTS,
} from './river-types';

const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const USER_AGENT = 'BioLLM/1.0 (Constitutional Knowledge System; contact@biollm.dev)';

interface CategoryMemberResponse {
  query?: {
    categorymembers?: Array<{
      pageid: number;
      title: string;
    }>;
  };
  continue?: {
    cmcontinue: string;
  };
}

interface PageSummaryResponse {
  title: string;
  pageid: number;
  extract?: string;
  description?: string;
  revisions?: Array<{
    revid: number;
  }>;
}

async function fetchWithRetry(
  url: string, 
  retries: number = 3,
  delayMs: number = 250
): Promise<Response> {
  let lastError: Error | null = null;
  
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT }
      });
      
      if (response.status === 429) {
        const backoff = Math.min(delayMs * Math.pow(2, i), 30000);
        console.log(`[River] Rate limited, backing off ${backoff}ms`);
        await new Promise(r => setTimeout(r, backoff));
        continue;
      }
      
      if (response.status >= 500) {
        const backoff = Math.min(delayMs * Math.pow(2, i), 30000);
        console.log(`[River] Server error ${response.status}, backing off ${backoff}ms`);
        await new Promise(r => setTimeout(r, backoff));
        continue;
      }
      
      return response;
      
    } catch (error) {
      lastError = error as Error;
      const backoff = Math.min(delayMs * Math.pow(2, i), 30000);
      console.log(`[River] Network error, retry ${i + 1}/${retries}, backing off ${backoff}ms`);
      await new Promise(r => setTimeout(r, backoff));
    }
  }
  
  throw lastError || new Error('Max retries exceeded');
}

export async function fetchCategoryMembers(
  category: string,
  continueToken: string | null,
  limit: number = 25
): Promise<CategoryBatch> {
  const params = new URLSearchParams({
    action: 'query',
    list: 'categorymembers',
    cmtitle: `Category:${category}`,
    cmlimit: String(limit),
    cmtype: 'page',
    format: 'json',
  });
  
  if (continueToken) {
    params.set('cmcontinue', continueToken);
  }
  
  const url = `${WIKI_API}?${params.toString()}`;
  const response = await fetchWithRetry(url);
  
  if (!response.ok) {
    throw new Error(`Wikipedia API error: ${response.status}`);
  }
  
  const data = await response.json() as CategoryMemberResponse;
  
  const articles = (data.query?.categorymembers || []).map(m => ({
    title: m.title,
    pageid: m.pageid,
  }));
  
  return {
    articles,
    continueToken: data.continue?.cmcontinue || null,
    hasMore: !!data.continue?.cmcontinue,
  };
}

export async function fetchArticleSummary(title: string, category: string): Promise<WikiArticle | null> {
  const params = new URLSearchParams({
    action: 'query',
    titles: title,
    prop: 'extracts|revisions|description',
    exintro: 'true',
    explaintext: 'true',
    exlimit: '1',
    rvprop: 'ids',
    format: 'json',
  });
  
  const url = `${WIKI_API}?${params.toString()}`;
  
  try {
    const response = await fetchWithRetry(url);
    
    if (!response.ok) {
      console.warn(`[River] Failed to fetch ${title}: ${response.status}`);
      return null;
    }
    
    const data = await response.json();
    const pages = data.query?.pages;
    
    if (!pages) return null;
    
    const pageId = Object.keys(pages)[0];
    if (pageId === '-1') return null;
    
    const page = pages[pageId] as PageSummaryResponse;
    
    if (!page.extract) {
      console.warn(`[River] No extract for ${title}`);
      return null;
    }
    
    const revisionId = page.revisions?.[0]?.revid?.toString() || 'unknown';
    
    let extract = page.extract;
    if (extract.length > RIVER_CONSTANTS.MAX_TEXT_BYTES) {
      extract = extract.slice(0, RIVER_CONSTANTS.MAX_TEXT_BYTES);
      const lastSentence = extract.lastIndexOf('. ');
      if (lastSentence > RIVER_CONSTANTS.MAX_TEXT_BYTES * 0.5) {
        extract = extract.slice(0, lastSentence + 1);
      }
    }
    
    return {
      title: page.title,
      pageid: page.pageid,
      revisionId,
      extract,
      description: page.description,
      category,
      retrievedAt: Date.now(),
      license: 'CC BY-SA 4.0',
    };
    
  } catch (error) {
    console.error(`[River] Error fetching ${title}:`, error);
    return null;
  }
}

export async function* streamCategory(
  category: string,
  startToken: string | null = null,
  minDelayMs: number = 250
): AsyncGenerator<WikiArticle, void, undefined> {
  let continueToken = startToken;
  
  console.log(`[River] Starting stream for Category:${category}${startToken ? ` (resuming from ${startToken.slice(0, 20)}...)` : ''}`);
  
  while (true) {
    const batch = await fetchCategoryMembers(category, continueToken);
    
    for (const member of batch.articles) {
      await new Promise(r => setTimeout(r, minDelayMs));
      
      const article = await fetchArticleSummary(member.title, category);
      if (article) {
        yield article;
      }
    }
    
    if (!batch.hasMore) {
      console.log(`[River] Category:${category} exhausted`);
      break;
    }
    
    continueToken = batch.continueToken;
    
    await new Promise(r => setTimeout(r, minDelayMs));
  }
}

export async function* streamCategories(
  categories: string[],
  startCategoryIndex: number = 0,
  startToken: string | null = null,
  minDelayMs: number = 250
): AsyncGenerator<{ article: WikiArticle; categoryIndex: number; continueToken: string | null }, void, undefined> {
  for (let i = startCategoryIndex; i < categories.length; i++) {
    const category = categories[i];
    const token = i === startCategoryIndex ? startToken : null;
    
    let currentToken: string | null = token;
    
    for await (const article of streamCategory(category, token, minDelayMs)) {
      yield { article, categoryIndex: i, continueToken: currentToken };
      currentToken = null;
    }
  }
}
