import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Film,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { EXPLORE_TEMPLATES, type ExploreTemplate } from '../data/seedProjects';
import type { AspectRatioOption, ToonflowProject } from '../types/toonflow';

const PROMPT_PHRASES = [
  'Describe the short drama, animated comic, or scene you want to create...',
  'Turn a one-line premise into character sheets, scripts, and storyboard shots...',
  'Stage a rain-soaked midnight chase across neon-lit rooftops...',
  'Extract cast, locations, and vertical 9:16 shot lists from your novel excerpt...',
];

const STYLE_OPTIONS = [
  'Ink-Wash Donghua',
  'Cinematic 2D Anime',
  'Noir Motion Comic',
  'Painterly Ghibli Aesthetic',
  '3D Stylized Previs',
];

const RATIO_OPTIONS: AspectRatioOption[] = ['9:16', '16:9', '3:4', '1:1'];

interface HomeViewProps {
  projects: ToonflowProject[];
  isGenerating: boolean;
  generationError: string | null;
  onCreateFromPrompt: (payload: {
    prompt: string;
    style: string;
    aspectRatio: AspectRatioOption;
    attachmentDataUrl?: string;
  }) => Promise<void>;
  onCreateBlankProject: () => void;
  onOpenProject: (projectId: string) => void;
  onRemixTemplate: (template: ExploreTemplate) => void;
  onNavigateSection: (section: 'projects' | 'explore') => void;
}

export function HomeView({
  projects,
  isGenerating,
  generationError,
  onCreateFromPrompt,
  onCreateBlankProject,
  onOpenProject,
  onRemixTemplate,
  onNavigateSection,
}: HomeViewProps) {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState(STYLE_OPTIONS[0]);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('9:16');
  const [attachmentUrl, setAttachmentUrl] = useState<string | undefined>();
  const [attachmentName, setAttachmentName] = useState<string | undefined>();
  const [phraseIdx, setPhraseIdx] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % PROMPT_PHRASES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachmentUrl(reader.result);
        setAttachmentName(file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    await onCreateFromPrompt({
      prompt: prompt.trim(),
      style,
      aspectRatio,
      attachmentDataUrl: attachmentUrl,
    });
  };

  const recentProjects = projects.slice(0, 3);

  return (
    <div className="relative z-10 mx-auto max-w-[1040px] px-4 py-5 md:px-6 md:py-12">
      {/* Brand Hero & Prompt Composer */}
      <section className="mb-10 md:mb-14">
        <div className="mb-5 hidden items-center gap-3 md:flex">
          <img
            src="/logo.png"
            alt="Toonflow"
            className="h-10 w-10 shrink-0 rounded-lg object-contain dark:invert"
          />
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 md:text-4xl">
            Toonflow
          </h1>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200/90 bg-white/85 p-4 shadow-sm backdrop-blur-md transition-colors focus-within:border-blue-500/70 dark:border-slate-800 dark:bg-[#161922]/85 dark:focus-within:border-blue-400/70 md:p-5"
        >
          {attachmentUrl && (
            <div className="mb-3 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900/60">
              <img
                src={attachmentUrl}
                alt={attachmentName || 'Reference attachment'}
                className="h-12 w-12 rounded object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                  {attachmentName || 'Reference image'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Attached to initial canvas reference node
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAttachmentUrl(undefined);
                  setAttachmentName(undefined);
                }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                aria-label="Remove attachment"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={PROMPT_PHRASES[phraseIdx]}
            rows={3}
            disabled={isGenerating}
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          {generationError && (
            <p className="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">
              {generationError}
            </p>
          )}

          <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 dark:border-slate-800/80 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isGenerating}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 sm:min-h-[38px] sm:rounded-lg"
              >
                <ImagePlus className="h-4 w-4" />
                <span>Reference</span>
              </button>

              <select
                aria-label="Visual style"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                disabled={isGenerating}
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 sm:min-h-[38px] sm:flex-initial sm:rounded-lg"
              >
                {STYLE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>

              <select
                aria-label="Aspect ratio"
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as AspectRatioOption)}
                disabled={isGenerating}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 sm:min-h-[38px] sm:rounded-lg"
              >
                {RATIO_OPTIONS.map((ratio) => (
                  <option key={ratio} value={ratio}>
                    {ratio}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={!prompt.trim() || isGenerating}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 sm:min-h-[40px] sm:w-auto"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating Storyboard...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Create Project</span>
                  <ArrowUp className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>

        <p className="mt-3 px-1 text-xs text-slate-500 dark:text-slate-400">
          Enter a story idea or paste a novel excerpt. Gemini generates the episode script, character &amp; scene references, and a connected storyboard canvas automatically.
        </p>
      </section>

      {/* Recent Projects */}
      <section className="mb-12">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Recent Projects
          </h2>
          <button
            type="button"
            onClick={() => onNavigateSection('projects')}
            className="inline-flex min-h-[40px] items-center text-sm font-medium text-blue-600 hover:underline whitespace-nowrap shrink-0 dark:text-blue-400"
          >
            View all
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={onCreateBlankProject}
            className="group flex min-h-[140px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-5 text-center transition-colors hover:border-blue-500 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-[#161922]/70 dark:hover:border-blue-400 dark:hover:bg-blue-950/20 md:min-h-[220px] md:p-6"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition-colors group-hover:bg-blue-600 group-hover:text-white dark:bg-slate-800 dark:text-slate-200">
              <Plus className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                New Blank Project
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Start with an empty canvas
              </p>
            </div>
          </button>

          {recentProjects.map((project) => (
            <button
              key={project.id}
              type="button"
              onClick={() => onOpenProject(project.id)}
              className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-colors hover:border-blue-500/60 dark:border-slate-800 dark:bg-[#161922] dark:hover:border-blue-400/60"
            >
              <div className="relative h-36 w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                {project.coverUrl ? (
                  <img
                    src={project.coverUrl}
                    alt={project.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-900">
                    <Film className="h-8 w-8 text-slate-400" />
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col justify-between p-3.5">
                <div>
                  <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {project.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {project.description}
                  </p>
                </div>
                <p className="mt-3 truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {project.style} · {project.aspectRatio} · {project.nodes.length} nodes
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Explore Workflows */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Featured Workflows
          </h2>
          <button
            type="button"
            onClick={() => onNavigateSection('explore')}
            className="text-sm font-medium text-blue-600 hover:underline whitespace-nowrap shrink-0 dark:text-blue-400"
          >
            Explore gallery
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {EXPLORE_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#161922]"
            >
              <div className="relative h-44 w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                <img
                  src={tpl.coverUrl}
                  alt={tpl.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {tpl.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {tpl.creator} · {tpl.style} · {tpl.aspectRatio}
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {tpl.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {tpl.shotsCount} storyboard shots
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemixTemplate(tpl)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-600 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-blue-500 dark:hover:text-white"
                  >
                    Remix in Studio
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
