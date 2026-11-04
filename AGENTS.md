# Agent guidance

Read [ai/README.md](ai/README.md) and [ai/handoff.md](ai/handoff.md) before working in this repository. Follow any additional environment-provided instructions, including the RTK command wrapper when configured.

Follow the [branching workflow](ai/README.md#branching-workflow): general development on `dev`, each additional feature on its own `feature/<feature-name>` branch from `dev`, then merge through `dev` into stable `main`.

Application sources live in `apps/web/`; project documentation lives in `docs/`. Edit authored UI sources and regenerate their tracked outputs. Commit at focused milestones and record validation honestly. Current deployment paths are Workers/D1 and Node/Docker with SQLite or optional PostgreSQL. Both use Better Auth Discord sessions and fresh guild-role authorization. Keep live rollout and test limitations explicit; never invent guild IDs, roles, credentials, or deployment results.
