import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, ShieldAlert, Wallet } from 'lucide-react';
import { Button } from '@/src/components/ui/Primitives';
import { WorkspaceShell } from '@/src/components/workspace/WorkspaceShell';
import { api, type SharedPayload } from '@/src/lib/api';
import { budgetTierMeta } from '@/src/lib/robotics';
import { formatJod, formatRelative, titleCase } from '@/src/lib/utils';

export function SharedBuildView({
  token,
  onNavigate,
}: {
  token: string;
  onNavigate: (path: string) => void;
}) {
  const [payload, setPayload] = useState<SharedPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getShared(token)
      .then((res) => {
        if (active) setPayload(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load shared build.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-canvas p-10">
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="h-10 w-64 bg-surface animate-pulse" />
          <div className="h-48 w-full bg-surface animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="min-h-dvh bg-canvas p-10 text-ink">
        <div className="mx-auto max-w-xl border border-line-soft bg-surface p-8 text-center">
          <ShieldAlert className="mx-auto size-6 text-warn" />
          <p className="mt-3 text-sm font-medium">{error ?? 'Share link unavailable'}</p>
          <p className="mt-1 text-xs text-muted">
            The owner may have revoked it, or it may have expired.
          </p>
          <Button className="mt-5" size="sm" onClick={() => onNavigate('/')}>
            Go to Albayraq
          </Button>
        </div>
      </div>
    );
  }

  const { project, build, share } = payload;
  const tier = build.budget_plan ? budgetTierMeta(build.budget_plan.tier) : null;
  const bom = build.research?.bill_of_materials ?? [];
  const owned = bom.filter((item) => item.owned).length;

  return (
    <WorkspaceShell currentPath={`/share/${token}`} onNavigate={onNavigate} breadcrumbs={['Shared build', project.name]}>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line-soft">
          <div>
            <p className="font-mono text-[11px] text-signal">
              Read-only share · {share.label} · expires {share.expires_at ? formatRelative(share.expires_at) : 'never'}
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
              {project.name}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">{build.specification?.summary ?? project.description}</p>
          </div>
          <div className="flex gap-2">
            <a
              href={api.guideUrl(project.id)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 border border-line bg-surface px-3 py-2 font-mono text-[11px] text-muted hover:text-ink"
            >
              <Download className="size-3.5 text-signal" /> Guide
            </a>
            <Button variant="secondary" size="sm" onClick={() => onNavigate('/')}>
              <ArrowLeft className="size-3.5" /> Albayraq
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-line-soft border border-line-soft">
          {[
            ['Cash to spend', formatJod(build.cost?.total_jod), 'Cheapest store offers'],
            ['Budget tier', tier?.label ?? '—', build.budget_plan ? `${formatJod(build.budget_plan.headroom_jod)} headroom` : ''],
            ['Owned parts', formatJod(build.cost?.owned_value_jod), `${owned} lines from the bench`],
            [
              'Validation',
              `${build.validation?.error_count ?? 0} / ${build.validation?.warning_count ?? 0}`,
              'errors / warnings',
            ],
          ].map(([label, value, hint]) => (
            <div key={label} className="bg-surface p-5">
              <p className="font-mono text-[11px] text-faint">{label}</p>
              <p className="mt-2 font-mono text-xl text-signal tabular-nums">{value}</p>
              <p className="mt-1 font-mono text-[10px] text-muted">{hint}</p>
            </div>
          ))}
        </div>

        <section className="border border-line-soft bg-surface">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-line-soft">
            <h2 className="font-mono text-xs text-ink">Bill of Materials</h2>
            <span className="font-mono text-[11px] text-faint">{bom.length} lines</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-line-soft bg-canvas/60 font-mono text-[10px] text-faint uppercase">
                  <th className="py-2.5 px-4 font-normal">Role</th>
                  <th className="py-2.5 px-4 font-normal">Part</th>
                  <th className="py-2.5 px-4 font-normal text-right">Qty</th>
                  <th className="py-2.5 px-4 font-normal text-right">Unit</th>
                  <th className="py-2.5 px-4 font-normal text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {bom.map((item, index) => (
                  <tr key={`${item.role}-${index}`}>
                    <td className="py-2.5 px-4 font-mono text-signal">{titleCase(item.role)}</td>
                    <td className="py-2.5 px-4 text-ink">{item.selection?.name ?? '—'}</td>
                    <td className="py-2.5 px-4 text-right text-muted tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 px-4 text-right text-muted tabular-nums">
                      {formatJod(item.selection?.cheapest_price_jod ?? item.selection?.price_jod)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-[10px] text-faint">
                      {item.owned ? 'owned' : titleCase(item.selection?.cheapest_store ?? item.selection?.supplier ?? '—')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid sm:grid-cols-2 gap-px bg-line-soft border border-line-soft">
          <div className="bg-surface p-5">
            <p className="flex items-center gap-2 font-mono text-[11px] text-signal">
              <Wallet className="size-3.5" /> Budget plan
            </p>
            <ul className="mt-2 space-y-1 text-xs text-muted">
              <li>Parts budget: {formatJod(build.budget_plan?.parts_budget_jod)}</li>
              <li>Projected total: {formatJod(build.budget_plan?.projected_total_jod)}</li>
              <li>Owned credit: {formatJod(build.budget_plan?.owned_value_jod)}</li>
              <li>Strategy: {titleCase(build.budget_plan?.strategy ?? 'balanced')}</li>
            </ul>
          </div>
          <div className="bg-surface p-5">
            <p className="flex items-center gap-2 font-mono text-[11px] text-signal">
              <CheckCircle2 className="size-3.5" /> Validation
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-muted">
              {(build.validation?.findings ?? []).slice(0, 6).map((item) => (
                <li key={item.code}>
                  <span className={item.severity === 'error' ? 'text-danger' : 'text-warn'}>
                    {item.code}
                  </span>{' '}
                  {item.message}
                </li>
              ))}
              {!build.validation?.findings.length ? <li>No findings. This build passed the checks.</li> : null}
            </ul>
          </div>
        </section>
      </div>
    </WorkspaceShell>
  );
}
