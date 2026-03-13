import { createResonantEinsteinEngine } from "../server/biollm/unified-geometry/einstein/resonant-einstein-engine";
import { CHR10MotorDecoder } from "../server/biollm/organism/chr10/motor-decoder";
import { createGlobalTick } from "../server/biollm/unified-geometry/einstein/spatial-types";

async function main() {
  const query = process.argv[2] ?? "What is truth?";

  // Engine + decoder
  const engine = createResonantEinsteinEngine(createGlobalTick(0));
  const decoder = new CHR10MotorDecoder({ outputLength: 64 });

  // Run 10 geodesic steps
  for (let step = 1; step <= 10; step++) {
    engine.step(createGlobalTick(step), query);
  }

  const pos = engine.getPosition();
  const out = decoder.decode({ u: pos.u, v: pos.v, w: pos.w } as any);

  // Try to read the temporal seed if exposed
  const einsteinEngine = (engine as any).quantumEngine?.getEinsteinEngine?.();
  const seed =
    einsteinEngine?.getTemporalSeed?.() ??
    (engine as any).getTemporalSeed?.() ??
    "NO_SEED_METHOD";

  console.log("query:", JSON.stringify(query));
  console.log("temporalSeed:", seed);
  console.log("final position:", {
    u: pos.u.toFixed(6),
    v: pos.v.toFixed(6),
    w: pos.w.toFixed(6),
  });
  console.log("output:", JSON.stringify(out.text));
}

main().catch((err) => {
  console.error("ERROR:", err);
  process.exit(1);
});
