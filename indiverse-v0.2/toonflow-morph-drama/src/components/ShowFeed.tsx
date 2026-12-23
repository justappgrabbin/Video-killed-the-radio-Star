import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import type { Film } from '../swarm/films';

/** Watching: one show fills the screen, swipe up for the next. After MiniTV's ForYouPage: only the one in view plays, and a finished one moves on. */
export function ShowFeed({ films, start, onClose }: { films: Film[]; start: number; onClose(): void }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState(start), [urls, setUrls] = useState<string[]>([]);
  useEffect(() => { const u = films.map((f) => URL.createObjectURL(f.blob)); setUrls(u); return () => u.forEach((x) => URL.revokeObjectURL(x)); }, [films]);
  const go = (i: number) => { if (i >= 0 && i < films.length) box.current?.children[i]?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  useEffect(() => { if (urls.length) box.current?.children[start]?.scrollIntoView(); }, [urls, start]);
  useEffect(() => { box.current?.querySelectorAll('video').forEach((v) => { if (Number(v.dataset.i) === at) void v.play().catch(() => undefined); else v.pause(); }); }, [at, urls]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowDown') { e.preventDefault(); go(at + 1); } if (e.key === 'ArrowUp') { e.preventDefault(); go(at - 1); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  const round = 'flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white disabled:opacity-35';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="My shows" className="fixed inset-0 z-[100] bg-black">
      <div ref={box} data-testid="feed" className="h-full snap-y snap-mandatory overflow-y-auto" onScroll={(e) => { const i = Math.round(e.currentTarget.scrollTop / e.currentTarget.clientHeight); if (i !== at) setAt(i); }}>
        {films.map((f, i) => (
          <div key={f.id} className="relative flex h-full snap-start items-center justify-center">
            {Math.abs(i - at) <= 2 && urls[i] && <video data-i={i} src={urls[i]} playsInline controls className="h-full max-w-full" onEnded={() => go(i + 1)} />}
            <p className="pointer-events-none absolute left-4 right-16 top-4 text-base font-semibold text-white [text-shadow:0_1px_6px_#000]">{f.title}<span className="block text-sm font-normal">{f.label}</span></p>
          </div>
        ))}
      </div>
      <button type="button" aria-label="Close" autoFocus onClick={onClose} className={`${round} absolute right-3 top-3`}><X className="h-5 w-5" /></button>
      {films.length > 1 && <div className="absolute right-3 top-1/2 flex -translate-y-1/2 flex-col gap-2"><button type="button" aria-label="Previous show" disabled={at === 0} onClick={() => go(at - 1)} className={round}><ChevronUp className="h-5 w-5" /></button><button type="button" aria-label="Next show" disabled={at === films.length - 1} onClick={() => go(at + 1)} className={round}><ChevronDown className="h-5 w-5" /></button></div>}
    </div>, document.body);
}
