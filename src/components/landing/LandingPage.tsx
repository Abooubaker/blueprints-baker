import React, { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { motion } from 'motion/react';
import { Logo } from '@/src/components/brand/Logo';
import { Button } from '@/src/components/ui/Primitives';
import { DEMO_PROJECT_ID } from '@/src/lib/constants';
import { BUDGET_TIERS, ROBOT_BLUEPRINTS } from '@/src/lib/robotics';
import { useDocumentLanguage, useLang, type Lang } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';

const Spline = lazy(() => import('@splinetool/react-spline'));

class SplineErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return <div className="absolute inset-0 bg-[#18070e] bg-drafting-grid" />;
    }
    return this.props.children;
  }
}

interface LandingProps {
  onNavigate: (path: string) => void;
}

type ShowcaseTab = 'schematic' | 'parts' | 'code' | 'mechanical';

const COPY: Record<
  Lang,
  {
    navBuilder: string;
    navBlueprint: string;
    navWorkspace: string;
    startBuild: string;
    heroBrandPrimary: string;
    heroBrandAccent: string;
    heroSubheading: string;
    heroDescription: string;
    ctaPrimary: string;
    ctaSecondary: string;
    trustLine: string;
    builderLabel: string;
    builderHeading: string;
    inputPlaceholder: string;
    buildAction: string;
    tryExamples: string;
    examples: Array<{ label: string; prompt: string }>;
    tabs: Array<{ key: ShowcaseTab; label: string }>;
    openFull: string;
    steps: Array<{ num: string; title: string; desc: string }>;
    footerTagline: string;
    footerDocs: string;
    footerCopyright: string;
  }
> = {
  en: {
    navBuilder: 'Builder',
    navBlueprint: 'Blueprint',
    navWorkspace: 'Workspace',
    startBuild: 'Start Build',
    heroBrandPrimary: 'ALBAYRAQ',
    heroBrandAccent: ' AI',
    heroSubheading: 'We build robot blueprints correctly.',
    heroDescription:
      'Every robot you can imagine — sumo, combat, line follower, rover, arm, drone, walker. Budget-aware JOD parts at the cheapest store, owned-part credits, pin-validated schematics, starter firmware, and 3D printable chassis.',
    ctaPrimary: 'Build a Robot',
    ctaSecondary: 'Patio Scout',
    trustLine: `Albayraq Robotics Studio · ${ROBOT_BLUEPRINTS.length} robot archetypes · Four budget tiers · Curated JOD estimates.`,
    builderLabel: 'Robot Blueprint Studio',
    builderHeading: 'Describe the machine you want to fabricate.',
    inputPlaceholder: 'e.g., A 120 JD sumo robot with a steel blade, or an armored combat bot with a spinner...',
    buildAction: 'Generate Blueprint',
    tryExamples: 'Presets:',
    examples: [
      {
        label: 'Sumo robot',
        prompt: 'A 120 JD competition sumo robot with a steel blade, ring-edge sensors, and high-torque gearmotors.',
      },
      {
        label: 'Combat robot',
        prompt: 'An armored fighting robot with a brushless spinner weapon and reinforced frame for a university robot-fight event.',
      },
      {
        label: 'Line follower',
        prompt: 'A beginner line-following robot for black tape tracks. Budget around 45 JD.',
      },
    ],
    tabs: [
      { key: 'schematic', label: 'Schematic' },
      { key: 'parts', label: 'Parts & JOD' },
      { key: 'code', label: 'Firmware' },
      { key: 'mechanical', label: '3D Chassis' },
    ],
    openFull: 'Open full workspace',
    steps: [
      {
        num: '01',
        title: 'Describe the machine',
        desc: 'Write one sentence covering terrain, sensing, and budget. The planner identifies the robot archetype and controller.',
      },
      {
        num: '02',
        title: 'Set budget & owned parts',
        desc: 'Choose a budget tier and tick the parts already on your bench. Owned hardware is credited instead of re-bought.',
      },
      {
        num: '03',
        title: 'Lock stores & toolchain',
        desc: 'Select regional and global suppliers, preferred firmware languages, and hardware or PCB constraints.',
      },
      {
        num: '04',
        title: 'Inspect one unified build',
        desc: 'Review the pin-level wiring, KiCad exports, code bundles, STL print cost, and the cheapest-store JOD budget.',
      },
    ],
    footerTagline: 'Robotics blueprint engineering workspace',
    footerDocs: 'Documentation',
    footerCopyright: 'Albayraq · 2026',
  },
  ar: {
    navBuilder: 'المصمم',
    navBlueprint: 'المخطط',
    navWorkspace: 'مساحة العمل',
    startBuild: 'ابدأ بناءً',
    heroBrandPrimary: 'البيرق',
    heroBrandAccent: ' AI',
    heroSubheading: 'نصمّم مخططات الروبوتات بدقة هندسية.',
    heroDescription:
      'كل روبوت تتخيله — سومو، قتالي، متتبع خط، عربة، ذراع، طائرة، روبوت ماشٍ. قطع مسعّرة بالدينار الأردني بأرخص متجر، مع خصم القطع التي تملكها، ومخططات توصيل محققة، وأكواد جاهزة، وهيكل 3D قابل للطباعة.',
    ctaPrimary: 'صمّم روبوتاً',
    ctaSecondary: 'Patio Scout',
    trustLine: `استوديو البيرق للروبوتات · ${ROBOT_BLUEPRINTS.length} نوع روبوت · أربع فئات ميزانية · تسعير محلي بالدينار.`,
    builderLabel: 'استوديو مخططات الروبوتات',
    builderHeading: 'صِف الآلة التي تريد تصنيعها.',
    inputPlaceholder: 'مثال: روبوت سومو بميزانية 120 ديناراً بشفرة فولاذية وحساسات حافة الحلبة...',
    buildAction: 'أنشئ المخطط',
    tryExamples: 'أمثلة:',
    examples: [
      {
        label: 'روبوت سومو',
        prompt: 'روبوت سومو للمنافسات بميزانية 120 ديناراً، شفرة فولاذية وحساسات حافة الحلبة ومحركات عالية العزم.',
      },
      {
        label: 'روبوت قتالي',
        prompt: 'روبوت قتالي مدرّع بسلاح دوّار وهيكل معزز لمسابقة جامعية.',
      },
      {
        label: 'متتبّع خط',
        prompt: 'روبوت مبتدئ لتتبع الخط الأسود بميزانية 45 ديناراً.',
      },
    ],
    tabs: [
      { key: 'schematic', label: 'المخطط' },
      { key: 'parts', label: 'القطع والأسعار' },
      { key: 'code', label: 'الكود' },
      { key: 'mechanical', label: 'الهيكل 3D' },
    ],
    openFull: 'افتح مساحة العمل كاملة',
    steps: [
      {
        num: '01',
        title: 'صِف الفكرة',
        desc: 'جملة واحدة توضح البيئة والحساسات والميزانية، ليحدد المخطط نوع الروبوت والمتحكم المناسب.',
      },
      {
        num: '02',
        title: 'حدد الميزانية وقطعك',
        desc: 'اختر فئة الميزانية وأشّر القطع الموجودة لديك، ليُخصم ثمنها من الإجمالي بدل شرائها مجدداً.',
      },
      {
        num: '03',
        title: 'اختر المتاجر واللغات',
        desc: 'حدد الموردين المحليين أو الدوليين، ولغات البرمجة المفضلة، وخيارات اللوحة المطبوعة.',
      },
      {
        num: '04',
        title: 'استعرض البناء كاملًا',
        desc: 'تصفح التوصيلات وتصدير KiCad والأكواد وملف STL وأرخص الأسعار بالدينار من مصدر واحد.',
      },
    ],
    footerTagline: 'بيئة هندسية دقيقة لبناء الروبوتات',
    footerDocs: 'التوثيق',
    footerCopyright: 'البيرق · 2026',
  },
};

const SCHEMATIC_DETAILS: Record<string, { title: string; rail: string; pins: string[]; note: string }> = {
  BT1: {
    title: '2S LiPo Battery Pack',
    rail: '7.4 V nominal · 2200 mAh',
    pins: ['VBAT+ → 5A Blade Fuse → VR1.IN+', 'GND → Common Star Ground Bus'],
    note: 'Primary energy source sized for ~112 min mixed rover duty cycle.',
  },
  VR1: {
    title: 'LM2596S Buck Converter',
    rail: '5.00 V regulated · 3.0 A max',
    pins: ['IN+ / IN- ← 7.4V Battery Rail', 'OUT+ → U1.VIN & S1.VCC'],
    note: 'Isolates logic and ultrasonic rail from motor inductive voltage sag.',
  },
  U1: {
    title: 'ESP32 DevKit V1',
    rail: '3.3 V logic · 240 mA peak',
    pins: ['GPIO4 → S1.TRIG · GPIO5 ← S1.ECHO', 'GPIO18/19 → U2.PWMA / PWMB'],
    note: 'Runs Wi-Fi telemetry and obstacle avoidance control loop at 25 Hz.',
  },
  S1: {
    title: 'HC-SR04 Ultrasonic',
    rail: '5.0 V supply · 15 mA',
    pins: ['TRIG ← U1.GPIO4 (3.3V trigger ok)', 'ECHO → 1kΩ/2kΩ Divider → U1.GPIO5'],
    note: 'Resistor divider clamps 5V echo pulse safely to 3.3V ESP32 GPIO.',
  },
  U2: {
    title: 'TB6612FNG Dual Driver',
    rail: '7.4 V VM · 3.3 V logic',
    pins: ['PWMA/B ← U1.GPIO18/19 (20 kHz)', 'AO1..BO2 → Left & Right N20 Motors'],
    note: 'MOSFET H-bridge eliminates the 1.4V drop of legacy L298N boards.',
  },
};

const CODE_SAMPLES = {
  python: [
    { type: 'comment', text: '# main.py — MicroPython control loop synced to U1 pinout' },
    { type: 'code', text: 'from machine import Pin, PWM' },
    { type: 'code', text: 'import utime' },
    { type: 'blank', text: '' },
    { type: 'code', text: 'TRIG, ECHO = Pin(4, Pin.OUT), Pin(5, Pin.IN)' },
    { type: 'code', text: 'PWM_A = PWM(Pin(18), freq=20000)' },
    { type: 'code', text: 'PWM_B = PWM(Pin(19), freq=20000)' },
    { type: 'blank', text: '' },
    { type: 'code', text: 'while True:' },
    { type: 'code', text: '    dist_cm = read_ultrasonic(TRIG, ECHO)' },
    { type: 'code', text: '    if dist_cm < 22.0:' },
    { type: 'code', text: '        set_motors(PWM_A, PWM_B, left=0, right=32000)' },
    { type: 'code', text: '    else:' },
    { type: 'code', text: '        set_motors(PWM_A, PWM_B, left=46000, right=46000)' },
    { type: 'code', text: '    utime.sleep_ms(40)' },
  ],
  cpp: [
    { type: 'comment', text: '// src/main.cpp — Arduino / PlatformIO firmware' },
    { type: 'code', text: '#include <Arduino.h>' },
    { type: 'blank', text: '' },
    { type: 'code', text: 'constexpr uint8_t PIN_TRIG = 4, PIN_ECHO = 5;' },
    { type: 'code', text: 'constexpr uint8_t PIN_PWMA = 18, PIN_PWMB = 19;' },
    { type: 'blank', text: '' },
    { type: 'code', text: 'void setup() {' },
    { type: 'code', text: '  pinMode(PIN_TRIG, OUTPUT); pinMode(PIN_ECHO, INPUT);' },
    { type: 'code', text: '  ledcAttach(PIN_PWMA, 20000, 8);' },
    { type: 'code', text: '  ledcAttach(PIN_PWMB, 20000, 8);' },
    { type: 'code', text: '}' },
  ],
};

function Mini3DChassisCanvas({ material }: { material: 'PLA' | 'PETG' | 'TPU' }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const yawRef = useRef(0.6);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const boxes: Array<[number, number, number, number, number, number]> = [
      [-80, -55, -8, 80, 55, 4],
      [-70, -48, 4, 70, -38, 18],
      [-70, 38, 4, 70, 48, 18],
      [52, -26, 4, 74, 26, 26],
    ];

    const tris: Array<{
      v: [[number, number, number], [number, number, number], [number, number, number]];
      n: [number, number, number];
    }> = [];
    for (const [x0, y0, z0, x1, y1, z1] of boxes) {
      const p: Record<string, [number, number, number]> = {
        p0: [x0, y0, z0],
        p1: [x1, y0, z0],
        p2: [x1, y1, z0],
        p3: [x0, y1, z0],
        p4: [x0, y0, z1],
        p5: [x1, y0, z1],
        p6: [x1, y1, z1],
        p7: [x0, y1, z1],
      };
      const faces: Array<[[number, number, number], [string, string, string, string]]> = [
        [[0, 0, -1], ['p0', 'p3', 'p2', 'p1']],
        [[0, 0, 1], ['p4', 'p5', 'p6', 'p7']],
        [[0, -1, 0], ['p0', 'p1', 'p5', 'p4']],
        [[0, 1, 0], ['p2', 'p3', 'p7', 'p6']],
        [[-1, 0, 0], ['p3', 'p0', 'p4', 'p7']],
        [[1, 0, 0], ['p1', 'p2', 'p6', 'p5']],
      ];
      for (const [n, c] of faces) {
        const [a, b, d, e] = c.map((k) => p[k]);
        tris.push({ v: [a, b, d], n });
        tris.push({ v: [a, d, e], n });
      }
    }

    const strokeTint =
      material === 'PETG'
        ? 'rgba(255, 255, 255, 0.72)'
        : material === 'TPU'
          ? 'rgba(255, 207, 148, 0.55)'
          : 'rgba(255, 207, 148, 0.85)';

    function render() {
      if (!canvas || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      yawRef.current += 0.006;
      const cosY = Math.cos(yawRef.current);
      const sinY = Math.sin(yawRef.current);
      const cosP = Math.cos(-0.52);
      const sinP = Math.sin(-0.52);

      const projected = tris
        .map((t) => {
          const pts = t.v.map(([x, y, z]) => {
            const sx = x * 1.15;
            const sy = y * 1.15;
            const sz = z * 1.15;
            const x1 = sx * cosY - sy * sinY;
            const y1 = sx * sinY + sy * cosY;
            const y2 = y1 * cosP - sz * sinP;
            const z2 = y1 * sinP + sz * cosP;
            return { x: w / 2 + x1, y: h / 2 - z2, depth: y2 };
          });
          const nx1 = t.n[0] * cosY - t.n[1] * sinY;
          const ny1 = t.n[0] * sinY + t.n[1] * cosY;
          const nz2 = ny1 * sinP + t.n[2] * cosP;
          const light = Math.max(0.2, Math.min(1, 0.5 + nx1 * 0.25 + nz2 * 0.35));
          return {
            pts,
            depth: (pts[0].depth + pts[1].depth + pts[2].depth) / 3,
            light,
          };
        })
        .sort((a, b) => a.depth - b.depth);

      for (const tri of projected) {
        ctx.beginPath();
        ctx.moveTo(tri.pts[0].x, tri.pts[0].y);
        ctx.lineTo(tri.pts[1].x, tri.pts[1].y);
        ctx.lineTo(tri.pts[2].x, tri.pts[2].y);
        ctx.closePath();
        ctx.fillStyle = `rgb(${Math.round(32 + tri.light * 40)}, ${Math.round(10 + tri.light * 18)}, ${Math.round(20 + tri.light * 26)})`;
        ctx.fill();
        ctx.strokeStyle = strokeTint;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
      rafId = requestAnimationFrame(render);
    }

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [material]);

  return <canvas ref={canvasRef} className="w-full h-56" />;
}

export function LandingPage({ onNavigate }: LandingProps) {
  const { lang, setLang } = useLang();
  useDocumentLanguage(lang);
  const c = COPY[lang];

  const [prompt, setPrompt] = useState('');
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('schematic');
  const [selectedRef, setSelectedRef] = useState<string>('U1');
  const [codeLang, setCodeLang] = useState<'python' | 'cpp'>('python');
  const [copiedCode, setCopiedCode] = useState(false);
  const [printMat, setPrintMat] = useState<'PLA' | 'PETG' | 'TPU'>('PLA');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 40);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function handleQuickStart(e: React.FormEvent) {
    e.preventDefault();
    const q = prompt.trim();
    if (q) {
      onNavigate(`/projects/new?prompt=${encodeURIComponent(q)}`);
    } else {
      onNavigate('/projects/new');
    }
  }

  async function copySampleCode() {
    const raw = CODE_SAMPLES[codeLang].map((l) => l.text).join('\n');
    await navigator.clipboard.writeText(raw);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1500);
  }

  const activeInfo = SCHEMATIC_DETAILS[selectedRef] ?? SCHEMATIC_DETAILS.U1;

  return (
    <div className="min-h-dvh bg-[#18070e] text-white font-sora">
      {/* Floating Transparent Navbar (smoothly adds translucent #18070e backdrop on scroll) */}
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-8 lg:px-16 py-5 transition-colors duration-300',
          scrolled ? 'bg-[#18070e]/85 backdrop-blur-md' : 'bg-transparent',
        )}
      >
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer focus:outline-none"
          aria-label="Albayraq home"
        >
          <Logo />
        </button>

        <nav className="hidden md:flex items-center gap-8">
          <a
            href="#builder"
            className="text-sm text-white/70 hover:text-white transition-colors uppercase tracking-widest"
          >
            {c.navBuilder}
          </a>
          <a
            href="#blueprint"
            className="text-sm text-white/70 hover:text-white transition-colors uppercase tracking-widest"
          >
            {c.navBlueprint}
          </a>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="text-sm text-white/70 hover:text-white transition-colors uppercase tracking-widest cursor-pointer"
          >
            {c.navWorkspace}
          </button>
        </nav>

        <Button
          variant="navCta"
          size="lg"
          onClick={() => onNavigate('/projects/new')}
          className="hidden md:inline-flex px-6"
        >
          {c.startBuild}
        </Button>
      </header>

      <main className="bg-[#18070e]">
        {/* Full-Screen Dark Burgundy Hero with Creamy #FFCF94 Spline 3D Background */}
        <section className="relative min-h-screen flex items-end bg-[#18070e] overflow-hidden">
          {/* Spline 3D Scene shifted from neon green to soft creamy yellowish #FFCF94 */}
          <div
            className="absolute inset-0"
            style={{
              filter: 'hue-rotate(-74deg) saturate(0.42) brightness(1.22) contrast(0.96)',
            }}
          >
            <SplineErrorBoundary>
              <Suspense fallback={<div className="absolute inset-0 bg-[#18070e]" />}>
                <Spline
                  scene="https://prod.spline.design/Slk6b8kz3LRlKiyk/scene.splinecode"
                  className="w-full h-full"
                />
              </Suspense>
            </SplineErrorBoundary>
          </div>

          {/* Seamless Deep Burgundy Veil & Bottom Fade into #18070e (zero seams) */}
          <div className="absolute inset-0 bg-[#18070e]/45 z-[1] pointer-events-none" />
          <div
            className="absolute inset-0 z-[1] pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 66% 42%, rgba(255, 207, 148, 0.08), transparent 55%)',
            }}
          />
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#18070e] via-[#18070e]/70 to-transparent z-[1] pointer-events-none" />

          {/* Bottom-Left Staggered Content */}
          <div className="relative z-10 pointer-events-none w-full max-w-[90%] sm:max-w-md lg:max-w-2xl px-6 md:px-10 pb-12 md:pb-14 pt-32">
            <h1
              className="opacity-0 animate-fade-up text-[clamp(3rem,8vw,6rem)] font-bold leading-[1.05] tracking-[-0.05em] text-white mb-2 md:mb-4 uppercase"
              style={{ animationDelay: '0.2s' }}
            >
              {c.heroBrandPrimary}
              <span className="text-[#FFCF94]">{c.heroBrandAccent}</span>
            </h1>

            <p
              className="opacity-0 animate-fade-up text-white/85 text-[clamp(1.125rem,2.5vw,1.875rem)] font-light mb-3 md:mb-6"
              style={{ animationDelay: '0.4s' }}
            >
              {c.heroSubheading}
            </p>

            <p
              className={cn(
                'opacity-0 animate-fade-up text-[clamp(0.875rem,1.5vw,1.25rem)] font-light mb-4 md:mb-8',
                lang === 'ar' ? 'text-white/90' : 'text-white/65',
              )}
              style={{ animationDelay: '0.55s' }}
            >
              {c.heroDescription}
            </p>

            <div
              className="opacity-0 animate-fade-up flex flex-wrap gap-3 font-bold pointer-events-auto"
              style={{ animationDelay: '0.7s' }}
            >
              <button
                type="button"
                onClick={() => onNavigate('/projects/new')}
                className="bg-[#FFCF94] text-[#18070e] px-6 py-3 md:px-8 md:py-4 text-sm rounded-sm cursor-pointer hover:brightness-105 transition-all active:scale-[0.97]"
              >
                {c.ctaPrimary}
              </button>
              <button
                type="button"
                onClick={() => onNavigate(`/projects/${DEMO_PROJECT_ID}`)}
                className="bg-white text-[#18070e] px-6 py-3 md:px-8 md:py-4 text-sm rounded-sm cursor-pointer hover:brightness-90 transition-all active:scale-[0.97]"
              >
                {c.ctaSecondary}
              </button>
            </div>

            <div
              className={cn(
                'opacity-0 animate-fade-up text-xs font-light mt-4 md:mt-6 flex flex-wrap items-center gap-3 pointer-events-auto',
                lang === 'ar' ? 'text-white/85' : 'text-white/55',
              )}
              style={{ animationDelay: '0.85s' }}
            >
              <span>{c.trustLine}</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
                className="text-white hover:text-[#FFCF94] underline underline-offset-4 transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'العربية' : 'English'}
              </button>
            </div>
          </div>
        </section>

        {/* Seamless Robot Blueprint Builder + Interactive Console on Continuous #18070e Canvas */}
        <section id="builder" className="relative bg-[#18070e]">
          <div className="mx-auto max-w-5xl px-6 pt-16 pb-20">
            <div className="max-w-3xl">
              <p className="text-xs uppercase tracking-widest text-[#FFCF94]">
                {c.builderLabel}
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                {c.builderHeading}
              </h2>

              <form
                onSubmit={handleQuickStart}
                className="mt-6 flex flex-col sm:flex-row items-stretch gap-2 rounded-xl border border-white/[0.1] bg-[#220b15] p-1.5 shadow-[0_24px_60px_-22px_rgba(0,0,0,0.65)] focus-within:border-[#FFCF94]/60 transition-colors"
              >
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={c.inputPlaceholder}
                  className="flex-1 bg-transparent px-4 py-3 text-sm text-white placeholder:text-white/40 focus:outline-none"
                  aria-label="Describe your robot"
                />
                <Button type="submit" size="lg">
                  {c.buildAction}
                  <ArrowRight className="size-4 rtl:rotate-180" />
                </Button>
              </form>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/50">
                <span className={lang === 'ar' ? 'text-white/80' : undefined}>{c.tryExamples}</span>
                {c.examples.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => setPrompt(ex.prompt)}
                    className={cn(
                      'hover:text-[#FFCF94] underline underline-offset-4 decoration-white/25 hover:decoration-[#FFCF94] transition-colors cursor-pointer',
                      lang === 'ar' ? 'text-white' : 'text-white/75',
                    )}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Patio Scout Blueprint Console */}
            <div
              id="blueprint"
              dir="ltr"
              className="mt-14 rounded-xl border border-white/[0.08] bg-[#220b15] shadow-[0_36px_90px_-28px_rgba(0,0,0,0.8)] overflow-hidden"
            >
              {/* Console Tab Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.07] bg-white/[0.02] px-5">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {c.tabs.map((tab) => {
                    const active = activeTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTab(tab.key)}
                        className={cn(
                          'relative py-3.5 px-3.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                          active ? 'text-[#FFCF94]' : 'text-white/50 hover:text-white',
                        )}
                      >
                        {tab.label}
                        {active ? (
                          <motion.span
                            layoutId="showcase-tab-line"
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                            className="absolute inset-x-3 bottom-0 h-[1.5px] bg-[#FFCF94]"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                <div className="hidden sm:flex items-center gap-3 text-xs text-white/65 tabular-nums">
                  <span>Patio Scout</span>
                  <span className="text-white/20">·</span>
                  <span className="text-[#FFCF94]">37.40 JD</span>
                </div>
              </div>

              {/* Interactive Tab Panels */}
              <div className="min-h-[340px]">
                {activeTab === 'schematic' ? (
                  <div className="grid lg:grid-cols-[1.38fr_0.62fr] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07]">
                    <div className="bg-drafting-grid p-6 sm:p-8 flex items-center justify-center">
                      <svg
                        viewBox="0 0 600 230"
                        className="w-full h-auto max-w-[580px]"
                        role="img"
                        aria-label="Patio Scout interactive power and logic schematic"
                      >
                        {/* Unified palette signal & power traces */}
                        <path d="M 122 56 H 176" fill="none" stroke="#FFCF94" strokeWidth="1.6" strokeOpacity="0.85" />
                        <path d="M 304 56 H 338 V 95 H 362" fill="none" stroke="#FFCF94" strokeWidth="1.8" strokeOpacity="0.95" />
                        <path d="M 122 172 H 362" fill="none" stroke="#ffffff" strokeWidth="1.1" strokeOpacity="0.35" strokeDasharray="4 3" />
                        <path d="M 484 88 H 516 V 52 H 536" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeOpacity="0.8" />
                        <path d="M 484 142 H 516 V 176 H 536" fill="none" stroke="#FFCF94" strokeWidth="1.8" strokeOpacity="0.9" />

                        {/* Net Voltage Labels */}
                        <text x="148" y="47" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="8" fill="#FFCF94">7.4V</text>
                        <text x="322" y="47" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="8" fill="#FFCF94">5.0V</text>
                        <text x="510" y="44" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="8" fill="#ffffff">GPIO4/5</text>
                        <text x="510" y="191" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="8" fill="#FFCF94">PWM</text>

                        {/* BT1 */}
                        <g onClick={() => setSelectedRef('BT1')} className="cursor-pointer">
                          <rect x="14" y="28" width="108" height="58" rx="4" fill="#18070e" stroke={selectedRef === 'BT1' ? '#FFCF94' : 'rgba(255,255,255,0.16)'} strokeWidth={selectedRef === 'BT1' ? 1.8 : 1} />
                          <text x="24" y="50" fontFamily="Sora, sans-serif" fontSize="10" fill="#FFCF94">BT1 · 7.4V</text>
                          <text x="24" y="68" fontFamily="Sora, sans-serif" fontSize="11" fill="#ffffff">2S LiPo Pack</text>
                        </g>

                        {/* Star GND */}
                        <g onClick={() => setSelectedRef('BT1')} className="cursor-pointer">
                          <rect x="14" y="150" width="108" height="44" rx="4" fill="#18070e" stroke="rgba(255,255,255,0.1)" />
                          <text x="24" y="176" fontFamily="Sora, sans-serif" fontSize="9.5" fill="rgba(255,255,255,0.5)">STAR GND BUS</text>
                        </g>

                        {/* VR1 */}
                        <g onClick={() => setSelectedRef('VR1')} className="cursor-pointer">
                          <rect x="176" y="28" width="128" height="58" rx="4" fill="#18070e" stroke={selectedRef === 'VR1' ? '#FFCF94' : 'rgba(255,255,255,0.16)'} strokeWidth={selectedRef === 'VR1' ? 1.8 : 1} />
                          <text x="188" y="50" fontFamily="Sora, sans-serif" fontSize="10" fill="#FFCF94">VR1 · 5.0V</text>
                          <text x="188" y="68" fontFamily="Sora, sans-serif" fontSize="11" fill="#ffffff">LM2596S Buck</text>
                        </g>

                        {/* U1 Controller */}
                        <g onClick={() => setSelectedRef('U1')} className="cursor-pointer">
                          <rect x="362" y="56" width="122" height="114" rx="4" fill="#220b15" stroke={selectedRef === 'U1' ? '#FFCF94' : 'rgba(255,255,255,0.16)'} strokeWidth={selectedRef === 'U1' ? 2 : 1.1} />
                          <text x="374" y="79" fontFamily="Sora, sans-serif" fontSize="10" fill="#FFCF94">U1 · CONTROLLER</text>
                          <text x="374" y="99" fontFamily="Sora, sans-serif" fontSize="12" fontWeight="600" fill="#ffffff">ESP32 DevKit</text>
                          <line x1="362" y1="111" x2="484" y2="111" stroke="rgba(255,255,255,0.08)" />
                          <text x="374" y="130" fontFamily="Sora, sans-serif" fontSize="9" fill="rgba(255,255,255,0.72)">GPIO4/5 → S1</text>
                          <text x="374" y="148" fontFamily="Sora, sans-serif" fontSize="9" fill="rgba(255,255,255,0.72)">GPIO18/19 → U2</text>
                        </g>

                        {/* S1 Sensor */}
                        <g onClick={() => setSelectedRef('S1')} className="cursor-pointer">
                          <rect x="536" y="20" width="52" height="64" rx="4" fill="#18070e" stroke={selectedRef === 'S1' ? '#FFCF94' : 'rgba(255,255,255,0.16)'} strokeWidth={selectedRef === 'S1' ? 1.8 : 1} />
                          <text x="562" y="47" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="10.5" fill="#FFCF94">S1</text>
                          <text x="562" y="64" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="8" fill="rgba(255,255,255,0.72)">HC-SR04</text>
                        </g>

                        {/* U2 Driver */}
                        <g onClick={() => setSelectedRef('U2')} className="cursor-pointer">
                          <rect x="536" y="144" width="52" height="64" rx="4" fill="#18070e" stroke={selectedRef === 'U2' ? '#FFCF94' : 'rgba(255,255,255,0.16)'} strokeWidth={selectedRef === 'U2' ? 1.8 : 1} />
                          <text x="562" y="171" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="10.5" fill="#FFCF94">U2</text>
                          <text x="562" y="188" textAnchor="middle" fontFamily="Sora, sans-serif" fontSize="8" fill="rgba(255,255,255,0.72)">TB6612</text>
                        </g>
                      </svg>
                    </div>

                    <div className="p-6 flex flex-col justify-between bg-[#220b15]">
                      <div>
                        <p className="text-xs text-white/45">Click a block to inspect</p>
                        <div className="mt-3 flex items-baseline justify-between">
                          <span className="text-sm font-medium text-[#FFCF94]">{selectedRef}</span>
                          <span className="text-xs text-white/75">{activeInfo.rail}</span>
                        </div>
                        <h3 className="mt-1 text-base font-semibold text-white">{activeInfo.title}</h3>
                        <div className="mt-3 space-y-1.5 border-t border-white/[0.07] pt-3 text-xs text-white/70">
                          {activeInfo.pins.map((pinLine) => (
                            <p key={pinLine}>{pinLine}</p>
                          ))}
                        </div>
                        <p className="mt-3 text-xs text-white/50 leading-relaxed">{activeInfo.note}</p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-white/[0.07] flex items-center justify-between text-xs">
                        <span className="text-[#FFCF94]">0 blocking faults</span>
                        <span className="text-white/45">KiCad + CSV</span>
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'parts' ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-white/[0.07] bg-white/[0.02] text-[11px] text-white/50 uppercase">
                          <th className="py-3.5 px-6 font-normal">Component</th>
                          <th className="py-3.5 px-4 font-normal">Role</th>
                          <th className="py-3.5 px-4 font-normal">Cheapest Store</th>
                          <th className="py-3.5 px-4 font-normal">Runner-up</th>
                          <th className="py-3.5 px-6 font-normal text-right">Estimate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {[
                          ['ESP32 DevKit V1', 'Controller', 'Temu', 'AliExpress · 4.58 JD', '4.18 JD'],
                          ['TB6612FNG Dual H-Bridge', 'Motor Driver', 'Temu', 'MikroElectron · 3.30 JD', '2.15 JD'],
                          ['HC-SR04 Ultrasonic Sensor', 'Rangefinder', 'MikroElectron', 'Waslleh · 1.85 JD', '1.65 JD'],
                          ['LM2596S 5V 3A Buck', 'Regulator', 'Temu', 'Ghanim Jo · 2.10 JD', '1.23 JD'],
                          ['2S 7.4V 2200mAh LiPo', 'Battery Pack', 'Waslleh', 'Amazon · 12.80 JD', '10.60 JD'],
                        ].map(([part, role, store, runner, price]) => (
                          <tr key={part} className="hover:bg-white/[0.02]">
                            <td className="py-4 px-6 text-white font-medium">{part}</td>
                            <td className="py-4 px-4 text-white/70">{role}</td>
                            <td className="py-4 px-4 text-white/90">{store}</td>
                            <td className="py-4 px-4 text-white/45">{runner}</td>
                            <td className="py-4 px-6 text-right text-[#FFCF94] tabular-nums">{price}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                {activeTab === 'code' ? (
                  <div className="bg-[#1b0810]">
                    <div className="flex items-center justify-between px-6 py-3 border-b border-white/[0.07]">
                      <div className="flex items-center gap-2">
                        {(['python', 'cpp'] as const).map((l) => (
                          <button
                            key={l}
                            type="button"
                            onClick={() => setCodeLang(l)}
                            className={cn(
                              'px-3 py-1 rounded text-xs transition-colors cursor-pointer',
                              codeLang === l
                                ? 'bg-[#FFCF94] text-[#18070e] font-medium'
                                : 'text-white/65 hover:text-white',
                            )}
                          >
                            {l === 'python' ? 'MicroPython' : 'C++ (Arduino)'}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => void copySampleCode()}
                        className="inline-flex items-center gap-1.5 text-xs text-white/65 hover:text-white cursor-pointer"
                      >
                        {copiedCode ? <Check className="size-3.5 text-[#FFCF94]" /> : <Copy className="size-3.5" />}
                        {copiedCode ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <div className="p-6 text-xs leading-[1.75] overflow-x-auto">
                      {CODE_SAMPLES[codeLang].map((line, i) => (
                        <div key={i} className="flex">
                          <span className="w-7 shrink-0 text-right pr-4 text-white/35 select-none tabular-nums">
                            {i + 1}
                          </span>
                          <span
                            className={
                              line.type === 'comment'
                                ? 'text-white/45'
                                : line.text.includes('from ') ||
                                    line.text.includes('import ') ||
                                    line.text.includes('while ') ||
                                    line.text.includes('if ') ||
                                    line.text.includes('else:') ||
                                    line.text.includes('void ') ||
                                    line.text.includes('constexpr') ||
                                    line.text.includes('#include')
                                  ? 'text-[#FFCF94]'
                                  : 'text-white/90'
                            }
                          >
                            {line.text || ' '}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {activeTab === 'mechanical' ? (
                  <div className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.07]">
                    <div className="bg-drafting-grid p-4 flex flex-col items-center justify-center">
                      <Mini3DChassisCanvas material={printMat} />
                    </div>
                    <div className="p-6 sm:p-8 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between">
                          <p className="text-xs text-[#FFCF94]">patio-scout-chassis.stl</p>
                          <span className="text-xs text-white/45">35% infill</span>
                        </div>
                        <p className="mt-1.5 text-sm text-white font-medium">160 × 110 × 5 mm ribbed deck</p>
                        <p className="mt-1 text-xs text-white/65">Choose filament to compare shop pricing:</p>

                        <div className="mt-4 flex items-center gap-2">
                          {(['PLA', 'PETG', 'TPU'] as const).map((mat) => (
                            <button
                              key={mat}
                              type="button"
                              onClick={() => setPrintMat(mat)}
                              className={cn(
                                'px-3 py-1.5 rounded text-xs transition-colors cursor-pointer border',
                                printMat === mat
                                  ? 'border-[#FFCF94] bg-[#FFCF94] text-[#18070e] font-medium'
                                  : 'border-white/15 bg-[#18070e] text-white/70 hover:text-white',
                              )}
                            >
                              {mat}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-6 pt-4 border-t border-white/[0.07] flex items-center justify-between text-xs tabular-nums">
                        <span className="text-white/65">
                          {printMat === 'PLA'
                            ? '30.7 g · 0.070 JD/g'
                            : printMat === 'PETG'
                              ? '31.4 g · 0.120 JD/g'
                              : '30.0 g · 0.200 JD/g'}
                        </span>
                        <span className="text-base font-medium text-[#FFCF94]">
                          {printMat === 'PLA' ? '2.15 JD' : printMat === 'PETG' ? '4.27 JD' : '8.00 JD'}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Console Footer */}
              <div className="border-t border-white/[0.07] bg-white/[0.02] px-5 py-3 flex items-center justify-between">
                <span className="text-xs text-white/45">
                  Derived from one validated specification
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate(`/projects/${DEMO_PROJECT_ID}`)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#FFCF94] hover:text-white transition-colors cursor-pointer"
                >
                  {c.openFull}
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Robot archetype library */}
        <section id="archetypes" className="bg-[#18070e]">
          <div className="mx-auto max-w-5xl px-6 py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs uppercase tracking-widest text-[#FFCF94]">
                  {lang === 'ar' ? 'مكتبة الأنواع' : 'Archetype library'}
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                  {lang === 'ar'
                    ? 'من سومو الحلبة إلى روبوت المزرعة الميداني.'
                    : 'From the sumo ring to the field rover.'}
                </h2>
                <p className={cn('mt-2 text-sm leading-relaxed', lang === 'ar' ? 'text-white/85' : 'text-white/60')}>
                  {lang === 'ar'
                    ? 'كل نوع يحمل قائمة أدوار قطع خاصة، وميزانية دنيا مقترحة، وحدود أداء واضحة. اختر نوعاً وسيختار المخطط القطع المناسبة لميزانيتك.'
                    : 'Every archetype carries its own part-role graph, recommended budget floor, and clear performance envelope. Pick one and the planner matches parts to your budget — not simply the cheapest.'}
                </p>
              </div>
              <div className="font-mono text-xs text-white/45 tabular-nums">
                {ROBOT_BLUEPRINTS.length} {lang === 'ar' ? 'نوعاً' : 'archetypes'}
              </div>
            </div>

            <div className="mt-8 grid gap-px bg-white/[0.07] border border-white/[0.07] sm:grid-cols-2 lg:grid-cols-3">
              {ROBOT_BLUEPRINTS.map((robot) => (
                <button
                  key={robot.value}
                  type="button"
                  onClick={() =>
                    onNavigate(
                      `/projects/new?prompt=${encodeURIComponent(
                        `A ${robot.label} robot. ${robot.purpose} Budget around ${robot.minBudgetJod} JD.`,
                      )}`,
                    )
                  }
                  className="group bg-[#1b0810] p-5 text-left transition-colors hover:bg-[#220b15] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-white group-hover:text-[#FFCF94] transition-colors">
                      {robot.label}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-white/40">
                      {robot.difficulty}
                    </span>
                  </div>
                  <p className={cn('mt-1.5 text-xs leading-relaxed line-clamp-2', lang === 'ar' ? 'text-white/80' : 'text-white/50')}>
                    {robot.blurb}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {robot.tags.slice(0, 2).map((tag) => (
                      <span key={tag} className="border border-white/10 px-1.5 py-0.5 font-mono text-[9px] text-white/55">
                        {tag}
                      </span>
                    ))}
                    <span className="ml-auto font-mono text-[10px] text-[#FFCF94] tabular-nums">
                      {robot.minBudgetJod}+ JD
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-10 border border-white/[0.07] bg-[#1b0810] p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-widest text-[#FFCF94]">
                    {lang === 'ar' ? 'سلّم الميزانية' : 'Budget ladder'}
                  </p>
                  <p className={cn('mt-1 text-sm', lang === 'ar' ? 'text-white/85' : 'text-white/60')}>
                    {lang === 'ar'
                      ? 'كل فئة تفتح قطعاً أقوى: متحكم أسرع، حساسات أدق، هيكل أمتن، ومحركات أعلى عزماً.'
                      : 'Each tier unlocks stronger parts: a faster controller, sharper sensors, a tougher frame, and higher-torque drive.'}
                  </p>
                </div>
                <p className="font-mono text-xs text-white/45">
                  {lang === 'ar' ? 'الأسعار بالدينار الأردني' : 'All prices in JOD'}
                </p>
              </div>
              <div className="mt-5 grid gap-px bg-white/[0.07] border border-white/[0.07] sm:grid-cols-4">
                {BUDGET_TIERS.map((tier) => (
                  <div key={tier.value} className="bg-[#18070e] p-4">
                    <p className="flex items-baseline justify-between font-mono text-xs">
                      <span className="text-[#FFCF94]">{tier.label}</span>
                      <span className="text-white/40 tabular-nums">{tier.minJod}+</span>
                    </p>
                    <p className={cn('mt-1.5 text-[11px] leading-snug', lang === 'ar' ? 'text-white/80' : 'text-white/50')}>
                      {tier.blurb}
                    </p>
                    <p className="mt-2 font-mono text-[10px] text-white/35">
                      {tier.unlocks[0]}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3 text-[11px]">
                {[
                  lang === 'ar' ? 'قطعك الخاصة تُخصم من الإجمالي' : 'Owned parts are deducted from the cash total',
                  lang === 'ar' ? 'كل قطعة بأرخص سعر بين متاجرك' : 'Every part priced at the cheapest selected store',
                  lang === 'ar' ? 'خطة ترقية واضحة للفئة التالية' : 'A clear upgrade path to the next tier',
                ].map((line) => (
                  <p key={line} className={cn('flex items-start gap-2', lang === 'ar' ? 'text-white/80' : 'text-white/60')}>
                    <Check className="mt-0.5 size-3.5 shrink-0 text-[#FFCF94]" />
                    {line}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Seamless 3-Step Process on Continuous #18070e Canvas */}
        <section id="process" className="bg-[#18070e]">
          <div className="mx-auto max-w-5xl px-6 py-16">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-10 md:gap-12">
              {c.steps.map((step) => (
                <div key={step.num}>
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-xs text-[#FFCF94] tabular-nums">{step.num}</span>
                    <span className="h-px flex-1 bg-white/[0.08]" />
                  </div>
                  <h2 className="text-base font-semibold text-white">{step.title}</h2>
                  <p className={cn('mt-2 text-sm leading-relaxed', lang === 'ar' ? 'text-white/85' : 'text-white/65')}>
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Seamless Minimal Footer */}
      <footer className="bg-[#18070e]">
        <div className="mx-auto max-w-5xl px-6 py-10">
          <div className="border-t border-white/[0.07] pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Logo />
              <span className={cn('text-xs', lang === 'ar' ? 'text-white/80' : 'text-white/45')}>
                {c.footerTagline}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs text-white/65">
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {c.navWorkspace}
              </button>
              <button
                type="button"
                onClick={() => onNavigate(`/projects/${DEMO_PROJECT_ID}/docs`)}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {c.footerDocs}
              </button>
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
                className="text-white hover:text-[#FFCF94] transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'العربية' : 'English'}
              </button>
              <span className={cn(lang === 'ar' ? 'text-white/80' : 'text-white/45')}>
                {c.footerCopyright}
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
