import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Cable,
  CheckCircle2,
  Cpu,
  Download,
  Search,
  ShieldCheck,
  Table2,
  Waypoints,
} from 'lucide-react';
import { ModuleFrame } from '@/src/components/modules/ModuleFrame';
import { Button, Input } from '@/src/components/ui/Primitives';
import { api } from '@/src/lib/api';
import { cn, titleCase } from '@/src/lib/utils';
import type {
  BuildArtifact,
  ConnectionKind,
  ElectricalArtifact,
  ElectricalNode,
  ElectricalPlan,
  ExportFormat,
} from '@/src/types';

type TabKey = 'diagram' | 'pins' | 'connections' | 'power' | 'validation' | 'steps';

const TABS: Array<{ key: TabKey; label: string; icon: typeof Waypoints }> = [
  { key: 'diagram', label: 'Schematic', icon: Waypoints },
  { key: 'pins', label: 'Pinout', icon: Cpu },
  { key: 'connections', label: 'Nets', icon: Table2 },
  { key: 'power', label: 'Power', icon: BatteryCharging },
  { key: 'validation', label: 'Validation', icon: ShieldCheck },
  { key: 'steps', label: 'Build order', icon: Cable },
];

const KIND_STYLES: Record<ConnectionKind, { label: string; stroke: string; text: string }> = {
  power: { label: 'Power', stroke: '#f09a9a', text: 'text-danger' },
  ground: { label: 'Ground', stroke: '#a48a80', text: 'text-muted' },
  signal: { label: 'Signal', stroke: '#ffffff', text: 'text-white' },
  motor: { label: 'Motor', stroke: '#FFCF94', text: 'text-signal' },
  bus: { label: 'Bus', stroke: '#FFCF94', text: 'text-signal' },
};

const NODE_WIDTH = 228;
const HEADER_H = 44;
const ROW_H = 19;

function destinationLabel(plan: ElectricalPlan, ref: string, pinName: string): string {
  const matches = plan.connections.filter(
    (c) => (c.from_ref === ref && c.from_pin === pinName) || (c.to_ref === ref && c.to_pin === pinName),
  );
  if (!matches.length) return 'NC';
  return matches
    .map((c) => (c.from_ref === ref && c.from_pin === pinName ? `${c.to_ref}.${c.to_pin}` : `${c.from_ref}.${c.from_pin}`))
    .slice(0, 2)
    .join(', ');
}

function SchematicCanvas({
  plan,
  selectedNode,
  selectedNet,
  onSelectNode,
  onSelectNet,
}: {
  plan: ElectricalPlan;
  selectedNode: string | null;
  selectedNet: string | null;
  onSelectNode: (ref: string | null) => void;
  onSelectNet: (net: string | null) => void;
}) {
  const layout = useMemo(() => {
    const positions = new Map<string, { x: number; y: number; height: number }>();
    const cols = 3;
    const colHeights = [24, 24, 24];
    const order: ElectricalNode['kind'][] = [
      'power',
      'regulator',
      'controller',
      'driver',
      'motor',
      'actuator',
      'sensor',
      'other',
    ];
    const sorted = [...plan.nodes].sort(
      (a, b) => order.indexOf(a.kind) - order.indexOf(b.kind),
    );

    sorted.forEach((node, idx) => {
      const col = idx % cols;
      const x = 28 + col * (NODE_WIDTH + 68);
      const y = colHeights[col];
      const height = HEADER_H + Math.max(1, node.pins.length) * ROW_H + 12;
      positions.set(node.ref, { x, y, height });
      colHeights[col] += height + 30;
    });

    const width = 28 + cols * NODE_WIDTH + (cols - 1) * 68 + 28;
    const height = Math.max(360, ...colHeights) + 20;
    return { positions, width, height };
  }, [plan.nodes]);

  const activeRefs = useMemo(() => {
    const set = new Set<string>();
    if (selectedNode) {
      set.add(selectedNode);
      plan.connections.forEach((c) => {
        if (c.from_ref === selectedNode || c.to_ref === selectedNode) {
          set.add(c.from_ref);
          set.add(c.to_ref);
        }
      });
    }
    if (selectedNet) {
      plan.connections.forEach((c) => {
        if (c.net === selectedNet) {
          set.add(c.from_ref);
          set.add(c.to_ref);
        }
      });
    }
    return set;
  }, [plan.connections, selectedNode, selectedNet]);

  return (
    <div className="border border-line-soft bg-canvas overflow-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-line-soft bg-surface/60">
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono">
          {Object.entries(KIND_STYLES).map(([kind, meta]) => (
            <span key={kind} className="inline-flex items-center gap-1.5 text-muted">
              <span className="h-0.5 w-3.5 inline-block" style={{ backgroundColor: meta.stroke }} />
              {meta.label}
            </span>
          ))}
        </div>
        {selectedNode || selectedNet ? (
          <button
            type="button"
            onClick={() => {
              onSelectNode(null);
              onSelectNet(null);
            }}
            className="font-mono text-[11px] text-signal hover:text-ink cursor-pointer"
          >
            Reset highlight
          </button>
        ) : (
          <span className="font-mono text-[11px] text-faint">Click any block or wire to trace</span>
        )}
      </div>

      <div className="bg-drafting-grid p-3 min-w-[780px]">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="w-full h-auto"
          role="img"
          aria-label="Pin-level electrical schematic"
        >
          {plan.connections.map((conn, idx) => {
            const fromPos = layout.positions.get(conn.from_ref);
            const toPos = layout.positions.get(conn.to_ref);
            const fromNode = plan.nodes.find((n) => n.ref === conn.from_ref);
            const toNode = plan.nodes.find((n) => n.ref === conn.to_ref);
            if (!fromPos || !toPos || !fromNode || !toNode) return null;

            const fromPinIdx = Math.max(0, fromNode.pins.findIndex((p) => p.name === conn.from_pin));
            const toPinIdx = Math.max(0, toNode.pins.findIndex((p) => p.name === conn.to_pin));

            const x1 = fromPos.x + NODE_WIDTH;
            const y1 = fromPos.y + HEADER_H + fromPinIdx * ROW_H + 9;
            const x2 = toPos.x;
            const y2 = toPos.y + HEADER_H + toPinIdx * ROW_H + 9;
            const mid = Math.max(x1, x2) + 22 + (idx % 4) * 5;

            const isHighlighted =
              (selectedNode === null && selectedNet === null) ||
              selectedNet === conn.net ||
              (selectedNode !== null &&
                (conn.from_ref === selectedNode || conn.to_ref === selectedNode));

            return (
              <path
                key={`${conn.net}-${conn.from_ref}-${conn.from_pin}-${idx}`}
                d={`M ${x1} ${y1} H ${mid} V ${y2} H ${x2}`}
                fill="none"
                stroke={KIND_STYLES[conn.kind]?.stroke ?? '#cdb9a8'}
                strokeWidth={isHighlighted ? 2 : 1}
                strokeOpacity={
                  selectedNode || selectedNet ? (isHighlighted ? 0.95 : 0.14) : 0.55
                }
                strokeLinejoin="round"
                className="cursor-pointer transition-opacity"
                onClick={() => onSelectNet(selectedNet === conn.net ? null : conn.net)}
              >
                <title>
                  {conn.net}: {conn.from_ref}.{conn.from_pin} → {conn.to_ref}.{conn.to_pin}
                </title>
              </path>
            );
          })}

          {plan.nodes.map((node) => {
            const pos = layout.positions.get(node.ref);
            if (!pos) return null;
            const dimmed = (selectedNode !== null || selectedNet !== null) && !activeRefs.has(node.ref);
            const isSelected = selectedNode === node.ref;

            return (
              <g
                key={node.ref}
                transform={`translate(${pos.x} ${pos.y})`}
                opacity={dimmed ? 0.28 : 1}
                className="cursor-pointer transition-opacity"
                onClick={() => onSelectNode(isSelected ? null : node.ref)}
              >
                <rect
                  width={NODE_WIDTH}
                  height={pos.height}
                  rx={2}
                  fill="#220b15"
                  stroke={isSelected ? '#FFCF94' : 'rgba(255,255,255,0.16)'}
                  strokeWidth={isSelected ? 1.5 : 1}
                />
                <line x1={0} y1={HEADER_H} x2={NODE_WIDTH} y2={HEADER_H} stroke="rgba(255,255,255,0.08)" />
                <text x={10} y={18} fontFamily="Sora, sans-serif" fontSize={10.5} fill="#FFCF94">
                  {node.ref}
                </text>
                <text x={42} y={18} fontFamily="Sora, sans-serif" fontSize={10.5} fontWeight={600} fill="#ffffff">
                  {node.label.length > 22 ? `${node.label.slice(0, 21)}…` : node.label}
                </text>
                <text x={10} y={33} fontFamily="Sora, sans-serif" fontSize={8} fill="#99808a">
                  {node.kind.toUpperCase()} · {node.pins.length} PINS
                </text>

                {node.pins.map((pin, idx) => {
                  const dest = destinationLabel(plan, node.ref, pin.name);
                  const rowY = HEADER_H + idx * ROW_H;
                  return (
                    <g key={pin.name}>
                      <text
                        x={10}
                        y={rowY + 12}
                        fontFamily="Sora, sans-serif"
                        fontSize={8.5}
                        fill={dest !== 'NC' ? '#ffffff' : '#99808a'}
                      >
                        {pin.name.length > 14 ? `${pin.name.slice(0, 13)}…` : pin.name}
                      </text>
                      <text
                        x={NODE_WIDTH - 10}
                        y={rowY + 12}
                        textAnchor="end"
                        fontFamily="Sora, sans-serif"
                        fontSize={8}
                        fill={dest !== 'NC' ? '#d6c7cd' : 'rgba(255,255,255,0.3)'}
                      >
                        {dest.length > 15 ? `${dest.slice(0, 14)}…` : dest}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function WiringModule({
  projectId,
  build,
  onNavigate,
}: {
  projectId: string;
  build: BuildArtifact;
  onNavigate: (path: string) => void;
}) {
  const [tab, setTab] = useState<TabKey>('diagram');
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [selectedNet, setSelectedNet] = useState<string | null>(null);
  const [pinFilter, setPinFilter] = useState('');
  const [artifact, setArtifact] = useState<ElectricalArtifact | null>(null);

  useEffect(() => {
    api
      .getElectrical(projectId)
      .then(setArtifact)
      .catch(() => setArtifact(null));
  }, [projectId]);

  const plan = artifact?.plan ?? build.electrical;

  const filteredPins = useMemo(() => {
    if (!plan) return [];
    const q = pinFilter.trim().toLowerCase();
    if (!q) return plan.pinout;
    return plan.pinout.filter(
      (p) =>
        p.ref.toLowerCase().includes(q) ||
        p.part.toLowerCase().includes(q) ||
        p.pin.toLowerCase().includes(q) ||
        p.net.toLowerCase().includes(q) ||
        p.signal.toLowerCase().includes(q),
    );
  }, [plan, pinFilter]);

  if (!plan) {
    return (
      <ModuleFrame
        projectId={projectId}
        slug="wiring"
        title="Electrical Schematic & Pinout"
        description="No electrical plan found."
        onNavigate={onNavigate}
      >
        <p className="text-sm text-muted">Regenerate the build to inspect wiring.</p>
      </ModuleFrame>
    );
  }

  const exports: Array<{ format: ExportFormat; label: string }> = [
    { format: 'kicad-schematic', label: 'KiCad .kicad_sch' },
    { format: 'kicad-netlist', label: 'Netlist .net' },
    { format: 'pinout-csv', label: 'Pinout CSV' },
    { format: 'wiring-csv', label: 'Wiring CSV' },
  ];

  return (
    <ModuleFrame
      projectId={projectId}
      slug="wiring"
      title="Electrical Schematic & Pinout"
      description="Pin-level wiring netlist, power rail margin verification, and direct KiCad / CSV CAD exports."
      onNavigate={onNavigate}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {exports.map((ex) => (
            <a
              key={ex.format}
              href={api.exportUrl(projectId, ex.format)}
              download
              className="inline-flex items-center gap-1.5 border border-line bg-surface px-3 py-1.5 font-mono text-[11px] text-muted hover:text-ink hover:border-signal/60 transition-colors rounded-[2px]"
            >
              <Download className="size-3 text-signal" />
              {ex.label}
            </a>
          ))}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-px bg-line-soft border border-line-soft">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2.5 font-mono text-xs transition-colors cursor-pointer flex-1 sm:flex-initial justify-center',
                  active ? 'bg-signal text-signal-ink font-medium' : 'bg-surface text-muted hover:text-ink',
                )}
              >
                <Icon className="size-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'diagram' ? (
          <SchematicCanvas
            plan={plan}
            selectedNode={selectedNode}
            selectedNet={selectedNet}
            onSelectNode={setSelectedNode}
            onSelectNet={setSelectedNet}
          />
        ) : null}

        {tab === 'pins' ? (
          <div className="space-y-4">
            <div className="relative max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-faint" />
              <Input
                value={pinFilter}
                onChange={(e) => setPinFilter(e.target.value)}
                placeholder="Filter ref, pin, net..."
                className="h-9 pl-8 text-xs font-mono"
              />
            </div>
            <div className="border border-line-soft bg-surface overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-line-soft bg-canvas/50 font-mono text-[10px] text-faint uppercase">
                    <th className="py-2.5 px-4 font-normal">Ref</th>
                    <th className="py-2.5 px-4 font-normal">Component</th>
                    <th className="py-2.5 px-4 font-normal">Pin</th>
                    <th className="py-2.5 px-4 font-normal">Net</th>
                    <th className="py-2.5 px-4 font-normal">Signal</th>
                    <th className="py-2.5 px-4 font-normal text-right">Voltage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {filteredPins.map((p, idx) => (
                    <tr key={`${p.ref}-${p.pin}-${idx}`} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 px-4 font-mono text-signal">{p.ref}</td>
                      <td className="py-2.5 px-4 text-ink">{p.part}</td>
                      <td className="py-2.5 px-4 font-mono text-ink">{p.pin}</td>
                      <td className="py-2.5 px-4 font-mono text-aqua">{p.net}</td>
                      <td className="py-2.5 px-4 text-muted">{p.signal}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-muted">
                        {p.voltage_v !== null ? `${p.voltage_v}V` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {tab === 'connections' ? (
          <div className="border border-line-soft bg-surface overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-line-soft bg-canvas/50 font-mono text-[10px] text-faint uppercase">
                  <th className="py-2.5 px-4 font-normal">Net</th>
                  <th className="py-2.5 px-4 font-normal">From</th>
                  <th className="py-2.5 px-4 font-normal">To</th>
                  <th className="py-2.5 px-4 font-normal">Kind</th>
                  <th className="py-2.5 px-4 font-normal">Wire</th>
                  <th className="py-2.5 px-4 font-normal">Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {plan.connections.map((c, idx) => (
                  <tr key={`${c.net}-${idx}`} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4 font-mono text-ink">{c.net}</td>
                    <td className="py-2.5 px-4 font-mono text-muted">
                      {c.from_ref}.{c.from_pin}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-muted">
                      {c.to_ref}.{c.to_pin}
                    </td>
                    <td className={cn('py-2.5 px-4 font-mono', KIND_STYLES[c.kind]?.text)}>
                      {titleCase(c.kind)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-muted">
                      {c.wire_color} {c.wire_gauge_awg ? `(${c.wire_gauge_awg} AWG)` : ''}
                    </td>
                    <td className="py-2.5 px-4 text-muted">{c.signal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {tab === 'power' ? (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-4 gap-px bg-line-soft border border-line-soft">
              {[
                ['Supply Voltage', `${plan.power_budget.supply_voltage_v ?? 7.4} V`],
                ['Typical Draw', `${plan.power_budget.typical_current_ma ?? 0} mA`],
                ['Peak Draw', `${plan.power_budget.peak_current_ma ?? 0} mA`],
                ['Est. Runtime', `${plan.power_budget.estimated_runtime_min ?? 0} min`],
              ].map(([k, v]) => (
                <div key={k} className="bg-surface p-4">
                  <p className="font-mono text-[10px] text-faint uppercase">{k}</p>
                  <p className="mt-1 font-mono text-xl text-signal tabular-nums">{v}</p>
                </div>
              ))}
            </div>

            <div className="border border-line-soft bg-surface">
              <div className="px-5 py-3 border-b border-line-soft font-mono text-xs text-ink">
                Regulated Power Rails
              </div>
              <div className="divide-y divide-line-soft">
                {plan.power_rails.map((rail) => (
                  <div key={rail.name} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs">
                    <div>
                      <p className="font-mono text-ink font-medium">{rail.name}</p>
                      <p className="text-muted mt-0.5">{rail.notes}</p>
                    </div>
                    <div className="font-mono text-right tabular-nums">
                      <span className="text-signal">{rail.voltage_v}V</span>
                      <span className="text-faint mx-2">·</span>
                      <span className="text-muted">{rail.peak_current_ma} mA max</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'validation' ? (
          <div className="space-y-4">
            {plan.issues.map((issue) => (
              <div
                key={issue.code}
                className="border border-warn/30 bg-warn/[0.05] p-4 flex items-start gap-3"
              >
                <AlertTriangle className="size-4 text-warn shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-mono text-warn">
                    {issue.code} · {issue.refs.join(', ')}
                  </p>
                  <p className="text-ink">{issue.message}</p>
                  <p className="text-muted">Remediation: {issue.remediation}</p>
                </div>
              </div>
            ))}
            <div className="border border-line-soft bg-surface p-5">
              <p className="font-mono text-xs text-ink mb-3">Mandatory Pre-Power Checks</p>
              <ul className="space-y-2">
                {plan.safety_checks.map((chk) => (
                  <li key={chk} className="flex items-start gap-2.5 text-xs text-muted">
                    <CheckCircle2 className="size-3.5 text-aqua shrink-0 mt-0.5" />
                    <span>{chk}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        {tab === 'steps' ? (
          <div className="border border-line-soft bg-surface divide-y divide-line-soft">
            {plan.wiring_steps.map((step, idx) => (
              <div key={step} className="flex items-start gap-4 p-5">
                <span className="font-mono text-sm text-signal tabular-nums w-6 shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <p className="text-sm text-ink leading-relaxed">{step}</p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </ModuleFrame>
  );
}
