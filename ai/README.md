# Agent working context

Read [project architecture](../docs/architecture.md), [development](../docs/development.md), and [handoff](handoff.md) before changing code. This directory holds durable, reviewable project context, not credentials, private conversation transcripts, or unverified claims.

- Follow the user's environment instructions, including `/home/vibeshibe/.codex/RTK.md` when present. That path is machine-local, not a dependency for other contributors.
- Inspect Git status first; preserve unrelated work. Commit at logical milestones as requested by the owner.
- Use authored `apps/web/ui/` sources and regenerate. Do not modify generated assets, imported planner data, or vendor code as a shortcut.
- Keep current capabilities separate from roadmap proposals. The dual-runtime implementation is present; database normalization and cross-provider import are future work.
- Run checks appropriate to the change. Record exact commands, meaningful outcomes, and incomplete verification in the handoff.
- Keep credentials and runtime data out of Git. The owner authorized implementation of both deployment paths and Discord auth. No live target/credentials were provided; do not infer them or contact community members.
- Update project docs when commands, paths, data contracts, or authentication behavior change.
