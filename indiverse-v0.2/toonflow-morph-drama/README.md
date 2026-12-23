<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/bb99142d-5cc3-4a8e-ad15-e5aee50e8143

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Morph Drama

Open **Morph Drama** in the sidebar (or **Morph** on a phone). It runs in the browser and needs no API key.

- `src/swarm/stage.ts` the 3D swarm, player, sound and recorder. Plain JavaScript on a 2D canvas, no GPU
- `src/swarm/drama.ts` turns a gate and line into scenes using hexagram operations
- `src/swarm/episode.ts` turns a gate and line into a soap episode with two actors and a cliffhanger
- `src/swarm/yijing.ts` moving lines, nuclear, opposite, channels, today's Sun gate
- `src/swarm/scenery.ts` upper trigram paints the sky, lower trigram paints the ground
- `src/swarm/face.ts`, `facefinder.ts` finds the face and carries it onto the character
- `src/swarm/novel.ts` AutoNovel: reads a request into triples, writes a small world in Klein's 1973 simulation language, runs `vendor/klein/klein-novel-writer.js` (unchanged, from Video-killed-the-radio-Star) and turns what happened into scenes
- `src/swarm/oracle.ts` the story straight from the I Ching: judgement, six lines, moving line
- `src/swarm/books.ts` the I Ching feeder; `legge.json` is Legge's translation as edited in The Gnostic Book of Changes; fed books are kept in the browser only
- `src/swarm/flavors.ts`, `src/swarm/looks.ts` how a story is played and what it looks like
- `src/swarm/subtitles.ts` captions timed to the voice, ported from scenarix
- `src/swarm/score.ts` music by Liborio Conti (no-copyright-music.com), trimmed from scenarix's audio folder
- `src/swarm/avatar.ts` mouth shapes and timing, ported from avatar_engine.py; `mouthTrack` fits them to the recorded voice (Savitzky-Golay smoothing as in Motion-X++) and shuts the lips on B, P and M
- the mouth itself is in `stage.ts`: `mouthOf` (face.ts) finds the lip line, and 14% of a face's points wait behind it and become the inside of the mouth
- `src/swarm/memory.ts` what the swarm has been taught, built on DISEMINER and AUTOLING
- `src/swarm/script.ts` My script: `NAME: (feeling or action) line`, one shot per line, opens synth-cinema's episode.json; its notes follow the short-drama rules in ai-short-drama-agent (MIT)
- `src/swarm/crew.ts`, `src/assets/cast/` the cast and first episode of AI: Before the Update, from synth-cinema
- `src/swarm/feelings.ts` each actor has a body that carries over between scenes: `vendor/physiology/metabolism.mjs`, unchanged, from Pure Synthia Swarm Body v0.3.0
- `src/swarm/mind.ts` the characters choose their own moves: `vendor/first-mind/PressureMesh.mjs`, unchanged, from Cynthia Sovereign First Mind, weighs what a line needs against what has worked. It learns from directions in scripts and from More/Less like this. Human Design Types change when and how someone moves
- `src/swarm/verb.ts` a move is a word of sixteen bits, built like a Bantu verb from a root and extensions. A line is read into the same bits, and Klein's analogy (`*C*AB`, strong equivalence, from Analogical Foundations of Creativity in Language, Culture & the Arts) gives the move that fits it
- `src/swarm/body.ts`, `body.json` whole bodies: the skeleton, skin and body shapes of curvy-character.glb; `acting.ts` says what each piece of a word does to a body
- `src/swarm/films.ts`, `src/components/ShowFeed.tsx` My shows, a swipe-up feed after MiniTV's (MIT)
- `src/voice/` voices on the device: Kitten TTS Nano 0.8 (KittenML, Apache 2.0), onnxruntime-web (MIT), phonemizer.js (Apache 2.0), which contains eSpeak NG (GPL-3.0). Files are in `public/voice/`, 39 MB
- `src/swarm/vendor/` engines copied in unchanged, with sources listed in its README


### CosyVoice (optional)

Real emotion in every line, and your own voice from a short sample. It needs a computer with a graphics card to be quick.

1. Set up CosyVoice and download CosyVoice2-0.5B as its README says: https://github.com/QwenAudio/CosyVoice
2. `python voice-server/server.py --cosyvoice /path/to/CosyVoice --model_dir /path/to/CosyVoice2-0.5B` (use this one: CosyVoice's own server fails on voice samples in its current version)
3. Start this app with `COSYVOICE_URL=http://127.0.0.1:50000` (add `COSYVOICE_VERSION=3` for CosyVoice 3). The Voices card switches to it by itself.

## Learning by watching (Dec 22)

- **Moving.** `public/lessons/` holds short recordings of real people from the Carnegie Mellon motion capture database (mocap.cs.cmu.edu, BVH conversion by Bruce Hahne, free for any use). `watch.ts` reads what each body part does, and `learn.ts` explains it with swings: the rule `next = a*now + b*before + push` from `motion_lessons.js` in Experiential-swarm, with b held at -1. One moment in five is kept back to check the learning. Only the laws are kept in memory. `taught.ts` ties a lesson to a feeling or to a move's word, and the nearest word wins. Moves with no lesson are still built from the word's pieces in `acting.ts`.
- **Your own.** "Show them how to move" takes any .bvh file and a name for it. It is saved on the device, and Undo takes it back.
- **Faces.** `study.ts` uses `encode()` from `boolean_picture.js` (Experiential-swarm, swarm-site), copied unchanged into `vendor/boolean-encode.js`: every six dots become one hexagram and a 12-bit colour, the picture is let go, and the head is drawn back from the lines. Added: four bits for how far apart the light and dark lines are. 
- **The morphing surface.** Once somebody has formed, `surface()` in `stage.ts` draws the body as a bending skin and the points that built it rest. Plain background is held by one point for every four or sixteen. The swarm works on faces, hair, weather, edges, and every morph.
- **Small films.** Recordings are 540 x 960 at about 1.1 megabits a second.
- **The director.** `director.ts` is the storyboard-director from AI-Short-Drama-Studio, turned from instructions for a paid AI into rules that run here: how close, one camera move for each shot, where people look, and no two shots in a row the same length.
- **What no picture showed.** `hair-net.json` is what `emergent_net.js` (Experiential-swarm) learned from the hair of all ten characters together: how strongly each hexagram holds to the ones beside and below it, wired through the channels, strengthened when they are seen together. Left one face out at a time, it got 4.3 of 6 lines right on hair it had never seen; chance is 3.0. `grow.ts` uses it to grow the back of a head from the edge of the hair inward, always coming back to that person's own hair colour. It is made up, not recovered: nobody knows what is really back there.
- **Breath, stillness, heat.** After the Agentic Species Guide, Lesson Two: everybody breathes over whatever else they do; the one who talks moves while the one who listens stays put in their own way (learned from people waiting for a bus); and how worked up somebody is decides how big they move, around a middle that stays theirs.
- **The hair net keeps learning.** A new photo adds what stood beside what in its hair, every place looked at counting the same as every other (`grow.ts`). Only those counts are saved, on the device, never the photo, and the last one can be forgotten. Checked: trained on one face it gets 4.15 of 6 lines right on a face it never saw, on eight faces 4.28. One photo on its own barely moves it. Turning a single photo up louder made it worse.
