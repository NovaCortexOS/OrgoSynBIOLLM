/**
 * semantic-arc-converter.ts
 * 
 * Intelligent dialogic arc converter for BioLLM training corpus.
 * 
 * Unlike mechanical converters that cycle through tags positionally,
 * this converter analyzes the RHETORICAL FUNCTION of each text segment
 * and assigns tags based on what the text actually DOES:
 * 
 * - PROMPT: Poses questions, problems, or initiates inquiry
 * - REFLECTION: Observes, describes, or provides evidence
 * - CHALLENGE: Presents counterpoints, limitations, or tensions
 * - CLARIFICATION: Defines, specifies, or elaborates precisely
 * - SYNTHESIS: Integrates, concludes, or resolves
 * - AUDIT: Meta-commentary on the discourse itself
 * 
 * This enables BioLLM neurons to learn actual reasoning patterns
 * rather than arbitrary positional sequences.
 */

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export type ArcTag = 'PROMPT' | 'REFLECTION' | 'CHALLENGE' | 'CLARIFICATION' | 'SYNTHESIS' | 'AUDIT';

export interface ArcUnit {
  text: string;
  tag: ArcTag;
  confidence: number;
  markers: string[];
}

export interface SemanticUnit {
  text: string;
  type: 'assertion' | 'question' | 'definition' | 'example' | 'transition' | 'meta';
  completeness: number;
}

export interface DialogicArc {
  id: string;
  units: ArcUnit[];
  isValid: boolean;
  repairs: string[];
  metadata: {
    documentType: DocumentType;
    totalConfidence: number;
    tagDistribution: Record<ArcTag, number>;
  };
}

export interface ConversionResult {
  arcs: DialogicArc[];
  stats: {
    totalUnits: number;
    filteredUnits: number;
    arcCount: number;
    avgConfidence: number;
    avgArcLength: number;
    documentType: DocumentType;
  };
  warnings: string[];
}

export type DocumentType = 'academic' | 'technical' | 'conversational' | 'narrative' | 'mixed';

export interface ConversionOptions {
  documentType?: DocumentType;
  minConfidence?: number;
  validateArcs?: boolean;
  minArcLength?: number;
  maxArcLength?: number;
  includeMetadata?: boolean;
  verbose?: boolean;
}

interface RhetoricalMarkerConfig {
  patterns: RegExp[];
  sectionHints: string[];
  weight: number;
  description: string;
}

interface DocumentTypeConfig {
  sectionWeight: number;
  defaultTag: ArcTag;
  minArcLength: number;
  maxArcLength: number;
  useTurnBoundaries?: boolean;
}

// ============================================================================
// RHETORICAL MARKER DEFINITIONS
// ============================================================================

const RHETORICAL_MARKERS: Record<ArcTag, RhetoricalMarkerConfig> = {
  PROMPT: {
    patterns: [
      // Direct questions
      /^(what|how|why|when|where|who|which|can|could|should|would|is|are|does|do|will|has|have)\s/i,
      /\?$/,
      
      // Problem/challenge framing
      /the (problem|challenge|question|issue|goal|task|objective) (is|with|of)/i,
      /we (need|want|must|should|aim|seek) to/i,
      /(remains|remain) (unclear|unknown|unresolved|open)/i,
      
      // Inquiry initiation
      /consider\s/i,
      /let('s| us) (examine|explore|look at|consider|investigate)/i,
      /^(suppose|imagine|assume|given that)/i,
      
      // Motivation signals
      /it is (important|essential|crucial|necessary|vital) to/i,
      /the (motivation|purpose|aim|goal) (is|of|for)/i,
      /(why|how) (do|does|can|should)/i,
    ],
    sectionHints: ['introduction', 'problem statement', 'motivation', 'abstract', 'research questions'],
    weight: 1.0,
    description: 'Initiates inquiry, poses problems or questions'
  },
  
  REFLECTION: {
    patterns: [
      // Observation markers
      /we (can see|observe|note|notice|find) that/i,
      /it (can be|is) (seen|observed|noted) that/i,
      /(this|that|it) (means|implies|suggests|indicates|shows)/i,
      
      // Evidence presentation
      /empirically/i,
      /(demonstrates?|shows?|reveals?|exhibits?) that/i,
      /the (results?|data|evidence|findings?) (show|indicate|suggest|demonstrate)/i,
      
      // Elaboration
      /in other words/i,
      /for (example|instance)/i,
      /such as/i,
      /including/i,
      /e\.g\./i,
      
      // Descriptive framing
      /there (is|are|exists?|have been)/i,
      /(have|has) been (shown|demonstrated|proven)/i,
    ],
    sectionHints: ['results', 'observations', 'findings', 'background', 'related work'],
    weight: 1.0,
    description: 'Observes, describes, provides evidence or examples'
  },
  
  CHALLENGE: {
    patterns: [
      // Contrast markers
      /^(however|but|yet|nevertheless|nonetheless|although|though)/i,
      /on the other hand/i,
      /in contrast/i,
      /contrary to/i,
      /despite (this|that|the)/i,
      /while (this|that|it)/i,
      
      // Limitation markers
      /the (problem|difficulty|challenge|limitation|drawback|issue) (is|with|of)/i,
      /(fails?|doesn't|does not|cannot|can't) (to |fully |adequately )?/i,
      /unfortunately/i,
      /is (not|n't) (sufficient|adequate|enough|clear)/i,
      
      // Critique markers
      /critics (argue|claim|suggest|point out)/i,
      /one (criticism|objection|concern|issue) is/i,
      /it is (unclear|questionable|debatable) (whether|if|that)/i,
      
      // Tension markers
      /(this|that) (raises|creates|introduces|presents) (a |the )?(problem|question|issue|concern|tension)/i,
      /at odds with/i,
      /conflicts? with/i,
    ],
    sectionHints: ['limitations', 'challenges', 'discussion', 'critique', 'counterarguments'],
    weight: 1.2,  // Challenges are rarer and more valuable, boost when found
    description: 'Presents counterpoints, limitations, tensions, or critiques'
  },
  
  CLARIFICATION: {
    patterns: [
      // Precision markers
      /more (specifically|precisely|exactly|formally)/i,
      /to be (clear|precise|specific|exact|explicit)/i,
      /what (this|we|I) (actually|really|precisely) mean/i,
      
      // Detail markers
      /in (particular|detail|depth)/i,
      /specifically/i,
      /namely/i,
      /that is(,| to say)/i,
      /i\.e\./i,
      
      // Definition markers
      /we (define|denote|call|refer to)/i,
      /is (defined|denoted|given) (as|by)/i,
      /the (definition|meaning|notion|concept|sense) of/i,
      /by (this|which) we mean/i,
      
      // Formalization
      /formally/i,
      /mathematically/i,
      /let .+ (be|denote|represent)/i,
      /where .+ (is|are|denotes?|represents?)/i,
    ],
    sectionHints: ['methods', 'methodology', 'definitions', 'preliminaries', 'formulation', 'notation'],
    weight: 1.0,
    description: 'Defines, specifies, or elaborates with precision'
  },
  
  SYNTHESIS: {
    patterns: [
      // Conclusion markers
      /^(therefore|thus|hence|consequently|accordingly|so,)/i,
      /in (conclusion|summary|sum)/i,
      /to (summarize|conclude|sum up)/i,
      /overall/i,
      
      // Integration markers
      /this (framework|approach|method|technique) (allows|enables|provides|offers)/i,
      /combining (these|the|this|all)/i,
      /together,? (these|this|the)/i,
      /by (combining|integrating|unifying)/i,
      
      // Achievement markers
      /we (have|'ve) (shown|demonstrated|proven|established|developed)/i,
      /this (shows|demonstrates|proves|establishes)/i,
      /the (key|main|central|primary) (insight|point|contribution|result|finding) is/i,
      
      // Resolution markers
      /this (resolves|addresses|solves|answers)/i,
      /the (solution|answer|resolution) is/i,
    ],
    sectionHints: ['conclusion', 'summary', 'contributions', 'future work', 'discussion'],
    weight: 1.0,
    description: 'Integrates, concludes, or resolves inquiry'
  },
  
  AUDIT: {
    patterns: [
      // Meta-commentary
      /we (should|must|will) note that/i,
      /it('s| is) worth (noting|observing|mentioning|pointing out)/i,
      /as (we|I) (mentioned|noted|discussed|said|stated) (earlier|above|before|previously)/i,
      
      // Epistemic markers
      /we (believe|expect|anticipate|conjecture|hypothesize|speculate)/i,
      /it (seems|appears) (that|to)/i,
      /evidence suggests/i,
      /it is (likely|possible|probable) that/i,
      
      // Discourse markers
      /this (book|paper|work|chapter|section|article) (is|aims|attempts|seeks)/i,
      /the (reader|audience) (should|may|might|can|will)/i,
      /in this (section|chapter|paper|work)/i,
      /we (will|shall) (now|first|next|then)/i,
      
      // Hedging
      /perhaps/i,
      /arguably/i,
      /to some (extent|degree)/i,
    ],
    sectionHints: ['preface', 'acknowledgments', 'notes', 'remarks', 'caveats'],
    weight: 0.8,  // Audit is supplementary, slight downweight
    description: 'Meta-commentary on the discourse itself'
  }
};

// ============================================================================
// METADATA DETECTION
// ============================================================================

const METADATA_PATTERNS: RegExp[] = [
  // Publishing info
  /^ISBN[\s\-:]/i,
  /^ISSN[\s\-:]/i,
  /^DOI[\s\-:]/i,
  /©|copyright|\(c\)/i,
  /all rights reserved/i,
  /springer|wiley|elsevier|ieee|acm|oxford|cambridge/i,
  
  // Affiliations
  /university of|department of|institute of|school of/i,
  /\b[A-Z][a-z]+,\s*(USA|UK|Germany|France|China|Japan|Korea|Canada|Australia)/i,
  
  // Citations and references
  /^\[\d+\]/,
  /^references?$/i,
  /^bibliography$/i,
  /et al\.\s*$/,
  /arXiv:\d+\.\d+/i,
  
  // Document structure
  /^chapter \d+/i,
  /^section \d+/i,
  /^table of contents/i,
  /^appendix [a-z]/i,
  /^figure \d+/i,
  /^table \d+/i,
  
  // URLs and identifiers
  /^https?:\/\//,
  /www\.[a-z]+\./i,
  
  // Author formatting
  /^[A-Z]\.\s*[A-Z]\.\s*[A-Z][a-z]+$/,  // "A. L. Caterini"
  /^[A-Z][a-z]+,\s*[A-Z]\.\s*[A-Z]?\.?$/,  // "Caterini, A. L."
  
  // Page numbers and dates
  /^pp?\.\s*\d+/i,
  /^\d{4}$/,  // Just a year
  /^\(\d{4}\)$/,  // Year in parens
  
  // Acknowledgments typical phrases
  /would like to (thank|acknowledge)/i,
  /supported by (grant|NSF|NIH|DARPA)/i,
];

/**
 * Determines if text is metadata that should be filtered out
 */
function isMetadata(text: string): boolean {
  const trimmed = text.trim();
  
  // Very short text is likely metadata
  if (trimmed.length < 20 && !/[.?!]$/.test(trimmed)) {
    return true;
  }
  
  // Check against patterns
  return METADATA_PATTERNS.some(pattern => pattern.test(trimmed));
}

/**
 * Removes metadata from text while preserving content
 */
function cleanText(text: string): string {
  // Remove common artifacts
  let cleaned = text
    .replace(/\s+/g, ' ')  // Normalize whitespace
    .replace(/^\d+\s+/, '')  // Remove leading page numbers
    .replace(/\[\d+\]/g, '')  // Remove inline citations
    .replace(/\s*\([^)]*\d{4}[^)]*\)/g, '')  // Remove year citations like (Smith 2020)
    .trim();
  
  return cleaned;
}

// ============================================================================
// DOCUMENT TYPE DETECTION
// ============================================================================

/**
 * Analyzes text to determine its document type
 */
function detectDocumentType(text: string): DocumentType {
  const scores: Record<DocumentType, number> = {
    academic: 0,
    technical: 0,
    conversational: 0,
    narrative: 0,
    mixed: 0
  };
  
  // Academic signals
  const academicPatterns = [
    /\babstract\b/i,
    /\btheorem\b/i,
    /\bproof\b/i,
    /\blemma\b/i,
    /\bproposition\b/i,
    /\bcorollary\b/i,
    /et al\./i,
    /\[\d+\]/,
    /we (prove|show|demonstrate)/i,
    /\bequation\b/i,
  ];
  scores.academic = academicPatterns.filter(p => p.test(text)).length;
  
  // Technical signals
  const technicalPatterns = [
    /```/,
    /function\s+\w+\s*\(/,
    /class\s+\w+/,
    /^import\s+/m,
    /const\s+\w+\s*=/,
    /=>/,
    /\breturn\b/,
    /\bif\s*\(/,
  ];
  scores.technical = technicalPatterns.filter(p => p.test(text)).length;
  
  // Conversational signals
  const conversationalPatterns = [
    /^(User|Human|Assistant|Claude|AI):/im,
    /\b(I think|I believe|you're right|good point|makes sense)\b/i,
    /^(yes|no|yeah|okay|ok|sure|right)\b/im,
    /\b(thanks|thank you|please)\b/i,
    /!$/m,
  ];
  scores.conversational = conversationalPatterns.filter(p => p.test(text)).length;
  
  // Narrative signals
  const narrativePatterns = [
    /\b(he|she|they) (said|thought|felt|walked|looked)/i,
    /\bonce upon\b/i,
    /\b(story|tale|narrative|chapter)\b/i,
    /"[^"]+"/,
    /\b(morning|evening|night|day) (came|arrived|passed)/i,
  ];
  scores.narrative = narrativePatterns.filter(p => p.test(text)).length;
  
  // Find highest score
  let maxType: DocumentType = 'mixed';
  let maxScore = 2;  // Minimum threshold
  
  for (const [type, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      maxType = type as DocumentType;
    }
  }
  
  return maxType;
}

/**
 * Gets configuration for a document type
 */
function getDocumentTypeConfig(type: DocumentType): DocumentTypeConfig {
  const configs: Record<DocumentType, DocumentTypeConfig> = {
    academic: {
      sectionWeight: 1.5,
      defaultTag: 'REFLECTION',
      minArcLength: 3,
      maxArcLength: 8,
    },
    technical: {
      sectionWeight: 0.8,
      defaultTag: 'CLARIFICATION',
      minArcLength: 2,
      maxArcLength: 6,
    },
    conversational: {
      sectionWeight: 0.3,
      defaultTag: 'REFLECTION',
      minArcLength: 2,
      maxArcLength: 5,
      useTurnBoundaries: true,
    },
    narrative: {
      sectionWeight: 0.5,
      defaultTag: 'REFLECTION',
      minArcLength: 3,
      maxArcLength: 7,
    },
    mixed: {
      sectionWeight: 1.0,
      defaultTag: 'REFLECTION',
      minArcLength: 3,
      maxArcLength: 6,
    }
  };
  
  return configs[type];
}

// ============================================================================
// SENTENCE AND UNIT DETECTION
// ============================================================================

/**
 * Splits text into sentences, handling abbreviations and edge cases
 */
function splitIntoSentences(text: string): string[] {
  // Common abbreviations that shouldn't end sentences
  const abbreviations = [
    'Dr', 'Mr', 'Mrs', 'Ms', 'Prof', 'Jr', 'Sr',
    'vs', 'etc', 'i.e', 'e.g', 'cf', 'al',
    'Fig', 'Eq', 'Ref', 'Ch', 'Sec', 'Vol',
    'Inc', 'Corp', 'Ltd', 'Co'
  ];
  
  // Protect abbreviations
  let protected_ = text;
  for (const abbr of abbreviations) {
    const pattern = new RegExp(`\\b${abbr}\\.`, 'gi');
    protected_ = protected_.replace(pattern, `${abbr}<<<DOT>>>`);
  }
  
  // Split on sentence boundaries
  const sentences = protected_
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map(s => s.replace(/<<<DOT>>>/g, '.').trim())
    .filter(s => s.length > 0);
  
  return sentences;
}

/**
 * Detects if there's a topic shift between sentences
 */
function isTopicShift(current: string, next: string): boolean {
  const shiftMarkers = [
    /^(now|next|another|additionally|furthermore|moreover)\b/i,
    /^(turning to|moving on|let us now)\b/i,
    /^(in this (section|chapter|part))\b/i,
    /^(the (first|second|third|next|final|last))\b/i,
    /^(finally|lastly)\b/i,
    /^(on a (different|separate|related) note)\b/i,
  ];
  
  return shiftMarkers.some(p => p.test(next.trim()));
}

/**
 * Detects if there's a rhetorical function shift between sentences
 */
function isRhetoricalShift(current: string, next: string): boolean {
  const currentTag = classifyRhetoricalFunction(current);
  const nextTag = classifyRhetoricalFunction(next);
  
  // Major shifts that warrant new unit boundaries
  const majorShifts: [ArcTag, ArcTag][] = [
    ['REFLECTION', 'CHALLENGE'],
    ['CHALLENGE', 'SYNTHESIS'],
    ['SYNTHESIS', 'PROMPT'],
    ['CLARIFICATION', 'CHALLENGE'],
    ['PROMPT', 'CLARIFICATION'],
  ];
  
  return majorShifts.some(([from, to]) => 
    currentTag === from && nextTag === to
  );
}

/**
 * Assesses how complete a thought unit is (0-1)
 */
function assessCompleteness(sentences: string[]): number {
  const text = sentences.join(' ');
  let score = 0.5;  // Base score
  
  // Complete sentences end with proper punctuation
  if (/[.!?]$/.test(text)) score += 0.2;
  
  // Has a subject and verb (basic sentence structure)
  if (/\b(is|are|was|were|has|have|does|do|will|can|should)\b/i.test(text)) score += 0.1;
  
  // Not a fragment (has reasonable length)
  const wordCount = text.split(/\s+/).length;
  if (wordCount >= 8) score += 0.1;
  if (wordCount >= 15) score += 0.1;
  
  // Penalize if it seems incomplete
  if (/^(and|or|but|so|because|if|when|while|although)\b/i.test(text)) score -= 0.2;
  if (/:$/.test(text)) score -= 0.2;  // Ends with colon, expecting more
  
  return Math.max(0, Math.min(1, score));
}

/**
 * Classifies the type of a semantic unit
 */
function classifyUnitType(text: string): SemanticUnit['type'] {
  if (/\?$/.test(text) || /^(what|how|why|who|when|where|which)\b/i.test(text)) {
    return 'question';
  }
  if (/is (defined|denoted|called|known) as/i.test(text) || /\bdefine\b/i.test(text)) {
    return 'definition';
  }
  if (/for (example|instance)|e\.g\.|such as/i.test(text)) {
    return 'example';
  }
  if (/^(however|but|therefore|thus|hence|consequently|moreover|furthermore)/i.test(text)) {
    return 'transition';
  }
  if (/this (paper|book|section|chapter|work)/i.test(text)) {
    return 'meta';
  }
  return 'assertion';
}

/**
 * Detects semantic boundaries in text, producing meaningful units
 */
function detectSemanticBoundaries(text: string): SemanticUnit[] {
  const units: SemanticUnit[] = [];
  
  // First split on paragraph boundaries
  const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  
  for (const para of paragraphs) {
    const cleaned = cleanText(para);
    
    // Skip metadata paragraphs
    if (isMetadata(cleaned)) continue;
    
    // Skip very short paragraphs (likely headers or artifacts)
    if (cleaned.length < 30) continue;
    
    const sentences = splitIntoSentences(cleaned);
    
    let currentUnit: string[] = [];
    
    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i];
      const nextSentence = sentences[i + 1];
      
      // Skip metadata sentences
      if (isMetadata(sentence)) continue;
      
      currentUnit.push(sentence);
      
      // Determine if we should close this unit
      const shouldClose = 
        !nextSentence ||  // Last sentence in paragraph
        isTopicShift(sentence, nextSentence) ||
        isRhetoricalShift(sentence, nextSentence) ||
        currentUnit.length >= 4;  // Max 4 sentences per unit
      
      if (shouldClose && currentUnit.length > 0) {
        const unitText = currentUnit.join(' ');
        
        // Only add if substantial
        if (unitText.split(/\s+/).length >= 5) {
          units.push({
            text: unitText,
            type: classifyUnitType(unitText),
            completeness: assessCompleteness(currentUnit)
          });
        }
        
        currentUnit = [];
      }
    }
    
    // Handle remaining sentences in paragraph
    if (currentUnit.length > 0) {
      const unitText = currentUnit.join(' ');
      if (unitText.split(/\s+/).length >= 5) {
        units.push({
          text: unitText,
          type: classifyUnitType(unitText),
          completeness: assessCompleteness(currentUnit)
        });
      }
    }
  }
  
  return units;
}

// ============================================================================
// RHETORICAL CLASSIFICATION
// ============================================================================

/**
 * Calculates confidence score for a tag assignment
 */
function calculateConfidence(text: string, tag: ArcTag): number {
  const config = RHETORICAL_MARKERS[tag];
  let score = 0.3;  // Base confidence
  
  // Count pattern matches
  let matchCount = 0;
  for (const pattern of config.patterns) {
    if (pattern.test(text)) {
      matchCount++;
    }
  }
  
  // More matches = higher confidence
  score += Math.min(0.5, matchCount * 0.15);
  
  // Length-based adjustments
  const wordCount = text.split(/\s+/).length;
  if (wordCount >= 15 && wordCount <= 50) {
    score += 0.1;  // Ideal length for most tags
  }
  
  // Tag-specific adjustments
  if (tag === 'PROMPT' && text.endsWith('?')) {
    score += 0.15;
  }
  if (tag === 'CHALLENGE' && /^(however|but|yet)/i.test(text)) {
    score += 0.15;
  }
  if (tag === 'SYNTHESIS' && /^(therefore|thus|hence)/i.test(text)) {
    score += 0.15;
  }
  
  return Math.min(1.0, score);
}

/**
 * Gets the markers that matched for a tag
 */
function getMatchedMarkers(text: string, tag: ArcTag): string[] {
  const config = RHETORICAL_MARKERS[tag];
  const matched: string[] = [];
  
  for (const pattern of config.patterns) {
    if (pattern.test(text)) {
      // Convert regex to human-readable description
      matched.push(pattern.source.substring(0, 30));
    }
  }
  
  return matched;
}

/**
 * Main classification function - determines rhetorical function of text
 */
function classifyRhetoricalFunction(text: string): ArcTag {
  const scores: Record<ArcTag, number> = {
    PROMPT: 0,
    REFLECTION: 0,
    CHALLENGE: 0,
    CLARIFICATION: 0,
    SYNTHESIS: 0,
    AUDIT: 0
  };
  
  // Score each tag based on pattern matches
  for (const [tag, config] of Object.entries(RHETORICAL_MARKERS)) {
    const tagKey = tag as ArcTag;
    
    for (const pattern of config.patterns) {
      if (pattern.test(text)) {
        scores[tagKey] += config.weight;
      }
    }
  }
  
  // Position and structure heuristics
  if (text.endsWith('?')) {
    scores.PROMPT += 0.5;
  }
  
  // Sentence structure heuristics
  const wordCount = text.split(/\s+/).length;
  
  // Short direct questions/problems
  if (wordCount < 20 && scores.PROMPT > 0) {
    scores.PROMPT += 0.3;
  }
  
  // Long detailed explanations often clarifications
  if (wordCount > 40 && scores.CLARIFICATION > 0) {
    scores.CLARIFICATION += 0.2;
  }
  
  // Starting with "we" often reflection or synthesis
  if (/^we\s/i.test(text)) {
    if (scores.SYNTHESIS > scores.REFLECTION) {
      scores.SYNTHESIS += 0.2;
    } else {
      scores.REFLECTION += 0.2;
    }
  }
  
  // Find highest scoring tag
  let maxTag: ArcTag = 'REFLECTION';  // Default
  let maxScore = 0;
  
  for (const [tag, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      maxTag = tag as ArcTag;
    }
  }
  
  // If no strong signal, use context-based inference
  if (maxScore < 0.5) {
    maxTag = inferFromContext(text);
  }
  
  return maxTag;
}

/**
 * Infers tag from context when no explicit markers found
 */
function inferFromContext(text: string): ArcTag {
  // Questions without explicit markers
  if (/^(whether|if)\s/i.test(text)) {
    return 'PROMPT';
  }
  
  // Definitions (X is Y structure)
  if (/^(the |a |an )?\w+\s+(is|are|refers to|means|denotes)/i.test(text)) {
    return 'CLARIFICATION';
  }
  
  // Lists often provide examples (reflection)
  if (/,\s*(and|or)\s*\w+$/i.test(text)) {
    return 'REFLECTION';
  }
  
  // Imperatives can be prompts or synthesis
  if (/^(note|consider|recall|remember|see|observe)\s/i.test(text)) {
    return 'AUDIT';
  }
  
  // Default: most expository text is reflection
  return 'REFLECTION';
}

// ============================================================================
// ARC GROUPING AND VALIDATION
// ============================================================================

/**
 * Groups classified units into coherent dialogic arcs
 */
function groupIntoArcs(
  units: ArcUnit[],
  config: DocumentTypeConfig
): DialogicArc[] {
  const arcs: DialogicArc[] = [];
  let currentArc: ArcUnit[] = [];
  let arcId = 1;
  
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    const nextUnit = units[i + 1];
    
    currentArc.push(unit);
    
    // Determine if arc is complete
    const isComplete = 
      // Natural endings
      (unit.tag === 'SYNTHESIS' && currentArc.length >= config.minArcLength) ||
      (unit.tag === 'AUDIT' && currentArc.length >= config.minArcLength) ||
      // Max length reached
      currentArc.length >= config.maxArcLength ||
      // New prompt starting (unless current arc is tiny)
      (nextUnit?.tag === 'PROMPT' && currentArc.length >= config.minArcLength);
    
    if (isComplete) {
      arcs.push(createArc(currentArc, arcId++, 'mixed'));
      currentArc = [];
    }
  }
  
  // Handle remaining units
  if (currentArc.length > 0) {
    arcs.push(createArc(currentArc, arcId, 'mixed'));
  }
  
  return arcs;
}

/**
 * Creates an arc object with metadata
 */
function createArc(units: ArcUnit[], id: number, docType: DocumentType): DialogicArc {
  const tagCounts: Record<ArcTag, number> = {
    PROMPT: 0,
    REFLECTION: 0,
    CHALLENGE: 0,
    CLARIFICATION: 0,
    SYNTHESIS: 0,
    AUDIT: 0
  };
  
  let totalConfidence = 0;
  
  for (const unit of units) {
    tagCounts[unit.tag]++;
    totalConfidence += unit.confidence;
  }
  
  return {
    id: `arc_${id}`,
    units,
    isValid: true,
    repairs: [],
    metadata: {
      documentType: docType,
      totalConfidence: totalConfidence / units.length,
      tagDistribution: tagCounts
    }
  };
}

/**
 * Validates arc structure and suggests repairs
 */
function validateArcSequence(arc: DialogicArc): DialogicArc {
  const repairs: string[] = [];
  const units = arc.units;
  
  if (units.length === 0) {
    return { ...arc, isValid: false, repairs: ['Empty arc'] };
  }
  
  // Rule 1: Arc should start with PROMPT or REFLECTION
  if (!['PROMPT', 'REFLECTION', 'AUDIT'].includes(units[0].tag)) {
    repairs.push(`Arc starts with ${units[0].tag}, typically starts with PROMPT or REFLECTION`);
  }
  
  // Rule 2: SYNTHESIS before CHALLENGE is unusual (but not invalid)
  const challengeIdx = units.findIndex(u => u.tag === 'CHALLENGE');
  const synthesisIdx = units.findIndex(u => u.tag === 'SYNTHESIS');
  if (synthesisIdx !== -1 && challengeIdx !== -1 && synthesisIdx < challengeIdx) {
    repairs.push('SYNTHESIS appears before CHALLENGE - unusual but may be intentional');
  }
  
  // Rule 3: Should ideally end with SYNTHESIS or AUDIT
  const lastTag = units[units.length - 1].tag;
  if (!['SYNTHESIS', 'AUDIT', 'REFLECTION'].includes(lastTag)) {
    repairs.push(`Arc ends with ${lastTag}, typically ends with SYNTHESIS or resolution`);
  }
  
  // Rule 4: Check for dialogic tension (at least some variety)
  const tags = units.map(u => u.tag);
  const uniqueTags = new Set(tags);
  if (uniqueTags.size < 2 && units.length > 2) {
    repairs.push('Low tag diversity - may lack dialogic tension');
  }
  
  // Rule 5: Very long arcs might need splitting
  if (units.length > 10) {
    repairs.push('Arc is quite long - consider if it should be split');
  }
  
  // Rule 6: No CHALLENGE at all may mean missing dialectic
  if (units.length >= 4 && !units.some(u => u.tag === 'CHALLENGE')) {
    repairs.push('No CHALLENGE found - consider if dialectic tension is missing');
  }
  
  return {
    ...arc,
    isValid: repairs.length === 0,
    repairs
  };
}

// ============================================================================
// MAIN EXPORT FUNCTION
// ============================================================================

/**
 * Main conversion function - converts raw text to dialogic arcs
 * 
 * @param rawText - The input text to convert
 * @param options - Conversion options
 * @returns ConversionResult with arcs and statistics
 */
export function convertToDialogicArcs(
  rawText: string,
  options: ConversionOptions = {}
): ConversionResult {
  const warnings: string[] = [];
  
  // Detect document type if not specified
  const docType = options.documentType ?? detectDocumentType(rawText);
  const config = getDocumentTypeConfig(docType);
  
  // Apply option overrides
  if (options.minArcLength) config.minArcLength = options.minArcLength;
  if (options.maxArcLength) config.maxArcLength = options.maxArcLength;
  
  const minConfidence = options.minConfidence ?? 0.35;
  
  // Step 1: Detect semantic units
  const semanticUnits = detectSemanticBoundaries(rawText);
  
  if (semanticUnits.length === 0) {
    warnings.push('No semantic units detected - text may be too short or mostly metadata');
    return {
      arcs: [],
      stats: {
        totalUnits: 0,
        filteredUnits: 0,
        arcCount: 0,
        avgConfidence: 0,
        avgArcLength: 0,
        documentType: docType
      },
      warnings
    };
  }
  
  // Step 2: Classify each unit
  const classifiedUnits: ArcUnit[] = semanticUnits
    .filter(u => u.completeness > 0.4)
    .map(u => {
      const tag = classifyRhetoricalFunction(u.text);
      return {
        text: u.text,
        tag,
        confidence: calculateConfidence(u.text, tag),
        markers: getMatchedMarkers(u.text, tag)
      };
    })
    .filter(u => u.confidence >= minConfidence);
  
  const filteredCount = semanticUnits.length - classifiedUnits.length;
  if (filteredCount > semanticUnits.length * 0.5) {
    warnings.push(`Filtered ${filteredCount} low-confidence units (>${Math.round(filteredCount/semanticUnits.length*100)}%)`);
  }
  
  // Step 3: Group into arcs
  let arcs = groupIntoArcs(classifiedUnits, config);
  
  // Step 4: Update document type in arc metadata
  arcs = arcs.map(arc => ({
    ...arc,
    metadata: { ...arc.metadata, documentType: docType }
  }));
  
  // Step 5: Validate if requested
  if (options.validateArcs) {
    arcs = arcs.map(validateArcSequence);
    
    const invalidCount = arcs.filter(a => !a.isValid).length;
    if (invalidCount > 0) {
      warnings.push(`${invalidCount} arcs have structural issues (see arc.repairs)`);
    }
  }
  
  // Calculate statistics
  const totalConfidence = classifiedUnits.reduce((sum, u) => sum + u.confidence, 0);
  const avgConfidence = classifiedUnits.length > 0 ? totalConfidence / classifiedUnits.length : 0;
  const avgArcLength = arcs.length > 0 ? classifiedUnits.length / arcs.length : 0;
  
  if (options.verbose) {
    console.log(`[SemanticArcConverter] Document type: ${docType}`);
    console.log(`[SemanticArcConverter] Semantic units: ${semanticUnits.length}`);
    console.log(`[SemanticArcConverter] Classified units: ${classifiedUnits.length}`);
    console.log(`[SemanticArcConverter] Arcs created: ${arcs.length}`);
    console.log(`[SemanticArcConverter] Avg confidence: ${avgConfidence.toFixed(3)}`);
  }
  
  return {
    arcs,
    stats: {
      totalUnits: semanticUnits.length,
      filteredUnits: classifiedUnits.length,
      arcCount: arcs.length,
      avgConfidence,
      avgArcLength,
      documentType: docType
    },
    warnings
  };
}

// ============================================================================
// UTILITY EXPORTS
// ============================================================================

/**
 * Exports arcs in format suitable for BioLLM training
 */
export function exportForTraining(result: ConversionResult): {
  arcs: Array<{
    id: string;
    turns: Array<{ tag: ArcTag; content: string }>;
  }>;
  metadata: {
    documentType: DocumentType;
    totalArcs: number;
    avgConfidence: number;
  };
} {
  return {
    arcs: result.arcs.map(arc => ({
      id: arc.id,
      turns: arc.units.map(u => ({
        tag: u.tag,
        content: u.text
      }))
    })),
    metadata: {
      documentType: result.stats.documentType,
      totalArcs: result.stats.arcCount,
      avgConfidence: result.stats.avgConfidence
    }
  };
}

/**
 * Analyzes tag distribution across all arcs
 */
export function analyzeTagDistribution(result: ConversionResult): Record<ArcTag, {
  count: number;
  percentage: number;
  avgConfidence: number;
}> {
  const distribution: Record<ArcTag, { count: number; totalConf: number }> = {
    PROMPT: { count: 0, totalConf: 0 },
    REFLECTION: { count: 0, totalConf: 0 },
    CHALLENGE: { count: 0, totalConf: 0 },
    CLARIFICATION: { count: 0, totalConf: 0 },
    SYNTHESIS: { count: 0, totalConf: 0 },
    AUDIT: { count: 0, totalConf: 0 }
  };
  
  let totalUnits = 0;
  
  for (const arc of result.arcs) {
    for (const unit of arc.units) {
      distribution[unit.tag].count++;
      distribution[unit.tag].totalConf += unit.confidence;
      totalUnits++;
    }
  }
  
  const result_: Record<ArcTag, { count: number; percentage: number; avgConfidence: number }> = {} as any;
  
  for (const [tag, data] of Object.entries(distribution)) {
    result_[tag as ArcTag] = {
      count: data.count,
      percentage: totalUnits > 0 ? (data.count / totalUnits) * 100 : 0,
      avgConfidence: data.count > 0 ? data.totalConf / data.count : 0
    };
  }
  
  return result_;
}

/**
 * Quick check if text is suitable for conversion
 */
export function isConvertible(text: string): {
  suitable: boolean;
  reason?: string;
  estimatedUnits: number;
} {
  const wordCount = text.split(/\s+/).length;
  
  if (wordCount < 50) {
    return { suitable: false, reason: 'Text too short (< 50 words)', estimatedUnits: 0 };
  }
  
  // Quick check for too much metadata
  const lines = text.split('\n');
  const metadataLines = lines.filter(l => isMetadata(l)).length;
  const metadataRatio = metadataLines / lines.length;
  
  if (metadataRatio > 0.7) {
    return { suitable: false, reason: 'Text is mostly metadata', estimatedUnits: 0 };
  }
  
  // Estimate units (rough: ~1 unit per 50-80 words of content)
  const contentWords = wordCount * (1 - metadataRatio);
  const estimatedUnits = Math.floor(contentWords / 65);
  
  return { suitable: true, estimatedUnits };
}

// ============================================================================
// DEFAULT EXPORT
// ============================================================================

export default {
  convertToDialogicArcs,
  exportForTraining,
  analyzeTagDistribution,
  isConvertible,
  detectDocumentType
};
