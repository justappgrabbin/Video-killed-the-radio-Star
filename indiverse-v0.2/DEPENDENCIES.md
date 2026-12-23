# Dependency manifest
- Web: package.json and package-lock.json in toonflow-morph-drama (includes React 19, Vite 8, TypeScript, ONNX Runtime Web 1.20.1, phonemizer, PDF.js).
- Runtime: Node 20+ and Java 17+ for desktop; modern WebView/Chromium with canvas, WASM, workers, Web Audio.
- Bridge: prism-bridge/build.sh pins Kotlin 2.1.20, kotlinx-coroutines 1.8.0 compiler support, Moshi 1.15.2, Okio 3.7.0, JetBrains annotations 13.0. Compiled JVM core and runtime dependencies included.
- Android: platform 35 r02, Build Tools 35.0.0; SDK min 26, target 35. ECJ 3.39.0 optional when javac unavailable. Local WebView and no Android network permission. Original keyboard Gradle project has its own untouched manifest/config.
- Retarget tooling: Python 3, NumPy, SciPy; only needed to regenerate bundled mesh.
- Test tooling: Node, tsx, Playwright, Chromium. No paid inference API.
