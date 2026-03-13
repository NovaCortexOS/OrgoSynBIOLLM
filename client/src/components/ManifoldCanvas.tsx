import React, { useEffect, useRef, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { queryClient } from '@/lib/queryClient';
import { 
  Eye, 
  Zap, 
  Move, 
  RotateCw, 
  Pause, 
  Play,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Crosshair,
  Navigation,
  Compass
} from 'lucide-react';

interface ManifoldCoordinate {
  u: number;
  v: number;
  w?: number;
}

interface RenderEntity {
  id: string;
  screenPosition: { x: number; y: number; z: number };
  worldPosition: ManifoldCoordinate;
  radius: number;
  color: string;
  brightness: number;
  pulse: number;
  type: 'ADAM' | 'GRAVITY_WELL' | 'LOGIC_PROTEIN' | 'CONCEPT_ANCHOR' | 'WAYPOINT' | 'CONSTITUTION' | 'CONSTITUTIONAL_ARTICLE';
  label?: string;
  chromosome?: string;
}

interface RenderTrajectory {
  queryId: string;
  points: { x: number; y: number; z: number }[];
  color: string;
  opacity: number;
  isActive: boolean;
}

interface RenderHorizon {
  center: { x: number; y: number; z: number };
  radius: number;
  opacity: number;
  atpLevel: number;
}

interface RenderFrame {
  entities: RenderEntity[];
  trajectory: RenderTrajectory | null;
  horizon: RenderHorizon;
  lorenzState: { x: number; y: number; z: number } | null;
  tick: number;
  observerId: string;
  activeLens: string | null;
  timestamp: number;
}

interface DialogueMessage {
  id: string;
  type: 'USER' | 'ADAM';
  content: string;
  timestamp: Date;
  coordinate?: ManifoldCoordinate;
  trajectory?: {
    steps: number;
    atpUsed: number;
    path: string[];
  };
  speech?: {
    text: string;
    tone: string;
    confidence: number;
  };
  region?: string;
}

interface DestinationMarker {
  id: string;
  coordinate: { x: number; y: number };
  region: string;
  timestamp: number;
  query: string;
  cost: { steps: number; atp: number };
}

const REGION_COLORS: Record<string, string> = {
  governance: '#06b6d4',
  logic: '#22c55e',
  creativity: '#a855f7',
  memory: '#3b82f6',
  truth: '#eab308',
  metabolism: '#f97316',
  default: '#ffffff',
};

const OAM_COLORS: Record<string, string> = {
  CAPTURED: '#22c55e',   // green - stable
  FLOWING: '#3b82f6',    // blue - moving well
  DRIFTING: '#eab308',   // yellow - uncertain
  UNSTABLE: '#ef4444',   // red - chaotic
};

interface TrailPoint {
  x: number;
  y: number;
  timestamp: number;
  oamState: string;
}

interface NavigationProgress {
  stepNumber: number;
  totalSteps: number;
  atpUsed: number;
  atpRemaining: number;
  nearestRegion: string;
  oamState: string;
  distanceToTarget: number;
  babelText?: string;
  babelResonance?: number;
  currentAddress?: string;
  ribbonDistance?: number;
}

const MAX_HISTORY = 20;
const FADE_AFTER_MS = 60000;
const TRAIL_FADE_MS = 2000;

// Orbital Camera Constants
const ORBITAL_SENSITIVITY = 0.005;
const MIN_PHI = 0.1;  // Minimum inclination (prevents clipping below manifold - Constitutional floor)
const MAX_PHI = Math.PI / 2 - 0.1;  // Maximum inclination (looking straight down)
const DEFAULT_THETA = 0;  // Default azimuth (Sovereign North)
const DEFAULT_PHI = Math.PI / 4;  // Default inclination (45 degrees - nice view angle)
const CONSTITUTION_CENTER = { u: 0.5, v: 0.5, w: 0.5 };  // Article VI Supremacy Well

// Gravity Well Definitions - Constitutional Physics
// Mass determines depth of curvature (higher = deeper well)
// Position in manifold space (u, v scaled by 100 for screen coords)
interface GravityWell {
  id: string;
  position: { u: number; v: number };  // Manifold coordinates
  mass: number;  // Gravitational mass (curvature strength)
  color: string;
  label: string;
}

const GRAVITY_WELLS: GravityWell[] = [
  // The Constitution - DEEPEST WELL (Article VI Supremacy)
  { id: 'constitution', position: { u: 0.5, v: 0.5 }, mass: 80, color: '#ffd700', label: 'Constitution' },
  // Primary Constitutional Articles
  { id: 'sovereignty', position: { u: 0.5, v: 0.85 }, mass: 40, color: '#ffb347', label: 'Art. I Sovereignty' },
  { id: 'governance', position: { u: -0.8, v: 0.8 }, mass: 35, color: '#4488ff', label: 'Governance' },
  { id: 'truth', position: { u: 0.8, v: 0.8 }, mass: 35, color: '#4488ff', label: 'Truth' },
  { id: 'memory', position: { u: 0, v: -0.8 }, mass: 30, color: '#4488ff', label: 'Memory' },
];

// Calculate gravitational depth at a point based on all wells
// Returns negative W (depth below the flat plane)
function calculateGravitationalDepth(u: number, v: number, time: number = 0, waveIntensity: number = 0): number {
  let totalDepth = 0;
  const GRAVITATIONAL_CONSTANT = 0.8;  // Adjust for visual effect
  const SOFTENING = 0.3;  // Prevents singularity at well center
  
  for (const well of GRAVITY_WELLS) {
    // Distance from point to well center (in manifold units * 100 for screen space)
    const dx = u - well.position.u * 100;
    const dy = v - well.position.v * 100;
    const distanceSquared = dx * dx + dy * dy + SOFTENING * SOFTENING;
    const distance = Math.sqrt(distanceSquared);
    
    // Gravitational potential: depth = -G * M / r
    // Creates the "rubber sheet" effect from Einstein's spacetime visualization
    const wellDepth = (GRAVITATIONAL_CONSTANT * well.mass) / (distance + SOFTENING * 10);
    totalDepth += wellDepth;
    
    // Add gravity wave ripples (sinusoidal perturbation)
    if (waveIntensity > 0) {
      const waveFreq = 0.02;
      const waveSpeed = 2;
      const ripple = Math.sin(distance * waveFreq - time * waveSpeed) * waveIntensity * 0.5;
      totalDepth += ripple * Math.exp(-distance * 0.01);  // Decay with distance
    }
  }
  
  // Return negative depth (wells curve downward)
  return -totalDepth;
}

// Grid mesh resolution for curved spacetime
const GRID_RESOLUTION = 25;  // Number of vertices per axis (higher = smoother curves)
const GRID_WORLD_EXTENT = 250;  // Grid extends from -250 to 250 in world units

interface OrbitalCamera {
  theta: number;    // Horizontal rotation (Azimuth) - 0 to 2*PI
  phi: number;      // Vertical rotation (Inclination) - MIN_PHI to MAX_PHI
  radius: number;   // Distance from target (zoom level)
  target: { u: number; v: number; w: number };  // LookAt target
}

interface PanelLayout {
  leftWidth: number;   // Total left panel width including padding (e.g., 304 for w-72 + left-4)
  rightWidth: number;  // Total right panel width including padding (e.g., 336 for w-80 + right-4)
}

interface ManifoldCanvasProps {
  onQuery?: (text: string) => void;
  className?: string;
  panelLayout?: PanelLayout;
}

export interface ManifoldCanvasRef {
  handleTrajectoryStep: (update: any) => void;
  triggerGravityWave: (intensity: number) => void;
}

// Default panel layout (w-72 + padding on left, w-80 + padding on right)
const DEFAULT_PANEL_LAYOUT: PanelLayout = { leftWidth: 304, rightWidth: 336 };

function ManifoldCanvasComponent({ onQuery, className, panelLayout = DEFAULT_PANEL_LAYOUT }: ManifoldCanvasProps, ref: React.ForwardedRef<ManifoldCanvasRef>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState<RenderFrame | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<RenderEntity | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isOrbiting, setIsOrbiting] = useState(false);
  const [orbitStart, setOrbitStart] = useState({ x: 0, y: 0 });
  const [orbitalCamera, setOrbitalCamera] = useState<OrbitalCamera>({
    theta: DEFAULT_THETA,
    phi: DEFAULT_PHI,
    radius: 200,  // Default orbital radius (distance from target)
    target: CONSTITUTION_CENTER,
  });
  const [queryText, setQueryText] = useState('');
  const [messages, setMessages] = useState<DialogueMessage[]>([]);
  const [isNavigating, setIsNavigating] = useState(false);
  const [destinationHistory, setDestinationHistory] = useState<DestinationMarker[]>([]);
  const [navigationTrail, setNavigationTrail] = useState<TrailPoint[]>([]);
  const [navigationProgress, setNavigationProgress] = useState<NavigationProgress | null>(null);
  const [adamPosition, setAdamPosition] = useState<{ x: number; y: number } | null>(null);
  const [adamOamState, setAdamOamState] = useState<string>('CAPTURED');
  const [acousticLock, setAcousticLock] = useState(false);
  // Persistent Adam's thoughts - survives after navigation ends
  const [adamThoughts, setAdamThoughts] = useState<{ text: string; resonance: number }>({ text: 'Awaiting input...', resonance: 0 });
  const [targetState, setTargetState] = useState<{
    text: string;
    resonanceHz: number;
    distanceToTarget: number;
    godsNumber: number;
  } | null>(null);
  const dialogueRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const navigationSourceRef = useRef<EventSource | null>(null);
  const animationFrameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const orbitalCameraRef = useRef<OrbitalCamera>(orbitalCamera);
  orbitalCameraRef.current = orbitalCamera;
  const renderFnRef = useRef<(() => void) | null>(null);
  const gravityWaveRef = useRef({ intensity: 0, time: 0 });

  const handleTrajectoryStep = useCallback((update: any) => {
    const screenX = update.position.u * 100;
    const screenY = update.position.v * 100;
    
    setAdamPosition({ x: screenX, y: screenY });
    setAdamOamState(update.oamState);
    setIsNavigating(true);
    
    setNavigationTrail(prev => {
      const newPoint: TrailPoint = {
        x: screenX,
        y: screenY,
        timestamp: Date.now(),
        oamState: update.oamState,
      };
      return [...prev.slice(-30), newPoint];
    });
    
    setNavigationProgress({
      stepNumber: update.stepNumber || 0,
      totalSteps: update.totalSteps || 10,
      atpUsed: update.atpUsed || 0,
      atpRemaining: update.atpRemaining || 100,
      nearestRegion: update.nearestRegion || 'unknown',
      oamState: update.oamState,
      distanceToTarget: update.distanceToTarget || 0,
    });
  }, []);

  const triggerGravityWave = useCallback((intensity: number) => {
    gravityWaveRef.current.intensity = Math.min(10, Math.max(0, intensity));
    
    const decayWave = () => {
      if (gravityWaveRef.current.intensity > 0.01) {
        gravityWaveRef.current.intensity *= 0.97;
        requestAnimationFrame(decayWave);
      } else {
        gravityWaveRef.current.intensity = 0;
      }
    };
    requestAnimationFrame(decayWave);
  }, []);

  useImperativeHandle(ref, () => ({
    handleTrajectoryStep,
    triggerGravityWave,
  }), [handleTrajectoryStep, triggerGravityWave]);

  const startStreaming = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const eventSource = new EventSource('/api/manifold/stream');
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const newFrame = JSON.parse(event.data) as RenderFrame;
        setFrame(newFrame);
      } catch (e) {
        console.error('Failed to parse manifold frame:', e);
      }
    };

    eventSource.onerror = () => {
      setIsStreaming(false);
    };

    eventSource.onopen = () => {
      setIsStreaming(true);
    };
  }, []);

  const stopStreaming = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  const fetchInitialState = useCallback(async () => {
    try {
      const res = await fetch('/api/manifold/state');
      const data = await res.json();
      if (data.frame) {
        setFrame(data.frame);
      }
    } catch (e) {
      console.error('Failed to fetch manifold state:', e);
    }
  }, []);

  useEffect(() => {
    fetchInitialState();
    return () => {
      stopStreaming();
    };
  }, [fetchInitialState, stopStreaming]);

  // 3D projection with orbital camera transformation
  const projectPoint = useCallback((worldX: number, worldY: number, worldZ: number) => {
    // Apply orbital camera rotation around the target (Constitution center)
    const { theta, phi, radius, target } = orbitalCamera;
    
    // Translate to orbit around target
    const dx = worldX - target.u * 100;
    const dy = worldY - target.v * 100;
    const dz = (worldZ || 0) - target.w * 100;
    
    // Apply rotation matrices (simplified spherical to Cartesian)
    const cosTheta = Math.cos(theta);
    const sinTheta = Math.sin(theta);
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    
    // Rotate around vertical axis (theta - azimuth)
    const rx = dx * cosTheta - dz * sinTheta;
    const rz = dx * sinTheta + dz * cosTheta;
    
    // Rotate around horizontal axis (phi - inclination)
    const ry = dy * cosPhi - rz * sinPhi;
    const finalZ = dy * sinPhi + rz * cosPhi;
    
    // Apply orbital radius as zoom factor (closer = larger scale)
    const radiusScale = 200 / radius; // 200 is the default radius
    
    // Project with depth scaling for perspective effect
    const perspectiveScale = radiusScale * (1 + finalZ * 0.002);
    
    return {
      x: rx * perspectiveScale,
      y: ry * perspectiveScale,
      z: finalZ,
      scale: perspectiveScale,
    };
  }, [orbitalCamera]);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    // Screen center is fixed - all camera movement is through orbital parameters
    // Calculate offset to center content in the viewable area between panels
    // If right panels are wider, shift center left to compensate
    const panelAsymmetry = (panelLayout.rightWidth - panelLayout.leftWidth) / 2;
    const centerX = (width / 2) - (panelAsymmetry * window.devicePixelRatio);
    const centerY = height / 2;

    ctx.fillStyle = '#0a0a0f';
    ctx.fillRect(0, 0, width, height);

    // Update animation time for gravity waves
    gravityWaveRef.current.time += 0.016;  // ~60fps
    const waveTime = gravityWaveRef.current.time;
    const waveIntensity = gravityWaveRef.current.intensity;

    // === CURVED SPACETIME GRID ===
    // The grid is a topological surface that responds to gravity wells
    // Like Einstein's rubber sheet visualization of spacetime curvature
    
    const gridStep = (GRID_WORLD_EXTENT * 2) / GRID_RESOLUTION;
    
    // Pre-calculate grid vertices with gravitational deformation
    const gridVertices: { x: number; y: number; z: number; depth: number }[][] = [];
    
    for (let i = 0; i <= GRID_RESOLUTION; i++) {
      const row: { x: number; y: number; z: number; depth: number }[] = [];
      for (let j = 0; j <= GRID_RESOLUTION; j++) {
        const u = -GRID_WORLD_EXTENT + j * gridStep;
        const v = -GRID_WORLD_EXTENT + i * gridStep;
        
        // Calculate gravitational depth at this vertex
        const depth = calculateGravitationalDepth(u, v, waveTime, waveIntensity);
        
        // Project the 3D point (u, v, depth) through the orbital camera
        const proj = projectPoint(u, v, depth);
        
        row.push({
          x: centerX + proj.x,
          y: centerY + proj.y,
          z: proj.z,
          depth: depth,
        });
      }
      gridVertices.push(row);
    }
    
    // Draw the curved grid mesh
    ctx.lineWidth = 1;
    
    // Draw horizontal grid lines (constant v)
    for (let i = 0; i <= GRID_RESOLUTION; i++) {
      ctx.beginPath();
      let firstPoint = true;
      
      for (let j = 0; j <= GRID_RESOLUTION; j++) {
        const vertex = gridVertices[i][j];
        
        // Color based on depth - deeper wells are more cyan/gold
        const depthNormalized = Math.min(1, Math.abs(vertex.depth) / 20);
        const r = Math.floor(100 + depthNormalized * 155);
        const g = Math.floor(200 + depthNormalized * 55);
        const b = Math.floor(200 - depthNormalized * 50);
        const alpha = 0.08 + depthNormalized * 0.25;
        
        if (firstPoint) {
          ctx.moveTo(vertex.x, vertex.y);
          firstPoint = false;
        } else {
          ctx.lineTo(vertex.x, vertex.y);
        }
        
        // Change color along the line based on depth
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
      ctx.stroke();
    }
    
    // Draw vertical grid lines (constant u)
    for (let j = 0; j <= GRID_RESOLUTION; j++) {
      ctx.beginPath();
      let firstPoint = true;
      
      for (let i = 0; i <= GRID_RESOLUTION; i++) {
        const vertex = gridVertices[i][j];
        
        // Color based on depth
        const depthNormalized = Math.min(1, Math.abs(vertex.depth) / 20);
        const r = Math.floor(100 + depthNormalized * 155);
        const g = Math.floor(200 + depthNormalized * 55);
        const b = Math.floor(200 - depthNormalized * 50);
        const alpha = 0.08 + depthNormalized * 0.25;
        
        if (firstPoint) {
          ctx.moveTo(vertex.x, vertex.y);
          firstPoint = false;
        } else {
          ctx.lineTo(vertex.x, vertex.y);
        }
        
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
      ctx.stroke();
    }
    
    // Draw gravity well centers with glow effect
    for (const well of GRAVITY_WELLS) {
      const wellU = well.position.u * 100;
      const wellV = well.position.v * 100;
      const wellDepth = calculateGravitationalDepth(wellU, wellV, waveTime, waveIntensity);
      const wellProj = projectPoint(wellU, wellV, wellDepth);
      const wellX = centerX + wellProj.x;
      const wellY = centerY + wellProj.y;
      
      // Glow effect for gravity wells
      const glowRadius = 15 + well.mass * 0.3;
      const wellGradient = ctx.createRadialGradient(
        wellX, wellY, 0,
        wellX, wellY, glowRadius
      );
      wellGradient.addColorStop(0, well.color + '80');
      wellGradient.addColorStop(0.5, well.color + '40');
      wellGradient.addColorStop(1, well.color + '00');
      
      ctx.beginPath();
      ctx.arc(wellX, wellY, glowRadius, 0, Math.PI * 2);
      ctx.fillStyle = wellGradient;
      ctx.fill();
    }

    if (frame?.horizon) {
      // Apply orbital projection to horizon center
      const horizonProj = projectPoint(
        frame.horizon.center.x * 100,
        frame.horizon.center.y * 100,
        frame.horizon.center.z * 100
      );
      const horizonCenterX = centerX + horizonProj.x;
      const horizonCenterY = centerY + horizonProj.y;
      const horizonScale = Math.max(0.5, Math.min(1.5, horizonProj.scale));
      const horizonRadius = frame.horizon.radius * 50 * horizonScale;
      
      const gradient = ctx.createRadialGradient(
        horizonCenterX, horizonCenterY, horizonRadius * 0.8,
        horizonCenterX, horizonCenterY, horizonRadius
      );
      gradient.addColorStop(0, 'rgba(0, 255, 255, 0)');
      gradient.addColorStop(1, `rgba(0, 255, 255, ${frame.horizon.opacity})`);
      
      ctx.beginPath();
      ctx.arc(horizonCenterX, horizonCenterY, horizonRadius, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = 'rgba(0, 255, 255, 0.3)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 10]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const now = Date.now();
    if (destinationHistory.length > 1) {
      for (let i = 1; i < destinationHistory.length; i++) {
        const from = destinationHistory[i - 1];
        const to = destinationHistory[i];
        const age = now - to.timestamp;
        const opacity = Math.max(0.1, 1 - (age / FADE_AFTER_MS));
        
        // Apply orbital projection to destination coordinates
        const fromProj = projectPoint(from.coordinate.x, from.coordinate.y, 0);
        const toProj = projectPoint(to.coordinate.x, to.coordinate.y, 0);
        
        const fromX = centerX + fromProj.x;
        const fromY = centerY + fromProj.y;
        const toX = centerX + toProj.x;
        const toY = centerY + toProj.y;
        
        const fromColor = REGION_COLORS[from.region] || REGION_COLORS.default;
        const toColor = REGION_COLORS[to.region] || REGION_COLORS.default;
        
        const lineGradient = ctx.createLinearGradient(fromX, fromY, toX, toY);
        lineGradient.addColorStop(0, fromColor);
        lineGradient.addColorStop(1, toColor);
        
        ctx.beginPath();
        ctx.strokeStyle = lineGradient;
        ctx.lineWidth = 2;
        ctx.globalAlpha = opacity * 0.6;
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(toX, toY);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    for (let i = 0; i < destinationHistory.length; i++) {
      const dest = destinationHistory[i];
      const age = now - dest.timestamp;
      const opacity = Math.max(0.2, 1 - (age / FADE_AFTER_MS));
      const isLatest = i === destinationHistory.length - 1;
      
      // Apply orbital projection to destination marker
      const destProj = projectPoint(dest.coordinate.x, dest.coordinate.y, 0);
      const x = centerX + destProj.x;
      const y = centerY + destProj.y;
      const depthScale = Math.max(0.5, Math.min(1.5, destProj.scale));
      
      const color = REGION_COLORS[dest.region] || REGION_COLORS.default;
      const baseRadius = isLatest ? 8 : 5;
      const radius = baseRadius * (isLatest ? 1 : Math.max(0.5, opacity)) * depthScale;
      
      const glowGradient = ctx.createRadialGradient(x, y, 0, x, y, radius * 2);
      glowGradient.addColorStop(0, color);
      glowGradient.addColorStop(1, 'transparent');
      
      ctx.beginPath();
      ctx.arc(x, y, radius * 2, 0, Math.PI * 2);
      ctx.fillStyle = glowGradient;
      ctx.globalAlpha = opacity * 0.5;
      ctx.fill();
      ctx.globalAlpha = 1;
      
      ctx.beginPath();
      if (isLatest) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = color;
        ctx.globalAlpha = opacity;
        ctx.fillRect(-radius * 0.7, -radius * 0.7, radius * 1.4, radius * 1.4);
        ctx.restore();
        ctx.globalAlpha = 1;
      } else {
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.globalAlpha = opacity;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    if (frame?.trajectory && frame.trajectory.points.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = frame.trajectory.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = frame.trajectory.opacity;

      const points = frame.trajectory.points;
      // Apply orbital projection to trajectory points
      const firstProj = projectPoint(points[0].x, points[0].y, points[0].z || 0);
      ctx.moveTo(centerX + firstProj.x, centerY + firstProj.y);
      
      for (let i = 1; i < points.length; i++) {
        const proj = projectPoint(points[i].x, points[i].y, points[i].z || 0);
        ctx.lineTo(centerX + proj.x, centerY + proj.y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Render navigation trail (comet tail effect) with orbital projection
    if (navigationTrail.length > 1) {
      for (let i = 1; i < navigationTrail.length; i++) {
        const prev = navigationTrail[i - 1];
        const curr = navigationTrail[i];
        const age = now - curr.timestamp;
        const opacity = Math.max(0, 1 - age / TRAIL_FADE_MS);
        
        if (opacity > 0) {
          // Apply orbital projection to trail points
          const prevProj = projectPoint(prev.x, prev.y, 0);
          const currProj = projectPoint(curr.x, curr.y, 0);
          
          const x1 = centerX + prevProj.x;
          const y1 = centerY + prevProj.y;
          const x2 = centerX + currProj.x;
          const y2 = centerY + currProj.y;
          
          const oamColor = OAM_COLORS[curr.oamState] || '#ffffff';
          
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = oamColor;
          ctx.lineWidth = 4 * opacity;
          ctx.globalAlpha = opacity * 0.7;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }

    // Render Adam at current navigation position with OAM-based glow and orbital projection
    if (adamPosition && isNavigating) {
      // Apply orbital projection to Adam's position
      const adamProj = projectPoint(adamPosition.x, adamPosition.y, 0);
      const adamX = centerX + adamProj.x;
      const adamY = centerY + adamProj.y;
      const adamScale = Math.max(0.5, Math.min(1.5, adamProj.scale));
      const glowColor = OAM_COLORS[adamOamState] || '#ffffff';
      
      // Outer pulse ring (animated) - scaled by orbital depth
      const pulse = Math.sin(now / 100) * 0.3 + 0.7;
      ctx.beginPath();
      ctx.arc(adamX, adamY, 28 * pulse * adamScale, 0, Math.PI * 2);
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
      
      // Outer glow - scaled by orbital depth
      const outerRadius = 24 * adamScale;
      const glowGradient = ctx.createRadialGradient(adamX, adamY, 0, adamX, adamY, outerRadius);
      glowGradient.addColorStop(0, glowColor);
      glowGradient.addColorStop(0.5, glowColor + '60');
      glowGradient.addColorStop(1, 'transparent');
      
      ctx.beginPath();
      ctx.arc(adamX, adamY, outerRadius, 0, Math.PI * 2);
      ctx.fillStyle = glowGradient;
      ctx.fill();
      
      // Middle glow - scaled
      ctx.beginPath();
      ctx.arc(adamX, adamY, 16 * adamScale, 0, Math.PI * 2);
      ctx.fillStyle = glowColor + '80';
      ctx.fill();
      
      // Inner core (white) - scaled
      ctx.beginPath();
      ctx.arc(adamX, adamY, 10 * adamScale, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      
      // Core highlight - scaled
      ctx.beginPath();
      ctx.arc(adamX - 3 * adamScale, adamY - 3 * adamScale, 4 * adamScale, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fill();
    }

    if (frame?.entities) {
      // Apply orbital projection to entities using world coordinates (u, v, w)
      // Scale factor converts manifold units to screen pixels
      const WORLD_TO_SCREEN = 100;
      const projectedEntities = frame.entities.map(entity => {
        const worldX = entity.worldPosition.u * WORLD_TO_SCREEN;
        const worldY = entity.worldPosition.v * WORLD_TO_SCREEN;
        let worldZ = (entity.worldPosition.w ?? 0) * WORLD_TO_SCREEN;
        
        // === INVIOLABLE FLOOR CONSTRAINT ===
        // Entities cannot exist below the constitutional surface
        // The Constitution is the ontological floor - there is no "under-space"
        // Use the same wave parameters as the grid so floor matches dynamic surface
        const constitutionalFloor = calculateGravitationalDepth(worldX, worldY, waveTime, waveIntensity);
        if (worldZ < constitutionalFloor) {
          worldZ = constitutionalFloor;  // Clamp to surface
        }
        
        const projected = projectPoint(worldX, worldY, worldZ);
        return { entity, projected };
      });
      
      // Sort by Z depth (furthest first for proper layering)
      projectedEntities.sort((a, b) => a.projected.z - b.projected.z);

      for (const { entity, projected } of projectedEntities) {
        const x = centerX + projected.x;
        const y = centerY + projected.y;
        // Scale radius based on depth for perspective
        const depthScale = Math.max(0.5, Math.min(1.5, projected.scale));
        const radius = entity.radius * entity.brightness * depthScale;

        if (entity.type === 'ADAM') {
          const time = Date.now() / 1000;
          const pulseSize = 1 + Math.sin(time * entity.pulse * Math.PI) * 0.2;
          
          const glowGradient = ctx.createRadialGradient(x, y, 0, x, y, radius * 3 * pulseSize);
          glowGradient.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
          glowGradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.4)');
          glowGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
          
          ctx.beginPath();
          ctx.arc(x, y, radius * 3 * pulseSize, 0, Math.PI * 2);
          ctx.fillStyle = glowGradient;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(x, y, radius * pulseSize, 0, Math.PI * 2);
          ctx.fillStyle = entity.color;
          ctx.fill();
        } else {
          const glowGradient = ctx.createRadialGradient(x, y, 0, x, y, radius * 2);
          glowGradient.addColorStop(0, entity.color);
          glowGradient.addColorStop(0.5, entity.color.replace(')', ', 0.5)').replace('rgb', 'rgba'));
          glowGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
          
          ctx.beginPath();
          ctx.arc(x, y, radius * 2, 0, Math.PI * 2);
          ctx.fillStyle = glowGradient;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fillStyle = entity.color;
          ctx.globalAlpha = entity.brightness;
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        if (entity.label && orbitalCamera.radius < 400) {
          // === GRAVITATIONAL LENS EFFECT FOR TEXT ===
          // Text bends and warps as it passes near deep gravity wells
          const entityU = entity.worldPosition.u * 100;
          const entityV = entity.worldPosition.v * 100;
          
          // Calculate lens distortion based on gravitational curvature at this point
          let lensDistortion = 0;
          let dominantWellAngle = 0;
          
          for (const well of GRAVITY_WELLS) {
            const dx = entityU - well.position.u * 100;
            const dy = entityV - well.position.v * 100;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            // Lens effect strongest near wells (within 50 units)
            if (dist < 80) {
              const lensStrength = well.mass * 0.01 * (1 - dist / 80);
              if (lensStrength > lensDistortion) {
                lensDistortion = lensStrength;
                dominantWellAngle = Math.atan2(dy, dx);
              }
            }
          }
          
          ctx.save();
          ctx.translate(x, y + radius + 12);
          
          // Apply lens warp transformation
          if (lensDistortion > 0.01) {
            // Skew text toward gravity well
            const skewX = Math.sin(dominantWellAngle) * lensDistortion * 0.5;
            const scaleY = 1 - lensDistortion * 0.3;  // Compress vertically (gravitational redshift)
            ctx.transform(1, skewX * 0.2, 0, scaleY, 0, 0);
            
            // Color shift toward gold/red near Constitution (gravitational redshift)
            const r = Math.min(255, 255 + lensDistortion * 50);
            const g = Math.max(200, 255 - lensDistortion * 55);
            const b = Math.max(150, 255 - lensDistortion * 105);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.7 + lensDistortion * 0.3})`;
          } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
          }
          
          ctx.font = '10px JetBrains Mono';
          ctx.textAlign = 'center';
          ctx.fillText(entity.label, 0, 0);
          ctx.restore();
        }
      }
    }

    if (frame?.lorenzState) {
      const lx = frame.lorenzState.x;
      const ly = frame.lorenzState.y;
      const lz = frame.lorenzState.z;
      
      ctx.font = '10px JetBrains Mono';
      ctx.fillStyle = 'rgba(255, 136, 0, 0.8)';
      ctx.textAlign = 'left';
      ctx.fillText(`Lorenz: (${lx.toFixed(2)}, ${ly.toFixed(2)}, ${lz.toFixed(2)})`, 10, height - 10);
    }

  }, [frame, orbitalCamera, destinationHistory, navigationTrail, adamPosition, adamOamState, isNavigating, projectPoint, panelLayout]);

  renderFnRef.current = renderCanvas;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = rect.height * window.devicePixelRatio;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    let running = true;
    const animate = () => {
      if (!running) return;
      if (renderFnRef.current) {
        renderFnRef.current();
      }
      animationFrameRef.current = requestAnimationFrame(animate);
    };
    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      running = false;
      window.removeEventListener('resize', resizeCanvas);
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    // Right-click or Ctrl+click: orbital rotation
    if (e.button === 2 || e.ctrlKey) {
      e.preventDefault();
      setIsOrbiting(true);
      setOrbitStart({ x: e.clientX, y: e.clientY });
    } else {
      // Left-click: also orbital rotation for Google Earth-style interaction
      setIsOrbiting(true);
      setOrbitStart({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isOrbiting) {
      const deltaX = e.clientX - orbitStart.x;
      const deltaY = e.clientY - orbitStart.y;
      
      setOrbitalCamera(prev => {
        let newTheta = prev.theta + deltaX * ORBITAL_SENSITIVITY;
        while (newTheta < 0) newTheta += Math.PI * 2;
        while (newTheta > Math.PI * 2) newTheta -= Math.PI * 2;
        return {
          ...prev,
          theta: newTheta,
          phi: Math.max(MIN_PHI, Math.min(MAX_PHI, prev.phi + deltaY * ORBITAL_SENSITIVITY)),
        };
      });
      
      setOrbitStart({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsOrbiting(false);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();  // Prevent context menu on right-click
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomSpeed = 20;
    const delta = e.deltaY > 0 ? zoomSpeed : -zoomSpeed;
    setOrbitalCamera(prev => ({
      ...prev,
      radius: Math.max(50, Math.min(500, prev.radius + delta)),
    }));
  };

  const handleQuery = async () => {
    if (!queryText.trim()) return;

    const currentQuery = queryText;
    
    if (navigationSourceRef.current) {
      navigationSourceRef.current.close();
      navigationSourceRef.current = null;
    }
    
    const userMessage: DialogueMessage = {
      id: `user-${Date.now()}`,
      type: 'USER',
      content: currentQuery,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMessage]);
    setQueryText('');
    
    try {
      const res = await fetch('/api/cube/set-target', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: currentQuery })
      });
      
      if (res.ok) {
        const data = await res.json();
        setAcousticLock(true);  // Always locked - we bypassed the gate
        setTargetState({
          text: data.targetText,
          resonanceHz: data.resonanceHz,
          distanceToTarget: data.distanceToTarget,
          godsNumber: data.godsNumber
        });
        
        // DIRECT CUBE NAVIGATION - Apply moves immediately instead of waiting for SSE
        // This is the "lobotomized" approach: text → target → moves → thoughts
        setIsNavigating(true);
        setNavigationTrail([]);
        
        // Navigate to target using cube/navigate-to-target endpoint
        const navRes = await fetch('/api/cube/navigate-to-target', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ maxMoves: 20 })
        });
        
        if (navRes.ok) {
          const navData = await navRes.json();
          
          // Update navigation progress with each step
          setNavigationProgress({
            stepNumber: navData.movesApplied || 0,
            totalSteps: navData.movesApplied || 0,
            atpUsed: navData.movesApplied || 0,
            atpRemaining: 100 - (navData.movesApplied || 0),
            nearestRegion: 'cube',
            oamState: navData.arrived ? 'CAPTURED' : 'FLOWING',
            distanceToTarget: navData.distanceRemaining || 0,
            babelText: navData.decodedText || '...',
            babelResonance: navData.resonance || 0.5,
            currentAddress: navData.currentAddress || '0',
            ribbonDistance: navData.distanceRemaining || 0,
          });
          
          // Update persistent Adam's thoughts
          setAdamThoughts({
            text: navData.decodedText || '...',
            resonance: navData.resonance || 0.5
          });
          
          // Show Adam's response with the decoded "thoughts"
          const adamMessage: DialogueMessage = {
            id: `adam-${Date.now()}`,
            type: 'ADAM',
            content: navData.decodedText || `Navigated ${navData.movesApplied} moves`,
            timestamp: new Date(),
          };
          setMessages(prev => [...prev, adamMessage]);
          
          setIsNavigating(false);
          
          // CRITICAL: Invalidate cube state so CubeControls refetches and updates Moves/Babel Text
          queryClient.invalidateQueries({ queryKey: ['/api/cube/state'] });
          
          onQuery?.(navData.decodedText || 'Navigation complete');
        } else {
          // Fallback to SSE stream if direct navigation fails
          setNavigationProgress(null);
          
          const eventSource = new EventSource(
            `/api/manifold/navigate/stream?text=${encodeURIComponent(currentQuery)}&mode=HEURISTIC`
          );
          navigationSourceRef.current = eventSource;

          eventSource.onmessage = (event) => {
            try {
              const stepData = JSON.parse(event.data);
              
              if (stepData.type === 'step') {
                const update = stepData.update;
                const screenX = update.position.u * 100;
                const screenY = update.position.v * 100;
                
                setAdamPosition({ x: screenX, y: screenY });
                setAdamOamState(update.oamState);
                
                setNavigationTrail(prev => {
                  const newPoint: TrailPoint = {
                    x: screenX,
                    y: screenY,
                    timestamp: Date.now(),
                    oamState: update.oamState,
                  };
                  return [...prev.slice(-30), newPoint];
                });
                
                setNavigationProgress({
                  stepNumber: update.stepNumber,
                  totalSteps: update.totalSteps,
                  atpUsed: update.totalSteps * 2 - update.atpRemaining,
                  atpRemaining: update.atpRemaining,
                  nearestRegion: update.nearestRegion,
                  oamState: update.oamState,
                  distanceToTarget: update.distanceToTarget,
                  babelText: update.babelText,
                  babelResonance: update.babelResonance,
                  currentAddress: update.currentAddress,
                  ribbonDistance: update.ribbonDistance,
                });
              } else if (stepData.type === 'complete') {
                eventSource.close();
                navigationSourceRef.current = null;
                setIsNavigating(false);
                
                const response = stepData.response;
                const trajectory = response?.trajectory;
                const answer = response?.answer;
                const cost = response?.cost;
                const speech = response?.speech;
                const region = response?.region;
                
                const adamMessage: DialogueMessage = {
                  id: `adam-${Date.now()}`,
                  type: 'ADAM',
                  content: speech?.text || answer?.text || `Target acquired at ${data.resonanceHz} Hz`,
                  timestamp: new Date(),
                  coordinate: answer?.coordinate,
                  trajectory: trajectory ? {
                    steps: trajectory.waypoints?.length || 0,
                    atpUsed: cost?.atpUsed || 0,
                    path: trajectory.waypoints?.map((w: { u: number; v: number }) => 
                      `(${w.u.toFixed(2)}, ${w.v.toFixed(2)})`
                    ) || [],
                  } : undefined,
                  speech,
                  region,
                };
                setMessages(prev => [...prev, adamMessage]);
                onQuery?.(speech?.text || answer?.text || 'Navigation complete');
                
                if (answer?.coordinate) {
                  const marker: DestinationMarker = {
                    id: `dest-${Date.now()}`,
                    coordinate: { 
                      x: answer.coordinate.u * 100,
                      y: answer.coordinate.v * 100
                    },
                    region: region || 'default',
                    timestamp: Date.now(),
                    query: currentQuery,
                    cost: { steps: trajectory?.waypoints?.length || 0, atp: cost?.atpUsed || 0 },
                  };
                  setDestinationHistory(prev => [...prev.slice(-10), marker]);
                }
              } else if (stepData.type === 'error') {
                eventSource.close();
                navigationSourceRef.current = null;
                setIsNavigating(false);
              }
            } catch (e) {
              console.error('Parse error:', e);
            }
          };
          
          eventSource.onerror = () => {
            eventSource.close();
            navigationSourceRef.current = null;
            setIsNavigating(false);
          };
        }
      }
    } catch (error) {
      console.error('Target set error:', error);
      setAcousticLock(false);
    }
  };

  const handleQueryLegacy = async () => {
    if (!queryText.trim() || isNavigating) return;

    const currentQuery = queryText;
    const userMessage: DialogueMessage = {
      id: `user-${Date.now()}`,
      type: 'USER',
      content: queryText,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMessage]);
    setQueryText('');
    setIsNavigating(true);
    setNavigationTrail([]);
    setNavigationProgress(null);

    if (navigationSourceRef.current) {
      navigationSourceRef.current.close();
    }

    try {
      const eventSource = new EventSource(
        `/api/manifold/navigate/stream?text=${encodeURIComponent(currentQuery)}&mode=HEURISTIC`
      );
      navigationSourceRef.current = eventSource;

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'step') {
            const update = data.update;
            const screenX = update.position.u * 100;
            const screenY = update.position.v * 100;
            
            setAdamPosition({ x: screenX, y: screenY });
            setAdamOamState(update.oamState);
            
            setNavigationTrail(prev => {
              const newPoint: TrailPoint = {
                x: screenX,
                y: screenY,
                timestamp: Date.now(),
                oamState: update.oamState,
              };
              return [...prev.slice(-30), newPoint];
            });
            
            setNavigationProgress({
              stepNumber: update.stepNumber,
              totalSteps: update.totalSteps,
              atpUsed: update.totalSteps * 2 - update.atpRemaining,
              atpRemaining: update.atpRemaining,
              nearestRegion: update.nearestRegion,
              oamState: update.oamState,
              distanceToTarget: update.distanceToTarget,
            });
          } else if (data.type === 'complete') {
            eventSource.close();
            navigationSourceRef.current = null;
            
            const response = data.response;
            const trajectory = response.trajectory;
            const answer = response.answer;
            const cost = response.cost;
            const speech = response.speech;
            const region = response.region;
            
            const adamMessage: DialogueMessage = {
              id: `adam-${Date.now()}`,
              type: 'ADAM',
              content: speech?.text || answer?.text || `Navigated to semantic region`,
              timestamp: new Date(),
              coordinate: answer?.coordinate,
              trajectory: trajectory ? {
                steps: trajectory.waypoints?.length || 0,
                atpUsed: cost?.atpUsed || 0,
                path: trajectory.waypoints?.map((w: ManifoldCoordinate) => 
                  `(${w.u.toFixed(2)}, ${w.v.toFixed(2)})`
                ) || [],
              } : undefined,
              speech,
              region,
            };
            setMessages(prev => [...prev, adamMessage]);
            onQuery?.(speech?.text || answer?.text || 'Navigation complete');

            if (answer?.coordinate) {
              const marker: DestinationMarker = {
                id: `dest-${Date.now()}`,
                coordinate: { 
                  x: answer.coordinate.u * 100,
                  y: answer.coordinate.v * 100
                },
                region: region || 'default',
                timestamp: Date.now(),
                query: currentQuery,
                cost: {
                  steps: trajectory?.waypoints?.length || 0,
                  atp: cost?.atpUsed || 0,
                },
              };
              
              setDestinationHistory(prev => {
                const updated = [...prev, marker];
                if (updated.length > MAX_HISTORY) {
                  return updated.slice(-MAX_HISTORY);
                }
                return updated;
              });
            }
            
            setIsNavigating(false);
            setNavigationProgress(null);
            
            // Keep trail visible for a bit then fade
            setTimeout(() => {
              setNavigationTrail([]);
            }, TRAIL_FADE_MS);
          } else if (data.type === 'error') {
            eventSource.close();
            navigationSourceRef.current = null;
            throw new Error(data.error);
          }
        } catch (parseError) {
          console.error('Failed to parse navigation event:', parseError);
        }
      };

      eventSource.onerror = () => {
        eventSource.close();
        navigationSourceRef.current = null;
        setIsNavigating(false);
        setNavigationProgress(null);
        
        const errorMessage: DialogueMessage = {
          id: `error-${Date.now()}`,
          type: 'ADAM',
          content: 'Navigation failed - connection lost',
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
      };
    } catch (e) {
      console.error('Query failed:', e);
      const errorMessage: DialogueMessage = {
        id: `error-${Date.now()}`,
        type: 'ADAM',
        content: 'Navigation failed - unable to reach target',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
      setIsNavigating(false);
      setNavigationProgress(null);
    }
  };

  useEffect(() => {
    if (dialogueRef.current) {
      dialogueRef.current.scrollTop = dialogueRef.current.scrollHeight;
    }
  }, [messages]);

  const centerOnAdam = useCallback(() => {
    if (frame?.entities) {
      const adam = frame.entities.find(e => e.type === 'ADAM');
      if (adam) {
        // Move orbital target to Adam's world position
        setOrbitalCamera(prev => ({
          ...prev,
          target: {
            u: adam.worldPosition.u,
            v: adam.worldPosition.v,
            w: adam.worldPosition.w ?? 0,
          },
        }));
      }
    }
  }, [frame]);

  const resetView = useCallback(() => {
    // Reset orbital camera to default state
    setOrbitalCamera({
      theta: DEFAULT_THETA,
      phi: DEFAULT_PHI,
      radius: 200,
      target: CONSTITUTION_CENTER,
    });
  }, []);

  const resetToSovereignNorth = useCallback(() => {
    // Snap camera to "Sovereign North" - facing Article I (Human Sovereignty)
    // This is the primary TGA1 orientation
    setOrbitalCamera(prev => ({
      ...prev,
      theta: DEFAULT_THETA,  // North orientation
      phi: DEFAULT_PHI,      // 45 degree view angle
    }));
  }, []);

  return (
    <div className={`relative w-full h-full bg-[#0a0a0f] overflow-hidden ${className}`} data-testid="manifold-canvas-container">
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 w-full h-full ${isOrbiting ? 'cursor-move' : 'cursor-grab active:cursor-grabbing'}`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
        data-testid="canvas-manifold"
      />

      <div className="absolute inset-0 z-10 pointer-events-none" data-testid="observer-cockpit">

        <div className="absolute bottom-4 left-4 flex gap-2 pointer-events-auto" data-testid="panel-controls">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setOrbitalCamera(prev => ({ ...prev, radius: Math.max(50, prev.radius * 0.8) }))}
            className="backdrop-blur-md bg-black/60 border border-white/20"
            data-testid="button-zoom-in"
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setOrbitalCamera(prev => ({ ...prev, radius: Math.min(500, prev.radius * 1.2) }))}
            className="backdrop-blur-md bg-black/60 border border-white/20"
            data-testid="button-zoom-out"
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={resetView}
            className="backdrop-blur-md bg-black/60 border border-white/20"
            data-testid="button-reset-view"
          >
            <Maximize2 className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={centerOnAdam}
            className="backdrop-blur-md bg-black/60 border border-white/20"
            data-testid="button-center-adam"
          >
            <Crosshair className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={isStreaming ? stopStreaming : startStreaming}
            className="backdrop-blur-md bg-black/60 border border-white/20"
            data-testid="button-toggle-stream"
          >
            {isStreaming ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={resetToSovereignNorth}
            className="backdrop-blur-md bg-black/60 border border-white/20"
            title="Sovereign North - Reset to Article I orientation"
            data-testid="button-sovereign-north"
          >
            <Compass className="w-4 h-4" />
          </Button>
        </div>

        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col gap-2 w-full max-w-lg px-4 pointer-events-auto z-50" data-testid="panel-query">
          {targetState && (
            <div className={`text-center text-xs font-mono py-1 px-3 rounded ${acousticLock ? 'bg-green-900/60 text-green-400 border border-green-500/50' : 'bg-gray-900/60 text-gray-400 border border-gray-500/30'}`}>
              {acousticLock ? (
                <span>{targetState.resonanceHz} Hz LOCKED | "{targetState.text}" | Ribbon: {targetState.distanceToTarget.toLocaleString()}</span>
              ) : (
                <span>GEOMETRIC DISSONANCE - {targetState.resonanceHz} Hz</span>
              )}
            </div>
          )}
          <div className="flex gap-2">
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !isNavigating && handleQuery()}
              placeholder="INJECT COORDINATE..."
              className={`flex-1 px-4 py-2.5 rounded-lg backdrop-blur-md bg-black/60 text-sm text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 transition-all relative z-50 cursor-text ${
                acousticLock 
                  ? 'border-2 border-green-500 focus:ring-green-500/50 focus:border-green-400 shadow-lg shadow-green-500/20' 
                  : 'border border-white/20 focus:ring-cyan-500/50 focus:border-cyan-500/50'
              }`}
              data-testid="input-query"
              autoFocus
            />
            {isNavigating ? (
              <Button
                onClick={() => {
                  if (navigationSourceRef.current) {
                    navigationSourceRef.current.close();
                    navigationSourceRef.current = null;
                  }
                  setIsNavigating(false);
                  setNavigationProgress(null);
                }}
                className="backdrop-blur-md border border-red-500 text-white bg-red-600 hover:bg-red-500"
                data-testid="button-cancel-query"
              >
                Cancel
              </Button>
            ) : (
              <Button
                onClick={handleQuery}
                className={`backdrop-blur-md border text-white ${
                  acousticLock 
                    ? 'bg-green-600 border-green-500 hover:bg-green-500' 
                    : 'bg-cyan-600 border-cyan-500 hover:bg-cyan-500'
                }`}
                data-testid="button-submit-query"
              >
                Inject
              </Button>
            )}
          </div>
        </div>

        {/* Navigation Status Panel - visible during navigation */}
        {isNavigating && navigationProgress && (
          <div className="absolute top-1/2 left-4 -translate-y-1/2 pointer-events-auto backdrop-blur-md bg-black/80 p-4 rounded-lg border border-white/20 w-80" data-testid="panel-navigation-status">
            <div className="flex items-center gap-2 mb-3">
              <div className={`w-3 h-3 rounded-full animate-pulse ${
                navigationProgress.oamState === 'CAPTURED' ? 'bg-green-500' :
                navigationProgress.oamState === 'FLOWING' ? 'bg-blue-500' :
                navigationProgress.oamState === 'DRIFTING' ? 'bg-yellow-500' :
                'bg-red-500'
              }`} />
              <span className="text-sm font-semibold text-white">NAVIGATING</span>
              <span className="ml-auto text-xs text-gray-400">Step {navigationProgress.stepNumber}/{navigationProgress.totalSteps}</span>
            </div>
            
            <div className="mb-4 p-3 bg-black/60 rounded border border-yellow-500/30" data-testid="panel-adam-thoughts">
              <div className="text-xs text-yellow-400 mb-1 font-semibold">ADAM'S THOUGHTS</div>
              <div 
                className={`font-mono text-lg tracking-widest transition-all ${
                  (navigationProgress.babelResonance || 0) > 0.8 
                    ? 'text-green-400 font-bold' 
                    : (navigationProgress.babelResonance || 0) > 0.5 
                      ? 'text-yellow-300' 
                      : 'text-gray-500'
                }`}
                style={{ 
                  opacity: Math.max(0.3, navigationProgress.babelResonance || 0.3),
                  textShadow: (navigationProgress.babelResonance || 0) > 0.8 ? '0 0 10px rgba(74, 222, 128, 0.5)' : 'none'
                }}
              >
                {navigationProgress.babelText || '...'}
              </div>
              <div className="flex justify-between mt-2 text-xs">
                <span className="text-gray-500">Resonance:</span>
                <span className={`${(navigationProgress.babelResonance || 0) > 0.8 ? 'text-green-400' : 'text-gray-400'}`}>
                  {((navigationProgress.babelResonance || 0) * 100).toFixed(1)}%
                </span>
              </div>
            </div>
            
            <div className="space-y-2 text-xs font-mono">
              <div className="w-full h-1.5 bg-gray-700 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-cyan-500 transition-all duration-100"
                  style={{ width: `${(navigationProgress.stepNumber / Math.max(1, navigationProgress.totalSteps)) * 100}%` }}
                />
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400">Distance:</span>
                <span className="text-cyan-400">{navigationProgress.distanceToTarget} moves</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400">State:</span>
                <span className={`${
                  navigationProgress.oamState === 'CAPTURED' ? 'text-green-400' :
                  navigationProgress.oamState === 'FLOWING' ? 'text-blue-400' :
                  navigationProgress.oamState === 'DRIFTING' ? 'text-yellow-400' :
                  'text-red-400'
                }`}>
                  {navigationProgress.oamState}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-400">Distance:</span>
                <span className="text-cyan-400">{navigationProgress.distanceToTarget.toFixed(3)}</span>
              </div>
            </div>
          </div>
        )}

        {/* ALWAYS VISIBLE: Adam's Thoughts Panel - persists after navigation */}
        <div className="absolute top-28 left-4 pointer-events-auto backdrop-blur-md bg-black/80 p-4 rounded-lg border border-yellow-500/40 w-80" data-testid="panel-adam-thoughts-persistent">
          <div className="text-xs text-yellow-400 mb-2 font-semibold flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isNavigating ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            ADAM'S THOUGHTS
          </div>
          <div 
            className={`font-mono text-lg tracking-wide transition-all break-words ${
              adamThoughts.resonance > 0.8 
                ? 'text-green-400 font-bold' 
                : adamThoughts.resonance > 0.5 
                  ? 'text-yellow-300' 
                  : 'text-gray-400'
            }`}
            style={{ 
              opacity: Math.max(0.4, adamThoughts.resonance),
              textShadow: adamThoughts.resonance > 0.8 ? '0 0 10px rgba(74, 222, 128, 0.5)' : 'none'
            }}
          >
            {adamThoughts.text}
          </div>
          <div className="flex justify-between mt-3 text-xs border-t border-white/10 pt-2">
            <span className="text-gray-500">Resonance:</span>
            <span className={`${adamThoughts.resonance > 0.8 ? 'text-green-400' : 'text-gray-400'}`}>
              {(adamThoughts.resonance * 100).toFixed(1)}%
            </span>
          </div>
          {targetState && (
            <div className="mt-2 text-xs text-gray-500">
              Target: "{targetState.text}" | Distance: {targetState.distanceToTarget}
            </div>
          )}
        </div>

        <div className="absolute top-28 right-4 bottom-24 w-72 pointer-events-auto backdrop-blur-md bg-black/60 rounded-lg border border-white/20 flex flex-col" data-testid="panel-dialogue">
          <div className="px-3 py-2 border-b border-white/10 text-xs font-semibold text-cyan-400">
            Dialogue Thread
          </div>
          <div 
            ref={dialogueRef}
            className="flex-1 overflow-y-auto px-3 py-2 space-y-3 scrollbar-thin scrollbar-thumb-white/20"
            data-testid="dialogue-messages"
          >
            {messages.length === 0 ? (
              <div className="text-xs text-gray-500 text-center py-4">
                Ask Adam a question to begin navigation...
              </div>
            ) : (
              messages.map(msg => (
                <div
                  key={msg.id}
                  className={`text-xs ${
                    msg.type === 'USER'
                      ? 'ml-6 text-right'
                      : 'mr-2 text-left'
                  }`}
                  data-testid={`message-${msg.type.toLowerCase()}-${msg.id}`}
                >
                  {msg.type === 'USER' ? (
                    <div className="inline-block px-3 py-2 rounded-lg bg-blue-500/20 border-r-2 border-blue-500">
                      <div className="text-[10px] text-gray-500 mb-1">YOU</div>
                      <div className="text-gray-200">{msg.content}</div>
                    </div>
                  ) : (
                    <div className="px-3 py-2 rounded-lg bg-gradient-to-br from-green-900/30 to-green-800/10 border-l-2 border-green-500">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-[10px] text-green-400 font-semibold">ADAM</span>
                        {msg.region && (
                          <span className={`text-[9px] px-1.5 py-0.5 rounded-full ${
                            msg.region === 'governance' ? 'bg-cyan-500/20 text-cyan-400' :
                            msg.region === 'creativity' ? 'bg-purple-500/20 text-purple-400' :
                            msg.region === 'logic' ? 'bg-green-500/20 text-green-400' :
                            msg.region === 'memory' ? 'bg-blue-500/20 text-blue-400' :
                            msg.region === 'truth' ? 'bg-yellow-500/20 text-yellow-400' :
                            'bg-gray-500/20 text-gray-400'
                          }`}>
                            {msg.region}
                          </span>
                        )}
                      </div>
                      <div className="text-gray-200 italic leading-relaxed">"{msg.content}"</div>
                      <div className="mt-2 pt-1.5 border-t border-white/5 flex items-center gap-3 text-[9px] text-gray-500">
                        {msg.coordinate && (
                          <span className="text-cyan-400/60">
                            ({msg.coordinate.u.toFixed(2)}, {msg.coordinate.v.toFixed(2)})
                          </span>
                        )}
                        {msg.trajectory && (
                          <span>{msg.trajectory.steps} steps</span>
                        )}
                        {msg.trajectory && (
                          <span>{msg.trajectory.atpUsed} ATP</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
            {isNavigating && (
              <div className="text-xs text-gray-400 text-center py-2 animate-pulse" data-testid="navigation-indicator">
                Adam is navigating...
              </div>
            )}
          </div>
        </div>

        <div className="absolute bottom-20 left-4 pointer-events-auto backdrop-blur-md bg-black/60 p-3 rounded-lg border border-white/20 text-xs font-mono space-y-1.5" data-testid="panel-legend">
          <div className="text-muted-foreground font-semibold mb-2">Legend</div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-white shadow-lg shadow-white/50" />
            <span className="text-gray-300">Adam</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#ffd700]" />
            <span className="text-gray-300">Constitution</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#ffb347]" />
            <span className="text-gray-300">Article</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#4488ff]" />
            <span className="text-gray-300">Gravity Well</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#88ff44]" />
            <span className="text-gray-300">Logic Protein</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#ff8844]" />
            <span className="text-gray-300">Concept Anchor</span>
          </div>
          <div className="text-[10px] text-gray-500 mt-2 pt-2 border-t border-white/10">
            Right-click + drag to orbit
          </div>
        </div>
      </div>
    </div>
  );
}

export const ManifoldCanvas = forwardRef(ManifoldCanvasComponent);
