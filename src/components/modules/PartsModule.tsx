import { ArrowUpRight, Search, Store } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ModuleFrame } from '@/src/components/modules/ModuleFrame';
import { Input } from '@/src/components/ui/Primitives';
import { formatJod, titleCase } from '@/src/lib/utils';
import type { BuildArtifact, StoreName } from '@/src/types';

export function PartsModule({
  projectId,
  build,
  onNavigate,
}: {
  projectId: string;
  build: BuildArtifact;
  onNavigate: (path: string) => void;
}) {
  const research = build.research;
  const [storeFilter, setStoreFilter] = useState<StoreName | 'all'>('all');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const raw = research?.bill_of_materials ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter(
      (i) =>
        i.role.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        (i.selection?.name.toLowerCase().includes(q) ?? false),
    );
  }, [research, query]);

  if (!research) {
    return (
      <ModuleFrame
        projectId={projectId}
        slug="components"
        title="Parts & Store Pricing"
        description="No bill of materials has been synthesized for this build yet."
        onNavigate={onNavigate}
      >
        <p className="text-sm text-muted">Return to Overview and regenerate the build.</p>
      </ModuleFrame>
    );
  }

  const shops = research.selected_shops ?? [];

  return (
    <ModuleFrame
      projectId={projectId}
      slug="components"
      title="Parts & Store Pricing"
      description="Selected bill of materials priced across your chosen stores, sorted cheapest first. Prices are curated JOD estimates."
      onNavigate={onNavigate}
    >
      <div className="space-y-6">
        {/* Top Summary & Filters */}
        <div className="grid sm:grid-cols-3 gap-px bg-line-soft border border-line-soft">
          <div className="bg-surface p-4">
            <p className="font-mono text-[10px] text-faint uppercase">BOM Line Items</p>
            <p className="mt-1 font-mono text-xl text-ink tabular-nums">
              {research.bill_of_materials.length} parts
            </p>
          </div>
          <div className="bg-surface p-4">
            <p className="font-mono text-[10px] text-faint uppercase">Cheapest parts to buy</p>
            <p className="mt-1 font-mono text-xl text-signal tabular-nums">
              {formatJod(research.total_purchase_jod ?? research.total_estimated_jod)}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-faint">
              {shops.length || 6} stores indexed
            </p>
          </div>
          <div className="bg-surface p-4">
            <p className="font-mono text-[10px] text-faint uppercase">Owned parts credited</p>
            <p className="mt-1 font-mono text-xl text-aqua tabular-nums">
              {formatJod(research.total_owned_value_jod ?? 0)}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-faint">Deducted from the cash total</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 bg-surface border border-line-soft p-1">
            <button
              type="button"
              onClick={() => setStoreFilter('all')}
              className={`px-3 py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                storeFilter === 'all' ? 'bg-signal text-signal-ink font-medium' : 'text-muted hover:text-ink'
              }`}
            >
              All stores
            </button>
            {shops.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStoreFilter(s)}
                className={`px-3 py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                  storeFilter === s ? 'bg-signal text-signal-ink font-medium' : 'text-muted hover:text-ink'
                }`}
              >
                {titleCase(s)}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-faint" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter parts..."
              className="h-9 pl-8 text-xs font-mono"
            />
          </div>
        </div>

        {/* Parts List */}
        <div className="space-y-4">
          {items.map((item, idx) => {
            const sel = item.selection;
            const offers = (sel?.offers ?? []).filter(
              (o) => storeFilter === 'all' || o.store === storeFilter,
            );
            return (
              <div key={`${item.role}-${idx}`} className="border border-line-soft bg-surface">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-line-soft">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-faint">
                      <span className="text-signal">#{String(idx + 1).padStart(2, '0')}</span>
                      <span>·</span>
                      <span>{titleCase(item.category)}</span>
                      <span>·</span>
                      <span>
                        Qty {item.purchase_quantity ?? item.quantity}
                        {item.owned_quantity ? ` buy · ${item.owned_quantity} owned` : ''}
                      </span>
                      {item.budget_fit ? (
                        <span className="border border-line px-1.5 py-0.5 text-[9px] uppercase text-muted">
                          {titleCase(item.budget_fit)}
                        </span>
                      ) : null}
                      {item.owned ? (
                        <span className="border border-aqua/40 bg-aqua/10 px-1.5 py-0.5 text-[9px] uppercase text-aqua">
                          Owned
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-1 text-base font-medium text-ink">
                      {sel?.name ?? titleCase(item.role)}
                    </h2>
                    {sel?.model_number ? (
                      <p className="font-mono text-[11px] text-muted mt-0.5">
                        {sel.manufacturer} · {sel.model_number}
                      </p>
                    ) : null}
                  </div>
                  <div className="sm:text-right font-mono tabular-nums">
                    <p className="text-[11px] text-faint">
                      {item.owned ? 'Source' : 'Cheapest unit price'}
                    </p>
                    <p className={`text-lg font-medium ${item.owned ? 'text-aqua' : 'text-signal'}`}>
                      {item.owned ? 'Your bench' : formatJod(sel?.cheapest_price_jod)}
                    </p>
                  </div>
                </div>

                {offers.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-line-soft bg-canvas/50 font-mono text-[10px] text-faint uppercase">
                          <th className="py-2 px-5 font-normal">Rank</th>
                          <th className="py-2 px-4 font-normal">Store</th>
                          <th className="py-2 px-4 font-normal">Availability</th>
                          <th className="py-2 px-4 font-normal text-right">Estimate</th>
                          <th className="py-2 px-5 font-normal text-right">Lookup</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-soft">
                        {offers.map((offer, oIdx) => (
                          <tr key={`${offer.store}-${oIdx}`} className="hover:bg-white/[0.02]">
                            <td className="py-2.5 px-5 font-mono tabular-nums text-faint">
                              {oIdx === 0 ? (
                                <span className="text-signal font-medium">01</span>
                              ) : (
                                String(oIdx + 1).padStart(2, '0')
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-ink font-medium">{offer.label}</td>
                            <td className="py-2.5 px-4 text-muted font-mono">
                              {titleCase(offer.availability)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-ink tabular-nums">
                              {formatJod(offer.price_jod)}
                            </td>
                            <td className="py-2.5 px-5 text-right">
                              {offer.product_url ? (
                                <a
                                  href={offer.product_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-mono text-[11px] text-signal hover:text-ink transition-colors"
                                >
                                  Search <ArrowUpRight className="size-3" />
                                </a>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="px-5 py-3 text-xs text-muted">
                    No offers matched the selected store filter.
                  </p>
                )}

                {item.rationale ? (
                  <div className="px-5 py-3 border-t border-line-soft bg-canvas/40 text-xs text-muted">
                    {item.rationale}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="border border-line-soft bg-surface/60 p-4 flex items-start gap-3">
          <Store className="size-4 text-signal shrink-0 mt-0.5" />
          <div className="text-xs text-muted space-y-1">
            {research.compatibility_notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </div>
        </div>
      </div>
    </ModuleFrame>
  );
}
