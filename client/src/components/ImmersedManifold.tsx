import { useRef, useEffect, useCallback, useState } from 'react';
import { Link } from 'wouter';
import { usePAPPolling } from '@/hooks/usePAPStream';
import { useMotorCommands } from '@/hooks/useMotorCommands';
import { useSpatialInteraction } from '@/hooks/useSpatialInteraction';
import { RegionOverlay } from './overlays/RegionOverlay';
import { renderAllSlabs, findSlabAtScreenPosition, getCurrentSlab } from './renderers/UISlabRenderer';
import type { PerceptPacket, BabelCoordinate, SemanticRegion, SovereignSlab, TowerGrid } from '@/pap/pap-types';
import { babelDistance, regionToSlab, applyGeofenceToDistortion } from '@/pap/pap-types';

const STEP_SIZE = 8;
const ZOOM_STEP = 0.1;
const ROTATE_STEP = 0.1;

export function ImmersedManifold() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationTimeRef = useRef<number>(0);
  const { percept, isConnected, error } = usePAPPolling(100);
  const { navigate, zoom, rotate, probeBasin } = useMotorCommands();
  const { state: spatialState, activeSlabId, triggerSlabInteraction } = useSpatialInteraction(percept);
  const [hoveredSlab, setHoveredSlab] = useState<SovereignSlab | null>(null);
  const [bridgeStatus, setBridgeStatus] = useState<{ enabled: boolean; packetsSent: number; packetsReceived: number; lastReceiveAt: number | null; peerUrl: string | null } | null>(null);
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    let mounted = true;
    const pollBridge = async () => {
      try {
        const res = await fetch('/api/bridge/status');
        if (res.ok && mounted) setBridgeStatus(await res.json());
      } catch {}
    };
    pollBridge();
    const iv = setInterval(pollBridge, 10000);
    return () => { mounted = false; clearInterval(iv); };
  }, []);

  useEffect(() => {
    if (!isConnected && !waking) {
      fetch('/api/heartbeat/ping').catch(() => {});
    }
  }, [isConnected, waking]);

  const handleWake = useCallback(async () => {
    setWaking(true);
    try {
      const res = await fetch('/api/biollm/organism/boot', { method: 'POST' });
      const data = await res.json();
      if (!data.success) console.warn('Organism boot incomplete:', data);
    } catch (err) {
      console.error('Wake failed:', err);
    } finally {
      setTimeout(() => setWaking(false), 1500);
    }
  }, []);
  
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!percept) return;
    
    const { center } = percept.viewport;
    let target: BabelCoordinate | null = null;
    
    switch (e.key.toLowerCase()) {
      case 'w':
      case 'arrowup':
        target = { u: center.u, v: Math.min(255, center.v + STEP_SIZE), w: center.w };
        break;
      case 's':
      case 'arrowdown':
        target = { u: center.u, v: Math.max(0, center.v - STEP_SIZE), w: center.w };
        break;
      case 'a':
      case 'arrowleft':
        target = { u: Math.max(0, center.u - STEP_SIZE), v: center.v, w: center.w };
        break;
      case 'd':
      case 'arrowright':
        target = { u: Math.min(255, center.u + STEP_SIZE), v: center.v, w: center.w };
        break;
      case 'q':
        rotate(-ROTATE_STEP);
        return;
      case 'e':
        rotate(ROTATE_STEP);
        return;
      case ' ':
        e.preventDefault();
        target = { u: 128, v: 128, w: 128 };
        break;
    }
    
    if (target) {
      navigate(target);
    }
  }, [percept, navigate, rotate]);

  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
    zoom(delta);
  }, [zoom]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.addEventListener('wheel', handleWheel, { passive: false });
    }
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (canvas) {
        canvas.removeEventListener('wheel', handleWheel);
      }
    };
  }, [handleKeyDown, handleWheel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !percept) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    
    animationTimeRef.current = Date.now();
    
    renderManifold(ctx, rect, percept, animationTimeRef.current, activeSlabId, spatialState.reverberation);
  }, [percept, activeSlabId, spatialState.reverberation]);

  const handleCanvasClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!percept || !canvasRef.current) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const clickedSlab = findSlabAtScreenPosition(x, y, percept, rect.width, rect.height);
    if (clickedSlab) {
      navigate(clickedSlab.center, true);
      return;
    }
    
    const clickedBasin = findClickedBasin(x, y, rect, percept);
    if (clickedBasin) {
      navigate(clickedBasin.center);
      probeBasin(clickedBasin.id);
    }
  }, [percept, navigate, probeBasin]);

  const handleCanvasMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!percept || !canvasRef.current) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const slab = findSlabAtScreenPosition(x, y, percept, rect.width, rect.height);
    setHoveredSlab(slab);
  }, [percept]);

  const currentSlab = percept ? getCurrentSlab(percept) : null;
  const currentRegion = currentSlab ? percept?.regions.find(r => r.id === currentSlab.id) : null;

  return (
    <div 
      className="relative w-full h-screen bg-[#0a0a0f] overflow-hidden" 
      data-testid="immersed-manifold"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full cursor-crosshair"
        onClick={handleCanvasClick}
        onMouseMove={handleCanvasMove}
        data-testid="manifold-canvas"
      />
      
      {currentRegion && percept && (
        <RegionOverlay region={currentRegion} percept={percept} />
      )}
      
      <div className="absolute bottom-4 left-4 z-50 space-y-2" data-testid="navigation-help">
        <div className="flex gap-2">
          <Link href="/introspection">
            <div 
              className="bg-black/80 border border-cyan-500/50 rounded px-3 py-1.5 text-xs font-mono text-cyan-400 hover:bg-cyan-500/20 hover:border-cyan-400 transition-colors cursor-pointer"
              data-testid="link-introspection"
            >
              L5 Introspection
            </div>
          </Link>
          <Link href="/emergence">
            <div 
              className="bg-black/80 border border-emerald-500/50 rounded px-3 py-1.5 text-xs font-mono text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-400 transition-colors cursor-pointer"
              data-testid="link-emergence"
            >
              Emergence
            </div>
          </Link>
        </div>
        <div className="text-white/60 text-xs font-mono">WASD/Arrows: Navigate | Q/E: Rotate | Scroll: Zoom | Space: Center</div>
        <div className="text-white/60 text-xs font-mono">Click region to navigate | Click basin to probe</div>
      </div>
      
      <div className="absolute top-4 right-4 text-xs font-mono space-y-1" data-testid="status-display">
        <div className={`flex items-center gap-2 ${isConnected ? 'text-green-400' : 'text-red-400'}`}>
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'} animate-pulse`} />
          {isConnected ? 'Connected' : 'Disconnected'}
        </div>
        {!isConnected && (
          <button
            onClick={handleWake}
            disabled={waking}
            className={`px-3 py-1 rounded text-xs font-bold border transition-colors ${
              waking
                ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-400 cursor-wait'
                : 'bg-red-500/20 border-red-500/50 text-red-400 hover:bg-red-500/30 cursor-pointer'
            }`}
          >
            {waking ? 'WAKING...' : 'WAKE SYSTEM'}
          </button>
        )}
        {bridgeStatus && (
          <div className={`flex items-center gap-2 ${
            !bridgeStatus.enabled ? 'text-red-400' :
            bridgeStatus.lastReceiveAt && (Date.now() - bridgeStatus.lastReceiveAt) < 60000 ? 'text-green-400' :
            'text-yellow-400'
          }`}>
            <div className={`w-2 h-2 rounded-full ${
              !bridgeStatus.enabled ? 'bg-red-500' :
              bridgeStatus.lastReceiveAt && (Date.now() - bridgeStatus.lastReceiveAt) < 60000 ? 'bg-green-500' :
              'bg-yellow-500'
            }`} />
            {!bridgeStatus.enabled ? 'BRIDGE: DOWN' :
             bridgeStatus.lastReceiveAt && (Date.now() - bridgeStatus.lastReceiveAt) < 60000
               ? `BRIDGE: ACTIVE (${bridgeStatus.packetsReceived} pkts)`
               : 'BRIDGE: STALE'}
          </div>
        )}
        {error && <div className="text-red-400">{error}</div>}
        {percept && (
          <>
            <div className="text-cyan-400">
              Tick: {percept.tick} | ATP: {Math.round(percept.telemetry.atp * 100)}%
            </div>
            <div className="text-white/60">
              ({percept.viewport.center.u.toFixed(0)}, {percept.viewport.center.v.toFixed(0)}, {percept.viewport.center.w.toFixed(0)})
            </div>
          </>
        )}
      </div>
      
      {hoveredSlab && (
        <div 
          className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/80 border border-white/20 rounded px-3 py-1 text-sm font-mono text-white"
          data-testid="hovered-slab"
        >
          <span className="text-cyan-400">[{hoveredSlab.material}]</span> {hoveredSlab.label}: {hoveredSlab.description}
        </div>
      )}
      
      {spatialState.isInsideSlab && spatialState.currentSlab && (
        <div 
          className="absolute top-16 right-4 bg-black/80 border border-cyan-500/50 rounded px-3 py-2 text-xs font-mono"
          data-testid="collision-indicator"
        >
          <div className="text-cyan-400 flex items-center gap-2">
            <div 
              className="w-2 h-2 rounded-full bg-cyan-400"
              style={{ 
                opacity: 0.5 + spatialState.reverberation * 0.5,
                transform: `scale(${1 + spatialState.reverberation * 0.3})`
              }}
            />
            INSIDE: {spatialState.currentSlab.label}
          </div>
          <div className="text-white/60 mt-1">
            Depth: {(spatialState.collisionDepth * 100).toFixed(0)}% | Reverb: {(spatialState.reverberation * 100).toFixed(0)}%
          </div>
        </div>
      )}
    </div>
  );
}

function renderManifold(
  ctx: CanvasRenderingContext2D, 
  rect: DOMRect, 
  percept: PerceptPacket,
  time: number,
  activeSlabId: string | null,
  reverberation: number
) {
  const { width, height } = rect;
  const { viewport, gravityWells, telemetry, regions, towerGrid } = percept;
  
  ctx.clearRect(0, 0, width, height);
  
  const lorenzPulse = 0.5 + 0.5 * Math.sin(telemetry.lorenzPhase * 0.1);
  ctx.fillStyle = `rgba(10, 10, 15, ${0.98 + lorenzPulse * 0.02})`;
  ctx.fillRect(0, 0, width, height);
  
  const slabs = regions.map(regionToSlab);
  renderGridWithGeofence(ctx, width, height, viewport, gravityWells, slabs, lorenzPulse);
  
  renderTowerGrid(ctx, width, height, viewport, towerGrid, time);
  
  renderAllSlabs(percept, ctx, width, height, time, activeSlabId);
  
  renderBasins(ctx, width, height, viewport, gravityWells);
  renderCube(ctx, width, height, viewport, percept, reverberation);
}

function worldToScreen(
  coord: BabelCoordinate, 
  viewport: PerceptPacket['viewport'], 
  width: number, 
  height: number
): { x: number; y: number } {
  const centerX = width / 2;
  const centerY = height / 2;
  const scale = (width / 256) * viewport.zoom;
  
  const dx = coord.u - viewport.center.u;
  const dy = coord.v - viewport.center.v;
  
  const cos = Math.cos(viewport.rotation);
  const sin = Math.sin(viewport.rotation);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  
  return {
    x: centerX + rx * scale,
    y: centerY - ry * scale
  };
}

function renderGridWithGeofence(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: PerceptPacket['viewport'],
  wells: PerceptPacket['gravityWells'],
  slabs: SovereignSlab[],
  lorenzPulse: number
) {
  const gridSize = 16;
  const alpha = 0.15 + lorenzPulse * 0.05;
  
  ctx.strokeStyle = `rgba(60, 80, 120, ${alpha})`;
  ctx.lineWidth = 0.5;
  
  for (let u = 0; u <= 256; u += gridSize) {
    ctx.beginPath();
    for (let v = 0; v <= 256; v += 4) {
      const coord = applyDistortionWithGeofence({ u, v, w: 128 }, wells, slabs);
      const { x, y } = worldToScreen(coord, viewport, width, height);
      if (v === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  
  for (let v = 0; v <= 256; v += gridSize) {
    ctx.beginPath();
    for (let u = 0; u <= 256; u += 4) {
      const coord = applyDistortionWithGeofence({ u, v, w: 128 }, wells, slabs);
      const { x, y } = worldToScreen(coord, viewport, width, height);
      if (u === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function applyDistortionWithGeofence(
  coord: BabelCoordinate,
  wells: PerceptPacket['gravityWells'],
  slabs: SovereignSlab[]
): BabelCoordinate {
  let du = 0, dv = 0;
  
  for (const well of wells) {
    const dist = babelDistance(coord, well.center);
    if (dist < 0.1) continue;
    
    const pull = well.depth * Math.exp(-(dist * dist) / (2 * well.width * well.width));
    const factor = pull * 0.5;
    
    du += (well.center.u - coord.u) / dist * factor;
    dv += (well.center.v - coord.v) / dist * factor;
  }
  
  const displacement = applyGeofenceToDistortion(coord, { du, dv, dw: 0 }, slabs);
  
  return {
    u: coord.u + displacement.du,
    v: coord.v + displacement.dv,
    w: coord.w
  };
}


function renderBasins(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: PerceptPacket['viewport'],
  wells: PerceptPacket['gravityWells']
) {
  for (const well of wells) {
    const { x, y } = worldToScreen(well.center, viewport, width, height);
    const radius = (well.width / 5) * viewport.zoom * (width / 256);
    const intensity = well.depth / 10;
    
    const color = getBasinColor(well.denomination);
    
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `${color}${Math.floor(intensity * 200).toString(16).padStart(2, '0')}`);
    gradient.addColorStop(0.5, `${color}${Math.floor(intensity * 100).toString(16).padStart(2, '0')}`);
    gradient.addColorStop(1, `${color}00`);
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function getBasinColor(denomination: PerceptPacket['gravityWells'][0]['denomination']): string {
  switch (denomination) {
    case 'CONSTITUTIONAL': return '#ffd43b';
    case 'REFLEX': return '#69db7c';
    case 'KNOWLEDGE': return '#4dabf7';
    case 'EPHEMERAL': return '#868e96';
    default: return '#ffffff';
  }
}

function renderCube(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: PerceptPacket['viewport'],
  percept: PerceptPacket,
  reverberation: number
) {
  const centerX = width / 2;
  const centerY = height / 2;
  const baseSize = 40;
  const size = baseSize + reverberation * 5;
  
  const pulseAlpha = 0.7 + reverberation * 0.3;
  const glowIntensity = reverberation * 10;
  
  if (glowIntensity > 0) {
    ctx.shadowColor = 'rgba(0, 255, 255, 0.5)';
    ctx.shadowBlur = glowIntensity;
  }
  
  ctx.strokeStyle = `rgba(0, 255, 255, ${pulseAlpha})`;
  ctx.lineWidth = 2 + reverberation;
  ctx.strokeRect(centerX - size/2, centerY - size/2, size, size);
  
  ctx.shadowBlur = 0;
  
  const fillAlpha = 0.1 + reverberation * 0.1;
  ctx.fillStyle = `rgba(0, 255, 255, ${fillAlpha})`;
  ctx.fillRect(centerX - size/2, centerY - size/2, size, size);
  
  if (reverberation > 0.1) {
    const innerSize = size * 0.6;
    ctx.strokeStyle = `rgba(0, 255, 255, ${reverberation * 0.5})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(centerX - innerSize/2, centerY - innerSize/2, innerSize, innerSize);
  }
  
  ctx.fillStyle = '#00ffff';
  ctx.font = '10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(percept.stateHash.slice(0, 8), centerX, centerY + size/2 + 14);
}

function renderTowerGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: PerceptPacket['viewport'],
  towerGrid: TowerGrid,
  time: number
) {
  const { towers, decoherence } = towerGrid;
  const isActive = decoherence.phase !== 'IDLE';
  
  if (!isActive && towers.length === 0) return;
  
  const phase = decoherence.phase;
  const ticksInPhase = decoherence.ticksInPhase;
  
  for (const tower of towers) {
    if (tower.amplitude < 0.01) continue;
    
    const { x, y } = worldToScreen(tower.coordinate, viewport, width, height);
    
    if (x < -50 || x > width + 50 || y < -50 || y > height + 50) continue;
    
    const baseRadius = 3 + tower.amplitude * 4;
    const pulseOffset = tower.phaseOffset + time * 0.002 * tower.eigenfrequency;
    const pulseFactor = 0.8 + 0.2 * Math.sin(pulseOffset);
    const radius = baseRadius * pulseFactor;
    
    let r = 0, g = 180, b = 220;
    let alpha = tower.amplitude * 0.8;
    
    switch (phase) {
      case 'INJECTION':
        g = 255;
        b = 100;
        alpha *= 1.2;
        break;
      case 'DECOHERENCE':
        r = Math.floor((1 - tower.amplitude) * 200);
        g = Math.floor(tower.amplitude * 200);
        b = 100;
        const interference = Math.sin(tower.phaseOffset * 4 + time * 0.01);
        alpha *= (0.5 + interference * 0.5);
        break;
      case 'CONVERGENCE':
        r = 50;
        g = 255;
        b = 150;
        alpha = tower.amplitude;
        break;
      case 'RESOLUTION':
        if (tower.isWinner) {
          r = 255;
          g = 215;
          b = 0;
          alpha = 1;
        } else {
          alpha = tower.amplitude * 0.3;
        }
        break;
    }
    
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
    gradient.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${alpha * 0.5})`);
    gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    
    if (tower.isWinner && phase === 'RESOLUTION') {
      ctx.strokeStyle = `rgba(255, 215, 0, 0.8)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    
    if (tower.isCandidate && phase === 'CONVERGENCE') {
      ctx.strokeStyle = `rgba(100, 255, 200, 0.4)`;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(x, y, radius + 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  
  if (decoherence.convergenceTarget && (phase === 'CONVERGENCE' || phase === 'RESOLUTION')) {
    const target = decoherence.convergenceTarget;
    const { x, y } = worldToScreen(target, viewport, width, height);
    
    const pulseRadius = 10 + 5 * Math.sin(time * 0.005);
    
    ctx.strokeStyle = phase === 'RESOLUTION' ? 
      'rgba(255, 215, 0, 0.9)' : 
      'rgba(100, 255, 200, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(x, y, pulseRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    
    ctx.fillStyle = phase === 'RESOLUTION' ? '#ffd700' : '#64ffda';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `CB(${target.u.toFixed(0)},${target.v.toFixed(0)},${target.w.toFixed(0)})`,
      x,
      y - pulseRadius - 8
    );
  }
  
  if (isActive) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Phase: ${phase} (${ticksInPhase} ticks)`, 10, 20);
    ctx.fillText(`Active: ${towerGrid.activeTowers}/${towerGrid.totalTowers}`, 10, 34);
  }
}

function findClickedBasin(
  x: number, 
  y: number, 
  rect: DOMRect, 
  percept: PerceptPacket
): PerceptPacket['gravityWells'][0] | null {
  const { width, height } = rect;
  
  for (const well of percept.gravityWells) {
    const screen = worldToScreen(well.center, percept.viewport, width, height);
    const radius = (well.width / 5) * percept.viewport.zoom * (width / 256);
    const dist = Math.sqrt((x - screen.x) ** 2 + (y - screen.y) ** 2);
    if (dist <= Math.max(radius, 10)) {
      return well;
    }
  }
  return null;
}

