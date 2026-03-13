/**
 * Governance Bias Navigation Test
 * Step 2 Verification: Adam should navigate toward GOVERNANCE sector
 * 
 * @author Claude (Opus 4.5) for TGA1
 * @date January 18, 2026
 */

import { describe, it, expect, beforeEach } from "vitest";
import { createTickClock } from "../../temporal";
import { createTemporalPipeline } from "../../temporal/temporal-pipeline";
import { getSectorCoordinates } from "../../cosmology/lattice-constants";
import type { TickClock } from "../../temporal/tick-clock";
import type { TemporalPipeline } from "../../temporal/temporal-pipeline";

describe("Governance Bias Navigation", () => {
  let tickClock: TickClock;
  let pipeline: TemporalPipeline;

  beforeEach(() => {
    tickClock = createTickClock({ initialMode: "SYNTHETIC" });
    pipeline = createTemporalPipeline(tickClock);
    tickClock.start();
  });

  it("should show governance bias influence on trajectory", () => {
    const gov = getSectorCoordinates(1);
    expect(gov).not.toBeNull();
    if (!gov) return;

    const initialState = pipeline.getSpatialState();

    for (let i = 0; i < 100; i++) {
      const result = pipeline.processTick();
      expect(result).not.toBeNull();
      if (!result) break;
    }

    const finalState = pipeline.getSpatialState();
    
    console.log(`\nGovernance Bias Test Results:`);
    console.log(`  Initial position: (${initialState.position.u.toFixed(3)}, ${initialState.position.v.toFixed(3)}, ${initialState.position.w.toFixed(3)})`);
    console.log(`  Final position: (${finalState.position.u.toFixed(3)}, ${finalState.position.v.toFixed(3)}, ${finalState.position.w.toFixed(3)})`);
    console.log(`  Target GOVERNANCE: (${gov.u.toFixed(3)}, ${gov.v.toFixed(3)}, ${gov.w.toFixed(3)})`);
    console.log(`  u-direction progress: ${(finalState.position.u - initialState.position.u).toFixed(3)}`);

    expect(finalState.position.u).toBeGreaterThan(initialState.position.u);

    const govDirectionU = gov.u - initialState.position.u;
    const movementU = finalState.position.u - initialState.position.u;
    const alignedWithGovernance = (govDirectionU > 0 && movementU > 0) || (govDirectionU < 0 && movementU < 0);
    
    expect(alignedWithGovernance).toBe(true);
  });

  it("should show governance bias dominates over lorenz chaos", () => {
    const gov = getSectorCoordinates(1);
    expect(gov).not.toBeNull();
    if (!gov) return;

    for (let i = 0; i < 50; i++) {
      pipeline.processTick();
    }

    const state = pipeline.getSpatialState();
    
    expect(state.position.u).toBeGreaterThan(0);

    console.log(`\nAfter 50 ticks with governance bias:`);
    console.log(`  Position: (${state.position.u.toFixed(3)}, ${state.position.v.toFixed(3)}, ${state.position.w.toFixed(3)})`);
    console.log(`  Target GOVERNANCE: (${gov.u.toFixed(3)}, ${gov.v.toFixed(3)}, ${gov.w.toFixed(3)})`);
  });
});
