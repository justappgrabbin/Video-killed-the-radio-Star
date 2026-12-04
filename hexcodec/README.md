# hexcodec — rules-only picture, motion and analysis engine (Dec 3 2026)
Pure Python + JS, no GPU, no AI model, no trained weights. Nothing earlier was deleted; newer pieces sit beside older ones.

Core codec: hexcodec.py / hexcodec.js (.mjs copy) — 36-bit address, 64 Fuxi/Walsh hexagram patterns, tiers, reversible XOR video, recorder.
Motion: hexmotion.mjs (vector moves) · hexmotion_lines.mjs (changing lines + Space rule) · hexorient.mjs (8 orientations as trigram swaps)
Self-correction: hexklein_correct.mjs (Klein AUTOLING coin/test/generalize/recycle)
Ternary + order: hexternary.mjs · hextemporal.mjs
Wiring: engine_wire.mjs (Evolution memory save/load, speed from Ǝ = M·E², roles by best response over 24 arrangements, breath gate)
Dragons: dragon.mjs (2D) · dragon3d.mjs (3D raymarched) · videos dragon_fire.mp4, dragon3d_fire.mp4
Particles painting: swarm_art.mjs (port of Choi & Ahn 2017, 13 functions = 13 places, 5 sizes by BHANTUGH layer, memory by place)
Cell iteration: cell_iterate.mjs (kept off for copying; for generation mode)
Teaching: teach_build.mjs · clarify.mjs (DISEMINER clarifying passes, memory on every level, each level only its part)
Recognition: gossip_recognize.mjs (Badalov-style gossip averaging, rule-based local judgment)
Program analysis: analyze_program.mjs (health.js errors + DISEMINER missing links)
vendor_synthia/: user's formation_motion.js, placememory.js, health.js, lifecycle.js (unchanged)
vendor_klein/: user's DISEMINER engine + fixed subclass (unchanged)
Tests: test_*.mjs / test_hexcodec.py — run with node / python3 from this folder.
Notes: numbers not given by sources (population, mutation, sizes, thresholds) are marked in code as chosen. Dragon and sunset scenes are hand-written test pictures.
