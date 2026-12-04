import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import type {
  BuildArtifact,
  ElectricalPlan,
  MechanicalOutput,
  ProgrammingOutput,
  ValidationFinding,
  ValidationReport,
} from '../src/types.ts';

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

export interface PersistedState {
  version: 1;
  saved_at: string;
  projects: unknown[];
  preferences: Array<[string, unknown]>;
  builds: Array<[string, unknown]>;
  electrical: Array<[string, unknown]>;
  revisions: Array<[string, unknown]>;
  shares: unknown[];
  comments: Array<[string, unknown]>;
  audit: unknown[];
}

export class JsonPersistence {
  private readonly file: string;
  private timer: NodeJS.Timeout | null = null;
  private pending: (() => PersistedState) | null = null;

  constructor(file = process.env.DATA_FILE || path.resolve(process.cwd(), '.data/state.json')) {
    this.file = file;
  }

  load(): PersistedState | null {
    try {
      if (!fs.existsSync(this.file)) return null;
      const raw = fs.readFileSync(this.file, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed?.version !== 1) return null;
      return parsed;
    } catch (error) {
      console.warn('[persistence] unable to read state, starting fresh:', (error as Error).message);
      return null;
    }
  }

  /** Debounced, atomic write: a crash never leaves a half-written file. */
  schedule(snapshot: () => PersistedState): void {
    this.pending = snapshot;
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      const build = this.pending;
      this.pending = null;
      if (!build) return;
      try {
        fs.mkdirSync(path.dirname(this.file), { recursive: true });
        const tmp = `${this.file}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(build(), null, 2));
        fs.renameSync(tmp, this.file);
      } catch (error) {
        console.warn('[persistence] unable to write state:', (error as Error).message);
      }
    }, 250);
    this.timer.unref?.();
  }

  flush(snapshot: () => PersistedState): void {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(snapshot(), null, 2));
      fs.renameSync(tmp, this.file);
    } catch (error) {
      console.warn('[persistence] unable to flush state:', (error as Error).message);
    }
  }

  get location(): string {
    return this.file;
  }
}

/* ------------------------------------------------------------------ */
/* Deterministic validators                                            */
/* ------------------------------------------------------------------ */

function finding(
  code: string,
  severity: ValidationFinding['severity'],
  area: ValidationFinding['area'],
  message: string,
  remediation: string,
  refs: string[] = [],
): ValidationFinding {
  return { code, severity, area, message, remediation, refs };
}

export function validateElectricalPlan(plan: ElectricalPlan | null): ValidationFinding[] {
  if (!plan) {
    return [
      finding(
        'ELEC_MISSING',
        'error',
        'electrical',
        'No electrical plan was generated.',
        'Regenerate the build so the wiring planner can run.',
      ),
    ];
  }

  const findings: ValidationFinding[] = [];
  const controller = plan.nodes.find((node) => node.kind === 'controller');

  if (!controller) {
    findings.push(
      finding(
        'ELEC_NO_CONTROLLER',
        'error',
        'electrical',
        'The wiring plan has no controller node.',
        'Select a supported controller platform and regenerate.',
      ),
    );
  }

  // A physical pin can only belong to one net. Fan-out to several components is
  // fine as long as every destination shares the same net.
  const pinNets = new Map<string, Set<string>>();
  for (const conn of plan.connections) {
    const from = `${conn.from_ref}.${conn.from_pin}`;
    const to = `${conn.to_ref}.${conn.to_pin}`;
    if (!pinNets.has(from)) pinNets.set(from, new Set());
    if (!pinNets.has(to)) pinNets.set(to, new Set());
    pinNets.get(from)!.add(conn.net);
    pinNets.get(to)!.add(conn.net);
  }
  for (const [pin, nets] of pinNets) {
    if (nets.size > 1) {
      findings.push(
        finding(
          'ELEC_PIN_CONFLICT',
          'error',
          'electrical',
          `${pin} is wired to ${nets.size} different nets (${[...nets].join(', ')}).`,
          'Move one of the signals to a free pin and regenerate the firmware.',
          [pin],
        ),
      );
    }
  }

  if (!plan.connections.some((conn) => conn.kind === 'ground')) {
    findings.push(
      finding(
        'ELEC_NO_GROUND',
        'error',
        'electrical',
        'No ground connection was found.',
        'Every component must share a common ground with the controller.',
      ),
    );
  }

  for (const node of plan.nodes) {
    if (node.kind === 'motor' && !plan.nodes.some((other) => other.kind === 'driver')) {
      findings.push(
        finding(
          'ELEC_NO_DRIVER',
          'error',
          'electrical',
          `${node.label} needs a motor driver between it and the controller.`,
          'Add a driver rated for the motor stall current.',
          [node.ref],
        ),
      );
    }
    if (node.kind === 'sensor' && node.voltage_v && controller?.voltage_v && node.voltage_v > controller.voltage_v + 0.1) {
      findings.push(
        finding(
          'ELEC_LOGIC_LEVEL',
          'warning',
          'electrical',
          `${node.label} runs at ${node.voltage_v} V but the controller logic is ${controller.voltage_v} V.`,
          'Use a level shifter or a 3.3 V-safe sensor variant.',
          [node.ref, controller.ref],
        ),
      );
    }
  }

  if (!plan.nodes.some((node) => node.kind === 'power')) {
    findings.push(
      finding(
        'ELEC_NO_POWER',
        'error',
        'electrical',
        'The plan has no power source node.',
        'Add a battery or supply and rerun the electrical planner.',
      ),
    );
  }

  const margin = plan.power_budget.margin_percent;
  if (typeof margin === 'number' && margin < 15) {
    findings.push(
      finding(
        'ELEC_POWER_MARGIN',
        'warning',
        'electrical',
        `Peak current leaves only ${margin}% margin on the recommended supply.`,
        'Choose a regulator or pack rated at least 20% above peak current.',
      ),
    );
  }

  for (const issue of plan.issues) {
    findings.push(
      finding(
        issue.code,
        issue.severity,
        'electrical',
        issue.message,
        issue.remediation,
        issue.refs,
      ),
    );
  }

  return findings;
}

export function validateMechanical(mechanical: MechanicalOutput | null): ValidationFinding[] {
  if (!mechanical) {
    return [
      finding(
        'MECH_MISSING',
        'warning',
        'mechanical',
        'No mechanical plan was generated.',
        'Regenerate to produce a printable chassis and assembly steps.',
      ),
    ];
  }

  const findings: ValidationFinding[] = [];
  const { length_mm: l, width_mm: w, height_mm: h } = mechanical.dimensions_mm;
  if (!l || !w || l <= 0 || w <= 0) {
    findings.push(
      finding(
        'MECH_BAD_DIMENSIONS',
        'error',
        'mechanical',
        'Chassis length or width is missing or not positive.',
        'Set valid chassis dimensions on the specification and regenerate.',
      ),
    );
  }

  const bedLimit = 220;
  if (l && w && (l > bedLimit || w > bedLimit)) {
    findings.push(
      finding(
        'MECH_BED_CLEARANCE',
        'warning',
        'mechanical',
        `Chassis footprint ${l} × ${w} mm exceeds a common ${bedLimit} mm print bed.`,
        'Split the chassis into interlocking panels or use a smaller prototype.',
      ),
    );
  }

  const volume = Number(mechanical.volume_cm3 ?? 0);
  if (volume > 1200) {
    findings.push(
      finding(
        'MECH_PRINT_VOLUME',
        'warning',
        'mechanical',
        `Estimated print volume is ${volume} cm³, which is a long print.`,
        'Reduce infill, hollow the shell, or print in sections.',
      ),
    );
  }

  if (!mechanical.assembly_steps?.length) {
    findings.push(
      finding(
        'MECH_NO_ASSEMBLY',
        'warning',
        'mechanical',
        'No ordered assembly steps were produced.',
        'Regenerate the mechanical plan to emit build order instructions.',
      ),
    );
  }

  if (!mechanical.chassis) {
    findings.push(
      finding(
        'MECH_NO_CHASSIS',
        'warning',
        'mechanical',
        'The mechanical output has no chassis part.',
        'Pick a robot archetype with a printed chassis or supply a frame kit.',
      ),
    );
  }

  return findings;
}

function stripStringsAndComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''");
}

export function validateFirmware(
  programming: ProgrammingOutput | null,
  plan: ElectricalPlan | null,
): ValidationFinding[] {
  if (!programming) {
    return [
      finding(
        'FW_MISSING',
        'warning',
        'firmware',
        'No firmware bundle was generated.',
        'Regenerate the build to emit source files.',
      ),
    ];
  }

  const findings: ValidationFinding[] = [];
  const bundles = programming.bundles ?? [];
  if (!bundles.length) {
    findings.push(
      finding(
        'FW_NO_BUNDLES',
        'error',
        'firmware',
        'The programming output contains no language bundles.',
        'Regenerate with at least one supported language selected.',
      ),
    );
  }

  for (const bundle of bundles) {
    if (!bundle.files.length) {
      findings.push(
        finding(
          'FW_EMPTY_BUNDLE',
          'error',
          'firmware',
          `${bundle.display_name} bundle contains no files.`,
          'Regenerate or remove the empty language from preferences.',
          [bundle.language],
        ),
      );
    }
    for (const file of bundle.files) {
      const code = file.content ?? '';
      if (!code.trim()) {
        findings.push(
          finding(
            'FW_EMPTY_FILE',
            'error',
            'firmware',
            `${file.path} is empty.`,
            'Regenerate the firmware bundle.',
            [file.path],
          ),
        );
        continue;
      }
      if (['c', 'cpp', 'stm32_assembly'].includes(file.language)) {
        const cleaned = stripStringsAndComments(code);
        let balance = 0;
        for (const char of cleaned) {
          if (char === '{') balance += 1;
          if (char === '}') balance -= 1;
        }
        if (balance !== 0) {
          findings.push(
            finding(
              'FW_BRACE_BALANCE',
              'error',
              'firmware',
              `${file.path} has unbalanced braces (${balance > 0 ? 'missing }' : 'extra }'}).`,
              'Fix the syntax error before flashing the controller.',
              [file.path],
            ),
          );
        }
        if (bundle.language === 'cpp' || bundle.language === 'c') {
          if (!/\b(setup|main)\s*\(/.test(cleaned)) {
            findings.push(
              finding(
                'FW_NO_ENTRYPOINT',
                'warning',
                'firmware',
                `${file.path} has no setup() or main() entry point.`,
                'Confirm this is a library file and not the sketch entry point.',
                [file.path],
              ),
            );
          }
        }
      }
      if (file.language === 'python') {
        const lines = code.split('\n');
        const mixed = lines.some((line) => line.startsWith('\t')) && lines.some((line) => /^ {2,}/.test(line));
        if (mixed) {
          findings.push(
            finding(
              'FW_TABS_SPACES',
              'error',
              'firmware',
              `${file.path} mixes tabs and spaces for indentation.`,
              'Normalize to four spaces so Python does not raise TabError.',
              [file.path],
            ),
          );
        }
      }
    }
  }

  const declared = new Set<number>();
  for (const pin of plan?.pinout ?? []) {
    const match = pin.pin.match(/\d+/);
    if (!match) continue;
    const number = Number(match[0]);
    if (declared.has(number)) {
      findings.push(
        finding(
          'FW_DUPLICATE_PIN',
          'warning',
          'firmware',
          `GPIO ${number} appears more than once in the pin map.`,
          'Reassign one of the peripherals to a free pin.',
          [`GPIO${number}`],
        ),
      );
    }
    declared.add(number);
  }

  return findings;
}

export function buildValidationReport(build: BuildArtifact): ValidationReport {
  const findings = [
    ...validateElectricalPlan(build.electrical),
    ...validateMechanical(build.mechanical),
    ...validateFirmware(build.programming, build.electrical),
  ];
  return {
    checked_at: new Date().toISOString(),
    error_count: findings.filter((item) => item.severity === 'error').length,
    warning_count: findings.filter((item) => item.severity === 'warning').length,
    findings,
  };
}

/* ------------------------------------------------------------------ */
/* ZIP writer (store-only, no dependencies)                            */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

export function createZip(files: Array<{ name: string; content: string | Buffer }>): Buffer {
  const now = dosDateTime(new Date());
  const chunks: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const name = Buffer.from(file.name.replace(/^\//, ''), 'utf-8');
    const data = Buffer.isBuffer(file.content) ? file.content : Buffer.from(file.content, 'utf-8');
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(0, 8); // store
    local.writeUInt16LE(now.time, 10);
    local.writeUInt16LE(now.date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);

    chunks.push(local, name, data);

    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(20, 4);
    dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(0x0800, 8);
    dir.writeUInt16LE(0, 10);
    dir.writeUInt16LE(now.time, 12);
    dir.writeUInt16LE(now.date, 14);
    dir.writeUInt32LE(crc, 16);
    dir.writeUInt32LE(data.length, 20);
    dir.writeUInt32LE(data.length, 24);
    dir.writeUInt16LE(name.length, 28);
    dir.writeUInt16LE(0, 30);
    dir.writeUInt16LE(0, 32);
    dir.writeUInt16LE(0, 34);
    dir.writeUInt16LE(0, 36);
    dir.writeUInt32LE(0, 38);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, name);

    offset += local.length + name.length + data.length;
  }

  const centralBuffer = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...chunks, centralBuffer, end]);
}

/* ------------------------------------------------------------------ */
/* Printable guide                                                     */
/* ------------------------------------------------------------------ */

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function money(value: unknown): string {
  const n = Number(value ?? 0);
  return `${(Number.isFinite(n) ? n : 0).toFixed(2)} JD`;
}

export function renderGuideHtml(projectName: string, build: BuildArtifact): string {
  const bom = build.research?.bill_of_materials ?? [];
  const docs = build.documentation?.files ?? [];
  const steps = build.mechanical?.assembly_steps ?? [];
  const wires = build.electrical?.wiring_steps ?? [];

  const bomRows = bom
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.role)}</td><td>${escapeHtml(item.selection?.name ?? '—')}</td><td>${item.quantity}</td><td>${money(
          item.selection?.cheapest_price_jod ?? item.selection?.price_jod,
        )}</td><td>${item.owned ? 'owned' : 'buy'}</td></tr>`,
    )
    .join('');

  const wireItems = wires.map((step) => `<li>${escapeHtml(step)}</li>`).join('');
  const assembly = steps
    .map(
      (step) =>
        `<section class="step"><h3>${step.order}. ${escapeHtml(step.title)}</h3><p>${escapeHtml(
          step.instructions,
        )}</p>${step.safety_notes.length ? `<p class="note"><strong>Safety:</strong> ${escapeHtml(step.safety_notes.join(' '))}</p>` : ''}</section>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(projectName)} — Build Guide</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #1c1318; background: #fff; }
  main { max-width: 860px; margin: 0 auto; padding: 32px 24px 64px; }
  h1 { font-size: 28px; margin: 0 0 4px; }
  h2 { font-size: 18px; margin: 34px 0 10px; padding-bottom: 6px; border-bottom: 2px solid #1c1318; }
  h3 { font-size: 15px; margin: 16px 0 4px; }
  .meta { color: #665a61; font-size: 12px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; background: #ddd; border: 1px solid #ddd; margin-top: 18px; }
  .grid div { background: #faf7f8; padding: 10px; }
  .grid b { display: block; font-size: 16px; }
  .grid span { font-size: 11px; color: #665a61; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; border-bottom: 1px solid #e5e0e2; padding: 7px 6px; }
  th { background: #f4eff1; }
  ul, ol { padding-left: 22px; }
  li { margin: 4px 0; }
  pre { background: #f7f3f4; padding: 10px; overflow: auto; font-size: 11px; white-space: pre-wrap; }
  .note { background: #fff5e6; border-left: 3px solid #c98b2e; padding: 8px 10px; }
  .step { page-break-inside: avoid; }
  .badge { display: inline-block; border: 1px solid #1c1318; border-radius: 999px; padding: 1px 8px; font-size: 10px; text-transform: uppercase; letter-spacing: .08em; }
  @media print { main { padding: 0; } a { color: inherit; text-decoration: none; } h2 { page-break-after: avoid; } }
</style></head>
<body><main>
  <p class="badge">Albayraq build guide</p>
  <h1>${escapeHtml(projectName)}</h1>
  <p class="meta">Generated ${escapeHtml(build.generated_at)} · ${escapeHtml(build.specification?.robot_type ?? '')} · ${escapeHtml(build.preferences.difficulty)}</p>
  <div class="grid">
    <div><span>Cash to spend</span><b>${money(build.cost?.total_jod)}</b></div>
    <div><span>Budget tier</span><b>${escapeHtml(build.budget_plan?.tier ?? '—')}</b></div>
    <div><span>Owned credit</span><b>${money(build.cost?.owned_value_jod)}</b></div>
    <div><span>Validation</span><b>${build.validation?.error_count ?? 0} errors / ${build.validation?.warning_count ?? 0} warnings</b></div>
  </div>

  <h2>1. Specification</h2>
  <p>${escapeHtml(build.specification?.summary ?? '')}</p>
  <p><strong>Controller:</strong> ${escapeHtml(build.specification?.target_platform ?? '—')} · <strong>Drive:</strong> ${escapeHtml(
    build.specification?.drive_type ?? '—',
  )} · <strong>Power:</strong> ${escapeHtml(build.specification?.power_source ?? '—')}</p>

  <h2>2. Bill of materials</h2>
  <table><thead><tr><th>Role</th><th>Part</th><th>Qty</th><th>Unit</th><th>Source</th></tr></thead><tbody>${bomRows}</tbody></table>
  <p class="meta">Prices are curated JOD estimates, evaluated at the cheapest selected store. Print cost: ${money(
    build.cost?.print_cost_jod,
  )}.</p>

  <h2>3. Wiring order</h2>
  <ol>${wireItems}</ol>

  <h2>4. Assembly</h2>
  ${assembly || '<p>No assembly steps were generated.</p>'}

  <h2>5. Firmware</h2>
  ${(build.programming?.bundles ?? [])
    .map(
      (bundle) =>
        `<h3>${escapeHtml(bundle.display_name)} (${escapeHtml(bundle.framework)})</h3><ul>${bundle.files
          .map((file) => `<li><code>${escapeHtml(file.path)}</code> — ${escapeHtml(file.explanation)}</li>`)
          .join('')}</ul>`,
    )
    .join('')}
  <p><strong>Upload:</strong> ${escapeHtml((build.programming?.upload_steps ?? []).join(' '))}</p>

  <h2>6. Documentation</h2>
  ${docs
    .map(
      (doc) =>
        `<section class="step"><h3>${escapeHtml(doc.title)}</h3><pre>${escapeHtml(doc.content)}</pre></section>`,
    )
    .join('')}

  <h2>7. Validation</h2>
  <ul>${(build.validation?.findings ?? [])
    .map(
      (item) =>
        `<li><strong>${escapeHtml(item.severity.toUpperCase())}</strong> ${escapeHtml(item.code)} — ${escapeHtml(
          item.message,
        )} <em>${escapeHtml(item.remediation)}</em></li>`,
    )
    .join('')}</ul>
  <p class="meta">Albayraq — build guide generated for bench use. Verify polarity before applying power.</p>
</main></body></html>`;
}

/* ------------------------------------------------------------------ */
/* HTTP hardening                                                      */
/* ------------------------------------------------------------------ */

export function securityHeaders() {
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'self'",
      );
    }
    next();
  };
}

export function requestLogger() {
  return (req: Request, res: Response, next: NextFunction) => {
    const started = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/@') || req.path.startsWith('/src/') || req.path.startsWith('/node_modules/')) return;
      console.log(
        JSON.stringify({
          level: 'info',
          event: 'http_request',
          method: req.method,
          path: req.originalUrl.split('?')[0],
          status: res.statusCode,
          duration_ms: Date.now() - started,
          ip: req.ip,
        }),
      );
    });
    next();
  };
}

export function rateLimit(options: { windowMs: number; max: number; keyPrefix?: string }) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${options.keyPrefix ?? 'rl'}:${req.ip}`;
    const now = Date.now();
    const recent = (buckets.get(key) ?? []).filter((stamp) => now - stamp < options.windowMs);
    if (recent.length >= options.max) {
      res.setHeader('Retry-After', Math.ceil(options.windowMs / 1000));
      return res.status(429).json({ detail: 'Too many requests. Slow down and retry shortly.' });
    }
    recent.push(now);
    buckets.set(key, recent);
    if (buckets.size > 5000) {
      for (const [bucket, stamps] of buckets) {
        if (!stamps.some((stamp) => now - stamp < options.windowMs)) buckets.delete(bucket);
      }
    }
    next();
  };
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */

export function shortId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(9).toString('base64url')}`;
}
