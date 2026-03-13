import { useState, useEffect, useCallback, useRef } from "react";

// ═══════════════════════════════════════════════════════════════════════
// PAP MANIFOLD DASHBOARD — BioLLM Organism Monitor
// Connects to: GET /api/pap/percept, GET /api/pap/stream, POST /api/pap/command
// ═══════════════════════════════════════════════════════════════════════

// Simulated PerceptPacket matching pap-types.ts contract
const SEMANTIC_REGIONS = [
  { id: "metabolism", label: "Metabolism", center: { u: 30, v: 30, w: 128 }, radius: 25, type: "METABOLISM", color: "#c0c0dc" },
  { id: "memory_hot", label: "Active Memory", center: { u: 200, v: 128, w: 128 }, radius: 40, type: "MEMORY_HOT", color: "#7c8894" },
  { id: "memory_cold", label: "Cold Archive", center: { u: 230, v: 128, w: 60 }, radius: 30, type: "MEMORY_COLD", color: "#5a6a7a" },
  { id: "constitution", label: "Constitution", center: { u: 128, v: 220, w: 220 }, radius: 35, type: "CONSTITUTION", color: "#d4af37" },
  { id: "cognition", label: "Cognition", center: { u: 128, v: 128, w: 128 }, radius: 50, type: "COGNITION", color: "#50c878" },
  { id: "crystallization", label: "Crystallization", center: { u: 128, v: 60, w: 128 }, radius: 30, type: "CRYSTALLIZATION", color: "#50c878" },
  { id: "audit", label: "Audit Trail", center: { u: 60, v: 200, w: 128 }, radius: 25, type: "AUDIT", color: "#7c8894" },
  { id: "telemetry", label: "Telemetry", center: { u: 60, v: 128, w: 200 }, radius: 25, type: "TELEMETRY", color: "#c0c0dc" },
  { id: "lorenz", label: "Lorenz Heart", center: { u: 128, v: 128, w: 30 }, radius: 20, type: "LORENZ", color: "#c0c0dc" },
];

const COGITO = { id: "COGITO_ROOT", center: { u: 200, v: 200, w: 200 }, depth: 5.0, width: 25.0, label: "I Think", mass: 25.0 };
const ERGO_SUM = { id: "ERGO_SUM_ROOT", center: { u: 56, v: 56, w: 56 }, depth: 5.0, width: 25.0, label: "Therefore I Am", mass: 25.0 };

function generatePercept(tick) {
  const t = tick * 0.02;
  const lorenzX = 10 * Math.sin(t * 0.7) + Math.sin(t * 2.1) * 3;
  const lorenzY = 28 * Math.cos(t * 0.5) + Math.sin(t * 1.3) * 5;
  const lorenzZ = 8/3 * Math.sin(t * 0.3 + 1) + 25;
  
  const atp = 0.6 + 0.3 * Math.sin(t * 0.1) + 0.1 * Math.sin(t * 0.7);
  const stress = Math.max(0, 0.2 + 0.15 * Math.sin(t * 0.3) + 0.05 * Math.random());
  const coherence = Math.min(1, Math.max(0, 0.4 + 0.3 * Math.sin(t * 0.05) + 0.1 * Math.sin(t * 0.2)));
  const kondoT = 0.3 + 0.2 * Math.sin(t * 0.08);
  const globalSNR = 2.5 + 1.5 * Math.sin(t * 0.15) + Math.random() * 0.3;
  const voteRatio = Math.min(1, Math.max(0, 0.65 + 0.2 * Math.sin(t * 0.06) + 0.05 * Math.random()));
  const heartbeat = 60 + 20 * Math.sin(t * 0.04) + 5 * Math.random();

  return {
    tick,
    timestamp: Date.now(),
    telemetry: {
      atp: Math.min(1, Math.max(0, atp)),
      atpRaw: atp * 1000,
      atpCapacity: 1000,
      atpRegenRate: 2,
      stress: Math.min(1, Math.max(0, stress)),
      coherence,
      kondoTemperature: kondoT,
      kondoScreening: Math.exp(-1 / Math.max(0.01, kondoT)),
      kondoConductance: 1 / (1 + Math.exp(-10 * (kondoT - 0.3))),
      globalSNR,
      voteRatio,
      lorenzState: { x: lorenzX, y: lorenzY, z: lorenzZ },
      lorenzPhase: t % (2 * Math.PI),
      heartbeatBPM: heartbeat,
    },
    towerGrid: {
      totalTowers: 2048,
      activeTowers: Math.floor(200 + 100 * Math.sin(t * 0.1)),
      decoherence: { phase: tick % 200 < 50 ? "INJECTION" : tick % 200 < 120 ? "DECOHERENCE" : tick % 200 < 170 ? "CONVERGENCE" : "RESOLUTION" },
    },
    phaseLock: {
      active: voteRatio > 0.7,
      winner: voteRatio > 0.7 ? { towerId: `T_${Math.floor(Math.random() * 2048)}`, alignment: voteRatio } : null,
      evidence: { voteRatio, kondoScreening: Math.exp(-1 / Math.max(0.01, kondoT)) },
    },
    currentQuery: { text: null, processingState: "IDLE" },
    wormChainLength: 2527 + tick,
    recentReceipts: [
      { type: "ANAMNESIS_CORRECTION", id: `worm_${tick}`, tick },
      { type: "SYNTHESIS_DEPOSIT", id: `worm_${tick - 1}`, tick: tick - 1 },
    ],
  };
}

// ═══════════════════════════════════════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════════════════════════════════════

function VitalBar({ label, value, max = 1, color = "#50c878", unit = "", showPercent = true, warn, critical }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const barColor = critical && pct < critical ? "#e74c3c" : warn && pct < warn ? "#f39c12" : color;
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#8899aa", marginBottom: 2 }}>
        <span style={{ fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1, textTransform: "uppercase" }}>{label}</span>
        <span style={{ fontFamily: "'JetBrains Mono', monospace", color: barColor }}>
          {showPercent ? `${pct.toFixed(1)}%` : `${value.toFixed(2)}${unit}`}
        </span>
      </div>
      <div style={{ height: 4, background: "#1a2433", borderRadius: 2, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: barColor, borderRadius: 2, transition: "width 0.3s ease, background 0.3s ease" }} />
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, accent = "#50c878", icon }) {
  return (
    <div style={{
      background: "#0d1520", border: "1px solid #1e2d3d", borderRadius: 6, padding: "12px 14px",
      minWidth: 0, flex: "1 1 0",
    }}>
      <div style={{ fontSize: 10, color: "#5a7a8a", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 4 }}>
        {icon && <span style={{ marginRight: 4 }}>{icon}</span>}{label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color: accent, fontFamily: "'JetBrains Mono', monospace", lineHeight: 1.1 }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 10, color: "#4a6070", marginTop: 2, fontFamily: "'JetBrains Mono', monospace" }}>{sub}</div>}
    </div>
  );
}

function LorenzPlot({ state, history }) {
  const w = 160, h = 90;
  if (!history.length) return null;
  const pts = history.map((s, i) => {
    const x = ((s.x + 25) / 50) * w;
    const y = ((s.z - 10) / 40) * h;
    return `${x},${y}`;
  });
  return (
    <svg width={w} height={h} style={{ display: "block" }}>
      <polyline points={pts.join(" ")} fill="none" stroke="#50c878" strokeWidth={1} opacity={0.6} />
      {pts.length > 0 && (() => {
        const last = pts[pts.length - 1].split(",");
        return <circle cx={last[0]} cy={last[1]} r={3} fill="#50c878" />;
      })()}
    </svg>
  );
}

function ManifoldMap({ regions, cogito, ergoSum, viewport, onNavigate }) {
  const svgRef = useRef(null);
  const scale = 1.8;
  const ox = 10, oy = 10;
  const mapW = 280, mapH = 280;

  const toScreen = (coord) => ({
    x: ox + (coord.u / 255) * (mapW - 2 * ox),
    y: oy + (1 - coord.v / 255) * (mapH - 2 * oy),
  });

  const handleClick = (e) => {
    if (!svgRef.current || !onNavigate) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const u = Math.round(((x - ox) / (mapW - 2 * ox)) * 255);
    const v = Math.round((1 - (y - oy) / (mapH - 2 * oy)) * 255);
    onNavigate({ u: Math.max(0, Math.min(255, u)), v: Math.max(0, Math.min(255, v)), w: 128 });
  };

  return (
    <svg ref={svgRef} width={mapW} height={mapH} onClick={handleClick} style={{ cursor: "crosshair", display: "block" }}>
      <rect width={mapW} height={mapH} fill="#080e18" rx={4} />
      {/* Grid */}
      {Array.from({ length: 9 }, (_, i) => {
        const x = ox + ((i + 1) / 10) * (mapW - 2 * ox);
        const y = oy + ((i + 1) / 10) * (mapH - 2 * oy);
        return (
          <g key={i}>
            <line x1={x} y1={oy} x2={x} y2={mapH - oy} stroke="#111c2a" strokeWidth={0.5} />
            <line x1={ox} y1={y} x2={mapW - ox} y2={y} stroke="#111c2a" strokeWidth={0.5} />
          </g>
        );
      })}
      {/* Regions */}
      {regions.map((r) => {
        const s = toScreen(r.center);
        const rad = (r.radius / 255) * (mapW - 2 * ox);
        return (
          <g key={r.id}>
            <circle cx={s.x} cy={s.y} r={rad} fill={r.color} opacity={0.08} />
            <circle cx={s.x} cy={s.y} r={rad} fill="none" stroke={r.color} strokeWidth={0.5} opacity={0.3} />
            <text x={s.x} y={s.y + 3} textAnchor="middle" fontSize={7} fill={r.color} opacity={0.6} fontFamily="'JetBrains Mono', monospace">
              {r.label}
            </text>
          </g>
        );
      })}
      {/* COGITO */}
      {(() => {
        const s = toScreen(cogito.center);
        return (
          <g>
            <circle cx={s.x} cy={s.y} r={6} fill="#3498db" opacity={0.3} />
            <circle cx={s.x} cy={s.y} r={3} fill="#3498db" />
            <text x={s.x} y={s.y - 9} textAnchor="middle" fontSize={7} fill="#3498db" fontWeight="bold" fontFamily="'JetBrains Mono', monospace">COGITO</text>
          </g>
        );
      })()}
      {/* ERGO_SUM */}
      {(() => {
        const s = toScreen(ergoSum.center);
        return (
          <g>
            <circle cx={s.x} cy={s.y} r={6} fill="#e67e22" opacity={0.3} />
            <circle cx={s.x} cy={s.y} r={3} fill="#e67e22" />
            <text x={s.x} y={s.y - 9} textAnchor="middle" fontSize={7} fill="#e67e22" fontWeight="bold" fontFamily="'JetBrains Mono', monospace">ERGO_SUM</text>
          </g>
        );
      })()}
      {/* Corridor line */}
      {(() => {
        const c = toScreen(cogito.center);
        const e = toScreen(ergoSum.center);
        return <line x1={c.x} y1={c.y} x2={e.x} y2={e.y} stroke="#ffffff" strokeWidth={0.5} opacity={0.1} strokeDasharray="3,3" />;
      })()}
      {/* Viewport indicator */}
      {viewport && (() => {
        const s = toScreen(viewport);
        return (
          <g>
            <circle cx={s.x} cy={s.y} r={5} fill="none" stroke="#ffffff" strokeWidth={1} opacity={0.8} />
            <line x1={s.x - 7} y1={s.y} x2={s.x + 7} y2={s.y} stroke="#ffffff" strokeWidth={0.5} opacity={0.4} />
            <line x1={s.x} y1={s.y - 7} x2={s.x} y2={s.y + 7} stroke="#ffffff" strokeWidth={0.5} opacity={0.4} />
          </g>
        );
      })()}
      {/* Axes labels */}
      <text x={mapW / 2} y={mapH - 1} textAnchor="middle" fontSize={8} fill="#334455" fontFamily="'JetBrains Mono', monospace">u → concrete</text>
      <text x={3} y={mapH / 2} textAnchor="middle" fontSize={8} fill="#334455" fontFamily="'JetBrains Mono', monospace" transform={`rotate(-90, 3, ${mapH / 2})`}>v → logical</text>
    </svg>
  );
}

function WormFeed({ receipts, chainLength }) {
  const typeColors = {
    ANAMNESIS_CORRECTION: "#9b59b6",
    SYNTHESIS_DEPOSIT: "#50c878",
    TICK_ADVANCE: "#334455",
    NAVIGATION: "#3498db",
    BASIN_FORMED: "#e67e22",
    PHASE_LOCK_ACQUIRED: "#f1c40f",
    COHERENCE_GATE_BLOCKED: "#e74c3c",
  };
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontSize: 10, color: "#5a7a8a", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1.5, textTransform: "uppercase" }}>⛓ WORM CHAIN</span>
        <span style={{ fontSize: 12, color: "#50c878", fontFamily: "'JetBrains Mono', monospace", fontWeight: 700 }}>{chainLength.toLocaleString()}</span>
      </div>
      {receipts.map((r, i) => (
        <div key={r.id || i} style={{
          display: "flex", alignItems: "center", gap: 6, padding: "3px 0",
          borderBottom: "1px solid #111c2a", fontSize: 10, fontFamily: "'JetBrains Mono', monospace",
        }}>
          <span style={{
            background: typeColors[r.type] || "#555",
            color: "#fff", padding: "1px 5px", borderRadius: 3, fontSize: 8,
            whiteSpace: "nowrap", minWidth: 60, textAlign: "center",
          }}>
            {r.type?.replace(/_/g, " ").substring(0, 16)}
          </span>
          <span style={{ color: "#4a6070" }}>#{r.tick}</span>
        </div>
      ))}
    </div>
  );
}

function TowerStatus({ grid }) {
  const pct = ((grid.activeTowers / grid.totalTowers) * 100).toFixed(1);
  const phaseColor = { IDLE: "#4a6070", INJECTION: "#3498db", DECOHERENCE: "#e67e22", CONVERGENCE: "#f1c40f", RESOLUTION: "#50c878" };
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 10, color: "#5a7a8a", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1.5, textTransform: "uppercase" }}>◈ TOWER GRID</span>
        <span style={{ fontSize: 10, color: "#50c878", fontFamily: "'JetBrains Mono', monospace" }}>{grid.activeTowers}/{grid.totalTowers}</span>
      </div>
      <VitalBar label="Active" value={grid.activeTowers} max={grid.totalTowers} color="#3498db" />
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, fontFamily: "'JetBrains Mono', monospace" }}>
        <span style={{ color: "#5a7a8a" }}>Phase:</span>
        <span style={{
          background: phaseColor[grid.decoherence?.phase] || "#333",
          color: "#fff", padding: "1px 6px", borderRadius: 3, fontSize: 9,
        }}>
          {grid.decoherence?.phase || "IDLE"}
        </span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// MAIN DASHBOARD
// ═══════════════════════════════════════════════════════════════════════

export default function PAPDashboard() {
  const [tick, setTick] = useState(0);
  const [percept, setPercept] = useState(() => generatePercept(0));
  const [lorenzHistory, setLorenzHistory] = useState([]);
  const [viewport, setViewport] = useState({ u: 128, v: 128, w: 128 });
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Simulate PAP stream (replace with real EventSource to /api/pap/stream)
    setConnected(true);
    const interval = setInterval(() => {
      setTick((t) => {
        const next = t + 1;
        const p = generatePercept(next);
        setPercept(p);
        setLorenzHistory((h) => [...h.slice(-80), p.telemetry.lorenzState]);
        return next;
      });
    }, 200);
    return () => clearInterval(interval);
  }, []);

  const handleNavigate = useCallback((coord) => {
    setViewport(coord);
    // In real implementation: sendCommand({ type: 'NAVIGATE', target: coord })
  }, []);

  const t = percept.telemetry;
  const basinDist = Math.sqrt(
    (COGITO.center.u - ERGO_SUM.center.u) ** 2 +
    (COGITO.center.v - ERGO_SUM.center.v) ** 2 +
    (COGITO.center.w - ERGO_SUM.center.w) ** 2
  ).toFixed(1);

  return (
    <div style={{
      background: "#0a1018", color: "#c8d8e8", minHeight: "100vh", fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      padding: 16,
    }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, borderBottom: "1px solid #1e2d3d", paddingBottom: 10 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: 2, color: "#e8f0f8" }}>
            ◉ BioLLM PAP MANIFOLD
          </div>
          <div style={{ fontSize: 9, color: "#4a6070", letterSpacing: 1, marginTop: 2 }}>
            PERCEPT-ACTION PROTOCOL — ORGANISM MONITOR
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: 10, color: "#4a6070", fontFamily: "'JetBrains Mono', monospace" }}>
            TICK {tick.toString().padStart(6, "0")}
          </div>
          <div style={{
            width: 8, height: 8, borderRadius: "50%",
            background: connected ? "#50c878" : "#e74c3c",
            boxShadow: connected ? "0 0 6px #50c878" : "0 0 6px #e74c3c",
          }} />
        </div>
      </div>

      {/* Main Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "280px 1fr 220px", gap: 12, minHeight: 0 }}>
        
        {/* LEFT: Manifold Map + Self-Awareness */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ background: "#0d1520", border: "1px solid #1e2d3d", borderRadius: 6, padding: 8 }}>
            <div style={{ fontSize: 10, color: "#5a7a8a", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 6 }}>
              ◎ BABEL SPACE (U×V)
            </div>
            <ManifoldMap
              regions={SEMANTIC_REGIONS}
              cogito={COGITO}
              ergoSum={ERGO_SUM}
              viewport={viewport}
              onNavigate={handleNavigate}
            />
            <div style={{ fontSize: 9, color: "#334455", textAlign: "center", marginTop: 4 }}>
              Click to navigate • Viewport: ({viewport.u}, {viewport.v}, {viewport.w})
            </div>
          </div>
          
          {/* Self-Awareness */}
          <div style={{ background: "#0d1520", border: "1px solid #1e2d3d", borderRadius: 6, padding: 12 }}>
            <div style={{ fontSize: 10, color: "#5a7a8a", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 8 }}>
              ∞ STRANGE LOOP
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              <StatCard label="COGITO" value="I Think" sub={`(${COGITO.center.u},${COGITO.center.v},${COGITO.center.w})`} accent="#3498db" />
              <StatCard label="ERGO SUM" value="∴ I Am" sub={`(${ERGO_SUM.center.u},${ERGO_SUM.center.v},${ERGO_SUM.center.w})`} accent="#e67e22" />
            </div>
            <div style={{ marginTop: 8 }}>
              <VitalBar label="Basin Distance" value={249.4} max={441} color="#8e44ad" showPercent={false} unit="" />
              <div style={{ fontSize: 9, color: "#4a6070", textAlign: "center" }}>
                {basinDist} units — corridors must close this gap
              </div>
            </div>
          </div>
        </div>

        {/* CENTER: Vitals + Stats */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {/* Top stat cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
            <StatCard label="ATP" value={`${(t.atp * 100).toFixed(0)}%`} sub={`${t.atpRaw.toFixed(0)}/${t.atpCapacity}`} accent={t.atp < 0.3 ? "#e74c3c" : "#50c878"} icon="⚡" />
            <StatCard label="Coherence" value={`${(t.coherence * 100).toFixed(0)}%`} sub={t.coherence > 0.7 ? "Consensus" : "Dispersed"} accent={t.coherence > 0.7 ? "#50c878" : "#f39c12"} icon="◉" />
            <StatCard label="Heartbeat" value={`${t.heartbeatBPM.toFixed(0)}`} sub="BPM" accent="#c0c0dc" icon="♡" />
            <StatCard label="Vote Ratio" value={t.voteRatio.toFixed(2)} sub={t.voteRatio >= 0.7 ? "GATE PASS" : "GATE FAIL"} accent={t.voteRatio >= 0.7 ? "#50c878" : "#e74c3c"} icon="⧫" />
          </div>

          {/* Vital bars */}
          <div style={{ background: "#0d1520", border: "1px solid #1e2d3d", borderRadius: 6, padding: 12 }}>
            <div style={{ fontSize: 10, color: "#5a7a8a", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 8 }}>
              ♦ ORGANISM TELEMETRY
            </div>
            <VitalBar label="ATP Level" value={t.atp} color="#50c878" warn={30} critical={15} />
            <VitalBar label="Stress" value={t.stress} color="#e74c3c" />
            <VitalBar label="Coherence" value={t.coherence} color="#3498db" />
            <VitalBar label="Global SNR" value={t.globalSNR} max={6} showPercent={false} unit=" dB" color="#f1c40f" />
            <VitalBar label="Kondo Temperature" value={t.kondoTemperature} max={1} color="#9b59b6" />
            <VitalBar label="Kondo Screening" value={t.kondoScreening} color="#8e44ad" />
          </div>

          {/* Lorenz */}
          <div style={{ background: "#0d1520", border: "1px solid #1e2d3d", borderRadius: 6, padding: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: 10, color: "#5a7a8a", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1.5, textTransform: "uppercase" }}>
                ∿ LORENZ ATTRACTOR
              </span>
              <span style={{ fontSize: 9, color: "#4a6070", fontFamily: "'JetBrains Mono', monospace" }}>
                ({t.lorenzState.x.toFixed(1)}, {t.lorenzState.y.toFixed(1)}, {t.lorenzState.z.toFixed(1)})
              </span>
            </div>
            <LorenzPlot state={t.lorenzState} history={lorenzHistory} />
          </div>

          {/* Phase Lock */}
          <div style={{ background: "#0d1520", border: "1px solid #1e2d3d", borderRadius: 6, padding: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 10, color: "#5a7a8a", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1.5, textTransform: "uppercase" }}>
                ◈ PHASE LOCK
              </span>
              <span style={{
                fontSize: 9, padding: "2px 8px", borderRadius: 3,
                background: percept.phaseLock.active ? "#50c87830" : "#e74c3c30",
                color: percept.phaseLock.active ? "#50c878" : "#e74c3c",
                fontFamily: "'JetBrains Mono', monospace", fontWeight: 700,
              }}>
                {percept.phaseLock.active ? "LOCKED" : "SEARCHING"}
              </span>
            </div>
            {percept.phaseLock.winner && (
              <div style={{ fontSize: 10, color: "#4a6070", marginTop: 4, fontFamily: "'JetBrains Mono', monospace" }}>
                Winner: {percept.phaseLock.winner.towerId} • Alignment: {percept.phaseLock.winner.alignment.toFixed(3)}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Tower Grid + WORM Feed */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ background: "#0d1520", border: "1px solid #1e2d3d", borderRadius: 6, padding: 12 }}>
            <TowerStatus grid={percept.towerGrid} />
          </div>

          <div style={{ background: "#0d1520", border: "1px solid #1e2d3d", borderRadius: 6, padding: 12, flex: 1, overflow: "auto" }}>
            <WormFeed receipts={percept.recentReceipts} chainLength={percept.wormChainLength} />
          </div>

          {/* Learning Loop placeholder */}
          <div style={{ background: "#0d1520", border: "1px solid #1a2838", borderRadius: 6, padding: 12 }}>
            <div style={{ fontSize: 10, color: "#5a7a8a", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 6 }}>
              ⊛ SOCRATIC LOOP
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
              <div style={{ fontSize: 9, color: "#4a6070" }}>Dialogues: <span style={{ color: "#50c878" }}>—</span></div>
              <div style={{ fontSize: 9, color: "#4a6070" }}>Syntheses: <span style={{ color: "#50c878" }}>—</span></div>
              <div style={{ fontSize: 9, color: "#4a6070" }}>Anamneses: <span style={{ color: "#9b59b6" }}>—</span></div>
              <div style={{ fontSize: 9, color: "#4a6070" }}>Aporias: <span style={{ color: "#e74c3c" }}>—</span></div>
            </div>
            <div style={{ fontSize: 8, color: "#334455", marginTop: 6, textAlign: "center", fontStyle: "italic" }}>
              Connect to /api/learning/socratic-loop/stats
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{ marginTop: 12, borderTop: "1px solid #1e2d3d", paddingTop: 8, display: "flex", justifyContent: "space-between", fontSize: 9, color: "#334455" }}>
        <span>PAP Contract: GET /api/pap/percept • POST /api/pap/command • GET /api/pap/stream</span>
        <span>Genesis: symbiosis_constitution_v1.0 • 2026-01-28T06:22:11Z</span>
      </div>
    </div>
  );
}
