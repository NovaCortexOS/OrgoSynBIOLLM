/**
 * A2A Agent Type Definitions
 * 
 * Data contracts for the Agent-to-Agent pipeline
 */

export interface RawQuery {
  text: string;
  timestamp: number;
}

export interface CleanedQuery {
  text: string;
  domainHint?: string;
  tokens: string[];
}

export interface ExpandedQuery {
  original: string;
  expanded: string;
  expansionTerms: string[];
  applied: boolean;
}

export interface BabelProjection {
  coordinate: string;
  similarity: number;
}

export interface RetrievedTemplate {
  coordinate: string;
  similarity: number;
  templateText: string;
}

export interface CriticEvaluation {
  score: number;
  rationale?: string;
}

export interface ExpansionFeedback {
  query: CleanedQuery;
  expanded: ExpandedQuery;
  projection: BabelProjection;
  critic: CriticEvaluation;
  timestamp: number;
}

export interface TemplateInfo {
  id: string;
  text: string;
}

export interface CorpusIndex {
  findTemplatesByToken(token: string): TemplateInfo[];
}
