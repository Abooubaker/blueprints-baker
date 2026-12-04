<div align="center">

# 🚀 [**OPEN THE LIVE WEBSITE →**](https://albayraq-robotics-studio.onrender.com)

### 👉 **[albayraq-robotics-studio.onrender.com](https://albayraq-robotics-studio.onrender.com)** 👈

[![Open the live app](https://img.shields.io/badge/%E2%96%B6%20OPEN%20THE%20LIVE%20APP-CLICK%20HERE-FF4D00?style=for-the-badge&logo=render&logoColor=white)](https://albayraq-robotics-studio.onrender.com)

<sub>Free-tier hosting may take a few seconds to wake on the first visit.</sub>

</div>

---

# Albayraq Robotics Blueprint Studio

Describe a robot in one sentence and get a complete, budget-aware build:
a bill of materials priced in **Jordanian Dinars (JOD)**, a pin-validated wiring
plan, starter firmware, a parametric 3D-printable chassis, and a cost roll-up.

## What it does

- **19 robot archetypes** — line follower, obstacle avoider, patio/field rover,
  robotic arm, balancing bot, quadcopter, **sumo robot**, **combat/fight robot**,
  maze solver, soccer robot, hexapod, quadruped, underwater ROV, vision tracker,
  delivery robot, fire fighter, solar bot, humanoid, and a custom prototype.
- **Budget-first planning** — choose a ceiling in JOD and the planner allocates
  that budget across the parts that matter for the selected robot type. It does
  not simply pick the cheapest part; it spends headroom on capability.
- **Four budget tiers** — Starter (<75 JD), Maker (75–160 JD), Advanced
  (160–350 JD), and Competition (350+ JD). Higher tiers unlock stronger
  controllers, sensors, drivetrains, armor, and weapon systems.
- **Owned-parts credit** — tick the parts already on your bench. They stay in the
  BOM but are excluded from the cash total, so the plan only asks you to buy
  what you actually need.
- **Cheapest-store pricing** — every part is compared across the stores you
  select and evaluated at the cheapest offer. Curated JOD estimates, with a
  direct lookup link per store.
- **Complete build artifacts** — specification, BOM, electrical schematic,
  firmware bundles, mechanical/STL output, cost report, and documentation.

## Workspace

- **Project lifecycle** — create, edit, duplicate, archive/restore, and delete
  builds; dashboard filters for status, archetype, and sort order.
- **Specification flow** — edit, validate, approve, and version the brief; keep
  a revision history and restore an earlier revision.
- **Validation** — deterministic checks for pin conflicts, missing ground/power,
  driver requirements, logic-level mismatch, power margin, mass/clearance, and
  firmware pin usage.
- **Exports** — printable build guide and a ZIP bundle with the BOM, firmware,
  docs, and guide.
- **Collaboration** — artifact comments/annotations and read-only share links
  with optional expiry and revocation.
- **Freshness** — builds are marked stale with a reason when the budget, parts,
  stores, or spec change, so the plan can be regenerated deliberately.

## API and operations

- `GET /health` and `GET /metrics` for monitoring.
- Project, specification, revision, share, comment, export, and
  `POST /api/v1/projects/:id/refresh-prices` endpoints.
- Security headers, request logging, and rate limiting on the API.
- JSON persistence via `DATA_FILE` (default `.data/state.json`).
- CI runs TypeScript lint, production build, and `npm audit`; `render.yaml`
  deploys the app as a single Node service.

See [ROADMAP.md](ROADMAP.md) for deferred platform-scale work.

## Budget model

| Tier | Ceiling | Part target | Typical unlocks |
| --- | --- | --- | --- |
| Starter | < 75 JD | Entry | Reliable controller, proven sensors, printed chassis |
| Maker | 75–160 JD | Balanced | ESP32/STM32, encoder feedback, radio telemetry |
| Advanced | 160–350 JD | Performance | Camera/LiDAR, metal chassis/armor, high-torque servos |
| Competition | 350+ JD | Competition | Edge AI, brushless drive/weapons, redundant power |

The chassis print is reserved from the same ceiling before parts are planned, so
the projected total stays inside the budget whenever the selected archetype can
be built at that level. If the ceiling is below the archetype's recommended
floor, the report says so instead of silently overshooting.

## Run locally

**Prerequisites:** Node.js 20+

```bash
npm install --legacy-peer-deps
npm run dev
```

The Express API and Vite frontend start together. Set `GEMINI_API_KEY` in
`.env.local` to enable AI-assisted specification text; the deterministic planner
works without it.

Useful scripts:

```bash
npm run lint     # TypeScript check
npm run build    # production build
npm run start    # run the built server
```

## Stack

React + Vite + TypeScript on the frontend, Express on the server, with a
deterministic robotics catalog and budget planner in `server.ts` and
`src/lib/robotics.ts`.
