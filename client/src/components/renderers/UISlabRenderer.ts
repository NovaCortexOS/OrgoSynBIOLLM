import type { 
  BabelCoordinate, 
  ManifoldViewport, 
  SovereignSlab,
  Telemetry,
  PerceptPacket,
  SlabMaterial
} from '@/pap/pap-types';
import { 
  SLAB_MATERIALS, 
  babelDistance, 
  regionToSlab,
  getSlabCollisionDepth,
  isInsideSlab
} from '@/pap/pap-types';

export interface SlabRenderContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  viewport: ManifoldViewport;
  telemetry: Telemetry;
  time: number;
  activeSlabId: string | null;
}

export function worldToScreen(
  coord: BabelCoordinate, 
  viewport: ManifoldViewport, 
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

export function renderSlab(
  slab: SovereignSlab,
  context: SlabRenderContext
): void {
  const { ctx, width, height, viewport, telemetry, time, activeSlabId } = context;
  const material = SLAB_MATERIALS[slab.material];
  
  const screenPos = worldToScreen(slab.center, viewport, width, height);
  const screenRadius = slab.radius * viewport.zoom * (width / 256);
  const geofenceRadius = slab.geofenceRadius * viewport.zoom * (width / 256);
  
  const distanceFromViewer = babelDistance(viewport.center, slab.center);
  const collisionDepth = getSlabCollisionDepth(viewport.center, slab);
  const isActive = activeSlabId === slab.id || collisionDepth > 0;
  
  const reverberationIntensity = computeReverberation(
    slab,
    telemetry,
    time,
    isActive
  );
  
  ctx.save();
  
  const slabWidth = screenRadius * 1.8;
  const slabHeight = screenRadius * 1.4;
  
  renderGeofenceField(ctx, screenPos, geofenceRadius, slabWidth, slabHeight, material, reverberationIntensity, time);
  renderSolidSlabBase(ctx, screenPos, slabWidth, slabHeight, material, reverberationIntensity, isActive);
  renderMaterialTexture(ctx, screenPos, slabWidth, slabHeight, slab.material, telemetry, time, reverberationIntensity);
  renderSlabFrame(ctx, screenPos, slabWidth, slabHeight, material, reverberationIntensity, isActive);
  renderSlabLabel(ctx, screenPos, slab.label, slab.material, material, reverberationIntensity, distanceFromViewer);
  
  if (isActive && collisionDepth > 0) {
    renderActiveIndicator(ctx, screenPos, slabWidth, slabHeight, reverberationIntensity, time, collisionDepth);
  }
  
  ctx.restore();
}

function computeReverberation(
  slab: SovereignSlab,
  telemetry: Telemetry,
  time: number,
  isActive: boolean
): number {
  const material = SLAB_MATERIALS[slab.material];
  const basePulse = 0.5 + 0.5 * Math.sin(telemetry.lorenzPhase * 0.1 + time * 0.002);
  const snrInfluence = telemetry.globalSNR * material.conductance;
  const coherenceBoost = telemetry.coherence * 0.3;
  
  let intensity = basePulse * (0.3 + snrInfluence * 0.7) + coherenceBoost;
  
  if (isActive) {
    intensity *= 1.5;
  }
  
  if (slab.reverberationState.active) {
    const timeSinceTrigger = time - slab.reverberationState.lastTriggered;
    const decayFactor = Math.max(0, 1 - timeSinceTrigger / 2000);
    intensity += slab.reverberationState.intensity * decayFactor * material.shimmerAmplitude;
  }
  
  return Math.min(1, intensity);
}

function renderGeofenceField(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  geofenceRadius: number,
  slabWidth: number,
  slabHeight: number,
  material: typeof SLAB_MATERIALS['GOLD'],
  reverberationIntensity: number,
  time: number
): void {
  const { r, g, b } = material.color;
  const fieldWidth = geofenceRadius * 1.8;
  const fieldHeight = geofenceRadius * 1.4;
  
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.001);
  const alpha = 0.03 + reverberationIntensity * 0.02 * pulse;
  
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
  ctx.fillRect(
    pos.x - fieldWidth / 2,
    pos.y - fieldHeight / 2,
    fieldWidth,
    fieldHeight
  );
  
  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.1 + reverberationIntensity * 0.1})`;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 6]);
  ctx.strokeRect(
    pos.x - fieldWidth / 2,
    pos.y - fieldHeight / 2,
    fieldWidth,
    fieldHeight
  );
  ctx.setLineDash([]);
}

function renderSolidSlabBase(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  width: number,
  height: number,
  material: typeof SLAB_MATERIALS['GOLD'],
  reverberationIntensity: number,
  isActive: boolean
): void {
  const { r, g, b } = material.color;
  
  const baseAlpha = isActive ? 0.85 : 0.7;
  const shimmerBoost = reverberationIntensity * 0.15;
  
  const gradient = ctx.createLinearGradient(
    pos.x - width / 2, pos.y - height / 2,
    pos.x + width / 2, pos.y + height / 2
  );
  
  const darkR = Math.floor(r * 0.3);
  const darkG = Math.floor(g * 0.3);
  const darkB = Math.floor(b * 0.3);
  
  const midR = Math.floor(r * 0.5);
  const midG = Math.floor(g * 0.5);
  const midB = Math.floor(b * 0.5);
  
  gradient.addColorStop(0, `rgba(${darkR}, ${darkG}, ${darkB}, ${baseAlpha})`);
  gradient.addColorStop(0.3, `rgba(${midR}, ${midG}, ${midB}, ${baseAlpha + shimmerBoost})`);
  gradient.addColorStop(0.7, `rgba(${midR}, ${midG}, ${midB}, ${baseAlpha + shimmerBoost})`);
  gradient.addColorStop(1, `rgba(${darkR}, ${darkG}, ${darkB}, ${baseAlpha})`);
  
  ctx.fillStyle = gradient;
  ctx.fillRect(
    pos.x - width / 2,
    pos.y - height / 2,
    width,
    height
  );
}

function renderMaterialTexture(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  width: number,
  height: number,
  materialType: SlabMaterial,
  telemetry: Telemetry,
  time: number,
  reverberationIntensity: number
): void {
  const material = SLAB_MATERIALS[materialType];
  const { r, g, b } = material.color;
  
  ctx.save();
  ctx.beginPath();
  ctx.rect(pos.x - width / 2, pos.y - height / 2, width, height);
  ctx.clip();
  
  switch (materialType) {
    case 'GOLD':
      renderGoldShimmer(ctx, pos, width, height, r, g, b, time, reverberationIntensity, telemetry);
      break;
    case 'IRON':
      renderIronGrid(ctx, pos, width, height, r, g, b, time, reverberationIntensity);
      break;
    case 'CARBON':
      renderCarbonLattice(ctx, pos, width, height, r, g, b, time, reverberationIntensity, telemetry);
      break;
    case 'PLATINUM':
      renderPlatinumGlow(ctx, pos, width, height, r, g, b, time, reverberationIntensity, telemetry);
      break;
  }
  
  ctx.restore();
}

function renderGoldShimmer(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  time: number,
  reverberationIntensity: number,
  telemetry: Telemetry
): void {
  const pixelSize = 6;
  const startX = pos.x - width / 2;
  const startY = pos.y - height / 2;
  
  for (let x = startX; x < startX + width; x += pixelSize) {
    for (let y = startY; y < startY + height; y += pixelSize) {
      const wave = Math.sin((x + time * 0.05) * 0.1) * Math.sin((y + time * 0.03) * 0.08);
      const shimmer = 0.6 + wave * 0.4 * reverberationIntensity;
      
      if (shimmer > 0.5) {
        const brightness = shimmer + telemetry.coherence * 0.2;
        const pr = Math.floor(r * brightness);
        const pg = Math.floor(g * brightness);
        const pb = Math.floor(b * brightness * 0.8);
        const alpha = 0.3 + shimmer * 0.4;
        
        ctx.fillStyle = `rgba(${pr}, ${pg}, ${pb}, ${alpha})`;
        ctx.fillRect(x, y, pixelSize - 1, pixelSize - 1);
      }
    }
  }
  
  const glintX = startX + width * (0.3 + 0.4 * Math.sin(time * 0.002));
  const glintY = startY + height * (0.3 + 0.4 * Math.cos(time * 0.0015));
  const glintSize = 8 + reverberationIntensity * 6;
  
  const glintGradient = ctx.createRadialGradient(glintX, glintY, 0, glintX, glintY, glintSize);
  glintGradient.addColorStop(0, `rgba(255, 255, 200, ${0.5 * reverberationIntensity})`);
  glintGradient.addColorStop(1, 'rgba(255, 255, 200, 0)');
  ctx.fillStyle = glintGradient;
  ctx.fillRect(glintX - glintSize, glintY - glintSize, glintSize * 2, glintSize * 2);
}

function renderIronGrid(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  time: number,
  reverberationIntensity: number
): void {
  const gridSize = 8;
  const startX = pos.x - width / 2;
  const startY = pos.y - height / 2;
  
  ctx.strokeStyle = `rgba(${r + 30}, ${g + 30}, ${b + 40}, ${0.3 + reverberationIntensity * 0.3})`;
  ctx.lineWidth = 1;
  
  for (let x = startX; x <= startX + width; x += gridSize) {
    const offset = Math.sin(x * 0.1 + time * 0.001) * 2 * reverberationIntensity;
    ctx.beginPath();
    ctx.moveTo(x, startY + offset);
    ctx.lineTo(x, startY + height + offset);
    ctx.stroke();
  }
  
  for (let y = startY; y <= startY + height; y += gridSize) {
    const offset = Math.cos(y * 0.1 + time * 0.001) * 2 * reverberationIntensity;
    ctx.beginPath();
    ctx.moveTo(startX + offset, y);
    ctx.lineTo(startX + width + offset, y);
    ctx.stroke();
  }
  
  for (let x = startX + gridSize / 2; x < startX + width; x += gridSize) {
    for (let y = startY + gridSize / 2; y < startY + height; y += gridSize) {
      const rivetPulse = Math.sin(x * 0.2 + y * 0.2 + time * 0.002);
      if (rivetPulse > 0.3) {
        ctx.fillStyle = `rgba(${r + 50}, ${g + 50}, ${b + 60}, ${0.4 + reverberationIntensity * 0.3})`;
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function renderCarbonLattice(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  time: number,
  reverberationIntensity: number,
  telemetry: Telemetry
): void {
  const hexSize = 12;
  const startX = pos.x - width / 2;
  const startY = pos.y - height / 2;
  
  const hexWidth = hexSize * Math.sqrt(3);
  const hexHeight = hexSize * 1.5;
  
  for (let row = 0; row < height / hexHeight + 1; row++) {
    for (let col = 0; col < width / hexWidth + 1; col++) {
      const x = startX + col * hexWidth + (row % 2) * (hexWidth / 2);
      const y = startY + row * hexHeight;
      
      const activity = Math.sin(x * 0.05 + y * 0.05 + time * 0.003 + telemetry.lorenzPhase * 0.1);
      const nodeAlpha = 0.2 + activity * 0.3 * reverberationIntensity;
      
      if (nodeAlpha > 0.15) {
        ctx.fillStyle = `rgba(${r + 80}, ${g + 150}, ${b + 80}, ${nodeAlpha})`;
        ctx.beginPath();
        ctx.arc(x, y, 3 + reverberationIntensity * 2, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = `rgba(${r + 80}, ${g + 150}, ${b + 80}, ${nodeAlpha * 0.5})`;
        ctx.lineWidth = 1;
        
        if (col > 0) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - hexWidth / 2, y - hexHeight / 2);
          ctx.stroke();
          
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - hexWidth / 2, y + hexHeight / 2);
          ctx.stroke();
        }
      }
    }
  }
  
  const processingPulse = telemetry.atp * reverberationIntensity;
  if (processingPulse > 0.3) {
    const pulseX = pos.x + Math.sin(time * 0.002) * width * 0.3;
    const pulseY = pos.y + Math.cos(time * 0.0015) * height * 0.3;
    const pulseGradient = ctx.createRadialGradient(pulseX, pulseY, 0, pulseX, pulseY, 20);
    pulseGradient.addColorStop(0, `rgba(100, 255, 150, ${processingPulse * 0.4})`);
    pulseGradient.addColorStop(1, 'rgba(100, 255, 150, 0)');
    ctx.fillStyle = pulseGradient;
    ctx.fillRect(pulseX - 20, pulseY - 20, 40, 40);
  }
}

function renderPlatinumGlow(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  time: number,
  reverberationIntensity: number,
  telemetry: Telemetry
): void {
  const startX = pos.x - width / 2;
  const startY = pos.y - height / 2;
  
  for (let i = 0; i < 3; i++) {
    const waveY = startY + (height / 4) * (i + 1);
    const waveAmplitude = 5 + reverberationIntensity * 10;
    const waveFreq = 0.05 + i * 0.02;
    
    ctx.beginPath();
    ctx.moveTo(startX, waveY);
    
    for (let x = startX; x <= startX + width; x += 2) {
      const y = waveY + Math.sin(x * waveFreq + time * 0.003 + i * Math.PI / 3) * waveAmplitude;
      ctx.lineTo(x, y);
    }
    
    ctx.strokeStyle = `rgba(${r + 100}, ${g + 100}, ${b + 150}, ${0.3 + reverberationIntensity * 0.4})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  
  const atpGlow = telemetry.atp * reverberationIntensity;
  const glowGradient = ctx.createRadialGradient(
    pos.x, pos.y, 0,
    pos.x, pos.y, Math.max(width, height) / 2
  );
  glowGradient.addColorStop(0, `rgba(${r + 80}, ${g + 80}, ${b + 120}, ${atpGlow * 0.3})`);
  glowGradient.addColorStop(0.5, `rgba(${r + 40}, ${g + 40}, ${b + 80}, ${atpGlow * 0.15})`);
  glowGradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = glowGradient;
  ctx.fillRect(startX, startY, width, height);
  
  const particleCount = Math.floor(5 + reverberationIntensity * 5);
  for (let i = 0; i < particleCount; i++) {
    const px = startX + ((time * 0.02 + i * 137) % width);
    const py = startY + Math.sin(time * 0.003 + i) * height * 0.4 + height / 2;
    const pAlpha = 0.3 + Math.sin(time * 0.005 + i * 2) * 0.2;
    
    ctx.fillStyle = `rgba(255, 255, 255, ${pAlpha * reverberationIntensity})`;
    ctx.beginPath();
    ctx.arc(px, py, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderSlabFrame(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  width: number,
  height: number,
  material: typeof SLAB_MATERIALS['GOLD'],
  reverberationIntensity: number,
  isActive: boolean
): void {
  const { r, g, b } = material.color;
  
  const frameAlpha = isActive ? 0.9 : 0.6;
  const glowAlpha = reverberationIntensity * 0.3;
  
  if (glowAlpha > 0.05) {
    ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${glowAlpha})`;
    ctx.shadowBlur = 10 + reverberationIntensity * 10;
  }
  
  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${frameAlpha})`;
  ctx.lineWidth = isActive ? 3 : 2;
  ctx.strokeRect(
    pos.x - width / 2,
    pos.y - height / 2,
    width,
    height
  );
  
  ctx.shadowBlur = 0;
  
  const cornerSize = 8;
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${frameAlpha})`;
  
  ctx.fillRect(pos.x - width / 2 - 1, pos.y - height / 2 - 1, cornerSize, 3);
  ctx.fillRect(pos.x - width / 2 - 1, pos.y - height / 2 - 1, 3, cornerSize);
  
  ctx.fillRect(pos.x + width / 2 - cornerSize + 1, pos.y - height / 2 - 1, cornerSize, 3);
  ctx.fillRect(pos.x + width / 2 - 2, pos.y - height / 2 - 1, 3, cornerSize);
  
  ctx.fillRect(pos.x - width / 2 - 1, pos.y + height / 2 - 2, cornerSize, 3);
  ctx.fillRect(pos.x - width / 2 - 1, pos.y + height / 2 - cornerSize + 1, 3, cornerSize);
  
  ctx.fillRect(pos.x + width / 2 - cornerSize + 1, pos.y + height / 2 - 2, cornerSize, 3);
  ctx.fillRect(pos.x + width / 2 - 2, pos.y + height / 2 - cornerSize + 1, 3, cornerSize);
}

function renderSlabLabel(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  label: string,
  materialType: SlabMaterial,
  material: typeof SLAB_MATERIALS['GOLD'],
  reverberationIntensity: number,
  distanceFromViewer: number
): void {
  const { r, g, b } = material.color;
  
  const alpha = Math.max(0.6, Math.min(1, 1 - distanceFromViewer / 200)) * (0.8 + reverberationIntensity * 0.2);
  
  ctx.fillStyle = `rgba(0, 0, 0, 0.5)`;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labelWidth = ctx.measureText(label.toUpperCase()).width + 12;
  ctx.fillRect(pos.x - labelWidth / 2, pos.y - 8, labelWidth, 16);
  
  ctx.fillStyle = `rgba(${Math.min(255, r + 80)}, ${Math.min(255, g + 80)}, ${Math.min(255, b + 80)}, ${alpha})`;
  ctx.fillText(label.toUpperCase(), pos.x, pos.y);
  
  ctx.font = '9px monospace';
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha * 0.7})`;
  ctx.fillText(`[${materialType}]`, pos.x, pos.y + 14);
}

function renderActiveIndicator(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  width: number,
  height: number,
  reverberationIntensity: number,
  time: number,
  collisionDepth: number
): void {
  const pulsePhase = (time * 0.004) % (Math.PI * 2);
  const pulseScale = 1 + Math.sin(pulsePhase) * 0.02 * collisionDepth;
  
  const pw = width * pulseScale + 8;
  const ph = height * pulseScale + 8;
  
  ctx.strokeStyle = `rgba(0, 255, 255, ${0.4 + reverberationIntensity * 0.4})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(
    pos.x - pw / 2,
    pos.y - ph / 2,
    pw,
    ph
  );
  
  ctx.fillStyle = `rgba(0, 255, 255, ${0.1 + collisionDepth * 0.1})`;
  ctx.fillRect(
    pos.x - width / 2,
    pos.y - height / 2,
    width,
    height
  );
  
  const scanY = pos.y - height / 2 + ((time * 0.1) % height);
  ctx.fillStyle = `rgba(0, 255, 255, ${0.3 * reverberationIntensity})`;
  ctx.fillRect(pos.x - width / 2, scanY, width, 2);
}

export function renderAllSlabs(
  percept: PerceptPacket,
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  activeSlabId: string | null
): void {
  const slabs = percept.regions.map(regionToSlab);
  
  const context: SlabRenderContext = {
    ctx,
    width,
    height,
    viewport: percept.viewport,
    telemetry: percept.telemetry,
    time,
    activeSlabId
  };
  
  slabs.sort((a, b) => {
    const distA = babelDistance(percept.viewport.center, a.center);
    const distB = babelDistance(percept.viewport.center, b.center);
    return distB - distA;
  });
  
  for (const slab of slabs) {
    renderSlab(slab, context);
  }
}

export function findSlabAtScreenPosition(
  screenX: number,
  screenY: number,
  percept: PerceptPacket,
  width: number,
  height: number
): SovereignSlab | null {
  const slabs = percept.regions.map(regionToSlab);
  
  for (const slab of slabs) {
    const screenPos = worldToScreen(slab.center, percept.viewport, width, height);
    const slabWidth = slab.radius * percept.viewport.zoom * (width / 256) * 1.8;
    const slabHeight = slab.radius * percept.viewport.zoom * (width / 256) * 1.4;
    
    if (
      screenX >= screenPos.x - slabWidth / 2 &&
      screenX <= screenPos.x + slabWidth / 2 &&
      screenY >= screenPos.y - slabHeight / 2 &&
      screenY <= screenPos.y + slabHeight / 2
    ) {
      return slab;
    }
  }
  
  return null;
}

export function getCurrentSlab(percept: PerceptPacket): SovereignSlab | null {
  const slabs = percept.regions.map(regionToSlab);
  
  for (const slab of slabs) {
    if (isInsideSlab(percept.viewport.center, slab)) {
      return slab;
    }
  }
  
  return null;
}
