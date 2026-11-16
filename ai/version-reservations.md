# Version reservations

Coordinate release numbers here before preparing package versions or tags. Fetch remote branches before integrating concurrent features; an unpublished local branch is not visible to other contributors. Reservations do not imply that a release is ready or published.

| Version | Feature branch | Scope | Status |
| --- | --- | --- | --- |
| 0.5.0 | `release/v0.5.0` | 3D viewer | PR #12 merged into main at `bd04313`; included in the 0.6.0 dev baseline |
| 0.6.0 | `feature/forum-tickets` | Discord forum tickets, status tags, requester mentions and support actions | PR #11 merged at `3f974f5`; v0.6.0 released; CI and GHCR publication passed; `0.6.0` and `latest` verified |
| 0.7.0 | `feature/interactive-map` | Interactive world map | PR #13 merged into main at `0f15e2e`; current integration baseline |
| 0.7.1 | `feature/bot-env-setup` | Environment bot setup and membership retry diagnostics | Main/dev updated at `17a43a3`; v0.7.1 released; manual Docker publication passed; `0.7.1` and `latest` verified; CI skipped by owner request |
| 0.7.2 | `dev` | Membership budget scheduling and shared cooldown | Released at `d6aabf4`; manual publication 41903830833 passed; `0.7.2` and `latest` verified; CI skipped |
| 0.7.3 | `dev` | Forum rejection retry/error preservation and submission wording | Urgent follow-up to live 403/50001; validation and publication in progress |
| 0.7.4 | `feature/preiskontor` → `dev` → `main` | Integrated simulated price book with icons/names and resilient optional CI diagnostics | Owner authorized merge/publication on 2026-11-16; preserves existing v0.7.3 tag |

Latest verified published release at reservation time: `v0.4.1`. The owner reassigned `0.5.0` from forum tickets to the completed 3D viewer and moved forum tickets to `0.6.0`. The viewer and map branches are now published as PRs #12 and #13. Do not reuse their branches, overwrite their changes, or assign their release numbers by inference. Fetch and integrate the viewer release before preparing the forum release; update this record when releases are published or the owner changes a reservation.

**Current owner instruction (2026-11-04): merge forum PR #11 into main and build/publish the updated Docker image.** Completed: PR #11 is merged, v0.6.0 released, and the matching Docker image is published and verified. See the [verification record](../docs/verification.md). That instruction applied to the forum release. The owner subsequently approved using the merged 0.7.0 map as the base for the 0.7.1 setup/retry change, pushing main without CI and publishing the updated image. Dependency PR #14 was separately authorized and merged into `main` at `9bb64c4`.
