/**
 * BioLLM Gene Mapping v1.1 — TGA1 Memory Pathway
 * 
 * The six-stage pathway for encoding TGA1-authorized semantic content
 * into the chromosomal architecture (CHR2 Memory).
 * 
 * Stages:
 * 1. E2 Constitutional Validation
 * 2. Protein Crystallization
 * 3. Manifold Coordinate Assignment
 * 4. CHR2 Memory Integration
 * 5. WORM Receipt Emission
 * 6. Telemetry Update
 * 
 * This implements "learning as a constitutional event" — semantics have
 * locations, not just associations.
 * 
 * @version 1.1
 */

import {
  LogicProtein,
  TGA1Session,
  HomeostasisPacket,
  ManifoldCoordinate,
  ProteinId,
  GeneId,
  CognitiveOperator,
  OperatorModifier,
  EpochMs,
  WORMReceipt
} from '../types';
import { getGene, CHR2_GENES } from '../genome/chromosome-map';
import { validateE2FailClosed } from '../validation/e2-validator';
import { emitWORMReceipt } from '../worm/worm-store';
import { 
  computeHomeostasisUpdate, 
  MeshMetrics,
  getHomeostasisState 
} from '../homeostasis/homeostasis-engine';

// ============================================================================
// PROTEIN REGISTRY (CHR2 Memory)
// ============================================================================

/**
 * Registry entry for a crystallized protein
 */
export interface ProteinRegistryEntry {
  proteinId: ProteinId;
  coordinates: ManifoldCoordinate;
  sourceGene: GeneId;
  operators: CognitiveOperator[];
  tga1Session: string;
  tga1Authority: string;
  semanticContent: string;  // Hash or summary, not raw content
  crystallizedAt: EpochMs;
  wormReceiptId: string;
}

/**
 * In-memory protein registry (CHR2 GENE_PROTEIN_REGISTRY)
 */
const proteinRegistry: Map<ProteinId, ProteinRegistryEntry> = new Map();

/**
 * Semantic index for retrieval (CHR2 GENE_MEMORY_RETRIEVE)
 */
const semanticIndex: Map<string, ProteinId[]> = new Map();

// ============================================================================
// COORDINATE COMPUTATION
// ============================================================================

/**
 * Compute manifold coordinates for new semantic content
 * based on proximity to existing proteins and sacred boundaries
 */
function computeSemanticCoordinates(
  semanticSummary: string,
  nearestGene: GeneId
): ManifoldCoordinate {
  const gene = getGene(nearestGene);
  if (!gene) {
    throw new Error(`Gene not found: ${nearestGene}`);
  }

  // Base coordinates from nearest gene
  const base = gene.coordinates;

  // Compute offset based on semantic hash
  // This ensures similar content ends up in similar regions
  let hashValue = 0;
  for (let i = 0; i < semanticSummary.length; i++) {
    hashValue = ((hashValue << 5) - hashValue) + semanticSummary.charCodeAt(i);
    hashValue = hashValue & hashValue;
  }

  // Small offset to distinguish from gene locus
  const offsetScale = 0.1;
  const offset = {
    u: ((hashValue % 100) / 100 - 0.5) * offsetScale,
    v: (((hashValue >> 8) % 100) / 100 - 0.5) * offsetScale,
    w: (((hashValue >> 16) % 100) / 100 - 0.5) * offsetScale
  };

  return {
    u: base.u + offset.u,
    v: base.v + offset.v,
    w: base.w + offset.w
  };
}

/**
 * Find the nearest gene to a semantic concept
 * (Pattern separation - GENE_DENTATE_FILTER analog)
 */
function findNearestGene(semanticSummary: string): GeneId {
  // Keywords that map to specific genes
  const keywordMappings: Array<{ keywords: string[]; gene: GeneId }> = [
    { keywords: ['privacy', 'sacred', 'boundary', 'inviolable'], gene: 'GENE_SACRED_BOUNDARY' },
    { keywords: ['constitution', 'governance', 'rule', 'law'], gene: 'GENE_E2_CONSTITUTIONAL' },
    { keywords: ['security', 'gate', 'protect', 'defense'], gene: 'GENE_POLYMERASE_GATE' },
    { keywords: ['memory', 'remember', 'recall', 'store'], gene: 'GENE_MEMORY_RETRIEVE' },
    { keywords: ['logic', 'reason', 'think', 'cognition'], gene: 'GENE_LOGIC_PROTEIN_FOLD' },
    { keywords: ['immune', 'threat', 'attack', 'defend'], gene: 'GENE_IMMUNE_SCAN' },
  ];

  const lowerSummary = semanticSummary.toLowerCase();

  for (const mapping of keywordMappings) {
    if (mapping.keywords.some(kw => lowerSummary.includes(kw))) {
      return mapping.gene;
    }
  }

  // Default to memory retrieval gene
  return 'GENE_MEMORY_RETRIEVE';
}

// ============================================================================
// TGA1 SESSION MANAGEMENT
// ============================================================================

let activeTGA1Session: TGA1Session | null = null;

/**
 * Start a TGA1 session
 */
export function startTGA1Session(
  authority: string,
  atpBudget: number = 100.0
): TGA1Session {
  const session: TGA1Session = {
    sessionId: `TGA1_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`,
    authority,
    startedAt: Date.now() as EpochMs,
    atpBudget,
    isActive: true,
    learningEvents: []
  };

  activeTGA1Session = session;

  // Emit WORM receipt for session start
  emitWORMReceipt({
    eventType: 'TGA1_SESSION_STARTED',
    tier: 'TGA1',
    subsystem: 'GOVERNANCE',
    data: {
      sessionId: session.sessionId,
      authority: session.authority,
      atpBudget: session.atpBudget
    },
    isViolation: false
  });

  return session;
}

/**
 * End the active TGA1 session
 */
export function endTGA1Session(): void {
  if (activeTGA1Session) {
    activeTGA1Session.isActive = false;
    
    emitWORMReceipt({
      eventType: 'TGA1_SESSION_ENDED',
      tier: 'TGA1',
      subsystem: 'GOVERNANCE',
      data: {
        sessionId: activeTGA1Session.sessionId,
        learningEventsCount: activeTGA1Session.learningEvents.length
      },
      isViolation: false
    });

    activeTGA1Session = null;
  }
}

/**
 * Get active TGA1 session
 */
export function getActiveTGA1Session(): TGA1Session | null {
  return activeTGA1Session;
}

// ============================================================================
// TGA1 LEARNING PATHWAY
// ============================================================================

export interface TGA1LearningResult {
  success: boolean;
  proteinId?: ProteinId;
  coordinates?: ManifoldCoordinate;
  wormReceiptId?: string;
  error?: string;
  stages: {
    e2Validation: { passed: boolean; violations: string[] };
    crystallization: { success: boolean };
    coordinateAssignment: { assigned: boolean; coordinates?: ManifoldCoordinate };
    memoryIntegration: { success: boolean };
    wormReceipt: { emitted: boolean; receiptId?: string };
    telemetryUpdate: { success: boolean };
  };
}

/**
 * Encode semantic content from TGA1 dialog into CHR2 memory
 * 
 * This is the main entry point for TGA1-guided learning.
 * 
 * @param semanticContent - The semantic assertion to encode
 * @param session - The active TGA1 session
 * @param homeostasis - Current homeostasis state (optional)
 */
export function encodeTGA1Learning(
  semanticContent: string,
  session: TGA1Session = activeTGA1Session!,
  homeostasis: HomeostasisPacket | null = null
): TGA1LearningResult {
  const result: TGA1LearningResult = {
    success: false,
    stages: {
      e2Validation: { passed: false, violations: [] },
      crystallization: { success: false },
      coordinateAssignment: { assigned: false },
      memoryIntegration: { success: false },
      wormReceipt: { emitted: false },
      telemetryUpdate: { success: false }
    }
  };

  // Verify TGA1 session
  if (!session || !session.isActive) {
    result.error = 'No active TGA1 session';
    return result;
  }

  try {
    // Find nearest gene for semantic placement
    const nearestGene = findNearestGene(semanticContent);
    const coordinates = computeSemanticCoordinates(semanticContent, nearestGene);

    // Create provisional protein for E2 validation
    const provisionalProtein: LogicProtein = {
      proteinId: `PROT_TGA1_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`,
      sourceGene: nearestGene,
      operators: ['OP_FOLD', 'OP_VALIDATE', 'OP_BIND'],
      modifiers: [],
      state: 'candidate',
      curvature: { kappa: 0.5, gaussianCurvature: 0.125, meanCurvature: 0.35 },
      resistance: { ru: 0.3, rv: 0.4, rw: 0.2, conditionNumber: 12.4 },
      coordinates,
      metabolicCost: { H: 1.8, operatorCosts: 0.9, modifierCosts: 0, foldingCost: 0.4 },
      createdAt: Date.now() as EpochMs,
      tga1Session: session.sessionId,
      tga1Authority: session.authority
    };

    // ========================================
    // STAGE 1: E2 Constitutional Validation
    // ========================================
    const e2Result = validateE2FailClosed(provisionalProtein, session, homeostasis);
    result.stages.e2Validation = {
      passed: e2Result.passed,
      violations: e2Result.violations.map(v => v.description)
    };

    if (!e2Result.passed) {
      result.error = `E2 validation failed: ${e2Result.violations.map(v => v.description).join('; ')}`;
      return result;
    }

    // ========================================
    // STAGE 2: Protein Crystallization
    // ========================================
    const crystallizedProtein: LogicProtein = {
      ...provisionalProtein,
      state: 'crystallized',
      crystallizedAt: Date.now() as EpochMs,
      foldedAt: Date.now() as EpochMs
    };
    result.stages.crystallization = { success: true };

    // ========================================
    // STAGE 3: Manifold Coordinate Assignment
    // ========================================
    result.stages.coordinateAssignment = {
      assigned: true,
      coordinates
    };
    result.coordinates = coordinates;

    // ========================================
    // STAGE 4: CHR2 Memory Integration
    // ========================================
    const registryEntry: ProteinRegistryEntry = {
      proteinId: crystallizedProtein.proteinId,
      coordinates,
      sourceGene: nearestGene,
      operators: crystallizedProtein.operators,
      tga1Session: session.sessionId,
      tga1Authority: session.authority,
      semanticContent: simpleHash(semanticContent),  // Store hash, not raw content
      crystallizedAt: crystallizedProtein.crystallizedAt!,
      wormReceiptId: ''  // Will be set after WORM receipt
    };

    // Add to registry (GENE_PROTEIN_REGISTRY)
    proteinRegistry.set(crystallizedProtein.proteinId, registryEntry);

    // Add to semantic index (GENE_MEMORY_RETRIEVE)
    const keywords = extractKeywords(semanticContent);
    for (const keyword of keywords) {
      const existing = semanticIndex.get(keyword) ?? [];
      existing.push(crystallizedProtein.proteinId);
      semanticIndex.set(keyword, existing);
    }

    result.stages.memoryIntegration = { success: true };

    // ========================================
    // STAGE 5: WORM Receipt Emission
    // ========================================
    const wormReceipt = emitWORMReceipt({
      eventType: 'TGA1_LEARNING_EVENT',
      tier: 'TGA1',
      subsystem: 'MEMORY',
      data: {
        proteinId: crystallizedProtein.proteinId,
        coordinates,
        sourceGene: nearestGene,
        tga1Session: session.sessionId,
        tga1Authority: session.authority,
        semanticHash: registryEntry.semanticContent
      },
      isViolation: false
    });

    registryEntry.wormReceiptId = wormReceipt.receiptId;
    crystallizedProtein.wormReceiptId = wormReceipt.receiptId;

    result.stages.wormReceipt = {
      emitted: true,
      receiptId: wormReceipt.receiptId
    };
    result.wormReceiptId = wormReceipt.receiptId;

    // ========================================
    // STAGE 6: Telemetry Update
    // ========================================
    // Update homeostasis with learning event
    const loopState = getHomeostasisState();
    if (loopState) {
      const metrics: MeshMetrics = {
        energyConsumed: crystallizedProtein.metabolicCost.H,
        totalBudget: session.atpBudget,
        errorRate: 0,
        anomalyCount: 0,
        latencyMs: 50,
        crystallizationSuccess: true,
        e2ViolationOccurred: false
      };
      computeHomeostasisUpdate(loopState.packet, metrics);
    }

    result.stages.telemetryUpdate = { success: true };

    // Add to session's learning events
    session.learningEvents.push(crystallizedProtein.proteinId);

    // Success!
    result.success = true;
    result.proteinId = crystallizedProtein.proteinId;

    return result;

  } catch (error) {
    result.error = `Learning pathway error: ${error instanceof Error ? error.message : 'Unknown error'}`;
    return result;
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Simple hash for semantic content (no raw storage in WORM)
 */
function simpleHash(data: string): string {
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    const char = data.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
}

/**
 * Extract keywords from semantic content for indexing
 */
function extractKeywords(content: string): string[] {
  const words = content.toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 3);
  
  return [...new Set(words)];
}

// ============================================================================
// MEMORY RETRIEVAL
// ============================================================================

/**
 * Retrieve proteins by semantic keyword
 */
export function retrieveByKeyword(keyword: string): ProteinRegistryEntry[] {
  const proteinIds = semanticIndex.get(keyword.toLowerCase()) ?? [];
  return proteinIds
    .map(id => proteinRegistry.get(id))
    .filter((entry): entry is ProteinRegistryEntry => entry !== undefined);
}

/**
 * Retrieve protein by ID
 */
export function retrieveById(proteinId: ProteinId): ProteinRegistryEntry | undefined {
  return proteinRegistry.get(proteinId);
}

/**
 * Retrieve proteins by TGA1 session
 */
export function retrieveByTGA1Session(sessionId: string): ProteinRegistryEntry[] {
  return Array.from(proteinRegistry.values())
    .filter(entry => entry.tga1Session === sessionId);
}

/**
 * Retrieve proteins by TGA1 authority
 */
export function retrieveByAuthority(authority: string): ProteinRegistryEntry[] {
  return Array.from(proteinRegistry.values())
    .filter(entry => entry.tga1Authority === authority);
}

/**
 * Retrieve proteins near a coordinate
 */
export function retrieveNearCoordinate(
  coord: ManifoldCoordinate,
  radius: number = 0.2
): ProteinRegistryEntry[] {
  return Array.from(proteinRegistry.values())
    .filter(entry => {
      const distance = Math.sqrt(
        Math.pow(entry.coordinates.u - coord.u, 2) +
        Math.pow(entry.coordinates.v - coord.v, 2) +
        Math.pow(entry.coordinates.w - coord.w, 2)
      );
      return distance <= radius;
    });
}

/**
 * Get all proteins in registry
 */
export function getAllRegisteredProteins(): ProteinRegistryEntry[] {
  return Array.from(proteinRegistry.values());
}

/**
 * Get registry statistics
 */
export function getRegistryStats(): {
  totalProteins: number;
  byAuthority: Record<string, number>;
  bySourceGene: Record<GeneId, number>;
  semanticIndexSize: number;
} {
  const byAuthority: Record<string, number> = {};
  const bySourceGene: Record<GeneId, number> = {};

  for (const entry of proteinRegistry.values()) {
    byAuthority[entry.tga1Authority] = (byAuthority[entry.tga1Authority] ?? 0) + 1;
    bySourceGene[entry.sourceGene] = (bySourceGene[entry.sourceGene] ?? 0) + 1;
  }

  return {
    totalProteins: proteinRegistry.size,
    byAuthority,
    bySourceGene,
    semanticIndexSize: semanticIndex.size
  };
}
