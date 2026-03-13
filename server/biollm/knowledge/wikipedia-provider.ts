/**
 * WIKIPEDIA BASIN PROVIDER
 * Converts Wikipedia summaries to semantic basins with Babel coordinates
 */

import { fetchWikipediaSummary } from './wikipedia-fetcher';

export interface BabelCoordinate {
  u: number;
  v: number;
  w: number;
}

export interface SeededBasin {
  id: string;
  center: BabelCoordinate;
  radius: number;
  depth: number;
  mass: number;
  spin: number;
  ergosphereRadius: number;
  constitutionalText: string;
  source: string;
  topic: string;
  timestamp: number;
  keywords?: string[];  // Auto-extracted from content for autonomous routing
}

// Topic categories with coordinate biases (0-255 Babel space)
const CATEGORY_COORDS: Record<string, BabelCoordinate> = {
  philosophy: { u: 40, v: 200, w: 220 },    // Abstract, logical, eternal
  science:    { u: 200, v: 220, w: 150 },   // Concrete, logical, temporal
  emotion:    { u: 60, v: 40, w: 200 },     // Abstract, emotional, eternal
  practical:  { u: 200, v: 128, w: 100 },   // Concrete, balanced, temporal
  social:     { u: 128, v: 128, w: 160 },   // Mid-range
  identity:   { u: 64, v: 64, w: 192 },     // Identity basin coordinates
};

// Topic → category mapping
function categorize(topic: string): string {
  const t = topic.toLowerCase();
  if (/truth|justice|wisdom|ethics|meaning|beauty|freedom|virtue|philosophy|purpose/.test(t)) return 'philosophy';
  if (/physics|chemistry|biology|math|science|astronomy|geology|medicine/.test(t)) return 'science';
  if (/love|fear|joy|anger|emotion|feeling|happiness|hope|trust/.test(t)) return 'emotion';
  if (/money|work|health|food|home|tool|economics|engineering/.test(t)) return 'practical';
  if (/identity|self|consciousness|mind/.test(t)) return 'identity';
  return 'social';
}

// Hash-based coordinate offset (deterministic jitter)
function hashOffset(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return (hash % 40) - 20; // -20 to +20 offset
}

export async function fetchBasinFromWikipedia(topic: string): Promise<SeededBasin | null> {
  const summary = await fetchWikipediaSummary(topic);
  if (!summary || !summary.extract) return null;
  
  const category = categorize(topic);
  const baseCoord = CATEGORY_COORDS[category] || CATEGORY_COORDS.social;
  
  // Add deterministic offset so same-category topics don't overlap
  const basin: SeededBasin = {
    id: `wiki_${topic.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
    center: {
      u: Math.max(0, Math.min(255, baseCoord.u + hashOffset(topic))),
      v: Math.max(0, Math.min(255, baseCoord.v + hashOffset(topic + 'v'))),
      w: Math.max(0, Math.min(255, baseCoord.w + hashOffset(topic + 'w'))),
    },
    radius: 25,
    depth: 0.5,
    mass: 2.0,  // PATCH 2 Option C: Increased mass for stronger gravitational capture
    spin: 0,
    ergosphereRadius: 8,
    constitutionalText: summary.extract.slice(0, 1000),
    source: `wikipedia:${summary.pageid}`,
    topic: summary.title,
    timestamp: Date.now(),
  };
  
  return basin;
}

// Batch fetch multiple topics
export async function fetchBasinsFromWikipedia(topics: string[]): Promise<SeededBasin[]> {
  const results: SeededBasin[] = [];
  
  for (const topic of topics) {
    const basin = await fetchBasinFromWikipedia(topic);
    if (basin) {
      results.push(basin);
      console.log(`✓ Loaded: ${basin.topic} → (${basin.center.u}, ${basin.center.v}, ${basin.center.w})`);
    } else {
      console.log(`✗ Failed: ${topic}`);
    }
    
    // Rate limit: 100ms between requests
    await new Promise(r => setTimeout(r, 100));
  }
  
  return results;
}
