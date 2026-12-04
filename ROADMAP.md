# Roadmap

This file records work that is intentionally **not** part of the current
single-service release. The previous backlog issues were closed after shipping
the deterministic studio; the items below are the deferred, platform-scale
scope, kept here so it is not lost.

## Shipped

- 19 robot archetypes (including sumo and combat), JOD-only budget planner,
  owned-parts credit, cheapest-store evaluation.
- Persistent projects with create/edit/duplicate/archive/delete.
- Specification editing, validation, approval and revision restore.
- Deterministic electrical, mechanical and firmware validation.
- BOM, wiring schematic, firmware bundles, printable guide and ZIP export.
- Read-only share links with expiry and revocation.
- Artifact comments/annotations and supplier price refresh with provenance.
- Security headers, rate limiting, request logging, `/health`, `/metrics`, and
  an admin backup endpoint.
- Render single-service deployment (`render.yaml`) and CI lint/build/audit.

## Next (near term)

1. **Automated test suite** — Vitest API tests for the project/spec/build
   lifecycle, plus Playwright smoke tests in CI.
2. **Accessibility pass** — WCAG 2.2 AA audit, keyboard/focus review, and
   screen-reader labels across the wizard, workspace and dashboard.
3. **Performance budget** — route-level code splitting (the spline viewer is the
   largest chunk), bundle-size budget in CI, and a basic load test for build
   generation.
4. **Durable storage** — mount a Render disk or move the JSON store to Postgres
   so projects survive redeploys.
5. **Restore drills** — exercise the backup endpoint and document retention.

## Later (platform scale)

- Accounts: email/password registration, refresh-token sessions, auth UI,
  profile/security settings, project ownership enforcement.
- Auth hardening: login throttling, full authz regression tests, threat model.
- LLM agents: provider adapters (OpenAI-compatible, Ollama), Robot Planner,
  electrical/mechanical/programming/cost agents, structured-output repair.
- Agent platform: run progress/cancel/retry, usage/cost quotas, evaluation
  harness with fixture briefs.
- Catalog admin: component CRUD/admin API and a broader supplier catalog.
- Production observability: tracing, alerting, and security/dependency
  scanning beyond `npm audit`.

## Contributing

Open an issue referencing the roadmap item, keep changes consistent with the
deterministic planner, and run:

```bash
npm run lint
npm run build
```
