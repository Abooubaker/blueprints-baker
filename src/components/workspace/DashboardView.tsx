import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Copy,
  Plus,
  Search,
  Trash2,
  Undo2,
} from 'lucide-react';
import { Button, Input } from '@/src/components/ui/Primitives';
import { api } from '@/src/lib/api';
import { ROBOT_BLUEPRINTS, budgetTierForJod, budgetTierMeta } from '@/src/lib/robotics';
import { cn, formatJod, formatRelative, titleCase } from '@/src/lib/utils';
import type { ProjectStatus, ProjectSummary, RobotType } from '@/src/types';

const selectClass =
  'h-9 rounded-md border border-white/12 bg-canvas px-3 text-xs text-ink focus:border-[#FFCF94] focus:outline-none';

const STATUS_OPTIONS: Array<{ value: '' | ProjectStatus; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'planning', label: 'Planning' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'ready', label: 'Ready' },
  { value: 'archived', label: 'Archived' },
];

export function DashboardView({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | ProjectStatus>('');
  const [robotType, setRobotType] = useState<'' | RobotType>('');
  const [sort, setSort] = useState<'updated' | 'created' | 'name' | 'budget'>('updated');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listProjects({
        status: status || undefined,
        robot_type: robotType || undefined,
        sort,
        include_archived: includeArchived || status === 'archived',
        page_size: 100,
      });
      setProjects(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load projects.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, robotType, sort, includeArchived]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.robot_type.toLowerCase().includes(q),
    );
  }, [projects, search]);

  async function act(id: string, action: () => Promise<unknown>, message: string) {
    setBusyId(id);
    setError(null);
    try {
      await action();
      await load();
      window.setTimeout(() => {
        // keep the success quiet; the table refresh is the feedback
      }, 0);
      void message;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line-soft">
        <div>
          <p className="text-xs text-[#FFCF94]">Workspace Index</p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Robotics Projects
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Select a blueprint to inspect its BOM, pin schematic, firmware, 3D print cost, and budget.
          </p>
        </div>
        <Button size="md" onClick={() => onNavigate('/projects/new')}>
          <Plus className="size-4" />
          New robot build
        </Button>
      </div>

      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted tabular-nums">
            Showing {filtered.length} of {total} builds
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-faint" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter projects..."
                className="h-9 pl-8 text-xs"
                aria-label="Filter projects"
              />
            </div>
            <select
              aria-label="Filter by status"
              className={selectClass}
              value={status}
              onChange={(e) => setStatus(e.target.value as '' | ProjectStatus)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by robot type"
              className={selectClass}
              value={robotType}
              onChange={(e) => setRobotType(e.target.value as '' | RobotType)}
            >
              <option value="">All archetypes</option>
              {ROBOT_BLUEPRINTS.map((blueprint) => (
                <option key={blueprint.value} value={blueprint.value}>
                  {blueprint.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort projects"
              className={selectClass}
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
            >
              <option value="updated">Recently updated</option>
              <option value="created">Newest first</option>
              <option value="name">Name A–Z</option>
              <option value="budget">Highest budget</option>
            </select>
            <label className="inline-flex h-9 items-center gap-2 rounded-md border border-white/12 bg-canvas px-3 text-xs text-muted">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="accent-[#FFCF94]"
              />
              Archived
            </label>
          </div>
        </div>

        {error ? (
          <div role="alert" className="mb-4 border border-danger/40 bg-danger/10 px-4 py-3 text-xs text-danger">
            {error}
          </div>
        ) : null}

        <div className="border border-line-soft bg-surface overflow-x-auto rounded-md">
          {loading ? (
            <div className="p-6 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-12 bg-elevated/60 animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-white font-medium">No matching builds</p>
              <p className="mt-1 text-xs text-muted">
                Clear the filters or start from one of the archetypes below.
              </p>
              <div className="mt-4 flex justify-center gap-3">
                {search || status || robotType ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setStatus('');
                      setRobotType('');
                    }}
                  >
                    Clear filters
                  </Button>
                ) : null}
                <Button size="sm" onClick={() => onNavigate('/projects/new')}>
                  Create first build
                </Button>
              </div>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line-soft bg-canvas/60 text-xs text-faint">
                  <th className="py-3 px-4 font-normal">Project</th>
                  <th className="py-3 px-4 font-normal">Archetype</th>
                  <th className="py-3 px-4 font-normal">Platform</th>
                  <th className="py-3 px-4 font-normal">Status</th>
                  <th className="py-3 px-4 font-normal text-right">Budget</th>
                  <th className="py-3 px-4 font-normal text-right">Updated</th>
                  <th className="py-3 px-4 font-normal text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft text-xs">
                {filtered.map((project) => (
                  <tr
                    key={project.id}
                    onClick={() => onNavigate(`/projects/${project.id}`)}
                    className={cn(
                      'group cursor-pointer hover:bg-white/[0.025] transition-colors',
                      project.status === 'archived' && 'opacity-55',
                    )}
                  >
                    <td className="py-4 px-4">
                      <p className="text-sm font-medium text-white group-hover:text-[#FFCF94] transition-colors">
                        {project.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted line-clamp-1 max-w-md">
                        {project.description}
                      </p>
                    </td>
                    <td className="py-4 px-4 text-muted whitespace-nowrap">
                      {titleCase(project.robot_type)}
                    </td>
                    <td className="py-4 px-4 text-muted whitespace-nowrap">
                      {titleCase(project.specification?.target_platform ?? 'esp32')}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span
                        className={cn(
                          project.status === 'ready'
                            ? 'text-[#FFCF94]'
                            : project.status === 'archived'
                              ? 'text-faint'
                              : 'text-white/80',
                        )}
                      >
                        {titleCase(project.status)}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right text-white tabular-nums whitespace-nowrap">
                      <span className="block">{formatJod(project.budget_max_jod)}</span>
                      <span className="mt-0.5 block font-mono text-[10px] text-faint">
                        {budgetTierMeta(budgetTierForJod(project.budget_max_jod ?? 25)).label}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right text-faint tabular-nums whitespace-nowrap">
                      {formatRelative(project.updated_at)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          title="Duplicate"
                          aria-label={`Duplicate ${project.name}`}
                          disabled={busyId === project.id}
                          onClick={() => void act(project.id, () => api.duplicateProject(project.id), 'Duplicated')}
                          className="flex size-7 items-center justify-center rounded text-faint hover:text-ink hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Copy className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          title={project.status === 'archived' ? 'Restore' : 'Archive'}
                          aria-label={project.status === 'archived' ? `Restore ${project.name}` : `Archive ${project.name}`}
                          disabled={busyId === project.id}
                          onClick={() =>
                            void act(
                              project.id,
                              () => api.archiveProject(project.id, project.status !== 'archived'),
                              'Archived',
                            )
                          }
                          className="flex size-7 items-center justify-center rounded text-faint hover:text-ink hover:bg-white/[0.06] cursor-pointer"
                        >
                          {project.status === 'archived' ? (
                            <Undo2 className="size-3.5" />
                          ) : (
                            <Archive className="size-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Delete"
                          aria-label={`Delete ${project.name}`}
                          disabled={busyId === project.id}
                          onClick={() => {
                            if (!window.confirm(`Delete “${project.name}” permanently?`)) return;
                            void act(project.id, () => api.deleteProject(project.id), 'Deleted');
                          }}
                          className="flex size-7 items-center justify-center rounded text-faint hover:text-danger hover:bg-danger/10 cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <section>
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">Start from an archetype</p>
            <p className="mt-1 text-xs text-muted">
              One click opens the guided builder with the robot type pre-filled.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-line-soft border border-line-soft">
          {ROBOT_BLUEPRINTS.slice(0, 8).map((blueprint) => (
            <button
              key={blueprint.value}
              type="button"
              onClick={() => onNavigate(`/projects/new?preset=${blueprint.value}`)}
              className="group bg-surface p-4 text-left hover:bg-elevated transition-colors cursor-pointer"
            >
              <p className="text-sm font-medium text-ink group-hover:text-signal transition-colors">
                {blueprint.label}
              </p>
              <p className="mt-1 text-[11px] text-muted line-clamp-2">{blueprint.blurb}</p>
              <span className="mt-3 inline-flex items-center gap-1 font-mono text-[10px] text-faint group-hover:text-signal">
                Build <ArrowRight className="size-3" />
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
