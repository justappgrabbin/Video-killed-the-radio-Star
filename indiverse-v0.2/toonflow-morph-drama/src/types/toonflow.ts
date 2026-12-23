export type AspectRatioOption = '9:16' | '16:9' | '3:4' | '1:1';

export type NodeKind =
  | 'text'
  | 'image'
  | 'imageGen'
  | 'videoGen'
  | 'audio'
  | 'frameAnalysis'
  | 'trumanMap';

export type AssetCategory = 'character' | 'scene' | 'prop';

export interface AssetItem {
  id: string;
  name: string;
  category: AssetCategory;
  description: string;
  prompt: string;
  imageUrl?: string;
  svgMarkup?: string;
  tags: string[];
  projectId?: string;
}

export interface StoryboardShot {
  id: string;
  shotNumber: number;
  sceneTitle: string;
  cameraShot: string;
  cameraMove: string;
  durationSec: number;
  visualPrompt: string;
  dialogue: string;
  characters: string[];
  sceneAsset: string;
  previewImageUrl?: string;
  previewSvg?: string;
  status: 'planned' | 'storyboarded' | 'ready';
}

export interface EpisodeScript {
  id: string;
  episodeNumber: number;
  title: string;
  summary: string;
  scriptBody: string;
  shots: StoryboardShot[];
}

export interface CanvasNodeData {
  title: string;
  subtitle?: string;
  // Text node
  content?: string;
  roleTag?: string;
  // Image / Media node
  imageUrl?: string;
  svgMarkup?: string;
  assetCategory?: AssetCategory;
  // Generation nodes
  prompt?: string;
  refinedPrompt?: string;
  aspectRatio?: AspectRatioOption;
  stylePreset?: string;
  cameraMove?: string;
  durationSec?: number;
  // Audio node
  voicePersona?: string;
  dialogueText?: string;
  cueType?: 'dialogue' | 'bgm' | 'sfx';
  // Frame analysis node
  analysisResult?: {
    framing: string;
    lighting: string;
    palette: string;
    cameraMove: string;
    recreationPrompt: string;
  };
  // TrumanMap previs node
  previsTime?: 'dawn' | 'day' | 'dusk' | 'night';
  previsWeather?: 'clear' | 'rain' | 'mist';
  previsCamera?: string;
  // Execution state
  status?: 'idle' | 'generating' | 'done' | 'error';
  errorMessage?: string;
  linkedAssetId?: string;
}

export interface CanvasNode {
  id: string;
  type: NodeKind;
  x: number;
  y: number;
  width: number;
  data: CanvasNodeData;
}

export interface CanvasEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface PrevisEntity {
  id: string;
  name: string;
  kind: 'actor' | 'prop' | 'camera' | 'light';
  x: number; // -100 to 100 on stage grid
  z: number; // -100 to 100 depth
  rotation: number; // degrees
  color: string;
  pose?: string;
}

export interface PrevisStageState {
  timeOfDay: 'dawn' | 'day' | 'dusk' | 'night';
  weather: 'clear' | 'rain' | 'mist';
  cameraPreset: 'wide' | 'ots' | 'low-hero' | 'top-down';
  cameraAzimuth: number;
  cameraPitch: number;
  focalLengthMm: number;
  entities: PrevisEntity[];
}

export interface ToonflowProject {
  id: string;
  name: string;
  description: string;
  style: string;
  aspectRatio: AspectRatioOption;
  coverUrl?: string;
  updatedAt: string;
  sourceStory: string;
  episodes: EpisodeScript[];
  assets: AssetItem[];
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  viewport: {
    x: number;
    y: number;
    zoom: number;
  };
  previsStage: PrevisStageState;
}

export interface AgentAction {
  type: 'add_nodes' | 'add_storyboard_shots' | 'add_assets';
  label: string;
  nodes?: Array<{
    tempId: string;
    type: NodeKind;
    title: string;
    prompt?: string;
    content?: string;
    cameraMove?: string;
    durationSec?: number;
    voicePersona?: string;
    dialogueText?: string;
    connectFromTempId?: string;
  }>;
  shots?: Array<Omit<StoryboardShot, 'id' | 'status'>>;
  assets?: Array<Omit<AssetItem, 'id'>>;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  actions?: AgentAction[];
  appliedActionLabels?: string[];
}
