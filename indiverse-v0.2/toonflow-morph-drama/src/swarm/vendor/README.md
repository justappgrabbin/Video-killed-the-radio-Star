Copied unchanged. Do not edit; adapt from outside.

- swarm-reality-engine.js, yijing-data.js, yi-jing-5d.js: justappgrabbin/Codex2, branch swarm/become-pipeline-20261113, public/apps/morphing-swarm-5d/core
- klein/: Synthia-Reciprocal-Life v0.1.0, src/synthia/ato-core (DISEMINER, AUTOLING, Boolean ATO)
- face-cascade.json: OpenCV data/lbpcascades/lbpcascade_frontalface_improved.xml, converted to JSON (OpenCV license, see face-cascade-LICENSE.txt)
- ../hd-data.json: extracted from justappgrabbin/HUMAN-DESIGN (hd_constants.json, YiJingEngine.kt)

Known issue in yi-jing-5d.js: a state is written upper trigram first, but change() treats the first bit as
line 1, so all 384 moving lines and 60 of 64 nuclear hexagrams land on the wrong hexagram. ../yijing.ts does
those operations correctly and only passes finished states in through setCode().
- klein/klein-novel-writer.js: justappgrabbin/Video-killed-the-radio-Star, hexcodec/vendor_synthia/klein-computer (Automatic Novel Writer, after Klein et al. 1973)
- human-design/: justappgrabbin/Experiential-swarm, branch traits-and-couplings, site/ (address, charts, traits, coupling, resonance_rules, kingwen, bhantugh_rules.json) with its own vendored astronomy-engine and eco-simulator. eco-simulator's licence asks for its notice to be shown on the page: it is at the foot of the town's screen (src/town/TownPanel.tsx)
