import { useState } from 'react';
import { Copy, Film, FolderOpen, Plus, Search, Trash2 } from 'lucide-react';
import type { ToonflowProject } from '../types/toonflow';

interface ProjectsViewProps {
  projects: ToonflowProject[];
  onOpenProject: (projectId: string) => void;
  onCreateBlankProject: () => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
}

export function ProjectsView({
  projects,
  onOpenProject,
  onCreateBlankProject,
  onDuplicateProject,
  onDeleteProject,
}: ProjectsViewProps) {
  const [query, setQuery] = useState('');
  const [ratioFilter, setRatioFilter] = useState<'all' | '16:9' | '9:16' | '3:4'>('all');

  const filtered = projects.filter((p) => {
    const matchesQuery =
      !query.trim() ||
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.description.toLowerCase().includes(query.toLowerCase()) ||
      p.style.toLowerCase().includes(query.toLowerCase());
    const matchesRatio = ratioFilter === 'all' || p.aspectRatio === ratioFilter;
    return matchesQuery && matchesRatio;
  });

  return (
    <div className="relative z-10 mx-auto max-w-[1160px] px-4 py-5 md:px-6 md:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="hidden font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 md:block">
            Projects
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 md:mt-1">
            Manage your short-drama canvases, scripts, and previs stages.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateBlankProject}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects by title or style..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-[#161922] dark:text-slate-100"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#161922]">
          {(['all', '16:9', '9:16', '3:4'] as const).map((ratio) => (
            <button
              key={ratio}
              type="button"
              onClick={() => setRatioFilter(ratio)}
              className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:flex-initial ${
                ratioFilter === ratio
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {ratio === 'all' ? 'All Ratios' : ratio}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 py-16 text-center dark:border-slate-800 dark:bg-[#161922]/70">
          <FolderOpen className="mb-3 h-10 w-10 text-slate-400" />
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            No matching projects
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Adjust your search filter or create a new production workspace.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => (
            <div
              key={project.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-blue-500/60 dark:border-slate-800 dark:bg-[#161922] dark:hover:border-blue-400/60"
            >
              <button
                type="button"
                onClick={() => onOpenProject(project.id)}
                className="relative h-44 w-full overflow-hidden bg-slate-100 text-left dark:bg-slate-900"
              >
                {project.coverUrl ? (
                  <img
                    src={project.coverUrl}
                    alt={project.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Film className="h-9 w-9 text-slate-400" />
                  </div>
                )}
              </button>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="text-left text-base font-semibold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                  >
                    {project.name}
                  </button>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {project.style} · {project.aspectRatio} · {project.nodes.length} nodes ·{' '}
                    {project.episodes.reduce((sum, ep) => sum + ep.shots.length, 0)} shots
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {project.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
                  >
                    Open Workspace
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicateProject(project.id)}
                      title="Duplicate project"
                      aria-label={`Duplicate ${project.name}`}
                      className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(project.id)}
                      title="Delete project"
                      aria-label={`Delete ${project.name}`}
                      className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
