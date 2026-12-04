import { ArrowRight, Check, Download, FileText, Gauge, RefreshCw, Settings2, TriangleAlert, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Button, ProgressBar } from '@/src/components/ui/Primitives';
import { api } from '@/src/lib/api';
import { PROJECT_MODULES } from '@/src/lib/constants';
import { budgetTierMeta } from '@/src/lib/robotics';
import { formatJod, formatRelative, titleCase } from '@/src/lib/utils';
import type { BuildArtifact, ProjectSummary } from '@/src/types';

export function ProjectOverview({
  project,
  build,
  onBuildUpdated,
  onNavigate,
}: {
  project: ProjectSummary;
  build: BuildArtifact;
  onBuildUpdated: (next: BuildArtifact) => void;
  onNavigate: (path: string) => void;
}) {
  const [regenerating, setRegenerating] = useState(false);

  const cheapestPrint = build.mechanical?.material_quotes.find((q) => q.is_cheapest) ??
    build.mechanical?.material_quotes[0];
  const plan = build.budget_plan;
  const tierMeta = plan ? budgetTierMeta(plan.tier) : null;
  const ownedItems = build.research?.bill_of_materials.filter((item) => item.owned).length ?? 0;

  const readyChecks: Record<string, boolean> = {
    components: Boolean(build.research),
    wiring: Boolean(build.electrical),
    programming: Boolean(build.programming?.bundles.length),
    mechanical: Boolean(build.mechanical),
    cost: Boolean(build.cost),
    docs: build.documentation.files.length > 0,
  };
  const readyCount = PROJECT_MODULES.filter((m) => readyChecks[m.slug]).length;

  async function handleRegenerate() {
    setRegenerating(true);
    try {
      const updated = await api.runBuild(project.id, true);
      onBuildUpdated(updated);
    } finally {
      setRegenerating(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line-soft">
        <div>
          <p className="font-mono text-[11px] text-signal">
            {titleCase(project.robot_type)} · {titleCase(project.difficulty)}
          </p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            {project.name}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted leading-relaxed">
            {build.specification?.summary || project.description}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={api.guideUrl(project.id)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/12 bg-surface px-3 font-mono text-[11px] text-muted hover:text-ink hover:border-signal/50 transition-colors"
          >
            <FileText className="size-3.5 text-signal" />
            Guide
          </a>
          <a
            href={api.bundleUrl(project.id)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/12 bg-surface px-3 font-mono text-[11px] text-muted hover:text-ink hover:border-signal/50 transition-colors"
          >
            <Download className="size-3.5 text-signal" />
            Bundle
          </a>
          <Button variant="secondary" size="sm" onClick={() => onNavigate(`/projects/${project.id}/manage`)}>
            <Settings2 className="size-3.5" />
            Manage
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleRegenerate()}
            disabled={regenerating}
          >
            <RefreshCw className={`size-3.5 ${regenerating ? 'animate-spin' : ''}`} />
            Regenerate
          </Button>
        </div>
      </div>

      {build.stale ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-warn/40 bg-warn/[0.06] px-4 py-3">
          <p className="flex items-start gap-2 text-xs text-warn">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span>
              This build is stale: {build.stale_reason ?? 'inputs changed since it was generated.'} Regenerate
              to re-plan parts, wiring, and firmware.
            </span>
          </p>
          <Button size="sm" onClick={() => void handleRegenerate()} disabled={regenerating}>
            <RefreshCw className={`size-3.5 ${regenerating ? 'animate-spin' : ''}`} />
            Regenerate now
          </Button>
        </div>
      ) : null}

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-line-soft border border-line-soft">
        <div className="bg-surface p-5">
          <p className="font-mono text-[11px] text-faint">Cash to spend</p>
          <p className="mt-2 font-mono text-2xl font-medium text-signal tabular-nums">
            {formatJod(build.cost?.total_jod)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-muted">Cheapest offers + chassis print</p>
        </div>
        <div className="bg-surface p-5">
          <p className="font-mono text-[11px] text-faint">Budget tier</p>
          <p className="mt-2 font-mono text-2xl font-medium text-ink tabular-nums">
            {tierMeta?.label ?? '—'}
          </p>
          <p className="mt-1 font-mono text-[11px] text-muted">
            {plan ? `${formatJod(plan.headroom_jod)} headroom` : 'Regenerate for a budget plan'}
          </p>
        </div>
        <div className="bg-surface p-5">
          <p className="font-mono text-[11px] text-faint">Owned parts credited</p>
          <p className="mt-2 font-mono text-2xl font-medium text-aqua tabular-nums">
            {formatJod(plan?.owned_value_jod ?? build.cost?.owned_value_jod)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-muted">
            {ownedItems > 0 ? `${ownedItems} BOM lines from your bench` : 'Nothing owned declared'}
          </p>
        </div>
        <div className="bg-surface p-5">
          <p className="font-mono text-[11px] text-faint">Cheapest chassis print</p>
          <p className="mt-2 font-mono text-2xl font-medium text-ink tabular-nums">
            {cheapestPrint ? formatJod(cheapestPrint.total_jod) : '—'}
          </p>
          <p className="mt-1 font-mono text-[11px] text-muted">
            {cheapestPrint ? `${cheapestPrint.material} · ${cheapestPrint.weight_g} g` : 'PLA'}
          </p>
        </div>
      </div>

      {plan && tierMeta ? (
        <div className="border border-line-soft bg-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-signal">
                <Gauge className="size-3.5" /> {tierMeta.label} budget plan · {titleCase(plan.strategy)}
              </p>
              <p className="mt-1 max-w-xl text-xs text-muted">{tierMeta.blurb}</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[10px] text-faint">Parts budget / ceiling</p>
              <p className="font-mono text-sm text-ink tabular-nums">
                {formatJod(plan.parts_budget_jod)} / {formatJod(plan.max_jod)}
              </p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="border border-line-soft bg-canvas/60 p-3">
              <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-faint">
                <Wallet className="size-3" /> Unlocked at this tier
              </p>
              <ul className="mt-1.5 grid gap-1 text-[11px] text-muted sm:grid-cols-2">
                {plan.unlocked_features.slice(0, 4).map((feature) => (
                  <li key={feature}>• {feature}</li>
                ))}
              </ul>
            </div>
            <div className="border border-line-soft bg-canvas/60 p-3">
              <p className="font-mono text-[10px] uppercase text-faint">
                {plan.next_tier ? `Next unlock · ${plan.next_tier.label}` : 'Top tier reached'}
              </p>
              <p className="mt-1.5 text-[11px] text-muted">
                {plan.next_tier
                  ? `Reach ${formatJod(plan.next_tier.min_jod)} to add ${plan.next_tier.unlocks
                      .slice(0, 2)
                      .join(' and ')}.`
                  : 'Spend remaining headroom on spares, telemetry, and a backup battery.'}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 items-start">
        {/* Left Specification Matrix */}
        <section className="border border-line-soft bg-surface">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-line-soft">
            <h2 className="font-mono text-xs text-ink">System Specification</h2>
            <span className="font-mono text-[11px] text-faint">
              v{project.specification?.version ?? 1} · {formatRelative(build.generated_at)}
            </span>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-line-soft border-b border-line-soft">
            {[
              ['Controller', titleCase(build.specification?.target_platform ?? 'esp32')],
              ['Drive topology', titleCase(build.specification?.drive_type ?? 'differential')],
              ['Power tree', build.specification?.power_source ?? '2S LiPo + 5V Buck'],
              ['Custom PCB', build.preferences.custom_pcb ? 'Yes' : 'No (harness)'],
              [
                'Peak draw',
                build.electrical?.power_budget.peak_current_ma
                  ? `${build.electrical.power_budget.peak_current_ma} mA`
                  : '—',
              ],
              [
                'Est. runtime',
                build.electrical?.power_budget.estimated_runtime_min
                  ? `${build.electrical.power_budget.estimated_runtime_min} min`
                  : '—',
              ],
            ].map(([label, val]) => (
              <div key={label} className="bg-canvas p-4">
                <dt className="font-mono text-[10px] text-faint uppercase">{label}</dt>
                <dd className="mt-1 text-xs font-medium text-ink">{val}</dd>
              </div>
            ))}
          </dl>

          {build.specification?.requirements.length ? (
            <div className="p-5">
              <p className="font-mono text-[11px] text-faint mb-3">Validated Requirements</p>
              <ul className="space-y-2">
                {build.specification.requirements.map((req) => (
                  <li key={req} className="flex items-start gap-2.5 text-xs text-muted">
                    <Check className="size-3.5 text-signal shrink-0 mt-0.5" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {/* Right Modules Index */}
        <section className="border border-line-soft bg-surface">
          <div className="px-5 py-3.5 border-b border-line-soft space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-xs text-ink">Engineering Artifacts</h2>
              <span className="font-mono text-[11px] text-signal tabular-nums">
                {readyCount} / {PROJECT_MODULES.length} ready
              </span>
            </div>
            <ProgressBar value={(readyCount / PROJECT_MODULES.length) * 100} />
          </div>

          <div className="divide-y divide-line-soft">
            {PROJECT_MODULES.map((mod) => (
              <button
                key={mod.slug}
                type="button"
                onClick={() => onNavigate(`/projects/${project.id}/${mod.slug}`)}
                className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-white/[0.025] transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="font-mono text-xs text-signal tabular-nums mt-0.5 shrink-0">
                    {mod.index}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink group-hover:text-signal transition-colors">
                      {mod.label}
                    </p>
                    <p className="mt-0.5 text-xs text-muted line-clamp-1">{mod.description}</p>
                  </div>
                </div>
                <ArrowRight className="size-4 text-faint group-hover:text-signal shrink-0 transition-colors" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
