import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Clapperboard,
  UsersRound,
  Compass,
  FolderKanban,
  Home,
  Layers,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
} from 'lucide-react';
import { SEED_PROJECTS, type ExploreTemplate } from './data/seedProjects';
import {
  createId,
  loadGlobalAssets,
  loadProjects,
  loadTheme,
  saveGlobalAssets,
  saveProjects,
  saveTheme,
} from './lib/storage';
import type {
  AspectRatioOption,
  AssetItem,
  CanvasEdge,
  CanvasNode,
  StoryboardShot,
  ToonflowProject,
} from './types/toonflow';
import { PixelFogBackground } from './components/PixelFogBackground';
import { HomeView } from './components/HomeView';
import { ProjectsView } from './components/ProjectsView';
import { AssetsView } from './components/AssetsView';
import { ExploreView } from './components/ExploreView';
import { TrumanMapView } from './components/TrumanMapView';
import { WorkspaceView } from './components/WorkspaceView';
import { MorphDramaView } from './components/MorphDramaView';
import type { Drama } from './swarm/drama';

type HomeSection = 'home' | 'projects' | 'assets' | 'explore' | 'trumanMap' | 'morph' | 'town';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [projects, setProjects] = useState<ToonflowProject[]>(() => loadProjects());
  const [globalAssets, setGlobalAssets] = useState<AssetItem[]>(() => loadGlobalAssets());
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [section, setSection] = useState<HomeSection>(() => (location.hash === '#town' ? 'town' : 'home'));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isGeneratingProject, setIsGeneratingProject] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  // Standalone TrumanMap sandbox stage when browsing from Home sidebar
  const [standaloneStage, setStandaloneStage] = useState(SEED_PROJECTS[0].previsStage);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveGlobalAssets(globalAssets);
  }, [globalAssets]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const updateProjectById = (
    projectId: string,
    updater: (prev: ToonflowProject) => ToonflowProject
  ) => {
    setProjects((prev) => prev.map((p) => (p.id === projectId ? updater(p) : p)));
  };

  const handleCreateBlankProject = () => {
    const id = createId('proj');
    const newProj: ToonflowProject = {
      id,
      name: `Untitled Drama ${projects.length + 1}`,
      description: 'New short-drama production canvas.',
      style: 'Cinematic 2D Anime',
      aspectRatio: '9:16',
      updatedAt: new Date().toISOString(),
      sourceStory: '',
      assets: [],
      episodes: [
        {
          id: createId('ep'),
          episodeNumber: 1,
          title: 'Episode 1',
          summary: '',
          scriptBody: '',
          shots: [],
        },
      ],
      nodes: [
        {
          id: createId('node'),
          type: 'text',
          x: 100,
          y: 120,
          width: 280,
          data: {
            title: 'Episode 1 Concept',
            roleTag: 'Script',
            content: 'Write your opening scene beat or paste dialogue here.',
          },
        },
        {
          id: createId('node'),
          type: 'imageGen',
          x: 460,
          y: 120,
          width: 310,
          data: {
            title: 'Opening Keyframe',
            prompt: 'Atmospheric establishing shot of your main location',
            aspectRatio: '9:16',
            stylePreset: 'Cinematic 2D Anime',
            status: 'idle',
          },
        },
      ],
      edges: [],
      viewport: { x: 40, y: 40, zoom: 0.92 },
      previsStage: SEED_PROJECTS[0].previsStage,
    };
    setProjects((prev) => [newProj, ...prev]);
    setActiveProjectId(id);
  };

  const handleCreateFromPrompt = async (payload: {
    prompt: string;
    style: string;
    aspectRatio: AspectRatioOption;
    attachmentDataUrl?: string;
  }) => {
    setIsGeneratingProject(true);
    setGenerationError(null);
    try {
      const resp = await fetch('/api/ai/script-breakdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          story: payload.prompt,
          style: payload.style,
          aspectRatio: payload.aspectRatio,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not generate project breakdown');
      }

      const assets: AssetItem[] = Array.isArray(data.assets)
        ? data.assets.map((a: Omit<AssetItem, 'id'>) => ({
            ...a,
            id: createId('asset'),
            tags: Array.isArray(a.tags) ? a.tags : [],
          }))
        : [];

      const shots: StoryboardShot[] = Array.isArray(data.shots)
        ? data.shots.map((s: Omit<StoryboardShot, 'id' | 'status'>, idx: number) => ({
            ...s,
            id: createId('shot'),
            shotNumber: s.shotNumber || idx + 1,
            status: 'planned',
          }))
        : [];

      const nodes: CanvasNode[] = [];
      const edges: CanvasEdge[] = [];

      const scriptNodeId = createId('node');
      nodes.push({
        id: scriptNodeId,
        type: 'text',
        x: 60,
        y: 80,
        width: 280,
        data: {
          title: data.episodeTitle || 'Episode 1 Script',
          roleTag: 'Script',
          content: data.episodeSummary || payload.prompt,
        },
      });

      if (payload.attachmentDataUrl) {
        nodes.push({
          id: createId('node'),
          type: 'image',
          x: 60,
          y: 340,
          width: 260,
          data: {
            title: 'Uploaded Style Reference',
            subtitle: 'Reference Image',
            imageUrl: payload.attachmentDataUrl,
            status: 'done',
          },
        });
      }

      shots.slice(0, 4).forEach((shot, idx) => {
        const genId = createId('node');
        const vidId = createId('node');
        const y = 80 + idx * 340;
        nodes.push({
          id: genId,
          type: 'imageGen',
          x: 420,
          y,
          width: 300,
          data: {
            title: `Shot ${String(shot.shotNumber).padStart(2, '0')} · ${shot.sceneTitle}`,
            subtitle: shot.cameraShot,
            prompt: shot.visualPrompt,
            aspectRatio: payload.aspectRatio,
            stylePreset: payload.style,
            status: 'idle',
          },
        });
        nodes.push({
          id: vidId,
          type: 'videoGen',
          x: 800,
          y,
          width: 310,
          data: {
            title: `Clip ${String(shot.shotNumber).padStart(2, '0')} · ${shot.cameraMove}`,
            subtitle: shot.dialogue || `${shot.durationSec}s`,
            prompt: shot.visualPrompt,
            cameraMove: shot.cameraMove,
            durationSec: shot.durationSec,
            aspectRatio: payload.aspectRatio,
            status: 'idle',
          },
        });
        edges.push({ id: createId('edge'), source: scriptNodeId, target: genId, label: 'Beat' });
        edges.push({ id: createId('edge'), source: genId, target: vidId, label: 'Keyframe' });
      });

      const projId = createId('proj');
      const newProject: ToonflowProject = {
        id: projId,
        name: data.title || 'New Short Drama',
        description: data.logline || payload.prompt,
        style: payload.style,
        aspectRatio: payload.aspectRatio,
        coverUrl: payload.attachmentDataUrl || SEED_PROJECTS[0].coverUrl,
        updatedAt: new Date().toISOString(),
        sourceStory: payload.prompt,
        assets,
        episodes: [
          {
            id: createId('ep'),
            episodeNumber: 1,
            title: data.episodeTitle || 'Episode 1',
            summary: data.episodeSummary || '',
            scriptBody: data.scriptBody || '',
            shots,
          },
        ],
        nodes,
        edges,
        viewport: { x: 40, y: 20, zoom: 0.85 },
        previsStage: SEED_PROJECTS[0].previsStage,
      };

      setProjects((prev) => [newProject, ...prev]);
      setActiveProjectId(projId);
    } catch (err) {
      setGenerationError(err instanceof Error ? err.message : 'Unable to generate project');
    } finally {
      setIsGeneratingProject(false);
    }
  };

  /** A finished morph drama becomes an ordinary project, with every scene as a storyboard shot. */
  const handleSaveDrama = (drama: Drama, stills: string[], characters: string[]) => {
    const id = createId('proj');
    const shots: StoryboardShot[] = drama.beats.map((b, i) => ({
      id: createId('shot'),
      shotNumber: i + 1,
      sceneTitle: b.label,
      cameraShot: { wide: 'Wide', medium: 'Medium', close: 'Close-Up' }[b.shot],
      cameraMove: 'Swarm morph',
      durationSec: Math.round(b.seconds),
      visualPrompt: `${b.label}, gate ${b.toGate ?? b.gate}`,
      dialogue: b.text,
      characters: b.figure === 'you' ? [characters[0]] : b.figure === 'partner' ? [characters[1]] : b.figure === 'two' ? characters : [],
      sceneAsset: `Gate ${b.toGate ?? b.gate}`,
      previewImageUrl: stills[i],
      status: 'ready',
    }));
    const project: ToonflowProject = {
      id,
      name: drama.title,
      description: `Channel ${drama.channel}, ending at gate ${drama.result}.`,
      style: 'Swarm morph',
      aspectRatio: '9:16',
      coverUrl: stills[3],
      updatedAt: new Date().toISOString(),
      sourceStory: drama.beats.map((b) => b.text).filter(Boolean).join('\n'),
      assets: [],
      episodes: [
        {
          id: createId('ep'),
          episodeNumber: 1,
          title: drama.title,
          summary: drama.beats.find((b) => b.speaker === 'narrator')?.text ?? drama.beats.map((b) => b.text).filter(Boolean)[0],
          scriptBody: drama.beats.filter((b) => b.text).map((b) => `${b.label.toUpperCase()}\n${b.text}`).join('\n\n'),
          shots,
        },
      ],
      nodes: [],
      edges: [],
      viewport: { x: 40, y: 40, zoom: 0.92 },
      previsStage: SEED_PROJECTS[0].previsStage,
    };
    setProjects((prev) => [project, ...prev]);
    setActiveProjectId(id);
  };

  const handleDuplicateProject = (projectId: string) => {
    const src = projects.find((p) => p.id === projectId);
    if (!src) return;
    const copy: ToonflowProject = {
      ...JSON.parse(JSON.stringify(src)),
      id: createId('proj'),
      name: `${src.name} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    setProjects((prev) => [copy, ...prev]);
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
    }
  };

  const handleRemixTemplate = (tpl: ExploreTemplate) => {
    const base =
      SEED_PROJECTS.find((p) => p.id === tpl.projectTemplateId) ?? SEED_PROJECTS[0];
    const clonedId = createId('proj');
    const cloned: ToonflowProject = {
      ...JSON.parse(JSON.stringify(base)),
      id: clonedId,
      name: `${tpl.title} (Remix)`,
      style: tpl.style,
      aspectRatio: tpl.aspectRatio,
      coverUrl: tpl.coverUrl,
      updatedAt: new Date().toISOString(),
    };
    setProjects((prev) => [cloned, ...prev]);
    setActiveProjectId(clonedId);
  };

  const handleInsertAssetIntoLatestProject = (asset: AssetItem) => {
    const target = projects[0];
    if (!target) return;
    updateProjectById(target.id, (prev) => ({
      ...prev,
      nodes: [
        ...prev.nodes,
        {
          id: createId('node'),
          type: 'image',
          x: 120 + (prev.nodes.length % 3) * 300,
          y: 120 + Math.floor(prev.nodes.length / 3) * 260,
          width: 260,
          data: {
            title: asset.name,
            subtitle: asset.category,
            assetCategory: asset.category,
            imageUrl: asset.imageUrl,
            prompt: asset.prompt,
            status: 'done',
          },
        },
      ],
    }));
    setActiveProjectId(target.id);
  };

  // Active Workspace Mode
  if (activeProject) {
    return (
      <WorkspaceView
        project={activeProject}
        globalAssets={globalAssets}
        theme={theme}
        onToggleTheme={toggleTheme}
        onBackHome={() => setActiveProjectId(null)}
        onUpdateProject={(updater) => updateProjectById(activeProject.id, updater)}
      />
    );
  }

  // Home Shell (Mobile Bottom Tabs + Desktop Sidebar + Content Area + PixelFog Background)
  const navItems: Array<{ id: HomeSection; label: string; shortLabel: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
    { id: 'morph', label: 'Morph Drama', shortLabel: 'Morph', icon: Clapperboard },
    { id: 'town', label: 'The Town', shortLabel: 'Town', icon: UsersRound },
    { id: 'projects', label: 'Projects', shortLabel: 'Projects', icon: FolderKanban },
    { id: 'assets', label: 'Asset Library', shortLabel: 'Assets', icon: Layers },
    { id: 'explore', label: 'Explore', shortLabel: 'Explore', icon: Compass },
    { id: 'trumanMap', label: 'TrumanMap Previs', shortLabel: 'Previs', icon: Box },
  ];

  const activeNav = navItems.find((n) => n.id === section) ?? navItems[0];

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#f6f7f9] text-slate-900 dark:bg-[#0e1016] dark:text-slate-100 md:flex-row">
      <PixelFogBackground theme={theme} />

      {/* Mobile Compact Top App Bar (< md) */}
      <header className="relative z-30 flex h-12 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#161922]/85 md:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/logo.png"
            alt="Toonflow"
            className="h-7 w-7 shrink-0 rounded-md object-contain dark:invert"
          />
          <span className="truncate font-display text-base font-semibold tracking-tight">
            {section === 'home' ? 'Toonflow' : activeNav.label}
          </span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>

      {/* Desktop Left Navigation Sidebar (>= md) */}
      <aside
        className={`relative z-20 hidden shrink-0 flex-col border-r border-slate-200/80 bg-white/85 backdrop-blur-md transition-[width] duration-200 dark:border-slate-800/80 dark:bg-[#161922]/85 md:flex ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="flex h-14 items-center justify-between px-3.5">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <img
                src="/logo.png"
                alt="Toonflow"
                className="h-7 w-7 shrink-0 rounded-md object-contain dark:invert"
              />
              <span className="truncate font-display text-base font-semibold tracking-tight">
                Toonflow
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-2.5 py-2" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                title={item.label}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200/80 p-2.5 dark:border-slate-800/80">
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 shrink-0" />
            ) : (
              <Moon className="h-4 w-4 shrink-0" />
            )}
            {!sidebarCollapsed && (
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Scroll Viewport */}
      <main className="relative z-10 min-w-0 flex-1 overflow-y-auto pb-20 md:pb-0">
        {section === 'home' && (
          <HomeView
            projects={projects}
            isGenerating={isGeneratingProject}
            generationError={generationError}
            onCreateFromPrompt={handleCreateFromPrompt}
            onCreateBlankProject={handleCreateBlankProject}
            onOpenProject={(id) => setActiveProjectId(id)}
            onRemixTemplate={handleRemixTemplate}
            onNavigateSection={(sec) => setSection(sec)}
          />
        )}

        {section === 'morph' && (
          <MorphDramaView assets={globalAssets} onSaveProject={handleSaveDrama} />
        )}

        {section === 'town' && (
          <MorphDramaView key="town" open="town" assets={globalAssets} onSaveProject={handleSaveDrama} />
        )}

        {section === 'projects' && (
          <ProjectsView
            projects={projects}
            onOpenProject={(id) => setActiveProjectId(id)}
            onCreateBlankProject={handleCreateBlankProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
          />
        )}

        {section === 'assets' && (
          <AssetsView
            assets={globalAssets}
            hasActiveProject={projects.length > 0}
            onAddAsset={(asset) =>
              setGlobalAssets((prev) => [{ ...asset, id: createId('asset') }, ...prev])
            }
            onDeleteAsset={(id) =>
              setGlobalAssets((prev) => prev.filter((a) => a.id !== id))
            }
            onInsertAssetToCanvas={handleInsertAssetIntoLatestProject}
          />
        )}

        {section === 'explore' && <ExploreView onRemixTemplate={handleRemixTemplate} />}

        {section === 'trumanMap' && (
          <div className="h-full">
            <TrumanMapView
              stage={standaloneStage}
              onChangeStage={setStandaloneStage}
              onExportShotToCanvas={(summary) => {
                const target = projects[0];
                if (!target) return;
                updateProjectById(target.id, (prev) => ({
                  ...prev,
                  previsStage: standaloneStage,
                  nodes: [
                    ...prev.nodes,
                    {
                      id: createId('node'),
                      type: 'trumanMap',
                      x: 120,
                      y: 120,
                      width: 300,
                      data: {
                        title: summary.title,
                        previsTime: summary.time,
                        previsWeather: summary.weather,
                        previsCamera: summary.camera,
                        svgMarkup: summary.svgMarkup,
                        status: 'done',
                      },
                    },
                  ],
                }));
                setActiveProjectId(target.id);
              }}
            />
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb Navigation (< md) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="pb-safe fixed bottom-0 left-0 right-0 z-40 grid h-[60px] grid-cols-7 border-t border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#161922]/95 md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
