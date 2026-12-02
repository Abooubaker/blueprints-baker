import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/src/components/ui/Primitives';
import { PROJECT_MODULES, type ModuleSlug } from '@/src/lib/constants';

export function ModuleFrame({
  projectId,
  slug,
  title,
  description,
  actions,
  onNavigate,
  children,
}: {
  projectId: string;
  slug: ModuleSlug;
  title: string;
  description: string;
  actions?: React.ReactNode;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}) {
  const index = PROJECT_MODULES.findIndex((m) => m.slug === slug);
  const prev = index > 0 ? PROJECT_MODULES[index - 1] : null;
  const next = index >= 0 && index < PROJECT_MODULES.length - 1 ? PROJECT_MODULES[index + 1] : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line-soft">
        <div>
          <p className="font-mono text-[11px] text-signal tabular-nums">
            Module {PROJECT_MODULES[index]?.index ?? '01'} of 0{PROJECT_MODULES.length}
          </p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            {title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted leading-relaxed">{description}</p>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
      </div>

      <div>{children}</div>

      <div className="flex items-center justify-between pt-6 border-t border-line-soft">
        {prev ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate(`/projects/${projectId}/${prev.slug}`)}
          >
            <ArrowLeft className="size-3.5" />
            {prev.index}. {prev.label}
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onNavigate(`/projects/${projectId}`)}
          >
            <ArrowLeft className="size-3.5" />
            Overview
          </Button>
        )}

        {next ? (
          <Button
            size="sm"
            onClick={() => onNavigate(`/projects/${projectId}/${next.slug}`)}
          >
            {next.index}. {next.label}
            <ArrowRight className="size-3.5" />
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNavigate(`/projects/${projectId}`)}
          >
            Back to overview
          </Button>
        )}
      </div>
    </div>
  );
}
