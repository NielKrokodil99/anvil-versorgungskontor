# Agent working context

Read [project architecture](../docs/architecture.md), [development](../docs/development.md), and [handoff](handoff.md) before changing code. This directory holds durable, reviewable project context, not credentials, private conversation transcripts, or unverified claims.

- Follow the user's environment instructions, including `/home/vibeshibe/.codex/RTK.md` when present. That path is machine-local, not a dependency for other contributors.
- Inspect Git status first; preserve unrelated work. Commit at logical milestones as requested by the owner.
- Use authored `apps/web/ui/` sources and regenerate. Do not modify generated assets, imported planner data, or vendor code as a shortcut.
- Keep current capabilities separate from roadmap proposals. The dual-runtime implementation is present; database normalization and cross-provider import are future work.
- Run checks appropriate to the change. Record exact commands, meaningful outcomes, and incomplete verification in the handoff.
- Keep credentials and runtime data out of Git. The owner authorized implementation of both deployment paths and Discord auth. No live target/credentials were provided; do not infer them or contact community members.
- Update project docs when commands, paths, data contracts, or authentication behavior change.

## Branching workflow

- Check [version reservations](version-reservations.md) and fetch published feature branches before preparing a release during concurrent development.
- Use `dev` for general development, maintenance, and integration. Keep `main` as the stable branch; do not develop directly on it.
- Start every additional feature in its own `feature/<feature-name>` branch from the current `dev`, for example `feature/order-notifications`. Do not combine unrelated features in one branch or reuse a completed feature branch.
- Merge completed feature branches into `dev` after review and the applicable checks. Integrate and validate changes on `dev`, then merge `dev` into `main` when ready for release.
- General fixes and documentation belong on `dev`; if a separate `fix/` or `docs/` branch is useful, branch from `dev` and merge back into `dev`.
- Continue committing at focused, reviewable milestones. Check the active branch before editing, preserve unrelated work, and never force-push to bypass divergence or branch protections.

Owner-approved exception (2026-11-04): dependency-maintenance PRs and Dependabot updates may target `main` directly. The owner's explicit merge/release hold still applies; opening a PR is not approval to merge or publish.

Owner-approved forum exception (2026-11-04): PR #11 for 0.6.0 must target `main`. Integrating current main into `feature/forum-tickets`, resolving the 0.5.0 conflicts, and preparing the 0.6.0 version are authorized. The final PR merge, release tag and publication still require explicit instruction.

Normal merge flow: `feature/<feature-name>` → `dev` → `main`. This owner-requested policy supersedes earlier notes about developing from or committing directly to `main`. Branch names do not replace validation, review, or the [release process](../docs/releases.md).

Owner-approved setup/retry exception (2026-11-04): integrate the environment-based Discord setup and membership retry fix on the merged 0.7.0 main baseline, push the combined change to main with CI skipped, and build/publish the updated Docker image. Local validation remains required. Use `[skip ci]` for this push and explicitly dispatch the container publication workflow; do not disable normal CI globally.
