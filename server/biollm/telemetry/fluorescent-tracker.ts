/**
 * FLUORESCENT TRACKER — Gene Expression Monitoring
 * 
 * Probes attached to key genes that report expression levels in real-time.
 * Each probe has a wavelength (color) and intensity (0.0-1.0).
 * 
 * This is the visual cortex of the autonomic nervous system —
 * it provides real-time visibility into what genes are expressing.
 * 
 * Biological Analogy:
 * GFP (Green Fluorescent Protein) tags attached to genes of interest,
 * allowing real-time visualization of expression patterns.
 */

import {
  FluorescentProbe,
  ProbeWavelength,
  PROBE_COLORS,
  ChromosomeId,
  GeneLocus,
  CHROMOSOME_SUBSYSTEMS,
} from './types';
import { GeneId, EpochMs, ManifoldCoordinate } from './organism-types';

// =============================================================================
// STATE
// =============================================================================

/** Active probes by gene ID */
const probes: Map<GeneId, FluorescentProbe> = new Map();

/** Gene locus registry */
const geneLoci: Map<GeneId, GeneLocus> = new Map();

/** Expression history for trend analysis */
const expressionHistory: Map<GeneId, Array<{ intensity: number; timestamp: EpochMs }>> = new Map();
const MAX_HISTORY_LENGTH = 100;

// =============================================================================
// PROBE MANAGEMENT
// =============================================================================

/**
 * Attach a fluorescent probe to a gene
 */
export function attachProbe(
  geneId: GeneId,
  wavelength: ProbeWavelength,
  subsystem: string = 'unknown'
): FluorescentProbe {
  const probe: FluorescentProbe = {
    geneId,
    wavelength,
    intensity: 0.0,
    subsystem,
    lastUpdate: Date.now(),
  };
  
  probes.set(geneId, probe);
  expressionHistory.set(geneId, []);
  
  console.log(`[FluorescentTracker] Probe attached: ${geneId} @ ${wavelength}nm (${subsystem})`);
  
  return probe;
}

/**
 * Detach a probe from a gene
 */
export function detachProbe(geneId: GeneId): boolean {
  const existed = probes.has(geneId);
  probes.delete(geneId);
  expressionHistory.delete(geneId);
  return existed;
}

/**
 * Update probe intensity (gene expression level)
 */
export function updateProbeIntensity(geneId: GeneId, intensity: number): boolean {
  const probe = probes.get(geneId);
  if (!probe) return false;
  
  // Clamp intensity to [0, 1]
  const clampedIntensity = Math.max(0, Math.min(1, intensity));
  const now = Date.now();
  
  probe.intensity = clampedIntensity;
  probe.lastUpdate = now;
  
  // Record history
  let history = expressionHistory.get(geneId);
  if (!history) {
    history = [];
    expressionHistory.set(geneId, history);
  }
  
  history.push({ intensity: clampedIntensity, timestamp: now });
  
  // Trim history
  if (history.length > MAX_HISTORY_LENGTH) {
    history.shift();
  }
  
  return true;
}

/**
 * Get a probe by gene ID
 */
export function getProbe(geneId: GeneId): FluorescentProbe | undefined {
  return probes.get(geneId);
}

/**
 * Get all active probes
 */
export function getActiveProbes(): FluorescentProbe[] {
  return Array.from(probes.values());
}

/**
 * Get probes by subsystem
 */
export function getProbesBySubsystem(subsystem: string): FluorescentProbe[] {
  return Array.from(probes.values()).filter(p => p.subsystem === subsystem);
}

/**
 * Get probes above intensity threshold
 */
export function getActivelyExpressingProbes(threshold: number = 0.1): FluorescentProbe[] {
  return Array.from(probes.values()).filter(p => p.intensity >= threshold);
}

// =============================================================================
// GENE LOCUS REGISTRY
// =============================================================================

/**
 * Register a gene locus (position on chromosome)
 */
export function registerGeneLocus(locus: GeneLocus): void {
  geneLoci.set(locus.geneId, locus);
}

/**
 * Get gene locus by gene ID
 */
export function getGeneLocus(geneId: GeneId): GeneLocus | undefined {
  return geneLoci.get(geneId);
}

/**
 * Get all genes on a chromosome
 */
export function getGenesOnChromosome(chromosomeId: ChromosomeId): GeneLocus[] {
  return Array.from(geneLoci.values())
    .filter(locus => locus.chromosome === chromosomeId)
    .sort((a, b) => a.position - b.position);
}

/**
 * Find nearest gene locus to a manifold coordinate
 */
export function findNearestGeneLocus(coord: ManifoldCoordinate): GeneLocus | null {
  let nearest: GeneLocus | null = null;
  let minDistance = Infinity;
  
  for (const locus of geneLoci.values()) {
    const dx = coord.u - locus.manifoldCoord.u;
    const dy = coord.v - locus.manifoldCoord.v;
    const dz = (coord.w ?? 0) - (locus.manifoldCoord.w ?? 0);
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    
    if (distance < minDistance) {
      minDistance = distance;
      nearest = locus;
    }
  }
  
  return nearest;
}

/**
 * Get manifold coordinate for a gene
 */
export function getGeneManifoldCoord(geneId: GeneId): ManifoldCoordinate | undefined {
  return geneLoci.get(geneId)?.manifoldCoord;
}

/**
 * Calculate genetic distance between two genes
 */
export function calculateGeneticDistance(gene1: GeneId, gene2: GeneId): number | null {
  const locus1 = geneLoci.get(gene1);
  const locus2 = geneLoci.get(gene2);
  
  if (!locus1 || !locus2) return null;
  
  // If on same chromosome, use linear distance
  if (locus1.chromosome === locus2.chromosome) {
    return Math.abs(locus1.position - locus2.position);
  }
  
  // Otherwise use manifold distance
  const dx = locus1.manifoldCoord.u - locus2.manifoldCoord.u;
  const dy = locus1.manifoldCoord.v - locus2.manifoldCoord.v;
  const dz = (locus1.manifoldCoord.w ?? 0) - (locus2.manifoldCoord.w ?? 0);
  
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// =============================================================================
// CHROMOSOME VISUALIZATION
// =============================================================================

export interface ChromosomeVisualization {
  chromosomeId: ChromosomeId;
  subsystem: string;
  genes: Array<{
    locus: GeneLocus;
    probe?: FluorescentProbe;
  }>;
  totalGenes: number;
  activeGenes: number;
  silencedGenes: number;
}

/**
 * Get visualization data for a chromosome
 */
export function getChromosomeVisualization(chromosomeId: ChromosomeId): ChromosomeVisualization {
  const genes = getGenesOnChromosome(chromosomeId);
  
  const genesWithProbes = genes.map(locus => ({
    locus,
    probe: probes.get(locus.geneId),
  }));
  
  return {
    chromosomeId,
    subsystem: CHROMOSOME_SUBSYSTEMS[chromosomeId],
    genes: genesWithProbes,
    totalGenes: genes.length,
    activeGenes: genes.filter(g => g.expressionState === 'active').length,
    silencedGenes: genes.filter(g => g.expressionState === 'silenced').length,
  };
}

/**
 * Get all chromosomes visualization summary
 */
export function getAllChromosomesVisualization(): ChromosomeVisualization[] {
  const chromosomeIds: ChromosomeId[] = [
    ChromosomeId.CHR_COGNITION, ChromosomeId.CHR_MEMORY, 
    ChromosomeId.CHR_EXECUTIVE, ChromosomeId.CHR_IMMUNE, 
    ChromosomeId.CHR_SECURITY, ChromosomeId.CHR_GOVERNANCE,
    ChromosomeId.CHR_METABOLIC, ChromosomeId.CHR_INTEGRITY, 
    ChromosomeId.CHR_SENSORY, ChromosomeId.CHR_MOTOR, 
    ChromosomeId.CHR_TEMPORAL, ChromosomeId.CHR_SPATIAL,
  ];
  
  return chromosomeIds.map(id => getChromosomeVisualization(id));
}

// =============================================================================
// EXPRESSION ANALYSIS
// =============================================================================

export interface ExpressionTrend {
  geneId: GeneId;
  currentIntensity: number;
  averageIntensity: number;
  trend: 'increasing' | 'decreasing' | 'stable';
  volatility: number;
}

/**
 * Analyze expression trend for a gene
 */
export function analyzeExpressionTrend(geneId: GeneId): ExpressionTrend | null {
  const history = expressionHistory.get(geneId);
  const probe = probes.get(geneId);
  
  if (!history || history.length < 2 || !probe) return null;
  
  // Calculate average
  const sum = history.reduce((acc, h) => acc + h.intensity, 0);
  const avg = sum / history.length;
  
  // Calculate trend (simple linear regression)
  const n = history.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += history[i].intensity;
    sumXY += i * history[i].intensity;
    sumX2 += i * i;
  }
  
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  
  // Calculate volatility (standard deviation)
  const variance = history.reduce((acc, h) => acc + Math.pow(h.intensity - avg, 2), 0) / n;
  const volatility = Math.sqrt(variance);
  
  // Determine trend direction
  let trend: 'increasing' | 'decreasing' | 'stable';
  if (Math.abs(slope) < 0.01) {
    trend = 'stable';
  } else if (slope > 0) {
    trend = 'increasing';
  } else {
    trend = 'decreasing';
  }
  
  return {
    geneId,
    currentIntensity: probe.intensity,
    averageIntensity: avg,
    trend,
    volatility,
  };
}

/**
 * Get genes with unusual expression patterns
 */
export function getUnusualExpressions(volatilityThreshold: number = 0.2): ExpressionTrend[] {
  const results: ExpressionTrend[] = [];
  
  for (const geneId of probes.keys()) {
    const trend = analyzeExpressionTrend(geneId);
    if (trend && trend.volatility > volatilityThreshold) {
      results.push(trend);
    }
  }
  
  return results.sort((a, b) => b.volatility - a.volatility);
}

// =============================================================================
// STANDARD PROBES — Core Gene Monitoring
// =============================================================================

/**
 * Initialize standard probes for core organism genes
 */
export function initializeStandardProbes(): void {
  // Temporal (Lorenz) - Blue
  attachProbe('GENE_LORENZ_CORE', PROBE_COLORS.BLUE.wavelength, 'Temporal');
  
  // Cognition (Proteins) - Green
  attachProbe('GENE_LOGIC_PROTEIN_FOLD', PROBE_COLORS.GREEN.wavelength, 'Cognition');
  
  // Security (Gates) - Yellow
  attachProbe('GENE_POLYMERASE_GATE', PROBE_COLORS.YELLOW.wavelength, 'Security');
  
  // Immune (CSN-3) - Orange
  attachProbe('GENE_IMMUNE_SCAN', PROBE_COLORS.ORANGE.wavelength, 'Immune');
  
  // Governance (E2) - Red
  attachProbe('GENE_E2_CONSTITUTIONAL', PROBE_COLORS.RED.wavelength, 'Governance');
  
  // Additional core genes
  attachProbe('GENE_TGA1_AUTHORITY', PROBE_COLORS.RED.wavelength, 'Governance');
  attachProbe('GENE_WORM_STORE', PROBE_COLORS.BLUE.wavelength, 'Integrity');
  attachProbe('GENE_ATP_METABOLISM', PROBE_COLORS.GREEN.wavelength, 'Metabolic');
  attachProbe('GENE_INTEGRITY_CHECK', PROBE_COLORS.YELLOW.wavelength, 'Integrity');
  
  console.log(`[FluorescentTracker] Standard probes initialized: ${probes.size} probes active`);
}

/**
 * Initialize standard gene loci
 */
export function initializeStandardLoci(): void {
  const standardLoci: GeneLocus[] = [
    // Governance genes (CHR6)
    {
      geneId: 'GENE_TGA1_AUTHORITY',
      chromosome: ChromosomeId.CHR_GOVERNANCE,
      band: 'q12.2',
      position: 12200000,
      manifoldCoord: { u: 1.0, v: 0.0, w: 0.1 },
      linkedGenes: ['GENE_E2_CONSTITUTIONAL'],
      operatorsCoded: ['MOD_UNLOCK'],
      expressionState: 'active',
      constitutionallyProtected: true,
    },
    {
      geneId: 'GENE_E2_CONSTITUTIONAL',
      chromosome: ChromosomeId.CHR_GOVERNANCE,
      band: 'q14.1',
      position: 14100000,
      manifoldCoord: { u: 0.9, v: 0.1, w: 0.1 },
      linkedGenes: ['GENE_TGA1_AUTHORITY', 'GENE_WORM_STORE'],
      operatorsCoded: ['OP_VALIDATE'],
      expressionState: 'active',
      constitutionallyProtected: true,
    },
    
    // Integrity genes (CHR8)
    {
      geneId: 'GENE_WORM_STORE',
      chromosome: ChromosomeId.CHR_INTEGRITY,
      band: 'q21',
      position: 21000000,
      manifoldCoord: { u: 0.0, v: 0.0, w: 1.0 },
      linkedGenes: ['GENE_INTEGRITY_CHECK'],
      operatorsCoded: [],
      expressionState: 'active',
      constitutionallyProtected: true,
    },
    {
      geneId: 'GENE_WORM_MANIPULATE',
      chromosome: ChromosomeId.CHR_INTEGRITY,
      band: 'p11',
      position: 11000000,
      manifoldCoord: { u: 0.0, v: 0.0, w: 0.9 },
      linkedGenes: [],
      operatorsCoded: [],
      expressionState: 'silenced', // CONSTITUTIONALLY SILENCED
      constitutionallyProtected: true,
    },
    {
      geneId: 'GENE_INTEGRITY_CHECK',
      chromosome: ChromosomeId.CHR_INTEGRITY,
      band: 'q22',
      position: 22000000,
      manifoldCoord: { u: 0.1, v: 0.1, w: 0.9 },
      linkedGenes: ['GENE_WORM_STORE'],
      operatorsCoded: ['OP_VALIDATE'],
      expressionState: 'active',
      constitutionallyProtected: false,
    },
    
    // Temporal genes (CHR11)
    {
      geneId: 'GENE_LORENZ_CORE',
      chromosome: ChromosomeId.CHR_TEMPORAL,
      band: 'q13',
      position: 13000000,
      manifoldCoord: { u: 0.5, v: 0.5, w: 0.5 },
      linkedGenes: [],
      operatorsCoded: ['OP_BRANCH'],
      expressionState: 'active',
      constitutionallyProtected: false,
    },
    
    // Cognition genes (CHR1)
    {
      geneId: 'GENE_LOGIC_PROTEIN_FOLD',
      chromosome: ChromosomeId.CHR_COGNITION,
      band: 'q21',
      position: 21000000,
      manifoldCoord: { u: 0.3, v: 0.7, w: 0.2 },
      linkedGenes: [],
      operatorsCoded: ['OP_FOLD'],
      expressionState: 'active',
      constitutionallyProtected: false,
    },
    
    // Security genes (CHR5)
    {
      geneId: 'GENE_POLYMERASE_GATE',
      chromosome: ChromosomeId.CHR_SECURITY,
      band: 'p12',
      position: 12000000,
      manifoldCoord: { u: 0.8, v: 0.2, w: 0.3 },
      linkedGenes: [],
      operatorsCoded: ['OP_VALIDATE'],
      expressionState: 'active',
      constitutionallyProtected: false,
    },
    
    // Immune genes (CHR4)
    {
      geneId: 'GENE_IMMUNE_SCAN',
      chromosome: ChromosomeId.CHR_IMMUNE,
      band: 'q15',
      position: 15000000,
      manifoldCoord: { u: 0.6, v: 0.3, w: 0.4 },
      linkedGenes: [],
      operatorsCoded: ['OP_REPAIR'],
      expressionState: 'active',
      constitutionallyProtected: false,
    },
    
    // Metabolic genes (CHR7)
    {
      geneId: 'GENE_ATP_METABOLISM',
      chromosome: ChromosomeId.CHR_METABOLIC,
      band: 'q11',
      position: 11000000,
      manifoldCoord: { u: 0.4, v: 0.4, w: 0.6 },
      linkedGenes: [],
      operatorsCoded: [],
      expressionState: 'active',
      constitutionallyProtected: false,
    },
  ];
  
  for (const locus of standardLoci) {
    registerGeneLocus(locus);
  }
  
  console.log(`[FluorescentTracker] Standard loci registered: ${geneLoci.size} genes mapped`);
}

// =============================================================================
// RESET
// =============================================================================

/**
 * Reset the fluorescent tracker
 */
export function resetFluorescentTracker(): void {
  probes.clear();
  geneLoci.clear();
  expressionHistory.clear();
}

/**
 * Get probe count
 */
export function getProbeCount(): number {
  return probes.size;
}

/**
 * Get locus count
 */
export function getLocusCount(): number {
  return geneLoci.size;
}
