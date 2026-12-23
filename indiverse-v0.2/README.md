# INDIVERSE Interactive Experiential Video Engine v0.2

A local-first interactive video and experiential simulation prototype, derived from the verified Synthia v0.1 integration. This release connects the existing ToonFlow Klein AutoNovel, pressure-driven acting and physiology, Human Design simulation, swarm renderer, articulated body, and voices to a bounded relational world, original Kotlin Prism procedural visuals, and persistent ATO experience recipes. It includes a signed Android debug APK delivered separately and the complete source needed to rebuild it.

## Try the scene

On desktop: extract this archive, install Java 17+ and Node 20+, then run `node run-local.mjs` and open http://127.0.0.1:4173. Everything needed for this prebuilt browser workflow is included, including the local voice model. No internet is required. On Android 8+ install the separately delivered debug APK (allow installation from your chosen file manager); the native WebView serves bundled assets and calls Kotlin directly. **Android build and signature verified; actual Android launch has not been tested.** No INTERNET permission is declared.

1. Open Morph Drama (AutoNovel mode); let the stage load.
2. In Experiential world, choose Enter world. A bounded graph is built from actual AutoNovel clauses and current cast/gate context. If extraction finds no concrete noun, a message is the fallback prop.
3. Select the Jade gardener · CC0 mesh skin for a character. It uses MakeHuman's CC0 base geometry, decimated and roughly retargeted to the original 74-joint skeleton. Original face, identity, learned experience and selected Human Design type remain. Original skin is selectable.
4. The lead can pick up the quest object, give it to their co-star, drop it, move between two rooms, inspect and talk. Actions are validated against location, inventory and object ownership. The actor performs a corresponding articulated gesture; a verified world event becomes a new shot and the original AutoNovel generates further shots. The original physiology and PressureMesh-based Mind process the continuation. Prism generates room and object visual recipes and inserts them in the swarm stage.
5. Giving the quest object to the other actor completes the objective. Dropping it, or moving away, changes the available actions and consequences. Use Replay alternative to restore turn zero without erasing the saved recipes. Agent decides makes one goal-directed action; Run autonomously executes repeated bounded turns about every four seconds until the objective completes or action fails. Pause autonomy stops new turns.
6. The local journal stores up to 80 verified recipes. Replay tests an ATO relation on matching affordance features; Reuse analogous experience executes the verified applicable action. Export experiences saves JSON on desktop. Browser reload preserves the latest graph and journal. It does not restore the precise full narrative playhead; restart/enter world to align a new episode.

You may still use all original ToonFlow modes and direct free-text branching, the original Kotlin linguistic/pattern analysis, and manually generate/reuse visual props. The original photo-casting workflow is retained; use only images you are authorized to use. Android photo chooser, blob export, and voice playback require actual-device QA.

## Integration and provenance

- LIGHT (MIT), commit 71a06cae8573048b1af41507ac52fe33b650fab3: bounded TypeScript adaptation of room/character/object graph, containment, get/give/drop and quest conditions from graph_nodes.py, structured_graph.py, graph_events.py and quest_loader.py. Verbatim snapshots and license in research/light for traceability. No Python server, pretrained agents, datasets or full curriculum implemented. See https://github.com/facebookresearch/LIGHT and https://arxiv.org/html/2110.03262v2.
- Five Dollar Model: repository commit 8ac9101ff17fc5dd6394ea5d3b72414d1b8742bf examined; no explicit code license or provided model weights verified. No source or data copied. Independent semantic feature vector and seeded condition-to-recipe composition calls the actual original Kotlin Prism engine. The repository's cited paper is https://arxiv.org/abs/2308.04052; supplied https://arxiv.org/html/2504.13874v1 is separate research. This is procedural graphics, not a trained text-to-image diffusion/convolutional network.
- MakeHuman: upstream CC0 base.obj and asset license included under research/makehuman. The mesh is compacted to 5,428 vertices and 11,072 triangles with nearest-surface weight and body-proportion transfer onto the existing ToonFlow rig; 3D body animation and swarm skin share one skeleton. This is approximate retargeting, not a production facial blendshape retarget. Existing image-based facial expressions and phoneme/voice animation are unchanged. No Quaternius, Poly Haven or Universal Human Rig assets were copied.
- Original ToonFlow vendor engines and Prism Kotlin engines are unchanged. New world state is authoritative for validated graph actions; generated narrative embellishments do NOT automatically change graph state. World trust/tension are simulation variables; the original physiology remains responsible for rendered behavior. Human Design identity gate and type are carried in actors, address and original acting engine; a complete birth-chart-based permission system is not implemented. Unknown color/tone/base remain unresolved rather than fabricated.
- ATO: original completeAnalogy and verifyInvolution operate on seven relational affordance features. A recipe records participants, graph, action, outcome, before/after, partial ontological address and relation. Verification re-executes and compares the complete recipe. Deterministic visuals are reconstructed via room/object identifiers and seed; the original Kotlin serialized recipe remains accessible in scene props.

## Reproducible build

```sh
bash prism-bridge/build.sh
cd toonflow-morph-drama
npm ci
npm run lint
npm run build
node --import tsx tests/branch.test.ts
node --import tsx tests/world.test.ts
cd ..
node run-local.mjs
```

Kotlin compiler/dependencies download from Maven Central on rebuild; npm dependencies are pinned by lockfile. The prebuilt bridge and dist do not need a network. The original keyboard Android project is untouched. To regenerate the MakeHuman retarget asset (optional; result bundled), use Python 3 with NumPy and SciPy and run `python tools/retarget_makehuman.py`.

### Android build

Install Android SDK Platform 35 and Build Tools 35.0.0, JDK 17+, zip, keytool.
After rebuilding the web and bridge, run:

```sh
ANDROID_JAR="$ANDROID_HOME/platforms/android-35/android.jar" \
BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0" \
bash android/build.sh
```

If only Java runtime is available, provide ECJ 3.39.0 compiler JAR path in ECJ_JAR; script falls back to it. The script repackages the actual Kotlin bridge core (excludes the JVM-only HTTP server), compiles native Activity, runs D8, aapt2, aligns, signs and verifies. Output android/build/INDIVERSE-Video-v0.2-debug.apk. Debug key is locally generated and not in this source archive. The next build may require uninstalling the previous debug APK unless signed with the same key. No release-signing credentials are provided.

Android WebView architecture: HTTPS synthetic local origin, bundled assets only, JS bridge restricted to analyze/visual, no network permission, local DOM storage, file chooser. Native WebView and Android storage/recording/export compatibility remain untested. Build Tools 35 D8 warned about Kotlin 2.1 metadata; APK signed and manifest verified but native reflective calls have not yet been runtime verified. The browser uses the exact same Prism core on the JVM and the smoke test proves it. Use newer D8 if necessary for device QA.

### Tests

```sh
PLAYWRIGHT_PATH=/path/to/playwright CHROMIUM_PATH=/path/to/chromium node tests/smoke.mjs
PLAYWRIGHT_PATH=/path/to/playwright CHROMIUM_PATH=/path/to/chromium node tests/experience-smoke.mjs
```

Each launches its own server. Stop other copies first. Logs are in tests/v0.2-*; screenshot experience-stage.png shows the CC0 mesh, original face and procedural backdrop after an actual interaction. See VERIFICATION-v0.2.md for pass/fail details.

## Limits

Prototype—not a completed full game engine. World is two rooms, two active actors, bounded portable objects and one delivery curriculum. World actions use original gestural animation and visual ownership positions rather than rigid-body collisions or IK object attachment. No full LIGHT model/curriculum, trained Five Dollar Model, general-purpose visual synthesis, precise mesh retarget, new facial blend shapes, comprehensive sensory system, full HD gate authorization or verified APK runtime. Original source and assets remain preserved. Rights to original supplied third-party assets are not all established; review ASSET-LICENSES.md before publishing commercially.
