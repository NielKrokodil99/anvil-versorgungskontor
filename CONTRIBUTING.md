# Contributing

Start with [development setup](docs/development.md) and the [architecture](docs/architecture.md).

Use short-lived `feat/`, `fix/`, `docs/`, or `dev/` branches from `main`. Keep commits focused and use Conventional Commit subjects, for example `fix(ui): keep the planner usable on mobile`. Commit at reviewable milestones. Open a pull request with the problem, resulting behavior, validation, and any migration impact.

Before requesting review, run `npm run check`, `npm run build`, and the applicable API/browser checks. Change authored files under `apps/web/ui/`, then regenerate assets with `npm run generate`. Include generated changes in the same commit. Do not hand-edit generated assets or reformat vendor code.

Never commit credentials, personal bot bundles, database files, exports, or browser profiles. Record architectural decisions under `docs/decisions/` and maintain `CHANGELOG.md`. See [releases](docs/releases.md) for versioning.

Repository administrators should require CI and review on `main`, prohibit force pushes, and protect release tags. These remote settings are recommendations; local files do not enforce them.
