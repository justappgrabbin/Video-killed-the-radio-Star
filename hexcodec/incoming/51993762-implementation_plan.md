# Swarm Factory

Swarm Factory is a modular multi-paradigm swarm engineering studio where you ingest existing code, models, and books from Google Drive or local files, dissect them into reusable primitive qualities, synthesize entirely new behaviors, assemble custom or problem-targeted swarms visually, watch them learn and grow live in a Testing Arena, and export self-contained bundles to drop anywhere.

## User Review & Critical Decisions

> [!IMPORTANT]
> You proceeded with the recommended configuration. Below are the confirmed design and architecture defaults—let me know if you want to adjust any before we begin building.

- **Confirmed Decision 1 — Swarm Assembly Workbench**: Interactive visual node-graph canvas paired with a live parameter and code inspector so you can wire sensors, models, memory, and motion primitives visually while inspecting underlying Pure JS, Python, Neural, State-Space, or Semantic Spacetime logic.
- **Confirmed Decision 2 — Dual-Mode Testing Arena**: Combines an interactive 2D spatial simulation canvas (live moving agents, fields, perturbations, individual agent inspection) with a Task Benchmark Runner (feed concrete problems, watch convergence traces, and track real-time learning and generational growth curves).
- **Confirmed Decision 3 — Portable "Drop-Anywhere" Exports**: Supports four export targets out of the box—self-contained runnable HTML/JS bundle, executable Python swarm script, embeddable `<swarm-runtime>` web widget, and portable `.swarm.json` blueprints saved directly to your Google Drive.
- **Confirmed Decision 4 — Visual Aesthetic**: Dark precision robotics and cybernetics lab built on deep obsidian surfaces, hairline technical borders, calibrated phosphor cyan/amber telemetry accents, and tabular monospace readouts.
- **Google Drive Permission Scope**: Uses least-privilege scopes (`drive.readonly` to browse and ingest your existing scripts, weights, and books from Drive + `drive.file` to save your exported swarms and blueprints back to Drive without touching unrelated files). You will be prompted to confirm Google Drive access once execution starts.

---

## 1. Overview & Core Concept

- **What It Does**: Swarm Factory turns scattered scripts, neural experiments, notes, and books into a unified, composable swarm-building pipeline:
  1. **Ingest & Dissect**: Pull files from Google Drive or upload locally (JavaScript, Python, JSON/model specs, Markdown, text, books/excerpts) and automatically slice them into modular, parameterized **Primitive Pieces (Qualities)**.
  2. **Knowledge Forge (Book-to-Quality Synthesis)**: Feed books, papers, or technical concepts to distill brand-new qualities and mathematical rules that did not exist in your library—compiling them into executable kernels rather than just producing prose.
  3. **Piece Gallery**: Browse, filter, inspect, fork, and test a pre-stocked library of primitive qualities spanning **Pure JavaScript**, **Pure Python**, **Neural / Quantized Micro-Models**, **State-Space Models (SSM)**, and **Semantic State-Spacetime**.
  4. **Visual Composer & Problem Auto-Architect**: Drag and wire pieces onto a node-graph canvas to assemble any swarm manually—or enter a **Problem Statement** to have the Factory automatically synthesize missing primitives and assemble a dedicated swarm engineered to solve it.
  5. **Model Maker & Quantized Policy Studio**: Configure lightweight neural policies (tiny MLP, micro-attention / Tiny-Llama-style quantized 4-bit/8-bit weight profiles, or custom model-maker architectures) alongside non-LLM pure JS, pure Python, and continuous State-Space dynamics.
  6. **Live Testing Arena & Growth Lab**: Run the assembled swarm in real time, drop obstacles/targets/stimuli, monitor online learning (Hebbian adaptation, evolutionary selection, weight plasticity, state-space convergence), and benchmark it on custom tasks.
  7. **Save & Drop Anywhere**: Persist your library locally and to Google Drive, then download a drop-in runnable HTML/JS artifact, Python script, or embeddable widget.
- **Target Audience / Persona**: Independent AI/systems builders, creative technologists, and researchers who accumulate many experimental JS, Python, neural, and theoretical pieces across Drive and need one tactile lab to dissect, combine, evolve, test, and deploy them anywhere.
- **Key Value**: Bridges the gap between disconnected code snippets, conceptual reading, and working emergent systems—letting you see, mutate, test, and package any swarm in minutes without being locked into a single LLM runtime.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Zero-State Entry & Immediate Readiness**:
   - The app opens directly into the Swarm Factory workbench pre-populated with curated primitive qualities across all 5 paradigms (Pure JS, Pure Python, Neural/Quantized, State-Space, Semantic Spacetime) and 3 starter swarm blueprints (e.g., *Stigmergic Forager*, *State-Space Consensus Mesh*, *Semantic Attractor Explorer*) so you can run the Testing Arena immediately.
   - A clean Google Drive connection bar lets you sign in with Google at any time to browse and ingest your Drive files or save blueprints back to Drive.
2. **Ingest & Dissect Flow**:
   - Open **Ingest & Forge** → select files from your Google Drive browser (with folder navigation and search) or drop local `.js`, `.py`, `.json`, `.md`, `.txt` files.
   - Choose **Dissect into Pieces** (splits code/configs into modular gallery qualities) or **Distill Book / Concept** (reads theory/books and invents novel executable qualities with parameters, JS kernel, Python equivalent, and state-space/neural equations).
   - Review extracted pieces side-by-side and save them into your **Piece Gallery**.
3. **Assemble & Problem-Architect Flow**:
   - In the **Swarm Composer**, pick pieces from the left **Piece Gallery** drawer to place nodes on the visual graph canvas, connect output-to-input ports (e.g., *Perception → State-Space Recurrence → Quantized Policy → Locomotion → Stigmergy Bus*), and configure swarm population, topology, and learning rule in the right **Inspector**.
   - Alternatively, click **Solve a Problem**, describe the challenge and preferred movement/compute paradigm, and watch the Factory synthesize any needed new qualities and wire a complete swarm graph automatically.
4. **Live Testing Arena & Growth Observation Flow**:
   - Switch to **Testing Arena** with one click (preserving the live assembled graph).
   - Toggle between **Spatial 2D Arena** (watch agents flock, navigate semantic manifolds, exchange signals, mutate, and evolve across generations; click canvas to place targets, hazards, or semantic anchors; click any agent to inspect its live state vector and weights) and **Task Benchmark Runner** (submit a problem payload, execute multi-round swarm inference/optimization, view per-agent trace logs, and inspect live SVG fitness, entropy, and convergence charts).
5. **Save & Drop-Anywhere Export Flow**:
   - Open **Deploy & Export** to preview and download a self-contained single-file HTML/JS runner, an executable Python multi-agent script, an embeddable `<swarm-runtime>` script tag, or save the `.swarm.json` blueprint directly into Google Drive (with an explicit confirmation dialog before any Drive write or overwrite).

### Visual Identity & Theme

- **Aesthetic Direction**: Dark precision robotics and cybernetics laboratory—calm, authoritative, instrument-grade clarity with disciplined whitespace and zero decorative cyberpunk gimmicks.
- **Color Palette & Mood (60-30-10 Discipline)**:
  - **60% Primary Canvas (`--background`)**: Deep obsidian slate (`#080B11`) for the main workspace and simulation stage.
  - **30% Structural Surfaces (`--surface`, `--border`)**: Elevated flat lab panels (`#101520` and `#161D2C`) separated strictly by 1px hairline borders (`#222D40`), single-elevation depth (no nested cards within cards).
  - **10% Precision Accents (`--primary`, `--accent`)**: Calibrated phosphor cyan (`#06B6D4`) for primary actions, active signal wires, and spatial trajectories; telemetry amber (`#F59E0B`) for learning plasticity, anomalies, and growth spikes; semantic emerald (`#10B981`) and crimson (`#EF4444`) strictly paired with explicit text labels for live simulation states.
- **Typography & Hierarchy (2+1 Font Rule)**:
  - **Display & Navigation**: `Outfit` (600–700 weight, `text-wrap: balance`, subtle `+0.01em` dark-mode optical tracking).
  - **UI Body & Controls**: `Plus Jakarta Sans` (400 and 600 weights, crisp scannability at 13px–15px).
  - **Code, Parameters, Coordinates & Telemetry**: `JetBrains Mono` with `font-variant-numeric: tabular-nums` enforced on all tick counters, fitness scores, coordinates, quantization bit-widths, and chart axes.
- **Component Styling & Layout**:
  - **Top Bar Contract**: Single-row, 3-zone header separated by `gap-8`: single-line brand wordmark (`Swarm Factory`) on the left, 5 concise single-line workspace tabs (`Gallery`, `Composer`, `Ingest & Forge`, `Testing Arena`, `Deploy`) in the center, and 1 primary action (`Connect Drive` / signed-in Drive trigger) on the right.
  - **Asymmetric Workbench Architecture**: Full-width 1440px desktop-first split console—fixed-width left gallery/control column (`300px–340px`), expansive central canvas stage (`flex-1`), and contextual right inspector or bottom time-series telemetry tray (`220px–260px`) in the Arena.
  - **Zero-Pill & Anti-Slop Discipline**: Metadata (paradigm, source, bit-width, agent count) renders as quiet unboxed inline text separated by `·` rather than pill clusters; interactive filter controls use clean segmented `<button>` tabs; plain human button labels (`Run Swarm`, `Dissect File`, `Export HTML`, `Save to Drive`); no thick left accent bars, no fake status tickers, and no decorative pulsing dots.
- **Interactive Feedback & Motion**:
  - Crisp `150ms` compositor-only transitions (`transform`, `opacity`) on node selection, drawer reveals, and modal confirmations.
  - Crosshair cursor with live `(x, y)` coordinate HUD in the Spatial Arena.
  - Explicit empty states, skeleton loaders during Drive fetching and synthesis, inline error banners with recovery actions, and non-blocking toast confirmations for saves and exports.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Real Multi-Paradigm Execution Engine in the Browser + Portable Codegen**
  - *Chosen Approach*: Every primitive piece carries a structured mathematical/behavioral contract, tunable parameters, a live executable Pure JS tick kernel (running real neural forward/Hebbian updates, discrete $A/B/C$ State-Space recurrences, and Semantic State-Spacetime vector math at 60 FPS in the Arena), AND an equivalent Python implementation block for Python runtime exports.
  - *Why*: Pure Python or GGUF model weights cannot execute natively without multi-hundred-megabyte browser downloads. By providing a genuine real-time numeric/tensor/SSM/semantic engine in JS for live testing + lossless quantized weight simulation & full Python code export, the Testing Arena feels instantaneous while producing real runnable JS and Python artifacts.
  - *Alternatives Considered*: Loading full WebAssembly Pyodide + multi-GB LLM weights on startup (rejected due to slow startup latency and browser memory limits).

- **Decision 2 — Non-LLM First Execution, Server-Side Gemini Strictly as the Factory Synthesizer**
  - *Chosen Approach*: Assembled swarms run deterministically or adaptively using your chosen paradigm (Pure JS, Pure Python, tiny quantized Neural Net, State-Space, or Semantic Spacetime)—zero LLM calls required to run or export a swarm. Server-side Gemini (`gemini-4-hydrogen` via Express `/api/*` routes) powers the offline **Dissector**, **Book-to-Quality Forge**, and **Problem-to-Swarm Architect** that compile new pieces and graphs.
  - *Why*: Directly honors your preference that the swarms themselves do not need to be language models, while still reading books, dissecting messy Drive files, and inventing brand-new executable qualities reliably.
  - *Alternatives Considered*: Making every swarm agent an LLM prompt wrapper (rejected—slow, expensive, and misses the core goal of building pure JS, Python, neural, and state-space swarms).

- **Decision 3 — Client-Side Firebase Auth + Google Drive Sync + Local Persistence**
  - *Chosen Approach*: Store your Piece Gallery, custom Models, and saved Swarms locally in browser storage for instant zero-latency editing, and integrate Google Drive via client-side Firebase Auth (`GoogleAuthProvider` with in-memory token caching—never persisted to `localStorage`) to browse/ingest existing Drive files and save/sync `.swarm.json` blueprints directly into Drive.
  - *Why*: Matches preview environment security constraints (no server-side OAuth redirect flows), works immediately before sign-in, and gives seamless round-trip access to your existing Drive files with explicit user confirmation before any Drive write.
  - *Alternatives Considered*: Mandatory server-side database login gate before accessing the app (rejected—adds friction before you can test the factory).

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```
┌────────────────────────────────────────────────────────────────────────────┐
│                           SWARM FACTORY (React SPA)                        │
├────────────────────────────────────────────────────────────────────────────┤
│  Top Bar (3-Zone):  Swarm Factory  │  Gallery · Composer · Forge · Arena · Deploy  │  Drive Auth
├───────────────────┬────────────────────────────────────┬───────────────────┤
│  Global Store     │          Active Workspace          │   External / API  │
│  (Context +       │                                    │                   │
│   localStorage)   │  ┌──────────────────────────────┐  │  ┌─────────────┐  │
│                   │  │ 1. Piece Gallery             │  │  │ Google Auth │  │
│  • pieces[]       │  │    Filter · Search · Inspect │  │  │ (Firebase   │  │
│  • swarms[]       │  │    Create/Edit · Fork        │  │  │  In-Memory  │  │
│  • activeSwarmId  │  ├──────────────────────────────┤  │  │  Token)     │  │
│  • models[]       │  │ 2. Visual Swarm Composer     │  │  └──────┬──────┘  │
│  • arenaTelemetry │  │    Node-Graph Canvas + Wire  │  │         │         │
│                   │  │    Problem-to-Swarm Modal    │  │  ┌──────▼──────┐  │
│                   │  │    Model Maker / Quantizer   │  │  │ Google Drive│  │
│                   │  ├──────────────────────────────┤  │  │ API v3      │  │
│                   │  │ 3. Ingest & Knowledge Forge  │  │  │ (Browse,    │  │
│                   │  │    Drive Picker · File Drop  │  │  │  Download,  │  │
│                   │  │    Dissect & Book Distiller  │  │  │  Save w/    │  │
│                   │  ├──────────────────────────────┤  │  │  Confirm)   │  │
│                   │  │ 4. Live Testing Arena        │  │  └─────────────┘  │
│                   │  │    2D Spatial Engine (60fps) │  │                   │
│                   │  │    Task Benchmark Runner     │  │  ┌─────────────┐  │
│                   │  │    SVG Learning/Growth Chart │  │  │ Express API │  │
│                   │  ├──────────────────────────────┤  │  │ (/api/*)    │  │
│                   │  │ 5. Deploy & Drop-Anywhere    │  │  │  • dissect  │  │
│                   │  │    HTML/JS · Python · Widget │  │  │  • distill  │  │
│                   │  │    Drive Blueprint Sync      │  │  │  • architect│  │
│                   │  └──────────────────────────────┘  │  │ (Gemini 4   │  │
│                   │                                    │  │  Hydrogen)  │  │
└───────────────────┴────────────────────────────────────┴──┴─────────────┴──┘
```

### Data Model & State

- **PrimitivePiece (Quality)**: Unique ID, name, description, category (`sensor`, `motion`, `cognition`, `memory`, `communication`, `model`, `learning`), paradigm (`pure-js`, `pure-python`, `neural-quantized`, `state-space`, `semantic-spacetime`), origin (`builtin`, `drive-file`, `local-upload`, `book-distilled`, `problem-synthesized`), typed input/output ports, configurable numeric/enum parameter schema, executable JS step function string, equivalent Python code string, and optional mathematical spec (e.g., SSM matrices or quantization bits).
- **ModelProfile (Model Maker)**: ID, name, base architecture (`tiny-mlp`, `tiny-llama-micro`, `ssm-mamba-block`, `hebbian-reservoir`, `custom`), quantization (`fp16`, `int8`, `int4`, `ternary-1.58bit`), parameter budget, hidden dimensions, activation, and exportable weight manifest.
- **SwarmBlueprint**: ID, name, problem goal, paradigm mode, topology (`mesh`, `ring`, `hierarchical`, `stigmergic`), population size, learning strategy (`none`, `hebbian`, `evolutionary`, `online-gradient`), canvas nodes (positioned piece instances with per-node parameter overrides), directed edges (port-to-port signal wires), attached ModelProfile, and optional Drive file ID for syncing.
- **ArenaSessionState**: Running/paused flag, tick count, generation number, live agent array (position, velocity, energy, fitness, hidden SSM state vector, semantic concept vector, neural weights, lineage generation), interactive environment entities (targets, obstacles, pheromone/semantic field grid), benchmark task history, and rolling time-series telemetry (mean fitness, peak fitness, diversity, state entropy, plasticity delta).

### Interactive Component & State Mapping

- **Piece Gallery**: Live search input + paradigm/category segmented filters update displayed list immediately; clicking a piece opens the slide-over Code & Parameter Inspector with working *Add to Active Swarm*, *Duplicate/Edit*, and *Delete* handlers; *New Primitive* modal creates custom pieces directly.
- **Visual Swarm Composer**: Click-to-place or drag nodes on pan/zoom SVG+HTML graph canvas; click output port → input port to create/remove signal wires; selecting a node populates the right Inspector with real-time sliders/inputs and paradigm/model selectors; *Solve Problem* dialog posts the problem + current gallery catalog to the Express Architect route and loads the returned swarm graph + newly synthesized pieces straight onto the canvas.
- **Ingest & Knowledge Forge**: *Browse Google Drive* lists real files via Drive API v3 (`Authorization: Bearer <token>`) with folder navigation, search, and multi-select; *Local Upload / Paste* reads `.js`, `.py`, `.md`, `.txt`, `.json` files in browser; clicking *Dissect into Pieces* or *Distill Book Qualities* invokes `/api/dissect` or `/api/distill`, shows structured progress/error recovery, and lets you selectively commit generated pieces to the Gallery.
- **Live Testing Arena**:
  - *Spatial Mode*: Play/Pause/Step/Reset, speed multiplier, interactive tool palette (*Place Goal*, *Place Hazard*, *Drop Semantic Anchor*, *Inspect Agent*), live mutation/evolution trigger, and real-time SVG growth curves below the stage.
  - *Benchmark Mode*: Problem/payload editor, preset problem suites, *Run Swarm Benchmark* executes multi-round agent passes using the assembled nodes, displays per-agent trace output, consensus solution, and updates convergence telemetry.
- **Deploy & Export**: Live preview tabs for *Runnable HTML/JS*, *Python Script*, *Embeddable Widget*, and *Swarm JSON*, with one-click *Copy*, *Download File*, and *Save to Google Drive* (gated by a clear confirmation modal describing exact Drive filename and create/overwrite action).

### Key Sequences & Integrations

- **Server-Side Synthesis (`server.ts` + `@google/genai`)**: Express mounts Vite middleware in dev and exposes three structured JSON endpoints (`/api/dissect`, `/api/distill`, `/api/architect`) powered by `gemini-4-hydrogen` with strict `responseSchema` definitions so every extracted or invented quality includes valid ports, parameters, runnable JS kernel logic, and Python code. API errors propagate cleanly to the UI without silent fallbacks.
- **Client-Side Google Drive Integration**: Firebase Auth (`GoogleAuthProvider`) requests `drive.readonly` and `drive.file` scopes, caches the OAuth access token strictly in memory, clears on sign-out, fetches/exports Drive documents (including Google Docs exported as plain text and raw code/text blobs), and requires explicit modal confirmation before creating or updating any Drive file.
