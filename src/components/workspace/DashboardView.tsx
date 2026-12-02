import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { Button, Input } from '@/src/components/ui/Primitives';
import { api } from '@/src/lib/api';
import { budgetTierForJod, budgetTierMeta } from '@/src/lib/robotics';
import { formatJod, formatRelative, titleCase } from '@/src/lib/utils';
import type { ProjectSummary } from '@/src/types';

export function DashboardView({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    api
      .listProjects()
      .then((res) => {
        if (active) setProjects(res.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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

      {/* Filter & Project Table */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted tabular-nums">
            Showing {filtered.length} of {projects.length} builds
          </span>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-faint" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter projects..."
              className="h-9 pl-8 text-xs"
              aria-label="Filter projects"
            />
          </div>
        </div>

        <div className="border border-line-soft bg-surface overflow-x-auto rounded-md">
          {loading ? (
            <div className="p-6 space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="h-12 bg-elevated/60 animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-white font-medium">No matching builds</p>
              <p className="mt-1 text-xs text-muted">
                Clear your search filter or start a new robot specification.
              </p>
              <div className="mt-4 flex justify-center gap-3">
                {search ? (
                  <Button variant="secondary" size="sm" onClick={() => setSearch('')}>
                    Clear filter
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
                  <th className="py-3 px-4 font-normal" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft text-xs">
                {filtered.map((project) => (
                  <tr
                    key={project.id}
                    onClick={() => onNavigate(`/projects/${project.id}`)}
                    className="group cursor-pointer hover:bg-white/[0.025] transition-colors"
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
                        className={
                          project.status === 'ready' ? 'text-[#FFCF94]' : 'text-white/80'
                        }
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
                    <td className="py-4 px-4 text-right">
                      <ArrowRight className="size-4 text-faint group-hover:text-[#FFCF94] inline-block transition-colors" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
