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

const RHETORICAL_MARKERS: Record<ArcTag, RhetoricalMarkerConfig> = {
  PROMPT: {
    patterns: [
      /^(what|how|why|when|where|who|which|can|could|should|would|is|are|does|do|will|has|have)\s/i,
      /\?$/,
      /the (problem|challenge|question|issue|goal|task|objective) (is|with|of)/i,
      /we (need|want|must|should|aim|seek) to/i,
      /(remains|remain) (unclear|unknown|unresolved|open)/i,
      /consider\s/i,
      /let('s| us) (examine|explore|look at|consider|investigate)/i,
      /^(suppose|imagine|assume|given that)/i,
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
      /we (can see|observe|note|notice|find) that/i,
      /it (can be|is) (seen|observed|noted) that/i,
      /(this|that|it) (means|implies|suggests|indicates|shows)/i,
      /empirically/i,
      /(demonstrates?|shows?|reveals?|exhibits?) that/i,
      /the (results?|data|evidence|findings?) (show|indicate|suggest|demonstrate)/i,
      /in other words/i,
      /for (example|instance)/i,
      /such as/i,
      /including/i,
      /e\.g\./i,
      /there (is|are|exists?|have been)/i,
      /(have|has) been (shown|demonstrated|proven)/i,
    ],
    sectionHints: ['results', 'observations', 'findings', 'background', 'related work'],
    weight: 1.0,
    description: 'Observes, describes, provides evidence or examples'
  },
  
  CHALLENGE: {
    patterns: [
      /^(however|but|yet|nevertheless|nonetheless|although|though)/i,
      /on the other hand/i,
      /in contrast/i,
      /contrary to/i,
      /despite (this|that|the)/i,
      /while (this|that|it)/i,
      /the (problem|difficulty|challenge|limitation|drawback|issue) (is|with|of)/i,
      /(fails?|doesn't|does not|cannot|can't) (to |fully |adequately )?/i,
      /unfortunately/i,
      /is (not|n't) (sufficient|adequate|enough|clear)/i,
      /critics (argue|claim|suggest|point out)/i,
      /one (criticism|objection|concern|issue) is/i,
      /it is (unclear|questionable|debatable) (whether|if|that)/i,
      /(this|that) (raises|creates|introduces|presents) (a |the )?(problem|question|issue|concern|tension)/i,
      /at odds with/i,
      /conflicts? with/i,
    ],
    sectionHints: ['limitations', 'challenges', 'discussion', 'critique', 'counterarguments'],
    weight: 1.2,
    description: 'Presents counterpoints, limitations, tensions, or critiques'
  },
  
  CLARIFICATION: {
    patterns: [
      /more (specifically|precisely|exactly|formally)/i,
      /to be (clear|precise|specific|exact|explicit)/i,
      /what (this|we|I) (actually|really|precisely) mean/i,
      /in (particular|detail|depth)/i,
      /specifically/i,
      /namely/i,
      /that is(,| to say)/i,
      /i\.e\./i,
      /we (define|denote|call|refer to)/i,
      /is (defined|denoted|given) (as|by)/i,
      /the (definition|meaning|notion|concept|sense) of/i,
      /by (this|which) we mean/i,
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
      /^(therefore|thus|hence|consequently|accordingly|so,)/i,
      /in (conclusion|summary|sum)/i,
      /to (summarize|conclude|sum up)/i,
      /overall/i,
      /this (framework|approach|method|technique) (allows|enables|provides|offers)/i,
      /combining (these|the|this|all)/i,
      /together,? (these|this|the)/i,
      /by (combining|integrating|unifying)/i,
      /we (have|'ve) (shown|demonstrated|proven|established|developed)/i,
      /this (shows|demonstrates|proves|establishes)/i,
      /the (key|main|central|primary) (insight|point|contribution|result|finding) is/i,
      /this (resolves|addresses|solves|answers)/i,
      /the (solution|answer|resolution) is/i,
    ],
    sectionHints: ['conclusion', 'summary', 'contributions', 'future work', 'discussion'],
    weight: 1.0,
    description: 'Integrates, concludes, or resolves inquiry'
  },
  
  AUDIT: {
    patterns: [
      /we (should|must|will) note that/i,
      /it('s| is) worth (noting|observing|mentioning|pointing out)/i,
      /as (we|I) (mentioned|noted|discussed|said|stated) (earlier|above|before|previously)/i,
      /we (believe|expect|anticipate|conjecture|hypothesize|speculate)/i,
      /it (seems|appears) (that|to)/i,
      /evidence suggests/i,
      /it is (likely|possible|probable) that/i,
      /this (book|paper|work|chapter|section|article) (is|aims|attempts|seeks)/i,
      /the (reader|audience) (should|may|might|can|will)/i,
      /in this (section|chapter|paper|work)/i,
      /we (will|shall) (now|first|next|then)/i,
      /perhaps/i,
      /arguably/i,
      /to some (extent|degree)/i,
    ],
    sectionHints: ['preface', 'acknowledgments', 'notes', 'remarks', 'caveats'],
    weight: 0.8,
    description: 'Meta-commentary on the discourse itself'
  }
};

// Patterns that ALWAYS indicate metadata (regardless of text length)
const STRICT_METADATA_PATTERNS: RegExp[] = [
  /^ISBN[\s\-:]/i,
  /^ISSN[\s\-:]/i,
  /^DOI[\s\-:]/i,
  /©|copyright|\(c\)/i,
  /all rights reserved/i,
  /^\[\d+\]/,
  /^references?$/i,
  /^bibliography$/i,
  /^table of contents/i,
  /^https?:\/\//,
  /^\d{4}$/,
  /^\(\d{4}\)$/,
];

// Patterns that only indicate metadata in SHORT text (< 80 chars)
const SHORT_TEXT_METADATA_PATTERNS: RegExp[] = [
  /springer|wiley|elsevier|ieee|acm/i,
  /university of|department of|institute of/i,
  /\b[A-Z][a-z]+,\s*(USA|UK|Germany|France|China|Japan|Korea|Canada|Australia)/i,
  /et al\.\s*$/,
  /arXiv:\d+\.\d+/i,
  /^chapter \d+/i,
  /^section \d+/i,
  /^appendix [a-z]/i,
  /^figure \d+/i,
  /^table \d+/i,
  /www\.[a-z]+\./i,
  /^[A-Z]\.\s*[A-Z]\.\s*[A-Z][a-z]+$/,
  /^[A-Z][a-z]+,\s*[A-Z]\.\s*[A-Z]?\.?$/,
  /^pp?\.\s*\d+/i,
  /would like to (thank|acknowledge)/i,
  /supported by (grant|NSF|NIH|DARPA)/i,
];

function isMetadata(text: string): boolean {
  const trimmed = text.trim();
  
  // Very short text without punctuation is likely metadata
  if (trimmed.length < 20 && !/[.?!]$/.test(trimmed)) {
    return true;
  }
  
  // Strict patterns always indicate metadata
  if (STRICT_METADATA_PATTERNS.some(pattern => pattern.test(trimmed))) {
    return true;
  }
  
  // Short text with publisher/institution names is metadata
  // But LONGER text mentioning these is actual content
  if (trimmed.length < 80) {
    return SHORT_TEXT_METADATA_PATTERNS.some(pattern => pattern.test(trimmed));
  }
  
  return false;
}

function cleanText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/^\d+\s+/, '')
    .replace(/\[\d+\]/g, '')
    .replace(/\s*\([^)]*\d{4}[^)]*\)/g, '')
    .trim();
}

function detectDocumentType(text: string): DocumentType {
  const scores: Record<DocumentType, number> = {
    academic: 0,
    technical: 0,
    conversational: 0,
    narrative: 0,
    mixed: 0
  };
  
  const academicPatterns = [
    /\babstract\b/i, /\btheorem\b/i, /\bproof\b/i, /\blemma\b/i,
    /\bproposition\b/i, /\bcorollary\b/i, /et al\./i, /\[\d+\]/,
    /we (prove|show|demonstrate)/i, /\bequation\b/i,
  ];
  scores.academic = academicPatterns.filter(p => p.test(text)).length;
  
  const technicalPatterns = [
    /```/, /function\s+\w+\s*\(/, /class\s+\w+/, /^import\s+/m,
    /const\s+\w+\s*=/, /=>/, /\breturn\b/, /\bif\s*\(/,
  ];
  scores.technical = technicalPatterns.filter(p => p.test(text)).length;
  
  const conversationalPatterns = [
    /^(User|Human|Assistant|Claude|AI):/im,
    /\b(I think|I believe|you're right|good point|makes sense)\b/i,
    /^(yes|no|yeah|okay|ok|sure|right)\b/im,
    /\b(thanks|thank you|please)\b/i,
    /!$/m,
  ];
  scores.conversational = conversationalPatterns.filter(p => p.test(text)).length;
  
  const narrativePatterns = [
    /\b(he|she|they) (said|thought|felt|walked|looked)/i,
    /\bonce upon\b/i, /\b(story|tale|narrative|chapter)\b/i,
    /"[^"]+"/,
    /\b(morning|evening|night|day) (came|arrived|passed)/i,
  ];
  scores.narrative = narrativePatterns.filter(p => p.test(text)).length;
  
  let maxType: DocumentType = 'mixed';
  let maxScore = 2;
  
  for (const [type, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      maxType = type as DocumentType;
    }
  }
  
  return maxType;
}

function getDocumentTypeConfig(type: DocumentType): DocumentTypeConfig {
  const configs: Record<DocumentType, DocumentTypeConfig> = {
    academic: { sectionWeight: 1.5, defaultTag: 'REFLECTION', minArcLength: 3, maxArcLength: 8 },
    technical: { sectionWeight: 0.8, defaultTag: 'CLARIFICATION', minArcLength: 2, maxArcLength: 6 },
    conversational: { sectionWeight: 0.3, defaultTag: 'REFLECTION', minArcLength: 2, maxArcLength: 5, useTurnBoundaries: true },
    narrative: { sectionWeight: 0.5, defaultTag: 'REFLECTION', minArcLength: 3, maxArcLength: 7 },
    mixed: { sectionWeight: 1.0, defaultTag: 'REFLECTION', minArcLength: 3, maxArcLength: 6 }
  };
  return configs[type];
}

function splitIntoSentences(text: string): string[] {
  const abbreviations = [
    'Dr', 'Mr', 'Mrs', 'Ms', 'Prof', 'Jr', 'Sr',
    'vs', 'etc', 'i.e', 'e.g', 'cf', 'al',
    'Fig', 'Eq', 'Ref', 'Ch', 'Sec', 'Vol',
    'Inc', 'Corp', 'Ltd', 'Co'
  ];
  
  let protected_ = text;
  for (const abbr of abbreviations) {
    const pattern = new RegExp(`\\b${abbr}\\.`, 'gi');
    protected_ = protected_.replace(pattern, `${abbr}<<<DOT>>>`);
  }
  
  return protected_
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map(s => s.replace(/<<<DOT>>>/g, '.').trim())
    .filter(s => s.length > 0);
}

function classifyRhetoricalFunction(text: string): ArcTag {
  const scores: Record<ArcTag, number> = {
    PROMPT: 0, REFLECTION: 0, CHALLENGE: 0,
    CLARIFICATION: 0, SYNTHESIS: 0, AUDIT: 0
  };
  
  for (const [tag, config] of Object.entries(RHETORICAL_MARKERS)) {
    const tagKey = tag as ArcTag;
    for (const pattern of config.patterns) {
      if (pattern.test(text)) {
        scores[tagKey] += config.weight;
      }
    }
  }
  
  if (text.endsWith('?')) scores.PROMPT += 0.5;
  
  const wordCount = text.split(/\s+/).length;
  if (wordCount < 20 && scores.PROMPT > 0) scores.PROMPT += 0.3;
  if (wordCount > 40 && scores.CLARIFICATION > 0) scores.CLARIFICATION += 0.2;
  
  let maxTag: ArcTag = 'REFLECTION';
  let maxScore = 0;
  
  for (const [tag, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      maxTag = tag as ArcTag;
    }
  }
  
  if (maxScore < 0.5) {
    if (/^(whether|if)\s/i.test(text)) return 'PROMPT';
    if (/^(the |a |an )?\w+\s+(is|are|refers to|means)/i.test(text)) return 'CLARIFICATION';
    if (/,\s*(and|or)\s*\w+$/i.test(text)) return 'REFLECTION';
    if (/^(note|consider|recall|remember|see|observe)\s/i.test(text)) return 'AUDIT';
    return 'REFLECTION';
  }
  
  return maxTag;
}

function isTopicShift(current: string, next: string): boolean {
  const shiftMarkers = [
    /^(now|next|another|additionally|furthermore|moreover)\b/i,
    /^(turning to|moving on|let us now)\b/i,
    /^(in this (section|chapter|part))\b/i,
    /^(the (first|second|third|next|final|last))\b/i,
    /^(finally|lastly)\b/i,
  ];
  return shiftMarkers.some(p => p.test(next.trim()));
}

function isRhetoricalShift(current: string, next: string): boolean {
  const currentTag = classifyRhetoricalFunction(current);
  const nextTag = classifyRhetoricalFunction(next);
  
  const majorShifts: [ArcTag, ArcTag][] = [
    ['REFLECTION', 'CHALLENGE'],
    ['CHALLENGE', 'SYNTHESIS'],
    ['SYNTHESIS', 'PROMPT'],
    ['CLARIFICATION', 'CHALLENGE'],
  ];
  
  return majorShifts.some(([from, to]) => currentTag === from && nextTag === to);
}

function assessCompleteness(sentences: string[]): number {
  const text = sentences.join(' ');
  let score = 0.5;
  
  if (/[.!?]$/.test(text)) score += 0.2;
  if (/\b(is|are|was|were|has|have|does|do|will|can|should)\b/i.test(text)) score += 0.1;
  
  const wordCount = text.split(/\s+/).length;
  if (wordCount >= 8) score += 0.1;
  if (wordCount >= 15) score += 0.1;
  
  if (/^(and|or|but|so|because|if|when|while|although)\b/i.test(text)) score -= 0.2;
  if (/:$/.test(text)) score -= 0.2;
  
  return Math.max(0, Math.min(1, score));
}

function classifyUnitType(text: string): SemanticUnit['type'] {
  if (/\?$/.test(text) || /^(what|how|why|who|when|where|which)\b/i.test(text)) return 'question';
  if (/is (defined|denoted|called|known) as/i.test(text) || /\bdefine\b/i.test(text)) return 'definition';
  if (/for (example|instance)|e\.g\.|such as/i.test(text)) return 'example';
  if (/^(however|but|therefore|thus|hence|consequently|moreover|furthermore)/i.test(text)) return 'transition';
  if (/this (paper|book|section|chapter|work)/i.test(text)) return 'meta';
  return 'assertion';
}

function detectSemanticBoundaries(text: string): SemanticUnit[] {
  const units: SemanticUnit[] = [];
  
  // First try splitting on double newlines
  let paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  
  // If only one paragraph, try splitting on explicit section headers
  if (paragraphs.length <= 1) {
    const sectionPattern = /\n(?=(?:PROMPT|REFLECTION|CHALLENGE|CLARIFICATION|SYNTHESIS|AUDIT|Conclusion|Furthermore|However|Therefore|Thus|Moreover)\b)/gi;
    const sectionSplit = text.split(sectionPattern).filter(p => p.trim().length > 0);
    if (sectionSplit.length > paragraphs.length) {
      paragraphs = sectionSplit;
    }
  }
  
  // If still only one paragraph and it's very long, try single newlines
  if (paragraphs.length <= 1 && text.length > 500) {
    const singleNewlineSplit = text.split(/\n/).filter(p => p.trim().length > 30);
    if (singleNewlineSplit.length > 2) {
      paragraphs = singleNewlineSplit;
    }
  }
  
  for (const para of paragraphs) {
    const cleaned = cleanText(para);
    if (isMetadata(cleaned)) continue;
    if (cleaned.length < 30) continue;
    
    const sentences = splitIntoSentences(cleaned);
    let currentUnit: string[] = [];
    
    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i];
      const nextSentence = sentences[i + 1];
      
      if (isMetadata(sentence)) continue;
      
      currentUnit.push(sentence);
      
      const shouldClose = 
        !nextSentence ||
        isTopicShift(sentence, nextSentence) ||
        isRhetoricalShift(sentence, nextSentence) ||
        currentUnit.length >= 4;
      
      if (shouldClose && currentUnit.length > 0) {
        const unitText = currentUnit.join(' ');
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

function calculateConfidence(text: string, tag: ArcTag): number {
  const config = RHETORICAL_MARKERS[tag];
  let score = 0.3;
  
  let matchCount = 0;
  for (const pattern of config.patterns) {
    if (pattern.test(text)) matchCount++;
  }
  
  score += Math.min(0.5, matchCount * 0.15);
  
  const wordCount = text.split(/\s+/).length;
  if (wordCount >= 15 && wordCount <= 50) score += 0.1;
  
  if (tag === 'PROMPT' && text.endsWith('?')) score += 0.15;
  if (tag === 'CHALLENGE' && /^(however|but|yet)/i.test(text)) score += 0.15;
  if (tag === 'SYNTHESIS' && /^(therefore|thus|hence)/i.test(text)) score += 0.15;
  
  return Math.min(1.0, score);
}

function getMatchedMarkers(text: string, tag: ArcTag): string[] {
  const config = RHETORICAL_MARKERS[tag];
  const matched: string[] = [];
  
  for (const pattern of config.patterns) {
    if (pattern.test(text)) {
      matched.push(pattern.source.substring(0, 30));
    }
  }
  
  return matched;
}

function groupIntoArcs(units: ArcUnit[], config: DocumentTypeConfig): DialogicArc[] {
  const arcs: DialogicArc[] = [];
  let currentArc: ArcUnit[] = [];
  let arcId = 1;
  
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    const nextUnit = units[i + 1];
    
    currentArc.push(unit);
    
    const isComplete = 
      (unit.tag === 'SYNTHESIS' && currentArc.length >= config.minArcLength) ||
      (unit.tag === 'AUDIT' && currentArc.length >= config.minArcLength) ||
      currentArc.length >= config.maxArcLength ||
      (nextUnit?.tag === 'PROMPT' && currentArc.length >= config.minArcLength);
    
    if (isComplete) {
      arcs.push(createArc(currentArc, arcId++, 'mixed'));
      currentArc = [];
    }
  }
  
  if (currentArc.length > 0) {
    arcs.push(createArc(currentArc, arcId, 'mixed'));
  }
  
  return arcs;
}

function createArc(units: ArcUnit[], id: number, docType: DocumentType): DialogicArc {
  const tagCounts: Record<ArcTag, number> = {
    PROMPT: 0, REFLECTION: 0, CHALLENGE: 0,
    CLARIFICATION: 0, SYNTHESIS: 0, AUDIT: 0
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

function validateArcSequence(arc: DialogicArc): DialogicArc {
  const repairs: string[] = [];
  const units = arc.units;
  
  if (units.length === 0) {
    return { ...arc, isValid: false, repairs: ['Empty arc'] };
  }
  
  if (!['PROMPT', 'REFLECTION', 'AUDIT'].includes(units[0].tag)) {
    repairs.push(`Arc starts with ${units[0].tag}, typically starts with PROMPT or REFLECTION`);
  }
  
  const challengeIdx = units.findIndex(u => u.tag === 'CHALLENGE');
  const synthesisIdx = units.findIndex(u => u.tag === 'SYNTHESIS');
  if (synthesisIdx !== -1 && challengeIdx !== -1 && synthesisIdx < challengeIdx) {
    repairs.push('SYNTHESIS appears before CHALLENGE - unusual but may be intentional');
  }
  
  const lastTag = units[units.length - 1].tag;
  if (!['SYNTHESIS', 'AUDIT', 'REFLECTION'].includes(lastTag)) {
    repairs.push(`Arc ends with ${lastTag}, typically ends with SYNTHESIS or resolution`);
  }
  
  const tags = units.map(u => u.tag);
  const uniqueTags = new Set(tags);
  if (uniqueTags.size < 2 && units.length > 2) {
    repairs.push('Low tag diversity - may lack dialogic tension');
  }
  
  if (units.length > 10) {
    repairs.push('Arc is quite long - consider if it should be split');
  }
  
  if (units.length >= 4 && !units.some(u => u.tag === 'CHALLENGE')) {
    repairs.push('No CHALLENGE found - consider if dialectic tension is missing');
  }
  
  return { ...arc, isValid: repairs.length === 0, repairs };
}

export function convertToDialogicArcs(
  rawText: string,
  options: ConversionOptions = {}
): ConversionResult {
  const warnings: string[] = [];
  
  const docType = options.documentType ?? detectDocumentType(rawText);
  const config = getDocumentTypeConfig(docType);
  
  if (options.minArcLength) config.minArcLength = options.minArcLength;
  if (options.maxArcLength) config.maxArcLength = options.maxArcLength;
  
  const minConfidence = options.minConfidence ?? 0.35;
  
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
  
  let arcs = groupIntoArcs(classifiedUnits, config);
  
  arcs = arcs.map(arc => ({
    ...arc,
    metadata: { ...arc.metadata, documentType: docType }
  }));
  
  if (options.validateArcs) {
    arcs = arcs.map(validateArcSequence);
    
    const invalidCount = arcs.filter(a => !a.isValid).length;
    if (invalidCount > 0) {
      warnings.push(`${invalidCount} arcs have structural issues (see arc.repairs)`);
    }
  }
  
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
  
  const result_: Record<ArcTag, { count: number; percentage: number; avgConfidence: number }> = {} as Record<ArcTag, { count: number; percentage: number; avgConfidence: number }>;
  
  for (const [tag, data] of Object.entries(distribution)) {
    result_[tag as ArcTag] = {
      count: data.count,
      percentage: totalUnits > 0 ? (data.count / totalUnits) * 100 : 0,
      avgConfidence: data.count > 0 ? data.totalConf / data.count : 0
    };
  }
  
  return result_;
}

export function isConvertible(text: string): {
  suitable: boolean;
  reason?: string;
  estimatedUnits: number;
} {
  const wordCount = text.split(/\s+/).length;
  
  if (wordCount < 50) {
    return { suitable: false, reason: 'Text too short (< 50 words)', estimatedUnits: 0 };
  }
  
  const lines = text.split('\n');
  const metadataLines = lines.filter(l => isMetadata(l)).length;
  const metadataRatio = metadataLines / lines.length;
  
  if (metadataRatio > 0.7) {
    return { suitable: false, reason: 'Text is mostly metadata', estimatedUnits: 0 };
  }
  
  const contentWords = wordCount * (1 - metadataRatio);
  const estimatedUnits = Math.floor(contentWords / 65);
  
  return { suitable: true, estimatedUnits };
}

/**
 * Analyze a single text segment and return its arc tag with confidence
 * This is the receipt-producing function for semantic classification
 */
export function classifyTurn(text: string): {
  tag: ArcTag;
  confidence: number;
  markers: string[];
  scores: Record<ArcTag, number>;
} {
  const scores: Record<ArcTag, number> = {
    PROMPT: 0, REFLECTION: 0, CHALLENGE: 0,
    CLARIFICATION: 0, SYNTHESIS: 0, AUDIT: 0
  };
  
  const markers: string[] = [];
  
  for (const [tag, config] of Object.entries(RHETORICAL_MARKERS)) {
    const tagKey = tag as ArcTag;
    for (const pattern of config.patterns) {
      const match = text.match(pattern);
      if (match) {
        scores[tagKey] += config.weight;
        markers.push(`${tag}:${match[0].slice(0, 30)}`);
      }
    }
  }
  
  if (text.endsWith('?')) {
    scores.PROMPT += 0.5;
    markers.push('PROMPT:ends_with_?');
  }
  
  const wordCount = text.split(/\s+/).length;
  if (wordCount < 20 && scores.PROMPT > 0) scores.PROMPT += 0.3;
  if (wordCount > 40 && scores.CLARIFICATION > 0) scores.CLARIFICATION += 0.2;
  
  let maxTag: ArcTag = 'REFLECTION';
  let maxScore = 0;
  
  for (const [tag, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      maxTag = tag as ArcTag;
    }
  }
  
  if (maxScore < 0.5) {
    if (/^(whether|if)\s/i.test(text)) {
      maxTag = 'PROMPT';
      markers.push('PROMPT:conditional_start');
    } else if (/^(the |a |an )?\w+\s+(is|are|refers to|means)/i.test(text)) {
      maxTag = 'CLARIFICATION';
      markers.push('CLARIFICATION:definition_pattern');
    } else if (/,\s*(and|or)\s*\w+$/i.test(text)) {
      maxTag = 'REFLECTION';
    } else if (/^(note|consider|recall|remember|see|observe)\s/i.test(text)) {
      maxTag = 'AUDIT';
      markers.push('AUDIT:meta_verb');
    }
  }
  
  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
  const confidence = totalScore > 0 ? Math.min(1, maxScore / Math.max(1, totalScore) + 0.3) : 0.4;
  
  return { tag: maxTag, confidence, markers, scores };
}

export default {
  convertToDialogicArcs,
  exportForTraining,
  analyzeTagDistribution,
  isConvertible,
  detectDocumentType,
  classifyTurn
};
