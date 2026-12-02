import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  FolderKanban,
  Globe,
  Home,
  Menu,
  Plus,
  X,
} from 'lucide-react';
import { Logo } from '@/src/components/brand/Logo';
import { Button } from '@/src/components/ui/Primitives';
import { PROJECT_MODULES } from '@/src/lib/constants';
import { useDocumentLanguage, useLang } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';

interface WorkspaceShellProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  breadcrumbs: string[];
  projectId?: string;
  projectName?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export function WorkspaceShell({
  currentPath,
  onNavigate,
  breadcrumbs,
  projectId,
  projectName,
  headerAction,
  children,
}: WorkspaceShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { lang, setLang } = useLang();
  useDocumentLanguage(lang);

  const navContent = (
    <div className="flex h-full flex-col bg-canvas">
      <div className="flex h-14 items-center justify-between border-b border-line-soft px-5">
        <button
          type="button"
          onClick={() => {
            onNavigate('/');
            setMobileOpen(false);
          }}
          className="cursor-pointer focus:outline-none"
        >
          <Logo />
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="text-muted hover:text-ink lg:hidden cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="size-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div>
          <p className="px-2.5 mb-2 font-mono text-[10px] tracking-[0.14em] uppercase text-faint">
            Workspace
          </p>
          <ul className="space-y-0.5">
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('/dashboard');
                  setMobileOpen(false);
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors cursor-pointer',
                  currentPath === '/dashboard'
                    ? 'bg-signal/12 text-signal font-medium'
                    : 'text-muted hover:text-ink hover:bg-white/[0.03]',
                )}
              >
                <FolderKanban className="size-4 shrink-0" strokeWidth={1.6} />
                All projects
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('/projects/new');
                  setMobileOpen(false);
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors cursor-pointer',
                  currentPath.startsWith('/projects/new')
                    ? 'bg-signal/12 text-signal font-medium'
                    : 'text-muted hover:text-ink hover:bg-white/[0.03]',
                )}
              >
                <Plus className="size-4 shrink-0" strokeWidth={1.6} />
                New build
              </button>
            </li>
          </ul>
        </div>

        {projectId ? (
          <div>
            <p className="px-2.5 mb-2 font-mono text-[10px] tracking-[0.14em] uppercase text-faint truncate">
              {projectName || 'Active Build'}
            </p>
            <ul className="space-y-0.5">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(`/projects/${projectId}`);
                    setMobileOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors cursor-pointer',
                    currentPath === `/projects/${projectId}`
                      ? 'bg-signal/12 text-signal font-medium'
                      : 'text-muted hover:text-ink hover:bg-white/[0.03]',
                  )}
                >
                  <span className="font-mono text-[10px] text-faint w-4">00</span>
                  Overview
                </button>
              </li>
              {PROJECT_MODULES.map((mod) => {
                const modPath = `/projects/${projectId}/${mod.slug}`;
                const active = currentPath === modPath;
                return (
                  <li key={mod.slug}>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(modPath);
                        setMobileOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors cursor-pointer',
                        active
                          ? 'bg-signal/12 text-signal font-medium'
                          : 'text-muted hover:text-ink hover:bg-white/[0.03]',
                      )}
                    >
                      <span
                        className={cn(
                          'font-mono text-[10px] tabular-nums w-4',
                          active ? 'text-signal' : 'text-faint',
                        )}
                      >
                        {mod.index}
                      </span>
                      <span className="truncate">{mod.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </nav>

      <div className="border-t border-line-soft px-4 py-3.5 flex items-center justify-between text-xs text-muted">
        <button
          type="button"
          onClick={() => {
            onNavigate('/');
            setMobileOpen(false);
          }}
          className="inline-flex items-center gap-1.5 hover:text-ink transition-colors cursor-pointer"
        >
          <Home className="size-3.5" />
          Home
        </button>
        <button
          type="button"
          onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
          className="inline-flex items-center gap-1 font-mono text-[11px] hover:text-ink transition-colors cursor-pointer"
        >
          <Globe className="size-3" />
          {lang === 'en' ? 'AR' : 'EN'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-canvas text-ink lg:ps-[248px]">
      {/* Fixed desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[248px] border-e border-line-soft lg:block">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-canvas/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-[264px] border-e border-line-soft bg-canvas">
            {navContent}
          </div>
        </div>
      ) : null}

      {/* Top contextual header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-line-soft bg-canvas/95 px-4 sm:px-8 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex size-8 items-center justify-center border border-line/50 rounded-md text-muted hover:text-ink lg:hidden cursor-pointer"
            aria-label="Open navigation"
          >
            <Menu className="size-4" />
          </button>

          {projectId && currentPath !== `/projects/${projectId}` ? (
            <button
              type="button"
              onClick={() => onNavigate(`/projects/${projectId}`)}
              className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-signal transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="size-3" />
              Overview
            </button>
          ) : null}

          <div className="flex items-center gap-1.5 text-xs font-mono text-faint min-w-0 truncate">
            {breadcrumbs.map((crumb, idx) => (
              <span key={`${crumb}-${idx}`} className="flex items-center gap-1.5 min-w-0">
                {idx > 0 ? <ChevronRight className="size-3 shrink-0 text-line" /> : null}
                <span
                  className={cn(
                    'truncate',
                    idx === breadcrumbs.length - 1 ? 'text-ink' : 'text-muted',
                  )}
                >
                  {crumb}
                </span>
              </span>
            ))}
          </div>
        </div>

        <div className="shrink-0">
          {headerAction ?? (
            <Button size="sm" onClick={() => onNavigate('/projects/new')}>
              <Plus className="size-3.5" />
              New build
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-5 py-8 sm:px-8 sm:py-10">{children}</main>
    </div>
  );
}
