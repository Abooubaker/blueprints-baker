import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Download, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { ModuleFrame } from '@/src/components/modules/ModuleFrame';
import { Button } from '@/src/components/ui/Primitives';
import { api } from '@/src/lib/api';
import { PRINT_CHART } from '@/src/lib/constants';
import { chartPriceFor, recalculatePrintQuotes } from '@/src/lib/print';
import { cn, formatJod, titleCase } from '@/src/lib/utils';
import type { BuildArtifact, PrintMaterial, PrintSettings } from '@/src/types';

interface Triangle {
  v: [[number, number, number], [number, number, number], [number, number, number]];
  n: [number, number, number];
}

function parseAsciiStl(stl: string): Triangle[] {
  const triangles: Triangle[] = [];
  const lines = stl.split('\n');
  let normal: [number, number, number] = [0, 0, 1];
  let verts: [number, number, number][] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('facet normal')) {
      const parts = line.split(/\s+/);
      normal = [Number(parts[2]) || 0, Number(parts[3]) || 0, Number(parts[4]) || 1];
      verts = [];
    } else if (line.startsWith('vertex')) {
      const parts = line.split(/\s+/);
      verts.push([Number(parts[1]) || 0, Number(parts[2]) || 0, Number(parts[3]) || 0]);
    } else if (line.startsWith('endfacet') && verts.length === 3) {
      triangles.push({ v: [verts[0], verts[1], verts[2]], n: normal });
    }
  }
  return triangles;
}

function StlViewport({
  stlAscii,
  dimensions,
}: {
  stlAscii: string;
  dimensions: { length_mm: number | null; width_mm: number | null; height_mm: number | null };
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rot, setRot] = useState({ yaw: 0.65, pitch: -0.55 });
  const [wireframe, setWireframe] = useState(false);
  const [autoSpin, setAutoSpin] = useState(true);
  const dragging = useRef<{ x: number; y: number } | null>(null);

  const parsed = useMemo(() => {
    const tris = parseAsciiStl(stlAscii);
    if (!tris.length) return { tris: [], center: [0, 0, 0] as [number, number, number], scale: 1 };
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const t of tris) {
      for (const [x, y, z] of t.v) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const cz = (minZ + maxZ) / 2;
    const span = Math.max(1, maxX - minX, maxY - minY, maxZ - minZ);
    return { tris, center: [cx, cy, cz] as [number, number, number], scale: 210 / span };
  }, [stlAscii]);

  useEffect(() => {
    if (!autoSpin) return;
    const id = window.setInterval(() => {
      if (!dragging.current) {
        setRot((r) => ({ ...r, yaw: r.yaw + 0.012 }));
      }
    }, 30);
    return () => window.clearInterval(id);
  }, [autoSpin]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const cosY = Math.cos(rot.yaw);
    const sinY = Math.sin(rot.yaw);
    const cosP = Math.cos(rot.pitch);
    const sinP = Math.sin(rot.pitch);

    function project([x, y, z]: [number, number, number]) {
      const dx = (x - parsed.center[0]) * parsed.scale;
      const dy = (y - parsed.center[1]) * parsed.scale;
      const dz = (z - parsed.center[2]) * parsed.scale;
      const x1 = dx * cosY - dy * sinY;
      const y1 = dx * sinY + dy * cosY;
      const z1 = dz;
      const y2 = y1 * cosP - z1 * sinP;
      const z2 = y1 * sinP + z1 * cosP;
      return { sx: w / 2 + x1, sy: h / 2 - z2, depth: y2 };
    }

    const projected = parsed.tris
      .map((t) => {
        const pts = t.v.map(project);
        const avgDepth = (pts[0].depth + pts[1].depth + pts[2].depth) / 3;
        const nx1 = t.n[0] * cosY - t.n[1] * sinY;
        const ny1 = t.n[0] * sinY + t.n[1] * cosY;
        const nz2 = ny1 * sinP + t.n[2] * cosP;
        const light = Math.max(0.18, Math.min(1, 0.48 + nx1 * 0.25 + nz2 * 0.4));
        return { pts, avgDepth, light };
      })
      .sort((a, b) => a.avgDepth - b.avgDepth);

    for (const tri of projected) {
      ctx.beginPath();
      ctx.moveTo(tri.pts[0].sx, tri.pts[0].sy);
      ctx.lineTo(tri.pts[1].sx, tri.pts[1].sy);
      ctx.lineTo(tri.pts[2].sx, tri.pts[2].sy);
      ctx.closePath();
      if (!wireframe) {
        const r = Math.round(45 + tri.light * 48);
        const g = Math.round(16 + tri.light * 24);
        const b = Math.round(28 + tri.light * 30);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fill();
      }
      ctx.strokeStyle = wireframe ? 'rgba(255, 207, 148, 0.9)' : 'rgba(255, 207, 148, 0.5)';
      ctx.lineWidth = wireframe ? 1.15 : 0.8;
      ctx.stroke();
    }
  }, [parsed, rot, wireframe]);

  return (
    <div className="rounded-md border border-line-soft bg-canvas overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-line-soft bg-surface/60">
        <span className="font-mono text-[11px] text-muted flex items-center gap-2">
          <Box className="size-3.5 text-signal" />
          Interactive 3D STL Mesh (drag to orbit)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoSpin((s) => !s)}
            className="font-mono text-[11px] text-muted hover:text-ink border border-line/50 px-2 py-0.5 rounded cursor-pointer"
          >
            {autoSpin ? 'Pause' : 'Orbit'}
          </button>
          <button
            type="button"
            onClick={() => setWireframe((w) => !w)}
            className="font-mono text-[11px] text-muted hover:text-ink border border-line/50 px-2 py-0.5 rounded cursor-pointer"
          >
            {wireframe ? 'Solid' : 'Wireframe'}
          </button>
          <button
            type="button"
            onClick={() => setRot({ yaw: 0.65, pitch: -0.55 })}
            className="font-mono text-[11px] text-muted hover:text-ink border border-line/50 px-2 py-0.5 rounded cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="relative bg-drafting-grid h-64 w-full select-none">
        <canvas
          ref={canvasRef}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            dragging.current = { x: e.clientX, y: e.clientY };
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragging.current) return;
            const dx = e.clientX - dragging.current.x;
            const dy = e.clientY - dragging.current.y;
            dragging.current = { x: e.clientX, y: e.clientY };
            setRot((r) => ({
              yaw: r.yaw + dx * 0.012,
              pitch: Math.max(-1.4, Math.min(1.4, r.pitch + dy * 0.012)),
            }));
          }}
          onPointerUp={() => {
            dragging.current = null;
          }}
        />
        <div className="pointer-events-none absolute bottom-3 left-4 font-mono text-[11px] text-signal tabular-nums">
          {dimensions.length_mm ?? 160} × {dimensions.width_mm ?? 110} × {dimensions.height_mm ?? 5} mm
        </div>
      </div>
    </div>
  );
}

function downloadStl(name: string, content: string) {
  const blob = new Blob([content], { type: 'model/stl' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function MechanicalModule({
  projectId,
  build,
  onBuildUpdated,
  onNavigate,
}: {
  projectId: string;
  build: BuildArtifact;
  onBuildUpdated: (next: BuildArtifact) => void;
  onNavigate: (path: string) => void;
}) {
  const mechanical = build.mechanical;
  const [settings, setSettings] = useState<PrintSettings>(() => ({
    material: mechanical?.selected_material ?? 'PLA',
    infill_percent: mechanical?.infill_percent ?? 35,
    price_per_gram_jod: mechanical?.custom_price_per_gram_jod ?? null,
  }));
  const [saving, setSaving] = useState(false);

  const recalculated = useMemo(() => {
    if (!mechanical) return null;
    return recalculatePrintQuotes(mechanical, settings);
  }, [mechanical, settings]);

  async function persistSettings(next: PrintSettings) {
    setSettings(next);
    setSaving(true);
    try {
      const updated = await api.updatePrintSettings(projectId, next);
      onBuildUpdated(updated);
    } finally {
      setSaving(false);
    }
  }

  if (!mechanical) {
    return (
      <ModuleFrame
        projectId={projectId}
        slug="mechanical"
        title="3D Chassis & Print Cost"
        description="No mechanical chassis generated."
        onNavigate={onNavigate}
      >
        <p className="text-sm text-muted">Regenerate the build to synthesize the chassis.</p>
      </ModuleFrame>
    );
  }

  const effectivePrice =
    settings.price_per_gram_jod !== null && settings.price_per_gram_jod !== ''
      ? Number(settings.price_per_gram_jod)
      : chartPriceFor(settings.material);

  return (
    <ModuleFrame
      projectId={projectId}
      slug="mechanical"
      title="3D Chassis & Print Cost"
      description="Inspect the parametric STL mesh, adjust infill density and material rates, and export ready-to-slice geometry."
      onNavigate={onNavigate}
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => downloadStl(mechanical.stl_filename, mechanical.stl_ascii)}
        >
          <Download className="size-3.5" />
          Download {mechanical.stl_filename}
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="grid lg:grid-cols-2 gap-6 items-start">
          {/* Interactive 3D Viewer */}
          <div className="space-y-4">
            <StlViewport stlAscii={mechanical.stl_ascii} dimensions={mechanical.dimensions_mm} />

            {/* Print Calculator Controls */}
            <div className="border border-line-soft bg-surface p-5 space-y-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-ink flex items-center gap-2">
                  <SlidersHorizontal className="size-3.5 text-signal" />
                  Print Parameters
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void persistSettings({
                      material: 'PLA',
                      infill_percent: 35,
                      price_per_gram_jod: null,
                    })
                  }
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink cursor-pointer"
                >
                  <RotateCcw className="size-3" /> Reset defaults
                </button>
              </div>

              <div>
                <p className="font-mono text-[10px] text-faint uppercase mb-2">Filament / Resin</p>
                <div className="grid grid-cols-5 gap-px bg-line-soft border border-line-soft">
                  {PRINT_CHART.map((entry) => {
                    const active = settings.material === entry.material;
                    return (
                      <button
                        key={entry.material}
                        type="button"
                        onClick={() =>
                          void persistSettings({
                            ...settings,
                            material: entry.material as PrintMaterial,
                            price_per_gram_jod: null,
                          })
                        }
                        className={cn(
                          'py-2 font-mono text-xs transition-colors cursor-pointer',
                          active ? 'bg-signal text-signal-ink font-medium' : 'bg-canvas text-muted hover:text-ink',
                        )}
                      >
                        {entry.material}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <div className="flex justify-between font-mono text-xs mb-2">
                    <span className="text-muted">Infill density</span>
                    <span className="text-signal tabular-nums">{settings.infill_percent}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={settings.infill_percent}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, infill_percent: Number(e.target.value) }))
                    }
                    onMouseUp={() => void persistSettings(settings)}
                    onTouchEnd={() => void persistSettings(settings)}
                    className="w-full accent-[#FFCF94] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between font-mono text-xs mb-2">
                    <span className="text-muted">Shop rate (JOD/g)</span>
                    <span className="text-signal tabular-nums">{effectivePrice.toFixed(3)} JD</span>
                  </div>
                  <input
                    type="range"
                    min={0.03}
                    max={0.45}
                    step={0.01}
                    value={effectivePrice}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        price_per_gram_jod: Number(e.target.value).toFixed(3),
                      }))
                    }
                    onMouseUp={() => void persistSettings(settings)}
                    onTouchEnd={() => void persistSettings(settings)}
                    className="w-full accent-[#FFCF94] cursor-pointer"
                  />
                </div>
              </div>

              {saving ? (
                <p className="font-mono text-[11px] text-faint">Updating project cost rollup...</p>
              ) : null}
            </div>
          </div>

          {/* Material Price Table */}
          <div className="border border-line-soft bg-surface">
            <div className="px-5 py-3.5 border-b border-line-soft flex items-center justify-between">
              <h2 className="font-mono text-xs text-ink">JOD Material Price Matrix</h2>
              <span className="font-mono text-[11px] text-faint tabular-nums">
                Volume {mechanical.volume_cm3} cm³
              </span>
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-line-soft bg-canvas/50 font-mono text-[10px] text-faint uppercase">
                  <th className="py-2.5 px-4 font-normal">Material</th>
                  <th className="py-2.5 px-4 font-normal text-right">JOD/g</th>
                  <th className="py-2.5 px-4 font-normal text-right">Weight</th>
                  <th className="py-2.5 px-4 font-normal text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {recalculated?.quotes.map((q) => (
                  <tr
                    key={q.material}
                    className={q.is_selected ? 'bg-signal/10' : 'hover:bg-white/[0.02]'}
                  >
                    <td className="py-3 px-4 font-medium text-ink">
                      {q.material}
                      {q.is_selected ? (
                        <span className="ml-2 font-mono text-[10px] text-signal">Selected</span>
                      ) : q.is_cheapest ? (
                        <span className="ml-2 font-mono text-[10px] text-aqua">Cheapest</span>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-muted">
                      {Number(q.price_per_gram_jod).toFixed(3)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-muted">
                      {Number(q.weight_g).toFixed(1)} g
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-ink font-medium">
                      {formatJod(q.total_jod)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-5 py-3.5 border-t border-line-soft bg-canvas/40 text-xs text-muted">
              {mechanical.manufacturing_notes[0]}
            </div>
          </div>
        </div>

        {/* Parts & Assembly Steps */}
        <div className="grid md:grid-cols-2 gap-px bg-line-soft border border-line-soft">
          <div className="bg-surface p-5">
            <h2 className="font-mono text-xs text-signal mb-4">Mechanical Components</h2>
            <ul className="divide-y divide-line-soft">
              {mechanical.parts.map((part) => (
                <li key={part.name} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-ink">{part.name}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {titleCase(part.category)} · {part.material}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-signal tabular-nums">×{part.quantity}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-surface p-5">
            <h2 className="font-mono text-xs text-signal mb-4">Assembly Sequence</h2>
            <ol className="space-y-4">
              {mechanical.assembly_steps.map((step) => (
                <li key={step.order} className="flex gap-3">
                  <span className="font-mono text-xs text-signal tabular-nums mt-0.5 shrink-0">
                    0{step.order}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-ink">{step.title}</p>
                    <p className="text-xs text-muted mt-0.5 leading-relaxed">{step.instructions}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </ModuleFrame>
  );
}
