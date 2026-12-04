# Swarm Factory — Native Swarm-Powered Architecture

Swarm Factory is a self-contained, browser-native computational laboratory where a native swarm system dissects source code and technical literature, distills executable primitives, assembles and evolves new swarms to solve measurable problems, validates them empirically in a live Testing Arena, and exports independently executable bundles that reproduce their behavior on reimport—operating 100% offline with zero mandatory LLMs, API keys, or backend servers.

## User Review & Critical Decisions

> [!IMPORTANT]
> The architecture has been completely revised around your **Native Intelligence Requirement**. Every mandatory external LLM (`@google/genai`, Gemini API), server-side synthesis route, Express backend, API key, and GPU requirement has been removed. Please review this revised blueprint before we begin implementation.

- **Confirmed Decision 1 — Native Swarm Intelligence Core (Zero Mandatory LLMs)**: Dissection, symbolic knowledge extraction, problem-to-swarm assembly, selection, dual memory, and regeneration are executed natively in browser JavaScript and Web Workers using the 64 transitional primitives, 5 recursive dimensions, Tzolk’in $13 \times 20$ cyclic scheduling, 3–2–1 hexagram registers, and Dual-Swarm (GA Genotype + PSO Phenotype) optimization. External or local models remain strictly optional plug-ins, never prerequisites.
- **Confirmed Decision 2 — Strict Separation of Dimensions vs. Implementation Paradigms**: The **Five Recursive Dimensions** (`Movement`, `Evolution`, `Being`, `Design`, and emergent `Space`) form the universal computational substrate, completely orthogonal to the **Five Implementation Paradigms** (`Pure JavaScript`, `Python`, `Neural Architecture`, `State-Space Model`, `Semantic Spacetime`). Neural learning is strictly optional; all core capabilities operate without neural training.
- **Confirmed Decision 3 — Honest Provenance, Epistemic Tiers & Cross-Paradigm Equivalence**: Extracted knowledge, inferred relationships, synthesized candidates, and experimentally validated implementations are tracked as distinct epistemic tiers. A JavaScript approximation of Python code is never labeled equivalent unless verified by a recorded differential test harness.
- **Confirmed Decision 4 — Offline-First Browser Runtime & Optional Google Drive**: Primary persistence and compute use IndexedDB, Web Workers, and deterministic seeded kernels (passing all 10 acceptance criteria with internet access disabled). Google Drive (`drive.readonly` + `drive.file`, client-side auth with in-memory token caching) is strictly an optional import source and sync destination.
- **Confirmed Decision 5 — Responsive Desktop + Mobile Interface (Zero Iframes)**: Full desktop engineering workbench (`1440px` baseline) that adapts cleanly to mobile touchscreens (`375px–430px`, $\ge 44\text{px}$ hitboxes, thumb-zone navigation) without using any `<iframe>` elements anywhere in the app or exported artifacts.

---

## 1. Overview & Core Concept

- **What It Does**: Swarm Factory is a **swarm-powered factory that manufactures swarms**:
  1. **Universal 64-Primitive Basis & 5 Recursive Dimensions**: Ships with the complete 64 transitional primitives indexed by 6-bit hexagram registers (`000000`–`111111`), implementing all five recursive dimensions (`Movement`, `Evolution`, `Being`, `Design`, `Space`) recursively inside every dimension ($5 \times 5$ operational matrix), where `Space` emerges dynamically from the interaction of the four contributing dimensional fields rather than being a hardcoded grid.
  2. **Native Dissector**: Parses local or Drive JavaScript, Python, and JSON source files into real ASTs, dependency/call graphs, mathematical pattern detectors, typed interface signatures, and sandboxed JS execution traces—extracting reusable executable behaviors while preserving original source blobs and SHA-256 provenance.
  3. **Native Knowledge Forge**: Extracts equations, definitions, constraints, and algorithmic rules from technical documents into the Semantic State-Space & Spacetime graph; uses symbolic grammars, constraint solving, and the factory's Dual-Swarm (GA+PSO) search to synthesize and experimentally validate candidate primitives under strict epistemic provenance labels.
  4. **Piece Gallery & Model Maker**: Browse, search, filter, inspect, test, and fork all 64 canonical primitives, built-in collectible swarm algorithms (PSO, GA, ACO/Stigmergy, Boids, Kuramoto/Firefly Sync, Differential Evolution, Physarum Transport, Gossip Consensus), and dissected/forged pieces. Optionally configure lightweight neural/quantized models (MLP, quantized 4-bit/8-bit/ternary weights, reservoir/SSM layers) in the Model Maker without requiring neural training for core operation.
  5. **Visual Composer & Native Problem Architect**: Wire primitives manually on a touch-and-mouse node-graph canvas, OR enter a structured problem specification (objectives, constraints, typed I/O, measurable success thresholds) and watch the factory's own Dual-Swarm (GA Genotype + PSO Phenotype) discover compatible primitives via semantic/typed relations and 3–2–1 hierarchical indexing, execute candidates, evaluate empirical results, and regenerate until criteria are satisfied.
  6. **Live Testing Arena & Benchmark Runner**: Inspect real, unfabricated swarm dynamics in both a 2D emergent Spatial Arena (showing the four dimensional fields, emergent Space metric, hexagram registers, Tzolk’in phase cycle, and per-agent state vectors) and a deterministic Task Benchmark Runner that evaluates results against explicit success criteria and supports one-click regeneration.
  7. **Self-Contained Export & Deterministic Reimport**: Package any swarm—complete with executable kernel, primitive definitions, dependencies, parameters, topology, dual memory state, provenance ledger, and deterministic PRNG seed—into standalone HTML/JS, Python `.py`, embeddable Web Component (no iframes), or `.swarm.json` bundles, and reimport them to reproduce identical behavior.
- **Target Audience / Persona**: Systems researchers, emergent-computation builders, and engineers assembling heterogeneous JS, Python, neural, state-space, and theoretical swarm components who require inspectable, reproducible, offline-capable computation rather than black-box LLM wrappers.
- **Key Value**: Proves and operationalizes a genuine native swarm computational architecture—where the same 64-primitive, 5-dimensional, Tzolk’in-scheduled, Dual-Swarm engine both *runs* your swarms and *builds* new swarms from your files and literature.

---

## 2. User Experience & Visual Design

### Key User Flows (Aligned to the 10 Offline Acceptance Criteria)

1. **Zero-State Entry (100% Offline Ready)**:
   - Opens directly into the Swarm Factory workbench backed by IndexedDB, pre-initialized with the 64 transitional hexagram primitives, the $5 \times 5$ recursive dimensional engine, real executable swarm algorithms (PSO, GA, ACO, Boids, Kuramoto, Physarum, DE, Consensus), and starter swarm blueprints—ready to execute immediately with no sign-in or network connection.
2. **Import & Native Dissection Flow (Criteria 1–3)**:
   - In **Ingest & Forge**, drop local `.js`, `.py`, `.json`, `.md`, or `.txt` files (or optionally pick files from Google Drive when connected).
   - Run **Native Dissector**: inspect the parsed AST tree, call/dependency graph, detected mathematical update rules, inferred typed ports, and sandboxed JS execution traces.
   - Commit selected extracted primitives to IndexedDB with full source-original preservation, byte/line span references, and SHA-256 provenance.
3. **Knowledge Forge Epistemic Pipeline**:
   - Ingest technical notes, equations, or algorithm specs → view extracted formulas/constraints projected into the **Semantic State-Space & Spacetime** graph.
   - Run **Symbolic & Dual-Swarm Synthesis** in a Web Worker to construct candidate primitive compositions, then run the **Sandbox Validation Gate** to promote passing candidates from `Synthesized Candidate` to `Experimentally Validated` (keeping unverified outputs clearly marked).
4. **Visual Composition & Native Problem Architect Flow (Criteria 4–5)**:
   - In **Composer**, place primitives from the **Gallery** (filtered by Dimension, Paradigm, Epistemic Tier, or 3–2–1 Resolution) onto the node-graph canvas and wire typed ports.
   - Or open **Problem Architect**, define structured goals, constraints, required capabilities, and numeric success criteria (with guided DSL parsing for text input that explicitly highlights any unparsed clauses), and run the factory's **Dual-Swarm Architect (GA Genotype + PSO Phenotype)** to compose, test, and select high-performing swarm configurations automatically.
5. **Live Execution, Empirical Evaluation & Regeneration Flow (Criteria 6–8)**:
   - Switch to **Testing Arena** → run the assembled swarm deterministically using a visible PRNG seed.
   - Inspect live agent trajectories, emergent `Space` field gradients, individual 6-bit hexagram registers, Tzolk’in $(13 \times 20)$ cycle coordinates, dual-memory occupancy (Working vs. Structural Vault), and empirical evaluation against defined success criteria.
   - Trigger **Regenerate / Evolve** (GA crossover/mutation + PSO parameter tuning + dual-memory reseeding) or manually edit node parameters/wiring and compare empirical before/after run logs.
6. **Self-Contained Export & Deterministic Reimport Verification (Criteria 9–10)**:
   - Open **Deploy & Export** → inspect the complete dependency manifest and provenance tree, then download a standalone runnable HTML/JS file, executable Python script, no-iframe Web Component, or `.swarm.json` bundle (or optionally save to Google Drive after explicit modal confirmation).
   - Use **Reimport & Verify** in the Deploy workspace to load an exported `.swarm.json` bundle back into the factory, execute it under the same seed and benchmark conditions, and verify bit-exact / tolerance-matched behavioral reproduction with a transparent diff report.

### Visual Identity & Theme

- **Aesthetic Direction**: Dark precision cybernetics & scientific instrumentation studio—crisp, empirical, high-contrast, free of decorative sci-fi clutter or fabricated cockpit metrics.
- **Color Palette & Mood (60-30-10 Discipline)**:
  - **60% Primary Canvas (`--background`)**: Deep obsidian (`#080B11`) across the workspace and simulation viewport.
  - **30% Structural Surfaces (`--surface`, `--border`)**: Flat calibrated panels (`#101520` and `#161D2C`) separated by 1px hairline borders (`#222D40`), single-elevation depth (never nesting cards inside cards).
  - **10% Precision Accents (`--primary`, `--accent`)**: Calibrated phosphor cyan (`#06B6D4`) for primary actions, active signal wires, and genotype/phenotype trajectories; telemetry amber (`#F59E0B`) for mutation, epistemic caution (`Synthesized Candidate` / `Unverified Approximation`), and phase resonance; semantic emerald (`#10B981`) and crimson (`#EF4444`) strictly paired with explicit text labels for empirical pass/fail validation states.
- **Typography & Hierarchy (2+1 Font Rule)**:
  - **Display & Workspace Headings**: `Outfit` (600–700 weight, `text-wrap: balance`, subtle `+0.01em` optical compensation on dark backgrounds).
  - **UI Body & Controls**: `Plus Jakarta Sans` (400 and 600 weights, 13px–15px scannable hierarchy).
  - **Hexagram Registers, Tzolk’in Coordinates, ASTs, Equations & Empirical Telemetry**: `JetBrains Mono` with `font-variant-numeric: tabular-nums` enforced across all metrics, bitmasks, seeds, and tables.
- **Component Styling, Responsive Layout & Anti-Slop Discipline**:
  - **Top Bar Contract (Desktop)**: Single-row, 3-zone header (`gap-8`): single-line wordmark (`Swarm Factory`) on the left, 5 concise single-line navigation tabs (`Gallery`, `Composer`, `Forge`, `Arena`, `Deploy`) in the center, and 1 primary action (`Optional Drive` / Drive Sync status) on the right.
  - **Responsive Mobile Adaptation (Zero Iframes)**: Below `768px`, the top bar condenses to a compact `52px` header and the 5 workspace tabs anchor to a thumb-zone bottom bar (`h-14`, keeping total fixed chrome $\le 15\%$ of viewport height) with $\ge 44 \times 44\text{px}$ interactive hitboxes and slide-up inspector sheets.
  - **Zero-Pill & Zero-Fabrication Discipline**: All metadata (dimension, paradigm, 6-bit register, epistemic tier, equivalence status, provenance hash) renders as unboxed inline text separated by `·`; interactive filter selectors use clean segmented `<button>` tabs; button copy uses plain engineering verbs (`Parse Source`, `Run Benchmark`, `Evolve Swarm`, `Export Bundle`, `Reimport & Verify`); zero fake scores, zero pulsing decorative dots, zero thick left accent borders, and zero simulated telemetry.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Pure Browser-Native Compute via Web Workers + Deterministic Seeded PRNG**
  - *Chosen Approach*: Move heavy computation (Dual-Swarm GA+PSO evolution, AST parsing, symbolic Knowledge Forge synthesis, and multi-tick Arena benchmarks) into dedicated Web Workers using a deterministic Mulberry32/SplitMix32 PRNG seeded per run.
  - *Why*: Guarantees smooth 60 FPS UI responsiveness on both desktop and mobile, eliminates any backend/API/network dependency, and makes Criteria 9 & 10 (export and deterministic behavioral reproduction on reimport) mathematically verifiable.
  - *Alternatives Considered*: Server-side Express execution or main-thread-only execution (rejected—server breaks offline criteria; main-thread stalls UI during multi-generation GA+PSO synthesis).

- **Decision 2 — Real AST Parsing (JS & Python) Without LLM Guessing**
  - *Chosen Approach*: Bundle a real lightweight JavaScript parser (`acorn`) for exact JS/ES AST, scope, call-graph, and expression extraction, paired with a dedicated deterministic Python lexical/block/AST parser (handling `def`, `class`, decorators, imports, assignments, loops, comprehensions, and mathematical expressions) plus sandboxed `Function` execution tracing for JS primitives.
  - *Why*: Produces faithful, deterministic decomposition with exact source spans, real dependency graphs, and verifiable JS runtime traces completely offline.
  - *Alternatives Considered*: Regex-only chunk splitting (rejected—violates real structural decomposition) or LLM summarization (prohibited by Native Intelligence Requirement).

- **Decision 3 — Strict Cross-Paradigm Equivalence Discipline**
  - *Chosen Approach*: Represent `Pure JS`, `Python`, `Neural`, `State-Space`, and `Semantic Spacetime` as interoperable paradigms with explicit runtime adapters and an `equivalenceStatus` ledger (`native-js`, `python-source`, `js-approximation-unverified`, `equivalence-verified`). Pure JS, State-Space, Semantic Spacetime, and lightweight Neural kernels execute natively in browser; Python primitives preserve exact Python source for `.py` export, run structural/symbolic checks in-app, and allow users to attach or test a JS runtime mirror that stays clearly labeled `Unverified Approximation` until passing differential test vectors.
  - *Why*: Maintains complete scientific honesty—never misrepresenting a JS approximation of Python as verified equivalence—while keeping startup fast and offline-ready without multi-hundred-MB WASM downloads.

- **Decision 4 — IndexedDB Primary Store + Optional Client-Side Google Drive Sync**
  - *Chosen Approach*: Store all originals, extracted primitives, 64 canonical operators, semantic spacetime graphs, dual-memory vaults, swarms, and benchmark logs in IndexedDB (with automatic schema initialization and seed hydration). Google Drive uses Firebase Auth client-side sign-in (`drive.readonly` + `drive.file`, strictly in-memory token, modal confirmation before any Drive write) purely as an optional file source and backup destination.
  - *Why*: Ensures 100% offline operation and mobile/desktop portability while preserving seamless access to the user's Drive files when online.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                 SWARM FACTORY (Offline-First React SPA — No Iframes)         │
├──────────────────────────────────────────────────────────────────────────────┤
│  Desktop Top Bar / Mobile Thumb Bar: Gallery · Composer · Forge · Arena · Deploy │
├───────────────────────────┬──────────────────────────────────────────────────┤
│  Browser Persistence      │        Native Computational Kernel               │
│  (IndexedDB + Seed Store) │        (Deterministic Engine + Web Workers)      │
│  • sourceOriginals[]      │  ┌────────────────────────────────────────────┐  │
│  • primitives64[] + user[]│  │ 1. Universal 64 Transitional Primitives    │  │
│  • recursiveDimMatrix[5×5]│  │    • 6-bit Hexagram Registers (000000–111111)│
│  • semanticSpacetimeGraph │  │    • 3–2–1 Mixed-Resolution Strata         │  │
│  • dualMemory (Fast+Vault)│  │    • XOR / Complement Transition Algebra   │  │
│  • swarms[] & modelSpecs[]│  ├────────────────────────────────────────────┤  │
│  • benchmarkRunLogs[]     │  │ 2. Five Recursive Dimensions (5 × 5)       │  │
│                           │  │    • Movement, Evolution, Being, Design    │  │
│  Optional Cloud Sync      │  │    • Emergent Space = Φ(M, E, B, D)        │  │
│  (Strictly Non-Mandatory) │  ├────────────────────────────────────────────┤  │
│  ┌─────────────────────┐  │  │ 3. Tzolk'in 13×20 Cyclic Engine (260-Step) │  │
│  │ Google Drive API v3 │  │  │    • 13-Tone Modulation × 20-Glyph Ops     │  │
│  │ (Client-Side OAuth, │  │  │    • Native-Scale Hierarchical Arithmetic  │  │
│  │  In-Memory Token,   │  │  ├────────────────────────────────────────────┤  │
│  │  Confirm on Write)  │  │  │ 4. Dual-Swarm Optimizer & Core Algorithms  │  │
│  └─────────────────────┘  │  │    • Genotype GA + Phenotype PSO           │  │
│                           │  │    • ACO, Boids, Kuramoto, DE, Physarum,   │  │
│                           │  │      Gossip Consensus                      │  │
│                           │  │    • Activation · Selection · Dual Memory  │  │
│                           │  │      · Regeneration                        │  │
│                           │  └────────────────────────────────────────────┘  │
├───────────────────────────┴──────────────────────────────────────────────────┤
│  Interactive Workspaces (Zero-LLM Native Pipelines)                          │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────────┐ ┌─────────────────┐  │
│  │ Gallery &    │ │ Visual Node  │ │ Native Dissector │ │ Testing Arena & │  │
│  │ Model Maker  │ │ Composer &   │ │ (Acorn JS AST +  │ │ Deploy/Reimport │  │
│  │ (64 + User   │ │ Problem      │ │  Python Parser)  │ │ (Spatial 2D +   │  │
│  │  Primitives, │ │ Architect    │ │ & Knowledge Forge│ │  Benchmarks +   │  │
│  │  Optional NN)│ │ (GA+PSO Auto)│ │ (Epistemic Tiers)│ │  Diff Verifier) │  │
│  └──────────────┘ └──────────────┘ └──────────────────┘ └─────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **HexagramRegister & 3–2–1 Resolution Config**: 6-bit integer (`0..63`), decomposed into `[macro3 (bits 5..3), meso2 (bits 2..1), micro1 (bit 0)]` plus lower/upper trigrams and XOR delta masks for transitional routing across the 64-primitive lattice.
- **RecursiveDimensionSpec**: Enum of the 5 dimensions (`movement`, `evolution`, `being`, `design`, `space`) paired with a $5 \times 5$ matrix of executable dimensional operators where each of the 4 contributing fields (`Movement`, `Evolution`, `Being`, `Design`) updates field potentials and emits a coupling tensor from which `Space` (metric curvature, locality radius, connectivity topology) emerges each tick.
- **TzolkinPhaseState**: `{ tone: 1..13, glyph: 0..19, cycleIndex: 0..259, epoch: number }` governing resonance weighting, hierarchical base-20/base-13 arithmetic scaling, and activation gating.
- **PrimitiveQuality**: `{ id, hexCode (0..63), name, primaryDimension, subDimension, paradigm ('pure-js'|'python'|'neural'|'state-space'|'semantic-spacetime'), epistemicTier ('extracted-knowledge'|'inferred-relationship'|'synthesized-candidate'|'experimentally-validated'), equivalenceStatus, inputPorts[], outputPorts[], paramsSchema[], jsKernel, pythonSource, mathSpec, provenance { sourceId, sha256, lineRange, extractedAt, method } }`.
- **SemanticSpacetimeGraph**: `{ nodes: SemanticEntity[], edges: CausalSemanticEdge[] }` storing concept embeddings, equations, constraints, typed relations (`transforms`, `constrains`, `requires`, `emerges-from`, `inverts`, `causal-precedes`), and causal ordering timestamps.
- **DualMemoryStore**: `{ workingBuffer: EpisodicTrace[] (fast ring memory), structuralVault: ValidatedGenotype[] (slow consolidated memory), stigmergicField: Float32Array }` supporting native activation, consolidation, and regeneration.
- **SwarmBlueprint (Portable Package)**: `{ schemaVersion, id, name, seed, problemSpec, topology, populationSize, resolution321, tzolkinConfig, dimensionalWeights, nodes[], edges[], dependencies (full embedded PrimitiveQuality definitions), optionalModelProfile, dualMemoryConfig, provenanceLedger[], lastVerification }`.

### Interactive Component & State Mapping

- **Piece Gallery & Model Maker**:
  - Filter cleanly across **64 Canonical Primitives**, **Collected Swarm Algorithms**, **Dissected User Primitives**, and **Forged Qualities** by Dimension, Paradigm, Epistemic Tier, or 3–2–1 resolution bit-pattern.
  - Interactive 64-Hexagram Matrix Explorer lets you click any 6-bit cell to inspect its bitmask, XOR neighbors, dimensional operator, executable JS/Python code, provenance, and run an isolated single-primitive unit probe.
  - Optional **Model Maker** configures neural/quantized blocks (MLP, quantized INT8/INT4/1.58-bit weights, discrete SSM matrices) as optional pluggable primitives without requiring neural training for swarm execution.
- **Native Dissector & Knowledge Forge**:
  - *Dissector Tab*: Local file drop / paste / optional Google Drive file fetch → Web Worker parses JS (`acorn` AST) or Python (structural block/expr parser) → renders interactive AST outline, dependency graph, extracted mathematical rules, typed port table, and live JS execution trace results → commit selected behaviors to IndexedDB with immutable source original + SHA-256 hash.
  - *Knowledge Forge Tab*: Ingest technical text/Markdown/equations → displays four separated epistemic columns (`Extracted Knowledge`, `Inferred Relationships`, `Synthesized Candidates`, `Experimentally Validated`) + interactive Semantic State-Space relation inspector → run native symbolic + Dual-Swarm (GA+PSO) candidate synthesizer → execute deterministic validation suite to verify and promote candidates.
- **Visual Swarm Composer & Native Problem Architect**:
  - *Node-Graph Canvas*: Drag/tap to place primitives, connect typed output→input ports (with live type compatibility validation), adjust per-node parameters, dimensional weights, 3–2–1 resolution, and Tzolk’in cycle settings in the Inspector.
  - *Problem Architect*: Structured problem form (Goal Metric, Constraints, Required Port Types, Success Criteria Thresholds, Evaluation Ticks, Optional Guided Text Parser that surfaces exact parsed rules vs. unparsed text) → launches the Dual-Swarm Architect Web Worker (GA evolves genotype topology/hexagrams + PSO tunes continuous phenotype parameters) → streams live real empirical generation fitness and loads the winning swarm directly onto the Composer canvas.
- **Live Testing Arena & Benchmark Runner**:
  - *Spatial 2D Emergent Arena*: Canvas renderer displaying agents, emergent `Space` metric contours derived from the 4 contributing dimensional fields, pheromone/semantic trails, interactive perturbation tools (*Add Target*, *Add Constraint Barrier*, *Inject Perturbation*, *Inspect Agent*), live Tzolk’in $(13 \times 20)$ phase dial, hexagram register readout, and Play/Pause/Step/Reset/Seed controls.
  - *Benchmark & Regeneration Panel*: Evaluates the swarm quantitatively against the active problem's defined success criteria, renders genuine SVG time-series plots (empirical fitness, constraint satisfaction, diversity, dual-memory consolidation, emergent space curvature), and provides one-click **Regenerate Swarm** (GA/PSO evolution + vault reseeding) with run-over-run comparison.
- **Deploy, Export & Reimport Verifier**:
  - Generates complete self-contained packages containing every primitive dependency, kernel, parameter, topology, memory config, seed, and provenance entry: **Standalone HTML/JS**, **Executable Python `.py`**, **No-Iframe Web Component**, and **Portable `.swarm.json`**.
  - Built-in **Reimport & Reproduction Harness**: Upload or paste any exported `.swarm.json`, isolate-import it into a clean execution context, run the identical seeded benchmark, and inspect an empirical reproduction report confirming matching final state, fitness trajectory, and dependency provenance.
  - Optional **Save to Google Drive** button (only when signed in) gated by an explicit confirmation dialog specifying exact Drive filename and write/overwrite intent.

### Key Sequences & Integrations

- **Offline End-to-End Verification Sequence**: Every step from local file import → AST dissection → IndexedDB storage → Knowledge Forge synthesis → Problem Architect Dual-Swarm composition → Testing Arena execution & empirical evaluation → Regeneration → Standalone export → Clean reimport reproduction executes 100% client-side in JavaScript + Web Workers + IndexedDB with zero network calls.
- **Optional Google Drive Flow**: Firebase Auth (`GoogleAuthProvider`) requests `drive.readonly` and `drive.file` only if the user clicks **Connect Google Drive**; access tokens stay strictly in memory (cleared on sign-out); Drive reads feed directly into the same Native Dissector/Forge pipeline, and Drive saves require explicit modal confirmation before writing.
