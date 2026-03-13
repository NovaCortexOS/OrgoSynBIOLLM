/**
 * A2A Agent Pipeline
 * 
 * Exports all agents and provides a unified pipeline function.
 */

export * from './types';
export { InterfaceAgent, interfaceAgent } from './interface-agent';
export { ExpansionAgent, expansionAgent } from './expansion-agent';
export { ConfidenceGateAgent, confidenceGateAgent } from './confidence-gate-agent';

import { RawQuery, ExpandedQuery } from './types';
import { interfaceAgent } from './interface-agent';
import { confidenceGateAgent } from './confidence-gate-agent';

/**
 * Process a raw query through the A2A expansion pipeline
 */
export function expandQuery(rawText: string): ExpandedQuery {
  const raw: RawQuery = { text: rawText, timestamp: Date.now() };
  
  const cleaned = interfaceAgent.clean(raw);
  
  const expanded = confidenceGateAgent.apply(cleaned);
  
  if (expanded.applied) {
    console.log(`[A2A Pipeline] Expanded: "${rawText}" → "${expanded.expanded}"`);
    console.log(`[A2A Pipeline] Terms added: [${expanded.expansionTerms.join(', ')}]`);
  }
  
  return expanded;
}
