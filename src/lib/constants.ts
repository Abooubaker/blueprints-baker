import { ROBOT_BLUEPRINTS } from '@/src/lib/robotics';
import type { CodeLanguage, PrintMaterial, RobotType, StoreName } from '@/src/types';

export const DEMO_PROJECT_ID = '11111111-1111-4111-8111-111111111111';

export type ModuleSlug = 'components' | 'wiring' | 'programming' | 'mechanical' | 'cost' | 'docs';

export interface ProjectModuleMeta {
  slug: ModuleSlug;
  index: string;
  label: string;
  description: string;
}

export const PROJECT_MODULES: ProjectModuleMeta[] = [
  {
    slug: 'components',
    index: '01',
    label: 'Parts & prices',
    description: 'Budget-matched bill of materials with the cheapest store price for every chosen part.',
  },
  {
    slug: 'wiring',
    index: '02',
    label: 'Schematic',
    description: 'Interactive pin-level wiring diagram, netlist, power rails, and CAD exports.',
  },
  {
    slug: 'programming',
    index: '03',
    label: 'Code',
    description: 'Multi-file firmware bundles derived directly from the validated pin map.',
  },
  {
    slug: 'mechanical',
    index: '04',
    label: '3D & print price',
    description: 'Interactive 3D chassis inspection, STL download, and JOD material cost matrix.',
  },
  {
    slug: 'cost',
    index: '05',
    label: 'Budget',
    description: 'All-JOD cash roll-up, budget headroom, owned-part savings, and upgrade paths.',
  },
  {
    slug: 'docs',
    index: '06',
    label: 'Documentation',
    description: 'Consolidated engineering dossier covering wiring, safety, and mechanical notes.',
  },
];

export const ROBOT_TYPES: Array<{
  value: RobotType;
  label: string;
  blurb: string;
  minBudgetJod: number;
  tags: string[];
  difficulty: string;
}> = ROBOT_BLUEPRINTS.map((blueprint) => ({
  value: blueprint.value,
  label: blueprint.label,
  blurb: blueprint.blurb,
  minBudgetJod: blueprint.minBudgetJod,
  tags: blueprint.tags,
  difficulty: blueprint.difficulty,
}));

export const STORES: Array<{ value: StoreName; label: string; blurb: string }> = [
  { value: 'temu', label: 'Temu', blurb: 'Lowest estimates, longer shipping' },
  { value: 'mikroelectron', label: 'mikroelectron.com', blurb: 'Local electronics distributor' },
  { value: 'waslleh', label: 'waslleh.com', blurb: 'Local robotics & hobby stock' },
  { value: 'amazon', label: 'Amazon', blurb: 'Fast delivery, higher unit cost' },
  { value: 'aliexpress', label: 'AliExpress', blurb: 'Wide module selection' },
  { value: 'ghanimjo', label: 'ghanimjo.com', blurb: 'Regional hardware supplier' },
];

export const CODE_LANGUAGES: Array<{ value: CodeLanguage; label: string; blurb: string }> = [
  { value: 'python', label: 'Python', blurb: 'MicroPython control loop' },
  { value: 'cpp', label: 'C++', blurb: 'Arduino / PlatformIO' },
  { value: 'c', label: 'C', blurb: 'Bare-metal / STM32 HAL' },
  { value: 'stm32_assembly', label: 'STM32 Assembly', blurb: 'Cortex-M startup + loop' },
  { value: 'verilog', label: 'Verilog', blurb: 'RTL scaffold + testbench' },
  { value: 'vhdl', label: 'VHDL', blurb: 'FPGA interface scaffold' },
];

export const CONTROLLER_FAMILIES = [
  'ESP32 DevKit',
  'ESP32-S3',
  'Arduino Uno',
  'Arduino Nano',
  'Raspberry Pi Pico',
  'STM32',
  'Teensy',
  'Raspberry Pi 5',
  'Jetson Orin Nano',
];

export const PRINT_CHART: ReadonlyArray<{
  material: PrintMaterial;
  perGram: number;
  base: number;
  minimum: number;
}> = [
  { material: 'PLA', perGram: 0.07, base: 0.5, minimum: 1.0 },
  { material: 'PETG', perGram: 0.12, base: 0.5, minimum: 1.2 },
  { material: 'ABS', perGram: 0.12, base: 0.5, minimum: 1.0 },
  { material: 'Resin', perGram: 0.3, base: 0.5, minimum: 1.5 },
  { material: 'TPU', perGram: 0.2, base: 2.0, minimum: 1.2 },
];

export const EXAMPLE_PROMPTS = [
  {
    title: 'Sumo challenger',
    text: 'A competition sumo robot with a low steel blade, two high-torque gearmotors, ring-edge sensors, and a 2S LiPo. Budget around 120 JD and I already own an ESP32 DevKit.',
  },
  {
    title: 'Combat robot',
    text: 'An armored fighting robot with a brushless spinner weapon, steel wedge, and a reinforced frame for a university robot-fight event. Budget around 350 JD.',
  },
  {
    title: 'Classroom line follower',
    text: 'A beginner-friendly line-following robot for a school science fair. It should follow a black tape track, stop at obstacles, and run for at least 30 minutes. Budget around 45 JD.',
  },
  {
    title: 'Patio inspection rover',
    text: 'A four-wheel rover that can drive on a concrete patio and stream distance telemetry over Wi-Fi. Budget around 140 JD and I already have a 2S LiPo battery.',
  },
  {
    title: 'Desk robot arm',
    text: 'A small 4-DOF robotic arm that can pick up a ping-pong ball and place it in a cup. I already own an Arduino Uno and SG90 servos. Budget around 80 JD.',
  },
  {
    title: 'Maze-solving micromouse',
    text: 'A micromouse-style maze solver with wall sensors, encoders, an IMU, and flood-fill mapping. Budget around 180 JD.',
  },
];
