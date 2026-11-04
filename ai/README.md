# Agent working context

Read [project architecture](../docs/architecture.md), [development](../docs/development.md), and [handoff](handoff.md) before changing code. This directory holds durable, reviewable project context, not credentials, private conversation transcripts, or unverified claims.

- Follow the user's environment instructions, including `/home/vibeshibe/.codex/RTK.md` when present. That path is machine-local, not a dependency for other contributors.
- Inspect Git status first; preserve unrelated work. Commit at logical milestones as requested by the owner.
- Use authored `apps/web/ui/` sources and regenerate. Do not modify generated assets, imported planner data, or vendor code as a shortcut.
- Keep current capabilities separate from roadmap proposals. SQLite standalone storage and Better Auth are future work.
- Run checks appropriate to the change. Record exact commands, meaningful outcomes, and incomplete verification in the handoff.
- Keep credentials and runtime data out of Git. Do not deploy, change hosted access, or contact community members as part of a local refactor.
- Update project docs when commands, paths, data contracts, or authentication behavior change.
