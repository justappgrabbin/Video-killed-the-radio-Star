import type { AssetItem, ToonflowProject } from '../types/toonflow';

export const IMG_JIANGNAN_COVER = '/src/assets/images/drama_jiangnan_cover_1797875239148.jpg';
export const IMG_NEON_COURIER = '/src/assets/images/drama_neon_courier_1797875239276.jpg';
export const IMG_CHAR_LIN_SHEN = '/src/assets/images/char_lin_shen_1797875238266.jpg';
export const IMG_CHAR_SU_WAN = '/src/assets/images/char_su_wan_1797875238416.jpg';
export const IMG_SCENE_COURTYARD = '/src/assets/images/scene_courtyard_rain_1797875239543.jpg';
export const IMG_STORYBOARD_ROOF = '/src/assets/images/storyboard_roof_chase_1797875241028.jpg';

export const SEED_ASSETS: AssetItem[] = [
  {
    id: 'asset-char-lin',
    name: 'Lin Shen',
    category: 'character',
    description: 'Young martial scholar in layered slate-grey robes with a silver hairpin. Calm, observant, and fiercely loyal.',
    prompt: 'Young martial scholar wearing slate grey layered robes with silver hairpin, calm resolute gaze, cel-shaded 2D donghua character sheet',
    imageUrl: IMG_CHAR_LIN_SHEN,
    tags: ['Protagonist', 'Scholar', 'Donghua'],
  },
  {
    id: 'asset-char-su',
    name: 'Su Wan',
    category: 'character',
    description: 'Poised investigator in an embroidered indigo cloak carrying a brass-ribbed folding fan.',
    prompt: 'Young woman investigator in deep indigo embroidered cloak holding a folded fan, warm rim lighting, anime character sheet',
    imageUrl: IMG_CHAR_SU_WAN,
    tags: ['Co-Lead', 'Investigator', 'Hanfu'],
  },
  {
    id: 'asset-scene-courtyard',
    name: 'Rainy Bamboo Courtyard',
    category: 'scene',
    description: 'Tranquil courtyard in autumn rain with wet dark slate tiles and warm amber glow behind lattice doors.',
    prompt: 'Bamboo courtyard in autumn rain, wet slate tiles, warm amber interior light through wooden lattice doors, anime film background',
    imageUrl: IMG_SCENE_COURTYARD,
    tags: ['Interior/Exterior', 'Rain', 'Night'],
  },
  {
    id: 'asset-scene-rooftops',
    name: 'Moonlit Canal Rooftops',
    category: 'scene',
    description: 'Traditional tiled rooftops overlooking a lantern-lit river town under crescent moonlight.',
    prompt: 'Moonlit traditional tiled rooftops above lantern-lit river town, indigo night sky with warm lantern reflections',
    imageUrl: IMG_STORYBOARD_ROOF,
    tags: ['Action', 'Rooftop', 'Night'],
  },
  {
    id: 'asset-prop-lantern',
    name: 'Brass Courier Lantern',
    category: 'prop',
    description: 'Weathered brass storm lantern emitting a steady warm amber flame even in heavy downpour.',
    prompt: 'Ornate antique brass storm lantern glowing with warm golden flame, rain droplets on glass, 2D animation prop sheet',
    imageUrl: IMG_NEON_COURIER,
    tags: ['Prop', 'Lighting', 'Hero Item'],
  },
];

export const SEED_PROJECTS: ToonflowProject[] = [
  {
    id: 'proj-jiangnan-lanterns',
    name: 'Lanterns Over Misty Canal',
    description: 'An ink-wash mystery short drama following scholar Lin Shen and investigator Su Wan through a rain-swept river town.',
    style: 'Ink-Wash Donghua',
    aspectRatio: '16:9',
    coverUrl: IMG_JIANGNAN_COVER,
    updatedAt: '2026-12-20T18:30:00Z',
    sourceStory:
      'At dusk over the misty canals of Jiangnan, martial scholar Lin Shen arrives on the stone bridge bearing a sealed ledger. Inside the rain-drenched bamboo courtyard, investigator Su Wan waits behind glowing lattice doors—moments before a masked shadow flees across the moonlit rooftops.',
    assets: [SEED_ASSETS[0], SEED_ASSETS[1], SEED_ASSETS[2], SEED_ASSETS[3]],
    episodes: [
      {
        id: 'ep-1',
        episodeNumber: 1,
        title: 'Episode 1: The Sealed Ledger',
        summary: 'Lin Shen crosses the canal bridge at twilight and meets Su Wan in the bamboo courtyard before a rooftop pursuit erupts.',
        scriptBody:
          'EXT. JIANGNAN CANAL BRIDGE - DUSK\n' +
          'Mist curls above dark canal water. Warm paper lanterns shimmer on both banks.\n' +
          'LIN SHEN stands on the arched stone bridge, clutching a rain-damp wooden satchel.\n\n' +
          'INT./EXT. BAMBOO COURTYARD - NIGHT\n' +
          'Rain patters on slate tiles. Amber light spills through carved lattice doors. SU WAN opens her folded fan.\n\n' +
          'SU WAN\n' +
          'You brought the ledger before the curfew bell.\n\n' +
          'LIN SHEN\n' +
          'Someone already knows it is in the town.\n\n' +
          'EXT. CANAL ROOFTOPS - NIGHT\n' +
          'A dark silhouette bursts over the eaves and sprints across moonlit tiles above the lantern street.',
        shots: [
          {
            id: 'shot-1',
            shotNumber: 1,
            sceneTitle: 'Bridge Arrival',
            cameraShot: 'Wide Establishing',
            cameraMove: 'Slow Push In',
            durationSec: 4,
            visualPrompt: 'Misty Jiangnan water town at dusk, lone cloaked traveler on stone bridge, warm lantern reflections on canal water',
            dialogue: 'Narrator: The ledger arrived with the evening mist.',
            characters: ['Lin Shen'],
            sceneAsset: 'Jiangnan Canal Bridge',
            previewImageUrl: IMG_JIANGNAN_COVER,
            status: 'ready',
          },
          {
            id: 'shot-2',
            shotNumber: 2,
            sceneTitle: 'Courtyard Meeting',
            cameraShot: 'Medium Wide',
            cameraMove: 'Gentle Pan Left',
            durationSec: 5,
            visualPrompt: 'Bamboo courtyard in autumn rain, wet slate tiles, warm amber light through lattice doors as Su Wan greets Lin Shen',
            dialogue: 'Su Wan: You brought the ledger before the curfew bell.',
            characters: ['Lin Shen', 'Su Wan'],
            sceneAsset: 'Rainy Bamboo Courtyard',
            previewImageUrl: IMG_SCENE_COURTYARD,
            status: 'ready',
          },
          {
            id: 'shot-3',
            shotNumber: 3,
            sceneTitle: 'Rooftop Pursuit',
            cameraShot: 'Dynamic Low Angle',
            cameraMove: 'Fast Tracking',
            durationSec: 4,
            visualPrompt: 'Shadowy figure leaping across moonlit traditional tiled rooftops above a lantern-lit river town',
            dialogue: 'Lin Shen: After him—do not let him reach the harbor!',
            characters: ['Lin Shen'],
            sceneAsset: 'Moonlit Canal Rooftops',
            previewImageUrl: IMG_STORYBOARD_ROOF,
            status: 'ready',
          },
        ],
      },
    ],
    nodes: [
      {
        id: 'node-script-1',
        type: 'text',
        x: 60,
        y: 80,
        width: 280,
        data: {
          title: 'Episode 1 Beat Sheet',
          roleTag: 'Script',
          content:
            '1. Lin Shen arrives on the misty canal bridge.\n2. Rendezvous with Su Wan in the rainy bamboo courtyard.\n3. Rooftop chase above the lantern market.',
          status: 'done',
        },
      },
      {
        id: 'node-char-lin',
        type: 'image',
        x: 60,
        y: 330,
        width: 240,
        data: {
          title: 'Lin Shen (@char_lin)',
          subtitle: 'Character Reference',
          assetCategory: 'character',
          imageUrl: IMG_CHAR_LIN_SHEN,
          prompt: 'Young martial scholar in slate grey robes with silver hairpin',
          status: 'done',
        },
      },
      {
        id: 'node-scene-court',
        type: 'image',
        x: 60,
        y: 640,
        width: 260,
        data: {
          title: 'Bamboo Courtyard (@scene_rain)',
          subtitle: 'Environment Reference',
          assetCategory: 'scene',
          imageUrl: IMG_SCENE_COURTYARD,
          prompt: 'Tranquil bamboo courtyard in autumn rain with warm amber lattice doors',
          status: 'done',
        },
      },
      {
        id: 'node-imggen-1',
        type: 'imageGen',
        x: 420,
        y: 220,
        width: 310,
        data: {
          title: 'Shot 02 Keyframe Composer',
          subtitle: 'Image Generation Node',
          prompt: 'Lin Shen and Su Wan standing near the warm amber lattice doors of the rainy bamboo courtyard, ink-wash donghua keyframe',
          aspectRatio: '16:9',
          stylePreset: 'Ink-Wash Donghua',
          imageUrl: IMG_SCENE_COURTYARD,
          status: 'done',
        },
      },
      {
        id: 'node-vidgen-1',
        type: 'videoGen',
        x: 820,
        y: 200,
        width: 320,
        data: {
          title: 'Shot 03 Rooftop Pursuit Clip',
          subtitle: 'Video Shot Node',
          prompt: 'Dynamic low-angle tracking shot across moonlit tiled rooftops above glowing lantern streets, billowing cloak and rain mist',
          cameraMove: 'Fast Tracking',
          durationSec: 4,
          aspectRatio: '16:9',
          imageUrl: IMG_STORYBOARD_ROOF,
          status: 'done',
        },
      },
      {
        id: 'node-audio-1',
        type: 'audio',
        x: 820,
        y: 550,
        width: 300,
        data: {
          title: 'Su Wan Dialogue Cue',
          subtitle: 'Voiceover & BGM',
          cueType: 'dialogue',
          voicePersona: 'Calm Alto Investigator',
          dialogueText: 'You brought the ledger before the curfew bell.',
          durationSec: 4,
          status: 'done',
        },
      },
      {
        id: 'node-previs-1',
        type: 'trumanMap',
        x: 420,
        y: 580,
        width: 300,
        data: {
          title: 'Courtyard Blocking Stage',
          subtitle: 'TrumanMap 3D Previs',
          previsTime: 'night',
          previsWeather: 'rain',
          previsCamera: 'Over-the-Shoulder · 35mm',
          status: 'done',
        },
      },
    ],
    edges: [
      { id: 'edge-1', source: 'node-script-1', target: 'node-imggen-1', label: 'Beat' },
      { id: 'edge-2', source: 'node-char-lin', target: 'node-imggen-1', label: '@char_lin' },
      { id: 'edge-3', source: 'node-scene-court', target: 'node-imggen-1', label: '@scene_rain' },
      { id: 'edge-4', source: 'node-imggen-1', target: 'node-vidgen-1', label: 'Start Frame' },
      { id: 'edge-5', source: 'node-previs-1', target: 'node-vidgen-1', label: 'Camera' },
    ],
    viewport: { x: 40, y: 20, zoom: 0.88 },
    previsStage: {
      timeOfDay: 'night',
      weather: 'rain',
      cameraPreset: 'ots',
      cameraAzimuth: 32,
      cameraPitch: 18,
      focalLengthMm: 35,
      entities: [
        { id: 'ent-1', name: 'Lin Shen', kind: 'actor', x: -24, z: 18, rotation: 25, color: '#475569', pose: 'Holding Ledger' },
        { id: 'ent-2', name: 'Su Wan', kind: 'actor', x: 22, z: -12, rotation: -145, color: '#3b82f6', pose: 'Holding Fan' },
        { id: 'ent-3', name: 'Stone Lantern', kind: 'prop', x: 54, z: 24, rotation: 0, color: '#f59e0b' },
        { id: 'ent-4', name: 'Bamboo Arch', kind: 'prop', x: -55, z: -38, rotation: 15, color: '#10b981' },
      ],
    },
  },
  {
    id: 'proj-amber-courier',
    name: 'The Amber Alley Courier',
    description: 'Vertical motion-comic series about a midnight parcel runner delivering luminous relics through a rain-slicked old quarter.',
    style: 'Cinematic 2D Anime',
    aspectRatio: '3:4',
    coverUrl: IMG_NEON_COURIER,
    updatedAt: '2026-12-19T14:15:00Z',
    sourceStory:
      'Every night at eleven, young courier Xiao Yu carries a sealed brass lantern down Cobblestone Lane. When the bookshop sign flickers twice, the parcel inside begins to hum.',
    assets: [SEED_ASSETS[4], SEED_ASSETS[1]],
    episodes: [
      {
        id: 'ep-courier-1',
        episodeNumber: 1,
        title: 'Episode 1: The Eleventh Hour',
        summary: 'Xiao Yu walks through the rainy cobblestone alley past The Lanterns Rest.',
        scriptBody:
          'EXT. COBBLESTONE ALLEY - NIGHT (RAIN)\n' +
          'Golden shopfront light reflects across wet stones. XIAO YU steps forward in a mustard raincoat, swinging a brass lantern.\n\n' +
          'XIAO YU\n' +
          'Third door past the clockmaker. Do not open before midnight.',
        shots: [
          {
            id: 'shot-c1',
            shotNumber: 1,
            sceneTitle: 'Rainy Alley Walk',
            cameraShot: 'Medium Full',
            cameraMove: 'Backward Dolly',
            durationSec: 5,
            visualPrompt: 'Young courier in mustard yellow raincoat carrying glowing brass lantern along wet cobblestone alley at night',
            dialogue: 'Xiao Yu: Third door past the clockmaker. Do not open before midnight.',
            characters: ['Xiao Yu'],
            sceneAsset: 'Cobblestone Alley',
            previewImageUrl: IMG_NEON_COURIER,
            status: 'ready',
          },
        ],
      },
    ],
    nodes: [
      {
        id: 'node-c-text',
        type: 'text',
        x: 80,
        y: 120,
        width: 280,
        data: {
          title: 'Series Logline & Tone',
          roleTag: 'Concept',
          content: 'Warm Ghibli-inspired nocturnal rain palette, wet cobblestones, brass lantern practical lighting.',
          status: 'done',
        },
      },
      {
        id: 'node-c-ref',
        type: 'image',
        x: 80,
        y: 360,
        width: 250,
        data: {
          title: 'Courier Key Visual',
          subtitle: 'Poster & Style Guide',
          assetCategory: 'character',
          imageUrl: IMG_NEON_COURIER,
          prompt: 'Young courier in yellow raincoat holding glowing brass lantern in rainy cobblestone alley',
          status: 'done',
        },
      },
      {
        id: 'node-c-analysis',
        type: 'frameAnalysis',
        x: 430,
        y: 220,
        width: 310,
        data: {
          title: 'Lighting & Lens Breakdown',
          subtitle: 'Frame Analysis Node',
          imageUrl: IMG_NEON_COURIER,
          status: 'idle',
        },
      },
    ],
    edges: [{ id: 'edge-c1', source: 'node-c-ref', target: 'node-c-analysis', label: 'Analyze' }],
    viewport: { x: 60, y: 40, zoom: 0.92 },
    previsStage: {
      timeOfDay: 'dusk',
      weather: 'rain',
      cameraPreset: 'wide',
      cameraAzimuth: 18,
      cameraPitch: 14,
      focalLengthMm: 28,
      entities: [
        { id: 'ent-c1', name: 'Xiao Yu', kind: 'actor', x: 0, z: 10, rotation: 0, color: '#eab308', pose: 'Carrying Lantern' },
        { id: 'ent-c2', name: 'Bookshop Facade', kind: 'prop', x: -45, z: -20, rotation: 90, color: '#f97316' },
      ],
    },
  },
];

export interface ExploreTemplate {
  id: string;
  title: string;
  creator: string;
  style: string;
  aspectRatio: '16:9' | '3:4' | '9:16';
  shotsCount: number;
  coverUrl: string;
  description: string;
  projectTemplateId: string;
}

export const EXPLORE_TEMPLATES: ExploreTemplate[] = [
  {
    id: 'exp-1',
    title: 'Lanterns Over Misty Canal',
    creator: 'HBAI Studio',
    style: 'Ink-Wash Donghua',
    aspectRatio: '16:9',
    shotsCount: 3,
    coverUrl: IMG_JIANGNAN_COVER,
    description: 'Complete multi-node workflow with character references, courtyard previs blocking, and rooftop chase storyboard.',
    projectTemplateId: 'proj-jiangnan-lanterns',
  },
  {
    id: 'exp-2',
    title: 'The Amber Alley Courier',
    creator: 'Toonflow Originals',
    style: 'Cinematic 2D Anime',
    aspectRatio: '3:4',
    shotsCount: 1,
    coverUrl: IMG_NEON_COURIER,
    description: 'Atmospheric nocturnal rain alley lighting study with frame analysis and vertical motion-comic pacing.',
    projectTemplateId: 'proj-amber-courier',
  },
  {
    id: 'exp-3',
    title: 'Moonlit Rooftop Pursuit',
    creator: 'Action Previs Lab',
    style: 'High-Contrast Action',
    aspectRatio: '16:9',
    shotsCount: 3,
    coverUrl: IMG_STORYBOARD_ROOF,
    description: 'Dynamic low-angle chase sequence template combining TrumanMap camera blocking and fast tracking shots.',
    projectTemplateId: 'proj-jiangnan-lanterns',
  },
];
