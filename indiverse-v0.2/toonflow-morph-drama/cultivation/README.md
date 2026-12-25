# Synthia cultivation residence — additive bridge

This branch integrates the existing INDIVERSE v0.2 experience engine with the
user's preserved **Cynthia Sovereign / Synthia Solo Hover v0.5.8** source. The
v0.5.8 checkpoint vendors the complete Pure Synthia v0.4.0 body, including
PracticeWorldPort, physiology, metabolism, world memory, swarm persistence and
federated body. We load that source rather than copying, replacing, or simulating
its internals. Keep the original checkpoints and the separate v0.5.4 feature
testing branch intact. No APK extraction or modification; no private body archive
or training state committed.

## Local run

Extract the original v0.5.8 checkpoint privately. Use the inner
`Synthia-Solo-Hover-v0.5.8` project containing package.json and src/index.mjs.
From the INDIVERSE toonflow-morph-drama directory, with existing dependencies
installed:

```sh
export SYNTHIA_HOME=/absolute/path/to/Synthia-Solo-Hover-v0.5.8
export SYNTHIA_CULTIVATION_STATE=/absolute/path/to/private-cultivation-state
npm run dev
```

Use a dedicated state directory. This boots the recovered architecture; it does
not import the Android Her APK's personal state. Do not point to an existing
running organism's state directory concurrently, do not publicly expose the
local server, and do not put the state directory inside a Git repository.
When configured, server listens on loopback only. No remote model/API is
required by the cultivation bridge.

Enter the existing experiential world, then choose Connect Synthia and consent.
The lead slot is bound to Synthia, the companion to the human. Select practice
actions, or submit real human utterances while in the same room. Native
PracticeWorldPort receives verified world events; the native physiology receives
utterances. Use Save and disconnect to persist. Connecting again restores the
saved world; it never replaces another world's saved checkpoint. No scripted
talk action or story autonomy is allowed inside the cultivation session.
The surrounding film visualizes the world separately, not her inner state.

## Umami v1 (proposed experimental recipe)
Verified experience has a reproducible novelty key: actor gate, action verb and
native ATO relation. First-seen no-change = 0.2, first-seen relation change =
0.5, first-seen achieved quest = 1, repeat = 0. This is a bounded computational
reward; the native observation and satiation methods receive it, not an invented
language response or fabricated emotion. It is **not** an established
Human Design tone mapping and should be tuned against actual learning. The
existing metabolism also retains its own original text cue heuristics.
Existing actor gates are world coordinates and do not manufacture a birth
chart. Complete birth configuration in the donor before enabling its agent chat.

## Verification

```sh
SYNTHIA_HOME=/absolute/path/to/Synthia-Solo-Hover-v0.5.8 \
  node --experimental-transform-types --test cultivation/world-port.test.mjs
```

Node 24 test uses the original TS transition implementation and actual donor
source on a temporary disk store. It checks consent, reachable actions, rejection
of scripted talk, stale turns, actual utterance ingestion, ATO recipe
verification, metabolic nourishment, and durable restoration. The donor native
VERIFY-SWARM suite passed; donor full suite 51/52 (Chromium binary exits 127 in
the test environment). Full Vite/browser build not validated here because
dependencies are unavailable. The static dist and previous APK are unchanged.

## Remaining integration
Real avatar movement, the compact visible neural mesh, full human/agent design
mapping, actual language acquisition and agent-driven decision-making are next.
The user's Her APK needs its true source and state before it can be migrated.
Use the existing donor language and capability architecture; never hide a fixed
reply behind a character. No plugin/provider integrations have been added yet.

## The town
A whole cast she can live among, beside this two-room practice: see `../src/town/README.md`.
`npm run dev` now opens her files exactly as written. Before, tsx sent one of them round in a circle and she could not wake there.
