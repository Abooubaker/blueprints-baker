import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { ModuleFrame } from '@/src/components/modules/ModuleFrame';
import { Button } from '@/src/components/ui/Primitives';
import { cn } from '@/src/lib/utils';
import type { BuildArtifact } from '@/src/types';

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.split('/').at(-1) ?? 'doc.md';
  a.click();
  URL.revokeObjectURL(url);
}

function MarkdownView({ content }: { content: string }) {
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-muted">
      {content.split('\n').map((line, i) => {
        if (line.startsWith('# ')) {
          return (
            <h2 key={i} className="text-xl font-semibold text-ink pt-1">
              {line.slice(2)}
            </h2>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={i} className="text-base font-medium text-signal pt-3">
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <p key={i} className="flex gap-2.5 pl-1">
              <span className="text-signal">•</span>
              <span>{line.slice(2)}</span>
            </p>
          );
        }
        if (line.startsWith('|')) {
          return (
            <p key={i} className="font-mono text-xs text-ink/85 overflow-x-auto whitespace-pre">
              {line}
            </p>
          );
        }
        if (!line.trim()) return <div key={i} className="h-1" />;
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}

export function DocsModule({
  projectId,
  build,
  onNavigate,
}: {
  projectId: string;
  build: BuildArtifact;
  onNavigate: (path: string) => void;
}) {
  const files = build.documentation.files ?? [];
  const [activePath, setActivePath] = useState<string | null>(null);
  const active = files.find((f) => f.path === activePath) ?? files[0] ?? null;

  if (!active) {
    return (
      <ModuleFrame
        projectId={projectId}
        slug="docs"
        title="Engineering Documentation"
        description="No documentation files generated."
        onNavigate={onNavigate}
      >
        <p className="text-sm text-muted">Regenerate the build to emit documentation.</p>
      </ModuleFrame>
    );
  }

  return (
    <ModuleFrame
      projectId={projectId}
      slug="docs"
      title="Engineering Documentation"
      description="Consolidated project dossier covering architecture, sourcing, wiring safety, and fabrication."
      onNavigate={onNavigate}
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => downloadMarkdown(active.path, active.content)}
        >
          <Download className="size-3.5" />
          Download {active.path.split('/').at(-1)}
        </Button>
      }
    >
      <div className="grid lg:grid-cols-[240px_1fr] gap-px bg-line-soft border border-line-soft">
        <aside className="bg-surface">
          <div className="px-4 py-3 border-b border-line-soft font-mono text-[10px] text-faint uppercase">
            Dossier Files ({files.length})
          </div>
          <ul className="divide-y divide-line-soft">
            {files.map((file) => (
              <li key={file.path}>
                <button
                  type="button"
                  onClick={() => setActivePath(file.path)}
                  className={cn(
                    'flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors cursor-pointer',
                    file.path === active.path
                      ? 'bg-signal/12 text-ink'
                      : 'text-muted hover:text-ink hover:bg-white/[0.02]',
                  )}
                >
                  <FileText className="size-3.5 text-signal shrink-0 mt-0.5" />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium truncate">{file.title}</span>
                    <span className="block font-mono text-[10px] text-faint truncate">
                      {file.path}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <article className="bg-canvas p-6 sm:p-8 min-h-[380px]">
          <MarkdownView content={active.content} />
        </article>
      </div>
    </ModuleFrame>
  );
}
