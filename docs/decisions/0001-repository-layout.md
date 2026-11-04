# ADR 0001: repository structure

Status: accepted · 2026-11-04

Move the complete `website/` application to `apps/web/`, preserving its internal paths, lockfile, Sites configuration, migrations, vendor sources, and bot packaging. Put shared project documentation in `docs/` and agent context in `ai/`. Root npm scripts provide a consistent entrypoint without adding a second dependency graph.

This makes application boundaries explicit while keeping the existing build runnable. Empty speculative service packages and a workspace-hoisting migration would add maintenance without a present need. A future standalone server or separately released bot can become another app after its contracts are defined.

Consequence: local and external commands that previously used `website/` must use `apps/web/`. Run Sites helpers from the application directory. Git can detect these moves as renames; history is retained.
