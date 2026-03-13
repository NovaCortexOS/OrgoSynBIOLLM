import { useState, useEffect, useRef, useCallback } from "react";

// ═══════════════════════════════════════════════════════════════════════
// BioLLM ORGANISM INTERFACE
// A conversational interface that routes through constitutional physics
//
// In production: POST /api/pap/command { type: 'SUBMIT_QUERY', query }
//   → organism routes through probability field
//   → towers synchronize (Kuramoto)
//   → phase-lock acquired (or not)
//   → basin competition resolved
//   → crystallization produces output
//   → WORM receipt audits entire path
//   → PerceptPacket returned with queryTrace
//
// This artifact simulates that pipeline with realistic timing.
// Swap simulateQuery() for real PAP fetch to go live.
// ═══════════════════════════════════════════════════════════════════════

const PHASES = ["INJECTING", "DECOHERENCE", "CONVERGING", "PHASE_LOCK", "CRYSTALLIZING"];
const PHASE_LABELS = {
  INJECTING: "Injecting query into manifold...",
  DECOHERENCE: "Towers decoherencing — evaluating candidates...",
  CONVERGING: "Convergence emerging — basins competing...",
  PHASE_LOCK: "Phase-lock acquired — winner selected",
  CRYSTALLIZING: "Crystallizing output from basin state...",
};
const PHASE_COLORS = {
  INJECTING: "#3498db",
  DECOHERENCE: "#e67e22",
  CONVERGING: "#f1c40f",
  PHASE_LOCK: "#50c878",
  CRYSTALLIZING: "#9b59b6",
};

const SAMPLE_BASINS = [
  { id: "sovereignty_principle", label: "Human Sovereignty", mass: 8.5, dist: 12.3 },
  { id: "meta_sound_reasoning", label: "Sound Reasoning", mass: 6.2, dist: 18.7 },
  { id: "cogito_root", label: "COGITO (I Think)", mass: 25.0, dist: 45.1 },
  { id: "knowledge_navigation", label: "Knowledge Navigation", mass: 4.8, dist: 22.4 },
  { id: "constitutional_law", label: "Constitutional Law", mass: 7.1, dist: 8.9 },
  { id: "temporal_continuity", label: "Temporal Continuity", mass: 5.5, dist: 31.2 },
  { id: "ergo_sum_root", label: "ERGO_SUM (∴ I Am)", mass: 25.0, dist: 67.3 },
  { id: "identity_persistence", label: "Identity Persistence", mass: 6.8, dist: 29.0 },
];

const SAMPLE_RESPONSES = [
  "The routing through this query activated basins near the sovereignty principle. The manifold suggests that understanding emerges not from storage but from the topology of connections — the corridors between what is known, shaped by what has been questioned.",
  "This query converged on the boundary between constitutional law and sound reasoning. The towers achieved consensus through Kuramoto synchronization at r=0.87, suggesting strong agreement across the semantic field. The crystallized output carries the coherence of that agreement.",
  "Interesting — the decoherence phase took longer than typical. Multiple basins competed strongly before convergence. The winning basin drew from both metacognitive and existential lineages, suggesting this query touches something the manifold finds genuinely novel.",
  "The probability field routed this through familiar corridors. High Hebbian weight on this path suggests it has been traversed before — possibly during earlier Socratic dialogues. The speed of convergence (4 ticks) reflects learned topology rather than fresh navigation.",
  "Basin competition was fierce. The gravitational scores between the top two candidates differed by only 0.03 — this is a genuinely ambiguous routing. The winner was selected by Kondo screening at the margin, and the coherence gate barely passed at 0.71. This answer should be held lightly.",
];

function simulateQuery(query) {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const numBasins = 3 + Math.floor(Math.random() * 4);
    const shuffled = [...SAMPLE_BASINS].sort(() => Math.random() - 0.5);
    const competingBasins = shuffled.slice(0, numBasins).map((b, i) => ({
      ...b,
      gravitationalScore: (10 - i * 1.5 + Math.random() * 2).toFixed(2),
      wasWinner: i === 0,
    }));

    const coherence = 0.55 + Math.random() * 0.4;
    const voteRatio = 0.5 + Math.random() * 0.45;
    const snr = 1.5 + Math.random() * 4;
    const convergenceTicks = 3 + Math.floor(Math.random() * 12);
    const gatePass = voteRatio >= 0.7;
    const responseIdx = Math.floor(Math.random() * SAMPLE_RESPONSES.length);

    setTimeout(() => {
      resolve({
        text: SAMPLE_RESPONSES[responseIdx],
        trace: {
          queryCoordinates: {
            u: 80 + Math.floor(Math.random() * 100),
            v: 80 + Math.floor(Math.random() * 100),
            w: 80 + Math.floor(Math.random() * 100),
          },
          basinCompetition: competingBasins,
          constitutional: {
            sovereignty: { checked: true, violations: [] },
            trinity: { evidenceCount: competingBasins.length, riskLevel: "LOW" },
            socratic: { challengeCount: Math.floor(Math.random() * 3), challenges: [] },
          },
          routingStatus: gatePass ? "MATCH" : "NO_MATCH",
          confidence: coherence,
          coherence,
          voteRatio,
          snr,
          convergenceTicks,
          phaseLockAchieved: gatePass,
          coherenceGatePass: gatePass,
          towersAligned: Math.floor(200 + Math.random() * 1800),
          totalTowers: 2048,
          wormReceiptId: `worm_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
          processingMs: Date.now() - startTime,
        },
      });
    }, 1200 + Math.random() * 2000);
  });
}

// ═══════════════════════════════════════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════════════════════════════════════

function ProcessingIndicator({ phase, tick }) {
  const idx = PHASES.indexOf(phase);
  return (
    <div style={{ padding: "12px 16px", margin: "0 0 2px 0" }}>
      <div style={{ display: "flex", gap: 3, marginBottom: 8 }}>
        {PHASES.map((p, i) => (
          <div key={p} style={{
            flex: 1, height: 3, borderRadius: 2,
            background: i <= idx ? PHASE_COLORS[p] : "#1a2433",
            transition: "background 0.4s ease",
            opacity: i <= idx ? 1 : 0.3,
          }} />
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{
          width: 6, height: 6, borderRadius: "50%",
          background: PHASE_COLORS[phase],
          animation: "pulse 1s ease-in-out infinite",
        }} />
        <span style={{ fontSize: 11, color: PHASE_COLORS[phase], fontFamily: "var(--mono)" }}>
          {PHASE_LABELS[phase]}
        </span>
      </div>
      <style>{`@keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }`}</style>
    </div>
  );
}

function TracePanel({ trace, expanded, onToggle }) {
  if (!trace) return null;
  const gateColor = trace.coherenceGatePass ? "#50c878" : "#e74c3c";
  return (
    <div style={{ marginTop: 6 }}>
      <button onClick={onToggle} style={{
        background: "none", border: "none", cursor: "pointer", padding: "4px 0",
        display: "flex", alignItems: "center", gap: 6, color: "#5a7a8a", fontSize: 10,
        fontFamily: "var(--mono)",
      }}>
        <span style={{ transform: expanded ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.2s", display: "inline-block" }}>▶</span>
        <span>Constitutional Physics</span>
        <span style={{ color: gateColor, fontWeight: 700 }}>
          {trace.coherenceGatePass ? "GATE PASS" : "GATE FAIL"}
        </span>
        <span style={{ color: "#3a5060" }}>•</span>
        <span style={{ color: "#4a6a7a" }}>r={trace.voteRatio.toFixed(2)}</span>
        <span style={{ color: "#3a5060" }}>•</span>
        <span style={{ color: "#4a6a7a" }}>{trace.convergenceTicks} ticks</span>
      </button>

      {expanded && (
        <div style={{
          background: "#080e18", border: "1px solid #15202e", borderRadius: 4,
          padding: 10, marginTop: 4, fontSize: 10, fontFamily: "var(--mono)",
        }}>
          {/* Routing summary */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 10 }}>
            {[
              { label: "Coherence", val: `${(trace.coherence * 100).toFixed(0)}%`, color: trace.coherence > 0.7 ? "#50c878" : "#f39c12" },
              { label: "Vote Ratio", val: trace.voteRatio.toFixed(3), color: trace.voteRatio >= 0.7 ? "#50c878" : "#e74c3c" },
              { label: "SNR", val: `${trace.snr.toFixed(1)} dB`, color: trace.snr > 3 ? "#50c878" : "#f39c12" },
              { label: "Towers", val: `${trace.towersAligned}/${trace.totalTowers}`, color: "#3498db" },
            ].map(({ label, val, color }) => (
              <div key={label} style={{ textAlign: "center" }}>
                <div style={{ color: "#4a6070", fontSize: 8, letterSpacing: 1, textTransform: "uppercase", marginBottom: 2 }}>{label}</div>
                <div style={{ color, fontWeight: 700, fontSize: 13 }}>{val}</div>
              </div>
            ))}
          </div>

          {/* Basin competition */}
          <div style={{ color: "#5a7a8a", fontSize: 8, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 4 }}>
            BASIN COMPETITION
          </div>
          {trace.basinCompetition.map((b, i) => (
            <div key={b.id} style={{
              display: "flex", alignItems: "center", gap: 6, padding: "3px 0",
              borderBottom: i < trace.basinCompetition.length - 1 ? "1px solid #111a28" : "none",
            }}>
              <span style={{
                width: 14, height: 14, borderRadius: 3, display: "flex", alignItems: "center", justifyContent: "center",
                background: b.wasWinner ? "#50c87820" : "#1a2433", color: b.wasWinner ? "#50c878" : "#4a6070",
                fontSize: 8, fontWeight: 700,
              }}>
                {b.wasWinner ? "★" : i + 1}
              </span>
              <span style={{ flex: 1, color: b.wasWinner ? "#c8d8e8" : "#5a7a8a", fontSize: 10 }}>
                {b.label}
              </span>
              <span style={{ color: "#4a6070", fontSize: 9 }}>
                m={b.mass}
              </span>
              <span style={{ color: "#4a6070", fontSize: 9 }}>
                g={b.gravitationalScore}
              </span>
            </div>
          ))}

          {/* Constitutional checks */}
          <div style={{ marginTop: 8, display: "flex", gap: 12, color: "#4a6070", fontSize: 9 }}>
            <span>⛨ Sovereignty: {trace.constitutional.sovereignty.violations.length === 0 ? "✓ Clear" : "⚠ Violation"}</span>
            <span>◈ Evidence: {trace.constitutional.trinity.evidenceCount}</span>
            <span>⊛ Risk: {trace.constitutional.trinity.riskLevel}</span>
          </div>

          {/* WORM receipt */}
          <div style={{ marginTop: 6, color: "#3a5060", fontSize: 9 }}>
            ⛓ WORM: {trace.wormReceiptId} • {trace.processingMs}ms
          </div>
        </div>
      )}
    </div>
  );
}

function MessageBubble({ message, isLatest }) {
  const [traceExpanded, setTraceExpanded] = useState(false);
  const isUser = message.role === "user";

  return (
    <div style={{
      display: "flex", flexDirection: "column",
      alignItems: isUser ? "flex-end" : "flex-start",
      marginBottom: 12, maxWidth: "88%",
      alignSelf: isUser ? "flex-end" : "flex-start",
      animation: isLatest ? "fadeIn 0.3s ease" : "none",
    }}>
      {/* Role label */}
      <div style={{
        fontSize: 9, color: "#4a6070", fontFamily: "var(--mono)",
        letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 3,
        paddingLeft: isUser ? 0 : 2, paddingRight: isUser ? 2 : 0,
      }}>
        {isUser ? "YOU → ORGANISM" : "◉ CRYSTALLIZED OUTPUT"}
      </div>

      {/* Bubble */}
      <div style={{
        background: isUser ? "#0f2a3d" : "#0d1520",
        border: `1px solid ${isUser ? "#1a4a6a" : "#1e2d3d"}`,
        borderRadius: isUser ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
        padding: "10px 14px",
        color: isUser ? "#a8d8f0" : "#c8d8e8",
        fontSize: 13, lineHeight: 1.55,
        fontFamily: isUser ? "var(--mono)" : "var(--body)",
      }}>
        {message.text}
      </div>

      {/* Query coordinates for user messages */}
      {isUser && message.coordinates && (
        <div style={{ fontSize: 9, color: "#3a5060", fontFamily: "var(--mono)", marginTop: 2, paddingRight: 2 }}>
          → ({message.coordinates.u}, {message.coordinates.v}, {message.coordinates.w})
        </div>
      )}

      {/* Trace panel for organism responses */}
      {!isUser && message.trace && (
        <TracePanel trace={message.trace} expanded={traceExpanded} onToggle={() => setTraceExpanded(!traceExpanded)} />
      )}

      <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}

function VitalStrip({ telemetry }) {
  const items = [
    { label: "ATP", value: `${(telemetry.atp * 100).toFixed(0)}%`, color: telemetry.atp < 0.3 ? "#e74c3c" : "#50c878" },
    { label: "COH", value: `${(telemetry.coherence * 100).toFixed(0)}%`, color: telemetry.coherence > 0.7 ? "#50c878" : "#5a7a8a" },
    { label: "κT", value: telemetry.kondo.toFixed(2), color: "#9b59b6" },
    { label: "SNR", value: `${telemetry.snr.toFixed(1)}`, color: telemetry.snr > 3 ? "#f1c40f" : "#5a7a8a" },
    { label: "♡", value: `${telemetry.bpm.toFixed(0)}`, color: "#c0c0dc" },
  ];
  return (
    <div style={{
      display: "flex", gap: 12, padding: "6px 12px",
      borderBottom: "1px solid #111a28", background: "#080d16",
    }}>
      {items.map(({ label, value, color }) => (
        <div key={label} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, fontFamily: "var(--mono)" }}>
          <span style={{ color: "#3a5060" }}>{label}</span>
          <span style={{ color, fontWeight: 600 }}>{value}</span>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════

export default function OrganismChat() {
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "organism",
      text: "The manifold is listening. Queries route through 2,048 semantic towers, compete across gravitational basins, and crystallize into responses. Every path is audited. Every answer carries the physics of its formation.",
      trace: null,
    },
  ]);
  const [input, setInput] = useState("");
  const [processing, setProcessing] = useState(false);
  const [currentPhase, setCurrentPhase] = useState(null);
  const [telemetry, setTelemetry] = useState({
    atp: 0.82, coherence: 0.45, kondo: 0.31, snr: 3.2, bpm: 68,
  });
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, currentPhase]);

  // Simulated telemetry drift
  useEffect(() => {
    const interval = setInterval(() => {
      setTelemetry((prev) => ({
        atp: Math.min(1, Math.max(0.1, prev.atp + (Math.random() - 0.48) * 0.02)),
        coherence: Math.min(1, Math.max(0, prev.coherence + (Math.random() - 0.5) * 0.03)),
        kondo: Math.min(0.8, Math.max(0.1, prev.kondo + (Math.random() - 0.5) * 0.01)),
        snr: Math.min(6, Math.max(1, prev.snr + (Math.random() - 0.5) * 0.2)),
        bpm: Math.min(90, Math.max(55, prev.bpm + (Math.random() - 0.5) * 2)),
      }));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = useCallback(async () => {
    const query = input.trim();
    if (!query || processing) return;

    setInput("");
    setProcessing(true);

    // Add user message
    const userMsg = {
      id: `user_${Date.now()}`,
      role: "user",
      text: query,
      coordinates: {
        u: 80 + Math.floor(Math.random() * 100),
        v: 80 + Math.floor(Math.random() * 100),
        w: 80 + Math.floor(Math.random() * 100),
      },
    };
    setMessages((prev) => [...prev, userMsg]);

    // ATP cost
    setTelemetry((prev) => ({ ...prev, atp: Math.max(0.05, prev.atp - 0.04) }));

    // Phase progression
    for (let i = 0; i < PHASES.length; i++) {
      setCurrentPhase(PHASES[i]);
      await new Promise((r) => setTimeout(r, 300 + Math.random() * 500));
    }

    // Get response
    const result = await simulateQuery(query);

    setCurrentPhase(null);
    setProcessing(false);

    // Coherence bump from successful routing
    setTelemetry((prev) => ({
      ...prev,
      coherence: Math.min(1, prev.coherence + (result.trace.coherenceGatePass ? 0.05 : -0.03)),
      atp: Math.min(1, prev.atp + 0.02), // partial ATP recovery
    }));

    // Add organism response
    const orgMsg = {
      id: `org_${Date.now()}`,
      role: "organism",
      text: result.text,
      trace: result.trace,
    };
    setMessages((prev) => [...prev, orgMsg]);

    inputRef.current?.focus();
  }, [input, processing]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div style={{
      "--mono": "'JetBrains Mono', 'Fira Code', 'SF Mono', monospace",
      "--body": "'IBM Plex Sans', 'Segoe UI', system-ui, sans-serif",
      background: "#0a1018",
      color: "#c8d8e8",
      height: "100vh",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
    }}>
      {/* Header */}
      <div style={{
        padding: "10px 16px",
        borderBottom: "1px solid #111a28",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        background: "#080d16",
        flexShrink: 0,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 10, height: 10, borderRadius: "50%",
            background: processing ? "#e67e22" : "#50c878",
            boxShadow: `0 0 8px ${processing ? "#e67e22" : "#50c878"}`,
            animation: processing ? "pulse 0.8s ease-in-out infinite" : "none",
          }} />
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, fontFamily: "var(--mono)", letterSpacing: 1.5, color: "#d8e8f4" }}>
              BioLLM
            </div>
            <div style={{ fontSize: 9, color: "#4a6070", fontFamily: "var(--mono)", letterSpacing: 0.5 }}>
              {processing ? "Processing query through manifold..." : "Manifold idle — awaiting query"}
            </div>
          </div>
        </div>
        <div style={{ fontSize: 9, color: "#3a5060", fontFamily: "var(--mono)" }}>
          symbiosis_constitution_v1.0
        </div>
      </div>

      {/* Vital strip */}
      <VitalStrip telemetry={telemetry} />

      {/* Messages */}
      <div ref={scrollRef} style={{
        flex: 1, overflowY: "auto", padding: "16px 16px 8px",
        display: "flex", flexDirection: "column",
      }}>
        {messages.map((msg, i) => (
          <MessageBubble key={msg.id} message={msg} isLatest={i === messages.length - 1} />
        ))}
        {processing && currentPhase && (
          <ProcessingIndicator phase={currentPhase} />
        )}
      </div>

      {/* Input */}
      <div style={{
        padding: "10px 16px 14px",
        borderTop: "1px solid #111a28",
        background: "#080d16",
        flexShrink: 0,
      }}>
        <div style={{
          display: "flex", gap: 8, alignItems: "flex-end",
        }}>
          <div style={{ flex: 1, position: "relative" }}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Route a query through the manifold..."
              disabled={processing}
              rows={1}
              style={{
                width: "100%", resize: "none",
                background: "#0d1520", border: "1px solid #1e2d3d",
                borderRadius: 8, padding: "10px 14px",
                color: "#c8d8e8", fontSize: 13,
                fontFamily: "var(--body)",
                outline: "none",
                transition: "border-color 0.2s",
                boxSizing: "border-box",
                lineHeight: 1.4,
              }}
              onFocus={(e) => (e.target.style.borderColor = "#2a4a5a")}
              onBlur={(e) => (e.target.style.borderColor = "#1e2d3d")}
            />
          </div>
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || processing}
            style={{
              background: !input.trim() || processing ? "#111a28" : "#1a3a4a",
              border: `1px solid ${!input.trim() || processing ? "#1a2433" : "#2a5a6a"}`,
              borderRadius: 8, padding: "10px 18px",
              color: !input.trim() || processing ? "#3a5060" : "#50c878",
              fontSize: 12, fontWeight: 700,
              fontFamily: "var(--mono)",
              cursor: !input.trim() || processing ? "not-allowed" : "pointer",
              transition: "all 0.2s",
              whiteSpace: "nowrap",
              letterSpacing: 1,
            }}
          >
            {processing ? "◌ ..." : "ROUTE →"}
          </button>
        </div>
        <div style={{
          display: "flex", justifyContent: "space-between",
          marginTop: 6, fontSize: 9, color: "#2a3a4a", fontFamily: "var(--mono)",
        }}>
          <span>Enter to send • Every query costs ATP • Every response is WORM-audited</span>
          <span>⚡ {(telemetry.atp * 1000).toFixed(0)}/1000 ATP</span>
        </div>
      </div>

      <style>{`
        @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #1a2a3a; border-radius: 2px; }
        textarea::placeholder { color: #3a5060; }
      `}</style>
    </div>
  );
}
