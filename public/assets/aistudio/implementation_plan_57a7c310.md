# Nexus Science Lab 3D — Unified Interactive Science Hub

Upgrade the application from a Monopoly-centric shell into **Nexus Science Lab 3D**, a unified multi-discipline interactive science hub spanning **Chemistry Lab**, **Physics Lab**, and **Periodic Monopoly**, anchored by a single persistent adaptive WebGL fluid background and a floating glass navigation bar.

## User Review & Critical Decisions

> [!IMPORTANT]
> All core scope and visual direction choices below were confirmed during discovery and are locked into this blueprint. Review the architecture and approve to begin implementation.

- **Confirmed Decision 1 — Hub Brand Identity**: Adopt **Nexus Science Lab 3D** across the centered HomeScreen hero, top floating navigation bar, and document title metadata.
- **Confirmed Decision 2 — HomeScreen Composition**: Replace the legacy Tungsten Bohr atom and Erlenmeyer flask hero widgets with a clean, high-focus **Hero + Smart Global Search + 3 Bento Glass Portal Cards + Featured Quick-Launch Strip** layout floating directly over the live swirling fluid canvas.
- **Confirmed Decision 3 — Physics Lab Flagship Scope**: Build the **Physics Lab Hub** with a working **Interactive 2D Airfoil Wind Tunnel** simulation (live streamlines, angle of attack, airspeed, NACA profile switcher, and lift/drag telemetry) alongside a structured **3D Wind Tunnel** preview tab and selectable module cards for **Optics & Laser Bench**, **Gravity & Spacetime 3D**, **Wave Tank & Doppler**, and **Electromagnetism & Lorentz**.
- **Recommended Default — Fluid Palette Persistence & GPU Guard**: Persist the user's selected fluid palette (`Auto (Adaptif)` by default) in browser storage and automatically engage the GPU Performance Guard (dimmed glow and capped ~20 FPS fluid cadence) whenever any 3D WebGL lab or the 3D Monopoly board is active.

---

## 1. Overview & Core Concept

- **What It Does**: Unifies 118-element Periodic Table exploration, 75 3D compounds, 20 everyday reactions, Nuclear Fusion/PLTN, Titration 3D, Mystery Substance Lab, Phase Chamber, Radiometric Dating, a brand-new Physics Lab (starting with an interactive 2D Wind Tunnel), and the 3D Periodic Monopoly board game under one coherent workspace with instant tab switching and deep-link global search.
- **Target Audience / Persona**: High-school and university STEM students, chemistry/physics educators conducting classroom demonstrations, and self-learners exploring interactive scientific simulations.
- **Key Value**: Eliminates buried menus and jarring full-page transitions—learners can jump from searching `"Tokamak"`, `"Wind Tunnel"`, `"NaCl"`, or `"Titrasi"` straight into the exact simulation while the living cosmic fluid backdrop adapts organically to the discipline or chemical element family in focus.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Discovery & 1-Click Jump (Home Hub)**:
   - User lands on **Nexus Science Lab 3D** with the persistent swirling Deep Indigo + Cyan + Violet fluid background alive behind the glass UI.
   - Typing into the smart search input (`Cari simulasi, unsur, atau lab...`) filters across all 118 elements, flagship compounds, chemistry virtual labs, physics modules, and Monopoly modes in real time. Clicking a result (or pressing `Enter`) switches immediately to the target workspace and opens the matching element, compound, or lab modal.
   - Below the hero search, three balanced Bento glass portal cards provide direct entry into **Chemistry Lab**, **Physics Lab**, and **Periodic Monopoly** (displaying saved match info when available), followed by a compact horizontal **Featured Quick-Launch** strip (`Wind Tunnel 2D/3D`, `PLTN Simulator`, `Detektif Kimia`, `Titrasi 3D`, `Ruang Fase`).
2. **Global Navigation & Fluid Theme Control (Every Workspace)**:
   - A compact floating glass navigation bar remains pinned at the top across **Home**, **Chemistry Lab**, **Physics Lab**, and **Monopoly**.
   - On the right side of the bar, clicking the **Fluid Color Palette** button opens a compact popover to toggle **`Auto (Adaptif)`** or pick any of the 6 manual themes (**Cosmic Cyan**, **Nebula Violet**, **Emerald Lab**, **Solar Amber**, **Crimson Plasma**, **Midnight Gold**). Adjacent utility buttons control global **Sound**, **AI / Accessibility Settings**, and **Admin Console**.
3. **SPU Category Sync & GPU-Guarded 3D Labs**:
   - Inside **Chemistry Lab**, selecting any element or toggling a Periodic Table category filter smoothly lerps the background fluid dye palette to match that element family (e.g., Alkali Metals → Warm Red/Orange, Transition Metals → Cyan/Blue, Noble Gases → Violet/Purple, Halogens → Emerald/Lime, Metalloids → Teal, Lanthanides/Actinides → Magenta/Pink).
   - Opening a heavy 3D simulation (Tokamak, PLTN 3D, Titrasi 3D, Ruang Fase, Fosil, Detektif Kimia, Orbital 3D, or Monopoly 3D Board) automatically triggers the GPU Performance Guard so the background dims subtly and throttles its simulation cadence while keeping the foreground 3D viewport fluid at 60 FPS.
4. **Physics Lab Exploration**:
   - Switching to **Physics Lab** shifts the adaptive fluid to Electric Blue + Amber/Orange and opens the module hub with **Aerodynamics & Wind Tunnel** selected by default.
   - Users can adjust **Airspeed (m/s)**, **Angle of Attack (°)**, **NACA Airfoil Profile**, and **Flow Smoke / Pressure Heatmap** overlays on the live 2D canvas, switch to the **3D Wind Tunnel** preview tab, or inspect the roadmap specification cards for **Optics & Laser Bench**, **Gravity & Spacetime 3D**, **Wave Tank & Doppler**, and **Electromagnetism & Lorentz**.

### Visual Identity & Theme

- **Aesthetic Direction**: Calibrated scientific observatory meets translucent dark glass—high-legibility technical surfaces floating above a continuous, smoothly drifting Navier-Stokes fluid atmosphere.
- **Color Palette & Mood (60-30-10 Budget)**:
  - *60% Dominant Canvas*: Deep space obsidian (`#04050A` / `--space-black`) animated by the persistent WebGL fluid and starfield layer.
  - *30% Translucent Structural Surfaces*: Frosted dark glass panels (`bg-slate-950/60 backdrop-blur-md` with crisp 1px `border-white/12` hairlines) for navigation, Bento cards, Periodic Table containers, and Physics Lab decks—carefully omitting heavy CSS blur directly over active Three.js canvases so WebGL stays responsive.
  - *10% Calibrated Discipline Accents*:
    - Home Hub (`Auto`): Deep Indigo (`#312E81`) + Cyan (`#06B6D4`) + Violet (`#7C3AED`).
    - Chemistry Lab (`Auto`): Live SPU element/category color mapping.
    - Physics Lab (`Auto`): Electric Blue (`#2563EB`) + Amber/Orange (`#F59E0B`).
    - Monopoly Mode (`Auto`): Royal Blue (`#1D4ED8`) + Warm Gold (`#EAB308`).
- **Typography & Hierarchy**: Preserves the app's intentional **Outfit** (display headlines with `text-wrap: balance`), **Plus Jakarta Sans** (body prose), and **JetBrains Mono** (`tabular-nums` for telemetry readouts, aerodynamic coefficients, and element numbers). Static metadata uses clean unboxed typography with `·` separators rather than cluttered pill badges, while functional quick-launch actions and navigation switches remain crisp single-line interactive buttons (`whitespace-nowrap shrink-0`).
- **Interactive Feedback & Motion**: Smooth RGB color interpolation inside the fluid engine (never resetting or clearing the canvas on theme or tab switch), subtle `150ms–200ms` hover border/elevation transitions using compositor-only properties (`transform`, `opacity`), keyboard-navigable global search results, and full `prefers-reduced-motion` support.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Smooth Multi-Band Color Lerping in the Existing Fluid Engine**:
  - *Chosen Approach*: Upgrade the existing Navier-Stokes WebGL fluid layer to accept a structured 3-band target palette (`primary`, `depth`, `highlight`) plus a `gpuThrottle` flag, continuously lerping active dye injection colors and shader glow gain in the animation loop without unmounting or resetting FBOs.
  - *Why*: Guarantees zero flicker on tab transitions, preserves smooth organic dye blending when hovering/selecting Periodic Table elements, and maintains backward compatibility with existing palette helper functions and unit tests.
  - *Alternatives Considered*: Re-initializing the WebGL canvas per tab or overlaying CSS gradient divs—rejected because re-initialization causes black flashes and CSS overlays break the organic liquid advection look.

- **Decision 2 — Centralized Deep-Link Navigation & Top-Level Workspace Routing**:
  - *Chosen Approach*: Elevate top-level navigation (`home` | `chemistry` | `physics` | `monopoly`) plus a typed `LaunchTarget` intent (element ID, compound query, chemistry lab modal ID, or physics module ID) to the application root, while keeping Monopoly match state and saved session hooks seamlessly intact.
  - *Why*: Lets the floating top navbar, HomeScreen Bento cards, Quick-Launch strip, and Global Search all route through one single, deterministic state machine with zero duplicate navigation bars.
  - *Alternatives Considered*: Keeping Chemistry Lab nested strictly inside the Monopoly workspace header—rejected because Physics Lab and Chemistry Lab are now first-class peer disciplines alongside Monopoly.

- **Decision 3 — Interactive 2D Airfoil Canvas + Structured 3D Preview in Physics Lab**:
  - *Chosen Approach*: Implement a real-time 2D potential-flow / vortex-panel inspired airfoil streamline simulator (NACA 0012, 2412, 4415 profiles, angle-of-attack stall physics, animated tracer particles, and live $C_L$ / $C_D$ / $L/D$ gauges) alongside a dedicated 3D Wind Tunnel preview stage and structured upcoming module cards.
  - *Why*: Delivers immediate scientific hands-on value inside Physics Lab right away while keeping the architecture modular for expanding full 3D Wind Tunnel and the 4 additional physics modules in subsequent iterations.
  - *Alternatives Considered*: Empty "Coming Soon" placeholder boxes only—rejected because functional interactivity makes the new Physics Lab tab genuinely rewarding on first visit.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                           Application Root Shell                           │
│  State: activeTab ('home'|'chemistry'|'physics'|'monopoly')                │
│         fluidThemeMode ('auto'|presetId) · activeSpuCategory               │
│         gpuGuardActive (boolean) · pendingLaunchIntent                     │
├────────────────────────────────────────────────────────────────────────────┤
│ [Layer z-0, Fixed, Never Unmounts]                                         │
│   Persistent WebGL Fluid + Starfield Engine                                │
│   • Smooth RGB Palette Lerp (Auto Discipline / SPU Category / 6 Presets)   │
│   • GPU Performance Guard (dimmed glowGain + throttled ~20 FPS cadence)    │
├────────────────────────────────────────────────────────────────────────────┤
│ [Layer z-30, Floating Top Bar]                                             │
│   Global Floating Glass Pill Navbar                                        │
│   [Brand: Nexus Science Lab 3D]  [Home | Chemistry | Physics | Monopoly]   │
│   [Fluid Palette Popover] [Sound] [AI/Settings] [Admin Console]            │
├────────────────────────────────────────────────────────────────────────────┤
│ [Layer z-10, Active Translucent Glass Workspace]                           │
│                                                                            │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌──────────────────┐  │
│  │   Home Science Hub   │  │    Chemistry Lab     │  │   Physics Lab    │  │
│  │  • Hero + Smart      │  │  • 118-Element SPU   │  │  • Module Tabs   │  │
│  │    Global Search     │  │  • Category/Element  │  │  • 2D Airfoil    │  │
│  │  • 3 Bento Portal    │  │    → Fluid Sync      │  │    Wind Tunnel   │  │
│  │    Cards             │  │  • 75 Compounds,     │  │  • 3D Tunnel     │  │
│  │  • 5 Quick-Launch    │  │    Reactions,        │  │    Preview Shell │  │
│  │    Flagship Actions  │  │    Nuclear, Titrasi, │  │  • 4 Upcoming    │  │
│  │                      │  │    Detektif, Fase,   │  │    Physics Cards │  │
│  └──────────┬───────────┘  │    Fosil Modals      │  └──────────────────┘  │
│             │              └──────────┬───────────┘                        │
│             │                         │                                    │
│  ┌──────────┴─────────────────────────┴─────────────────────────────────┐  │
│  │                    Periodic Monopoly Workspace                       │  │
│  │  • 3D Board Scene (triggers GPU Guard) · Turn Engine · IndexedDB     │  │
│  │  • Shared Sound, AI Settings & Admin Console Modals                  │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **Fluid Theme Configuration**:
  - `FluidThemeId`: `'auto' | 'cosmic-cyan' | 'nebula-violet' | 'emerald-lab' | 'solar-amber' | 'crimson-plasma' | 'midnight-gold'`.
  - Each manual preset and each auto-adaptive context (`home`, `physics`, `monopoly`, and every SPU element category ID) maps to a calibrated 3-band RGB tuple (`primary`, `depth`, `highlight`) plus a swatch hex for the popover UI.
  - Selected `FluidThemeId` persists in `localStorage` under a dedicated key (`nexus_fluid_theme_v1`) so user preference survives page reloads.
- **Global Search Index**:
  - Unified in-memory searchable catalog combining:
    1. All **118 Chemical Elements** (symbol, Indonesian & English name, atomic number, category) → opens Chemistry Lab focused on that element.
    2. Key **Compounds** (e.g., `NaCl`, `H2O`, `CO2`, `H2SO4`, `C2H5OH`, `NH3`, `CH4`, `CuSO4`) → opens Chemistry Lab on the Compounds tab filtered to that formula.
    3. **Flagship Chemistry Labs** (`Tokamak / Fusi Nuklir`, `PLTN Simulator`, `Titrasi Asam-Basa 3D`, `Detektif Kimia`, `Ruang Fase Ekstrem`, `Lab Waktu Paruh & Fosil`, `Reaksi Kimia Sehari-hari`, `Uji Nyala Api`, `Spektrum Atom`) → opens Chemistry Lab and immediately launches the matching interactive modal/sub-tab.
    4. **Physics Lab Modules** (`Wind Tunnel 2D/3D`, `Optics & Laser Bench`, `Gravity & Spacetime 3D`, `Wave Tank & Doppler`, `Electromagnetism & Lorentz`) → opens Physics Lab focused on that module.
    5. **Periodic Monopoly** (`Mode Klasik`, `Mode AI`, `Lanjutkan Permainan`) → enters Monopoly mode.
- **GPU Performance Guard State**:
  - Driven deterministically by active workspace & active 3D modal flags (`activeTab === 'monopoly'`, active 3D modals inside Chemistry Lab such as Nuclear 3D, Titrasi 3D, Ruang Fase, Fosil, Detektif Kimia, or 3D Orbital tab, or Physics 3D preview mode).
  - When enabled, the fluid canvas smoothly lowers its `glowGain` (~58% intensity) and caps simulation updates to ~20 FPS (`50ms` frame interval) so GPU bandwidth stays reserved for Three.js WebGL scenes.

### Interactive Component & State Mapping

- **Global Floating Navbar**:
  - Clicking `Home`, `Chemistry Lab`, `Physics Lab`, or `Monopoly` updates `activeTab` without unmounting the root fluid canvas.
  - Clicking the **Fluid Color Palette** button toggles an accessible popover (`Escape` / outside-click dismissal) showing `Auto (Adaptif)` + 6 color presets with live swatches and an active indicator.
  - Clicking **Sound** toggles `soundManager` mute state globally; clicking **Settings** or **Admin** opens the real AI Settings or Admin Console modal from anywhere in the hub.
- **HomeScreen Smart Search & Portal Cards**:
  - Typing queries the unified search index and renders grouped, keyboard-navigable results; selecting an item dispatches `onNavigate(tab, launchIntent)`.
  - Clicking any of the 3 Bento Portal Cards or 5 Quick-Launch actions dispatches the corresponding deep-link intent immediately.
- **Chemistry Lab Integration**:
  - Syncs `selectedElement.category` and `selectedCategoryFilter` up to the root adaptive fluid theme controller.
  - Consumes incoming `launchIntent` (e.g., open `NuclearLabModal` on the `pltn` or `fusion` tab, open `TitrationLab3D`, `MysterySubstanceLab`, `PhaseChamberLab`, `RadiometricDatingLab`, select an element, or open Compounds filtered to `NaCl`) and reports active 3D modal visibility back up to trigger the GPU Performance Guard.
- **Physics Lab Hub**:
  - Manages `activeModuleId` (`wind-tunnel` | `optics` | `gravity` | `waves` | `electromagnetism`) and `windTunnelMode` (`2d` | `3d`).
  - The 2D Wind Tunnel canvas binds real-time sliders (`airspeedMs`, `angleOfAttackDeg`), airfoil geometry preset buttons (`NACA 0012`, `NACA 2412`, `NACA 4415`), play/pause/reset controls, and live aerodynamic calculations ($C_L$, $C_D$, $L/D$, Reynolds approximation, and stall detection above ~15° AoA).
  - Switching to the 3D preview tab or selecting any of the 4 upcoming physics module cards renders rich interactive specification decks with equations, planned controls, and one-click return to the live 2D Wind Tunnel.
