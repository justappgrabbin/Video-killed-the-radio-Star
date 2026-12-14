
## Dec 14 2026 — the world: upload slot, place or item, vector log
New: world_place.mjs, test_world_place.mjs (19/19). index.html gains the slot (backup: index.before-world.html).
Brought in unchanged: vendor_v64/ (whole v64 synthia folder, no node_modules), vendor_mir/ (Morph-MIR v3, transpiled
by esbuild with its TS source beside it), vendor_mvp/ (Pure Synthia MVP engine + one ESM export line).
- Slot: drop or choose files -> codex3 file-swarm reads what each file does -> place (runs AND holds/changes state, or an
  entry page) or item (everything else). Morph-MIR remembers each file; rebuild(id) gives it back byte for byte.
- Address: the arrival moment (Being chart, Personality Sun); house counted from Aries.
- Space it takes: Environment from the Design North Node's color, side by tone (1-3 / 4-6); expresses through the
  tone's department. The 12 kinds of space and their occupants = the vector log (append-only).
- Places live in the MVP world graph (potential -> expressed on first visit -> stabilized); tapping a place enters it by
  the MVP's own reachability rules; walks are recorded and a way back is found from them.
- Finish: v64 finish.js builds functions the files call but nothing defines, from their own asserts, with the swarm's
  unit addresses as the hands; the result arrives in the world too.
- Person: a birth typed in the words box sets who the world is for; things are read against that chart (matchDepth).
Closest understandings (marked in code): place/item rule; which environment word sits on which tone side.
Front end (headless Chromium): 5 files dropped -> 2 places, 3 items, slugify built by the units (3/3) and placed,
person remembered after reload, tapping a place expresses it, no page errors. Screenshot world_upload.png.
Known: files dropped together share one arrival moment, so they share an address and stand together.
All earlier suites still pass (8, 12, 8, 6, 8).

## r2 — the swarm works out what a thing is (Dec 14 2026)
learner.mjs (new), test_learner.mjs 12/12. world_place.mjs now asks the learner (r1 kept as world_place.r1.mjs; its
placeOrItem() is kept but no longer decides). index.html: tapping a place opens the thing itself, running; back closes it.
- We give tools, rules and suggestions; the swarm chooses and learns (v64 needs.js confidence, v64 placememory).
- Address suggestion "three-powers" [closest understanding]: inside / between / outside -> three dimensions -> three
  bigrams -> six lines -> gate; base = the dimension of the whole (Color book p.40). "moment" is kept beside it.
  The swarm scores an address by whether it tells things apart (same gate resembles more than other gates).
- Roles place / tool / item, each with a rule for when it WORKS (runs with no broken imports / offers functions /
  is used or is material). Memory is consulted first, only among things on the same gate.
Front end: a 4-file trainer dropped in -> index.html place, lib.js tool, trainer.js and style.css items. Entering the
place runs the trainer itself (tapped twice: "reps: 2"). After a reload, the same trainer was recognised: every role
"knew it" from memory. No page errors. Screenshot world_trainer_inside.png.

## r3 (Dec 14 2026) — consolidated build: everything touched today that belongs here, wired

Brought over and wired (front end: index.html)
- library.mjs — RAG / library reach from r65 ato_layers.js, copied faithfully: 6-1 doors (inside a unit and to touching
  units), frames per dimension (Being 0°, +45° per step — closest understanding), Wikimedia / arXiv / GitHub fetchers,
  reach-when-hungry with learned source worth, messages passed only through doors. Everything said is heard; nobody
  commands a lookup. Wiring change only: hunger = 5 failed meets in a row (closest understanding). test_library 7/7.
  Browser run: it reached GitHub on its own for "microtubules" and found 3; Wikimedia failed in the headless test and
  its worth dropped, as the rule says.
- person_reward.mjs — the swarm's own changes are scored against the person (matchDepth vs their four charts), kept
  append-only beside the ledger. Scores the swarm, never the person. Birth typed in the words box sets it for both the
  swarm and the world. test_person_reward 5/5. Browser run: 1242 changes scored.
- Already in r2 and kept: upload slot, Learner (three-powers address + role by works-rule, memory by gate), World
  (12 kinds of space, Morph-MIR exact rebuild, MVP world graph, file-swarm open = the real app runs inside its place,
  ReciprocalPath way back, v64 finish builds missing functions from asserts), vendor_v64 / vendor_mir / vendor_mvp.

All suites: 8, 12, 8, 6, 12, 7, 8, 5, 19 — all pass.

Left out, and why
- Steering behaviors by dimension — proposed, never approved.
- ReWARD direction alignment — discussed, not built; reward here is already "closer to the person".
- Role-exchange lab, gossip/evidence lab — tested labs, not wired; the Learner covers roles. Kept as sources, not code.
- Klein router, execution spine, template constructor, lifecycle engines — keyword templates / not needed for this.
- Morph Forge, DNA patch, the large checkpoints that would not download — not needed by anything here.
- r65-only modules (word labeling, function_form, ato tools) — r65 stays its own package (synthia-r65.11-person.zip).
  Its hardcoded router line (words → gates[(i*7)%len]) is still there; it is NOT in this build.

Known gaps (stated, not hidden)
- Files dropped together share one arrival moment.
- The swarm's particles do not yet form the entered app's interface (the app runs in its room).
- r65's move-and-undo tool loop is not here: in this swarm the changes are scored, not taken back.
- Tested in headless Chromium, not yet on your phone.

## r4 — front door is v64 living.html again
index.html now opens vendor_v64/living.html, where the swarm becomes what it is given (become.js). Proof: dropped the trainer in, it read "became: index.html", 66 units in the form, real trainer working inside, 0 errors (proof_v64_becomes_trainer.png). The r1-r3 page is kept as world.html; nothing deleted.

## r5 (Dec 14 2026) — ReWARD (arXiv 2612.17732) on the dodeca–icosa solid, through the v64 library
New folder reward_solid/ (pure JS, no deps). v64 living.html gains one hook in tell() (backup: living.before-reward.html).
- geometry.mjs — the board is the nested dodecahedron + icosahedron: 12 pentagon cells + 20 triangle cells, neighbours
  derived from the coordinates (pentagon: 5 pentagons + 5 triangles; triangle: 3 triangles + 3 pentagons).
- env.mjs — PCGRL turtle builder ported: 5 cell roles, f_k measurements (regions, traversable diameter, counts),
  reward = decrease in |f_k(s) − v| with the paper's weights and clip (Eq. 43–49), Progress (Eq. 11), horizon cells×2×3.
- dataset.mjs — 5 domains: games dungeon/garden/arena, apps dashboard/feed; same roles, own words, own scales,
  8 ordinal levels cut per domain (Fig. 9). [closest understanding] boards are generated on the solid and the
  instructions rendered from each domain's words — the paper's corpora and LLM captions do not exist for this board.
- model.mjs — shared text–board space (multi-positive InfoNCE, Eq. 2), reward decoder (type + target, Eq. 3–5),
  direction alignment across domains (Eq. 8–9, λ=0.03), exact backprop (finite-difference checked).
  [closest understanding] a fixed word/bigram reader stands where frozen CLIP stood; graph layers over the solid
  stand where the residual CNN stood, with each cell's 3-D position as the coordinate channels.
- ppo.mjs — PPO builder conditioned on the instruction vector; train.mjs runs both stages; trained.json is the result.
- library.mjs — v64 lifecycle cycle on builds: signature → reuse (only if it passes its own check) → construct
  (grown from the nearest learned board) → test alone → learn only what passed. Stored in v64's "synthia-library"
  as LIB.boards beside LIB.entries (untouched).
- realize.mjs — a build becomes a playable game (step to touching cells, doors open, hazards hurt, collect) or a
  usable app (buttons press, alerts dismiss, posts open); living.html hands it to show(), so the swarm becomes it.
Front end: type "In dungeon, there are many monsters." in Tell → Go. proof_front_end.png. test_reward_solid.mjs 19/19.
Measured (CPU, one fold, target domain = feed with 3% labels, 16 encoder epochs, 70 PPO updates = 573k steps):
  decoder on 2,606 unannotated feed instructions: type 100%, target MAE 0.33.
  Progress — ReWARD: unseen 0.846, seen 0.723 · labelled-only ablation: unseen 0.847, seen 0.610 · untrained 0.81.
  So here the predicted rewards did NOT beat labelled-only on the unseen domain (it did on seen); and Progress on a
  32-cell board starts high even untrained. The paper's 20M-step / 8-GPU / 5-fold scale was not run.
  With the library: 125 held-out builds → 98 exact hits (82 by reuse), 16 builds kept.
