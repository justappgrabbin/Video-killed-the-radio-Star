import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronRight,
  Copy,
  FileText,
  Film,
  Hand,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minus,
  MousePointer,
  Music,
  Play,
  Plus,
  Redo2,
  ScanEye,
  Search,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AspectRatioOption,
  AssetItem,
  CanvasEdge,
  CanvasNode,
  CanvasNodeData,
  NodeKind,
  ToonflowProject,
} from '../types/toonflow';
import { createId } from '../lib/storage';

interface InfiniteCanvasProps {
  project: ToonflowProject;
  globalAssets: AssetItem[];
  onUpdateProject: (updater: (prev: ToonflowProject) => ToonflowProject) => void;
  onOpenTrumanMap: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const NODE_CATALOG: Array<{
  kind: NodeKind;
  label: string;
  description: string;
}> = [
  { kind: 'text', label: 'Script / Prompt Note', description: 'Editable beat sheet or dialogue note' },
  { kind: 'image', label: 'Reference Image', description: 'Character, scene, or prop reference' },
  { kind: 'imageGen', label: 'Image Generation', description: 'Compose visual keyframe from prompt & refs' },
  { kind: 'videoGen', label: 'Video Shot Node', description: 'Camera motion, duration & animatic clip' },
  { kind: 'audio', label: 'Audio / Voiceover', description: 'Dialogue cue or soundtrack preview' },
  { kind: 'frameAnalysis', label: 'Frame Analysis', description: 'Analyze lighting, lens & shot prompt' },
  { kind: 'trumanMap', label: 'TrumanMap Previs', description: 'Link 3D camera blocking stage' },
];

export function InfiniteCanvas({
  project,
  globalAssets,
  onUpdateProject,
  onOpenTrumanMap,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: InfiniteCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pointerMode, setPointerMode] = useState<'move' | 'pan'>('move');
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [assetsDrawerOpen, setAssetsDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [animaticOpen, setAnimaticOpen] = useState(false);
  const [animaticIdx, setAnimaticIdx] = useState(0);
  const [animaticPlaying, setAnimaticPlaying] = useState(true);
  const [speakingNodeId, setSpeakingNodeId] = useState<string | null>(null);
  const [connectingSourceId, setConnectingSourceId] = useState<string | null>(null);

  // Dragging states
  const [dragState, setDragState] = useState<
    | { type: 'pan'; startX: number; startY: number; origX: number; origY: number }
    | {
        type: 'node';
        nodeId: string;
        startX: number;
        startY: number;
        origPositions: Record<string, { x: number; y: number }>;
      }
    | {
        type: 'connect';
        sourceId: string;
        startClientX: number;
        startClientY: number;
        cursorX: number;
        cursorY: number;
      }
    | null
  >(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetNodeIdRef = useRef<string | null>(null);

  const { viewport, nodes, edges } = project;

  const screenToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - viewport.x) / viewport.zoom,
        y: (clientY - rect.top - viewport.y) / viewport.zoom,
      };
    },
    [viewport]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        onUndo();
      } else if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        onRedo();
      } else if ((e.key === 'Backspace' || e.key === 'Delete') && selectedNodeIds.length > 0) {
        e.preventDefault();
        deleteNodes(selectedNodeIds);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNodeIds, onUndo, onRedo]);

  // Global mouse/pointer move & up for smooth dragging
  useEffect(() => {
    if (!dragState) return;

    const onMove = (e: PointerEvent) => {
      if (dragState.type === 'pan') {
        const dx = e.clientX - dragState.startX;
        const dy = e.clientY - dragState.startY;
        onUpdateProject((prev) => ({
          ...prev,
          viewport: { ...prev.viewport, x: dragState.origX + dx, y: dragState.origY + dy },
        }));
      } else if (dragState.type === 'node') {
        const dx = (e.clientX - dragState.startX) / viewport.zoom;
        const dy = (e.clientY - dragState.startY) / viewport.zoom;
        onUpdateProject((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) => {
            const orig = dragState.origPositions[n.id];
            if (!orig) return n;
            return {
              ...n,
              x: Math.round((orig.x + dx) / 8) * 8,
              y: Math.round((orig.y + dy) / 8) * 8,
            };
          }),
        }));
      } else if (dragState.type === 'connect') {
        const pt = screenToCanvas(e.clientX, e.clientY);
        setDragState({ ...dragState, cursorX: pt.x, cursorY: pt.y });
      }
    };

    const onUp = (e: PointerEvent) => {
      if (dragState.type === 'pan') {
        const moved = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
        if (moved < 5) {
          setSelectedNodeIds([]);
          setAddMenuOpen(false);
          setConnectingSourceId(null);
        }
      } else if (dragState.type === 'connect') {
        const moved = Math.hypot(
          e.clientX - dragState.startClientX,
          e.clientY - dragState.startClientY
        );
        if (moved < 8) {
          setConnectingSourceId((prev) =>
            prev === dragState.sourceId ? null : dragState.sourceId
          );
        }
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragState, viewport.zoom, onUpdateProject, screenToCanvas]);

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      const nextZoom = Math.min(1.8, Math.max(0.35, Number((viewport.zoom * factor).toFixed(3))));
      const scaleChange = nextZoom / viewport.zoom;
      onUpdateProject((prev) => ({
        ...prev,
        viewport: {
          zoom: nextZoom,
          x: mouseX - (mouseX - prev.viewport.x) * scaleChange,
          y: mouseY - (mouseY - prev.viewport.y) * scaleChange,
        },
      }));
    }
  };

  const updateNodeData = (nodeId: string, patch: Partial<CanvasNodeData>) => {
    onUpdateProject((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n)),
    }));
  };

  const deleteNodes = (ids: string[]) => {
    const idSet = new Set(ids);
    onUpdateProject((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((n) => !idSet.has(n.id)),
      edges: prev.edges.filter((e) => !idSet.has(e.source) && !idSet.has(e.target)),
    }));
    setSelectedNodeIds([]);
  };

  const duplicateNode = (node: CanvasNode) => {
    const copy: CanvasNode = {
      ...node,
      id: createId('node'),
      x: node.x + 40,
      y: node.y + 40,
      data: { ...node.data, title: `${node.data.title} (Copy)` },
    };
    onUpdateProject((prev) => ({ ...prev, nodes: [...prev.nodes, copy] }));
    setSelectedNodeIds([copy.id]);
  };

  const addNodeAtCenter = (kind: NodeKind) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - viewport.x) / viewport.zoom - 140 : 200;
    const cy = rect ? (rect.height / 2 - viewport.y) / viewport.zoom - 100 : 180;
    const defaults: Record<NodeKind, { width: number; data: CanvasNodeData }> = {
      text: {
        width: 280,
        data: { title: 'Script / Prompt Note', roleTag: 'Note', content: 'Describe scene action or visual beat...' },
      },
      image: {
        width: 260,
        data: { title: 'Reference Image', subtitle: 'Asset Reference', prompt: '' },
      },
      imageGen: {
        width: 310,
        data: {
          title: 'Image Generation',
          subtitle: 'Keyframe Composer',
          prompt: 'Cinematic establishing frame...',
          aspectRatio: project.aspectRatio,
          stylePreset: project.style,
          status: 'idle',
        },
      },
      videoGen: {
        width: 320,
        data: {
          title: 'Video Shot Node',
          subtitle: 'Multi-Ref Shot Clip',
          prompt: 'Smooth tracking shot...',
          cameraMove: 'Slow Push In',
          durationSec: 4,
          aspectRatio: project.aspectRatio,
          status: 'idle',
        },
      },
      audio: {
        width: 290,
        data: {
          title: 'Audio / Dialogue Cue',
          subtitle: 'Voice & Sound',
          cueType: 'dialogue',
          voicePersona: 'Calm Narrator',
          dialogueText: 'Night falls gently over the stone bridge.',
          durationSec: 4,
        },
      },
      frameAnalysis: {
        width: 310,
        data: {
          title: 'Frame Analysis',
          subtitle: 'Gemini Vision Inspector',
          status: 'idle',
        },
      },
      trumanMap: {
        width: 290,
        data: {
          title: 'TrumanMap Previs',
          subtitle: '3D Stage Link',
          previsTime: project.previsStage.timeOfDay,
          previsWeather: project.previsStage.weather,
          previsCamera: `${project.previsStage.focalLengthMm}mm Stage Rig`,
        },
      },
    };

    const spec = defaults[kind];
    const newNode: CanvasNode = {
      id: createId('node'),
      type: kind,
      x: Math.round((cx + (Math.random() - 0.5) * 60) / 8) * 8,
      y: Math.round((cy + (Math.random() - 0.5) * 60) / 8) * 8,
      width: spec.width,
      data: spec.data,
    };

    onUpdateProject((prev) => ({
      ...prev,
      nodes: [...prev.nodes, newNode],
    }));
    setSelectedNodeIds([newNode.id]);
    setAddMenuOpen(false);
  };

  const arrangeNodes = () => {
    onUpdateProject((prev) => {
      const sorted = [...prev.nodes].sort((a, b) => a.x - b.x || a.y - b.y);
      const cols = 3;
      const gapX = 380;
      const gapY = 360;
      const nextNodes = sorted.map((n, idx) => ({
        ...n,
        x: 60 + (idx % cols) * gapX,
        y: 60 + Math.floor(idx / cols) * gapY,
      }));
      return { ...prev, nodes: nextNodes, viewport: { x: 40, y: 30, zoom: 0.85 } };
    });
  };

  const fitView = () => {
    if (!nodes.length || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const minX = Math.min(...nodes.map((n) => n.x));
    const minY = Math.min(...nodes.map((n) => n.y));
    const maxX = Math.max(...nodes.map((n) => n.x + n.width));
    const maxY = Math.max(...nodes.map((n) => n.y + 300));
    const spanW = Math.max(400, maxX - minX + 120);
    const spanH = Math.max(300, maxY - minY + 120);
    const zoom = Math.min(1.1, Math.max(0.4, Math.min(rect.width / spanW, rect.height / spanH)));
    onUpdateProject((prev) => ({
      ...prev,
      viewport: {
        zoom: Number(zoom.toFixed(2)),
        x: Math.round((rect.width - spanW * zoom) / 2 - minX * zoom + 40),
        y: Math.round((rect.height - spanH * zoom) / 2 - minY * zoom + 30),
      },
    }));
  };

  // Connected inbound source nodes helper
  const getInboundSources = (nodeId: string): CanvasNode[] => {
    const sourceIds = edges.filter((e) => e.target === nodeId).map((e) => e.source);
    return nodes.filter((n) => sourceIds.includes(n.id));
  };

  // Gemini Actions inside Canvas Nodes
  const handleComposeFrame = async (node: CanvasNode) => {
    const inbound = getInboundSources(node.id);
    const refs = inbound.map(
      (s) => `${s.data.title}: ${s.data.prompt || s.data.content || s.data.subtitle || ''}`
    );
    const basePrompt =
      node.data.prompt?.trim() ||
      inbound.map((s) => s.data.content || s.data.prompt).filter(Boolean).join('. ') ||
      node.data.title;

    updateNodeData(node.id, { status: 'generating', errorMessage: undefined });
    try {
      const resp = await fetch('/api/ai/compose-frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: basePrompt,
          style: node.data.stylePreset || project.style,
          aspectRatio: node.data.aspectRatio || project.aspectRatio,
          cameraMove: node.data.cameraMove,
          references: refs,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Frame composition failed');
      updateNodeData(node.id, {
        status: 'done',
        refinedPrompt: data.refinedPrompt,
        subtitle: data.directorNotes || node.data.subtitle,
        svgMarkup: data.svgMarkup,
        imageUrl: undefined,
      });
    } catch (err) {
      updateNodeData(node.id, {
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Generation error',
      });
    }
  };

  const handleAnalyzeFrame = async (node: CanvasNode) => {
    const inboundImage = getInboundSources(node.id).find((s) => s.data.imageUrl)?.data.imageUrl;
    const targetUrl = node.data.imageUrl || inboundImage;
    if (!targetUrl) {
      updateNodeData(node.id, {
        status: 'error',
        errorMessage: 'Connect an Image node or upload an image first.',
      });
      return;
    }

    updateNodeData(node.id, { status: 'generating', errorMessage: undefined, imageUrl: targetUrl });
    try {
      const resp = await fetch('/api/ai/analyze-frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: targetUrl, notes: node.data.prompt || '' }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Analysis failed');
      updateNodeData(node.id, { status: 'done', analysisResult: data });
    } catch (err) {
      updateNodeData(node.id, {
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Analysis error',
      });
    }
  };

  const handleSpeakAudio = (node: CanvasNode) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingNodeId === node.id) {
      window.speechSynthesis.cancel();
      setSpeakingNodeId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const text = node.data.dialogueText || node.data.title;
    const utter = new SpeechSynthesisUtterance(text);
    utter.onend = () => setSpeakingNodeId(null);
    utter.onerror = () => setSpeakingNodeId(null);
    setSpeakingNodeId(node.id);
    window.speechSynthesis.speak(utter);
  };

  const handleUploadImageForNode = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetNodeIdRef.current;
    if (!file || !targetId) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateNodeData(targetId, { imageUrl: reader.result, svgMarkup: undefined, status: 'done' });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const completeConnection = (targetId: string) => {
    const sourceId = dragState?.type === 'connect' ? dragState.sourceId : connectingSourceId;
    if (!sourceId) return;
    if (sourceId === targetId) {
      setDragState(null);
      setConnectingSourceId(null);
      return;
    }
    const exists = edges.some((e) => e.source === sourceId && e.target === targetId);
    if (!exists) {
      const nextEdge: CanvasEdge = {
        id: createId('edge'),
        source: sourceId,
        target: targetId,
      };
      onUpdateProject((prev) => ({ ...prev, edges: [...prev.edges, nextEdge] }));
    }
    setDragState(null);
    setConnectingSourceId(null);
  };

  // Visual shots for Animatic Player
  const animaticFrames = useMemo(
    () =>
      nodes.filter(
        (n) =>
          (n.type === 'videoGen' || n.type === 'imageGen' || n.type === 'image' || n.type === 'trumanMap') &&
          (n.data.imageUrl || n.data.svgMarkup)
      ),
    [nodes]
  );

  useEffect(() => {
    if (!animaticOpen || !animaticPlaying || animaticFrames.length <= 1) return;
    const current = animaticFrames[animaticIdx];
    const ms = Math.max(2000, (current?.data.durationSec ?? 3) * 1000);
    const timer = window.setTimeout(() => {
      setAnimaticIdx((i) => (i + 1) % animaticFrames.length);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [animaticOpen, animaticPlaying, animaticIdx, animaticFrames]);

  const filteredNodes = useMemo(
    () =>
      nodes.filter(
        (n) =>
          !searchQuery.trim() ||
          n.data.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (n.data.prompt || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          (n.data.content || '').toLowerCase().includes(searchQuery.toLowerCase())
      ),
    [nodes, searchQuery]
  );

  const focusNode = (node: CanvasNode) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    onUpdateProject((prev) => ({
      ...prev,
      viewport: {
        ...prev.viewport,
        x: Math.round(rect.width / 2 - (node.x + node.width / 2) * prev.viewport.zoom),
        y: Math.round(rect.height / 2 - (node.y + 140) * prev.viewport.zoom),
      },
    }));
    setSelectedNodeIds([node.id]);
    setSearchOpen(false);
  };

  const nodeTypeIcon = (kind: NodeKind) => {
    switch (kind) {
      case 'text':
        return <FileText className="h-3.5 w-3.5 text-slate-500" />;
      case 'image':
        return <ImageIcon className="h-3.5 w-3.5 text-emerald-500" />;
      case 'imageGen':
        return <Sparkles className="h-3.5 w-3.5 text-blue-500" />;
      case 'videoGen':
        return <Film className="h-3.5 w-3.5 text-indigo-500" />;
      case 'audio':
        return <Music className="h-3.5 w-3.5 text-amber-500" />;
      case 'frameAnalysis':
        return <ScanEye className="h-3.5 w-3.5 text-cyan-500" />;
      case 'trumanMap':
        return <Camera className="h-3.5 w-3.5 text-rose-500" />;
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#f3f5f8] dark:bg-[#0c0e13]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadImageForNode}
        className="hidden"
      />

      {/* Interactive Infinite Viewport */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={(e) => {
          if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.canvasBg) return;
          setDragState({
            type: 'pan',
            startX: e.clientX,
            startY: e.clientY,
            origX: viewport.x,
            origY: viewport.y,
          });
        }}
        className={`relative h-full w-full touch-none select-none ${
          pointerMode === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
        }`}
        style={{
          backgroundImage: 'radial-gradient(circle, rgba(148,163,184,0.35) 1px, transparent 1px)',
          backgroundSize: `${24 * viewport.zoom}px ${24 * viewport.zoom}px`,
          backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        }}
      >
        <div
          data-canvas-bg="true"
          className="absolute inset-0 origin-top-left"
          style={{
            transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
          }}
        >
          {/* SVG Wires Layer */}
          <svg
            className="pointer-events-none absolute left-0 top-0 overflow-visible"
            width="1"
            height="1"
          >
            {edges.map((edge) => {
              const src = nodes.find((n) => n.id === edge.source);
              const tgt = nodes.find((n) => n.id === edge.target);
              if (!src || !tgt) return null;
              const x1 = src.x + src.width;
              const y1 = src.y + 84;
              const x2 = tgt.x;
              const y2 = tgt.y + 84;
              const dx = Math.max(60, Math.abs(x2 - x1) * 0.45);
              const path = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;

              return (
                <g key={edge.id} className="pointer-events-auto">
                  <path
                    d={path}
                    fill="none"
                    stroke="rgba(59, 130, 246, 0.55)"
                    strokeWidth="2.2"
                  />
                  <path
                    d={path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="14"
                    className="cursor-pointer"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        edges: prev.edges.filter((x) => x.id !== edge.id),
                      }))
                    }
                  />
                  {edge.label && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x="-34"
                        y="-10"
                        width="68"
                        height="20"
                        rx="6"
                        className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
                      />
                      <text
                        textAnchor="middle"
                        dy="4"
                        fontSize="10"
                        className="fill-slate-600 dark:fill-slate-300"
                      >
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Live Rubber-Band Wire */}
            {dragState?.type === 'connect' && (() => {
              const src = nodes.find((n) => n.id === dragState.sourceId);
              if (!src) return null;
              const x1 = src.x + src.width;
              const y1 = src.y + 84;
              const x2 = dragState.cursorX;
              const y2 = dragState.cursorY;
              const dx = Math.max(50, Math.abs(x2 - x1) * 0.45);
              return (
                <path
                  d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
              );
            })()}
          </svg>

          {/* Nodes Layer */}
          {nodes.map((node) => {
            const isSelected = selectedNodeIds.includes(node.id);
            const inboundRefs = getInboundSources(node.id);

            return (
              <div
                key={node.id}
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.width,
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.shiftKey) {
                    setSelectedNodeIds((prev) =>
                      prev.includes(node.id)
                        ? prev.filter((id) => id !== node.id)
                        : [...prev, node.id]
                    );
                  } else if (!isSelected) {
                    setSelectedNodeIds([node.id]);
                  }
                }}
                className={`absolute rounded-2xl border bg-white shadow-sm transition-shadow dark:bg-[#161922] ${
                  isSelected
                    ? 'border-blue-600 ring-2 ring-blue-500/25 dark:border-blue-400'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                }`}
              >
                {/* Input Port */}
                <button
                  type="button"
                  title="Drop or tap to connect here"
                  aria-label={`Connect to ${node.data.title}`}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    completeConnection(node.id);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    completeConnection(node.id);
                  }}
                  className={`absolute -left-3.5 top-[70px] z-10 flex h-7 w-7 touch-none items-center justify-center rounded-full border-2 bg-white transition-transform hover:scale-125 md:-left-2.5 md:top-[74px] md:h-5 md:w-5 dark:bg-slate-900 ${
                    connectingSourceId && connectingSourceId !== node.id
                      ? 'scale-110 border-blue-600 ring-2 ring-blue-500/40 dark:border-blue-400'
                      : 'border-blue-600 dark:border-blue-400'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-blue-600 md:h-1.5 md:w-1.5 dark:bg-blue-400" />
                </button>

                {/* Output Port */}
                <button
                  type="button"
                  title="Drag or tap to connect to another node"
                  aria-label={`Start connection from ${node.data.title}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const pt = screenToCanvas(e.clientX, e.clientY);
                    setDragState({
                      type: 'connect',
                      sourceId: node.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      cursorX: pt.x,
                      cursorY: pt.y,
                    });
                  }}
                  className={`absolute -right-3.5 top-[70px] z-10 flex h-7 w-7 touch-none items-center justify-center rounded-full border-2 transition-transform hover:scale-125 md:-right-2.5 md:top-[74px] md:h-5 md:w-5 ${
                    connectingSourceId === node.id
                      ? 'border-blue-600 bg-blue-600 text-white ring-2 ring-blue-500/40 dark:border-blue-400 dark:bg-blue-500'
                      : 'border-blue-600 bg-white text-blue-600 dark:border-blue-400 dark:bg-slate-900 dark:text-blue-400'
                  }`}
                >
                  <ChevronRight className="h-3.5 w-3.5 md:h-3 md:w-3" />
                </button>

                {/* Node Drag Header */}
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const activeSet = isSelected ? selectedNodeIds : [node.id];
                    if (!isSelected) setSelectedNodeIds([node.id]);
                    const origPositions: Record<string, { x: number; y: number }> = {};
                    for (const n of nodes) {
                      if (activeSet.includes(n.id)) {
                        origPositions[n.id] = { x: n.x, y: n.y };
                      }
                    }
                    setDragState({
                      type: 'node',
                      nodeId: node.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origPositions,
                    });
                  }}
                  className="flex cursor-move touch-none items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-slate-800"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {nodeTypeIcon(node.type)}
                    <input
                      type="text"
                      value={node.data.title}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) => updateNodeData(node.id, { title: e.target.value })}
                      className="min-w-0 truncate bg-transparent text-xs font-semibold text-slate-900 focus:outline-none dark:text-slate-100"
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => duplicateNode(node)}
                      title="Duplicate node"
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => deleteNodes([node.id])}
                      title="Delete node"
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Node Body */}
                <div className="space-y-2.5 p-3 text-xs" onPointerDown={(e) => e.stopPropagation()}>
                  {node.type === 'text' && (
                    <>
                      <textarea
                        rows={4}
                        value={node.data.content || ''}
                        onChange={(e) => updateNodeData(node.id, { content: e.target.value })}
                        placeholder="Write script notes, action beats, or prompts..."
                        className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs leading-relaxed text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                      />
                    </>
                  )}

                  {node.type === 'image' && (
                    <>
                      <div className="relative h-40 w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-900">
                        {node.data.imageUrl ? (
                          <img
                            src={node.data.imageUrl}
                            alt={node.data.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400">
                            <ImageIcon className="h-7 w-7" />
                            <span>No image uploaded</span>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          uploadTargetNodeIdRef.current = node.id;
                          fileInputRef.current?.click();
                        }}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{node.data.imageUrl ? 'Replace Image' : 'Upload Image'}</span>
                      </button>
                    </>
                  )}

                  {(node.type === 'imageGen' || node.type === 'videoGen') && (
                    <>
                      <div className="relative flex h-40 w-full items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-950 dark:border-slate-800">
                        {node.data.imageUrl ? (
                          <img
                            src={node.data.imageUrl}
                            alt={node.data.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : node.data.svgMarkup ? (
                          <div
                            className="h-full w-full [&>svg]:h-full [&>svg]:w-full [&>svg]:object-cover"
                            dangerouslySetInnerHTML={{ __html: node.data.svgMarkup }}
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-1.5 text-slate-500">
                            {node.type === 'videoGen' ? (
                              <Film className="h-7 w-7" />
                            ) : (
                              <Sparkles className="h-7 w-7" />
                            )}
                            <span>Ready to compose frame</span>
                          </div>
                        )}
                      </div>

                      {inboundRefs.length > 0 && (
                        <p className="truncate text-[11px] text-blue-600 dark:text-blue-400">
                          Linked: {inboundRefs.map((r) => r.data.title).join(' · ')}
                        </p>
                      )}

                      <textarea
                        rows={2}
                        value={node.data.prompt || ''}
                        onChange={(e) => updateNodeData(node.id, { prompt: e.target.value })}
                        placeholder="Describe shot framing, subject, lighting..."
                        className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                      />

                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label="Aspect ratio"
                          value={node.data.aspectRatio || project.aspectRatio}
                          onChange={(e) =>
                            updateNodeData(node.id, { aspectRatio: e.target.value as AspectRatioOption })
                          }
                          className="h-7 rounded-md border border-slate-200 bg-slate-50 px-1.5 font-mono text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <option value="16:9">16:9</option>
                          <option value="9:16">9:16</option>
                          <option value="3:4">3:4</option>
                          <option value="1:1">1:1</option>
                        </select>

                        {node.type === 'videoGen' && (
                          <select
                            aria-label="Camera motion"
                            value={node.data.cameraMove || 'Slow Push In'}
                            onChange={(e) => updateNodeData(node.id, { cameraMove: e.target.value })}
                            className="h-7 min-w-0 flex-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <option value="Slow Push In">Slow Push In</option>
                            <option value="Pan Left">Pan Left</option>
                            <option value="Fast Tracking">Fast Tracking</option>
                            <option value="Crane Up">Crane Up</option>
                            <option value="Static">Static</option>
                          </select>
                        )}
                      </div>

                      {node.data.errorMessage && (
                        <p className="text-[11px] text-red-600 dark:text-red-400">
                          {node.data.errorMessage}
                        </p>
                      )}

                      <button
                        type="button"
                        disabled={node.data.status === 'generating'}
                        onClick={() => void handleComposeFrame(node)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                      >
                        {node.data.status === 'generating' ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Composing...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>{node.type === 'videoGen' ? 'Compose Shot Frame' : 'Compose Frame'}</span>
                          </>
                        )}
                      </button>
                    </>
                  )}

                  {node.type === 'audio' && (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={node.data.voicePersona || ''}
                          onChange={(e) => updateNodeData(node.id, { voicePersona: e.target.value })}
                          placeholder="Voice persona..."
                          className="h-7 flex-1 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        />
                        <span className="font-mono text-[11px] text-slate-500">
                          {node.data.durationSec ?? 4}s
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        value={node.data.dialogueText || ''}
                        onChange={(e) => updateNodeData(node.id, { dialogueText: e.target.value })}
                        placeholder="Spoken line or audio cue..."
                        className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                      />
                      <button
                        type="button"
                        onClick={() => handleSpeakAudio(node)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {speakingNodeId === node.id ? (
                          <>
                            <Square className="h-3.5 w-3.5 text-red-500" />
                            <span>Stop Audition</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5 text-amber-500" />
                            <span>Audition Voice Cue</span>
                          </>
                        )}
                      </button>
                    </>
                  )}

                  {node.type === 'frameAnalysis' && (
                    <>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            uploadTargetNodeIdRef.current = node.id;
                            fileInputRef.current?.click();
                          }}
                          className="flex-1 rounded-lg border border-slate-200 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          Pick Frame
                        </button>
                        <button
                          type="button"
                          disabled={node.data.status === 'generating'}
                          onClick={() => void handleAnalyzeFrame(node)}
                          className="flex-1 rounded-lg bg-blue-600 py-1.5 text-[11px] font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {node.data.status === 'generating' ? 'Analyzing...' : 'Analyze Frame'}
                        </button>
                      </div>

                      {node.data.errorMessage && (
                        <p className="text-[11px] text-red-600 dark:text-red-400">
                          {node.data.errorMessage}
                        </p>
                      )}

                      {node.data.analysisResult && (
                        <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                          <p>
                            <strong className="text-slate-900 dark:text-slate-100">Framing:</strong>{' '}
                            {node.data.analysisResult.framing}
                          </p>
                          <p>
                            <strong className="text-slate-900 dark:text-slate-100">Lighting:</strong>{' '}
                            {node.data.analysisResult.lighting}
                          </p>
                          <p>
                            <strong className="text-slate-900 dark:text-slate-100">Palette:</strong>{' '}
                            {node.data.analysisResult.palette}
                          </p>
                          <p>
                            <strong className="text-slate-900 dark:text-slate-100">Prompt:</strong>{' '}
                            {node.data.analysisResult.recreationPrompt}
                          </p>
                        </div>
                      )}
                    </>
                  )}

                  {node.type === 'trumanMap' && (
                    <>
                      {node.data.svgMarkup && (
                        <div
                          className="h-32 w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 [&>svg]:h-full [&>svg]:w-full [&>svg]:object-cover"
                          dangerouslySetInnerHTML={{ __html: node.data.svgMarkup }}
                        />
                      )}
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {node.data.previsCamera || '35mm Rig'} · {node.data.previsTime || 'night'} ·{' '}
                        {node.data.previsWeather || 'rain'}
                      </p>
                      <button
                        type="button"
                        onClick={onOpenTrumanMap}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Camera className="h-3.5 w-3.5 text-rose-500" />
                        <span>Open 3D Previs Stage</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tap-to-Connect Helper Banner */}
      {connectingSourceId && (
        <div className="absolute left-1/2 top-3 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border border-blue-500/40 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-800 shadow-lg backdrop-blur-md whitespace-nowrap dark:bg-[#161922]/95 dark:text-slate-100">
          <span>Tap a node&apos;s left port to connect</span>
          <button
            type="button"
            onClick={() => setConnectingSourceId(null)}
            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Top-Right Zoom & Animatic Controls */}
      <div className="pointer-events-auto absolute right-2.5 top-2.5 z-20 flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-sm backdrop-blur-md md:right-4 md:top-4 md:gap-1.5 dark:border-slate-800 dark:bg-[#161922]/95">
        <button
          type="button"
          onClick={() =>
            onUpdateProject((prev) => ({
              ...prev,
              viewport: { ...prev.viewport, zoom: Math.max(0.35, Number((viewport.zoom - 0.1).toFixed(2))) },
            }))
          }
          aria-label="Zoom out"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:min-h-0 md:min-w-0 md:p-1.5 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[40px] text-center font-mono text-xs text-slate-700 md:min-w-[44px] dark:text-slate-200">
          {Math.round(viewport.zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() =>
            onUpdateProject((prev) => ({
              ...prev,
              viewport: { ...prev.viewport, zoom: Math.min(1.8, Number((viewport.zoom + 0.1).toFixed(2))) },
            }))
          }
          aria-label="Zoom in"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:min-h-0 md:min-w-0 md:p-1.5 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={fitView}
          title="Fit nodes to screen"
          aria-label="Fit view"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:min-h-0 md:min-w-0 md:p-1.5 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Minimap (bottom-right) */}
      <div className="pointer-events-none absolute bottom-4 right-4 z-20 hidden h-28 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white/90 p-2 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-[#161922]/90 md:block">
        <svg viewBox="-100 -50 1400 1000" className="h-full w-full">
          {nodes.map((n) => (
            <rect
              key={n.id}
              x={n.x}
              y={n.y}
              width={n.width}
              height={180}
              rx={16}
              className={
                selectedNodeIds.includes(n.id)
                  ? 'fill-blue-500/70'
                  : 'fill-slate-400/50 dark:fill-slate-500/50'
              }
            />
          ))}
        </svg>
      </div>

      {/* Add Node Picker Sheet / Popover (outside scrollable toolbar so it never clips) */}
      {addMenuOpen && (
        <div
          onClick={() => setAddMenuOpen(false)}
          className="fixed inset-0 z-40 flex flex-col justify-end bg-black/40 backdrop-blur-xs md:pointer-events-none md:static md:inset-auto md:bg-transparent md:backdrop-blur-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="pb-safe pointer-events-auto max-h-[70dvh] w-full overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-3 shadow-2xl md:absolute md:bottom-20 md:left-1/2 md:w-72 md:-translate-x-1/2 md:rounded-2xl md:border md:p-1.5 dark:border-slate-800 dark:bg-[#161922]"
          >
            <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-300 md:hidden dark:bg-slate-700" />
            <p className="mb-1.5 px-2 text-xs font-semibold text-slate-900 md:hidden dark:text-slate-100">
              Add Canvas Node
            </p>
            {NODE_CATALOG.map((item) => (
              <button
                key={item.kind}
                type="button"
                onClick={() => addNodeAtCenter(item.kind)}
                className="flex min-h-[44px] w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-100 md:min-h-0 dark:hover:bg-slate-800"
              >
                <div className="mt-0.5">{nodeTypeIcon(item.kind)}</div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.label}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Floating Toonflow Toolbar */}
      <div className="absolute bottom-3 left-1/2 z-30 flex max-w-[calc(100vw-16px)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-lg backdrop-blur-md md:bottom-4 dark:border-slate-800 dark:bg-[#161922]/95">
        <button
          type="button"
          onClick={() => setAddMenuOpen((v) => !v)}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 md:h-9"
        >
          <Plus className="h-4 w-4" />
          <span>Add Node</span>
        </button>

        <div className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-800" />

        <button
          type="button"
          onClick={() => setPointerMode('move')}
          title="Select & Move Nodes"
          aria-label="Select mode"
          className={`rounded-xl p-2 transition-colors ${
            pointerMode === 'move'
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <MousePointer className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setPointerMode('pan')}
          title="Pan Canvas"
          aria-label="Pan mode"
          className={`rounded-xl p-2 transition-colors ${
            pointerMode === 'pan'
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Hand className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setSearchOpen((v) => !v)}
          title="Search Nodes (Ctrl+K)"
          aria-label="Search nodes"
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Search className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setAssetsDrawerOpen((v) => !v)}
          title="Asset Library Drawer"
          aria-label="Toggle asset drawer"
          className={`rounded-xl p-2 transition-colors ${
            assetsDrawerOpen
              ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={arrangeNodes}
          title="Auto-arrange nodes into grid"
          aria-label="Arrange nodes"
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <LayoutGrid className="h-4 w-4" />
        </button>

        <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-800" />

        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo"
          aria-label="Undo"
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo"
          aria-label="Redo"
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Redo2 className="h-4 w-4" />
        </button>

        <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-800" />

        <button
          type="button"
          disabled={animaticFrames.length === 0}
          onClick={() => {
            setAnimaticIdx(0);
            setAnimaticPlaying(true);
            setAnimaticOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
        >
          <Play className="h-3.5 w-3.5" />
          <span>Animatic</span>
        </button>
      </div>

      {/* Quick Asset Insert Drawer */}
      {assetsDrawerOpen && (
        <div className="absolute inset-x-3 bottom-16 z-30 flex max-h-[60dvh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl md:inset-x-auto md:bottom-20 md:left-4 md:max-h-[420px] md:w-72 dark:border-slate-800 dark:bg-[#161922]">
          <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Project &amp; Library Assets
            </span>
            <button
              type="button"
              onClick={() => setAssetsDrawerOpen(false)}
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 md:min-h-0 md:min-w-0 md:p-1 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {[...project.assets, ...globalAssets].map((asset, idx) => (
              <button
                key={`${asset.id}-${idx}`}
                type="button"
                onClick={() => {
                  const newNode: CanvasNode = {
                    id: createId('node'),
                    type: 'image',
                    x: Math.round((120 - viewport.x) / viewport.zoom),
                    y: Math.round((120 - viewport.y) / viewport.zoom),
                    width: 250,
                    data: {
                      title: asset.name,
                      subtitle: asset.category,
                      assetCategory: asset.category,
                      imageUrl: asset.imageUrl,
                      prompt: asset.prompt,
                      status: 'done',
                    },
                  };
                  onUpdateProject((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
                  setSelectedNodeIds([newNode.id]);
                  if (window.innerWidth < 768) {
                    setAssetsDrawerOpen(false);
                  }
                }}
                className="flex min-h-[48px] w-full items-center gap-2.5 rounded-xl border border-slate-200 p-2 text-left transition-colors hover:border-blue-500 dark:border-slate-800"
              >
                {asset.imageUrl ? (
                  <img
                    src={asset.imageUrl}
                    alt={asset.name}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800">
                    <ImageIcon className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {asset.name}
                  </p>
                  <p className="truncate text-[11px] capitalize text-slate-500 dark:text-slate-400">
                    {asset.category}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search Nodes Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-3 pt-16 backdrop-blur-xs md:pt-24">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#161922]">
            <div className="flex items-center gap-2 border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to canvas node..."
                className="flex-1 bg-transparent text-sm text-slate-900 focus:outline-none dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {filteredNodes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => focusNode(n)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {nodeTypeIcon(n.type)}
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {n.data.title}
                  </span>
                </button>
              ))}
              {filteredNodes.length === 0 && (
                <p className="p-4 text-center text-xs text-slate-500">No matching nodes</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Animatic Sequence Player Modal */}
      {animaticOpen && animaticFrames.length > 0 && (() => {
        const frame = animaticFrames[animaticIdx] ?? animaticFrames[0];
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Film className="h-4 w-4 text-blue-400" />
                  <span className="text-sm font-semibold">{project.name} · Storyboard Animatic</span>
                  <span className="font-mono text-xs text-slate-400">
                    {animaticIdx + 1} / {animaticFrames.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAnimaticOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative aspect-video w-full overflow-hidden bg-black">
                {frame.data.imageUrl ? (
                  <img
                    src={frame.data.imageUrl}
                    alt={frame.data.title}
                    className="h-full w-full object-contain transition-transform duration-[4000ms] ease-out"
                    style={{ transform: animaticPlaying ? 'scale(1.06)' : 'scale(1)' }}
                  />
                ) : frame.data.svgMarkup ? (
                  <div
                    className="flex h-full w-full items-center justify-center [&>svg]:h-full [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: frame.data.svgMarkup }}
                  />
                ) : null}

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-5">
                  <p className="text-sm font-semibold text-white">{frame.data.title}</p>
                  <p className="mt-1 text-xs text-slate-300">
                    {frame.data.prompt || frame.data.subtitle || ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAnimaticPlaying((p) => !p)}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    {animaticPlaying ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAnimaticIdx((i) => (i - 1 + animaticFrames.length) % animaticFrames.length)
                    }
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnimaticIdx((i) => (i + 1) % animaticFrames.length)}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    Next
                  </button>
                </div>
                <span className="font-mono text-xs text-slate-400">
                  {frame.data.cameraMove || 'Static'} · {frame.data.durationSec ?? 4}s
                </span>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
