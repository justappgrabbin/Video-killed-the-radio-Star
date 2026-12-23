# Synthia Interactive Video Engine — prototype 0.1

A local-first integration of the supplied ToonFlow Morph Drama and Prism Keys procedural visual keyboard. It is a **working desktop/browser prototype using a local Kotlin/JVM process**, not a rebuilt Android APK. No paid API or GPU is required for the verified workflow.

## Run the included build

Prerequisites: Node.js 20+ (tested on 24.24.0), Java 17+ (tested on OpenJDK 21), and a modern browser with Canvas, Web Audio and WebAssembly. Extract the entire ZIP; keep the directory layout intact.

    node run-local.mjs

Open http://127.0.0.1:4173 in a browser on the same machine. The launcher starts the included compiled Prism JAR on loopback port 8765 and hosts the prebuilt ToonFlow app on loopback port 4173. No npm install or internet connection is required for the included build. Press Ctrl+C to stop both processes. Set PORT if 4173 is busy; 8765 must be available. Do not expose these local services to the internet.

1. Open **Morph** / **Morph Drama**. The original AutoNovel stage loads.
2. Under **Interactive video**, write a direction such as “Lin Shen finds a key. Su Wan opens the door.” Click **Branch story**. The original Kotlin linguistic and pattern engines analyze the direction and context; Klein generates the new future. The current shot, completed shots, cast and playback clock stay in place. You can branch while playing or paused.
3. Under **Procedural scenery**, enter “emerald tree 5” or “golden spiral 120” and click **Insert into scene**. The original Kotlin engine creates primitives, exports a transparent SVG and returns its serialized recipe. The stage samples that asset as part of the swarm's background; it is not an HTML overlay. Use X/Y/Size to position it; Remove deletes the prop; Reuse recipe copies the original JSON into the import field. You can paste a prior Prism visual recipe into the same import field.
4. Use ToonFlow's existing controls for playback, cast, Human Design types, voices, learning, scene navigation, Save as project, or recording. The included 39 MB Kitten voice model can be activated in Voices.
5. Props and their recipes are stored in browser localStorage. Browser storage limits apply. The current branch history lives in the loaded drama; use Save as project to preserve its current story/stills. A full resumable world-state journal is not implemented.

## How it is assembled

- `toonflow-morph-drama/`: original project with five existing files adapted, new interactive modules and a prebuilt `dist/`.
- `keyboard/`: untouched complete Prism Keys Android source project. Its five Kotlin engines are compiled directly into the bridge; the only separate JVM data classes mirror the original Room entity fields, omitting Android-specific annotations.
- `prism-bridge/src/`: narrow JSON adapter exposing `/analyze` and `/visual`. Original behavior is not replaced by JavaScript lookalikes. The bridge accepts bounded inputs and runs on loopback only.
- `prism-bridge/build/`: compiled Kotlin implementation and runtime dependencies. Compiler jars are intentionally not bundled; they are downloaded when rebuilding.
- `run-local.mjs`: dependency-free Node static host, local proxy and process lifecycle manager. It deliberately disables optional cloud endpoints. The original server remains available in ToonFlow's source.
- `tests/`: browser smoke test, visual evidence and verification logs.
- `toonflow-morph-drama/tests/branch.test.ts`: repeatable test for genuine Klein branch behavior.

The bridge serves real Prism JSON through the same origin. Language/pattern analysis is surfaced as evidence and does not silently rewrite the user direction. AutoNovel still performs narrative generation; its future runs through the original physiology, PressureMesh-based Mind and director. The retained prefix is replayed through physiology to reconstruct internal pressure for the new future; this is not a saved snapshot of a persistent Klein world. The new future is a fresh Klein simulation conditioned by the user's direction, not a literal restoration of the previous simulation's hidden facts. Human Design gate/body and voice implementation are retained.

The scenery asset is drawn into the background before the Stage samples it into swarm points, so it enters the rendered/recorded scene, subject to perspective, color styling, and actor occlusion. These are procedural 2D scenery objects rather than interactive 3D colliders. Up to six props per stage in this prototype. Photo-backed shots can bypass the procedural backdrop.

## Rebuild from source

From this directory, run:

    bash prism-bridge/build.sh
    cd toonflow-morph-drama
    npm ci
    npm run lint
    npm run build
    node --import tsx tests/branch.test.ts
    cd ..
    node run-local.mjs

The bridge build downloads pinned compiler and library versions from Maven Central; npm uses the original lockfile. The runtime works without downloads once built. For the original optional full server, start `bash prism-bridge/run.sh`, then in the ToonFlow directory use `npm run dev`. This retains original API integrations and their original configuration requirements.

To rerun the browser test install Playwright separately and provide a usable Chromium executable:

    PLAYWRIGHT_PATH=/absolute/path/to/playwright CHROMIUM_PATH=/absolute/path/to/chromium node tests/smoke.mjs

This test launches its own local server. Stop other copies first.

## Limits and next step

Native Android/WebView packaging, real-device memory/performance, complete full-length recording and export, and third-party commercial asset rights are not certified here. The Android keyboard source is preserved in full but has not been built into an APK. The verified integration uses JVM rather than Android and can be ported to a native WebView bridge calling the exact same Kotlin methods. This design choice avoids an unverified Android SDK build while proving the actual cross-engine interface. For phone deployment, package the Vite production assets and replace the HTTP adapter with an Android bridge; do not rewrite the five engines or alter the original vendor code.

Original model licenses and source attribution remain in the supplied projects. Review third-party asset and dependency licenses before commercial distribution.

Neither source ZIP was modified; see PROVENANCE.txt.
