import { ArrowRight, Gauge, Info, TriangleAlert, Wallet } from 'lucide-react';
import { ModuleFrame } from '@/src/components/modules/ModuleFrame';
import { budgetTierMeta } from '@/src/lib/robotics';
import { formatJod, titleCase } from '@/src/lib/utils';
import type { BuildArtifact } from '@/src/types';

export function CostModule({
  projectId,
  build,
  onNavigate,
}: {
  projectId: string;
  build: BuildArtifact;
  onNavigate: (path: string) => void;
}) {
  const cost = build.cost;
  const plan = build.budget_plan;
  const tierMeta = plan ? budgetTierMeta(plan.tier) : null;
  const ownedValue = Number(cost?.owned_value_jod ?? 0);

  if (!cost) {
    return (
      <ModuleFrame
        projectId={projectId}
        slug="cost"
        title="JOD Budget Roll-up"
        description="No cost estimate available."
        onNavigate={onNavigate}
      >
        <p className="text-sm text-muted">Regenerate the build to compute the budget.</p>
      </ModuleFrame>
    );
  }

  return (
    <ModuleFrame
      projectId={projectId}
      slug="cost"
      title="JOD Budget Roll-up"
      description="Consolidated parts subtotal plus selected 3D print material cost."
      onNavigate={onNavigate}
    >
      <div className="space-y-6">
        <div className="grid sm:grid-cols-3 gap-px bg-line-soft border border-line-soft">
          <div className="bg-surface p-5">
            <p className="font-mono text-[11px] text-faint">Cash to spend (JOD)</p>
            <p className="mt-2 font-mono text-2xl font-medium text-signal tabular-nums">
              {formatJod(cost.total_jod)}
            </p>
            <p className="mt-1 text-[11px] text-muted">Parts at the cheapest store + print</p>
          </div>
          <div className="bg-surface p-5">
            <p className="font-mono text-[11px] text-faint">Owned parts credited</p>
            <p className="mt-2 font-mono text-2xl font-medium text-ink tabular-nums">
              {formatJod(ownedValue)}
            </p>
            <p className="mt-1 text-[11px] text-muted">Already on your bench, not re-bought</p>
          </div>
          <div className="bg-surface p-5">
            <p className="font-mono text-[11px] text-faint">Budget status</p>
            <p
              className={`mt-2 font-mono text-2xl font-medium ${
                cost.budget_status === 'over'
                  ? 'text-danger'
                  : cost.budget_status === 'under'
                    ? 'text-aqua'
                    : 'text-signal'
              }`}
            >
              {titleCase(cost.budget_status)}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              Ceiling {formatJod(cost.budget.max_jod ?? plan?.max_jod)}
            </p>
          </div>
        </div>

        {plan && tierMeta ? (
          <div className="border border-signal/25 bg-signal/[0.04] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-signal">
                  <Gauge className="size-3.5" /> {tierMeta.label} tier · {titleCase(plan.strategy)}
                </p>
                <p className="mt-1 text-xs text-muted">{tierMeta.blurb}</p>
              </div>
              <div className="text-right font-mono">
                <p className="text-[11px] text-faint">Headroom</p>
                <p
                  className={`text-xl tabular-nums ${
                    plan.headroom_jod < 0 ? 'text-danger' : 'text-aqua'
                  }`}
                >
                  {formatJod(plan.headroom_jod)}
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="border border-line-soft bg-canvas/60 p-3">
                <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-faint">
                  <Wallet className="size-3" /> Unlocked by this budget
                </p>
                <ul className="mt-1.5 space-y-1 text-[11px] text-muted">
                  {plan.unlocked_features.slice(0, 4).map((feature) => (
                    <li key={feature}>• {feature}</li>
                  ))}
                </ul>
              </div>
              {plan.next_tier ? (
                <div className="border border-line-soft bg-canvas/60 p-3">
                  <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-faint">
                    <ArrowRight className="size-3" /> Next unlock · {plan.next_tier.label}
                  </p>
                  <p className="mt-1.5 text-[11px] text-muted">
                    Reach {formatJod(plan.next_tier.min_jod)} to add{' '}
                    {plan.next_tier.unlocks.slice(0, 2).join(' and ')}.
                  </p>
                </div>
              ) : (
                <div className="border border-line-soft bg-canvas/60 p-3">
                  <p className="font-mono text-[10px] uppercase text-faint">Top tier reached</p>
                  <p className="mt-1.5 text-[11px] text-muted">
                    Remaining headroom is best spent on spares, telemetry, and a competition backup battery.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : null}

        <div className="border border-line-soft bg-surface overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-line-soft bg-canvas/50 font-mono text-[10px] text-faint uppercase">
                <th className="py-3 px-5 font-normal">Item</th>
                <th className="py-3 px-4 font-normal">Category</th>
                <th className="py-3 px-4 font-normal">Store</th>
                <th className="py-3 px-4 font-normal text-right">Qty</th>
                <th className="py-3 px-5 font-normal text-right">Total (JOD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {cost.line_items.map((item, idx) => (
                <tr key={`${item.label}-${idx}`} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-5 text-ink font-medium">
                    {item.label}
                    {item.owned ? (
                      <span className="ml-2 border border-aqua/40 bg-aqua/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-aqua">
                        Owned
                      </span>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 font-mono text-muted">{titleCase(item.category)}</td>
                  <td className="py-3 px-4 font-mono text-muted">{titleCase(item.supplier)}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-muted">
                    {item.quantity}
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-ink">
                    {formatJod(item.line_total_jod)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-line-soft bg-canvas/40 font-mono">
              <tr>
                <td colSpan={4} className="py-2.5 px-5 text-muted">
                  Components subtotal
                </td>
                <td className="py-2.5 px-5 text-right text-ink tabular-nums">
                  {formatJod(cost.subtotal_jod)}
                </td>
              </tr>
              {ownedValue > 0 ? (
                <tr className="border-t border-line-soft">
                  <td colSpan={4} className="py-2.5 px-5 text-aqua">
                    Owned parts credited (not purchased)
                  </td>
                  <td className="py-2.5 px-5 text-right text-aqua tabular-nums">
                    −{formatJod(ownedValue)}
                  </td>
                </tr>
              ) : null}
              <tr className="border-t border-line-soft">
                <td colSpan={4} className="py-2.5 px-5 text-muted">
                  3D print ({build.mechanical?.selected_material ?? 'PLA'})
                </td>
                <td className="py-2.5 px-5 text-right text-ink tabular-nums">
                  {formatJod(cost.print_cost_jod)}
                </td>
              </tr>
              <tr className="border-t border-line-soft bg-signal/10">
                <td colSpan={4} className="py-3 px-5 text-ink font-medium">
                  Project Total
                </td>
                <td className="py-3 px-5 text-right text-signal font-semibold tabular-nums">
                  {formatJod(cost.total_jod)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="grid md:grid-cols-2 gap-px bg-line-soft border border-line-soft">
          <div className="bg-surface p-5">
            <h2 className="font-mono text-xs text-signal mb-3">Cost Optimization Options</h2>
            <ul className="space-y-3">
              {cost.alternatives.map((alt) => (
                <li key={alt.description} className="border border-line-soft bg-canvas p-3.5 text-xs">
                  <p className="text-ink font-medium">{alt.description}</p>
                  <p className="mt-1 font-mono text-[11px] text-aqua">
                    Saves {formatJod(alt.savings_jod)}
                  </p>
                  <p className="mt-1 text-faint">{alt.tradeoffs.join(' · ')}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-surface p-5">
            <h2 className="font-mono text-xs text-aqua mb-3 flex items-center gap-2">
              <Info className="size-3.5" />
              Pricing Assumptions
            </h2>
            <ul className="space-y-2 text-xs text-muted leading-relaxed">
              {cost.assumptions.map((a) => (
                <li key={a}>• {a}</li>
              ))}
            </ul>
            <div className="mt-4 flex items-start gap-2 border border-warn/25 bg-warn/[0.05] p-3 text-xs text-muted">
              <TriangleAlert className="size-3.5 text-warn shrink-0 mt-0.5" />
              <span>Confirm live stock and courier fees at each vendor before purchasing.</span>
            </div>
          </div>
        </div>
      </div>
    </ModuleFrame>
  );
}
