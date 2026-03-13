#!/usr/bin/env node
/**
 * test-converter.js
 * Standalone test of semantic arc conversion logic
 */

// ============================================================================
// RHETORICAL MARKERS (inline for standalone test)
// ============================================================================

const RHETORICAL_MARKERS = {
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
    ],
    weight: 1.0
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
    ],
    weight: 1.0
  },
  
  CHALLENGE: {
    patterns: [
      /^(however|but|yet|nevertheless|nonetheless|although|though)/i,
      /on the other hand/i,
      /in contrast/i,
      /contrary to/i,
      /despite (this|that|the)/i,
      /the (problem|difficulty|challenge|limitation|drawback|issue) (is|with|of)/i,
      /(fails?|doesn't|does not|cannot|can't) (to |fully |adequately )?/i,
      /unfortunately/i,
      /is (not|n't) (sufficient|adequate|enough|clear)/i,
      /it is (unclear|questionable|debatable) (whether|if|that)/i,
    ],
    weight: 1.2
  },
  
  CLARIFICATION: {
    patterns: [
      /more (specifically|precisely|exactly|formally)/i,
      /to be (clear|precise|specific|exact|explicit)/i,
      /in (particular|detail|depth)/i,
      /specifically/i,
      /namely/i,
      /that is(,| to say)/i,
      /i\.e\./i,
      /we (define|denote|call|refer to)/i,
      /is (defined|denoted|given) (as|by)/i,
      /the (definition|meaning|notion|concept|sense) of/i,
      /formally/i,
      /mathematically/i,
    ],
    weight: 1.0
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
      /we (have|'ve) (shown|demonstrated|proven|established|developed)/i,
      /this (shows|demonstrates|proves|establishes)/i,
      /the (key|main|central|primary) (insight|point|contribution|result|finding) is/i,
      /this (resolves|addresses|solves|answers)/i,
    ],
    weight: 1.0
  },
  
  AUDIT: {
    patterns: [
      /we (should|must|will) note that/i,
      /it('s| is) worth (noting|observing|mentioning|pointing out)/i,
      /as (we|I) (mentioned|noted|discussed|said|stated) (earlier|above|before|previously)/i,
      /we (believe|expect|anticipate|conjecture|hypothesize|speculate)/i,
      /it (seems|appears) (that|to)/i,
      /this (book|paper|work|chapter|section|article) (is|aims|attempts|seeks)/i,
      /the (reader|audience) (should|may|might|can|will)/i,
      /in this (section|chapter|paper|work)/i,
    ],
    weight: 0.8
  }
};

const METADATA_PATTERNS = [
  /^ISBN[\s\-:]/i,
  /^ISSN[\s\-:]/i,
  /©|copyright|\(c\)/i,
  /springer|wiley|elsevier|ieee/i,
  /university of|department of/i,
  /^\[\d+\]/,
  /^references?$/i,
  /^chapter \d+/i,
  /^https?:\/\//,
  /^[A-Z]\.\s*[A-Z]\.\s*[A-Z][a-z]+$/,
  /^\d{4}$/,
  /arXiv:\d+\.\d+/i,
];

// ============================================================================
// CORE FUNCTIONS
// ============================================================================

function isMetadata(text) {
  const trimmed = text.trim();
  if (trimmed.length < 20 && !/[.?!]$/.test(trimmed)) return true;
  return METADATA_PATTERNS.some(p => p.test(trimmed));
}

function cleanText(text) {
  return text
    .replace(/\s+/g, ' ')
    .replace(/^\d+\s+/, '')
    .replace(/\[\d+\]/g, '')
    .trim();
}

function classifyRhetoricalFunction(text) {
  const scores = {
    PROMPT: 0,
    REFLECTION: 0,
    CHALLENGE: 0,
    CLARIFICATION: 0,
    SYNTHESIS: 0,
    AUDIT: 0
  };
  
  for (const [tag, config] of Object.entries(RHETORICAL_MARKERS)) {
    for (const pattern of config.patterns) {
      if (pattern.test(text)) {
        scores[tag] += config.weight;
      }
    }
  }
  
  // Extra heuristics
  if (text.endsWith('?')) scores.PROMPT += 0.5;
  
  const wordCount = text.split(/\s+/).length;
  if (wordCount < 20 && scores.PROMPT > 0) scores.PROMPT += 0.3;
  if (wordCount > 40 && scores.CLARIFICATION > 0) scores.CLARIFICATION += 0.2;
  
  // Find max
  let maxTag = 'REFLECTION';
  let maxScore = 0;
  
  for (const [tag, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      maxTag = tag;
    }
  }
  
  // Default inference if no strong signal
  if (maxScore < 0.5) {
    if (/^(whether|if)\s/i.test(text)) return 'PROMPT';
    if (/^(the |a |an )?\w+\s+(is|are|refers to|means)/i.test(text)) return 'CLARIFICATION';
    return 'REFLECTION';
  }
  
  return maxTag;
}

function calculateConfidence(text, tag) {
  const config = RHETORICAL_MARKERS[tag];
  let score = 0.3;
  
  let matchCount = 0;
  for (const pattern of config.patterns) {
    if (pattern.test(text)) matchCount++;
  }
  
  score += Math.min(0.5, matchCount * 0.15);
  
  if (tag === 'PROMPT' && text.endsWith('?')) score += 0.15;
  if (tag === 'CHALLENGE' && /^(however|but|yet)/i.test(text)) score += 0.15;
  if (tag === 'SYNTHESIS' && /^(therefore|thus|hence)/i.test(text)) score += 0.15;
  
  return Math.min(1.0, score);
}

function splitIntoSentences(text) {
  const abbreviations = ['Dr', 'Mr', 'Mrs', 'Ms', 'Prof', 'Jr', 'Sr', 'vs', 'etc', 'i.e', 'e.g'];
  let protected_ = text;
  for (const abbr of abbreviations) {
    protected_ = protected_.replace(new RegExp(`\\b${abbr}\\.`, 'gi'), `${abbr}<<<DOT>>>`);
  }
  
  return protected_
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map(s => s.replace(/<<<DOT>>>/g, '.').trim())
    .filter(s => s.length > 0);
}

function detectSemanticBoundaries(text) {
  const units = [];
  const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  
  for (const para of paragraphs) {
    const cleaned = cleanText(para);
    if (isMetadata(cleaned)) continue;
    if (cleaned.length < 30) continue;
    
    const sentences = splitIntoSentences(cleaned);
    let currentUnit = [];
    
    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i];
      if (isMetadata(sentence)) continue;
      
      currentUnit.push(sentence);
      
      const nextSentence = sentences[i + 1];
      const shouldClose = !nextSentence || currentUnit.length >= 3;
      
      if (shouldClose && currentUnit.length > 0) {
        const unitText = currentUnit.join(' ');
        if (unitText.split(/\s+/).length >= 5) {
          units.push({ text: unitText });
        }
        currentUnit = [];
      }
    }
    
    if (currentUnit.length > 0) {
      const unitText = currentUnit.join(' ');
      if (unitText.split(/\s+/).length >= 5) {
        units.push({ text: unitText });
      }
    }
  }
  
  return units;
}

function convertToDialogicArcs(rawText) {
  const semanticUnits = detectSemanticBoundaries(rawText);
  
  const classifiedUnits = semanticUnits.map(u => {
    const tag = classifyRhetoricalFunction(u.text);
    return {
      text: u.text,
      tag,
      confidence: calculateConfidence(u.text, tag)
    };
  }).filter(u => u.confidence >= 0.35);
  
  // Group into arcs (simple: split on SYNTHESIS or every 6 units)
  const arcs = [];
  let currentArc = [];
  let arcId = 1;
  
  for (let i = 0; i < classifiedUnits.length; i++) {
    const unit = classifiedUnits[i];
    currentArc.push(unit);
    
    const isComplete = 
      (unit.tag === 'SYNTHESIS' && currentArc.length >= 3) ||
      currentArc.length >= 6 ||
      (classifiedUnits[i + 1]?.tag === 'PROMPT' && currentArc.length >= 2);
    
    if (isComplete) {
      arcs.push({ id: `arc_${arcId++}`, units: currentArc });
      currentArc = [];
    }
  }
  
  if (currentArc.length > 0) {
    arcs.push({ id: `arc_${arcId}`, units: currentArc });
  }
  
  return { arcs };
}

// ============================================================================
// TEST
// ============================================================================

const SAMPLE_TEXT = `
Neural networks are known to have non-convex loss function surfaces, and often 
handle very high-dimensional data, which adds to the complexity of their analysis 
and makes sound theoretical results difficult to achieve.

Furthermore, there does not exist a standard and compact algebraic framework for 
neural network researchers to operate within. This book begins to address the 
latter issue, with the hope that the framework developed here can be used to 
answer challenging questions about the theoretical details of neural networks 
in the near future.

However, at this point we do not have a full rigorous understanding of why DNNs 
work so well, and how exactly to construct neural networks that perform well for 
a specific problem. This book is meant as a first step towards forming this 
rigorous understanding.

We hope that this framework will serve as a common mathematical language for 
theoretical neural network researchers—something which currently does not exist—
and spur further work into the analytical properties of DNNs.

In conclusion, we develop a generic mathematical framework for representing neural 
networks and demonstrate how this framework can be used to represent specific 
neural network architectures.
`;

console.log('=' .repeat(70));
console.log('SEMANTIC ARC CONVERTER - STANDALONE TEST');
console.log('=' .repeat(70));

const result = convertToDialogicArcs(SAMPLE_TEXT);

console.log(`\nGenerated ${result.arcs.length} arcs:\n`);

for (const arc of result.arcs) {
  console.log(`[${arc.id}]`);
  for (const unit of arc.units) {
    const preview = unit.text.substring(0, 65) + (unit.text.length > 65 ? '...' : '');
    console.log(`  ${unit.tag.padEnd(13)} (${unit.confidence.toFixed(2)}) "${preview}"`);
  }
  console.log();
}

// Compare with mechanical
console.log('\n--- COMPARISON ---');
console.log('\nMechanical converter would produce (cycling through tags):');
const mechanicalTags = ['PROMPT', 'REFLECTION', 'CLARIFICATION', 'SYNTHESIS'];
const paragraphs = SAMPLE_TEXT.split(/\n\s*\n/).filter(p => p.trim().length > 20);
paragraphs.slice(0, 5).forEach((p, i) => {
  const tag = mechanicalTags[i % 4];
  const preview = p.trim().substring(0, 50);
  console.log(`  ${tag.padEnd(13)} "${preview}..."`);
});

console.log('\nSemantic converter produces (based on rhetorical function):');
result.arcs.forEach(arc => {
  arc.units.forEach(u => {
    const preview = u.text.substring(0, 50);
    console.log(`  ${u.tag.padEnd(13)} "${preview}..."`);
  });
});

console.log('\n' + '=' .repeat(70));
console.log('KEY DIFFERENCE: Semantic tags reflect WHAT THE TEXT DOES');
console.log('- "Furthermore, there does not exist..." → CHALLENGE (not REFLECTION)');
console.log('- "However, at this point..." → CHALLENGE (correctly identified)');
console.log('- "In conclusion, we develop..." → SYNTHESIS (correctly identified)');
console.log('=' .repeat(70));
