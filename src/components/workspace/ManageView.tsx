import { useEffect, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  Download,
  FileText,
  History,
  Link2,
  MessageSquare,
  RotateCcw,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { Button, Input, Textarea } from '@/src/components/ui/Primitives';
import { api } from '@/src/lib/api';
import { ROBOT_BLUEPRINTS, budgetTierForJod, budgetTierMeta } from '@/src/lib/robotics';
import { cn, formatJod, formatRelative, titleCase } from '@/src/lib/utils';
import type {
  BuildArtifact,
  Difficulty,
  ProjectComment,
  ProjectStatus,
  ProjectSummary,
  RobotType,
  ShareLink,
  TargetPlatform,
} from '@/src/types';

type TabKey = 'settings' | 'specification' | 'sharing' | 'history' | 'comments' | 'export';

const TABS: Array<{ key: TabKey; label: string; icon: typeof Settings2 }> = [
  { key: 'settings', label: 'Settings', icon: Settings2 },
  { key: 'specification', label: 'Specification', icon: SlidersHorizontal },
  { key: 'sharing', label: 'Share links', icon: Link2 },
  { key: 'history', label: 'History', icon: History },
  { key: 'comments', label: 'Comments', icon: MessageSquare },
  { key: 'export', label: 'Export', icon: Download },
];

const STATUSES: ProjectStatus[] = ['draft', 'planning', 'in_progress', 'ready', 'archived'];
const DIFFICULTIES: Difficulty[] = ['beginner', 'intermediate', 'advanced'];
const PLATFORMS: TargetPlatform[] = ['arduino', 'esp32', 'stm32', 'raspberry_pi', 'custom', 'undecided'];

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="font-mono text-[10px] uppercase tracking-wide text-faint">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] text-faint">{hint}</span> : null}
    </label>
  );
}

const selectClass =
  'w-full rounded-md border border-white/12 bg-canvas px-3 py-2 text-sm text-white focus:border-[#FFCF94] focus:outline-none';

export function ManageView({
  project,
  build,
  onProjectUpdated,
  onBuildUpdated,
  onNavigate,
}: {
  project: ProjectSummary;
  build: BuildArtifact;
  onProjectUpdated: (project: ProjectSummary) => void;
  onBuildUpdated: (build: BuildArtifact) => void;
  onNavigate: (path: string) => void;
}) {
  const [tab, setTab] = useState<TabKey>('settings');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [budget, setBudget] = useState(String(project.budget_max_jod ?? 150));
  const [difficulty, setDifficulty] = useState<Difficulty>(project.difficulty);
  const [robotType, setRobotType] = useState<RobotType>(project.robot_type);
  const [platform, setPlatform] = useState<TargetPlatform>(
    project.specification?.target_platform ?? 'esp32',
  );
  const [status, setStatus] = useState<ProjectStatus>(project.status);

  const [spec, setSpec] = useState({
    summary: project.specification?.summary ?? project.description,
    use_case: project.specification?.use_case ?? '',
    environment: project.specification?.environment ?? 'bench / indoor',
    power_source: project.specification?.power_source ?? '',
    requirements: (project.specification?.requirements ?? []).join('\n'),
    constraints: (project.specification?.constraints ?? []).join('\n'),
    length: String(project.specification?.dimensions.length_mm ?? 160),
    width: String(project.specification?.dimensions.width_mm ?? 110),
    height: String(project.specification?.dimensions.height_mm ?? 5),
  });

  const [shares, setShares] = useState<ShareLink[]>([]);
  const [shareDays, setShareDays] = useState('7');
  const [shareLabel, setShareLabel] = useState('Shared build');
  const [revisions, setRevisions] = useState<
    Awaited<ReturnType<typeof api.listRevisions>>['items']
  >([]);
  const [comments, setComments] = useState<ProjectComment[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [commentRef, setCommentRef] = useState('');
  const [commentArtifact, setCommentArtifact] = useState('overview');
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    setName(project.name);
    setDescription(project.description);
    setBudget(String(project.budget_max_jod ?? 150));
    setDifficulty(project.difficulty);
    setRobotType(project.robot_type);
    setStatus(project.status);
    setPlatform(project.specification?.target_platform ?? 'esp32');
    setSpec({
      summary: project.specification?.summary ?? project.description,
      use_case: project.specification?.use_case ?? '',
      environment: project.specification?.environment ?? 'bench / indoor',
      power_source: project.specification?.power_source ?? '',
      requirements: (project.specification?.requirements ?? []).join('\n'),
      constraints: (project.specification?.constraints ?? []).join('\n'),
      length: String(project.specification?.dimensions.length_mm ?? 160),
      width: String(project.specification?.dimensions.width_mm ?? 110),
      height: String(project.specification?.dimensions.height_mm ?? 5),
    });
  }, [project]);

  useEffect(() => {
    if (tab === 'sharing') {
      api.listShares(project.id).then((res) => setShares(res.items)).catch(() => setShares([]));
    }
    if (tab === 'history') {
      api.listRevisions(project.id).then((res) => setRevisions(res.items)).catch(() => setRevisions([]));
    }
    if (tab === 'comments') {
      api.listComments(project.id).then((res) => setComments(res.items)).catch(() => setComments([]));
    }
  }, [tab, project.id]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  function saved(message: string) {
    setNotice(message);
    setTimeout(() => setNotice(null), 3000);
  }

  async function saveSettings() {
    await run(async () => {
      const updated = await api.updateProject(project.id, {
        name,
        description,
        difficulty,
        robot_type: robotType,
        target_platform: platform,
        status,
        budget_max_jod: Number(budget),
      });
      onProjectUpdated(updated);
      saved('Project settings saved. Regenerate to apply hardware changes.');
    });
  }

  async function saveSpecification() {
    await run(async () => {
      const { specification } = await api.saveSpecification(project.id, {
        summary: spec.summary,
        use_case: spec.use_case,
        environment: spec.environment,
        power_source: spec.power_source,
        dimensions: {
          length_mm: Number(spec.length) || null,
          width_mm: Number(spec.width) || null,
          height_mm: Number(spec.height) || null,
        },
        requirements: spec.requirements.split('\n').map((line) => line.trim()).filter(Boolean),
        constraints: spec.constraints.split('\n').map((line) => line.trim()).filter(Boolean),
      });
      onProjectUpdated({ ...project, specification });
      saved('Specification saved as a draft.');
    });
  }

  async function approveSpecification() {
    await run(async () => {
      const { specification } = await api.approveSpecification(project.id);
      onProjectUpdated({ ...project, specification, status: 'planning' });
      saved('Specification approved. The planner can consume it.');
    });
  }

  async function createShare() {
    await run(async () => {
      const share = await api.createShare(project.id, {
        label: shareLabel,
        expires_in_days: Number(shareDays) || 7,
      });
      setShares((current) => [share, ...current]);
      saved('Share link created.');
    });
  }

  async function revokeShare(token: string) {
    await run(async () => {
      const revoked = await api.revokeShare(project.id, token);
      setShares((current) => current.map((share) => (share.token === token ? revoked : share)));
      saved('Share link revoked.');
    });
  }

  async function restoreRevision(id: string) {
    await run(async () => {
      const restored = await api.restoreRevision(project.id, id);
      onBuildUpdated(restored);
      saved('Revision restored. The workspace now shows that build.');
    });
  }

  async function addComment() {
    if (!commentBody.trim()) return;
    await run(async () => {
      const comment = await api.addComment(project.id, {
        body: commentBody,
        artifact: commentArtifact,
        ref: commentRef,
      });
      setComments((current) => [comment, ...current]);
      setCommentBody('');
      setCommentRef('');
      saved('Comment added.');
    });
  }

  async function removeComment(id: string) {
    await run(async () => {
      await api.deleteComment(project.id, id);
      setComments((current) => current.filter((comment) => comment.id !== id));
    });
  }

  function copyShare(share: ShareLink) {
    const url = `${window.location.origin}${share.url}`;
    void navigator.clipboard.writeText(url).then(() => {
      setCopied(share.token);
      setTimeout(() => setCopied(null), 1800);
    });
  }

  const tier = budgetTierMeta(budgetTierForJod(Number(budget) || 25));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line-soft">
        <div>
          <p className="font-mono text-[11px] text-signal">Project control</p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            {project.name}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Settings, specification approval, share links, revision history, comments, and exports.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => onNavigate(`/projects/${project.id}`)}>
          Back to overview
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-px bg-line-soft border border-line-soft">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'flex flex-1 sm:flex-initial items-center justify-center gap-2 px-4 py-2.5 font-mono text-xs transition-colors cursor-pointer',
                active ? 'bg-signal text-signal-ink font-medium' : 'bg-surface text-muted hover:text-ink',
              )}
            >
              <Icon className="size-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <div role="alert" className="border border-danger/40 bg-danger/10 px-4 py-3 text-xs text-danger">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div role="status" className="border border-aqua/40 bg-aqua/10 px-4 py-3 text-xs text-aqua">
          {notice}
        </div>
      ) : null}

      {tab === 'settings' ? (
        <section className="border border-line-soft bg-surface p-5 sm:p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Project name">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Robot type">
              <select
                className={selectClass}
                value={robotType}
                onChange={(e) => setRobotType(e.target.value as RobotType)}
              >
                {ROBOT_BLUEPRINTS.map((blueprint) => (
                  <option key={blueprint.value} value={blueprint.value}>
                    {blueprint.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Budget ceiling (JOD)" hint={`${tier.label} tier · ${tier.blurb}`}>
              <Input
                type="number"
                min={1}
                step={1}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </Field>
            <Field label="Difficulty">
              <select
                className={selectClass}
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              >
                {DIFFICULTIES.map((value) => (
                  <option key={value} value={value}>
                    {titleCase(value)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Controller platform">
              <select
                className={selectClass}
                value={platform}
                onChange={(e) => setPlatform(e.target.value as TargetPlatform)}
              >
                {PLATFORMS.map((value) => (
                  <option key={value} value={value}>
                    {titleCase(value)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Lifecycle status">
              <select
                className={selectClass}
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              >
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {titleCase(value)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Description">
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line-soft">
            <p className="text-[11px] text-faint">
              Changing the budget or hardware marks the current build as stale until you regenerate.
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => onNavigate(`/projects/${project.id}`)}>
                Cancel
              </Button>
              <Button size="sm" onClick={() => void saveSettings()} disabled={busy}>
                <Check className="size-3.5" />
                Save settings
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {tab === 'specification' ? (
        <section className="border border-line-soft bg-surface p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] text-signal">
                Specification v{project.specification?.version ?? 1}
              </p>
              <p className="mt-1 text-xs text-muted">
                Status: {titleCase(project.specification?.status ?? 'draft')} · edits create a new draft
                version.
              </p>
            </div>
            <span
              className={cn(
                'rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase',
                project.specification?.status === 'approved'
                  ? 'border-aqua/40 text-aqua'
                  : 'border-warn/40 text-warn',
              )}
            >
              {project.specification?.status ?? 'draft'}
            </span>
          </div>

          <Field label="Summary">
            <Textarea
              rows={3}
              value={spec.summary}
              onChange={(e) => setSpec({ ...spec, summary: e.target.value })}
            />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Use case">
              <Input value={spec.use_case} onChange={(e) => setSpec({ ...spec, use_case: e.target.value })} />
            </Field>
            <Field label="Environment">
              <Input
                value={spec.environment}
                onChange={(e) => setSpec({ ...spec, environment: e.target.value })}
              />
            </Field>
            <Field label="Power source">
              <Input
                value={spec.power_source}
                onChange={(e) => setSpec({ ...spec, power_source: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Length mm">
                <Input
                  type="number"
                  value={spec.length}
                  onChange={(e) => setSpec({ ...spec, length: e.target.value })}
                />
              </Field>
              <Field label="Width mm">
                <Input
                  type="number"
                  value={spec.width}
                  onChange={(e) => setSpec({ ...spec, width: e.target.value })}
                />
              </Field>
              <Field label="Height mm">
                <Input
                  type="number"
                  value={spec.height}
                  onChange={(e) => setSpec({ ...spec, height: e.target.value })}
                />
              </Field>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Requirements (one per line)">
              <Textarea
                rows={5}
                value={spec.requirements}
                onChange={(e) => setSpec({ ...spec, requirements: e.target.value })}
              />
            </Field>
            <Field label="Constraints (one per line)">
              <Textarea
                rows={5}
                value={spec.constraints}
                onChange={(e) => setSpec({ ...spec, constraints: e.target.value })}
              />
            </Field>
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-line-soft">
            <Button variant="secondary" size="sm" onClick={() => void saveSpecification()} disabled={busy}>
              Save draft
            </Button>
            <Button size="sm" onClick={() => void approveSpecification()} disabled={busy}>
              <ShieldCheck className="size-3.5" />
              Approve specification
            </Button>
          </div>
        </section>
      ) : null}

      {tab === 'sharing' ? (
        <section className="space-y-5">
          <div className="border border-line-soft bg-surface p-5 sm:p-6">
            <p className="font-mono text-[11px] text-signal">Create a read-only link</p>
            <p className="mt-1 text-xs text-muted">
              Anyone with the link can inspect the build without editing it. Links expire and can be
              revoked at any time.
            </p>
            <div className="mt-4 grid sm:grid-cols-[1fr_140px_auto] gap-3 items-end">
              <Field label="Label">
                <Input value={shareLabel} onChange={(e) => setShareLabel(e.target.value)} />
              </Field>
              <Field label="Expires in days">
                <Input
                  type="number"
                  min={1}
                  max={365}
                  value={shareDays}
                  onChange={(e) => setShareDays(e.target.value)}
                />
              </Field>
              <Button size="sm" onClick={() => void createShare()} disabled={busy}>
                <Link2 className="size-3.5" />
                Create link
              </Button>
            </div>
          </div>

          <div className="border border-line-soft bg-surface divide-y divide-line-soft">
            {shares.length === 0 ? (
              <p className="p-5 text-xs text-muted">No share links yet.</p>
            ) : (
              shares.map((share) => {
                const expired =
                  share.expires_at !== null && new Date(share.expires_at).getTime() < Date.now();
                return (
                  <div key={share.token} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-sm text-ink">{share.label}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-faint">
                        {share.url} · {share.revoked_at ? 'revoked' : expired ? 'expired' : share.expires_at ? `expires ${formatRelative(share.expires_at)}` : 'never expires'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" size="sm" onClick={() => copyShare(share)}>
                        {copied === share.token ? <Check className="size-3.5 text-aqua" /> : <ClipboardCopy className="size-3.5" />}
                        {copied === share.token ? 'Copied' : 'Copy link'}
                      </Button>
                      {!share.revoked_at ? (
                        <Button variant="ghost" size="sm" onClick={() => void revokeShare(share.token)}>
                          Revoke
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      ) : null}

      {tab === 'history' ? (
        <section className="border border-line-soft bg-surface divide-y divide-line-soft">
          {revisions.length === 0 ? (
            <p className="p-5 text-xs text-muted">No revisions captured yet. Generate a build first.</p>
          ) : (
            revisions.map((revision) => (
              <div key={revision.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm text-ink">{revision.label}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-faint">
                    {formatRelative(revision.created_at)} · {formatJod(revision.total_jod)} ·{' '}
                    {revision.error_count} validation errors
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => void restoreRevision(revision.id)} disabled={busy}>
                  <RotateCcw className="size-3.5" />
                  Restore
                </Button>
              </div>
            ))
          )}
        </section>
      ) : null}

      {tab === 'comments' ? (
        <section className="space-y-5">
          <div className="border border-line-soft bg-surface p-5 space-y-3">
            <div className="grid sm:grid-cols-[180px_1fr] gap-3">
              <Field label="Artifact">
                <select
                  className={selectClass}
                  value={commentArtifact}
                  onChange={(e) => setCommentArtifact(e.target.value)}
                >
                  {['overview', 'components', 'wiring', 'programming', 'mechanical', 'cost', 'docs'].map(
                    (value) => (
                      <option key={value} value={value}>
                        {titleCase(value)}
                      </option>
                    ),
                  )}
                </select>
              </Field>
              <Field label="Part / pin / step reference (optional)">
                <Input
                  value={commentRef}
                  onChange={(e) => setCommentRef(e.target.value)}
                  placeholder="e.g. U1.5V or BOM line 3"
                />
              </Field>
            </div>
            <Field label="Comment">
              <Textarea
                rows={3}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Ask a question, record a decision, or flag a part to swap..."
              />
            </Field>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => void addComment()} disabled={busy || !commentBody.trim()}>
                <MessageSquare className="size-3.5" />
                Add comment
              </Button>
            </div>
          </div>

          <div className="border border-line-soft bg-surface divide-y divide-line-soft">
            {comments.length === 0 ? (
              <p className="p-5 text-xs text-muted">No comments yet.</p>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="flex items-start justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <p className="text-sm text-ink/90 whitespace-pre-wrap">{comment.body}</p>
                    <p className="mt-1 font-mono text-[10px] text-faint">
                      {comment.author} · {titleCase(comment.artifact)}
                      {comment.ref ? ` · ${comment.ref}` : ''} · {formatRelative(comment.created_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete comment"
                    onClick={() => void removeComment(comment.id)}
                    className="text-faint hover:text-danger transition-colors cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      ) : null}

      {tab === 'export' ? (
        <section className="grid sm:grid-cols-2 gap-px bg-line-soft border border-line-soft">
          <a
            href={api.bundleUrl(project.id)}
            className="group bg-surface p-6 hover:bg-elevated transition-colors"
          >
            <Download className="size-5 text-signal" />
            <p className="mt-3 text-sm font-medium text-ink">Full build bundle (.zip)</p>
            <p className="mt-1 text-xs text-muted">
              Spec, BOM, wiring exports, firmware, STL, docs, and the printable guide in one archive.
            </p>
          </a>
          <a
            href={api.guideUrl(project.id)}
            target="_blank"
            rel="noreferrer"
            className="group bg-surface p-6 hover:bg-elevated transition-colors"
          >
            <FileText className="size-5 text-signal" />
            <p className="mt-3 text-sm font-medium text-ink">Printable build guide</p>
            <p className="mt-1 text-xs text-muted">
              A clean, print-optimized page with BOM, wiring order, assembly, firmware, and validation.
            </p>
          </a>
        </section>
      ) : null}
    </div>
  );
}
