import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, TriangleAlert, Wallet } from 'lucide-react';
import { Button, Input, ProgressBar, Textarea } from '@/src/components/ui/Primitives';
import { api, ApiError } from '@/src/lib/api';
import {
  CODE_LANGUAGES,
  CONTROLLER_FAMILIES,
  EXAMPLE_PROMPTS,
  ROBOT_TYPES,
  STORES,
} from '@/src/lib/constants';
import {
  BUDGET_TIERS,
  OWNED_PART_OPTIONS,
  budgetTierForJod,
  budgetTierMeta,
  partTierLabel,
  robotBlueprint,
  robotBudgetAdvice,
  strategyForTier,
} from '@/src/lib/robotics';
import { cn, formatJod, titleCase } from '@/src/lib/utils';
import type {
  BuildPreferences,
  BudgetTier,
  CodeLanguage,
  Difficulty,
  OwnedPart,
  RobotIdentification,
  RobotType,
  StoreName,
  TargetPlatform,
} from '@/src/types';

const STEPS = [
  'Describe',
  'Confirm robot',
  'Budget & parts',
  'Stores',
  'Languages',
  'Hardware',
  'Generate',
];

function toggleItem<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function OptionCell({
  selected,
  onClick,
  title,
  description,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'flex items-start gap-3 p-4 text-left transition-colors cursor-pointer',
        selected ? 'bg-signal/10' : 'bg-surface hover:bg-elevated/70',
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border',
          selected ? 'border-signal bg-signal text-signal-ink' : 'border-line bg-canvas',
        )}
      >
        {selected ? <Check className="size-3" strokeWidth={3} /> : null}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-ink">{title}</span>
        <span className="mt-0.5 block text-xs text-muted leading-snug">{description}</span>
      </span>
    </button>
  );
}

export function GuidedWizard({
  initialPreset,
  initialPrompt,
  onNavigate,
}: {
  initialPreset?: string | null;
  initialPrompt?: string | null;
  onNavigate: (path: string) => void;
}) {
  const linePrompt = EXAMPLE_PROMPTS.find((prompt) => /line/i.test(prompt.title))?.text;
  const armPrompt = EXAMPLE_PROMPTS.find((prompt) => /arm/i.test(prompt.title))?.text;
  const defaultPrompt =
    initialPrompt?.trim() ||
    (initialPreset === 'line' ? linePrompt : initialPreset === 'arm' ? armPrompt : '') ||
    '';

  const [step, setStep] = useState(0);
  const [description, setDescription] = useState(defaultPrompt);
  const [budgetMax, setBudgetMax] = useState('120');
  const [identification, setIdentification] = useState<RobotIdentification | null>(null);
  const [identifying, setIdentifying] = useState(false);

  const [name, setName] = useState('');
  const [robotType, setRobotType] = useState<RobotType>('custom');
  const [difficulty, setDifficulty] = useState<Difficulty>('beginner');
  const [platform, setPlatform] = useState<TargetPlatform>('esp32');
  const [shops, setShops] = useState<StoreName[]>(['temu', 'mikroelectron', 'waslleh', 'amazon']);
  const [languages, setLanguages] = useState<CodeLanguage[]>(['python', 'cpp']);
  const [controllers, setControllers] = useState<string[]>([]);
  const [controllerNotes, setControllerNotes] = useState('');
  const [customPcb, setCustomPcb] = useState(false);
  const [ownedParts, setOwnedParts] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const numericBudget = Math.max(0, Number(budgetMax) || 0);
  const budgetTier = budgetTierForJod(numericBudget || 25);
  const tierMeta = budgetTierMeta(budgetTier);
  const blueprint = robotBlueprint(robotType);
  const budgetAdvice = robotBudgetAdvice(numericBudget || 25, robotType);
  const ownedList: OwnedPart[] = useMemo(
    () =>
      OWNED_PART_OPTIONS.filter((option) => (ownedParts[option.id] ?? 0) > 0).map((option) => ({
        id: option.id,
        label: option.label,
        category: option.category,
        roles: option.roles,
        quantity: ownedParts[option.id],
        estimated_value_jod: option.estimatedValueJod,
      })),
    [ownedParts],
  );
  const ownedValue = ownedList.reduce(
    (sum, part) => sum + part.estimated_value_jod * part.quantity,
    0,
  );
  const partTarget = partTierLabel(
    budgetTier === 'starter'
      ? 'entry'
      : budgetTier === 'maker'
        ? 'balanced'
        : budgetTier === 'advanced'
          ? 'performance'
          : 'competition',
  );

  function toggleOwned(id: string) {
    setOwnedParts((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = 1;
      return next;
    });
  }

  function adjustOwned(id: string, delta: number) {
    setOwnedParts((prev) => {
      const current = prev[id] ?? 0;
      const next = Math.max(0, Math.min(12, current + delta));
      const copy = { ...prev };
      if (next === 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });
  }

  const canContinue =
    step === 0
      ? description.trim().length >= 10
      : step === 2
        ? numericBudget >= 20
        : step === 3
          ? shops.length > 0
          : step === 4
            ? languages.length > 0
            : true;

  async function handleIdentify() {
    setError(null);
    setIdentifying(true);
    try {
      const result = await api.identifyRobot(description.trim());
      setIdentification(result);
      setName(result.proposed_name);
      setRobotType(result.robot_type);
      setDifficulty(result.suggested_difficulty);
      setPlatform(result.suggested_platform);
      setStep(1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to classify robot description.');
    } finally {
      setIdentifying(false);
    }
  }

  async function handleGenerateBuild() {
    setError(null);
    setSubmitting(true);
    try {
      setProgressLabel('Creating project specification...');
      const project = await api.createProject({
        name: name.trim() || 'Robot Build',
        description: description.trim(),
        robot_type: robotType,
        difficulty,
        target_platform: platform,
        budget_max_jod: numericBudget || 120,
      });

      setProgressLabel('Saving budget tier, owned parts, and sourcing preferences...');
      const prefs: BuildPreferences = {
        description: description.trim(),
        robot_name: name.trim() || project.name,
        robot_type: robotType,
        difficulty,
        shops,
        languages,
        controllers,
        controller_notes: controllerNotes.trim(),
        custom_pcb: customPcb,
        confirmed: true,
        budget_max_jod: numericBudget || 120,
        budget_tier: budgetTier,
        build_strategy: strategyForTier(budgetTier),
        owned_parts: ownedList,
        identification_rationale: identification?.rationale ?? 'Confirmed in builder.',
        identification_confidence: identification?.confidence ?? 0.85,
        print_settings: { material: 'PLA', infill_percent: 35, price_per_gram_jod: null },
      };
      await api.savePreferences(project.id, prefs);

      setProgressLabel('Synthesizing BOM, schematic, firmware, STL, and JOD budget...');
      await api.runBuild(project.id);
      onNavigate(`/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Build generation failed.');
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="pb-5 border-b border-line-soft">
        <p className="font-mono text-[11px] text-signal tabular-nums">
          Step 0{step + 1} of 06 · {STEPS[step]}
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">
          New Robot Specification
        </h1>
        <div className="mt-4">
          <ProgressBar value={((step + 1) / STEPS.length) * 100} />
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              disabled={idx > step || submitting}
              onClick={() => idx < step && setStep(idx)}
              className={cn(
                'text-left font-mono text-[10px] truncate transition-colors cursor-pointer disabled:cursor-default',
                idx === step
                  ? 'text-signal font-medium'
                  : idx < step
                    ? 'text-muted hover:text-ink'
                    : 'text-faint',
              )}
            >
              0{idx + 1}. {label}
            </button>
          ))}
        </div>
      </div>

      <div className="datum-frame border border-line-soft bg-surface p-6 sm:p-8 space-y-6">
        {step === 0 ? (
          <div className="space-y-5">
            <div>
              <label htmlFor="robot-desc" className="block text-sm font-medium text-ink">
                Describe the robot you want to fabricate
              </label>
              <p className="mt-1 text-xs text-muted">
                Mention what it moves on, what it senses, target battery runtime, and approximate budget.
              </p>
              <Textarea
                id="robot-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., A four-wheel rover that avoids obstacles on a concrete patio and streams distance readings over Wi-Fi..."
                className="mt-3"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border border-line-soft bg-canvas px-4 py-3 text-xs text-muted">
              <span className="flex items-center gap-2">
                <Wallet className="size-3.5 text-signal" />
                Budget and owned parts are set on the next step.
              </span>
              <span className="font-mono text-[11px] text-faint">All prices in JOD</span>
            </div>

            <div className="pt-2 border-t border-line-soft flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-faint">
              <span>Presets:</span>
              {EXAMPLE_PROMPTS.map((ex) => (
                <button
                  key={ex.title}
                  type="button"
                  onClick={() => setDescription(ex.text)}
                  className="text-muted hover:text-[#FFCF94] underline underline-offset-4 decoration-line/60 hover:decoration-[#FFCF94] transition-colors cursor-pointer"
                >
                  {ex.title}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-5">
            {identification ? (
              <div className="border border-signal/30 bg-signal/[0.05] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-signal">
                    Classified: {titleCase(identification.robot_type)}
                  </span>
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {Math.round(identification.confidence * 100)}% confidence
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-muted">{identification.rationale}</p>
              </div>
            ) : null}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="robot-name" className="block font-mono text-[11px] text-muted mb-1.5">
                  Project name
                </label>
                <Input
                  id="robot-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="robot-diff" className="block font-mono text-[11px] text-muted mb-1.5">
                  Complexity tier
                </label>
                <select
                  id="robot-diff"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                  className="w-full h-10 rounded-[2px] border border-line bg-canvas px-3 text-sm text-ink focus:border-signal focus:outline-none"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div>
              <p className="font-mono text-[11px] text-muted mb-2">Confirm robot archetype</p>
              <div className="grid sm:grid-cols-2 gap-px bg-line-soft border border-line-soft">
                {ROBOT_TYPES.map((rt) => (
                  <OptionCell
                    key={rt.value}
                    selected={robotType === rt.value}
                    onClick={() => setRobotType(rt.value)}
                    title={rt.label}
                    description={rt.blurb}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-6">
            <div>
              <h2 className="text-sm font-medium text-ink">Set the budget, then declare what you own</h2>
              <p className="mt-1 text-xs text-muted">
                The planner spends to the highest-value parts your budget can carry — it does not
                simply pick the cheapest part. Owned parts are deducted from the cash total.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <div>
                <label htmlFor="budget-max" className="block font-mono text-[11px] text-muted mb-1.5">
                  Total build budget (JOD)
                </label>
                <div className="relative">
                  <Input
                    id="budget-max"
                    type="number"
                    min={20}
                    max={2000}
                    step={5}
                    value={budgetMax}
                    onChange={(e) => setBudgetMax(e.target.value)}
                    className="font-mono tabular-nums pr-12"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-faint">
                    JD
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[45, 90, 150, 250, 400].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setBudgetMax(String(value))}
                      className={cn(
                        'border px-2 py-1 font-mono text-[10px] tabular-nums transition-colors cursor-pointer',
                        Number(budgetMax) === value
                          ? 'border-signal bg-signal/10 text-signal'
                          : 'border-line-soft text-muted hover:text-ink',
                      )}
                    >
                      {value} JD
                    </button>
                  ))}
                </div>
              </div>

              <div
                className={cn(
                  'border p-4',
                  budgetAdvice.recommended
                    ? 'border-signal/30 bg-signal/[0.06]'
                    : 'border-warn/40 bg-warn/[0.06]',
                )}
              >
                <p className="font-mono text-[10px] uppercase tracking-wide text-faint">
                  {blueprint.label} · {tierMeta.label} tier
                </p>
                <p className="mt-1 text-xs text-ink leading-relaxed">{budgetAdvice.message}</p>
                <p className="mt-2 font-mono text-[11px] text-muted">
                  Recommended floor {formatJod(blueprint.minBudgetJod)} · parts target ~{formatJod(numericBudget * 0.86)}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-line-soft border border-line-soft">
              {BUDGET_TIERS.map((tier) => {
                const active = tier.value === budgetTier;
                return (
                  <button
                    key={tier.value}
                    type="button"
                    onClick={() => setBudgetMax(String(tier.minJod + (tier.value === 'starter' ? 15 : 20)))}
                    className={cn(
                      'p-4 text-left transition-colors cursor-pointer',
                      active ? 'bg-signal/10' : 'bg-canvas hover:bg-elevated/70',
                    )}
                  >
                    <p className="flex items-center justify-between font-mono text-[11px]">
                      <span className={active ? 'text-signal font-medium' : 'text-muted'}>{tier.label}</span>
                      <span className="text-faint tabular-nums">{tier.minJod}+</span>
                    </p>
                    <p className="mt-1.5 text-[11px] text-muted leading-snug">{tier.blurb}</p>
                    <p className="mt-2 font-mono text-[10px] text-faint">Unlocks: {tier.unlocks[0]}</p>
                  </button>
                );
              })}
            </div>

            <div className="border border-line-soft bg-canvas">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-ink">Parts you already own</p>
                  <p className="mt-0.5 text-xs text-muted">
                    Tick anything on your bench. Reserved value is removed from the purchase total.
                  </p>
                </div>
                <p className="font-mono text-[11px] text-signal tabular-nums">
                  {ownedList.length} selected · {formatJod(ownedValue)} owned
                </p>
              </div>
              <div className="max-h-72 overflow-y-auto p-2">
                <div className="grid sm:grid-cols-2 gap-1">
                  {OWNED_PART_OPTIONS.map((option) => {
                    const qty = ownedParts[option.id] ?? 0;
                    const active = qty > 0;
                    return (
                      <div
                        key={option.id}
                        className={cn(
                          'flex items-center justify-between gap-2 border px-3 py-2 transition-colors',
                          active ? 'border-signal/40 bg-signal/[0.06]' : 'border-line-soft bg-surface',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => toggleOwned(option.id)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={cn(
                                'flex size-3.5 shrink-0 items-center justify-center rounded-[2px] border',
                                active
                                  ? 'border-signal bg-signal text-signal-ink'
                                  : 'border-line bg-canvas',
                              )}
                            >
                              {active ? <Check className="size-2.5" strokeWidth={3} /> : null}
                            </span>
                            <span className="truncate text-xs font-medium text-ink">{option.label}</span>
                          </span>
                          <span className="mt-0.5 block pl-5 text-[10px] text-muted">
                            {option.hint} · ~{formatJod(option.estimatedValueJod)} each
                          </span>
                        </button>
                        {active ? (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => adjustOwned(option.id, -1)}
                              className="flex size-5 items-center justify-center border border-line text-xs text-muted hover:text-ink cursor-pointer"
                              aria-label={`Remove one ${option.label}`}
                            >
                              −
                            </button>
                            <span className="w-5 text-center font-mono text-[11px] tabular-nums text-ink">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustOwned(option.id, 1)}
                              className="flex size-5 items-center justify-center border border-line text-xs text-muted hover:text-ink cursor-pointer"
                              aria-label={`Add one ${option.label}`}
                            >
                              +
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="border border-line-soft bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-wide text-faint">
                  This tier will target
                </p>
                <span className="border border-signal/40 bg-signal/10 px-2 py-0.5 font-mono text-[10px] text-signal">
                  {partTarget} parts
                </span>
              </div>
              <ul className="mt-2 grid sm:grid-cols-2 gap-x-4 gap-y-1">
                {tierMeta.unlocks.map((unlock) => (
                  <li key={unlock} className="flex items-start gap-1.5 text-[11px] text-muted">
                    <Check className="mt-0.5 size-3 shrink-0 text-signal" />
                    {unlock}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-sm font-medium text-ink">Select supplier catalogs</h2>
              <p className="mt-1 text-xs text-muted">
                Every BOM component is priced at the cheapest offer across these selected vendors.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-px bg-line-soft border border-line-soft">
              {STORES.map((store) => (
                <OptionCell
                  key={store.value}
                  selected={shops.includes(store.value)}
                  onClick={() => setShops((prev) => toggleItem(prev, store.value))}
                  title={store.label}
                  description={store.blurb}
                />
              ))}
            </div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-sm font-medium text-ink">Select firmware & HDL languages</h2>
              <p className="mt-1 text-xs text-muted">
                Albayraq emits synchronized starter files mapped to your schematic pins.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-px bg-line-soft border border-line-soft">
              {CODE_LANGUAGES.map((lang) => (
                <OptionCell
                  key={lang.value}
                  selected={languages.includes(lang.value)}
                  onClick={() => setLanguages((prev) => toggleItem(prev, lang.value))}
                  title={lang.label}
                  description={lang.blurb}
                />
              ))}
            </div>
          </div>
        ) : null}

        {step === 5 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-sm font-medium text-ink">Controller & fabrication preferences</h2>
              <p className="mt-1 text-xs text-muted">
                Leave unselected to let the planner pick the optimal microcontroller.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-line-soft border border-line-soft">
              {CONTROLLER_FAMILIES.map((ctrl) => {
                const active = controllers.includes(ctrl);
                return (
                  <button
                    key={ctrl}
                    type="button"
                    onClick={() => setControllers((prev) => toggleItem(prev, ctrl))}
                    className={cn(
                      'p-3 text-left text-xs font-mono transition-colors cursor-pointer',
                      active ? 'bg-signal/12 text-signal font-medium' : 'bg-canvas text-muted hover:text-ink',
                    )}
                  >
                    {ctrl}
                  </button>
                );
              })}
            </div>
            <div>
              <label htmlFor="ctrl-notes" className="block font-mono text-[11px] text-muted mb-1.5">
                Existing bench hardware notes (optional)
              </label>
              <Input
                id="ctrl-notes"
                value={controllerNotes}
                onChange={(e) => setControllerNotes(e.target.value)}
                placeholder="e.g., Using an ESP32 DevKit V1 already on hand"
              />
            </div>
            <button
              type="button"
              onClick={() => setCustomPcb((v) => !v)}
              className={cn(
                'flex w-full items-center justify-between border p-4 text-left transition-colors cursor-pointer',
                customPcb ? 'border-signal bg-signal/10' : 'border-line-soft bg-canvas',
              )}
            >
              <div>
                <p className="text-sm font-medium text-ink">Include custom PCB carrier notes</p>
                <p className="text-xs text-muted mt-0.5">
                  Adds KiCad footprint warnings and copper trace width rules to the schematic check.
                </p>
              </div>
              <span className="font-mono text-xs text-signal">
                {customPcb ? 'Enabled' : 'Disabled'}
              </span>
            </button>
          </div>
        ) : null}

        {step === 6 ? (
          <div className="space-y-5">
            <div className="border-b border-line-soft pb-4">
              <p className="font-mono text-xs text-signal">{name || 'Robot Build'}</p>
              <p className="mt-1.5 text-sm text-muted leading-relaxed">{description}</p>
            </div>

            <dl className="grid sm:grid-cols-2 gap-px bg-line-soft border border-line-soft">
              {[
                ['Archetype', titleCase(robotType)],
                ['Budget', `${formatJod(numericBudget)} · ${tierMeta.label} tier`],
                ['Owned parts', ownedList.length ? `${ownedList.length} items · ${formatJod(ownedValue)} credited` : 'None declared'],
                ['Platform', titleCase(platform)],
                ['Stores', shops.map((s) => STORES.find((x) => x.value === s)?.label ?? s).join(', ')],
                ['Languages', languages.map((l) => CODE_LANGUAGES.find((x) => x.value === l)?.label ?? l).join(', ')],
                ['Controller', controllers.join(', ') || 'Planner selects'],
                ['Custom PCB', customPcb ? 'Yes' : 'No'],
              ].map(([k, v]) => (
                <div key={k} className="bg-canvas p-3.5">
                  <dt className="font-mono text-[10px] text-faint uppercase">{k}</dt>
                  <dd className="mt-1 text-xs text-ink">{v}</dd>
                </div>
              ))}
            </dl>

            {submitting ? (
              <div className="flex items-center gap-3 border border-signal/30 bg-signal/10 p-4 text-xs text-ink">
                <Loader2 className="size-4 animate-spin text-signal shrink-0" />
                <span>{progressLabel}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start gap-2.5 border border-danger/30 bg-danger/10 p-4 text-xs text-danger">
            <TriangleAlert className="size-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-between pt-4 border-t border-line-soft">
          <Button
            type="button"
            variant="ghost"
            disabled={step === 0 || submitting}
            onClick={() => {
              setError(null);
              setStep((s) => Math.max(0, s - 1));
            }}
          >
            <ArrowLeft className="size-3.5" />
            Back
          </Button>

          {step === 0 ? (
            <Button
              type="button"
              disabled={!canContinue || identifying}
              onClick={() => void handleIdentify()}
            >
              {identifying ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Identifying...
                </>
              ) : (
                <>
                  Identify robot
                  <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          ) : step < 6 ? (
            <Button
              type="button"
              disabled={!canContinue}
              onClick={() => {
                setError(null);
                setStep((s) => Math.min(6, s + 1));
              }}
            >
              Continue
              <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              disabled={submitting}
              onClick={() => void handleGenerateBuild()}
            >
              {submitting ? 'Fabricating build...' : 'Generate complete build'}
            </Button>
          )}
        </div>
      </div>

      <p className="text-center font-mono text-[11px] text-faint">
        Prices are curated JOD planning estimates. Nothing is ordered automatically.
      </p>
    </div>
  );
}
