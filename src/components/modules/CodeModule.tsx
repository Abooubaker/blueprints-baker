import { useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderTree } from 'lucide-react';
import { ModuleFrame } from '@/src/components/modules/ModuleFrame';
import { Button } from '@/src/components/ui/Primitives';
import { cn } from '@/src/lib/utils';
import type { BuildArtifact, CodeLanguage } from '@/src/types';

function downloadFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function CodeModule({
  projectId,
  build,
  onNavigate,
}: {
  projectId: string;
  build: BuildArtifact;
  onNavigate: (path: string) => void;
}) {
  const bundles = build.programming?.bundles ?? [];
  const [activeLang, setActiveLang] = useState<CodeLanguage | null>(null);
  const [activePath, setActivePath] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const bundle = bundles.find((b) => b.language === activeLang) ?? bundles[0] ?? null;
  const file = bundle?.files.find((f) => f.path === activePath) ?? bundle?.files[0] ?? null;

  async function handleCopy() {
    if (!file) return;
    await navigator.clipboard.writeText(file.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (!bundle || !file) {
    return (
      <ModuleFrame
        projectId={projectId}
        slug="programming"
        title="Firmware & Source Code"
        description="No firmware bundles generated."
        onNavigate={onNavigate}
      >
        <p className="text-sm text-muted">Regenerate the build to emit source bundles.</p>
      </ModuleFrame>
    );
  }

  return (
    <ModuleFrame
      projectId={projectId}
      slug="programming"
      title="Firmware & Source Code"
      description="Multi-file starter bundles derived directly from the validated electrical pin map."
      onNavigate={onNavigate}
    >
      <div className="space-y-6">
        {/* Language Selector */}
        <div className="flex flex-wrap items-center gap-px bg-line-soft border border-line-soft w-fit">
          {bundles.map((b) => (
            <button
              key={b.language}
              type="button"
              onClick={() => {
                setActiveLang(b.language);
                setActivePath(b.files[0]?.path ?? null);
              }}
              className={cn(
                'px-4 py-2 font-mono text-xs transition-colors cursor-pointer',
                b.language === bundle.language
                  ? 'bg-signal text-signal-ink font-medium'
                  : 'bg-surface text-muted hover:text-ink',
              )}
            >
              {b.display_name}
            </button>
          ))}
        </div>

        {/* Code IDE Container */}
        <div className="border border-line-soft bg-canvas">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-line-soft bg-surface">
            <span className="font-mono text-xs text-muted">
              {file.path} · {bundle.framework}
            </span>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => void handleCopy()}>
                {copied ? <Check className="size-3.5 text-aqua" /> : <Copy className="size-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadFile(file.path.split('/').at(-1) ?? 'main.txt', file.content)}
              >
                <Download className="size-3.5" />
                Download
              </Button>
            </div>
          </div>

          <div className="grid md:grid-cols-[220px_1fr] min-h-[420px]">
            <aside className="border-b md:border-b-0 md:border-r border-line-soft bg-surface/50">
              <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-line-soft font-mono text-[10px] text-faint uppercase">
                <FolderTree className="size-3" />
                Files
              </div>
              <ul className="divide-y divide-line-soft">
                {bundle.files.map((item) => (
                  <li key={item.path}>
                    <button
                      type="button"
                      onClick={() => setActivePath(item.path)}
                      className={cn(
                        'flex w-full items-center gap-2 px-3.5 py-2.5 text-left font-mono text-xs transition-colors cursor-pointer',
                        item.path === file.path
                          ? 'bg-signal/12 text-signal font-medium'
                          : 'text-muted hover:text-ink hover:bg-white/[0.02]',
                      )}
                    >
                      <FileCode2 className="size-3.5 shrink-0" />
                      <span className="truncate">{item.path}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {bundle.libraries.length ? (
                <div className="p-3.5 border-t border-line-soft">
                  <p className="font-mono text-[10px] text-faint uppercase">Libraries</p>
                  <p className="mt-1 font-mono text-[11px] text-muted">
                    {bundle.libraries.join(', ')}
                  </p>
                </div>
              ) : null}
            </aside>

            <div className="overflow-auto p-4 font-mono text-xs leading-[1.65] text-ink/90">
              <pre>
                <code>
                  {file.content.split('\n').map((line, i) => {
                    const trimmed = line.trimStart();
                    const isComment =
                      trimmed.startsWith('#') && !trimmed.startsWith('#include') && !trimmed.startsWith('#define')
                        ? true
                        : trimmed.startsWith('//') || trimmed.startsWith('--') || trimmed.startsWith('/*');
                    const isDirective =
                      trimmed.startsWith('#include') ||
                      trimmed.startsWith('#define') ||
                      trimmed.startsWith('from ') ||
                      trimmed.startsWith('import ') ||
                      trimmed.startsWith('module ') ||
                      trimmed.startsWith('library ');
                    return (
                      <div key={i} className="flex hover:bg-white/[0.02]">
                        <span className="w-8 shrink-0 text-right pr-4 text-faint/60 select-none tabular-nums">
                          {i + 1}
                        </span>
                        <span
                          className={cn(
                            'whitespace-pre-wrap break-all',
                            isComment ? 'text-faint' : isDirective ? 'text-aqua' : 'text-ink/90',
                          )}
                        >
                          {line || ' '}
                        </span>
                      </div>
                    );
                  })}
                </code>
              </pre>
            </div>
          </div>
        </div>

        {/* Setup & Upload Steps */}
        <div className="grid md:grid-cols-2 gap-px bg-line-soft border border-line-soft">
          <div className="bg-surface p-5">
            <h2 className="font-mono text-xs text-signal mb-3">Environment Setup</h2>
            <ol className="space-y-2 text-xs text-muted">
              {build.programming?.setup_steps.map((s, idx) => (
                <li key={s} className="flex gap-2.5">
                  <span className="font-mono text-faint tabular-nums">0{idx + 1}.</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="bg-surface p-5">
            <h2 className="font-mono text-xs text-signal mb-3">Flash & Bench Verify</h2>
            <ol className="space-y-2 text-xs text-muted">
              {build.programming?.upload_steps.map((s, idx) => (
                <li key={s} className="flex gap-2.5">
                  <span className="font-mono text-faint tabular-nums">0{idx + 1}.</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </ModuleFrame>
  );
}
