import 'dotenv/config';
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { createCultivationHost } from './cultivation/local-host.mjs';
import * as cultivationWorldOps from './src/interactive/world';
import * as townOps from './src/town/town';

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.SYNTHIA_HOME && process.env.SYNTHIA_CULTIVATION_STATE ? '127.0.0.1' : '0.0.0.0';
const MODEL_TEXT = 'gemini-helium';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  return { mimeType, data: match[2] };
}

async function resolveImageInput(imageUrl: string): Promise<{ mimeType: string; data: string }> {
  const parsed = parseDataUrl(imageUrl);
  if (parsed) {
    return parsed;
  }

  // Allow safely reading bundled showcase images under src/assets/images/
  if (imageUrl.startsWith('/src/assets/images/')) {
    const safeName = path.basename(imageUrl);
    const imagesDir = path.resolve(process.cwd(), 'src/assets/images');
    const candidate = path.resolve(imagesDir, safeName);
    if (!candidate.startsWith(imagesDir + path.sep)) {
      throw new Error('Invalid asset path.');
    }
    const buf = await fs.readFile(candidate);
    const ext = path.extname(safeName).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { mimeType, data: buf.toString('base64') };
  }

  throw new Error('Unsupported image source. Upload a local image or select a built-in frame.');
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return 'Unexpected server error';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));
  const cultivation = createCultivationHost({ ops: cultivationWorldOps, townOps });
  app.post('/api/cultivation/:operation', async (req, res) => {
    // One explicitly local, private training residence. Never expose through a public proxy.
    const remote = req.socket.remoteAddress;
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote ?? '') || !/^localhost(?::\d+)?$|^127\.0\.0\.1(?::\d+)?$|^\[::1\](?::\d+)?$/.test(req.get('host') ?? '') || !req.is('application/json')) {
      res.status(403).json({ error: 'Cultivation is local-only.' }); return;
    }
    const origin = req.get('origin');
    if (origin && origin !== `http://${req.get('host')}`) { res.status(403).json({ error: 'Cross-origin cultivation is not permitted.' }); return; }
    try { res.json(await cultivation(req.params.operation, req.body)); }
    catch (error) { res.status(409).json({ error: extractErrorMessage(error) }); }
  });

  app.post('/api/prism/:operation', async (req, res) => {
    if (!['analyze', 'visual'].includes(req.params.operation)) { res.status(404).json({error:'Unknown Prism operation'}); return; }
    try {
      const upstream = await fetch('http://127.0.0.1:8765/' + req.params.operation, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(req.body), signal:AbortSignal.timeout(14000)});
      res.status(upstream.status).type('application/json').send(await upstream.text());
    } catch { res.status(503).json({error:'Start the local Prism Kotlin bridge first.'}); }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'toonflow-studio' });
  });

  // 1. Convert a story premise, novel excerpt, or prompt into a complete short-drama script, cast/scene assets, and storyboard shots
  // ---------- CosyVoice ----------
  // Speaks through a CosyVoice server (github.com/QwenAudio/CosyVoice, runtime/python/fastapi/server.py).
  // COSYVOICE_URL is its address, for example http://127.0.0.1:50000. COSYVOICE_VERSION is 2 or 3.
  const cosy = (process.env.COSYVOICE_URL ?? '').replace(/\/$/, ''), cosy3 = process.env.COSYVOICE_VERSION === '3';
  app.get('/api/voice/status', async (_req, res) => {
    if (!cosy) { res.json({ ready: false }); return; }
    try { const r = await fetch(`${cosy}/openapi.json`, { signal: AbortSignal.timeout(4000) }); res.json({ ready: r.ok }); } catch { res.json({ ready: false }); }
  });
  app.post('/api/voice/speak', async (req, res) => {
    const { text, voice, mood, speed, sample } = (req.body ?? {}) as { text?: unknown; voice?: unknown; mood?: unknown; speed?: unknown; sample?: unknown };
    if (!cosy) { res.status(503).json({ error: 'No CosyVoice server is connected.' }); return; }
    if (typeof text !== 'string' || !text.trim() || text.length > 600) { res.status(400).json({ error: 'Send a line of up to 600 characters.' }); return; }
    if (typeof voice !== 'string' || !/^[A-Z][a-z]{1,11}$/.test(voice)) { res.status(400).json({ error: 'Unknown voice.' }); return; }
    try {
      const wav = typeof sample === 'string' && sample ? Buffer.from(sample, 'base64') : await fs.readFile(path.join(process.cwd(), 'voice-samples', `${voice}.wav`));
      const pace = Number(speed) < 0.92 ? ' Speak slowly.' : Number(speed) > 1.08 ? ' Speak fast.' : '', how = `${typeof mood === 'string' ? mood.slice(0, 160) : 'Speak naturally.'}${pace}`;
      const form = new FormData(); form.append('tts_text', text); form.append('instruct_text', cosy3 ? `You are a helpful assistant. ${how}<|endofprompt|>` : `${how}<|endofprompt|>`); form.append('prompt_wav', new Blob([new Uint8Array(wav)], { type: 'audio/wav' }), 'voice.wav');
      const r = await fetch(`${cosy}/inference_instruct2`, { method: 'POST', body: form, signal: AbortSignal.timeout(180000) }); if (!r.ok) throw new Error(`CosyVoice answered ${r.status}`);
      const pcm = Buffer.from(await r.arrayBuffer()); if (pcm.length < 2000) throw new Error('CosyVoice sent no sound'); // it streams bare 16-bit samples at 24 kHz
      const head = Buffer.alloc(44); head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(24000, 24); head.writeUInt32LE(48000, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
      res.type('audio/wav').send(Buffer.concat([head, pcm]));
    } catch (error) { console.error('CosyVoice:', error); res.status(502).json({ error: 'The voice server could not say that line.' }); }
  });

  app.post('/api/ai/script-breakdown', async (req, res) => {
    try {
      const { story, style = 'Cinematic 2D Donghua', aspectRatio = '9:16', projectTitle } = req.body ?? {};
      if (typeof story !== 'string' || !story.trim()) {
        return res.status(400).json({ error: 'Story premise or script text is required.' });
      }

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'You are an experienced short-drama showrunner, storyboard director, and anime production supervisor. ' +
          'Transform user concepts or prose excerpts into production-ready vertical/widescreen drama breakdowns. ' +
          'Return concise, vivid, filmable visual descriptions suitable for AI storyboard and image generation.',
        input:
          `Project Title Hint: ${typeof projectTitle === 'string' && projectTitle.trim() ? projectTitle.trim() : 'Auto-title'}\n` +
          `Visual Style: ${String(style)}\n` +
          `Target Aspect Ratio: ${String(aspectRatio)}\n\n` +
          `Source Story / Premise:\n${story.trim().slice(0, 8000)}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short punchy project title.' },
              logline: { type: 'string', description: 'One-sentence dramatic hook.' },
              episodeTitle: { type: 'string', description: 'Episode 1 title.' },
              episodeSummary: { type: 'string', description: '2-3 sentence summary of Episode 1.' },
              scriptBody: {
                type: 'string',
                description: 'Formatted screenplay scenes with sluglines, action lines, and character dialogue.',
              },
              assets: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    category: { type: 'string', enum: ['character', 'scene', 'prop'] },
                    description: { type: 'string' },
                    prompt: { type: 'string', description: 'Visual design prompt for this character, scene, or prop.' },
                    tags: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['name', 'category', 'description', 'prompt', 'tags'],
                },
              },
              shots: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    shotNumber: { type: 'integer' },
                    sceneTitle: { type: 'string' },
                    cameraShot: { type: 'string', description: 'e.g. Wide Establishing, Close-Up, Over-the-Shoulder' },
                    cameraMove: { type: 'string', description: 'e.g. Slow Dolly In, Pan Right, Handheld Tracking, Static' },
                    durationSec: { type: 'integer' },
                    visualPrompt: { type: 'string', description: 'Detailed visual keyframe prompt.' },
                    dialogue: { type: 'string', description: 'Spoken line or narration, or empty string if silent.' },
                    characters: { type: 'array', items: { type: 'string' } },
                    sceneAsset: { type: 'string' },
                  },
                  required: [
                    'shotNumber',
                    'sceneTitle',
                    'cameraShot',
                    'cameraMove',
                    'durationSec',
                    'visualPrompt',
                    'dialogue',
                    'characters',
                    'sceneAsset',
                  ],
                },
              },
            },
            required: ['title', 'logline', 'episodeTitle', 'episodeSummary', 'scriptBody', 'assets', 'shots'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        return res.status(502).json({ error: 'Model returned an empty script breakdown.' });
      }
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (err) {
      return res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // 2. Compose a refined production prompt + stylized vector storyboard keyframe SVG
  app.post('/api/ai/compose-frame', async (req, res) => {
    try {
      const {
        prompt,
        style = 'Cinematic 2D Donghua',
        aspectRatio = '16:9',
        references = [],
        cameraMove,
      } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: 'Prompt is required to compose a frame.' });
      }

      const dimensions: Record<string, { w: number; h: number }> = {
        '16:9': { w: 640, h: 360 },
        '9:16': { w: 360, h: 640 },
        '3:4': { w: 420, h: 560 },
        '1:1': { w: 480, h: 480 },
      };
      const dim = dimensions[String(aspectRatio)] ?? dimensions['16:9'];
      const refText = Array.isArray(references) && references.length
        ? `\nConnected References:\n${references.map((r: string) => `- ${String(r)}`).join('\n')}`
        : '';

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'You are a storyboard artist and cinematographer for Toonflow. Given a shot prompt and optional references, ' +
          'craft: (1) a refined cinematic prompt, (2) concise lighting and lens notes, and (3) a rich, atmospheric, layered SVG ' +
          `storyboard illustration strictly sized viewBox="0 0 ${dim.w} ${dim.h}". ` +
          'Use multi-stop <linearGradient>/<radialGradient> skies and atmospheres, layered silhouettes, architectural/environment depth, ' +
          'expressive rim lighting, and clean geometric character/prop blocking shapes. Do NOT include <script>, <foreignObject>, or event handlers in the SVG.',
        input:
          `Prompt: ${prompt.trim()}\n` +
          `Style: ${String(style)}\n` +
          `Aspect Ratio: ${String(aspectRatio)} (viewBox="0 0 ${dim.w} ${dim.h}")\n` +
          (cameraMove ? `Camera Motion: ${String(cameraMove)}\n` : '') +
          refText,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              refinedPrompt: { type: 'string' },
              directorNotes: { type: 'string' },
              svgMarkup: {
                type: 'string',
                description: `Complete self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim.w} ${dim.h}">...</svg> storyboard illustration.`,
              },
            },
            required: ['refinedPrompt', 'directorNotes', 'svgMarkup'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        return res.status(502).json({ error: 'Model returned an empty frame composition.' });
      }
      const parsed = JSON.parse(raw) as { refinedPrompt: string; directorNotes: string; svgMarkup: string };
      // Sanitize SVG to strip any accidental script/event attributes
      const sanitizedSvg = String(parsed.svgMarkup || '')
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
        .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '');

      return res.json({
        refinedPrompt: parsed.refinedPrompt,
        directorNotes: parsed.directorNotes,
        svgMarkup: sanitizedSvg,
      });
    } catch (err) {
      return res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // 3. Multimodal Frame Analysis (inspires Toonflow FrameAnalysisNode)
  app.post('/api/ai/analyze-frame', async (req, res) => {
    try {
      const { imageUrl, notes = '' } = req.body ?? {};
      if (typeof imageUrl !== 'string' || !imageUrl.trim()) {
        return res.status(400).json({ error: 'An image is required for frame analysis.' });
      }

      const { mimeType, data } = await resolveImageInput(imageUrl.trim());
      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'You are a cinematography and animation frame analyst. Inspect the reference image and extract camera framing, lighting, color palette, recommended camera movement, and a clean recreation prompt.',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data,
          },
          {
            type: 'text',
            text: notes
              ? `Analyze this frame for storyboard production. Additional context: ${String(notes)}`
              : 'Analyze this frame for storyboard and short-drama production.',
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              framing: { type: 'string' },
              lighting: { type: 'string' },
              palette: { type: 'string' },
              cameraMove: { type: 'string' },
              recreationPrompt: { type: 'string' },
            },
            required: ['framing', 'lighting', 'palette', 'cameraMove', 'recreationPrompt'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        return res.status(502).json({ error: 'Model returned an empty frame analysis.' });
      }
      return res.json(JSON.parse(raw));
    } catch (err) {
      return res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // 4. Toonflow AI Director Agent with structured canvas/storyboard actions
  app.post('/api/ai/agent', async (req, res) => {
    try {
      const { message, history = [], projectContext = {} } = req.body ?? {};
      if (typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'Message is required.' });
      }

      const contextSummary = [
        `Project Name: ${projectContext.name || 'Untitled Drama'}`,
        `Style: ${projectContext.style || 'Cinematic 2D'}`,
        `Aspect Ratio: ${projectContext.aspectRatio || '9:16'}`,
        `Existing Assets: ${Array.isArray(projectContext.assets) ? projectContext.assets.join(', ') || 'None' : 'None'}`,
        `Canvas Nodes Count: ${Number(projectContext.nodeCount || 0)}`,
        `Episodes Count: ${Number(projectContext.episodeCount || 0)}`,
        projectContext.storyExcerpt ? `Story Excerpt: ${String(projectContext.storyExcerpt).slice(0, 1200)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const historyText = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role?: string; text?: string }) => `${m.role === 'user' ? 'Director' : 'Toonflow Agent'}: ${String(m.text || '')}`)
            .join('\n')
        : '';

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: MODEL_TEXT,
        system_instruction:
          'You are the Toonflow AI Production Agent inside a visual infinite-canvas studio for short dramas and animated comics. ' +
          'Give crisp, practical creative direction and ALWAYS propose actionable canvas/storyboard/asset updates in the `actions` array when the user asks to create shots, characters, scripts, scenes, or workflows. ' +
          'Valid node types in `actions[].nodes`: "text", "imageGen", "videoGen", "audio", "trumanMap". ' +
          'You can link nodes sequentially via `connectFromTempId` referencing an earlier node `tempId` in the same action.',
        input:
          `WORKSPACE CONTEXT:\n${contextSummary}\n\n` +
          (historyText ? `RECENT CONVERSATION:\n${historyText}\n\n` : '') +
          `USER REQUEST:\n${message.trim()}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string', description: 'Helpful, concise director response.' },
              actions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    type: { type: 'string', enum: ['add_nodes', 'add_storyboard_shots', 'add_assets'] },
                    label: { type: 'string', description: 'Short button label, e.g. Add 3 connected shot nodes' },
                    nodes: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          tempId: { type: 'string' },
                          type: { type: 'string', enum: ['text', 'imageGen', 'videoGen', 'audio', 'trumanMap'] },
                          title: { type: 'string' },
                          prompt: { type: 'string' },
                          content: { type: 'string' },
                          cameraMove: { type: 'string' },
                          durationSec: { type: 'integer' },
                          voicePersona: { type: 'string' },
                          dialogueText: { type: 'string' },
                          connectFromTempId: { type: 'string' },
                        },
                        required: ['tempId', 'type', 'title'],
                      },
                    },
                    shots: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          shotNumber: { type: 'integer' },
                          sceneTitle: { type: 'string' },
                          cameraShot: { type: 'string' },
                          cameraMove: { type: 'string' },
                          durationSec: { type: 'integer' },
                          visualPrompt: { type: 'string' },
                          dialogue: { type: 'string' },
                          characters: { type: 'array', items: { type: 'string' } },
                          sceneAsset: { type: 'string' },
                        },
                        required: [
                          'shotNumber',
                          'sceneTitle',
                          'cameraShot',
                          'cameraMove',
                          'durationSec',
                          'visualPrompt',
                          'dialogue',
                          'characters',
                          'sceneAsset',
                        ],
                      },
                    },
                    assets: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          category: { type: 'string', enum: ['character', 'scene', 'prop'] },
                          description: { type: 'string' },
                          prompt: { type: 'string' },
                          tags: { type: 'array', items: { type: 'string' } },
                        },
                        required: ['name', 'category', 'description', 'prompt', 'tags'],
                      },
                    },
                  },
                  required: ['type', 'label'],
                },
              },
            },
            required: ['reply', 'actions'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        return res.status(502).json({ error: 'Agent returned an empty response.' });
      }
      return res.json(JSON.parse(raw));
    } catch (err) {
      return res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Toonflow Studio server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Toonflow Studio server:', err);
  process.exit(1);
});
