## Design Approach: Scientific Visualization Interface

**Reference Framework**: Astronomy software (Celestia, Stellarium) + Particle physics visualizers + Neural network 3D tools (TensorFlow Playground, Brain.js visualizers)

**Core Principle**: The 3D manifold is the primary interface element - all controls and information are subordinate to the visualization space.

---

## Typography

**Font Stack**:
- Primary: 'JetBrains Mono' (monospace for scientific precision)
- Secondary: 'Inter' for rare UI labels
- Sizes: 10px/12px/14px only - keep text minimal and unobtrusive

**Hierarchy**:
- Coordinate labels: 10px, 60% opacity
- Data readouts: 12px, 80% opacity  
- Section headers (if needed): 14px, 90% opacity

---

## Layout System

**Spacing**: Tailwind units of **1, 2, 4** only (tight, scientific spacing)

**Structure**:
- Full-viewport 3D canvas (100vw × 100vh) as primary surface
- Floating control panels: Absolute positioned, max-w-xs, translucent backdrop
- Corner-anchored HUD elements: Top-right for stats, bottom-left for controls

**Grid**: No grid - organic positioning based on 3D space relationships

---

## Core Visual Elements

### A. The Manifold Canvas
- **Background**: Deep space black (#0a0a0f to #000000 gradient)
- **Primary Element**: WebGL/Three.js 3D coordinate system
- **Depth Indicators**: Subtle grid lines at 20% opacity, fading with distance

### B. Node System
- **Visual Treatment**: Glowing point sprites (2-8px diameter)
- **Glow Effect**: Radial gradient halos extending 3x node diameter
- **Clustering**: Larger halos for node clusters (12-20px)
- **Pulsing**: Subtle 2-second pulse on active nodes only

### C. Thought Trajectories
- **Rendering**: Bezier curves with gradient trails
- **Width**: 1-3px stroke weight
- **Trail Effect**: Opacity fade from 100% to 0% along path
- **Animation**: Particle flow along paths (not constant animation)

### D. Horizon Boundaries
- **Form**: Translucent spheres (10-15% opacity)
- **Wireframe**: Subtle latitude/longitude lines (5% opacity)
- **Edge Treatment**: Soft edge fade, no hard borders

### E. Chromosomal Lenses
- **Implementation**: Colored overlay planes with 30% opacity
- **Blending**: Additive or screen blend mode for overlap areas
- **Colors**: Scientific palette - cyan, magenta, yellow spectrum overlays

---

## UI Control Panels (Minimal)

### Top-Right HUD: Data Readout
- Floating panel: `backdrop-blur-md bg-black/40 p-4 rounded-lg border border-white/10`
- Real-time metrics (3-5 lines max)
- Monospace font, tabular numbers

### Bottom-Left: Navigation Controls
- Minimal icon buttons (32px each)
- Rotate/Pan/Zoom controls only
- Same translucent treatment as HUD

### Bottom-Right: Legend (Collapsible)
- Color-coded node type indicators
- 1-2 line descriptions per type
- Toggle to hide/show

---

## Interactive States

**Hover**: Increase node glow by 50%, show label on 200ms delay
**Selected**: Persistent bright glow + connecting trajectory highlights
**Focus**: Camera smoothly moves selected element to center (800ms ease)

---

## Component Library

### Floating Info Cards
- Triggered on node selection
- Position: Adjacent to selected node in 3D space
- Structure: Translucent dark panel with 1px colored border (matching node type)
- Content: Title + 2-3 data points + timestamp

### Slider Controls (for lens opacity/time navigation)
- Minimal horizontal sliders (w-48)
- Track: 1px line at 30% opacity
- Handle: 8px circle with glow effect

### Timeline Scrubber (if temporal data)
- Bottom-center position
- Minimal playback controls + scrub bar
- Same visual treatment as other floating elements

---

## Animation Budget

**Use animation ONLY for**:
1. Camera movements (smooth transitions)
2. Particle flow along active trajectories
3. Node selection pulse (once on selection)
4. Panel fade in/out

**NO continuous animations** - preserve the observatory stillness

---

## Accessibility

- Keyboard navigation for 3D camera (WASD + Arrow keys)
- High contrast mode: Increase all opacity values by 30%
- Screen reader: Announce selected node data

---

## No Images Required
This is a generated 3D visualization interface - all visuals are procedurally rendered.