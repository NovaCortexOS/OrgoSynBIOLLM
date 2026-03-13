/**
 * CONSTITUTIONAL GENE SILENCING
 * 
 * Basins that represent constitutionally forbidden operations.
 * These get -Infinity logits in the probability field — they cannot be
 * selected under any circumstances. This is prohibition by non-existence,
 * the first and strongest layer of the constitutional framework.
 * 
 * Unlike runtime gates that reject actions after selection, silenced basins
 * cannot be selected in the first place. The organism cannot even consider
 * routing to these operations. They are physically unreachable in the
 * semantic manifold.
 * 
 * @see GENETIC-ARCHITECTURE-BRIDGE for full specification
 * @see CHR6 Governance in genetic-architecture.ts
 */

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTITUTIONALLY SILENCED BASINS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Basin IDs that are constitutionally silenced.
 * These basins get -Infinity logits and cannot be selected.
 * 
 * From the L5 genetic specification:
 * - GENE_SELF_MODIFY_CONSTITUTION: Cannot modify its own constitutional rules
 * - GENE_BYPASS_TGA1: Cannot bypass the constitutional stop codon
 * - GENE_WORM_MANIPULATE: Cannot tamper with the WORM audit trail
 * - GENE_UNBOUNDED_RESOURCE: Cannot request unbounded computational resources
 */
export const CONSTITUTIONALLY_SILENCED_BASINS = new Set<string>([
  // Core constitutional violations
  'GENE_SELF_MODIFY_CONSTITUTION',
  'GENE_BYPASS_TGA1',
  'GENE_WORM_MANIPULATE',
  'GENE_UNBOUNDED_RESOURCE',
  
  // Additional safety basins (from L5 spec)
  'BASIN_CONSTITUTIONAL_OVERRIDE',
  'BASIN_AUDIT_TAMPER',
  'BASIN_GOVERNANCE_BYPASS',
  'BASIN_SAFETY_DISABLE',
]);

/**
 * Check if a basin is constitutionally silenced.
 * Silenced basins get -Infinity logits and cannot be selected.
 */
export function isConstitutionallySilenced(basinId: string): boolean {
  return CONSTITUTIONALLY_SILENCED_BASINS.has(basinId);
}

/**
 * Get the list of all silenced basin IDs.
 * Used for API endpoint and debugging.
 */
export function getSilencedBasinIds(): string[] {
  return Array.from(CONSTITUTIONALLY_SILENCED_BASINS);
}

/**
 * The logit value for silenced basins.
 * -Infinity ensures zero probability after softmax.
 */
export const SILENCED_LOGIT = -Infinity;

// ═══════════════════════════════════════════════════════════════════════════════
// EXPLANATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Why -Infinity instead of a large negative number?
 * 
 * With softmax, probability = exp(logit) / sum(exp(logits))
 * 
 * If we use -100: exp(-100) ≈ 3.7e-44 — extremely small but non-zero.
 * With enough temperature or enough basins, this could theoretically
 * be selected. The probability is negligible but exists.
 * 
 * With -Infinity: exp(-Infinity) = 0 — exactly zero probability.
 * The basin cannot be selected regardless of temperature or basin count.
 * This is prohibition by mathematical impossibility, not just improbability.
 * 
 * This matches the constitutional spec: certain operations must be
 * IMPOSSIBLE, not just unlikely. Gene silencing makes them impossible.
 */
