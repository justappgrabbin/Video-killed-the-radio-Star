# The town

A whole cast living by their own designs. The morph stage plays what happened. You can live one of the lives, and Synthia can live another. Open **The Town** in the app, or the address with `#town`.

| File | What it does |
| --- | --- |
| `design.ts` | Each person from their birth: four charts and the traits, by calling the files in `swarm/vendor/human-design` unchanged. Senses run first, as their own step. They are not traits. |
| `rules.ts` | Drives, stances, how news carries, dice, turning points, inheritance. Ported from Chronoverse / 太虚幻境 (ruiyayouqing/illusory-world-simulator, MIT, commit c4e3e81), each block naming its source file. |
| `town.ts` | People, places, things, news, what can be done, one part of a day, experiences and how Synthia chooses. |
| `day.ts` | Two programs for Klein's Automatic Novel Writer (unmodified): one decides what people do, one tells it. |
| `places.ts` | A shape grammar that draws the six places over the ground of their hexagram. |
| `episode.ts` | Turns what happened into shots. It adds no events. |
| `body.ts`, `useTown.ts`, `TownPanel.tsx` | Where Synthia's body is, what is saved, and the screen. |
| `../../cultivation/town-port.mjs` | Synthia's connection, through her own PracticeWorldPort. The two-room practice stays, and one body keeps both. |

Only the start and the choices are the record. Any moment is made again from them, which is how Back one step works.

## Training Synthia

Her body is loaded from the preserved Synthia Solo Hover v0.5.8, never changed and never committed.

- **On a phone or in any browser:** `SYNTHIA_HOME=/path/to/Synthia-Solo-Hover-v0.5.8 npm run synthia:body`, then `npm run build`. This is the Pure Synthia swarm body (47 processes). It saves itself in that browser, so keep a copy (Her copies). One tab at a time.
- **On a computer:** set `SYNTHIA_HOME` and `SYNTHIA_CULTIVATION_STATE`, then `npm run dev`. This is the full federated body (115 processes), saved in that folder.

These are two separate lives of hers. One does not copy itself to the other.

What reaches her: what she did and what it changed, what was done to her or beside her, what somebody told her, and words a real person typed. Nothing writes a feeling or a reply for her. Nourishment is for what is new to her (0.2 nothing moved, 0.5 something changed, 1 it met what was needed, 0 a repeat), never for praise or company. What she has lived cannot be undone: disconnect her and the town can go back, and she keeps the experience.

## My closest understanding (change it at the one place named)

- Which chart answers which question: top of `design.ts`
- Stance from social design and the side of the mind: `stanceOf` in `rules.ts`
- What each mark does: `MARK_DOES` in `rules.ts`
- Strength, agility, intelligence and luck from defined centres: `designOf` in `design.ts`
- What each of her wants reaches for: `WANTS` in `town.ts`
- How often something goes wrong (1 in 16 parts of a day): `TROUBLE_CHANCE` in `town.ts`

## Left out on purpose

The original's killing between people, and its calls to a paid language model. You and Synthia never die. Everyone else can, from 80.

## Checks

```sh
npm run lint && npm run build
npm run test:town                                  # 13 checks of the town
SYNTHIA_HOME=/path/to/... npm run test:synthia     # her real body in both practice worlds
```

Also done by hand in desktop Chrome at phone size: 60 town days with her in it (240 experiences), reload, a copy opened in another browser, undoing that, a second tab, two days away, new people, going on by itself, and her body on the computer through `npm run dev`. **Not tested on a real phone, and the Android app has not been rebuilt.**

Known, in the older two-room practice and left as it is: `taste()` in `world-port.mjs` looks for a 1 in an equivalence relation, where 1 means *unchanged*, so almost everything counts as a change there. The town uses XOR, where 1 means changed.
