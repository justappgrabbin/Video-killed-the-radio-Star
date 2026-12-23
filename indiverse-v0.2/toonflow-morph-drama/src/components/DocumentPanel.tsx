import { useState } from 'react';
import { Clapperboard, Loader2, Plus, Send, Sparkles, User, MapPin, Box } from 'lucide-react';
import type { AssetItem, StoryboardShot, ToonflowProject } from '../types/toonflow';
import { createId } from '../lib/storage';

interface DocumentPanelProps {
  project: ToonflowProject;
  onUpdateProject: (updater: (prev: ToonflowProject) => ToonflowProject) => void;
  onPushShotsToCanvas: (shots: StoryboardShot[]) => void;
  onInsertAssetToCanvas: (asset: AssetItem) => void;
}

export function DocumentPanel({
  project,
  onUpdateProject,
  onPushShotsToCanvas,
  onInsertAssetToCanvas,
}: DocumentPanelProps) {
  const [storyDraft, setStoryDraft] = useState(project.sourceStory);
  const [breakingDown, setBreakingDown] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeEpisode = project.episodes[0] ?? {
    id: 'ep-1',
    episodeNumber: 1,
    title: 'Episode 1',
    summary: '',
    scriptBody: '',
    shots: [],
  };

  const handleBreakdown = async () => {
    if (!storyDraft.trim() || breakingDown) return;
    setBreakingDown(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/ai/script-breakdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          story: storyDraft,
          style: project.style,
          aspectRatio: project.aspectRatio,
          projectTitle: project.name,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to generate script breakdown');
      }

      const nextAssets: AssetItem[] = Array.isArray(data.assets)
        ? data.assets.map((a: Omit<AssetItem, 'id'>) => ({
            ...a,
            id: createId('asset'),
            tags: Array.isArray(a.tags) ? a.tags : [],
          }))
        : project.assets;

      const nextShots: StoryboardShot[] = Array.isArray(data.shots)
        ? data.shots.map((s: Omit<StoryboardShot, 'id' | 'status'>, idx: number) => ({
            ...s,
            id: createId('shot'),
            shotNumber: s.shotNumber || idx + 1,
            status: 'planned',
          }))
        : [];

      onUpdateProject((prev) => ({
        ...prev,
        sourceStory: storyDraft,
        description: data.logline || prev.description,
        assets: nextAssets,
        episodes: [
          {
            id: activeEpisode.id,
            episodeNumber: 1,
            title: data.episodeTitle || 'Episode 1',
            summary: data.episodeSummary || '',
            scriptBody: data.scriptBody || '',
            shots: nextShots,
          },
          ...prev.episodes.slice(1),
        ],
        updatedAt: new Date().toISOString(),
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Breakdown failed');
    } finally {
      setBreakingDown(false);
    }
  };

  const handleAddBlankShot = () => {
    const nextNum = activeEpisode.shots.length + 1;
    const newShot: StoryboardShot = {
      id: createId('shot'),
      shotNumber: nextNum,
      sceneTitle: `Scene ${nextNum}`,
      cameraShot: 'Medium Shot',
      cameraMove: 'Static',
      durationSec: 4,
      visualPrompt: '',
      dialogue: '',
      characters: [],
      sceneAsset: '',
      status: 'planned',
    };
    onUpdateProject((prev) => ({
      ...prev,
      episodes: prev.episodes.length
        ? prev.episodes.map((ep, idx) =>
            idx === 0 ? { ...ep, shots: [...ep.shots, newShot] } : ep
          )
        : [{ ...activeEpisode, shots: [newShot] }],
    }));
  };

  const updateShot = (shotId: string, patch: Partial<StoryboardShot>) => {
    onUpdateProject((prev) => ({
      ...prev,
      episodes: prev.episodes.map((ep, idx) =>
        idx === 0
          ? {
              ...ep,
              shots: ep.shots.map((s) => (s.id === shotId ? { ...s, ...patch } : s)),
            }
          : ep
      ),
    }));
  };

  return (
    <div className="grid h-full grid-cols-1 gap-3 overflow-y-auto p-3 md:gap-4 md:p-4 lg:grid-cols-12">
      {/* Left Pane: Story Source & Screenplay */}
      <div className="flex flex-col gap-3 md:gap-4 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 md:p-4 dark:border-slate-800 dark:bg-[#161922]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Story &amp; Novel Source
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paste prose or a pitch to extract script, cast, and shots.
              </p>
            </div>
            <button
              type="button"
              onClick={handleBreakdown}
              disabled={!storyDraft.trim() || breakingDown}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0 md:h-9 md:min-h-0"
            >
              {breakingDown ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Breakdown</span>
                </>
              )}
            </button>
          </div>

          <textarea
            rows={5}
            value={storyDraft}
            onChange={(e) => {
              setStoryDraft(e.target.value);
              onUpdateProject((prev) => ({ ...prev, sourceStory: e.target.value }));
            }}
            placeholder="Describe your short drama episode or paste novel chapters..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-100"
          />

          {errorMsg && (
            <p className="mt-2 text-xs text-red-600 dark:text-red-400" role="alert">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Episode Screenplay Editor */}
        <div className="flex flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#161922]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {activeEpisode.title}
            </h2>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Screenplay
            </span>
          </div>
          {activeEpisode.summary && (
            <p className="mb-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {activeEpisode.summary}
            </p>
          )}
          <textarea
            value={activeEpisode.scriptBody}
            onChange={(e) => {
              const val = e.target.value;
              onUpdateProject((prev) => ({
                ...prev,
                episodes: prev.episodes.length
                  ? prev.episodes.map((ep, idx) =>
                      idx === 0 ? { ...ep, scriptBody: val } : ep
                    )
                  : [{ ...activeEpisode, scriptBody: val }],
              }));
            }}
            rows={14}
            placeholder="INT. COURTYARD - NIGHT..."
            className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200"
          />
        </div>
      </div>

      {/* Right Pane: Extracted Cast/Scenes & Storyboard Shot Table */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        {/* Extracted Assets Strip */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#161922]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Cast, Locations &amp; Props
            </h2>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {project.assets.length} extracted
            </span>
          </div>

          {project.assets.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Run AI Breakdown to automatically extract characters, locations, and props from your story.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {project.assets.map((asset) => (
                <div
                  key={asset.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    {asset.imageUrl ? (
                      <img
                        src={asset.imageUrl}
                        alt={asset.name}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {asset.category === 'character' ? (
                          <User className="h-4 w-4" />
                        ) : asset.category === 'scene' ? (
                          <MapPin className="h-4 w-4" />
                        ) : (
                          <Box className="h-4 w-4" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {asset.name}
                      </p>
                      <p className="truncate text-[11px] capitalize text-slate-500 dark:text-slate-400">
                        {asset.category} · {asset.description}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInsertAssetToCanvas(asset)}
                    className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-500 hover:text-blue-600 whitespace-nowrap shrink-0 md:min-h-0 md:px-2.5 md:py-1 md:text-[11px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    + Canvas
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Storyboard Shot Breakdown */}
        <div className="flex flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-3.5 md:p-4 dark:border-slate-800 dark:bg-[#161922]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Clapperboard className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Storyboard Shot List
              </h2>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {activeEpisode.shots.length} shots ·{' '}
                {activeEpisode.shots.reduce((s, x) => s + x.durationSec, 0)}s total
              </span>
            </div>

            <div className="flex w-full items-center gap-2 sm:w-auto">
              <button
                type="button"
                onClick={handleAddBlankShot}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 sm:flex-initial md:h-8 md:min-h-0 md:px-2.5 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Shot</span>
              </button>
              <button
                type="button"
                disabled={activeEpisode.shots.length === 0}
                onClick={() => onPushShotsToCanvas(activeEpisode.shots)}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-blue-600 disabled:opacity-45 whitespace-nowrap shrink-0 sm:flex-initial md:h-8 md:min-h-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-blue-500 dark:hover:text-white"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Push All to Canvas</span>
              </button>
            </div>
          </div>

          {activeEpisode.shots.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No storyboard shots yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Click AI Breakdown or Add Shot to populate your shot list.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeEpisode.shots.map((shot) => (
                <div
                  key={shot.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                        SHOT {String(shot.shotNumber).padStart(2, '0')}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {shot.sceneTitle}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {shot.cameraShot} / {shot.cameraMove}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {shot.durationSec}s
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onPushShotsToCanvas([shot])}
                      className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-500 hover:text-blue-600 whitespace-nowrap shrink-0 md:min-h-0 md:px-2.5 md:py-1 md:text-[11px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      Send to Canvas
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    {shot.previewImageUrl && (
                      <img
                        src={shot.previewImageUrl}
                        alt={shot.sceneTitle}
                        referrerPolicy="no-referrer"
                        className="h-20 w-full rounded-lg object-cover sm:col-span-3"
                      />
                    )}
                    <div className={shot.previewImageUrl ? 'space-y-1.5 sm:col-span-9' : 'space-y-1.5 sm:col-span-12'}>
                      <input
                        type="text"
                        value={shot.visualPrompt}
                        onChange={(e) => updateShot(shot.id, { visualPrompt: e.target.value })}
                        placeholder="Visual prompt..."
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      />
                      <input
                        type="text"
                        value={shot.dialogue}
                        onChange={(e) => updateShot(shot.id, { dialogue: e.target.value })}
                        placeholder="Dialogue or narration..."
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
