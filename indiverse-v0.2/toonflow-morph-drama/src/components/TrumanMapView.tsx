import { useMemo, useState } from 'react';
import { Camera, CloudRain, CloudFog, Moon, Plus, Send, Sun, Sunrise, Sunset, Trash2, User, Box } from 'lucide-react';
import type { PrevisEntity, PrevisStageState } from '../types/toonflow';
import { createId } from '../lib/storage';

interface TrumanMapViewProps {
  stage: PrevisStageState;
  onChangeStage: (next: PrevisStageState) => void;
  onExportShotToCanvas: (summary: {
    title: string;
    time: PrevisStageState['timeOfDay'];
    weather: PrevisStageState['weather'];
    camera: string;
    svgMarkup: string;
    prompt: string;
  }) => void;
}

const PRESET_CONFIG: Record<
  PrevisStageState['cameraPreset'],
  { label: string; azimuth: number; pitch: number; focal: number }
> = {
  wide: { label: 'Wide Establishing', azimuth: 25, pitch: 18, focal: 24 },
  ots: { label: 'Over-the-Shoulder', azimuth: 42, pitch: 12, focal: 35 },
  'low-hero': { label: 'Low Angle Hero', azimuth: -18, pitch: 6, focal: 28 },
  'top-down': { label: 'Top-Down Blocking', azimuth: 0, pitch: 58, focal: 35 },
};

const SKY_GRADIENTS: Record<PrevisStageState['timeOfDay'], [string, string, string]> = {
  dawn: ['#1e293b', '#7c3aed', '#f59e0b'],
  day: ['#0284c7', '#38bdf8', '#e0f2fe'],
  dusk: ['#1e1b4b', '#be185d', '#fb923c'],
  night: ['#050814', '#0f172a', '#1e293b'],
};

export function TrumanMapView({
  stage,
  onChangeStage,
  onExportShotToCanvas,
}: TrumanMapViewProps) {
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(
    stage.entities[0]?.id ?? null
  );

  const selectedEntity = useMemo(
    () => stage.entities.find((e) => e.id === selectedEntityId) ?? null,
    [stage.entities, selectedEntityId]
  );

  const projectPoint = (x: number, y: number, z: number) => {
    const radAz = (stage.cameraAzimuth * Math.PI) / 180;
    const radPitch = (stage.cameraPitch * Math.PI) / 180;
    const rx = x * Math.cos(radAz) - z * Math.sin(radAz);
    const rz = x * Math.sin(radAz) + z * Math.cos(radAz);
    const ry = y * Math.cos(radPitch) - rz * Math.sin(radPitch);
    const depth = y * Math.sin(radPitch) + rz * Math.cos(radPitch);
    const fovScale = (stage.focalLengthMm / 35) * (420 / Math.max(160, 340 + depth));
    return {
      sx: 400 + rx * fovScale * 2.2,
      sy: 270 - ry * fovScale * 2.2,
      scale: fovScale,
      depth,
    };
  };

  const sortedEntities = useMemo(() => {
    return [...stage.entities]
      .map((entity) => ({
        entity,
        proj: projectPoint(entity.x, 0, entity.z),
      }))
      .sort((a, b) => b.proj.depth - a.proj.depth);
  }, [stage]);

  const sky = SKY_GRADIENTS[stage.timeOfDay];

  const updateEntity = (id: string, patch: Partial<PrevisEntity>) => {
    onChangeStage({
      ...stage,
      entities: stage.entities.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    });
  };

  const addEntity = (kind: 'actor' | 'prop') => {
    const count = stage.entities.filter((e) => e.kind === kind).length + 1;
    const next: PrevisEntity = {
      id: createId('ent'),
      name: kind === 'actor' ? `Actor ${count}` : `Prop ${count}`,
      kind,
      x: Math.round((Math.random() - 0.5) * 60),
      z: Math.round((Math.random() - 0.5) * 60),
      rotation: 0,
      color: kind === 'actor' ? '#3b82f6' : '#f59e0b',
      pose: kind === 'actor' ? 'Standing' : undefined,
    };
    onChangeStage({ ...stage, entities: [...stage.entities, next] });
    setSelectedEntityId(next.id);
  };

  const removeEntity = (id: string) => {
    const remaining = stage.entities.filter((e) => e.id !== id);
    onChangeStage({ ...stage, entities: remaining });
    if (selectedEntityId === id) {
      setSelectedEntityId(remaining[0]?.id ?? null);
    }
  };

  const handleExport = () => {
    const svgLines: string[] = [];
    svgLines.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">`);
    svgLines.push(
      `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${sky[0]}"/><stop offset="55%" stop-color="${sky[1]}"/><stop offset="100%" stop-color="${sky[2]}"/></linearGradient></defs>`
    );
    svgLines.push(`<rect width="800" height="450" fill="url(#sky)"/>`);
    svgLines.push(`<rect x="0" y="220" width="800" height="230" fill="#0f172a" opacity="0.65"/>`);

    for (const { entity, proj } of sortedEntities) {
      const h = (entity.kind === 'actor' ? 68 : 42) * proj.scale;
      const w = (entity.kind === 'actor' ? 24 : 36) * proj.scale;
      svgLines.push(
        `<ellipse cx="${proj.sx.toFixed(1)}" cy="${proj.sy.toFixed(1)}" rx="${(w * 0.7).toFixed(1)}" ry="${(w * 0.25).toFixed(1)}" fill="rgba(0,0,0,0.45)"/>`
      );
      if (entity.kind === 'actor') {
        svgLines.push(
          `<rect x="${(proj.sx - w / 2).toFixed(1)}" y="${(proj.sy - h).toFixed(1)}" width="${w.toFixed(1)}" height="${(h * 0.75).toFixed(1)}" rx="6" fill="${entity.color}"/>`
        );
        svgLines.push(
          `<circle cx="${proj.sx.toFixed(1)}" cy="${(proj.sy - h - w * 0.35).toFixed(1)}" r="${(w * 0.42).toFixed(1)}" fill="#e2e8f0"/>`
        );
      } else {
        svgLines.push(
          `<rect x="${(proj.sx - w / 2).toFixed(1)}" y="${(proj.sy - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${entity.color}"/>`
        );
      }
    }

    if (stage.weather === 'rain') {
      for (let i = 0; i < 36; i++) {
        const rx = (i * 23) % 800;
        const ry = (i * 37) % 420;
        svgLines.push(
          `<line x1="${rx}" y1="${ry}" x2="${rx - 8}" y2="${ry + 28}" stroke="rgba(186,230,253,0.45)" stroke-width="1.5"/>`
        );
      }
    } else if (stage.weather === 'mist') {
      svgLines.push(`<rect x="0" y="210" width="800" height="240" fill="rgba(226,232,240,0.22)"/>`);
    }
    svgLines.push(`</svg>`);

    const actorNames = stage.entities.map((e) => `${e.name} (${e.kind})`).join(', ');
    onExportShotToCanvas({
      title: `Previs · ${PRESET_CONFIG[stage.cameraPreset].label}`,
      time: stage.timeOfDay,
      weather: stage.weather,
      camera: `${PRESET_CONFIG[stage.cameraPreset].label} · ${stage.focalLengthMm}mm`,
      svgMarkup: svgLines.join(''),
      prompt: `${PRESET_CONFIG[stage.cameraPreset].label} shot (${stage.focalLengthMm}mm lens), ${stage.timeOfDay} lighting, ${stage.weather} atmosphere, staging: ${actorNames}`,
    });
  };

  // Grid lines projected onto stage floor
  const gridLines = useMemo(() => {
    const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (let v = -100; v <= 100; v += 25) {
      const a = projectPoint(v, 0, -100);
      const b = projectPoint(v, 0, 100);
      lines.push({ x1: a.sx, y1: a.sy, x2: b.sx, y2: b.sy });
      const c = projectPoint(-100, 0, v);
      const d = projectPoint(100, 0, v);
      lines.push({ x1: c.sx, y1: c.sy, x2: d.sx, y2: d.sy });
    }
    return lines;
  }, [stage.cameraAzimuth, stage.cameraPitch, stage.focalLengthMm]);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 md:gap-4 md:p-4 lg:flex-row lg:overflow-hidden">
      {/* 3D Viewport */}
      <div className="flex shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 lg:flex-1 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3 py-2.5 text-slate-200 md:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <Camera className="h-4 w-4 text-blue-400" />
            <span className="text-sm font-semibold">TrumanMap 3D Previs Stage</span>
            <span className="font-mono text-xs text-slate-400">
              {stage.focalLengthMm}mm · Az {stage.cameraAzimuth}° · Pitch {stage.cameraPitch}°
            </span>
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 md:min-h-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Export Shot to Canvas</span>
          </button>
        </div>

        <div className="relative aspect-video min-h-[220px] w-full overflow-hidden lg:aspect-auto lg:min-h-0 lg:flex-1">
          <svg
            viewBox="0 0 800 450"
            className="h-full w-full select-none"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <linearGradient id="trumanSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={sky[0]} />
                <stop offset="58%" stopColor={sky[1]} />
                <stop offset="100%" stopColor={sky[2]} />
              </linearGradient>
            </defs>

            <rect width="800" height="450" fill="url(#trumanSky)" />
            <rect x="0" y="210" width="800" height="240" fill="#0b1120" opacity="0.58" />

            {/* Perspective Ground Grid */}
            <g stroke="rgba(148, 163, 184, 0.25)" strokeWidth="1">
              {gridLines.map((l, idx) => (
                <line key={idx} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
              ))}
            </g>

            {/* Stage Entities */}
            {sortedEntities.map(({ entity, proj }) => {
              const isSelected = entity.id === selectedEntityId;
              const h = (entity.kind === 'actor' ? 68 : 40) * proj.scale;
              const w = (entity.kind === 'actor' ? 24 : 36) * proj.scale;
              const dirRad = ((entity.rotation + stage.cameraAzimuth) * Math.PI) / 180;
              const lookX = proj.sx + Math.sin(dirRad) * 26 * proj.scale;
              const lookY = proj.sy + Math.cos(dirRad) * 10 * proj.scale;

              return (
                <g
                  key={entity.id}
                  onClick={() => setSelectedEntityId(entity.id)}
                  className="cursor-pointer"
                >
                  <ellipse
                    cx={proj.sx}
                    cy={proj.sy}
                    rx={w * 0.72}
                    ry={w * 0.26}
                    fill="rgba(0,0,0,0.45)"
                  />
                  {isSelected && (
                    <ellipse
                      cx={proj.sx}
                      cy={proj.sy}
                      rx={w * 0.95}
                      ry={w * 0.36}
                      fill="none"
                      stroke="#60a5fa"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                  )}
                  {entity.kind === 'actor' && (
                    <line
                      x1={proj.sx}
                      y1={proj.sy}
                      x2={lookX}
                      y2={lookY}
                      stroke="#93c5fd"
                      strokeWidth="2"
                    />
                  )}
                  {entity.kind === 'actor' ? (
                    <>
                      <rect
                        x={proj.sx - w / 2}
                        y={proj.sy - h}
                        width={w}
                        height={h * 0.74}
                        rx={5}
                        fill={entity.color}
                        stroke={isSelected ? '#ffffff' : 'rgba(255,255,255,0.25)'}
                        strokeWidth={isSelected ? 2 : 1}
                      />
                      <circle
                        cx={proj.sx}
                        cy={proj.sy - h - w * 0.35}
                        r={w * 0.4}
                        fill="#e2e8f0"
                        stroke={isSelected ? '#60a5fa' : 'none'}
                        strokeWidth={2}
                      />
                    </>
                  ) : (
                    <rect
                      x={proj.sx - w / 2}
                      y={proj.sy - h}
                      width={w}
                      height={h}
                      rx={4}
                      fill={entity.color}
                      stroke={isSelected ? '#ffffff' : 'rgba(255,255,255,0.25)'}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                  )}
                  <text
                    x={proj.sx}
                    y={proj.sy + 18}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="11"
                    fontFamily="DM Sans, sans-serif"
                  >
                    {entity.name}
                  </text>
                </g>
              );
            })}

            {/* Weather Overlays */}
            {stage.weather === 'rain' && (
              <g stroke="rgba(186, 230, 253, 0.38)" strokeWidth="1.3">
                {Array.from({ length: 42 }).map((_, i) => {
                  const rx = (i * 47 + 19) % 800;
                  const ry = (i * 61 + 11) % 430;
                  return <line key={i} x1={rx} y1={ry} x2={rx - 8} y2={ry + 28} />;
                })}
              </g>
            )}
            {stage.weather === 'mist' && (
              <rect x="0" y="220" width="800" height="230" fill="rgba(226, 232, 240, 0.16)" />
            )}

            {/* Safe Frame Reticle */}
            <rect
              x="24"
              y="20"
              width="752"
              height="410"
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeDasharray="6 6"
            />
          </svg>
        </div>
      </div>

      {/* Stage Inspector Sidebar */}
      <aside className="flex w-full shrink-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 lg:w-80 lg:overflow-y-auto dark:border-slate-800 dark:bg-[#161922]">
        {/* Time & Weather */}
        <div>
          <h3 className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Atmosphere &amp; Time
          </h3>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'dawn', label: 'Dawn', icon: Sunrise },
                { id: 'day', label: 'Day', icon: Sun },
                { id: 'dusk', label: 'Dusk', icon: Sunset },
                { id: 'night', label: 'Night', icon: Moon },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeStage({ ...stage, timeOfDay: t.id })}
                  className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[11px] font-medium transition-colors ${
                    stage.timeOfDay === t.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'clear', label: 'Clear', icon: Sun },
                { id: 'rain', label: 'Rain', icon: CloudRain },
                { id: 'mist', label: 'Mist', icon: CloudFog },
              ] as const
            ).map((w) => {
              const Icon = w.icon;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onChangeStage({ ...stage, weather: w.id })}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                    stage.weather === w.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{w.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Camera Controls */}
        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <h3 className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            Camera Rig
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(PRESET_CONFIG) as Array<PrevisStageState['cameraPreset']>).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  const cfg = PRESET_CONFIG[preset];
                  onChangeStage({
                    ...stage,
                    cameraPreset: preset,
                    cameraAzimuth: cfg.azimuth,
                    cameraPitch: cfg.pitch,
                    focalLengthMm: cfg.focal,
                  });
                }}
                className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors truncate ${
                  stage.cameraPreset === preset
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {PRESET_CONFIG[preset].label}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-2.5">
            <label className="block text-xs text-slate-600 dark:text-slate-400">
              <div className="mb-1 flex justify-between">
                <span>Orbit Azimuth</span>
                <span className="font-mono">{stage.cameraAzimuth}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                value={stage.cameraAzimuth}
                onChange={(e) => onChangeStage({ ...stage, cameraAzimuth: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </label>

            <label className="block text-xs text-slate-600 dark:text-slate-400">
              <div className="mb-1 flex justify-between">
                <span>Camera Pitch</span>
                <span className="font-mono">{stage.cameraPitch}°</span>
              </div>
              <input
                type="range"
                min={2}
                max={70}
                value={stage.cameraPitch}
                onChange={(e) => onChangeStage({ ...stage, cameraPitch: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </label>

            <label className="block text-xs text-slate-600 dark:text-slate-400">
              <div className="mb-1 flex justify-between">
                <span>Focal Length</span>
                <span className="font-mono">{stage.focalLengthMm}mm</span>
              </div>
              <input
                type="range"
                min={18}
                max={85}
                value={stage.focalLengthMm}
                onChange={(e) => onChangeStage({ ...stage, focalLengthMm: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </label>
          </div>
        </div>

        {/* Stage Blocking Entities */}
        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Stage Stand-Ins
            </h3>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => addEntity('actor')}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 md:min-h-0 md:px-2 md:text-[11px] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3 w-3" />
                Actor
              </button>
              <button
                type="button"
                onClick={() => addEntity('prop')}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 md:min-h-0 md:px-2 md:text-[11px] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3 w-3" />
                Prop
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {stage.entities.map((ent) => (
              <div
                key={ent.id}
                onClick={() => setSelectedEntityId(ent.id)}
                className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-xs ${
                  selectedEntityId === ent.id
                    ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-950/30'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  {ent.kind === 'actor' ? (
                    <User className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                  ) : (
                    <Box className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                  )}
                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                    {ent.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeEntity(ent.id);
                  }}
                  aria-label={`Remove ${ent.name}`}
                  className="rounded p-1 text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {selectedEntity && (
            <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
              <input
                type="text"
                value={selectedEntity.name}
                onChange={(e) => updateEntity(selectedEntity.id, { name: e.target.value })}
                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <label className="block text-[11px] text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Stage X</span>
                  <span className="font-mono">{selectedEntity.x}</span>
                </div>
                <input
                  type="range"
                  min={-90}
                  max={90}
                  value={selectedEntity.x}
                  onChange={(e) => updateEntity(selectedEntity.id, { x: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </label>
              <label className="block text-[11px] text-slate-600 dark:text-slate-400">
                <div className="flex justify-between">
                  <span>Stage Depth Z</span>
                  <span className="font-mono">{selectedEntity.z}</span>
                </div>
                <input
                  type="range"
                  min={-90}
                  max={90}
                  value={selectedEntity.z}
                  onChange={(e) => updateEntity(selectedEntity.id, { z: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </label>
              {selectedEntity.kind === 'actor' && (
                <label className="block text-[11px] text-slate-600 dark:text-slate-400">
                  <div className="flex justify-between">
                    <span>Facing Angle</span>
                    <span className="font-mono">{selectedEntity.rotation}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={selectedEntity.rotation}
                    onChange={(e) =>
                      updateEntity(selectedEntity.id, { rotation: Number(e.target.value) })
                    }
                    className="w-full accent-blue-600"
                  />
                </label>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
