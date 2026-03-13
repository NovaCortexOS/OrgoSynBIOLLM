/**
 * ADDRESS-INDEXED TEMPLATE CACHE
 * 
 * True "navigate, don't generate" implementation:
 * - Pre-indexes all templates by their Babel address
 * - Recursive dialogue navigates through addresses to find content
 * - No generation - only lookup and navigation
 * 
 * The Library of Babel contains all possible texts at unique coordinates.
 * Our cache contains all corpus templates at their semantic coordinates.
 */

import { encodeBabelAddress, decodeBabelAddress, BabelAddress, addressSimilarity } from './babel-address';
import { computeTextEmbedding, cosineSimilarity } from '../language/hybrid-decoder';
import * as fs from 'fs';
import * as path from 'path';

export interface IndexedTemplate {
  text: string;
  domain: string;
  phase: string;
  address: BabelAddress;
  embedding: Float32Array | number[];
}

export interface AddressLookupResult {
  template: IndexedTemplate | null;
  distance: number;
  neighbors: IndexedTemplate[];
}

// The cache: address → templates at that coordinate region
const addressCache = new Map<string, IndexedTemplate[]>();
const allTemplates: IndexedTemplate[] = [];

const DATA_DIR = path.join(process.cwd(), 'data', 'decoder');
const CACHE_FILE = path.join(DATA_DIR, 'address_cache.json');

/**
 * Index a template by its semantic coordinates
 */
export function indexTemplate(
  text: string,
  domain: string,
  phase: string,
  u: number,
  v: number
): BabelAddress {
  const address = encodeBabelAddress(u, v);
  const embedding = computeTextEmbedding(text);
  
  const indexed: IndexedTemplate = {
    text,
    domain,
    phase,
    address,
    embedding
  };
  
  // Add to short address bucket
  const bucket = addressCache.get(address.short) || [];
  bucket.push(indexed);
  addressCache.set(address.short, bucket);
  
  // Add to master list
  allTemplates.push(indexed);
  
  return address;
}

/**
 * NAVIGATE: Look up content at a specific Babel address
 * 
 * This is the core of "navigate, don't generate":
 * - Given an address, find what content exists there
 * - Return nearest neighbors if exact match not found
 */
export function navigateToAddress(address: string): AddressLookupResult {
  // Direct lookup
  const exact = addressCache.get(address);
  if (exact && exact.length > 0) {
    return {
      template: exact[0],
      distance: 0,
      neighbors: exact.slice(1, 5)
    };
  }
  
  // Find nearest address by similarity
  const decoded = decodeBabelAddress(address);
  if (!decoded) {
    return { template: null, distance: Infinity, neighbors: [] };
  }
  
  // Find closest templates by coordinate distance
  const withDist = allTemplates.map(t => ({
    template: t,
    distance: Math.sqrt(
      (t.address.grid[0] / 255 * 4 - decoded.u) ** 2 +
      (t.address.grid[1] / 255 * 4 - decoded.v) ** 2
    )
  })).sort((a, b) => a.distance - b.distance);
  
  if (withDist.length === 0) {
    return { template: null, distance: Infinity, neighbors: [] };
  }
  
  return {
    template: withDist[0].template,
    distance: withDist[0].distance,
    neighbors: withDist.slice(1, 5).map(x => x.template)
  };
}

/**
 * NAVIGATE WITH QUERY: Find content that best matches both
 * the coordinate AND the semantic query
 */
export function navigateWithQuery(u: number, v: number, query: string): AddressLookupResult {
  if (allTemplates.length === 0) {
    return { template: null, distance: Infinity, neighbors: [] };
  }
  
  const queryEmbedding = computeTextEmbedding(query);
  
  // Score = coordinate proximity + semantic similarity
  const scored = allTemplates.map(t => {
    const coordDist = Math.sqrt(
      (t.address.grid[0] / 255 * 4 - u) ** 2 +
      (t.address.grid[1] / 255 * 4 - v) ** 2
    );
    const semantic = cosineSimilarity(queryEmbedding, new Float32Array(t.embedding));
    
    // Combined score: weight semantic heavily for navigation
    const score = semantic * 0.7 - coordDist * 0.3;
    
    return { template: t, score, distance: coordDist };
  }).sort((a, b) => b.score - a.score);
  
  return {
    template: scored[0].template,
    distance: scored[0].distance,
    neighbors: scored.slice(1, 5).map(x => x.template)
  };
}

/**
 * Build the address cache from all loaded templates
 * Call this after corpus is loaded
 */
export function buildAddressCache(templates: Array<{
  text: string;
  domain: string;
  phase: string;
  embedding: number[];
}>): void {
  addressCache.clear();
  allTemplates.length = 0;
  
  console.log(`[ADDRESS_CACHE] Building cache from ${templates.length} templates...`);
  
  for (const t of templates) {
    // Compute (u, v) from embedding using simple projection
    // This creates semantic clustering in Babel space
    const embed = Array.from(t.embedding);
    const u = embed.slice(0, 64).reduce((a: number, b: number) => a + b, 0) / 64 * 2 + 1;
    const v = embed.slice(64, 128).reduce((a: number, b: number) => a + b, 0) / 64 * 2 + 1;
    
    indexTemplate(t.text, t.domain, t.phase, u, v);
  }
  
  console.log(`[ADDRESS_CACHE] Indexed ${allTemplates.length} templates into ${addressCache.size} address buckets`);
  
  // Save to disk
  saveCache();
}

/**
 * Persistence
 */
export function saveCache(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    
    const data = {
      templates: allTemplates.map(t => ({
        text: t.text,
        domain: t.domain,
        phase: t.phase,
        address: t.address.short,
        gridX: t.address.grid[0],
        gridY: t.address.grid[1]
      })),
      addressCount: addressCache.size,
      savedAt: new Date().toISOString()
    };
    
    fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2));
    console.log(`[ADDRESS_CACHE] Saved ${allTemplates.length} templates to ${CACHE_FILE}`);
  } catch (err) {
    console.error('[ADDRESS_CACHE] Failed to save:', err);
  }
}

export function loadCache(): boolean {
  try {
    if (!fs.existsSync(CACHE_FILE)) return false;
    
    const raw = fs.readFileSync(CACHE_FILE, 'utf-8');
    const data = JSON.parse(raw);
    
    addressCache.clear();
    allTemplates.length = 0;
    
    for (const t of data.templates) {
      const u = t.gridX / 255 * 4;
      const v = t.gridY / 255 * 4;
      indexTemplate(t.text, t.domain, t.phase, u, v);
    }
    
    console.log(`[ADDRESS_CACHE] Loaded ${allTemplates.length} templates from cache`);
    return true;
  } catch {
    return false;
  }
}

export function getCacheStats(): {
  totalTemplates: number;
  uniqueAddresses: number;
  domainBreakdown: Record<string, number>;
} {
  const domains: Record<string, number> = {};
  for (const t of allTemplates) {
    domains[t.domain] = (domains[t.domain] || 0) + 1;
  }
  
  return {
    totalTemplates: allTemplates.length,
    uniqueAddresses: addressCache.size,
    domainBreakdown: domains
  };
}
