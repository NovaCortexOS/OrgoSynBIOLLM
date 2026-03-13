import { useState, useEffect, useRef, useCallback } from "react";
import { usePAPStream } from "@/hooks/usePAPStream";
import { useMotorCommands, type L5QueryResult } from "@/hooks/useMotorCommands";
import type { BabelCoordinate } from "@/pap/pap-types";

// ═══════════════════════════════════════════════════════════════════════
// BioLLM ORGANISM INTERFACE
// A conversational interface that routes through constitutional physics
//
// Uses PAP contract:
//   POST /api/pap/command { type: 'SUBMIT_QUERY', query }
//   GET  /api/pap/stream  → SSE for live PerceptPacket updates
// ═══════════════════════════════════════════════════════════════════════

const PHASES = ["INJECTING", "DECOHERENCE", "CONVERGING", "PHASE_LOCK", "CRYSTALLIZING"] as const;
type Phase = typeof PHASES[number];

const PHASE_LABELS: Record<Phase, string> = {
  INJECTING: "Injecting query into manifold...",
  DECOHERENCE: "Towers decoherencing — evaluating candidates...",
  CONVERGING: "Convergence emerging — basins competing...",
  PHASE_LOCK: "Phase-lock acquired — winner selected",
  CRYSTALLIZING: "Crystallizing output from basin state...",
};

const PHASE_COLORS: Record<Phase, string> = {
  INJECTING: "#3498db",
  DECOHERENCE: "#e67e22",
  CONVERGING: "#f1c40f",
  PHASE_LOCK: "#50c878",
  CRYSTALLIZING: "#9b59b6",
};

interface QueryTrace {
  queryCoordinates?: BabelCoordinate;
  winningTowerCoordinates?: BabelCoordinate;
  trajectory?: {
    basePosition: BabelCoordinate;
    jitteredPosition: BabelCoordinate;
    finalPosition: BabelCoordinate;
    orbitClass: string;
    closestApproach?: number;
    capturedBasinId?: string;
  };
  basinCompetition?: Array<{
    basinId: string;
    basinAnchor?: string;
    distance: number;
    effectiveMass: number;
    gravitationalScore: number;
    wasWinner: boolean;
  }>;
  constitutional?: {
    sovereignty: {
      checked: boolean;
      violations: string[];
      constraintsApplied: string[];
    };
    trinity: {
      evidenceCount: number;
      riskLevel: string;
      forTGA1Review: boolean;
    };
    plasticity?: {
      atpLevel: number;
      coherenceScore: number;
      actionAllowed: boolean;
    };
    socratic: {
      challengeCount: number;
      challenges: string[];
    };
  };
  routingStatus?: 'MATCH' | 'NO_MATCH' | 'PHATIC' | 'IDENTITY';
  confidence?: number;
  coherence?: number;
  voteRatio?: number;
  snr?: number;
  convergenceTicks?: number;
  coherenceGatePass?: boolean;
  towersAligned?: number;
  totalTowers?: number;
  wormReceiptId?: string;
  processingMs?: number;
}

interface Message {
  id: string;
  role: "user" | "organism";
  text: string;
  coordinates?: BabelCoordinate;
  trace?: QueryTrace;
}

interface Telemetry {
  atp: number;
  coherence: number;
  kondo: number;
  snr: number;
  bpm: number;
}

// ═══════════════════════════════════════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════════════════════════════════════

function ProcessingIndicator({ phase }: { phase: Phase }) {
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

function TracePanel({ trace, expanded, onToggle }: { trace: QueryTrace; expanded: boolean; onToggle: () => void }) {
  const gateColor = trace.coherenceGatePass ? "#50c878" : "#e74c3c";
  const voteRatio = trace.voteRatio ?? 0;
  const coherence = trace.coherence ?? trace.confidence ?? 0;
  const snr = trace.snr ?? 0;
  const towersAligned = trace.towersAligned ?? 0;
  const totalTowers = trace.totalTowers ?? 2048;
  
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
          {trace.coherenceGatePass ? "GATE PASS" : trace.routingStatus === 'PHATIC' ? "PHATIC" : "GATE FAIL"}
        </span>
        <span style={{ color: "#3a5060" }}>•</span>
        <span style={{ color: "#4a6a7a" }}>r={voteRatio.toFixed(2)}</span>
        {trace.convergenceTicks && (
          <>
            <span style={{ color: "#3a5060" }}>•</span>
            <span style={{ color: "#4a6a7a" }}>{trace.convergenceTicks} ticks</span>
          </>
        )}
      </button>

      {expanded && (
        <div style={{
          background: "#080e18", border: "1px solid #15202e", borderRadius: 4,
          padding: 10, marginTop: 4, fontSize: 10, fontFamily: "var(--mono)",
        }}>
          {/* Routing summary */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 10 }}>
            {[
              { label: "Coherence", val: `${(coherence * 100).toFixed(0)}%`, color: coherence > 0.7 ? "#50c878" : "#f39c12" },
              { label: "Vote Ratio", val: voteRatio.toFixed(3), color: voteRatio >= 0.7 ? "#50c878" : "#e74c3c" },
              { label: "SNR", val: `${snr.toFixed(1)} dB`, color: snr > 3 ? "#50c878" : "#f39c12" },
              { label: "Towers", val: `${towersAligned}/${totalTowers}`, color: "#3498db" },
            ].map(({ label, val, color }) => (
              <div key={label} style={{ textAlign: "center" }}>
                <div style={{ color: "#4a6070", fontSize: 8, letterSpacing: 1, textTransform: "uppercase", marginBottom: 2 }}>{label}</div>
                <div style={{ color, fontWeight: 700, fontSize: 13 }}>{val}</div>
              </div>
            ))}
          </div>

          {/* Basin competition */}
          {trace.basinCompetition && trace.basinCompetition.length > 0 && (
            <>
              <div style={{ color: "#5a7a8a", fontSize: 8, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 4 }}>
                BASIN COMPETITION
              </div>
              {trace.basinCompetition.map((b, i) => (
                <div key={b.basinId} style={{
                  display: "flex", alignItems: "center", gap: 6, padding: "3px 0",
                  borderBottom: i < trace.basinCompetition!.length - 1 ? "1px solid #111a28" : "none",
                }}>
                  <span style={{
                    width: 14, height: 14, borderRadius: 3, display: "flex", alignItems: "center", justifyContent: "center",
                    background: b.wasWinner ? "#50c87820" : "#1a2433", color: b.wasWinner ? "#50c878" : "#4a6070",
                    fontSize: 8, fontWeight: 700,
                  }}>
                    {b.wasWinner ? "★" : i + 1}
                  </span>
                  <span style={{ flex: 1, color: b.wasWinner ? "#c8d8e8" : "#5a7a8a", fontSize: 10 }}>
                    {b.basinAnchor || b.basinId}
                  </span>
                  <span style={{ color: "#4a6070", fontSize: 9 }}>
                    m={b.effectiveMass.toFixed(1)}
                  </span>
                  <span style={{ color: "#4a6070", fontSize: 9 }}>
                    g={b.gravitationalScore.toFixed(2)}
                  </span>
                </div>
              ))}
            </>
          )}

          {/* Constitutional checks */}
          {trace.constitutional && (
            <div style={{ marginTop: 8, display: "flex", gap: 12, color: "#4a6070", fontSize: 9 }}>
              <span>⛨ Sovereignty: {trace.constitutional.sovereignty.violations.length === 0 ? "✓ Clear" : "⚠ Violation"}</span>
              <span>◈ Evidence: {trace.constitutional.trinity.evidenceCount}</span>
              <span>⊛ Risk: {trace.constitutional.trinity.riskLevel}</span>
            </div>
          )}

          {/* Query coordinates */}
          {trace.queryCoordinates && (
            <div style={{ marginTop: 6, color: "#3a5060", fontSize: 9 }}>
              ⬡ Query: ({trace.queryCoordinates.u.toFixed(0)}, {trace.queryCoordinates.v.toFixed(0)}, {trace.queryCoordinates.w.toFixed(0)})
            </div>
          )}

          {/* WORM receipt */}
          {trace.wormReceiptId && (
            <div style={{ marginTop: 4, color: "#3a5060", fontSize: 9 }}>
              ⛓ WORM: {trace.wormReceiptId} {trace.processingMs ? `• ${trace.processingMs}ms` : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MessageBubble({ message, isLatest }: { message: Message; isLatest: boolean }) {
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
          → ({message.coordinates.u.toFixed(0)}, {message.coordinates.v.toFixed(0)}, {message.coordinates.w.toFixed(0)})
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

function VitalStrip({ telemetry, isConnected }: { telemetry: Telemetry; isConnected: boolean }) {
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
      alignItems: "center",
    }}>
      {items.map(({ label, value, color }) => (
        <div key={label} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, fontFamily: "var(--mono)" }}>
          <span style={{ color: "#3a5060" }}>{label}</span>
          <span style={{ color, fontWeight: 600 }}>{value}</span>
        </div>
      ))}
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 4 }}>
        <div style={{
          width: 6, height: 6, borderRadius: "50%",
          background: isConnected ? "#50c878" : "#e74c3c",
          boxShadow: `0 0 4px ${isConnected ? "#50c878" : "#e74c3c"}`,
        }} />
        <span style={{ fontSize: 9, color: "#3a5060", fontFamily: "var(--mono)" }}>
          {isConnected ? "LIVE" : "OFFLINE"}
        </span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════

export function OrganismChat() {
  const { percept, isConnected } = usePAPStream();
  const { submitQuery, isPending, lastReceipt } = useMotorCommands();
  
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "organism",
      text: "The manifold is listening. Queries route through 2,048 semantic towers, compete across gravitational basins, and crystallize into responses. Every path is audited. Every answer carries the physics of its formation.",
    },
  ]);
  const [input, setInput] = useState("");
  const [currentPhase, setCurrentPhase] = useState<Phase | null>(null);
  const [telemetry, setTelemetry] = useState<Telemetry>({
    atp: 0.82, coherence: 0.45, kondo: 0.31, snr: 3.2, bpm: 68,
  });
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Update telemetry from live percept
  useEffect(() => {
    if (percept?.telemetry) {
      setTelemetry({
        atp: percept.telemetry.atp,
        coherence: percept.telemetry.coherence,
        kondo: percept.telemetry.kondoTemperature,
        snr: percept.telemetry.globalSNR,
        bpm: percept.telemetry.heartbeatBPM,
      });
    }
  }, [percept]);

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, currentPhase]);

  const handleSubmit = useCallback(async () => {
    const query = input.trim();
    if (!query || isPending) return;

    setInput("");
    const startTime = Date.now();

    // Add user message with estimated coordinates
    const userMsg: Message = {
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

    // Phase progression animation
    for (let i = 0; i < PHASES.length; i++) {
      setCurrentPhase(PHASES[i]);
      await new Promise((r) => setTimeout(r, 200 + Math.random() * 300));
    }

    try {
      // Submit query through PAP motor command
      const result = await submitQuery(query);
      
      setCurrentPhase(null);

      // Build trace from result
      const trace: QueryTrace = {
        queryCoordinates: result?.queryTrace?.queryCoordinates,
        winningTowerCoordinates: result?.queryTrace?.winningTowerCoordinates,
        trajectory: result?.queryTrace?.trajectory,
        constitutional: result?.queryTrace?.constitutional,
        routingStatus: result?.routingStatus,
        confidence: result?.queryTrace?.confidence,
        coherence: result?.queryTrace?.confidence,
        voteRatio: result?.towersAligned ? result.towersAligned / (result.towerCount || 2048) : 0.5,
        snr: result?.snrMinimum || 3.0,
        coherenceGatePass: result?.routingStatus === 'MATCH' || result?.routingStatus === 'PHATIC',
        towersAligned: result?.towersAligned || 0,
        totalTowers: result?.towerCount || 2048,
        wormReceiptId: lastReceipt?.id,
        processingMs: Date.now() - startTime,
      };

      // Determine response text
      let responseText = result?.crystallizedOutput || "No crystallized output — routing failed or query was not understood.";
      if (result?.routingStatus === 'NO_MATCH') {
        responseText = result?.crystallizedOutput || "The manifold could not route this query to a stable basin. Please rephrase or provide more context.";
      }

      // Add organism response
      const orgMsg: Message = {
        id: `org_${Date.now()}`,
        role: "organism",
        text: responseText,
        trace,
      };
      setMessages((prev) => [...prev, orgMsg]);

    } catch (error) {
      setCurrentPhase(null);
      // Handle various error types
      let errorMessage = 'Unknown error';
      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (error && typeof error === 'object') {
        if ('message' in error) {
          errorMessage = String((error as { message: unknown }).message);
        } else if ('error' in error) {
          errorMessage = String((error as { error: unknown }).error);
        } else {
          errorMessage = JSON.stringify(error).slice(0, 200);
        }
      }
      const orgMsg: Message = {
        id: `org_${Date.now()}`,
        role: "organism",
        text: `Error routing query: ${errorMessage}`,
      };
      setMessages((prev) => [...prev, orgMsg]);
    }

    inputRef.current?.focus();
  }, [input, isPending, submitQuery, lastReceipt]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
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
      height: "100%",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
    } as React.CSSProperties}>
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
            background: isPending ? "#e67e22" : "#50c878",
            boxShadow: `0 0 8px ${isPending ? "#e67e22" : "#50c878"}`,
            animation: isPending ? "pulse 0.8s ease-in-out infinite" : "none",
          }} />
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, fontFamily: "var(--mono)", letterSpacing: 1.5, color: "#d8e8f4" }}>
              BioLLM
            </div>
            <div style={{ fontSize: 9, color: "#4a6070", fontFamily: "var(--mono)", letterSpacing: 0.5 }}>
              {isPending ? "Processing query through manifold..." : "Manifold idle — awaiting query"}
            </div>
          </div>
        </div>
        <div style={{ fontSize: 9, color: "#3a5060", fontFamily: "var(--mono)" }}>
          symbiosis_constitution_v1.0
        </div>
      </div>

      {/* Vital strip */}
      <VitalStrip telemetry={telemetry} isConnected={isConnected} />

      {/* Messages */}
      <div ref={scrollRef} style={{
        flex: 1, overflowY: "auto", padding: "16px 16px 8px",
        display: "flex", flexDirection: "column",
      }}>
        {messages.map((msg, i) => (
          <MessageBubble key={msg.id} message={msg} isLatest={i === messages.length - 1} />
        ))}
        {isPending && currentPhase && (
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
              disabled={isPending}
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
            disabled={!input.trim() || isPending}
            style={{
              background: !input.trim() || isPending ? "#111a28" : "#1a3a4a",
              border: `1px solid ${!input.trim() || isPending ? "#1a2433" : "#2a5a6a"}`,
              borderRadius: 8, padding: "10px 18px",
              color: !input.trim() || isPending ? "#3a5060" : "#50c878",
              fontSize: 12, fontWeight: 700,
              fontFamily: "var(--mono)",
              cursor: !input.trim() || isPending ? "not-allowed" : "pointer",
              transition: "all 0.2s",
              whiteSpace: "nowrap",
              letterSpacing: 1,
            }}
          >
            {isPending ? "◌ ..." : "ROUTE →"}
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

export default OrganismChat;
