import { useCallback, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Camera,
  Download,
  FileText,
  Layers,
  Moon,
  Sun,
} from 'lucide-react';
import type {
  AgentAction,
  AgentMessage,
  AssetItem,
  CanvasEdge,
  CanvasNode,
  StoryboardShot,
  ToonflowProject,
} from '../types/toonflow';
import { createId } from '../lib/storage';
import { InfiniteCanvas } from './InfiniteCanvas';
import { DocumentPanel } from './DocumentPanel';
import { TrumanMapView } from './TrumanMapView';
import { AgentDrawer } from './AgentDrawer';

interface WorkspaceViewProps {
  project: ToonflowProject;
  globalAssets: AssetItem[];
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onBackHome: () => void;
  onUpdateProject: (updater: (prev: ToonflowProject) => ToonflowProject) => void;
}

export function WorkspaceView({
  project,
  globalAssets,
  theme,
  onToggleTheme,
  onBackHome,
  onUpdateProject,
}: WorkspaceViewProps) {
  const [activePanel, setActivePanel] = useState<'canvas' | 'document' | 'previs'>('canvas');
  const [agentOpen, setAgentOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false
  );
  const [agentMessages, setAgentMessages] = useState<AgentMessage[]>([]);
  const [historyPast, setHistoryPast] = useState<Array<{ nodes: CanvasNode[]; edges: CanvasEdge[] }>>([]);
  const [historyFuture, setHistoryFuture] = useState<Array<{ nodes: CanvasNode[]; edges: CanvasEdge[] }>>([]);

  const updateWithHistory = useCallback(
    (updater: (prev: ToonflowProject) => ToonflowProject) => {
      onUpdateProject((prev) => {
        const next = updater(prev);
        if (next.nodes !== prev.nodes || next.edges !== prev.edges) {
          setHistoryPast((h) => [...h.slice(-19), { nodes: prev.nodes, edges: prev.edges }]);
          setHistoryFuture([]);
        }
        return next;
      });
    },
    [onUpdateProject]
  );

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((h) => h.slice(0, -1));
    onUpdateProject((prev) => {
      setHistoryFuture((f) => [{ nodes: prev.nodes, edges: prev.edges }, ...f]);
      return { ...prev, nodes: previous.nodes, edges: previous.edges };
    });
  }, [historyPast, onUpdateProject]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const nextState = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    onUpdateProject((prev) => {
      setHistoryPast((h) => [...h, { nodes: prev.nodes, edges: prev.edges }]);
      return { ...prev, nodes: nextState.nodes, edges: nextState.edges };
    });
  }, [historyFuture, onUpdateProject]);

  const handlePushShotsToCanvas = (shots: StoryboardShot[]) => {
    if (!shots.length) return;
    updateWithHistory((prev) => {
      const startX = prev.nodes.length
        ? Math.max(...prev.nodes.map((n) => n.x)) + 380
        : 80;
      const newNodes: CanvasNode[] = [];
      const newEdges: CanvasEdge[] = [];

      shots.forEach((shot, idx) => {
        const y = 80 + idx * 360;
        const imgNodeId = createId('node');
        const vidNodeId = createId('node');

        newNodes.push({
          id: imgNodeId,
          type: 'imageGen',
          x: startX,
          y,
          width: 300,
          data: {
            title: `Shot ${String(shot.shotNumber).padStart(2, '0')} · ${shot.sceneTitle}`,
            subtitle: shot.cameraShot,
            prompt: shot.visualPrompt,
            aspectRatio: prev.aspectRatio,
            stylePreset: prev.style,
            imageUrl: shot.previewImageUrl,
            svgMarkup: shot.previewSvg,
            status: shot.previewImageUrl || shot.previewSvg ? 'done' : 'idle',
          },
        });

        newNodes.push({
          id: vidNodeId,
          type: 'videoGen',
          x: startX + 380,
          y,
          width: 310,
          data: {
            title: `Clip ${String(shot.shotNumber).padStart(2, '0')} · ${shot.cameraMove}`,
            subtitle: shot.dialogue || `${shot.durationSec}s shot`,
            prompt: shot.visualPrompt,
            cameraMove: shot.cameraMove,
            durationSec: shot.durationSec,
            aspectRatio: prev.aspectRatio,
            imageUrl: shot.previewImageUrl,
            svgMarkup: shot.previewSvg,
            status: shot.previewImageUrl || shot.previewSvg ? 'done' : 'idle',
          },
        });

        newEdges.push({
          id: createId('edge'),
          source: imgNodeId,
          target: vidNodeId,
          label: 'Keyframe',
        });
      });

      return {
        ...prev,
        nodes: [...prev.nodes, ...newNodes],
        edges: [...prev.edges, ...newEdges],
      };
    });
    setActivePanel('canvas');
  };

  const handleInsertAssetToCanvas = (asset: AssetItem) => {
    updateWithHistory((prev) => {
      const node: CanvasNode = {
        id: createId('node'),
        type: 'image',
        x: 100 + (prev.nodes.length % 3) * 300,
        y: 100 + Math.floor(prev.nodes.length / 3) * 280,
        width: 260,
        data: {
          title: asset.name,
          subtitle: asset.category,
          assetCategory: asset.category,
          imageUrl: asset.imageUrl,
          prompt: asset.prompt,
          status: 'done',
        },
      };
      return { ...prev, nodes: [...prev.nodes, node] };
    });
    setActivePanel('canvas');
  };

  const handleExportPrevisShot = (summary: {
    title: string;
    time: 'dawn' | 'day' | 'dusk' | 'night';
    weather: 'clear' | 'rain' | 'mist';
    camera: string;
    svgMarkup: string;
    prompt: string;
  }) => {
    updateWithHistory((prev) => {
      const previsNodeId = createId('node');
      const genNodeId = createId('node');
      const baseX = prev.nodes.length ? Math.max(...prev.nodes.map((n) => n.x)) + 360 : 80;
      const previsNode: CanvasNode = {
        id: previsNodeId,
        type: 'trumanMap',
        x: baseX,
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
      };
      const genNode: CanvasNode = {
        id: genNodeId,
        type: 'imageGen',
        x: baseX + 380,
        y: 120,
        width: 310,
        data: {
          title: `Render · ${summary.title}`,
          prompt: summary.prompt,
          aspectRatio: prev.aspectRatio,
          stylePreset: prev.style,
          status: 'idle',
        },
      };
      return {
        ...prev,
        nodes: [...prev.nodes, previsNode, genNode],
        edges: [
          ...prev.edges,
          { id: createId('edge'), source: previsNodeId, target: genNodeId, label: 'Blocking' },
        ],
      };
    });
    setActivePanel('canvas');
  };

  const handleApplyAgentAction = (action: AgentAction) => {
    if (action.type === 'add_nodes' && action.nodes?.length) {
      updateWithHistory((prev) => {
        const baseX = prev.nodes.length ? Math.max(...prev.nodes.map((n) => n.x)) + 380 : 80;
        const tempToReal: Record<string, string> = {};
        const createdNodes: CanvasNode[] = action.nodes!.map((n, idx) => {
          const id = createId('node');
          tempToReal[n.tempId] = id;
          return {
            id,
            type: n.type,
            x: baseX + (idx % 2) * 370,
            y: 80 + Math.floor(idx / 2) * 340,
            width: 300,
            data: {
              title: n.title,
              prompt: n.prompt,
              content: n.content,
              cameraMove: n.cameraMove,
              durationSec: n.durationSec,
              voicePersona: n.voicePersona,
              dialogueText: n.dialogueText,
              aspectRatio: prev.aspectRatio,
              stylePreset: prev.style,
              status: 'idle',
            },
          };
        });
        const createdEdges: CanvasEdge[] = action.nodes!
          .filter((n) => n.connectFromTempId && tempToReal[n.connectFromTempId])
          .map((n) => ({
            id: createId('edge'),
            source: tempToReal[n.connectFromTempId!],
            target: tempToReal[n.tempId],
          }));
        return {
          ...prev,
          nodes: [...prev.nodes, ...createdNodes],
          edges: [...prev.edges, ...createdEdges],
        };
      });
      setActivePanel('canvas');
    } else if (action.type === 'add_storyboard_shots' && action.shots?.length) {
      onUpdateProject((prev) => {
        const ep = prev.episodes[0] ?? {
          id: 'ep-1',
          episodeNumber: 1,
          title: 'Episode 1',
          summary: '',
          scriptBody: '',
          shots: [],
        };
        const offset = ep.shots.length;
        const nextShots: StoryboardShot[] = action.shots!.map((s, idx) => ({
          ...s,
          id: createId('shot'),
          shotNumber: offset + idx + 1,
          status: 'planned',
        }));
        return {
          ...prev,
          episodes: [{ ...ep, shots: [...ep.shots, ...nextShots] }, ...prev.episodes.slice(1)],
        };
      });
      setActivePanel('document');
    } else if (action.type === 'add_assets' && action.assets?.length) {
      onUpdateProject((prev) => ({
        ...prev,
        assets: [
          ...prev.assets,
          ...action.assets!.map((a) => ({ ...a, id: createId('asset') })),
        ],
      }));
    }
  };

  const handleExportProjectJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'toonflow-project'}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#f6f7f9] dark:bg-[#0e1016]">
      {/* Top Studio Header */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 md:h-13 md:gap-4 md:px-4 dark:border-slate-800 dark:bg-[#161922]">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 md:flex-initial md:gap-3">
          <button
            type="button"
            onClick={onBackHome}
            aria-label="Back to Home"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 md:h-8 md:min-h-0 md:min-w-0 md:px-2.5 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4 md:h-3.5 md:w-3.5" />
            <span className="hidden sm:inline">Home</span>
          </button>

          <input
            type="text"
            aria-label="Project title"
            value={project.name}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                name: e.target.value,
                updatedAt: new Date().toISOString(),
              }))
            }
            className="min-w-0 flex-1 truncate rounded-lg bg-transparent px-2 py-1.5 font-display text-sm font-semibold text-slate-900 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none md:w-[220px] md:flex-initial dark:text-slate-100 dark:hover:bg-slate-800 dark:focus:bg-slate-800"
          />
        </div>

        {/* Desktop Workspace Mode Switcher */}
        <div className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 md:flex dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setActivePanel('canvas')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activePanel === 'canvas'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Infinite Canvas</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('document')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activePanel === 'document'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Script &amp; Storyboard</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('previs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activePanel === 'previs'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>TrumanMap Previs</span>
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
          <button
            type="button"
            onClick={handleExportProjectJson}
            title="Export project JSON"
            aria-label="Export project JSON"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 md:h-8 md:min-h-0 md:min-w-0 md:px-2.5 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4 md:h-3.5 md:w-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 md:h-8 md:min-h-0 md:w-8 md:min-w-0 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setAgentOpen((v) => !v)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 md:h-8 md:min-h-0 md:px-3 ${
              agentOpen
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Bot className="h-4 w-4 md:h-3.5 md:w-3.5" />
            <span className="hidden sm:inline">AI Agent</span>
            <span className="sm:hidden">Agent</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <main className="min-w-0 flex-1 overflow-hidden">
          {activePanel === 'canvas' && (
            <InfiniteCanvas
              project={project}
              globalAssets={globalAssets}
              onUpdateProject={updateWithHistory}
              onOpenTrumanMap={() => setActivePanel('previs')}
              onUndo={handleUndo}
              onRedo={handleRedo}
              canUndo={historyPast.length > 0}
              canRedo={historyFuture.length > 0}
            />
          )}

          {activePanel === 'document' && (
            <DocumentPanel
              project={project}
              onUpdateProject={onUpdateProject}
              onPushShotsToCanvas={handlePushShotsToCanvas}
              onInsertAssetToCanvas={handleInsertAssetToCanvas}
            />
          )}

          {activePanel === 'previs' && (
            <TrumanMapView
              stage={project.previsStage}
              onChangeStage={(nextStage) =>
                onUpdateProject((prev) => ({ ...prev, previsStage: nextStage }))
              }
              onExportShotToCanvas={handleExportPrevisShot}
            />
          )}
        </main>

        <AgentDrawer
          open={agentOpen}
          project={project}
          messages={agentMessages}
          onClose={() => setAgentOpen(false)}
          onAddMessage={(msg) => setAgentMessages((prev) => [...prev, msg])}
          onMarkActionApplied={(messageId, label) =>
            setAgentMessages((prev) =>
              prev.map((m) =>
                m.id === messageId
                  ? { ...m, appliedActionLabels: [...(m.appliedActionLabels ?? []), label] }
                  : m
              )
            )
          }
          onApplyAction={handleApplyAgentAction}
        />
      </div>

      {/* Mobile Bottom Workspace Mode Switcher */}
      <nav
        aria-label="Workspace panels"
        className="pb-safe grid h-[56px] shrink-0 grid-cols-3 border-t border-slate-200 bg-white md:hidden dark:border-slate-800 dark:bg-[#161922]"
      >
        <button
          type="button"
          onClick={() => setActivePanel('canvas')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activePanel === 'canvas'
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Canvas</span>
        </button>
        <button
          type="button"
          onClick={() => setActivePanel('document')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activePanel === 'document'
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>Script</span>
        </button>
        <button
          type="button"
          onClick={() => setActivePanel('previs')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activePanel === 'previs'
              ? 'text-blue-600 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <Camera className="h-4 w-4" />
          <span>Previs</span>
        </button>
      </nav>
    </div>
  );
}
