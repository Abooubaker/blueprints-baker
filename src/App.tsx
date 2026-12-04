import { useEffect, useState } from 'react';
import { LandingPage } from '@/src/components/landing/LandingPage';
import { CodeModule } from '@/src/components/modules/CodeModule';
import { CostModule } from '@/src/components/modules/CostModule';
import { DocsModule } from '@/src/components/modules/DocsModule';
import { MechanicalModule } from '@/src/components/modules/MechanicalModule';
import { PartsModule } from '@/src/components/modules/PartsModule';
import { WiringModule } from '@/src/components/modules/WiringModule';
import { DashboardView } from '@/src/components/workspace/DashboardView';
import { GuidedWizard } from '@/src/components/workspace/GuidedWizard';
import { ManageView } from '@/src/components/workspace/ManageView';
import { ProjectOverview } from '@/src/components/workspace/ProjectOverview';
import { SharedBuildView } from '@/src/components/workspace/SharedBuildView';
import { WorkspaceShell } from '@/src/components/workspace/WorkspaceShell';
import { api } from '@/src/lib/api';
import { PROJECT_MODULES } from '@/src/lib/constants';
import type { BuildArtifact, ProjectSummary } from '@/src/types';

function ProjectWorkspaceRoute({
  projectId,
  moduleSlug,
  currentPath,
  onNavigate,
}: {
  projectId: string;
  moduleSlug?: string;
  currentPath: string;
  onNavigate: (path: string) => void;
}) {
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [build, setBuild] = useState<BuildArtifact | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([api.getProject(projectId), api.getBuild(projectId)])
      .then(([p, b]) => {
        if (!active) return;
        setProject(p);
        setBuild(b);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load project.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  const moduleMeta = PROJECT_MODULES.find((m) => m.slug === moduleSlug);
  const breadcrumbs = [
    'Projects',
    project?.name ?? 'Loading...',
    ...(moduleSlug === 'manage' ? ['Manage'] : moduleMeta ? [moduleMeta.label] : ['Overview']),
  ];

  return (
    <WorkspaceShell
      currentPath={currentPath}
      onNavigate={onNavigate}
      breadcrumbs={breadcrumbs}
      projectId={projectId}
      projectName={project?.name}
    >
      {loading ? (
        <div className="space-y-4">
          <div className="h-10 w-64 bg-surface animate-pulse" />
          <div className="h-48 w-full bg-surface animate-pulse" />
        </div>
      ) : error || !project || !build ? (
        <div className="border border-line-soft bg-surface p-8 text-center">
          <p className="text-sm font-medium text-ink">{error ?? 'Project not found'}</p>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="mt-4 font-mono text-xs text-signal hover:underline cursor-pointer"
          >
            Return to project index
          </button>
        </div>
      ) : moduleSlug === 'components' ? (
        <PartsModule projectId={projectId} build={build} onNavigate={onNavigate} />
      ) : moduleSlug === 'wiring' ? (
        <WiringModule projectId={projectId} build={build} onNavigate={onNavigate} />
      ) : moduleSlug === 'programming' ? (
        <CodeModule projectId={projectId} build={build} onNavigate={onNavigate} />
      ) : moduleSlug === 'mechanical' ? (
        <MechanicalModule
          projectId={projectId}
          build={build}
          onBuildUpdated={setBuild}
          onNavigate={onNavigate}
        />
      ) : moduleSlug === 'cost' ? (
        <CostModule projectId={projectId} build={build} onNavigate={onNavigate} />
      ) : moduleSlug === 'docs' ? (
        <DocsModule projectId={projectId} build={build} onNavigate={onNavigate} />
      ) : moduleSlug === 'manage' ? (
        <ManageView
          project={project}
          build={build}
          onProjectUpdated={setProject}
          onBuildUpdated={setBuild}
          onNavigate={onNavigate}
        />
      ) : (
        <ProjectOverview
          project={project}
          build={build}
          onBuildUpdated={setBuild}
          onNavigate={onNavigate}
        />
      )}
    </WorkspaceShell>
  );
}

export default function App() {
  const [path, setPath] = useState<string>(() => window.location.pathname + window.location.search);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname + window.location.search);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(nextPath: string) {
    if (nextPath === path) return;
    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  const [pathname, searchStr] = path.split('?');
  const searchParams = new URLSearchParams(searchStr ?? '');

  if (pathname === '/' || pathname === '') {
    return <LandingPage onNavigate={navigate} />;
  }

  if (pathname === '/dashboard') {
    return (
      <WorkspaceShell
        currentPath={pathname}
        onNavigate={navigate}
        breadcrumbs={['Workspace', 'All projects']}
      >
        <DashboardView onNavigate={navigate} />
      </WorkspaceShell>
    );
  }

  if (pathname === '/projects/new') {
    return (
      <WorkspaceShell
        currentPath={pathname}
        onNavigate={navigate}
        breadcrumbs={['Workspace', 'New build']}
      >
        <GuidedWizard
          initialPreset={searchParams.get('preset')}
          initialPrompt={searchParams.get('prompt')}
          onNavigate={navigate}
        />
      </WorkspaceShell>
    );
  }

  const shareMatch = pathname.match(/^\/share\/([^/]+)$/);
  if (shareMatch) {
    return <SharedBuildView token={shareMatch[1]} onNavigate={navigate} />;
  }

  const match = pathname.match(/^\/projects\/([^/]+)(?:\/([^/]+))?$/);
  if (match) {
    const [, projectId, moduleSlug] = match;
    return (
      <ProjectWorkspaceRoute
        projectId={projectId}
        moduleSlug={moduleSlug}
        currentPath={pathname}
        onNavigate={navigate}
      />
    );
  }

  return <LandingPage onNavigate={navigate} />;
}
