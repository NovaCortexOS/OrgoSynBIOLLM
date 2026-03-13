# Nova Dev Environment - Design Guidelines

## Design Approach

**System-Based Approach**: GitHub-inspired dark theme IDE optimized for developer productivity and focus. The design prioritizes functionality, readability, and seamless AI integration while maintaining a professional, modern aesthetic.

**Key Principles**:
- Developer-first: Minimize visual distractions, maximize code visibility
- Contextual AI: AI features integrated naturally without disrupting workflow
- Clarity: Clear visual hierarchy and status indicators
- Efficiency: Keyboard-first interactions with visual feedback

---

## Core Design Elements

### A. Typography

**Font Families**:
- Code/Mono: 'JetBrains Mono', 'Fira Code', 'Consolas' (14px, line-height 22px)
- UI Text: System font stack (14px regular, 12px small UI)
- Headers: System font (16-18px medium weight)

**Hierarchy**:
- File paths: 12px mono, gray-400
- Code editor: 14px mono, syntax highlighted
- UI labels: 12px, gray-400 uppercase tracking-wide
- Action buttons: 14px medium weight
- Modal titles: 16px medium weight

### B. Layout System

**Spacing Primitives**: Use Tailwind units of 1, 2, 3, 4, 8, 12 (px-4, py-2, gap-3, etc.)

**Grid Structure**:
- Sidebar: 256px fixed width (w-64)
- Editor: Flex-1 with min-height constraints
- Console: 192px fixed height (h-48)
- Modals: max-w-lg (512px) or max-w-2xl (672px) centered

**Borders & Dividers**: 1px solid border-gray-800 (#30363d) for all panel separations

### C. Color System

**Backgrounds**:
- App base: #0d1117
- Panels: #161b22
- Elevated surfaces: #1c2128
- Hover states: bg-gray-800/50
- Input fields: bg-gray-800

**Accent Colors**:
- Primary (Cyan): #22d3ee (cyan-400/500/600) - file indicators, links, primary actions
- AI Purple: #a855f7 (purple-400/500/600) - AI features, magic
- Success Green: #22c55e (green-400/500/600) - running state, success
- Warning Yellow: #eab308 (yellow-400/500/600) - unsaved changes
- Error Red: #ef4444 (red-400/500/600) - errors, stop actions

**Text Colors**:
- Primary: text-gray-100/text-gray-300
- Secondary: text-gray-400
- Muted: text-gray-500
- Code syntax: Monaco default dark theme

**Borders**: border-gray-700 (#484f58) for inputs/cards, border-gray-800 (#30363d) for panels

---

## Component Library

### Navigation & Structure

**Header Bar** (h-12, bg-[#161b22]):
- Logo: 32px gradient circle (cyan-500 to blue-600) with "N" text
- Title: "Nova Dev" (16px semibold) + "Somatic Forge" label (12px gray-500)
- Project selector dropdown
- Right-aligned toolbar with action buttons
- Visual separator between sections

**File Tree Sidebar** (w-64):
- Sticky header with "FILES" label and refresh button
- Indent: 12px per level (depth * 12px)
- File icons: 16px, colored by extension (TS=blue, JS=yellow, JSON=yellow, PY=green, RS=orange)
- Folder icons: cyan-400 with open/closed states
- Selected state: bg-cyan-900/30, text-cyan-300
- Hover: bg-gray-800/50

**Split Panels**:
- Editor (flex-1) + Console (h-48) vertical split
- Border divider: border-t border-gray-800
- Smooth resize with min-height constraints

### Core Components

**Monaco Editor Integration**:
- Full height with 8px top offset for file path bar
- File path bar: h-8, bg-[#1e1e1e], 12px mono text
- Theme: vs-dark
- Padding: top/bottom 16px
- No minimap, word wrap enabled

**Console Panel**:
- Header: flex justify-between with Terminal icon, status dot, clear button
- Status colors: green-400 (running), red-400 (crashed), gray-500 (stopped)
- Log types: text-gray-300 (stdout), text-red-400 (stderr), text-cyan-400 (system)
- Auto-scroll to bottom on new messages
- Font: mono 14px, whitespace-pre-wrap

**Toolbar Buttons**:
- Run/Stop: 14px icon + text, px-3 py-1.5, rounded-md
- Run: bg-green-600 hover:bg-green-500
- Stop: bg-red-600 hover:bg-red-500
- Save: bg-yellow-600 when unsaved, bg-gray-700 when saved
- AI: bg-purple-600 hover:bg-purple-500 with Sparkles icon
- Export: bg-cyan-600 hover:bg-cyan-500 with Package icon

### Modals & Overlays

**Modal Container**:
- Backdrop: fixed inset-0 bg-black/50
- Card: bg-[#1c2128], rounded-xl, border border-gray-700, max-w-lg/2xl
- Header: px-4 py-3, bg-[#161b22], border-b border-gray-700
- Content: p-4, scrollable if needed (max-h-[90vh])
- Footer: px-4 py-3, bg-[#161b22], border-t border-gray-700

**AI Helper Modal**:
- Sparkles icon (18px purple-400) in header
- Quick action chips: px-2 py-1, bg-gray-800 hover:bg-gray-700, rounded, 12px text
- Textarea: h-24, bg-gray-800, border-gray-700, focus:border-purple-500
- Model selector: dropdown with same styling
- Submit button: purple-600 with Sparkles icon + "Apply Changes" text
- Loading state: Loader2 spinning icon

**Export Modal**:
- Package icon (18px cyan-400) in header
- Input fields: bg-gray-800, border-gray-700, focus:border-cyan-500
- Node type: uppercase mono font input
- HOX class: select dropdown with descriptions
- Success state: green-400 CheckCircle icon, code preview with copy button
- Request template: pre block, bg-gray-900, 12px mono, max-h-40 scroll

**Project Selector Dropdown**:
- Trigger: flex items, px-3 py-1.5, bg-gray-800 hover:bg-gray-700
- Dropdown: absolute, w-64, bg-[#1c2128], rounded-lg, shadow-xl
- New project form: inline with cancel/create actions
- Project list: scrollable max-h-64, hover:bg-gray-800 items

### Form Elements

**Input Fields**:
- Base: px-3 py-2, bg-gray-800, rounded-lg, border border-gray-700, 14px text
- Focus: border-cyan-500 (or purple-500 for AI contexts)
- Disabled: bg-gray-700, text-gray-500

**Buttons**:
- Primary actions: 14px icon + text, px-4 py-2, rounded-lg, font-medium
- Secondary: bg-gray-700 hover:bg-gray-600
- Disabled: bg-gray-700, text-gray-500, no hover
- Icon-only: p-1, hover:bg-gray-800

**Select Dropdowns**:
- Same styling as input fields
- Option hover states handled by browser

---

## Interactions & States

**Status Indicators**:
- Connection: Wifi icon (green-400 connected, gray-500 disconnected)
- Process: Colored dot + text (PID/exit code)
- Unsaved: Yellow highlight on Save button

**Loading States**:
- Loader2 spinning icon (14px) + "Processing..." text
- Disabled button states during operations

**Hover Effects**:
- Buttons: Lighten by one shade (600→500)
- Tree items: bg-gray-800/50 overlay
- Icon buttons: bg-gray-800 background

**Animations**:
- Minimal: Smooth transitions (150ms ease-in-out) for colors only
- Spinner: animate-spin for loading states
- No slide/fade animations - instant show/hide for modals

---

## Visual Patterns

**Icons**: Lucide-react library at 14-18px sizes
**Shadows**: shadow-xl (0 20px 25px -5px rgba(0, 0, 0, 0.5)) for modals only
**Scrollbars**: Custom 8px width, dark theme (#30363d thumb, #0d1117 track)
**Focus States**: 2px cyan-400 outline with 2px offset (via focus-visible)
**Selection**: cyan-400/30 background for text selection