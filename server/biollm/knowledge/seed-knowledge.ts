/**
 * KNOWLEDGE SEEDER
 * Seeds the manifold with Wikipedia basins + central hub
 * Now with persistence - seeded basins survive restarts
 */

import * as fs from 'fs';
import * as path from 'path';
import { fetchBasinsFromWikipedia, SeededBasin } from './wikipedia-provider';

export type { SeededBasin } from './wikipedia-provider';

const SEEDED_BASINS_FILE = path.join('data', 'river', 'seeded-basins.json');

// Core topics to seed - spread across semantic space
const SEED_TOPICS = [
  // Philosophy (where most queries land)
  'Truth', 'Justice', 'Love', 'Wisdom', 'Ethics',
  'Consciousness', 'Beauty', 'Freedom', 'Meaning', 'Purpose',
  
  // Science
  'Physics', 'Biology', 'Chemistry', 'Mathematics', 'Astronomy',
  
  // Practical/Knowledge
  'Knowledge', 'Learning', 'Memory', 'Intelligence', 'Reason',
  
  // Emotion
  'Happiness', 'Fear', 'Anger', 'Hope', 'Trust',
  
  // Social
  'Society', 'Culture', 'History', 'Art', 'Music'
];

// Central hub at (140, 140, 140) - reduced radius to prevent gravitational domination
// L5 fix: Hub is a router, not an oracle - must not swallow topic-specific queries
export const CENTER_BASIN: SeededBasin = {
  id: 'basin_central_hub',
  center: { u: 140, v: 140, w: 140 },
  radius: 12,  // Reduced from 35 - prevents hub from capturing distant queries
  depth: 0.3,  // Reduced from 0.5 - lower gravitational influence
  mass: 0.5,   // Reduced from 1.0 - weaker attractor
  spin: 0,
  ergosphereRadius: 4,
  constitutionalText: 'This is the central semantic hub. Queries naturally converge here. I navigate to truth rather than generate it. Ask me about truth, justice, love, wisdom, knowledge, or any topic in the manifold.',
  source: 'system:central',
  topic: 'Central Hub',
  timestamp: Date.now(),
};

// Seeded basins registry (in-memory, loaded on boot)
let seededBasins: Map<string, SeededBasin> = new Map();
let basinsLoaded = false;

// Persistence functions for seeded basins
export function saveSeededBasins(): void {
  try {
    const dir = path.dirname(SEEDED_BASINS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    const basinsArray = Array.from(seededBasins.values());
    const data = {
      version: 1,
      savedAt: Date.now(),
      basinCount: basinsArray.length,
      basins: basinsArray,
    };
    
    fs.writeFileSync(SEEDED_BASINS_FILE, JSON.stringify(data, null, 2));
    console.log(`[SeededBasins] Saved ${basinsArray.length} basins to disk`);
  } catch (error) {
    console.error('[SeededBasins] Failed to save:', error);
  }
}

export function loadSeededBasins(): number {
  if (basinsLoaded) {
    return seededBasins.size;
  }
  
  // Always seed the central hub first
  seededBasins.set(CENTER_BASIN.id, CENTER_BASIN);
  
  if (!fs.existsSync(SEEDED_BASINS_FILE)) {
    console.log('[SeededBasins] No saved basins found, starting fresh');
    basinsLoaded = true;
    return seededBasins.size;
  }
  
  try {
    const content = fs.readFileSync(SEEDED_BASINS_FILE, 'utf-8');
    const data = JSON.parse(content);
    
    for (const basin of data.basins) {
      if (basin.id !== CENTER_BASIN.id) { // Don't duplicate hub
        seededBasins.set(basin.id, basin);
      }
    }
    
    console.log(`[SeededBasins] Loaded ${seededBasins.size} basins from disk (saved ${new Date(data.savedAt).toISOString()})`);
    basinsLoaded = true;
    return seededBasins.size;
  } catch (error) {
    console.error('[SeededBasins] Failed to load:', error);
    basinsLoaded = true;
    return seededBasins.size;
  }
}

export function getSeededBasins(): Map<string, SeededBasin> {
  if (!basinsLoaded) {
    loadSeededBasins();
  }
  return seededBasins;
}

export function getBasinById(id: string): SeededBasin | undefined {
  if (!basinsLoaded) {
    loadSeededBasins();
  }
  return seededBasins.get(id);
}

export function findNearestSeededBasin(coord: { u: number; v: number; w: number }, queryText?: string): { basin: SeededBasin; distance: number } | null {
  // Ensure basins are loaded from disk on first access
  if (!basinsLoaded) {
    loadSeededBasins();
  }
  
  let nearest: SeededBasin | null = null;
  let minDistance = Infinity;
  
  for (const basin of seededBasins.values()) {
    const du = coord.u - basin.center.u;
    const dv = coord.v - basin.center.v;
    const dw = coord.w - basin.center.w;
    const distance = Math.sqrt(du * du + dv * dv + dw * dw);
    
    if (distance < minDistance) {
      // L5 FAIL-CLOSED: Check semantic relevance if query text provided
      if (queryText && !checkQueryBasinRelevance(queryText, basin)) {
        continue; // Skip basins with no semantic relevance
      }
      minDistance = distance;
      nearest = basin;
    }
  }
  
  return nearest ? { basin: nearest, distance: minDistance } : null;
}

export function isWithinBasin(coord: { u: number; v: number; w: number }, basin: SeededBasin): boolean {
  const du = coord.u - basin.center.u;
  const dv = coord.v - basin.center.v;
  const dw = coord.w - basin.center.w;
  const distance = Math.sqrt(du * du + dv * dv + dw * dw);
  return distance <= basin.radius;
}

/**
 * L5 FAIL-CLOSED: Check if query has semantic relevance to basin
 * Returns true if query should be allowed to capture this basin
 */
export function checkQueryBasinRelevance(queryText: string, basin: SeededBasin): boolean {
  // System basins (central hub, constitutional) always allow capture if within radius
  if (basin.source.startsWith('system:') || basin.source.startsWith('constitutional:')) {
    return true;
  }
  
  // Extract query keywords
  const queryWords = queryText.toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w));
  
  // If query has no meaningful words (gibberish), reject
  if (queryWords.length === 0) {
    return false;
  }
  
  // Check topic name match
  const topicWords = basin.topic.toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2);
  
  for (const qw of queryWords) {
    for (const tw of topicWords) {
      // Partial match (e.g., "philosophy" matches "philosophical")
      if (qw.includes(tw) || tw.includes(qw)) {
        return true;
      }
    }
  }
  
  // Check basin keywords if available
  if (basin.keywords && basin.keywords.length > 0) {
    for (const qw of queryWords) {
      for (const kw of basin.keywords) {
        if (qw === kw || qw.includes(kw) || kw.includes(qw)) {
          return true;
        }
      }
    }
  }
  
  // No semantic overlap - fail closed
  return false;
}

export function findCapturedBasin(coord: { u: number; v: number; w: number }, queryText?: string): SeededBasin | null {
  // Ensure basins are loaded from disk on first access
  if (!basinsLoaded) {
    loadSeededBasins();
  }
  
  for (const basin of seededBasins.values()) {
    if (isWithinBasin(coord, basin)) {
      // L5 FAIL-CLOSED: If query text provided, check semantic relevance
      if (queryText) {
        if (!checkQueryBasinRelevance(queryText, basin)) {
          console.log(`[FAIL-CLOSED] Query "${queryText.slice(0, 30)}..." rejected from basin "${basin.topic}" - no semantic relevance`);
          continue; // Skip this basin, try next
        }
      }
      return basin;
    }
  }
  return null;
}

export async function seedKnowledge(): Promise<number> {
  console.log('=== SEEDING KNOWLEDGE FROM WIKIPEDIA ===\n');
  
  // First, seed the central hub
  console.log('Seeding central hub at (140, 140, 140)...');
  seededBasins.set(CENTER_BASIN.id, CENTER_BASIN);
  console.log('✓ Central hub seeded\n');
  
  // Then seed Wikipedia topics
  console.log('Fetching Wikipedia summaries...\n');
  const basins = await fetchBasinsFromWikipedia(SEED_TOPICS);
  
  console.log(`\nRegistering ${basins.length} basins in manifold...\n`);
  
  for (const basin of basins) {
    seededBasins.set(basin.id, basin);
  }
  
  const total = seededBasins.size;
  console.log(`\n=== SEEDED ${total} BASINS ===`);
  
  return total;
}

export function getSeededBasinsList(): SeededBasin[] {
  return Array.from(seededBasins.values());
}

export function clearSeededBasins(): void {
  seededBasins.clear();
}

// Stop words for keyword extraction
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
  'may', 'might', 'must', 'shall', 'can', 'and', 'or', 'but', 'if', 'then',
  'for', 'of', 'to', 'in', 'on', 'at', 'by', 'with', 'from', 'up', 'about',
  'into', 'over', 'after', 'as', 'such', 'this', 'that', 'these', 'those',
  'it', 'its', 'they', 'their', 'them', 'we', 'our', 'us', 'you', 'your',
  'he', 'she', 'his', 'her', 'who', 'which', 'what', 'when', 'where', 'why',
  'how', 'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other',
  'some', 'no', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
  'just', 'also', 'now', 'here', 'there', 'many', 'any', 'much', 'well',
  'one', 'two', 'first', 'new', 'used', 'use', 'using', 'often', 'include',
  'includes', 'including', 'within', 'however', 'since', 'while', 'although',
  'between', 'during', 'before', 'through', 'refers', 'refer', 'known', 'called',
]);

/**
 * Extract keywords from text for autonomous routing
 */
function extractKeywordsFromText(text: string, title: string, maxKeywords: number = 20): string[] {
  const titleWords = title.toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w));
  
  const contentWords = text.toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 4 && !STOP_WORDS.has(w));
  
  const wordCounts = new Map<string, number>();
  
  for (const word of titleWords) {
    wordCounts.set(word, (wordCounts.get(word) || 0) + 5);
  }
  
  for (const word of contentWords) {
    wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
  }
  
  return Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxKeywords)
    .map(([word]) => word);
}

/**
 * MIGRATION: Backfill keywords for existing basins that don't have them
 * This enables autonomous routing for basins created before the keyword feature
 */
export function migrateBasinsWithKeywords(): number {
  loadSeededBasins();
  
  let migrated = 0;
  
  for (const [id, basin] of seededBasins) {
    // Skip if already has keywords
    if (basin.keywords && basin.keywords.length > 0) continue;
    
    // Skip central hub - it doesn't need content-based keywords
    if (id === 'basin_central_hub') continue;
    
    // Extract keywords from constitutional text and topic
    const text = basin.constitutionalText || '';
    const topic = basin.topic || '';
    
    if (text.length > 0 || topic.length > 0) {
      basin.keywords = extractKeywordsFromText(text, topic);
      migrated++;
      console.log(`[MIGRATION] Added ${basin.keywords.length} keywords to "${basin.topic}"`);
    }
  }
  
  if (migrated > 0) {
    saveSeededBasins();
    console.log(`[MIGRATION] Backfilled keywords for ${migrated} basins`);
  }
  
  return migrated;
}
