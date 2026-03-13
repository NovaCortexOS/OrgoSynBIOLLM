/**
 * ACTIVATION WIRING — Connects query routing results to basin learning
 * 
 * This is the nerve that was severed: queries route through the tower grid,
 * resolve to winning basins, and then the results evaporated without updating
 * the organism's developmental state.
 * 
 * This module provides a single function called from two entry points:
 * 1. /api/grid/query route (external queries)
 * 2. Motor handler's handleSubmitQuery() (external queries via PAP)
 * 
 * For each query result, it:
 * - Extracts activated basins from orbital capture + top-K tower associations
 * - Falls back to spatial proximity search when tower→basin mapping is empty
 * - Calls activateBasin() on each (increments activation count, deepens basin)
 * - Feeds 2+ co-activated basins to pollinationEngine.trackActivations()
 *   which records co-occurrence and may spawn new hierarchy basins
 * 
 * Reference implementation: reflective-routes.ts lines 743-792 (V3NSE Socratic path)
 * That pathway produced 272 basins and L7 hierarchy from 150 queries.
 * 
 * @constitutional Non-fatal: activation recording never blocks query response
 */

import type { QueryResult } from '../cube/semantic-tower-grid';

export interface ActivationResult {
  activatedCount: number;
  activatedBasinIds: string[];
  pollinationEvent: { childId: string; hierarchyLevel: number; parentAId: string; parentBId: string } | null;
  routingDimension?: '16D' | '3D' | 'orbital';  // Diagnostic: which distance metric was used
  corridorsStrengthened?: number;  // Count of Hebbian corridor updates from co-activations
}

/**
 * Record basin activations from a completed query routing result.
 * 
 * Extracts basins from:
 * 1. orbitalEvidence.capturedBy — the basin that gravitationally captured the query
 * 2. l5Evidence.topKScores — top-5 towers' nearest basins (co-activated)
 * 3. FALLBACK: spatial proximity search — find nearest basins to queryPosition
 *    in the BasinFormationEngine when tower→basin mapping is empty
 * 
 * Then activates each basin and feeds them to the pollination engine
 * for co-occurrence tracking and hierarchy growth.
 */
export async function recordQueryActivations(
  queryResult: QueryResult,
  grid?: { getTower(id: string): { nearestBasin: { id: string } | null } | undefined },
  queryText?: string,
): Promise<ActivationResult> {
  const result: ActivationResult = {
    activatedCount: 0,
    activatedBasinIds: [],
    pollinationEvent: null,
  };

  try {
    // Lazy imports to avoid circular dependencies at module load time
    const { getGlobalBasinEngine } = await import('./neural-basin');
    const { getGlobalPollinationEngine } = await import('./pollination-engine');
    const basinEngine = getGlobalBasinEngine();
    const pollinationEngine = getGlobalPollinationEngine();

    // ── Step 1: Collect basin IDs from query result ─────────────────────
    const basinIds = new Set<string>();
    let routingDim: '16D' | '3D' | 'orbital' = 'orbital';

    // Primary: basin that captured the query via orbital dynamics
    if (queryResult.orbitalEvidence?.capturedBy) {
      basinIds.add(queryResult.orbitalEvidence.capturedBy);
      routingDim = 'orbital';
      // Record Markov transition for external query path
      try {
        const { getTransitionModel } = require('../../processing/transition-model');
        getTransitionModel().recordTransition(queryResult.orbitalEvidence.capturedBy);
      } catch {}
    }

    // Secondary: basins associated with top-K scoring towers
    if (grid) {
      const topK = queryResult.l5Evidence?.topKScores?.slice(0, 5) ?? [];
      for (const entry of topK) {
        const tower = grid.getTower(entry.towerId);
        if (tower?.nearestBasin?.id) {
          basinIds.add(tower.nearestBasin.id);
        }
      }
    }

    // ── FALLBACK: Spatial proximity search ───────────────────────────────
    // When tower→basin mapping is empty (grid query endpoint without 
    // loadBasinsFromManifold()), find nearest basins to queryPosition
    // directly from the BasinFormationEngine's registry.
    //
    // PHASE 0.5: Use 16D Euclidean distance when query and basins have vec16d.
    // This fixes the "consent" monopoly — in 3D, diverse queries collapsed into
    // the same neighborhood. In 16D, "What is consciousness?" and "Explain
    // photosynthesis" land in different regions, producing meaningful co-activation.
    //
    // Falls back to 3D normalized distance only if 16D vectors are unavailable.
    if (basinIds.size === 0 && queryResult.queryPosition) {
      const { getLastEmbeddingVector, euclidean16d } = await import('../manifold/jl-procrustes');
      const queryVec16d = getLastEmbeddingVector();
      const allBasins = basinEngine.getAllBasins();

      // Filter out bulk-seeded basins without real positioning + dedup-dormant basins
      const candidateBasins = allBasins.filter(b => {
        if (!b.center) return false;
        if (b.isDepressed) return false; // Skip dedup-dormant basins
        if (b.anchor === 'pattern' || b.anchor === 'unknown') return false;
        return true;
      });

      if (queryVec16d) {
        // ── 16D path: high-fidelity proximity ─────────────────────────
        // In 16D, distances are semantically meaningful — top 5 nearest
        // basins ARE the most relevant. No arbitrary threshold needed.
        //
        // Mode Layer v1: Distance attenuation by mode affinity.
        // Basins matching the active mode appear "closer" (distance reduced).
        let activationModeGains: Record<string, number> | null = null;
        if (queryText) {
          try {
            const { detectMode } = require('../mode-layer/mode-detector');
            activationModeGains = detectMode({ queryText, isDMN: false });
          } catch { /* mode layer not loaded */ }
        }

        const basinsWith16d = candidateBasins.filter(b => b.vector16d != null);
        if (basinsWith16d.length > 0) {
          const scored = basinsWith16d
            .map(b => {
              let distance = euclidean16d(queryVec16d, b.vector16d!);
              // Mode Layer v1: Attenuate distance for mode-matching basins.
              // MODE_ATTENUATE = 0.2 — a basin with perfect mode match (boost=1)
              // gets its distance reduced by 20%, enough to shift top-5 ranking.
              if (activationModeGains) {
                try {
                  const { getBasinModeBoost } = require('../mode-layer/mode-modulator');
                  const modeBoost = getBasinModeBoost(b, activationModeGains);
                  distance *= (1 - modeBoost * 0.2);
                } catch { /* mode layer not loaded */ }
              }
              return { basin: b, distance };
            })
            .sort((a, b) => a.distance - b.distance)
            .slice(0, 5);
          for (const { basin } of scored) {
            basinIds.add(basin.id);
          }
          routingDim = '16D';
        }
      }

      // ── 3D fallback: only if 16D yielded nothing ────────────────────
      if (basinIds.size === 0) {
        routingDim = '3D';
        const qp = queryResult.queryPosition;
        const BABEL_SCALE = 255;
        const qpNorm = { u: qp.u / BABEL_SCALE, v: qp.v / BABEL_SCALE, w: qp.w / BABEL_SCALE };

        const scored = candidateBasins
          .map(b => {
            const isManifoldScale = b.center!.u <= 1.1 && b.center!.v <= 1.1;
            const cu = isManifoldScale ? b.center!.u : b.center!.u / BABEL_SCALE;
            const cv = isManifoldScale ? b.center!.v : b.center!.v / BABEL_SCALE;
            const cw = isManifoldScale ? (b.center!.w ?? 0) : (b.center!.w ?? 0) / BABEL_SCALE;

            const du = cu - qpNorm.u;
            const dv = cv - qpNorm.v;
            const dw = cw - qpNorm.w;
            return { basin: b, distance: Math.sqrt(du * du + dv * dv + dw * dw) };
          })
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 5);

        for (const { basin, distance } of scored) {
          if (distance < 1.0) {
            basinIds.add(basin.id);
          }
        }
      }
    }

    if (basinIds.size === 0) {
      return result; // No basins found in query result
    }

    // ── Step 2: Activate each basin ─────────────────────────────────────
    const activatedBasins: any[] = []; // NeuralBasin[]

    for (const basinId of basinIds) {
      const basin = basinEngine.activateBasin(basinId, 0);
      if (basin) {
        activatedBasins.push(basin);
        result.activatedBasinIds.push(basinId);
      }
    }

    result.activatedCount = activatedBasins.length;
    result.routingDimension = routingDim;

    // ── Step 3: Feed to pollination engine for co-occurrence tracking ───
    // Reference: reflective-routes.ts lines 773-787 (V3NSE Socratic path)
    if (activatedBasins.length >= 2) {
      const { pollinationEvent, corridorsStrengthened } = pollinationEngine.trackActivations(
        activatedBasins,
        basinEngine
      );

      result.corridorsStrengthened = corridorsStrengthened;

      if (pollinationEvent) {
        result.pollinationEvent = {
          childId: pollinationEvent.childId,
          hierarchyLevel: pollinationEvent.hierarchyLevel,
          parentAId: pollinationEvent.parentAId,
          parentBId: pollinationEvent.parentBId,
        };
      }
    }
  } catch (err) {
    // Non-fatal: activation recording never blocks query response
    console.error('[ACTIVATION-WIRING] Error recording activations:', err);
  }

  return result;
}
