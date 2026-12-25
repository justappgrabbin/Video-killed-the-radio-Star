import { ExperienceControls } from '../interactive/ExperienceControls';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Dices, Download, FolderPlus, ImagePlus, Pause, Play, RotateCcw, Sun, ThumbsDown, ThumbsUp, Undo2, Upload, Video, Volume2, VolumeX, X } from 'lucide-react';
import type { AssetItem } from '../types/toonflow';
import { IMG_CHAR_LIN_SHEN, IMG_CHAR_SU_WAN, IMG_NEON_COURIER } from '../data/seedProjects';
import { buildDrama, LINE_ROLES, type Drama } from '../swarm/drama';
import { buildEpisode } from '../swarm/episode';
import { coverage, keep, LEGGE, readBook, remove, shelf, textOf, type Book } from '../swarm/books';
import { FLAVOR_LIST, FLAVORS, type Flavor } from '../swarm/flavors';
import { LOOKS_LIST, type Look } from '../swarm/looks';
import { buildNovel } from '../swarm/novel';
import { buildOracle } from '../swarm/oracle';
import { ctxOf, guessAnchors, loadImage, makeCanvas, matteFromEdges, tones, toCanvas, type Anchors, type Character, type Lips, type Picture } from '../swarm/face';
import { SwarmMemory, type Source } from '../swarm/memory';
import { HORIZON, paintScene } from '../swarm/scenery';
import { spoken, Stage, type Player } from '../swarm/stage';
import { CREW, EPISODE, TAKES } from '../swarm/crew';
import { feel } from '../swarm/feelings';
import { nameOf, piecesOf } from '../swarm/verb';
import { act, Mind, moveIn, wordIn, MOVES, TYPES, type HDType, type Move } from '../swarm/mind';
import { buildScript, isNarrator, notesOn, readScript } from '../swarm/script';
import { dropFilm, films as keptFilms, keepFilm, type Film } from '../swarm/films';
import { Voices, VOICES, type Say, type VoiceName } from '../voice';
import { sampleFrom } from '../voice/clip';
import type { Build } from '../swarm/body';
import { direct } from '../swarm/director';
import { meet, rememberedFace, studyFace } from '../swarm/study';
import { hairLessons, unlearnHair } from '../swarm/grow';
import { forget as unshow, known as movesKnown, school, show as showMove } from '../swarm/taught';
import { townDrama } from '../town/episode';
import { TownPanel } from '../town/TownPanel';
import { useTown } from '../town/useTown';
import { InteractiveControls } from '../interactive/InteractiveControls';
import { branchDrama } from '../interactive/branch';
import { imageFor, type Prop } from '../interactive/prism';
import { ShowFeed } from './ShowFeed';
import { changeLine, gateOf, glyphOf, sunNow } from '../swarm/yijing';
import linMatte from '../assets/images/char_lin_shen_1797875238266.matte.png';
import suMatte from '../assets/images/char_su_wan_1797875238416.matte.png';

interface Props {
  assets: AssetItem[];
  onSaveProject: (drama: Drama, stills: string[], characters: string[]) => void;
  /** Which story it opens on. */
  open?: Kind;
}

const card = 'rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#161922]';
const button = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
const primary = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-45';
const field = 'min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

const KNOWN: Record<string, { anchors: Anchors; matte: string; lips: Lips; shades?: boolean; free?: 1 | -1 }> = {
  [IMG_CHAR_LIN_SHEN]: { matte: linMatte, anchors: { eyeL: [0.502, 0.237], eyeR: [0.57, 0.237], mouth: [0.538, 0.307] }, lips: { left: [0.5167, 0.3075], middle: [0.5381, 0.3058], right: [0.5581, 0.3068], teeth: false } },
  [IMG_CHAR_SU_WAN]: { matte: suMatte, anchors: { eyeL: [0.463, 0.196], eyeR: [0.534, 0.196], mouth: [0.5, 0.255] }, lips: { left: [0.4793, 0.2528], middle: [0.5, 0.2555], right: [0.5192, 0.2521], teeth: false } },
  ...Object.fromEntries(CREW.map((p) => [p.src, { anchors: p.anchors, matte: p.matte, lips: p.lips, shades: p.shades, free: p.free }])),
};
const remembered = <T,>(k: string, or: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? 'null') as T | null) ?? or; } catch { return or; } };
const remember = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
/** How a feeling is said, for CosyVoice. */
const TONE: Record<string, string> = { calm: 'Speak calmly.', warm: 'Speak warmly and happily.', angry: 'Speak very angrily.', sad: 'Speak very sadly.', shock: 'Speak in shock, scared.', cold: 'Speak in a cold, dry tone.', crying: 'Speak very sadly, close to tears.' };

async function readCharacter(src: string, name: string): Promise<Character> {
  const canvas = toCanvas(await loadImage(src), 1024);
  const known = KNOWN[src];
  if (!known) { const anchors = guessAnchors(canvas); return { name, canvas, anchors, matte: matteFromEdges(canvas, anchors) }; }
  const m = makeCanvas(canvas.width, canvas.height);
  ctxOf(m).drawImage(await loadImage(known.matte), 0, 0, m.width, m.height);
  const d = ctxOf(m).getImageData(0, 0, m.width, m.height).data;
  return { name, canvas, anchors: known.anchors, lips: known.lips, shades: known.shades, free: known.free, matte: Uint8Array.from({ length: m.width * m.height }, (_, i) => d[i * 4]) };
}
const readFile = (f: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('That file could not be read.')); r.readAsDataURL(f); });

/** Three dots on a picture: both eyes and the mouth. */
function FaceDots({ picture, onChange, label }: { picture: Picture; onChange: (a: Anchors) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<keyof Anchors | null>(null);
  const url = useMemo(() => picture.canvas.toDataURL('image/jpeg', 0.85), [picture.canvas]);
  const move = (e: React.PointerEvent) => {
    if (!held || !box.current) return;
    const r = box.current.getBoundingClientRect();
    onChange({ ...picture.anchors, [held]: [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))] });
  };
  const nudge = (k: keyof Anchors, dx: number, dy: number) => onChange({ ...picture.anchors, [k]: [picture.anchors[k][0] + dx, picture.anchors[k][1] + dy] });
  return (
    <div ref={box} className="relative mx-auto w-full max-w-[280px] touch-none select-none overflow-hidden rounded-xl" onPointerMove={move} onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)}>
      <img src={url} alt={label} className="block w-full" draggable={false} />
      {(['eyeL', 'eyeR', 'mouth'] as const).map((k) => (
        <button
          key={k}
          type="button"
          aria-label={k === 'mouth' ? 'Mouth. Drag or use arrow keys' : `${k === 'eyeL' ? 'Left' : 'Right'} eye. Drag or use arrow keys`}
          onPointerDown={(e) => { e.preventDefault(); setHeld(k); box.current?.setPointerCapture(e.pointerId); }}
          onKeyDown={(e) => { const s = 0.005, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (m) { e.preventDefault(); nudge(k, m[0], m[1]); } }}
          style={{ left: `${picture.anchors[k][0] * 100}%`, top: `${picture.anchors[k][1] * 100}%` }}
          className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
        >
          <span className={`h-4 w-4 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,.6)] ${k === 'mouth' ? 'bg-rose-500' : 'bg-blue-500'}`} />
        </button>
      ))}
    </div>
  );
}

const BUILDS: Array<[string, Build]> = [['Slim', { full: -1.8, curvy: 0 }], ['Curvy', { full: -0.2, curvy: 2.6 }], ['Straight', { full: -0.6, curvy: -2.2 }], ['Soft', { full: 1.3, curvy: 1.2 }], ['Big', { full: 2.7, curvy: 0 }]];
type Kind = 'script' | 'iching' | 'novel' | 'episode' | 'reflection' | 'town';
const KINDS: Array<[Kind, string, string]> = [
  ['novel', 'AutoNovel', 'Makes one up, or uses your idea'],
  ['town', 'The town', 'A whole cast living, and you among them'],
  ['script', 'My script', 'You write it, they act it'],
  ['iching', 'I Ching', 'Straight from the book, line by line'],
  ['episode', 'Gate and line', 'Soap plots picked by the gate'],
  ['reflection', 'Reflection', 'A quiet reading of the gate'],
];
const chip = (on: boolean) => `min-h-[44px] rounded-full border px-4 text-sm font-medium ${on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'}`;

/** The line on stage, in the viewer's hands. */
function LineEditor({ text, changed, onSave, onReset }: { text: string; changed: boolean; onSave(t: string): void; onReset(): void }) {
  const [t, setT] = useState(text);
  return (
    <div className="mx-auto mt-1 max-w-[420px]">
      <textarea aria-label="Change this line" data-testid="line" rows={2} value={t} maxLength={260} onChange={(e) => setT(e.target.value)} className={`${field} py-2`} />
      {(t.trim() !== text || changed) && <div className="mt-1 flex gap-2">{t.trim() !== text && t.trim() && <button type="button" className={`${button} flex-1`} onClick={() => onSave(t.trim())}>Use my line</button>}{changed && <button type="button" className={`${button} flex-1`} onClick={onReset}><Undo2 className="h-4 w-4" />Put it back</button>}</div>}
    </div>
  );
}

export function MorphDramaView({ assets, onSaveProject, open: opening }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const memory = useRef<SwarmMemory | null>(null);
  memory.current ??= new SwarmMemory();
  const mem = memory.current;
  const thinking = useRef<Mind | null>(null);
  thinking.current ??= new Mind();
  const mind = thinking.current;
  const sun = useMemo(() => sunNow(), []);

  const [detail, setDetail] = useState<'high' | 'low'>('high');
  const [you, setYou] = useState<Picture | null>(null);
  const [amount, setAmount] = useState(0.9);
  const [cast, setCast] = useState<Character[]>([]);
  const [lead, setLead] = useState(0);
  const [gate, setGate] = useState(sun.gate);
  const [line, setLine] = useState(sun.line);
  const [kind, setKind] = useState<Kind>(opening ?? 'novel');
  const town = useTown(kind === 'town'), inTown = kind === 'town';
  const [going, setGoing] = useState(false); // the town goes on by itself
  const [flavor, setFlavor] = useState<Flavor>('drama');
  const [look, setLook] = useState<Look>('real');
  const [seed, setSeed] = useState(() => 1 + Math.floor(Math.random() * 99999));
  const [wish, setWish] = useState(''); // what is being typed
  const [request, setRequest] = useState(''); // what the story on stage was asked to be
  const [books, setBooks] = useState<Book[]>([LEGGE]);
  const [bookId, setBookId] = useState(LEGGE.id);
  const [reading, setReading] = useState('');
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [taught, setTaught] = useState(0); // bumps when the swarm learns or forgets
  const [text, setText] = useState('');
  const [heard, setHeard] = useState('');
  const [beat, setBeat] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [progress, setProgress] = useState(0);
  const [voice, setVoice] = useState(true);
  const [recording, setRecording] = useState<{ cancel(): void } | null>(null);
  const [film, setFilm] = useState<{ url: string; blob: Blob; name: string } | null>(null);
  const [note, setNote] = useState('');
  const [script, setScript] = useState(() => remembered('morph-script', EPISODE)); // on stage
  const [draft, setDraft] = useState(script); // being typed
  const [parts, setParts] = useState<Record<string, string>>(() => remembered('morph-parts', {})); // role: who plays it
  const [bodies, setBodies] = useState(() => remembered('morph-bodies', 'on') === 'on');
  const [buildOf, setBuildOf] = useState<Record<string, string | undefined>>(() => remembered('morph-builds', {}));
  const [typeOf, setTypeOf] = useState<Record<string, HDType | undefined>>(() => remembered('morph-types', {}));
  const [voiceOf, setVoiceOf] = useState<Record<string, VoiceName>>(() => remembered('morph-voices', {}));
  const [samples, setSamples] = useState<Record<string, string>>({}); // someone's own voice, for CosyVoice only
  const [moves, setMoves] = useState(0); // lessons in moving they have had
  const [moveName, setMoveName] = useState('');
  const [moveNote, setMoveNote] = useState('');
  const [faces, setFaces] = useState(0); // bumps when a face has been studied
  const [, redraw] = useState(0);
  const talk = useRef<Voices | null>(null);
  talk.current ??= new Voices(() => redraw((n) => n + 1));
  const voices = talk.current;
  const [loads, setLoads] = useState(0); // bumps each time a story goes on stage
  const voicing = useRef<Promise<void>>(Promise.resolve());
  const [shows, setShows] = useState<Film[]>([]);
  const [watching, setWatching] = useState<number | null>(null);
  const [kept, setKept] = useState(false);
  const [rated, setRated] = useState(false);
  const [before, setBefore] = useState<{ key: string; text: string } | null>(null);
  const [wasGood, setWasGood] = useState<boolean | null>(null);
  const [asSelf, setAsSelf] = useState(true);
  const [youName, setYouName] = useState('');
  const [them, setThem] = useState<Picture | null>(null);
  const [themReal, setThemReal] = useState(true);
  const [themName, setThemName] = useState('');
  const [themDots, setThemDots] = useState(false);
  const [editDots, setEditDots] = useState(false);

  const fail = (e: unknown) => setNote(e instanceof Error ? e.message : 'Something went wrong with that file.');
  // your own photo as the actor, nothing drawn over it
  const self = useMemo<Character | null>(() => (you && asSelf ? { ...you, name: 'You', matte: matteFromEdges(you.canvas, you.anchors, true) } : null), [you, asSelf]);
  const themSelf = useMemo<Character | null>(() => (them && themReal ? { ...them, name: 'Co-star', matte: matteFromEdges(them.canvas, them.anchors, true) } : null), [them, themReal]);
  const drawnOther = cast.find((_, i) => i !== (cast[lead] ? lead : 0));
  const leadName = youName.trim() || (self ? '' : (cast[lead] ?? cast[0])?.name ?? 'Lin Shen');
  const otherName = themName.trim() || (themSelf ? '' : drawnOther?.name ?? 'Su Wan');
  const book = books.find((b) => b.id === bookId) ?? LEGGE;
  const page = useMemo(() => readScript(script), [script]);
  // who plays each part: your choice, else the character with that name, else whoever is still free
  const roleOf = useMemo(() => { const used = new Set<string>(), out: Record<string, string> = {}, same = (a: string, b: string) => a.toLowerCase().replace(/[^a-z0-9]/g, '') === b.toLowerCase().replace(/[^a-z0-9]/g, ''); for (const r of page.roles) { const own = cast.find((c) => same(c.name, r)); if (own) { out[r] = own.name; used.add(own.name); } } for (const r of page.roles) if (!out[r]) { const c = cast.find((q) => !used.has(q.name)) ?? cast[0]; if (c) { out[r] = c.name; used.add(c.name); } } for (const r of page.roles) { const p = parts[r]; if (p && (cast.some((c) => c.name === p) || (p === '*you' && you) || (p === '*them' && them))) out[r] = p; } return out; }, [page, parts, cast, you, them]);
  // in the town everybody has a name and a face of their own
  const dwellers = town.now?.dwellers, faceOf = useMemo<Record<string, string>>(() => (inTown ? Object.fromEntries((dwellers ?? []).map((d) => [d.name.trim(), d.face])) : roleOf), [inTown, dwellers, roleOf]);
  const here = inTown ? `town-${town.now?.life.start.seed ?? 0}-${town.now?.town.turn ?? 0}` : kind === 'novel' ? `novel-${seed}` : `${kind}-${gate}-${line}`, storyKey = `${here}-${flavor}-${book.id}-${request}`;
  const baseDrama = useMemo<Drama>(() => {
    const last = before?.key === here ? before.text : undefined, names = { lead: leadName, other: otherName };
    const d = inTown && town.steps.length ? townDrama(town.steps, { mine: (dwellers ?? []).filter((q) => q.by !== 'self').map((q) => q.id), flavor, title: town.title }) : kind === 'script' ? buildScript(page, mem.resonance(script)[0].gate, sun.line, flavor) : kind === 'novel' ? buildNovel({ seed, flavor, names, request, taste: mem, before: last }) : kind === 'iching' ? buildOracle(gate, line, book, flavor, last) : { ...(kind === 'episode' ? buildEpisode(gate, line, names, mem, last) : buildDrama(gate, line, mem)), flavor };
    const quiet = (b: { id: string }) => kind === 'script' && !page.lines[Number(b.id.slice(1))]?.how; // no direction given: the body decides
    return direct(act(feel({ ...d, beats: d.beats.map((b) => { const t = edits[`${storyKey}/${b.id}`]; return t === undefined ? b : { ...b, text: t, seconds: Math.max(b.act ? 3.6 : 2.6, Math.min(12, 1.6 + t.split(/\s+/).length * 0.37)) }; }) }, quiet), mind, { ...typeOf, '*0': typeOf['*lead'], '*1': typeOf['*other'] }));
  }, [kind, seed, flavor, request, book, gate, line, leadName, otherName, mem, taught, before, here, storyKey, edits, page, script, sun.line, mind, typeOf, inTown, town.steps, town.title, dwellers]);
  const [branch, setBranch] = useState<{base: Drama; drama: Drama; revision: number} | null>(null);
  const activeBranch = branch?.base === baseDrama ? branch : null;
  const drama = activeBranch?.drama ?? baseDrama;
  const [props, setProps] = useState<Prop[]>(() => remembered('morph-prism-props-v1', []));
  useEffect(() => { remember('morph-prism-props-v1', props); let live = true;
    const s = stage.current;
    void Promise.all(props.map(imageFor)).then(images => { if (live && stage.current === s) s?.setSceneProps(images); }).catch(fail);
    return () => { live = false; };
  }, [props, detail, loads]);
  const intervene = (direction: string, event?: import('../swarm/drama').Beat) => {
    const s = stage.current;
    if (!s?.drama || recording || !loads || kind !== 'novel') throw new Error('Start an AutoNovel scene before branching.');
    const revision = (activeBranch?.revision ?? 0) + 1;
    const result = branchDrama(s.drama, s.index, direction, seed + revision * 997, {lead:leadName, other:otherName}, mem, mind, {...typeOf, '*0':typeOf['*lead'], '*1':typeOf['*other']}, revision, event);
    s.replaceFuture(result);
    if(event) s.jump(s.index+1);
    setBranch({base:baseDrama, drama:result, revision});
    setEnded(false); setRated(false); setNote('Direction accepted. The current shot is preserved; the next shots are regenerated.');
  };
  useEffect(() => { // a photo of somebody new teaches the net about hair
    let new_ = false; if (self && meet(self, youName.trim() || 'You')) new_ = true; if (themSelf && meet(themSelf, themName.trim() || 'Your co-star')) new_ = true; if (new_) setFaces((n) => n + 1);
  }, [self, themSelf]); // eslint-disable-line react-hooks/exhaustive-deps
  const stats = useMemo(() => mem.stats, [mem, taught]);

  // characters: the app's own cast plus any character added in the Asset Library
  useEffect(() => {
    let live = true;
    const list = assets.filter((a) => a.category === 'character' && a.imageUrl);
    const seeds = [{ name: 'Lin Shen', imageUrl: IMG_CHAR_LIN_SHEN }, { name: 'Su Wan', imageUrl: IMG_CHAR_SU_WAN }, ...CREW.map((p) => ({ name: p.name, imageUrl: p.src }))].filter((s) => !list.some((a) => a.imageUrl === s.imageUrl));
    void Promise.allSettled([...list, ...seeds].map((a) => readCharacter(a.imageUrl as string, a.name))).then((r) => {
      if (live) setCast((prev) => { const got = r.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : [])); return [...got, ...prev.filter((p) => !got.some((g) => g.name === p.name))]; });
    });
    return () => { live = false; };
  }, [assets]);

  useEffect(() => { void keptFilms().then(setShows); if (!(window as unknown as { claude?: unknown }).claude) void voices.look(); if (remembered('morph-real-voices', false)) void voices.open(); }, [voices]);
  useEffect(() => { void school((f) => fetch(`${import.meta.env.BASE_URL}lessons/${f}.txt`).then((r) => { if (!r.ok) throw new Error(f); return r.text(); })).then(() => setMoves(movesKnown.length)); }, []);
  useEffect(() => { void shelf().then((b) => { if (b.length) setBooks([LEGGE, ...b]); }); }, []);
  useEffect(() => {
    if (!canvas.current) return;
    const s = new Stage(canvas.current, {
      onBeat: (i) => setBeat(i),
      onTime: (t, total) => setProgress(t / total),
      onEnd: () => { setPlaying(false); setEnded(true); },
    }, mem, detail);
    stage.current = s;
    // a slower phone gets fewer points rather than a slower film
    const watch = window.setInterval(() => { if (detail === 'high' && s.slow > 60 && !s.playing) setDetail('low'); }, 1500);
    return () => { window.clearInterval(watch); s.stop(); stage.current = null; };
  }, [detail, mem]);

  useEffect(() => {
    const s = stage.current;
    if (!s || !cast.length || (inTown && !town.steps.length)) return;
    const l = cast[lead] ?? cast[0];
    const other = themSelf ?? drawnOther ?? l;
    setPlaying(false); setEnded(false); setProgress(0); setRated(false); setWasGood(null);
    const shape = (who: string, name?: string): Build => BUILDS.find(([n]) => n === buildOf[who])?.[1] ?? CREW.find((q) => q.name === name)?.build ?? (name === 'Lin Shen' ? { full: -1, curvy: -2 } : name === 'Su Wan' ? { full: -1.5, curvy: 1.5 } : { full: -0.3, curvy: 0.6 });
    const extras: Record<string, Player> = {};
    if (kind === 'script') for (const role of page.roles) { const p = roleOf[role], drawn = cast.find((c) => c.name === p) ?? l; extras[role] = p === '*you' && you ? { character: { ...you, name: role, matte: matteFromEdges(you.canvas, you.anchors, true) }, you: null, amount: 1, photo: true, label: role, build: shape(role) } : p === '*them' && them ? { character: { ...them, name: role, matte: matteFromEdges(them.canvas, them.anchors, true) }, you: null, amount: 1, photo: true, label: role, build: shape(role) } : { character: drawn, you: null, amount: 0, photo: false, label: role, build: shape(role, drawn.name) }; }
    if (inTown) for (const d of dwellers ?? []) { const role = d.name.trim(), drawn = cast.find((c) => c.name === d.face) ?? l; if (drama.beats.some((b) => b.as?.includes(role))) extras[role] = d.face === '*you' && you ? { character: { ...you, name: role, matte: matteFromEdges(you.canvas, you.anchors, true) }, you: null, amount: 1, photo: true, label: role, build: shape(role) } : { character: drawn, you: null, amount: 0, photo: false, label: role, build: shape(role, drawn.name) }; }
    const L = self ?? l, everybody = [...new Set<Picture>([...(kind === 'script' || inTown ? Object.values(extras).map((q) => q.character) : [L, other]), ...(self ? [] : you ? [you] : []), ...(themSelf ? [] : them ? [them] : [])])];
    const drawn = <T extends Picture>(q: T): T => ({ ...q, canvas: rememberedFace(q)?.canvas ?? q.canvas }), missing = everybody.filter((q) => !rememberedFace(q)); if (missing.length) { let live = true; void (async () => { for (const q of missing) { await studyFace(q); if (!live) return; } setFaces((n) => n + 1); })(); return () => { live = false; }; } // nobody goes on stage before the swarm has studied them
    for (const k in extras) extras[k] = { ...extras[k], character: drawn(extras[k].character) };
    const wait = window.setTimeout(() => { s.load(drama, { extras, bodies, builds: [shape('*lead', self ? undefined : l.name), shape('*other', themSelf ? undefined : other.name)], you: self ? null : you && drawn(you), lead: drawn(L), other: drawn(other), them: themSelf ? null : them && drawn(them), amount, photos: [!!you, !!them], labels: [youName.trim() || 'You', otherName || 'Co-star'], look }); setLoads((n) => n + 1); }, 120);
    return () => window.clearTimeout(wait);
  }, [baseDrama, you, self, them, themSelf, drawnOther, cast, lead, amount, detail, youName, otherName, look, kind, page, roleOf, bodies, buildOf, faces]);

  // voices: a line at a time, in the order they are said
  const voiceFor = useCallback((who: string): VoiceName => {
    if (voiceOf[who]) return voiceOf[who]; if (who === 'Narrator') return 'Hugo';
    const crew = CREW.find((p) => p.name === (faceOf[who] ?? (who === '*lead' ? cast[lead]?.name : drawnOther?.name))); if (crew) return crew.voice;
    if (who === '*lead') return 'Jasper'; if (who === '*other') return 'Luna'; return VOICES[Math.max(0, page.roles.indexOf(who)) % VOICES.length];
  }, [voiceOf, faceOf, cast, lead, drawnOther, page]);
  const speakers: Array<[string, string]> = inTown ? [...(dwellers ?? []).map((d): [string, string] => [d.name.trim(), d.name.trim()]), ['Narrator', 'Narrator']] : kind === 'script' ? [...page.roles.map((r): [string, string] => [r, r]), ...(page.lines.some((l) => isNarrator(l.who)) ? [['Narrator', 'Narrator'] as [string, string]] : [])] : [['*lead', leadName || 'You'], ['*other', otherName || 'Co-star'], ['Narrator', 'Narrator']];
  const open = voices.state === 'open' || voices.state === 'opening', canSay = open || voices.server;
  useEffect(() => {
    const s = stage.current; if (!s || !loads) return; let live = true;
    const f = FLAVORS[flavor], pitch = 1 + (f.pitch - 1) * 0.45, jobs: Array<[string, Say]> = [];
    for (const b of drama.beats) {
      if (!spoken(b)) continue; const slot = b.speaker === 'partner' ? 1 : 0, who = b.speaker === 'narrator' ? 'Narrator' : b.as?.[slot] ?? (slot ? '*other' : '*lead'), v = voiceFor(who), sample = voices.server ? samples[who] : undefined, file = sample ? undefined : TAKES[`${v}|${b.text}`];
      if (file || canSay) jobs.push([b.id, { text: b.text, voice: v, speed: f.rate / pitch, pitch, mood: b.speaker === 'narrator' ? 'Speak like a storyteller.' : TONE[b.moods?.[slot] ?? 'calm'], file, sample }]);
    }
    s.expect(jobs.map(([id]) => id), !!activeBranch);
    voicing.current = (async () => { for (const [id, job] of jobs) { if (!live) return; if (activeBranch && s.hasClip(id)) continue; const c = await voices.say(job); if (live) s.give(id, c); } })();
    return () => { live = false; };
  }, [loads, drama, flavor, voiceFor, samples, voices, canSay, activeBranch]);
  const hear = async (who: string) => { const c = await voices.say({ text: 'This is how I will sound in your story.', voice: voiceFor(who), speed: 1, pitch: 1, sample: samples[who] }); if (!c) { setNote('That voice did not load.'); return; } const ac = new AudioContext(), n = ac.createBufferSource(); n.buffer = c.audio; n.connect(ac.destination); n.onended = () => void ac.close(); n.start(); };
  const getVoices = async () => { const ok = await voices.open(); remember('morph-real-voices', ok); };
  const putOn = () => { const p = readScript(draft); if (!p.lines.length) { setNote('Write at least one line, like NAME: what they say.'); return; } const n = mind.study(p.lines.flatMap((l) => { const m = wordIn(l.how), walks = !moveIn(l.how) && /\b(slap|walk|leav|exit|danc|vanish|enter|arriv)/i.test(l.how); return m && !walks && l.text !== '...' ? [{ text: l.text, move: m.type, word: m.word }] : []; })); setNote(n ? `It learned ${n} ${n === 1 ? 'move' : 'moves'} from your directions.` : ''); if (n) setTaught((q) => q + 1); setScript(draft); remember('morph-script', draft); };

  useEffect(() => { if (stage.current) { stage.current.voiceOn = voice; stage.current.soundOn = voice; } }, [voice, detail]);
  useEffect(() => () => { if (film) URL.revokeObjectURL(film.url); }, [film]);

  const togglePlay = () => {
    const s = stage.current; if (!s) return;
    if (playing) { s.pause(); setPlaying(false); } else { setEnded(false); setRated(false); s.play(); setPlaying(true); }
  };
  const takePhoto = async (src: string) => {
    const c = toCanvas(await loadImage(src), 900);
    setYou({ canvas: c, anchors: guessAnchors(c) }); setEditDots(true); setNote('');
  };
  const takeCoStar = async (f: File) => { const c = toCanvas(await loadImage(await readFile(f)), 900); setThem({ canvas: c, anchors: guessAnchors(c) }); setThemDots(true); setNote(''); };
  const addCharacter = async (f?: File) => {
    if (!f) return;
    try { const c = await readCharacter(await readFile(f), f.name.replace(/\.[^.]+$/, '').slice(0, 24) || 'New character'); setCast((p) => { setLead(p.length); return [...p, c]; }); setNote('Character added. Check the three dots sit on its eyes and mouth.'); } catch (e) { fail(e); }
  };
  const moveCharacterDots = (a: Anchors) => setCast((p) => p.map((c, i) => (i === lead ? { ...c, anchors: a } : c)));

  const learned = (src: Source) => {
    setTaught((n) => n + 1);
    const g = src.kind === 'picture' ? src.gate as number : mem.resonance(src.text ?? '')[0].gate;
    setHeard(`That sounded like gate ${g}, ${gateOf(g).name}.`); setGate(g);
  };
  const teachText = (value: string, name: string) => {
    const t = value.trim();
    if (t.split(/\s+/).length < 3) { setNote('Give it at least one full sentence.'); return; }
    learned(mem.feed({ kind: 'text', name, text: t.slice(0, 400000) })); setText(''); setNote('');
  };
  const teachPicture = async (f: File) => {
    const c = toCanvas(await loadImage(await readFile(f)), 200), t = tones(ctxOf(c).getImageData(0, 0, c.width, c.height).data, c.width, c.height, HORIZON);
    // the place whose own sky and ground are closest in colour
    const w = 54, h = 96, k = makeCanvas(w, h); let best = 1, near = Infinity;
    for (let g = 1; g <= 64; g++) { paintScene(ctxOf(k), w, h, g); const o = tones(ctxOf(k).getImageData(0, 0, w, h).data, w, h, HORIZON); const d = [0, 1, 2].reduce((s, n) => s + (o.sky.mean[n] - t.sky.mean[n]) ** 2 + (o.ground.mean[n] - t.ground.mean[n]) ** 2, 0); if (d < near) { near = d; best = g; } }
    learned(mem.feed({ kind: 'picture', name: f.name, gate: best, palette: t }));
  };
  const teachFiles = async (files: FileList | null) => {
    for (const f of [...(files ?? [])]) {
      try {
        if (f.type.startsWith('image/')) await teachPicture(f);
        else if (/\.(txt|md|csv|json|html?|srt|js|ts|py)$/i.test(f.name) || f.type.startsWith('text/')) { const raw = await f.text(); teachText(/\.html?$/i.test(f.name) ? new DOMParser().parseFromString(raw, 'text/html').body.textContent ?? '' : raw, f.name); }
        else setNote(`${f.name} was skipped. It can read text files and pictures.`);
      } catch (e) { fail(e); }
    }
  };
  const forget = (id: string) => { mem.forget(id); setHeard(''); setTaught((n) => n + 1); };
  const happened = drama.beats.flatMap((b) => (b.event ? [b.event] : []));
  const moved = drama.beats.flatMap((b) => (b.move && b.text ? [{ text: b.text, move: b.move.type as Move }] : []));
  const rate = (good: boolean) => { mind.rate(moved, good); mem.reflect(drama.beats.filter((b) => b.learned).map((b) => b.text), good); mem.prefer(flavor, happened, good ? 1.5 : 0.6); setWasGood(good); setRated(true); };
  const unrate = () => { if (wasGood === null) return; mind.back(moved.length); mem.prefer(flavor, happened, wasGood ? 1 / 1.5 : 1 / 0.6); setWasGood(null); setRated(false); };
  const askFor = () => {
    const t = wish.trim(); if (t.split(/\s+/).length < 2) { setNote('Say a little more about what happens.'); return; }
    if (!mem.tales().includes(t)) mem.feed({ kind: 'text', name: `Story: ${t.slice(0, 48)}`, text: t.slice(0, 690) });
    const asked = FLAVOR_LIST.find((f) => new RegExp(`\\b${f}\\b`, 'i').test(t)) ?? (/\b(horror|creepy|spooky)\b/i.test(t) ? 'scary' : /\b(hilarious|comedy|silly)\b/i.test(t) ? 'funny' : null); if (asked) setFlavor(asked);
    setNote(''); setRequest(t); setBefore(null); setSeed((n) => n + 1); setTaught((n) => n + 1);
  };
  const surprise = () => { setNote(''); setBefore(null); if (kind === 'novel') { setRequest(''); setSeed(1 + Math.floor(Math.random() * 99999)); } else { setGate(1 + Math.floor(Math.random() * 64)); setLine(1 + Math.floor(Math.random() * 6)); } };
  const nextEpisode = () => {
    if (inTown) { void town.next(); return; }
    const text = drama.hook ?? drama.beats.find((b) => b.id === 'twist')?.text ?? '';
    if (kind === 'novel') { setBefore({ key: `novel-${seed + 1}`, text }); setRequest(''); setSeed(seed + 1); } else { setBefore({ key: `${kind}-${drama.result}-${line}`, text }); setGate(drama.result); }
  };
  const feedBook = async (f?: File) => {
    if (!f) return; setNote(''); setReading(`Reading ${f.name}`);
    try {
      const b = readBook(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 60), await textOf(f, (n, of) => setReading(`Reading page ${n} of ${of}`)));
      if (!b) setNote(`${f.name} opened, but its hexagrams and lines were not marked in a way it could follow. A scan with no text in it reads this way too.`);
      else { await keep(b); setBooks((p) => [...p.filter((x) => x.id !== b.id), b]); setBookId(b.id); setNote(`Found ${coverage(b)} of the 384 lines in ${b.name}.${coverage(b) < 384 ? ' Legge fills in the rest.' : ''}`); }
    } catch { setNote(`${f.name} could not be opened.`); } finally { setReading(''); }
  };
  const dropBook = (id: string) => { void remove(id); setBooks((p) => p.filter((b) => b.id !== id)); if (bookId === id) setBookId(LEGGE.id); };
  const rewrite = (id: string, text: string | null) => { const at = beat, k = `${storyKey}/${id}`; setEdits((p) => { const n = { ...p }; if (text === null) delete n[k]; else n[k] = text; return n; }); window.setTimeout(() => stage.current?.jump(at), 420); };

  const record = async () => {
    const s = stage.current; if (!s) return;
    if (recording) { recording.cancel(); return; }
    try {
      if (canSay || kind === 'script') { setNote('Getting every voice ready before the camera rolls.'); await voicing.current; if (stage.current !== s) return; }
      const r = s.record(); setRecording(r); setPlaying(true); setEnded(false); setKept(false); setNote('Recording. Keep this page open until the drama ends.');
      const blob = await r.done; setFilm({ blob, url: URL.createObjectURL(blob), name: `${drama.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}` }); setNote('');
    } catch (e) { setNote(e instanceof Error && e.message === 'Recording stopped.' ? e.message : 'This browser cannot record video from the page.'); setPlaying(false); } finally { setRecording(null); }
  };
  const saveFilm = async () => {
    if (!film) return;
    try {
      const host = (window as unknown as { claude?: { use(n: string): Promise<{ save(o: { filename: string; data: Blob }): Promise<unknown> } | null> } }).claude;
      if (host) { const d = await host.use('downloads'); if (!d) { setNote('Saving is not available in this view. The video plays below.'); return; } await d.save({ filename: film.name, data: film.blob }); return; }
      const a = document.createElement('a'); a.href = film.url; a.download = film.name; a.click();
    } catch { setNote('The video was not saved. Try again.'); }
  };
  const saveProject = () => { const s = stage.current; if (!s) return; s.pause(); onSaveProject(drama, drama.beats.map((_, i) => s.still(i)), inTown ? (dwellers ?? []).map((d) => d.name.trim()) : kind === 'script' ? page.roles : [leadName || 'You', otherName || 'Co-star']); };
  const keepShow = async () => { if (!film) return; const n = shows.filter((f) => f.title === drama.title).length + 1; try { await keepFilm({ id: `${Date.now()}`, title: drama.title, label: `Episode ${n}`, blob: film.blob, at: Date.now() }); setShows(await keptFilms()); setKept(true); } catch { setNote('This browser would not keep it. Save the video instead.'); } };

  // going on by itself: when an episode ends the town lives its next part, and plays it
  const goOn = useRef(false);
  useEffect(() => { if (!inTown || !going || !ended || recording || town.busy) return; const t = window.setTimeout(() => { goOn.current = true; void town.next(); }, 900); return () => window.clearTimeout(t); }, [inTown, going, ended, recording, town.busy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!goOn.current || !loads) return; goOn.current = false; const s = stage.current; if (going && s) { s.play(); setPlaying(true); } }, [loads]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (inTown && town.note && going) setGoing(false); }, [inTown, town.note, going]);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const endDrag = useCallback(() => { drag.current = null; stage.current?.release(); }, []);
  const now = drama.beats[beat] ?? drama.beats[0];
  const result = changeLine(gate, line);

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-4 p-3 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)] md:gap-6 md:p-6">
      <section aria-label="Stage" className="min-w-0 md:sticky md:top-6 md:self-start">
        <div className="relative mx-auto w-full overflow-hidden rounded-2xl bg-[#0b0d16]" style={{ maxWidth: 'min(100%, calc((100dvh - 290px) * 9 / 16))' }}>
          <canvas
            ref={canvas}
            data-testid="stage"
            aria-label={`Morph drama: ${drama.title}. ${now.label}. ${now.text}`}
            role="img"
            className="block aspect-[9/16] w-full touch-pan-y"
            onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={(e) => { if (!drag.current) return; stage.current?.orbit(e.clientX - drag.current.x, e.clientY - drag.current.y); drag.current = { x: e.clientX, y: e.clientY }; }}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          />
          {(!cast.length || !loads) && <p role="status" className="absolute inset-0 flex items-center justify-center text-sm text-slate-300">{cast.length ? 'The swarm is studying their faces' : 'Gathering the swarm'}</p>}
          {!playing && loads > 0 && !ended && (
            <button type="button" onClick={togglePlay} aria-label="Play the drama" className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg hover:bg-white">
              <Play className="ml-1 h-7 w-7" />
            </button>
          )}
          {ended && !recording && (
            <div className="absolute inset-x-3 top-3 flex flex-wrap items-center justify-center gap-2 rounded-xl bg-black/60 p-2 text-sm text-white">
              {kind !== 'reflection' && kind !== 'script' && <button type="button" onClick={nextEpisode} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-white px-4 font-semibold text-slate-900"><Play className="h-4 w-4" />Next episode</button>}
              {(kind === 'novel' || moved.length > 0 || drama.beats.some((b) => b.learned)) && !rated ? (
                <>
                  <button type="button" onClick={() => rate(true)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-white/15 px-3 hover:bg-white/25"><ThumbsUp className="h-4 w-4" />More like this</button>
                  <button type="button" onClick={() => rate(false)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-white/15 px-3 hover:bg-white/25"><ThumbsDown className="h-4 w-4" />Less like this</button>
                </>
              ) : (
                <>{rated && wasGood !== null && <button type="button" onClick={unrate} className="inline-flex min-h-[44px] items-center gap-1.5 px-2"><Undo2 className="h-4 w-4" />Undo</button>}
                <button type="button" onClick={() => { if (rated) { setTaught((n) => n + 1); setRated(false); setEnded(false); } else togglePlay(); }} className="inline-flex min-h-[44px] items-center gap-1.5 px-3"><RotateCcw className="h-4 w-4" />{rated ? 'It will remember. Tell it again' : 'Play again'}</button></>
              )}
            </div>
          )}
        </div>

        <div className="mx-auto mt-2 flex max-w-[420px] gap-1" aria-label="Scenes">
          {drama.beats.map((b, i) => (
            <button key={b.id} type="button" title={b.label} aria-label={`Go to ${b.label}`} aria-current={i === beat} onClick={() => stage.current?.jump(i)} className="flex h-8 flex-1 items-center">
              <span className={`h-1.5 w-full rounded-full ${i === beat ? 'bg-blue-600' : i < beat ? 'bg-blue-300 dark:bg-blue-900' : 'bg-slate-300 dark:bg-slate-700'}`} />
            </button>
          ))}
        </div>
        <p className="text-center text-sm text-slate-500 dark:text-slate-400" aria-live="polite">{now.label}{now.move ? ` · ${now.move.word ? nameOf(now.move.word) : MOVES[now.move.type].says}` : ''}{now.learned ? ' · learned from you' : ''}</p>
        {now.move?.word && !playing ? <p className="text-center text-sm text-slate-500 dark:text-slate-400" data-testid="word">{piecesOf(now.move.word).join(' + ')}</p> : null}
        {kind !== 'script' && !inTown && now.text && now.speaker !== 'title' && !playing && !recording && <LineEditor key={`${storyKey}/${now.id}/${now.text}`} text={now.text} changed={edits[`${storyKey}/${now.id}`] !== undefined} onSave={(t) => rewrite(now.id, t)} onReset={() => rewrite(now.id, null)} />}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <button type="button" className={primary} onClick={togglePlay} disabled={!cast.length || !!recording}>{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{playing ? 'Pause' : progress > 0.99 ? 'Replay' : 'Play'}</button>
          <button type="button" className={button} onClick={() => setVoice((v) => !v)} aria-pressed={voice}>{voice ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}Sound</button>
          <button type="button" className={button} onClick={() => void record()} disabled={!cast.length}><Video className="h-4 w-4" />{recording ? 'Stop' : 'Record'}</button>
          <button type="button" className={button} onClick={saveProject} disabled={!cast.length || !!recording}><FolderPlus className="h-4 w-4" />Save as project</button>
        </div>
        {note && <p role="status" className="mt-2 text-center text-sm text-amber-700 dark:text-amber-300">{note}</p>}
        {film && (
          <div className={`${card} mt-3 space-y-3`}>
            <video src={film.url} controls playsInline className="mx-auto aspect-[9/16] max-h-[50dvh] rounded-xl" />
            <button type="button" className={`${primary} w-full`} onClick={() => void saveFilm()}><Download className="h-4 w-4" />Save video</button>
            <button type="button" className={`${button} w-full`} disabled={kept} onClick={() => void keepShow()}><FolderPlus className="h-4 w-4" />{kept ? 'In My shows' : 'Keep in My shows'}</button>
          </div>
        )}
      </section>

      <div className="min-w-0 space-y-4">
        {inTown && <TownPanel town={town} cast={cast.map((c) => c.name)} hasPhoto={!!you} going={going} onGoing={(v) => { setGoing(v); if (v && !playing) togglePlay(); }} />}
        <div className="space-y-4" hidden={inTown}>
        <ExperienceControls drama={baseDrama} seed={seed} request={request} names={{lead:leadName,other:otherName}} types={{lead:typeOf['*lead'],other:typeOf['*other']}} disabled={!loads || !cast.length || !!recording || kind !== 'novel'} onBranch={intervene} onVisual={visual=>setProps(old=>[...old.filter(p=>!p.id.startsWith('world-')), ...visual])} onSkin={(slot,skin)=>stage.current?.setSkin(slot,skin)} onReplay={()=>{const s=stage.current;if(!s)return;s.jump(0);s.replaceFuture(baseDrama);setBranch(null);setEnded(false);}}/>
        <InteractiveControls disabled={!loads || !cast.length || !!recording || kind !== 'novel'} assetDisabled={!loads || !!recording} context={now.text} onBranch={intervene} props={props} onProps={setProps} revision={activeBranch?.revision ?? 0}/>
        </div>
        <section className={card}>
          <h2 className="font-display text-lg font-semibold">The story</h2>
          <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Where the story comes from">
            {KINDS.map(([k, label, what]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setBefore(null); }} className={`min-h-[64px] rounded-xl border px-3 py-2 text-left text-sm ${kind === k ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'}`}><b className="block text-base">{label}</b>{what}</button>)}
          </div>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Flavor">
            {FLAVOR_LIST.map((f) => <button key={f} type="button" aria-pressed={flavor === f} onClick={() => setFlavor(f)} className={chip(flavor === f)}>{FLAVORS[f].label}</button>)}
          </div>
          {kind === 'script' ? (
            <div className="mt-4">
              <label className="block text-sm font-medium">Your script
                <textarea data-testid="script" value={draft} onChange={(e) => setDraft(e.target.value)} rows={12} spellCheck className={`${field} mt-1 py-2.5 leading-relaxed`} />
              </label>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">NAME: what they say. Before the words you can add (angry), (sad), (slaps GPT), (dances), (walks out), or a move: (points), (waves), (shrugs), (laughs), (nods), (facepalms), (shakes a fist), (hand on heart), (leans in), (jumps), (looks away). Or describe one they don't know, like (raises both hands) or (stomps a foot), and they put it together. Leave it out and they decide for themselves.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={primary} disabled={draft === script} onClick={putOn}><BookOpen className="h-4 w-4" />Put it on stage</button>
                {draft !== script && <button type="button" className={button} onClick={() => setDraft(script)}><Undo2 className="h-4 w-4" />Undo typing</button>}
                <label className={`${button} cursor-pointer`}><Upload className="h-4 w-4" />Open a script<input type="file" accept=".txt,.md,.json,.fountain" className="sr-only" data-testid="script-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void f.text().then((t) => { const p = readScript(t); if (!p.lines.length) { setNote('No lines were found in that file.'); return; } const plain = /^\s*\{/.test(t) ? `# ${p.title}\n## ${p.episode}\n\n${p.lines.map((l) => `${l.who.toUpperCase()}: ${l.how ? `(${l.how}) ` : ''}${l.text}`).join('\n')}` : t; setDraft(plain); setNote('Opened. Press Put it on stage when it reads right.'); }).catch(fail); }} /></label>
                {draft !== EPISODE && <button type="button" className={button} onClick={() => setDraft(EPISODE)}><RotateCcw className="h-4 w-4" />Before the Update</button>}
              </div>
              {notesOn(page).length > 0 && <ul aria-label="Notes on your script" className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">{notesOn(page).map((t) => <li key={t}>{t}</li>)}</ul>}
              <h3 className="mt-4 font-semibold">Who plays whom</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {page.roles.map((r) => <label key={r} className="block text-sm font-medium">{r}
                  <select className={`${field} mt-1`} data-role={r} value={roleOf[r] ?? ''} onChange={(e) => { const n = { ...parts, [r]: e.target.value }; setParts(n); remember('morph-parts', n); }}>
                    {you && <option value="*you">{youName.trim() || 'You'} (your photo)</option>}{them && <option value="*them">{themName.trim() || 'Co-star'} (their photo)</option>}
                    {cast.map((c, i) => <option key={`${c.name}-${i}`} value={c.name}>{c.name}</option>)}
                  </select></label>)}
              </div>
              {!you && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Add your photo below and you can take any of these parts.</p>}
            </div>
          ) : kind === 'novel' ? (
            <div className="mt-4">
              <label className="block text-sm font-medium">What happens?
                <textarea data-testid="wish" value={wish} onChange={(e) => setWish(e.target.value)} rows={3} maxLength={680} placeholder="My sister steals the wedding cake and the goat finds out" className={`${field} mt-1 py-2.5`} />
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={primary} disabled={!wish.trim()} onClick={askFor}><BookOpen className="h-4 w-4" />Make my story</button>
                <button type="button" className={button} onClick={surprise}><Dices className="h-4 w-4" />Surprise me</button>
              </div>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{request ? `On stage: ${request}` : 'On stage: one AutoNovel made up.'}{mem.tales().length ? ` It knows ${mem.tales().length} ${mem.tales().length === 1 ? 'story' : 'stories'} from you and can bring them back.` : ''}</p>
            </div>
          ) : inTown ? <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Everything on stage happened in the town. The flavor only changes how it is shown.</p> : (
            <>
            <div className="mt-3 flex gap-2">
              <select aria-label="Gate" className={field} value={gate} onChange={(e) => setGate(Number(e.target.value))}>
                {Array.from({ length: 64 }, (_, i) => i + 1).map((g) => <option key={g} value={g}>{glyphOf(g)} {g} · {gateOf(g).name} · {gateOf(g).title}</option>)}
              </select>
              <button type="button" className={`${button} shrink-0`} onClick={() => { setGate(sun.gate); setLine(sun.line); }}><Sun className="h-4 w-4" />Today</button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6" role="group" aria-label="Line">
              {LINE_ROLES.map((r, i) => <button key={r} type="button" aria-pressed={line === i + 1} onClick={() => setLine(i + 1)} className={`min-h-[48px] rounded-xl border px-1 text-sm ${line === i + 1 ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'}`}><b className="block">{i + 1}</b>{r}</button>)}
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Line {line} moves gate {gate} into gate {result}, {gateOf(result).name}. {cast.length > 1 ? `${otherName || 'The co-star'} plays gate ${drama.partnerGate}, across channel ${drama.channel}.` : ''}</p>

              <button type="button" className={`${button} mt-3`} onClick={surprise}><Dices className="h-4 w-4" />Surprise me</button>
            </>
          )}
          {kind === 'iching' && (
            <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
              <h3 className="font-semibold">Which I Ching</h3>
              <ul className="mt-2 space-y-2">
                {books.map((b) => (
                  <li key={b.id} className="flex gap-2">
                    <button type="button" aria-pressed={book.id === b.id} onClick={() => setBookId(b.id)} className={`min-h-[44px] flex-1 rounded-xl border px-3 text-left text-sm ${book.id === b.id ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'}`}>{b.name}<span className="block opacity-80">{coverage(b)} lines</span></button>
                    {b.id !== LEGGE.id && <button type="button" aria-label={`Remove ${b.name}`} className={button} onClick={() => dropBook(b.id)}><X className="h-4 w-4" /></button>}
                  </li>
                ))}
              </ul>
              <label className={`${button} mt-2 cursor-pointer`}><Upload className="h-4 w-4" />{reading || 'Feed it one of your books'}<input type="file" accept=".pdf,.txt,.md,.html,.htm" className="sr-only" data-testid="book" disabled={!!reading} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void feedBook(f); }} /></label>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">PDF or text. It stays in this browser.</p>
            </div>
          )}
        </section>

        <section className={card}>
          <h2 className="font-display text-lg font-semibold">Voices</h2>
          {voices.server ? <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">CosyVoice is connected and speaks every line with feeling.</p>
            : voices.state === 'open' ? <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Real voices are on. They run on this device and go into your saved videos.</p>
            : voices.state === 'opening' ? <div className="mt-2"><div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-full bg-blue-600" style={{ width: `${Math.round(voices.progress * 100)}%` }} /></div><p role="status" className="mt-1 text-sm">{voices.progress < 1 ? `Getting the voices, ${Math.round(voices.progress * 39)} of 39 MB` : 'Waking the voices up'}</p></div>
            : <><p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{voices.state === 'failed' ? 'The voices did not load. ' : ''}Until you add real voices, your device reads the lines, and saved videos have music and captions but no speech.</p><button type="button" data-testid="get-voices" className={`${primary} mt-2`} onClick={() => void getVoices()}><Download className="h-4 w-4" />{voices.state === 'failed' ? 'Try again' : 'Add real voices (39 MB, once)'}</button></>}
          {canSay && <div className="mt-3 space-y-2">
            {speakers.map(([k, label]) => <div key={k} className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 text-sm font-medium">{label}<select data-voice={k} className={`${field} mt-1`} value={voiceFor(k)} onChange={(e) => { const n = { ...voiceOf, [k]: e.target.value as VoiceName }; setVoiceOf(n); remember('morph-voices', n); }}>{VOICES.map((v, i) => <option key={v} value={v}>{v} ({i % 2 ? 'man' : 'woman'})</option>)}</select></label><button type="button" className={button} disabled={voices.state === 'opening'} onClick={() => void hear(k)}><Volume2 className="h-4 w-4" />Hear it</button>
              {voices.server && k !== 'Narrator' && <label className={`${button} cursor-pointer`}><Upload className="h-4 w-4" />{samples[k] ? 'Own voice added' : 'Use a real voice'}<input type="file" accept="audio/*" className="sr-only" data-sample={k} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void sampleFrom(f).then((x) => setSamples((p) => ({ ...p, [k]: x }))).catch(fail); }} /></label>}
              {voices.server && samples[k] && <button type="button" aria-label={`Stop using that voice for ${label}`} className={button} onClick={() => setSamples((p) => { const n = { ...p }; delete n[k]; return n; })}><X className="h-4 w-4" /></button>}</div>)}
            {voices.server && <p className="text-sm text-slate-600 dark:text-slate-400">A real voice needs 5 to 20 seconds of one person talking. Use your own, or someone who said yes to this.</p>}
          </div>}
        </section>

        <section className={card}>
          <h2 className="font-display text-lg font-semibold">How they carry themselves</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Pick a Human Design Type and they move like it. A Projector waits to be asked. A Reflector mirrors whoever just spoke.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {speakers.filter(([k]) => k !== 'Narrator').map(([k, label]) => <label key={k} className="block text-sm font-medium">{label}<select data-type={k} className={`${field} mt-1`} value={typeOf[k] ?? ''} onChange={(e) => { const n = { ...typeOf, [k]: (e.target.value || undefined) as HDType | undefined }; setTypeOf(n); remember('morph-types', n); }}><option value="">They decide</option>{TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>)}
          </div>
        </section>

        <section className={card}>
          <h2 className="font-display text-lg font-semibold">Their bodies</h2>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Bodies">{([[true, 'Whole bodies'], [false, 'Just the picture']] as const).map(([v, label]) => <button key={label} type="button" aria-pressed={bodies === v} onClick={() => { setBodies(v); remember('morph-bodies', v ? 'on' : 'off'); }} className={chip(bodies === v)}>{label}</button>)}</div>
          {bodies && <div className="mt-3 grid gap-2 sm:grid-cols-2">{speakers.filter(([k]) => k !== 'Narrator').map(([k, label]) => <label key={k} className="block text-sm font-medium">{label}<select data-build={k} className={`${field} mt-1`} value={buildOf[k] ?? ''} onChange={(e) => { const n = { ...buildOf, [k]: e.target.value || undefined }; setBuildOf(n); remember('morph-builds', n); }}><option value="">As they are</option>{BUILDS.map(([n]) => <option key={n} value={n}>{n}</option>)}</select></label>)}</div>}
        </section>

        <section className={card}>
          <h2 className="font-display text-lg font-semibold">Show them how to move</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400" data-testid="moves">{moves ? `They have watched ${moves} people move: ${movesKnown.map((k) => k.lesson.says).slice(0, 14).join(', ')}.` : 'They are watching people move.'}</p>
          <label className="mt-3 block text-sm font-medium">What is this movement?<input value={moveName} onChange={(e) => setMoveName(e.target.value)} maxLength={60} placeholder="waving, sad, dance, raises both hands" className={`${field} mt-1`} data-testid="move-name" /></label>
          <div className="mt-2 flex flex-wrap gap-2">
            <label className={`${button} cursor-pointer`}><Upload className="h-4 w-4" />Show a motion file<input type="file" accept=".bvh,.txt" className="sr-only" data-testid="move-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; void f.text().then((t) => { const k = showMove(t, moveName || f.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ')); setMoves(movesKnown.length); setMoveNote(`They learned ${k.lesson.says}. You will see it the next time it fits.`); }).catch((q: unknown) => setMoveNote(q instanceof Error ? q.message : 'That file could not be read.')); }} /></label>
            {moves > 0 && movesKnown.some((k) => k.mine) && <button type="button" className={button} onClick={() => { const k = unshow(); setMoves(movesKnown.length); setMoveNote(k ? `They forgot ${k.lesson.says}.` : ''); }}><Undo2 className="h-4 w-4" />Undo last</button>}
          </div>
          {moveNote && <p role="status" className="mt-2 text-sm font-medium">{moveNote}</p>}
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Motion files end in .bvh. The first lessons are people recorded at Carnegie Mellon.</p>
        </section>

        {shows.length > 0 && <section className={card}>
          <h2 className="font-display text-lg font-semibold">My shows</h2>
          <ul className="mt-2 space-y-2">
            {shows.map((f, i) => <li key={f.id} className="flex gap-2"><button type="button" onClick={() => { stage.current?.pause(); setPlaying(false); setWatching(i); }} className={`${button} flex-1 justify-start`}><Play className="h-4 w-4 shrink-0" /><span className="truncate">{f.title}, {f.label.toLowerCase()}</span></button><button type="button" aria-label={`Remove ${f.title}, ${f.label}`} className={button} onClick={() => void dropFilm(f.id).then(keptFilms).then((n) => { setShows(n); setNote(''); })}><X className="h-4 w-4" /></button></li>)}
          </ul>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Swipe up for the next one. They stay in this browser.</p>
        </section>}
        {watching !== null && shows.length > 0 && <ShowFeed films={shows} start={watching} onClose={() => setWatching(null)} />}

        <section className={card}>
          <h2 className="font-display text-lg font-semibold">How it looks</h2>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Look">
            {LOOKS_LIST.map(([k, label]) => <button key={k} type="button" aria-pressed={look === k} onClick={() => setLook(k)} className={chip(look === k)}>{label}</button>)}
          </div>
          {look === 'real' && !you && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Add a photo below and this becomes you, as you are.</p>}
        </section>

        <section className={card}>
          <h2 className="font-display text-lg font-semibold">Your face</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">One photo of a face, looking at the camera. It stays on this device.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className={`${you ? button : primary} cursor-pointer`}><Upload className="h-4 w-4" />{you ? 'Change photo' : 'Choose photo'}<input type="file" accept="image/*" className="sr-only" data-testid="photo" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void readFile(f).then(takePhoto).catch(fail); }} /></label>
            {!you && <button type="button" className={button} onClick={() => void takePhoto(IMG_NEON_COURIER).then(() => setYou((p) => p && { ...p, anchors: { eyeL: [0.452, 0.321], eyeR: [0.5, 0.319], mouth: [0.479, 0.3525] } })).catch(fail)}>Try a sample face</button>}
            {you && <button type="button" className={button} onClick={() => setEditDots((v) => !v)}>{editDots ? 'Done' : 'Adjust face dots'}</button>}
            {you && <button type="button" className={button} onClick={() => setYou(null)}><X className="h-4 w-4" />Remove</button>}
          </div>
          {you && editDots && (
            <div className="mt-3">
              <p className="mb-2 text-sm text-slate-600 dark:text-slate-400">Drag the blue dots onto the eyes and the red dot onto the mouth.</p>
              <FaceDots picture={you} label="Your photo" onChange={(anchors) => setYou({ ...you, anchors })} />
            </div>
          )}
          {you && <label className="mt-3 block text-sm font-medium">Name in the story<input id="you-name" value={youName} maxLength={18} onChange={(e) => setYouName(e.target.value)} className={`${field} mt-1`} /></label>}
          {you && !self && (
            <label className="mt-3 block text-sm font-medium">How much of you shows: {Math.round(amount * 100)}%
              <input type="range" min={0.2} max={1} step={0.05} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="mt-1 h-8 w-full accent-blue-600" />
            </label>
          )}
        </section>

        <section className={card}>
          <h2 className="font-display text-lg font-semibold">Who you become</h2>
          <div className="relative mt-3 flex gap-2 overflow-x-auto pb-1">
            {you && <button type="button" aria-pressed={!!self} onClick={() => setAsSelf(true)} className={`w-24 shrink-0 overflow-hidden rounded-xl border-2 text-left ${self ? 'border-blue-600' : 'border-transparent'}`}><CastThumb character={{ ...you, name: 'You', matte: new Uint8Array() }} /><span className="block truncate px-1.5 py-1 text-sm">As yourself</span></button>}
            {cast.map((c, i) => (
              <button key={`${c.name}-${i}`} type="button" aria-pressed={i === lead && !self} onClick={() => { setLead(i); setAsSelf(false); }} className={`w-24 shrink-0 overflow-hidden rounded-xl border-2 text-left ${i === lead && !self ? 'border-blue-600' : 'border-transparent'}`}>
                <CastThumb character={c} />
                <span className="block truncate px-1.5 py-1 text-sm">{c.name}</span>
              </button>
            ))}
            <label className="flex w-24 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 text-center text-sm text-slate-600 dark:border-slate-700 dark:text-slate-400"><ImagePlus className="h-5 w-5" />Add yours<input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void addCharacter(f); }} /></label>
          </div>
          {cast[lead] && !Object.values(KNOWN).some((k) => k.anchors === cast[lead].anchors) && (
            <div className="mt-3"><p className="mb-2 text-sm text-slate-600 dark:text-slate-400">Set the dots on this character's eyes and mouth. A plain background cuts out best.</p><FaceDots picture={cast[lead]} label={cast[lead].name} onChange={moveCharacterDots} /></div>
          )}
        </section>

        <section className={card}>
          <h2 className="font-display text-lg font-semibold">The co-star</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{them ? 'Ask them first. Their photo stays on this device too.' : self ? `Add a second photo so both of you look real. Until then ${drawnOther?.name ?? 'a drawn character'} plays opposite you.` : `${drawnOther?.name ?? 'A drawn character'} plays opposite you, or add a photo of someone who said yes.`}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label className={`${them ? button : primary} cursor-pointer`}><Upload className="h-4 w-4" />{them ? 'Change photo' : 'Choose photo'}<input type="file" accept="image/*" className="sr-only" data-testid="costar" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void takeCoStar(f).catch(fail); }} /></label>
            {them && <button type="button" className={button} onClick={() => setThemDots((v) => !v)}>{themDots ? 'Done' : 'Adjust face dots'}</button>}
            {them && <button type="button" className={button} onClick={() => setThem(null)}><X className="h-4 w-4" />Remove</button>}
          </div>
          {them && (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="How the co-star looks">
                {([[true, 'As themselves'], [false, `Drawn as ${drawnOther?.name ?? 'a character'}`]] as const).map(([v, label]) => <button key={label} type="button" aria-pressed={themReal === v} onClick={() => setThemReal(v)} className={`min-h-[44px] rounded-xl border px-2 text-sm font-medium ${themReal === v ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 dark:border-slate-700'}`}>{label}</button>)}
              </div>
              <label className="mt-3 block text-sm font-medium">Name in the story<input id="costar-name" value={themName} maxLength={18} onChange={(e) => setThemName(e.target.value)} className={`${field} mt-1`} /></label>
              {themDots && <div className="mt-3"><p className="mb-2 text-sm text-slate-600 dark:text-slate-400">Drag the blue dots onto the eyes and the red dot onto the mouth.</p><FaceDots picture={them} label="Co-star photo" onChange={(anchors) => setThem({ ...them, anchors })} /></div>}
            </>
          )}
        </section>

        <section className={card}>
          <h2 className="font-display text-lg font-semibold">Teach the swarm</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Words become lines in the drama. Pictures change the colours of its places.</p>
          <textarea aria-label="Something for the swarm to learn" data-testid="teach" value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Paste a story, a memory, a page of notes" className={`${field} mt-3 py-2.5`} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={primary} disabled={!text.trim()} onClick={() => teachText(text, text.trim().slice(0, 40))}><BookOpen className="h-4 w-4" />Teach it</button>
            <label className={`${button} cursor-pointer`}><Upload className="h-4 w-4" />Files or pictures<input type="file" multiple accept="image/*,.txt,.md,.csv,.json,.html,.htm,.srt,.js,.ts,.py,text/*" className="sr-only" onChange={(e) => { const f = e.target.files; void teachFiles(f).then(() => { e.target.value = ''; }); }} /></label>
            {mem.sources.length > 0 && <button type="button" className={button} onClick={() => forget(mem.sources[mem.sources.length - 1].id)}><Undo2 className="h-4 w-4" />Undo last</button>}
          </div>
          {heard && <p role="status" className="mt-3 text-sm font-medium text-blue-700 dark:text-blue-300">{heard} The drama is set there now.</p>}
          {mind.lessons.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><p className="min-w-0 flex-1">Acting it has learned: {mind.known.slice(0, 6).map(([m, n]) => `${MOVES[m].says} ${n}`).join(', ') || 'what you did not like'}.</p><button type="button" className={button} onClick={() => { mind.back(); setTaught((n) => n + 1); }}><Undo2 className="h-4 w-4" />Undo last lesson</button></div>}
          {hairLessons().length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2 text-sm" data-testid="hair"><p className="min-w-0 flex-1">It learned hair from {hairLessons().length === 1 ? 'one of your photos' : `${hairLessons().length} of your photos`}. It keeps the pattern, not the photo.</p><button type="button" className={button} onClick={() => { unlearnHair(); setFaces((n) => n + 1); }}><Undo2 className="h-4 w-4" />Forget the last one</button></div>}
          {mem.sources.length > 0 && (
            <>
              <p className="mt-3 text-sm">{stats.words} new words, {stats.sentences} sentences, {stats.pictures} pictures, {stats.frames} sentence patterns.</p>
              <div className="mt-2 grid grid-cols-8 gap-1 sm:grid-cols-[repeat(16,minmax(0,1fr))]" aria-label="Where it has grown">
                {Array.from({ length: 64 }, (_, i) => i + 1).map((g) => { const n = stats.gates.get(g) ?? 0; return <button key={g} type="button" onClick={() => setGate(g)} aria-label={`Gate ${g}, ${gateOf(g).name}, ${n} learned`} title={`${g} ${gateOf(g).name}: ${n}`} className={`h-9 rounded-md text-xs ${g === gate ? 'ring-2 ring-blue-600' : ''} ${n ? 'font-semibold text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`} style={n ? { background: `rgb(37 99 235 / ${Math.min(1, 0.55 + n * 0.09)})` } : undefined}>{g}</button>; })}
              </div>
              <ul className="mt-3 divide-y divide-slate-200 text-sm dark:divide-slate-800">
                {mem.sources.map((s) => <li key={s.id} className="flex items-center gap-2 py-1"><span className="min-w-0 flex-1 truncate">{s.name}</span><button type="button" aria-label={`Forget ${s.name}`} onClick={() => forget(s.id)} className="flex h-11 w-11 items-center justify-center text-slate-500 hover:text-rose-600"><X className="h-4 w-4" /></button></li>)}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function CastThumb({ character }: { character: Character }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const { canvas, anchors } = character, s = Math.abs(anchors.mouth[1] - (anchors.eyeL[1] + anchors.eyeR[1]) / 2) * canvas.height * 5.2;
    const x = ((anchors.eyeL[0] + anchors.eyeR[0]) / 2) * canvas.width, y = ((anchors.eyeL[1] + anchors.eyeR[1]) / 2) * canvas.height;
    (c.getContext('2d') as CanvasRenderingContext2D).drawImage(canvas, x - s / 2, y - s * 0.42, s, s, 0, 0, c.width, c.height);
  }, [character]);
  return <canvas ref={ref} width={180} height={180} className="block aspect-square w-full bg-slate-200 dark:bg-slate-800" />;
}
