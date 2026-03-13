/**
 * BioLLM Telemetry Dashboard
 * 
 * Real-time organism observability interface with:
 * - Homeostasis gauges (α, δ, κ, λ, γ)
 * - Fluorescent probe spectrum
 * - Lorenz attractor visualization
 * - Event stream table
 * - WORM receipt chain viewer
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import type {
  HomeostasisPacket,
  LorenzTelemetryResponse,
  FluorescentProbe,
  GenericTelemetryEvent,
  WORMReceipt,
  TelemetryStatus,
  DetectedAnomaly,
  TelemetrySSEEvent,
  EventCategory,
  EventSeverity,
  OrganismState,
} from '@/types/telemetry-types';

const API_BASE = '/api/biollm/telemetry';

const ENDPOINTS = {
  status: `${API_BASE}/status`,
  events: `${API_BASE}/events`,
  homeostasis: `${API_BASE}/homeostasis`,
  lorenz: `${API_BASE}/lorenz`,
  probes: `${API_BASE}/probes`,
  wormReceipts: `${API_BASE}/worm`,
  stream: `${API_BASE}/stream`,
};

function useSSE(url: string, onMessage: (data: TelemetrySSEEvent) => void) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const eventSource = new EventSource(url);
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      setConnected(true);
      setError(null);
    };

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessage(data);
      } catch (e) {
        console.error('SSE parse error:', e);
      }
    };

    eventSource.onerror = () => {
      setConnected(false);
      setError('Connection lost');
    };

    return () => {
      eventSource.close();
    };
  }, [url, onMessage]);

  return { connected, error };
}

interface HomeostasisGaugeProps {
  label: string;
  symbol: string;
  value: number;
  description: string;
}

function HomeostasisGauge({ label, symbol, value, description }: HomeostasisGaugeProps) {
  const percentage = Math.min(Math.max(value * 100, 0), 100);
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;
  
  const getStatusColor = (val: number) => {
    if (val < 0.3) return '#00ff88';
    if (val < 0.6) return '#ffcc00';
    return '#ff4444';
  };

  return (
    <div className="gauge-container">
      <div className="gauge-label">{label}</div>
      <div className="gauge-ring">
        <svg width="120" height="120" viewBox="0 0 120 120">
          <circle
            cx="60"
            cy="60"
            r="45"
            fill="none"
            stroke="rgba(0, 255, 136, 0.1)"
            strokeWidth="8"
          />
          <circle
            cx="60"
            cy="60"
            r="45"
            fill="none"
            stroke={getStatusColor(value)}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            transform="rotate(-90 60 60)"
            style={{ transition: 'stroke-dashoffset 0.5s ease, stroke 0.3s ease' }}
          />
          <text x="60" y="55" textAnchor="middle" className="gauge-symbol">
            {symbol}
          </text>
          <text x="60" y="75" textAnchor="middle" className="gauge-value">
            {value.toFixed(3)}
          </text>
        </svg>
      </div>
      <div className="gauge-description">{description}</div>
    </div>
  );
}

interface ProbeSpectrumProps {
  probes: FluorescentProbe[];
}

function ProbeSpectrum({ probes }: ProbeSpectrumProps) {
  if (!probes || probes.length === 0) {
    return (
      <div className="probe-spectrum empty">
        <div className="empty-message">No probes active</div>
      </div>
    );
  }

  const wavelengthToColor = (nm: number) => {
    if (nm < 450) return '#4400ff';
    if (nm < 490) return '#00ccff';
    if (nm < 520) return '#00ff88';
    if (nm < 565) return '#88ff00';
    if (nm < 590) return '#ffcc00';
    if (nm < 625) return '#ff8800';
    return '#ff0044';
  };

  return (
    <div className="probe-spectrum">
      <div className="spectrum-header">
        <span className="spectrum-title">Fluorescent Probe Spectrum</span>
        <span className="spectrum-range">480nm — 650nm</span>
      </div>
      <div className="spectrum-bars">
        {probes.map((probe) => (
          <div
            key={probe.geneId}
            className="probe-bar"
            style={{
              '--probe-color': wavelengthToColor(probe.wavelength),
            } as React.CSSProperties}
          >
            <div className="probe-bar-fill" style={{ height: `${probe.intensity * 100}%` }} />
            <div className="probe-bar-label">
              <span className="probe-gene">{probe.geneId.replace('GENE_', '')}</span>
              <span className="probe-wavelength">{probe.wavelength}nm</span>
            </div>
          </div>
        ))}
      </div>
      <div className="spectrum-legend">
        <div className="legend-item">
          <div className="legend-color" style={{ background: '#00ff88' }} />
          <span>Normal</span>
        </div>
        <div className="legend-item">
          <div className="legend-color" style={{ background: '#ffcc00' }} />
          <span>Elevated</span>
        </div>
        <div className="legend-item">
          <div className="legend-color" style={{ background: '#ff4444' }} />
          <span>Critical</span>
        </div>
      </div>
    </div>
  );
}

interface LorenzAttractorProps {
  lorenzData: LorenzTelemetryResponse | null;
}

function LorenzAttractor({ lorenzData }: LorenzAttractorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const trajectoryRef = useRef<THREE.Vector3[]>([]);
  const animationRef = useRef<number>(0);
  const [webGLError, setWebGLError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) {
        setWebGLError('WebGL not supported in this browser');
        return;
      }
    } catch {
      setWebGLError('WebGL initialization failed');
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ 
        antialias: true, 
        alpha: true 
      });
    } catch (e) {
      setWebGLError('Failed to create WebGL renderer');
      return;
    }

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    
    const camera = new THREE.PerspectiveCamera(75, 400 / 300, 0.1, 1000);
    camera.position.set(50, 50, 50);
    camera.lookAt(0, 0, 25);

    renderer.setSize(400, 300);
    renderer.setClearColor(0x000000, 0);
    rendererRef.current = renderer;
    containerRef.current.appendChild(renderer.domElement);

    const boundsGeometry = new THREE.BoxGeometry(60, 60, 60);
    const boundsEdges = new THREE.EdgesGeometry(boundsGeometry);
    const boundsMaterial = new THREE.LineBasicMaterial({ 
      color: 0x00ff88, 
      transparent: true, 
      opacity: 0.2 
    });
    const boundsLine = new THREE.LineSegments(boundsEdges, boundsMaterial);
    boundsLine.position.set(0, 0, 25);
    scene.add(boundsLine);

    const axisHelper = new THREE.AxesHelper(20);
    (axisHelper.material as THREE.Material).opacity = 0.3;
    (axisHelper.material as THREE.Material).transparent = true;
    scene.add(axisHelper);

    const trajectoryMaterial = new THREE.LineBasicMaterial({ 
      color: 0x00ffcc,
      transparent: true,
      opacity: 0.8
    });
    const trajectoryGeometry = new THREE.BufferGeometry();
    const trajectoryLine = new THREE.Line(trajectoryGeometry, trajectoryMaterial);
    scene.add(trajectoryLine);

    const markerGeometry = new THREE.SphereGeometry(1.5, 16, 16);
    const markerMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff88 });
    const marker = new THREE.Mesh(markerGeometry, markerMaterial);
    scene.add(marker);

    let rotation = 0;
    const animate = () => {
      animationRef.current = requestAnimationFrame(animate);
      rotation += 0.002;
      camera.position.x = 60 * Math.cos(rotation);
      camera.position.z = 60 * Math.sin(rotation) + 25;
      camera.lookAt(0, 0, 25);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animationRef.current);
      renderer.dispose();
      if (containerRef.current && renderer.domElement.parentNode === containerRef.current) {
        containerRef.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    if (!lorenzData || !sceneRef.current) return;

    const { x, y, z } = lorenzData.currentState || { x: 0, y: 0, z: 0 };
    
    trajectoryRef.current.push(new THREE.Vector3(x, y, z));
    if (trajectoryRef.current.length > 500) {
      trajectoryRef.current.shift();
    }

    const trajectoryLine = sceneRef.current.children.find(c => c.type === 'Line') as THREE.Line;
    if (trajectoryLine) {
      const positions = new Float32Array(trajectoryRef.current.length * 3);
      trajectoryRef.current.forEach((point, i) => {
        positions[i * 3] = point.x;
        positions[i * 3 + 1] = point.y;
        positions[i * 3 + 2] = point.z;
      });
      trajectoryLine.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    }

    const marker = sceneRef.current.children.find(c => c.type === 'Mesh') as THREE.Mesh;
    if (marker) {
      marker.position.set(x, y, z);
    }
  }, [lorenzData]);

  return (
    <div className="lorenz-wrapper">
      <div className="lorenz-header">
        <span className="lorenz-title">Lorenz Attractor</span>
        <span className="lorenz-params">
          σ={lorenzData?.params?.sigma?.toFixed(2) || '10.00'} | 
          ρ={lorenzData?.params?.rho?.toFixed(2) || '28.00'} | 
          β={lorenzData?.params?.beta?.toFixed(2) || '2.67'}
        </span>
      </div>
      {webGLError ? (
        <div className="lorenz-fallback" data-testid="lorenz-fallback">
          <div className="fallback-icon">◎</div>
          <div className="fallback-message">{webGLError}</div>
          <div className="fallback-coords">
            {lorenzData?.currentState && (
              <>
                <span>x: {lorenzData.currentState.x.toFixed(4)}</span>
                <span>y: {lorenzData.currentState.y.toFixed(4)}</span>
                <span>z: {lorenzData.currentState.z.toFixed(4)}</span>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="lorenz-canvas" ref={containerRef} />
      )}
      <div className="lorenz-state">
        {lorenzData?.currentState && (
          <>
            <span>x: {lorenzData.currentState.x.toFixed(4)}</span>
            <span>y: {lorenzData.currentState.y.toFixed(4)}</span>
            <span>z: {lorenzData.currentState.z.toFixed(4)}</span>
            <span>t: {lorenzData.currentState.t.toFixed(2)}</span>
          </>
        )}
      </div>
    </div>
  );
}

interface EventStreamProps {
  events: GenericTelemetryEvent[];
  maxEvents?: number;
}

function EventStream({ events, maxEvents = 50 }: EventStreamProps) {
  const [filter, setFilter] = useState<string>('all');
  
  const categoryColors: Record<string, string> = {
    lifecycle: '#00ff88',
    governance: '#ffcc00',
    cognition: '#00ccff',
    security: '#ff4444',
    performance: '#ff88ff',
  };

  const severityIcons: Record<EventSeverity, string> = {
    info: '○',
    warning: '◐',
    critical: '●',
    fatal: '◉',
  };

  const filteredEvents = events
    .filter(e => filter === 'all' || e.category === filter)
    .slice(0, maxEvents);

  return (
    <div className="event-stream-wrapper">
      <div className="event-header">
        <span className="event-title">Event Stream</span>
        <div className="event-filters">
          {['all', 'lifecycle', 'governance', 'cognition', 'security', 'performance'].map(cat => (
            <button
              key={cat}
              className={`filter-btn ${filter === cat ? 'active' : ''}`}
              onClick={() => setFilter(cat)}
              style={{ '--filter-color': categoryColors[cat] || '#888' } as React.CSSProperties}
              data-testid={`filter-${cat}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>
      <div className="event-table">
        <div className="event-row header">
          <span className="event-col time">Time</span>
          <span className="event-col category">Category</span>
          <span className="event-col type">Type</span>
          <span className="event-col severity">Sev</span>
          <span className="event-col node">Node</span>
        </div>
        {filteredEvents.map((event, idx) => (
          <div 
            key={event.eventId || idx} 
            className="event-row"
            style={{ '--row-color': categoryColors[event.category] || '#888' } as React.CSSProperties}
            data-testid={`event-row-${idx}`}
          >
            <span className="event-col time">
              {new Date(event.timestamp).toLocaleTimeString()}
            </span>
            <span className="event-col category">{event.category}</span>
            <span className="event-col type">{event.eventType}</span>
            <span className="event-col severity">
              {severityIcons[event.severity] || '○'}
            </span>
            <span className="event-col node">{event.nodeId || '—'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface WORMChainViewerProps {
  receipts: WORMReceipt[];
}

function WORMChainViewer({ receipts }: WORMChainViewerProps) {
  const [expanded, setExpanded] = useState<number | null>(null);

  if (!receipts || receipts.length === 0) {
    return (
      <div className="worm-viewer empty">
        <div className="empty-message">No WORM receipts</div>
      </div>
    );
  }

  return (
    <div className="worm-viewer-wrapper">
      <div className="worm-header">
        <span className="worm-title">WORM Receipt Chain</span>
        <span className="worm-count">{receipts.length} receipts</span>
      </div>
      <div className="worm-chain">
        {receipts.map((receipt, idx) => (
          <div 
            key={receipt.receiptId}
            className={`worm-receipt ${receipt.isViolation ? 'violation' : ''} ${expanded === idx ? 'expanded' : ''}`}
            onClick={() => setExpanded(expanded === idx ? null : idx)}
            data-testid={`worm-receipt-${idx}`}
          >
            <div className="receipt-header">
              <span className="receipt-id">{receipt.receiptId.slice(0, 8)}...</span>
              <span className="receipt-tier">Tier {receipt.tier}</span>
              <span className={`receipt-type ${receipt.eventType.toLowerCase()}`}>
                {receipt.eventType}
              </span>
            </div>
            {expanded === idx && (
              <div className="receipt-details">
                <div className="receipt-row">
                  <span className="label">Subsystem:</span>
                  <span className="value">{receipt.subsystem}</span>
                </div>
                <div className="receipt-row">
                  <span className="label">Prev Hash:</span>
                  <span className="value hash">{receipt.prevHash?.slice(0, 16) || 'genesis'}...</span>
                </div>
                <div className="receipt-row">
                  <span className="label">Hash:</span>
                  <span className="value hash">{receipt.hash.slice(0, 16)}...</span>
                </div>
                <div className="receipt-row">
                  <span className="label">Timestamp:</span>
                  <span className="value">{new Date(receipt.timestamp).toISOString()}</span>
                </div>
              </div>
            )}
            {idx < receipts.length - 1 && (
              <div className="chain-link">
                <svg width="20" height="30" viewBox="0 0 20 30">
                  <path d="M10 0 L10 30" stroke="#00ff88" strokeWidth="2" strokeDasharray="4 2" />
                </svg>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

interface OrganismStatusProps {
  status: TelemetryStatus | null;
}

function OrganismStatusPanel({ status }: OrganismStatusProps) {
  const stateColors: Record<OrganismState, string> = {
    DORMANT: '#666',
    GENOME_LOADED: '#00ccff',
    CHROMATIN_SET: '#00ff88',
    TRANSCRIBING: '#88ff00',
    TRANSLATING: '#ffcc00',
    NAVIGATING: '#ff8800',
    LIVE: '#00ff88',
  };

  return (
    <div className="organism-status-wrapper">
      <div className="status-header">
        <div className="status-indicator" style={{ '--state-color': stateColors[status?.state as OrganismState] || '#666' } as React.CSSProperties}>
          <div className="indicator-pulse" />
        </div>
        <div className="status-text">
          <span className="status-label">Organism State</span>
          <span className="status-value" data-testid="organism-state">{status?.state || 'UNKNOWN'}</span>
        </div>
      </div>
      <div className="status-metrics">
        <div className="metric">
          <span className="metric-label">Boot Stage</span>
          <span className="metric-value">{status?.bootStage || 0}/6</span>
        </div>
        <div className="metric">
          <span className="metric-label">Proteins</span>
          <span className="metric-value">{status?.proteinsAvailable || 0}</span>
        </div>
        <div className="metric">
          <span className="metric-label">ATP Budget</span>
          <span className="metric-value">{status?.atpBudget || 0}</span>
        </div>
        <div className="metric">
          <span className="metric-label">Events</span>
          <span className="metric-value">{status?.totalEvents || 0}</span>
        </div>
      </div>
    </div>
  );
}

interface AnomalyAlertsProps {
  anomalies: DetectedAnomaly[];
}

function AnomalyAlerts({ anomalies }: AnomalyAlertsProps) {
  if (!anomalies || anomalies.length === 0) {
    return null;
  }

  const anomalyIcons: Record<string, string> = {
    HIGH_ERROR_RATE: '!',
    LOW_S_SCORE: '-',
    ATP_EXHAUSTION: '*',
    STALE_NODE: '||',
    LORENZ_DRIFT: '~',
  };

  return (
    <div className="anomaly-alerts">
      {anomalies.map((anomaly, idx) => (
        <div key={idx} className={`anomaly-alert severity-${anomaly.severity}`} data-testid={`anomaly-alert-${idx}`}>
          <span className="anomaly-icon">{anomalyIcons[anomaly.type] || '*'}</span>
          <span className="anomaly-type">{anomaly.type}</span>
          <span className="anomaly-message">{anomaly.message}</span>
          <span className="anomaly-time">{new Date(anomaly.timestamp).toLocaleTimeString()}</span>
        </div>
      ))}
    </div>
  );
}

export default function TelemetryDashboard() {
  const [homeostasis, setHomeostasis] = useState<HomeostasisPacket | null>(null);
  const [probes, setProbes] = useState<FluorescentProbe[]>([]);
  const [lorenz, setLorenz] = useState<LorenzTelemetryResponse | null>(null);
  const [events, setEvents] = useState<GenericTelemetryEvent[]>([]);
  const [wormReceipts, setWormReceipts] = useState<WORMReceipt[]>([]);
  const [status, setStatus] = useState<TelemetryStatus | null>(null);
  const [anomalies, setAnomalies] = useState<DetectedAnomaly[]>([]);

  const handleSSEMessage = useCallback((data: TelemetrySSEEvent) => {
    switch (data.type) {
      case 'homeostasis':
        setHomeostasis(data.packet);
        break;
      case 'probe_update':
        setProbes(prev => {
          const idx = prev.findIndex(p => p.geneId === data.geneId);
          if (idx >= 0) {
            const updated = [...prev];
            updated[idx] = { ...updated[idx], intensity: data.intensity };
            return updated;
          }
          return [...prev, { geneId: data.geneId, wavelength: data.wavelength, intensity: data.intensity, lastUpdated: data.timestamp }];
        });
        break;
      case 'lorenz_step':
        setLorenz(prev => ({
          currentState: data.state,
          params: data.params || prev?.params || { sigma: 10, rho: 28, beta: 2.67, dt: 0.01 },
          stats: prev?.stats || { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0, stepCount: 0, leftWingTime: 0, rightWingTime: 0 },
          trajectory: prev?.trajectory || [],
        }));
        break;
      case 'worm_receipt':
        setWormReceipts(prev => [data.receipt, ...prev].slice(0, 100));
        break;
      case 'organism_state':
        setStatus(prev => ({ ...prev!, state: data.state, bootStage: data.stage }));
        break;
      case 'anomaly_detected':
        setAnomalies(prev => [data.anomaly, ...prev].slice(0, 10));
        setTimeout(() => {
          setAnomalies(prev => prev.filter(a => a !== data.anomaly));
        }, 30000);
        break;
    }
  }, []);

  const { connected, error: sseError } = useSSE(ENDPOINTS.stream, handleSSEMessage);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const statusRes = await fetch(ENDPOINTS.status);
        if (statusRes.ok) setStatus(await statusRes.json());

        const homeostasisRes = await fetch(ENDPOINTS.homeostasis);
        if (homeostasisRes.ok) setHomeostasis(await homeostasisRes.json());

        const probesRes = await fetch(ENDPOINTS.probes);
        if (probesRes.ok) setProbes(await probesRes.json());

        const lorenzRes = await fetch(ENDPOINTS.lorenz);
        if (lorenzRes.ok) setLorenz(await lorenzRes.json());

        const eventsRes = await fetch(`${ENDPOINTS.events}?limit=50`);
        if (eventsRes.ok) setEvents(await eventsRes.json());

        const wormRes = await fetch(ENDPOINTS.wormReceipts);
        if (wormRes.ok) setWormReceipts(await wormRes.json());
      } catch (e) {
        console.error('Failed to fetch initial data:', e);
      }
    };

    fetchInitialData();
  }, []);

  return (
    <div className="telemetry-dashboard" data-testid="telemetry-dashboard">
      <style>{`
        .telemetry-dashboard {
          --bg-primary: #0a0e14;
          --bg-secondary: #0d1117;
          --bg-tertiary: #161b22;
          --border-color: rgba(0, 255, 136, 0.15);
          --text-primary: #e6edf3;
          --text-secondary: #8b949e;
          --accent-cyan: #00ffcc;
          --accent-green: #00ff88;
          --accent-yellow: #ffcc00;
          --accent-red: #ff4444;
          --accent-purple: #ff88ff;
          
          min-height: 100%;
          background: var(--bg-primary);
          background-image: 
            radial-gradient(ellipse at 20% 80%, rgba(0, 255, 136, 0.03) 0%, transparent 50%),
            radial-gradient(ellipse at 80% 20%, rgba(0, 204, 255, 0.03) 0%, transparent 50%);
          color: var(--text-primary);
          font-family: 'JetBrains Mono', monospace;
          padding: 24px;
        }

        .dashboard-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 0;
          margin-bottom: 24px;
          border-bottom: 1px solid var(--border-color);
        }

        .dashboard-title {
          font-size: 28px;
          font-weight: 700;
          background: linear-gradient(135deg, var(--accent-green), var(--accent-cyan));
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          letter-spacing: 2px;
        }

        .connection-status {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          color: var(--text-secondary);
        }

        .connection-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: var(--accent-red);
          transition: background 0.3s ease;
        }

        .connection-dot.connected {
          background: var(--accent-green);
          box-shadow: 0 0 10px var(--accent-green);
          animation: pulse 2s infinite;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }

        .dashboard-grid {
          display: grid;
          grid-template-columns: repeat(12, 1fr);
          grid-template-rows: auto;
          gap: 20px;
        }

        .panel {
          background: var(--bg-secondary);
          border: 1px solid var(--border-color);
          border-radius: 12px;
          padding: 20px;
          position: relative;
          overflow: hidden;
        }

        .panel::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 2px;
          background: linear-gradient(90deg, transparent, var(--accent-green), transparent);
          opacity: 0.5;
        }

        .organism-status-panel { grid-column: span 4; }
        .homeostasis-panel { grid-column: span 8; }
        .probe-spectrum-panel { grid-column: span 6; }
        .lorenz-panel { grid-column: span 6; }
        .event-stream-panel { grid-column: span 8; }
        .worm-viewer-panel { grid-column: span 4; }

        .status-header {
          display: flex;
          align-items: center;
          gap: 16px;
          margin-bottom: 20px;
        }

        .status-indicator {
          width: 60px;
          height: 60px;
          border-radius: 50%;
          border: 3px solid var(--state-color);
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
        }

        .indicator-pulse {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: var(--state-color);
          animation: status-pulse 1.5s ease-in-out infinite;
        }

        @keyframes status-pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.2); opacity: 0.7; }
        }

        .status-text {
          display: flex;
          flex-direction: column;
        }

        .status-label {
          font-size: 11px;
          color: var(--text-secondary);
          text-transform: uppercase;
          letter-spacing: 1px;
        }

        .status-value {
          font-size: 18px;
          font-weight: 600;
          color: var(--accent-green);
        }

        .status-metrics {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
        }

        .metric {
          background: var(--bg-tertiary);
          padding: 12px;
          border-radius: 8px;
          text-align: center;
        }

        .metric-label {
          display: block;
          font-size: 10px;
          color: var(--text-secondary);
          text-transform: uppercase;
          margin-bottom: 4px;
        }

        .metric-value {
          font-size: 20px;
          color: var(--text-primary);
        }

        .gauges-container {
          display: flex;
          justify-content: space-around;
          flex-wrap: wrap;
          gap: 16px;
        }

        .gauge-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          min-width: 120px;
        }

        .gauge-label {
          font-size: 10px;
          color: var(--text-secondary);
          text-transform: uppercase;
          letter-spacing: 1px;
          margin-bottom: 8px;
        }

        .gauge-symbol {
          font-size: 24px;
          fill: var(--accent-green);
        }

        .gauge-value {
          font-size: 14px;
          fill: var(--text-primary);
        }

        .gauge-description {
          font-size: 9px;
          color: var(--text-secondary);
          text-align: center;
          max-width: 100px;
          margin-top: 8px;
        }

        .probe-spectrum, .probe-spectrum.empty { padding: 0; }
        
        .spectrum-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }

        .spectrum-title { font-size: 14px; font-weight: 500; }
        .spectrum-range { font-size: 11px; color: var(--text-secondary); }

        .spectrum-bars {
          display: flex;
          justify-content: space-around;
          align-items: flex-end;
          height: 150px;
          padding: 0 10px;
          gap: 8px;
        }

        .probe-bar {
          flex: 1;
          max-width: 60px;
          height: 100%;
          background: rgba(0, 0, 0, 0.3);
          border-radius: 4px 4px 0 0;
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
        }

        .probe-bar-fill {
          width: 100%;
          background: var(--probe-color);
          border-radius: 4px 4px 0 0;
          transition: height 0.5s ease;
          box-shadow: 0 0 10px var(--probe-color);
        }

        .probe-bar-label {
          position: absolute;
          bottom: -40px;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          flex-direction: column;
          align-items: center;
          font-size: 9px;
          white-space: nowrap;
        }

        .probe-gene { color: var(--text-primary); }
        .probe-wavelength { color: var(--text-secondary); }

        .spectrum-legend {
          display: flex;
          justify-content: center;
          gap: 20px;
          margin-top: 50px;
        }

        .legend-item {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 10px;
          color: var(--text-secondary);
        }

        .legend-color {
          width: 12px;
          height: 12px;
          border-radius: 2px;
        }

        .lorenz-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .lorenz-title { font-size: 14px; font-weight: 500; }
        .lorenz-params { font-size: 11px; color: var(--accent-cyan); }

        .lorenz-canvas {
          width: 100%;
          height: 300px;
          border-radius: 8px;
          overflow: hidden;
          background: rgba(0, 0, 0, 0.3);
        }

        .lorenz-fallback {
          width: 100%;
          height: 300px;
          border-radius: 8px;
          background: rgba(0, 0, 0, 0.3);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
        }

        .fallback-icon {
          font-size: 48px;
          color: var(--accent-cyan);
          opacity: 0.5;
        }

        .fallback-message {
          font-size: 12px;
          color: var(--text-secondary);
        }

        .fallback-coords {
          display: flex;
          gap: 16px;
          font-size: 11px;
          color: var(--accent-green);
          font-family: 'JetBrains Mono', monospace;
        }

        .lorenz-state {
          display: flex;
          justify-content: space-around;
          margin-top: 12px;
          font-size: 11px;
          color: var(--text-secondary);
        }

        .lorenz-state span {
          background: var(--bg-tertiary);
          padding: 4px 12px;
          border-radius: 4px;
        }

        .event-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .event-title { font-size: 14px; font-weight: 500; }

        .event-filters {
          display: flex;
          gap: 8px;
        }

        .filter-btn {
          background: transparent;
          border: 1px solid var(--border-color);
          color: var(--text-secondary);
          padding: 4px 10px;
          border-radius: 4px;
          font-size: 10px;
          cursor: pointer;
          transition: all 0.2s ease;
          text-transform: capitalize;
        }

        .filter-btn:hover {
          border-color: var(--filter-color);
          color: var(--filter-color);
        }

        .filter-btn.active {
          background: var(--filter-color);
          border-color: var(--filter-color);
          color: var(--bg-primary);
        }

        .event-table {
          max-height: 300px;
          overflow-y: auto;
        }

        .event-row {
          display: grid;
          grid-template-columns: 100px 100px 1fr 50px 80px;
          gap: 10px;
          padding: 8px 12px;
          border-bottom: 1px solid var(--border-color);
          font-size: 11px;
          align-items: center;
          transition: background 0.2s ease;
        }

        .event-row:not(.header):hover {
          background: rgba(0, 255, 136, 0.05);
        }

        .event-row.header {
          font-weight: 600;
          color: var(--text-secondary);
          text-transform: uppercase;
          font-size: 10px;
          border-bottom: 2px solid var(--border-color);
        }

        .event-col.category { color: var(--row-color); }

        .worm-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .worm-title { font-size: 14px; font-weight: 500; }
        .worm-count { font-size: 11px; color: var(--text-secondary); }

        .worm-chain {
          max-height: 400px;
          overflow-y: auto;
        }

        .worm-receipt {
          background: var(--bg-tertiary);
          border: 1px solid var(--border-color);
          border-radius: 8px;
          padding: 12px;
          margin-bottom: 8px;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .worm-receipt:hover { border-color: var(--accent-green); }
        .worm-receipt.violation { border-color: var(--accent-red); }
        .worm-receipt.violation .receipt-header { color: var(--accent-red); }

        .receipt-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 11px;
        }

        .receipt-id {
          font-family: 'JetBrains Mono', monospace;
          color: var(--accent-cyan);
        }

        .receipt-tier { color: var(--text-secondary); }

        .receipt-type {
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 9px;
          text-transform: uppercase;
        }

        .receipt-details {
          margin-top: 12px;
          padding-top: 12px;
          border-top: 1px solid var(--border-color);
        }

        .receipt-row {
          display: flex;
          justify-content: space-between;
          font-size: 10px;
          margin-bottom: 6px;
        }

        .receipt-row .label { color: var(--text-secondary); }
        .receipt-row .value { color: var(--text-primary); }
        .receipt-row .hash {
          font-family: 'JetBrains Mono', monospace;
          color: var(--accent-cyan);
        }

        .chain-link {
          display: flex;
          justify-content: center;
          margin: 4px 0;
        }

        .anomaly-alerts {
          position: fixed;
          top: 80px;
          right: 24px;
          width: 350px;
          z-index: 1000;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .anomaly-alert {
          background: var(--bg-secondary);
          border: 1px solid var(--accent-red);
          border-radius: 8px;
          padding: 12px 16px;
          display: flex;
          align-items: center;
          gap: 12px;
          animation: slideIn 0.3s ease;
        }

        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }

        .anomaly-alert.severity-critical {
          border-color: var(--accent-red);
          background: rgba(255, 68, 68, 0.1);
        }

        .anomaly-alert.severity-warning {
          border-color: var(--accent-yellow);
          background: rgba(255, 204, 0, 0.1);
        }

        .anomaly-icon { font-size: 20px; }
        .anomaly-type { font-size: 11px; font-weight: 600; color: var(--accent-red); }
        .anomaly-message { flex: 1; font-size: 11px; color: var(--text-secondary); }
        .anomaly-time { font-size: 10px; color: var(--text-secondary); }

        .empty {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 150px;
        }

        .empty-message {
          color: var(--text-secondary);
          font-size: 12px;
        }

        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: var(--bg-tertiary); border-radius: 3px; }
        ::-webkit-scrollbar-thumb { background: var(--border-color); border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: var(--accent-green); }
      `}</style>

      <header className="dashboard-header">
        <h1 className="dashboard-title">BioLLM TELEMETRY</h1>
        <div className="connection-status">
          <div className={`connection-dot ${connected ? 'connected' : ''}`} data-testid="connection-status" />
          <span>{connected ? 'Live' : sseError || 'Connecting...'}</span>
        </div>
      </header>

      <AnomalyAlerts anomalies={anomalies} />

      <div className="dashboard-grid">
        <div className="panel organism-status-panel">
          <OrganismStatusPanel status={status} />
        </div>
        
        <div className="panel homeostasis-panel">
          <div className="gauges-container">
            <HomeostasisGauge
              label="Metabolic Pressure"
              symbol="α"
              value={homeostasis?.metabolicPressure || 0}
              description="ATP exhaustion level"
            />
            <HomeostasisGauge
              label="Stress Index"
              symbol="δ"
              value={homeostasis?.stressIndex || 0}
              description="Error/anomaly stress"
            />
            <HomeostasisGauge
              label="Coherence Index"
              symbol="κ"
              value={homeostasis?.coherenceIndex || 0}
              description="S-Score coherence"
            />
            <HomeostasisGauge
              label="Temporal Dilation"
              symbol="λ"
              value={Math.min((homeostasis?.temporalDilation || 1) - 1, 1)}
              description="Latency factor"
            />
            <HomeostasisGauge
              label="Inhibition Signal"
              symbol="γ"
              value={homeostasis?.inhibitionSignal || 0}
              description="Constitutional pressure"
            />
          </div>
        </div>

        <div className="panel probe-spectrum-panel">
          <ProbeSpectrum probes={probes} />
        </div>
        
        <div className="panel lorenz-panel">
          <LorenzAttractor lorenzData={lorenz} />
        </div>

        <div className="panel event-stream-panel">
          <EventStream events={events} />
        </div>
        
        <div className="panel worm-viewer-panel">
          <WORMChainViewer receipts={wormReceipts} />
        </div>
      </div>
    </div>
  );
}
