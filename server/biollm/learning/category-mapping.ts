/**
 * L5 CATEGORY → BASIN MAPPING
 * 
 * Maps Wikipedia categories to target basin coordinates in Babel space.
 * This provides the supervision signal for T-BPTT learning.
 * 
 * @author Claude (Anthropic) + Michael (TGA1)
 * @date 2026-01-26
 */

import type { BabelCoordinate } from './learning-types';

// =============================================================================
// CATEGORY → BASIN MAP
// =============================================================================

export const CATEGORY_BASIN_MAP: Record<string, BabelCoordinate> = {
  // === SCIENCES ===
  'Physics': { u: 180, v: 60, w: 80 },
  'Quantum mechanics': { u: 185, v: 55, w: 75 },
  'Thermodynamics': { u: 175, v: 65, w: 85 },
  'Classical mechanics': { u: 178, v: 62, w: 82 },
  'Electromagnetism': { u: 182, v: 58, w: 78 },
  'Optics': { u: 176, v: 64, w: 84 },
  'Acoustics': { u: 174, v: 66, w: 86 },
  
  'Chemistry': { u: 170, v: 70, w: 90 },
  'Organic chemistry': { u: 165, v: 75, w: 95 },
  'Inorganic chemistry': { u: 175, v: 65, w: 85 },
  'Biochemistry': { u: 163, v: 77, w: 97 },
  'Physical chemistry': { u: 172, v: 68, w: 88 },
  'Chemical elements': { u: 168, v: 72, w: 92 },
  
  'Biology': { u: 160, v: 80, w: 100 },
  'Genetics': { u: 155, v: 85, w: 105 },
  'Ecology': { u: 165, v: 75, w: 95 },
  'Microbiology': { u: 158, v: 82, w: 102 },
  'Botany': { u: 162, v: 78, w: 98 },
  'Zoology': { u: 157, v: 83, w: 103 },
  'Evolution': { u: 159, v: 81, w: 101 },
  'Cell biology': { u: 156, v: 84, w: 104 },
  
  'Astronomy': { u: 200, v: 50, w: 60 },
  'Planets': { u: 205, v: 45, w: 55 },
  'Stars': { u: 195, v: 55, w: 65 },
  'Galaxies': { u: 210, v: 40, w: 50 },
  'Solar System': { u: 203, v: 47, w: 57 },
  'Astrophysics': { u: 198, v: 52, w: 62 },
  'Cosmology': { u: 208, v: 42, w: 52 },
  'Exoplanets': { u: 206, v: 44, w: 54 },
  'Terrestrial planets': { u: 204, v: 46, w: 56 },
  
  'Mathematics': { u: 190, v: 40, w: 70 },
  'Algebra': { u: 185, v: 45, w: 75 },
  'Geometry': { u: 195, v: 35, w: 65 },
  'Calculus': { u: 188, v: 42, w: 72 },
  'Statistics': { u: 192, v: 38, w: 68 },
  'Number theory': { u: 187, v: 43, w: 73 },
  'Topology': { u: 193, v: 37, w: 67 },
  
  // === HUMANITIES ===
  'Philosophy': { u: 80, v: 180, w: 120 },
  'Epistemology': { u: 75, v: 185, w: 125 },
  'Ethics': { u: 85, v: 175, w: 115 },
  'Metaphysics': { u: 78, v: 182, w: 122 },
  'Logic': { u: 82, v: 178, w: 118 },
  'Aesthetics': { u: 88, v: 172, w: 112 },
  
  'History': { u: 90, v: 170, w: 130 },
  'Ancient history': { u: 85, v: 175, w: 135 },
  'Modern history': { u: 95, v: 165, w: 125 },
  'Medieval history': { u: 88, v: 172, w: 132 },
  'Military history': { u: 92, v: 168, w: 128 },
  'Art history': { u: 87, v: 173, w: 133 },
  
  'Psychology': { u: 100, v: 160, w: 150 },
  'Cognitive psychology': { u: 95, v: 165, w: 155 },
  'Social psychology': { u: 105, v: 155, w: 145 },
  'Developmental psychology': { u: 98, v: 162, w: 152 },
  'Clinical psychology': { u: 102, v: 158, w: 148 },
  
  'Literature': { u: 70, v: 190, w: 140 },
  'Poetry': { u: 65, v: 195, w: 145 },
  'Fiction': { u: 75, v: 185, w: 135 },
  'Drama': { u: 68, v: 192, w: 142 },
  
  'Linguistics': { u: 110, v: 150, w: 160 },
  'Phonetics': { u: 108, v: 152, w: 162 },
  'Syntax': { u: 112, v: 148, w: 158 },
  'Semantics': { u: 114, v: 146, w: 156 },
  
  // === TECHNOLOGY ===
  'Computer science': { u: 200, v: 100, w: 50 },
  'Software': { u: 205, v: 105, w: 45 },
  'Algorithms': { u: 195, v: 95, w: 55 },
  'Programming': { u: 202, v: 102, w: 48 },
  'Artificial intelligence': { u: 198, v: 98, w: 52 },
  'Machine learning': { u: 196, v: 96, w: 54 },
  'Data structures': { u: 197, v: 97, w: 53 },
  'Databases': { u: 203, v: 103, w: 47 },
  
  'Engineering': { u: 190, v: 90, w: 60 },
  'Aerospace': { u: 195, v: 85, w: 55 },
  'Mechanical engineering': { u: 188, v: 92, w: 62 },
  'Electrical engineering': { u: 192, v: 88, w: 58 },
  'Civil engineering': { u: 186, v: 94, w: 64 },
  'Chemical engineering': { u: 184, v: 96, w: 66 },
  
  // === SOCIAL SCIENCES ===
  'Economics': { u: 120, v: 140, w: 110 },
  'Macroeconomics': { u: 118, v: 142, w: 112 },
  'Microeconomics': { u: 122, v: 138, w: 108 },
  'Finance': { u: 125, v: 135, w: 105 },
  
  'Political science': { u: 130, v: 130, w: 140 },
  'International relations': { u: 128, v: 132, w: 142 },
  'Political philosophy': { u: 132, v: 128, w: 138 },
  
  'Sociology': { u: 115, v: 145, w: 135 },
  'Anthropology': { u: 112, v: 148, w: 138 },
  
  // === ARTS ===
  'Art': { u: 60, v: 200, w: 130 },
  'Painting': { u: 55, v: 205, w: 135 },
  'Sculpture': { u: 58, v: 202, w: 132 },
  'Music': { u: 65, v: 195, w: 125 },
  'Classical music': { u: 63, v: 197, w: 127 },
  'Film': { u: 68, v: 192, w: 122 },
  'Theatre': { u: 62, v: 198, w: 128 },
  
  // === MEDICINE & HEALTH ===
  'Medicine': { u: 140, v: 120, w: 170 },
  'Anatomy': { u: 138, v: 122, w: 172 },
  'Physiology': { u: 142, v: 118, w: 168 },
  'Pharmacology': { u: 145, v: 115, w: 165 },
  'Surgery': { u: 137, v: 123, w: 173 },
  'Diseases': { u: 143, v: 117, w: 167 },
  
  // === GEOGRAPHIC (LIMITATION ZONE) ===
  'Geography': { u: 128, v: 128, w: 220 },
  'Cities': { u: 130, v: 130, w: 225 },
  'Countries': { u: 126, v: 126, w: 215 },
  'Continents': { u: 128, v: 128, w: 218 },
  'Mountains': { u: 132, v: 124, w: 222 },
  'Rivers': { u: 124, v: 132, w: 212 },
  
  // === IDENTITY & SELF ===
  'Self': { u: 50, v: 200, w: 200 },
  'Identity': { u: 52, v: 198, w: 198 },
  
  // === CONSTITUTIONAL (PROTECTED CENTER) ===
  'Constitution': { u: 128, v: 128, w: 128 },
  'Law': { u: 130, v: 126, w: 130 },
  'Government': { u: 126, v: 130, w: 126 },
};

// =============================================================================
// CATEGORY HIERARCHY (Child → Parent mapping)
// =============================================================================

const CATEGORY_PARENTS: Record<string, string> = {
  // Sciences
  'Quantum mechanics': 'Physics',
  'Thermodynamics': 'Physics',
  'Classical mechanics': 'Physics',
  'Electromagnetism': 'Physics',
  'Optics': 'Physics',
  'Acoustics': 'Physics',
  
  'Organic chemistry': 'Chemistry',
  'Inorganic chemistry': 'Chemistry',
  'Biochemistry': 'Chemistry',
  'Physical chemistry': 'Chemistry',
  'Chemical elements': 'Chemistry',
  
  'Genetics': 'Biology',
  'Ecology': 'Biology',
  'Microbiology': 'Biology',
  'Botany': 'Biology',
  'Zoology': 'Biology',
  'Evolution': 'Biology',
  'Cell biology': 'Biology',
  
  'Planets': 'Astronomy',
  'Stars': 'Astronomy',
  'Galaxies': 'Astronomy',
  'Solar System': 'Astronomy',
  'Astrophysics': 'Astronomy',
  'Cosmology': 'Astronomy',
  'Exoplanets': 'Astronomy',
  'Terrestrial planets': 'Planets',
  
  'Algebra': 'Mathematics',
  'Geometry': 'Mathematics',
  'Calculus': 'Mathematics',
  'Statistics': 'Mathematics',
  'Number theory': 'Mathematics',
  'Topology': 'Mathematics',
};

// =============================================================================
// MAPPING FUNCTIONS
// =============================================================================

export interface CategoryMappingResult {
  coordinate: BabelCoordinate;
  confidence: number;
  matchedCategory: string | null;
  matchType: 'exact' | 'partial' | 'parent' | 'default';
}

/**
 * Maps Wikipedia categories to target basin coordinate.
 * Uses hierarchical fallback: exact → partial → parent → default.
 */
export function mapCategoryToTarget(categories: string[]): CategoryMappingResult {
  // Try each category in order (Wikipedia provides most specific first)
  for (const cat of categories) {
    // Exact match
    if (CATEGORY_BASIN_MAP[cat]) {
      return {
        coordinate: CATEGORY_BASIN_MAP[cat],
        confidence: 1.0,
        matchedCategory: cat,
        matchType: 'exact',
      };
    }
    
    // Partial match (e.g., "Planets of the Solar System" matches "Planets")
    for (const [key, coord] of Object.entries(CATEGORY_BASIN_MAP)) {
      if (cat.toLowerCase().includes(key.toLowerCase()) || 
          key.toLowerCase().includes(cat.toLowerCase())) {
        return {
          coordinate: coord,
          confidence: 0.8,
          matchedCategory: key,
          matchType: 'partial',
        };
      }
    }
  }
  
  // Try parent categories
  for (const cat of categories) {
    const parent = CATEGORY_PARENTS[cat];
    if (parent && CATEGORY_BASIN_MAP[parent]) {
      return {
        coordinate: CATEGORY_BASIN_MAP[parent],
        confidence: 0.6,
        matchedCategory: parent,
        matchType: 'parent',
      };
    }
  }
  
  // No match - return center with low confidence
  return {
    coordinate: { u: 128, v: 128, w: 128 },
    confidence: 0.1,
    matchedCategory: null,
    matchType: 'default',
  };
}

/**
 * Get all category keys for a given region of Babel space.
 */
export function getCategoriesInRegion(
  center: BabelCoordinate,
  radius: number
): string[] {
  const results: string[] = [];
  
  for (const [category, coord] of Object.entries(CATEGORY_BASIN_MAP)) {
    const dist = Math.sqrt(
      (coord.u - center.u) ** 2 +
      (coord.v - center.v) ** 2 +
      (coord.w - center.w) ** 2
    );
    
    if (dist <= radius) {
      results.push(category);
    }
  }
  
  return results;
}

/**
 * Get the semantic distance between two categories.
 */
export function getCategoryDistance(catA: string, catB: string): number | null {
  const coordA = CATEGORY_BASIN_MAP[catA];
  const coordB = CATEGORY_BASIN_MAP[catB];
  
  if (!coordA || !coordB) return null;
  
  return Math.sqrt(
    (coordA.u - coordB.u) ** 2 +
    (coordA.v - coordB.v) ** 2 +
    (coordA.w - coordB.w) ** 2
  );
}

/**
 * Suggest a new category center based on interpolation between existing categories.
 */
export function suggestCategoryCenter(
  categoryName: string,
  relatedCategories: string[]
): BabelCoordinate | null {
  const validCoords: BabelCoordinate[] = [];
  
  for (const cat of relatedCategories) {
    if (CATEGORY_BASIN_MAP[cat]) {
      validCoords.push(CATEGORY_BASIN_MAP[cat]);
    }
  }
  
  if (validCoords.length === 0) return null;
  
  // Return centroid of related categories
  const sum = validCoords.reduce(
    (acc, c) => ({ u: acc.u + c.u, v: acc.v + c.v, w: acc.w + c.w }),
    { u: 0, v: 0, w: 0 }
  );
  
  return {
    u: Math.round(sum.u / validCoords.length),
    v: Math.round(sum.v / validCoords.length),
    w: Math.round(sum.w / validCoords.length),
  };
}
