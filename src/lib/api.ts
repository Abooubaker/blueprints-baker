import type {
  BuildArtifact,
  BuildPreferences,
  ElectricalArtifact,
  ExportFormat,
  PrintSettings,
  ProjectComment,
  ProjectRevision,
  ProjectStatus,
  ProjectSummary,
  RobotIdentification,
  RobotType,
  ShareLink,
  TargetPlatform,
  Difficulty,
} from '@/src/types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const json = (await res.json()) as { detail?: string };
      if (json.detail) detail = json.detail;
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(detail, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export interface ProjectQuery {
  status?: string;
  robot_type?: string;
  search?: string;
  sort?: 'updated' | 'created' | 'name' | 'budget';
  include_archived?: boolean;
  page?: number;
  page_size?: number;
}

export interface SharedPayload {
  share: { label: string; expires_at: string | null };
  project: ProjectSummary;
  build: BuildArtifact;
}

export const api = {
  identifyRobot(description: string): Promise<RobotIdentification> {
    return request('/api/v1/intent/identify', {
      method: 'POST',
      body: JSON.stringify({ description }),
    });
  },
  listProjects(query: ProjectQuery = {}): Promise<{
    items: ProjectSummary[];
    total: number;
    page: number;
    page_size: number;
  }> {
    const params = new URLSearchParams();
    if (query.status) params.set('status', query.status);
    if (query.robot_type) params.set('robot_type', query.robot_type);
    if (query.search) params.set('search', query.search);
    if (query.sort) params.set('sort', query.sort);
    if (query.include_archived) params.set('include_archived', '1');
    if (query.page) params.set('page', String(query.page));
    if (query.page_size) params.set('page_size', String(query.page_size));
    const suffix = params.size ? `?${params.toString()}` : '';
    return request(`/api/v1/projects${suffix}`);
  },
  getProject(id: string): Promise<ProjectSummary> {
    return request(`/api/v1/projects/${id}`);
  },
  createProject(payload: {
    name: string;
    description: string;
    robot_type: RobotType;
    difficulty: Difficulty;
    target_platform: TargetPlatform;
    budget_max_jod?: number;
  }): Promise<ProjectSummary> {
    return request('/api/v1/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateProject(
    id: string,
    payload: Partial<{
      name: string;
      description: string;
      difficulty: Difficulty;
      robot_type: RobotType;
      status: ProjectStatus;
      budget_max_jod: number;
      target_platform: TargetPlatform;
    }>,
  ): Promise<ProjectSummary> {
    return request(`/api/v1/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteProject(id: string): Promise<void> {
    return request(`/api/v1/projects/${id}`, { method: 'DELETE' });
  },
  duplicateProject(id: string, name?: string): Promise<ProjectSummary> {
    return request(`/api/v1/projects/${id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },
  archiveProject(id: string, archived = true): Promise<ProjectSummary> {
    return request(`/api/v1/projects/${id}/archive`, {
      method: 'POST',
      body: JSON.stringify({ archived }),
    });
  },
  savePreferences(projectId: string, prefs: BuildPreferences): Promise<BuildPreferences> {
    return request(`/api/v1/projects/${projectId}/preferences`, {
      method: 'PUT',
      body: JSON.stringify(prefs),
    });
  },
  saveSpecification(
    projectId: string,
    payload: Record<string, unknown>,
  ): Promise<{ specification: ProjectSummary['specification']; errors: string[] }> {
    return request(`/api/v1/projects/${projectId}/specification`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  approveSpecification(projectId: string): Promise<{ specification: ProjectSummary['specification'] }> {
    return request(`/api/v1/projects/${projectId}/specification/approve`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  runBuild(projectId: string, force = false): Promise<BuildArtifact> {
    return request(`/api/v1/projects/${projectId}/build`, {
      method: 'POST',
      body: JSON.stringify({ force }),
    });
  },
  getBuild(projectId: string): Promise<BuildArtifact> {
    return request(`/api/v1/projects/${projectId}/build`);
  },
  getElectrical(projectId: string): Promise<ElectricalArtifact> {
    return request(`/api/v1/projects/${projectId}/electrical`);
  },
  updatePrintSettings(projectId: string, settings: PrintSettings): Promise<BuildArtifact> {
    return request(`/api/v1/projects/${projectId}/print-settings`, {
      method: 'PATCH',
      body: JSON.stringify(settings),
    });
  },
  refreshPrices(projectId: string): Promise<BuildArtifact> {
    return request(`/api/v1/projects/${projectId}/refresh-prices`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  listRevisions(
    projectId: string,
  ): Promise<{ items: Array<Omit<ProjectRevision, 'build'> & { total_jod: number | null; error_count: number }>; total: number }> {
    return request(`/api/v1/projects/${projectId}/revisions`);
  },
  restoreRevision(projectId: string, revisionId: string): Promise<BuildArtifact> {
    return request(`/api/v1/projects/${projectId}/revisions/${revisionId}/restore`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
  listShares(projectId: string): Promise<{ items: ShareLink[]; total: number }> {
    return request(`/api/v1/projects/${projectId}/shares`);
  },
  createShare(projectId: string, payload: { label?: string; expires_in_days?: number }): Promise<ShareLink> {
    return request(`/api/v1/projects/${projectId}/shares`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  revokeShare(projectId: string, token: string): Promise<ShareLink> {
    return request(`/api/v1/projects/${projectId}/shares/${token}`, { method: 'DELETE' });
  },
  listComments(projectId: string): Promise<{ items: ProjectComment[]; total: number }> {
    return request(`/api/v1/projects/${projectId}/comments`);
  },
  addComment(
    projectId: string,
    payload: { body: string; artifact?: string; ref?: string; author?: string },
  ): Promise<ProjectComment> {
    return request(`/api/v1/projects/${projectId}/comments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  deleteComment(projectId: string, commentId: string): Promise<void> {
    return request(`/api/v1/projects/${projectId}/comments/${commentId}`, { method: 'DELETE' });
  },
  getShared(token: string): Promise<SharedPayload> {
    return request(`/api/v1/shared/${token}`);
  },
  exportUrl(projectId: string, format: ExportFormat): string {
    return `/api/v1/projects/${projectId}/electrical/export/${format}`;
  },
  bundleUrl(projectId: string): string {
    return `/api/v1/projects/${projectId}/export/bundle.zip`;
  },
  guideUrl(projectId: string): string {
    return `/api/v1/projects/${projectId}/guide`;
  },
};
