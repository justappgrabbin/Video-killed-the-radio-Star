import { useState } from 'react';
import { EXPLORE_TEMPLATES, type ExploreTemplate } from '../data/seedProjects';
import { ArrowUpRight, X } from 'lucide-react';

interface ExploreViewProps {
  onRemixTemplate: (template: ExploreTemplate) => void;
}

export function ExploreView({ onRemixTemplate }: ExploreViewProps) {
  const [selected, setSelected] = useState<ExploreTemplate | null>(null);

  return (
    <div className="relative z-10 mx-auto max-w-[1160px] px-4 py-5 md:px-6 md:py-8">
      <div className="mb-5">
        <h1 className="hidden font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 md:block">
          Explore Workflows
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 md:mt-1">
          Inspect curated short-drama templates and clone their node graphs into your studio.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {EXPLORE_TEMPLATES.map((item) => (
          <div
            key={item.id}
            className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#161922]"
          >
            <button
              type="button"
              onClick={() => setSelected(item)}
              className="relative h-56 w-full overflow-hidden bg-slate-100 dark:bg-slate-900"
            >
              <img
                src={item.coverUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
              />
            </button>
            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {item.creator} · {item.style} · {item.aspectRatio}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.description}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelected(item)}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  Inspect details
                </button>
                <button
                  type="button"
                  onClick={() => onRemixTemplate(item)}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  <span>Remix</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#161922] sm:rounded-2xl">
            <div className="relative h-56 w-full bg-slate-900 sm:h-72">
              <img
                src={selected.coverUrl}
                alt={selected.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="absolute right-3 top-3 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-black/55 text-white hover:bg-black/75"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 sm:p-6">
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                {selected.title}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {selected.creator} · {selected.style} · {selected.aspectRatio} · {selected.shotsCount} shots
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {selected.description}
              </p>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRemixTemplate(selected);
                    setSelected(null);
                  }}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Clone to Workspace
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
