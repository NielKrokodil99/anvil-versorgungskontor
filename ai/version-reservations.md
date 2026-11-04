# Version reservations

Coordinate release numbers here before preparing package versions or tags. Fetch remote branches before integrating concurrent features; an unpublished local branch is not visible to other contributors. Reservations do not imply that a release is ready or published.

| Version | Feature branch | Scope | Status |
| --- | --- | --- | --- |
| 0.5.0 | `release/v0.5.0` | 3D viewer | PR #12 merged into main at `bd04313`; not yet integrated into dev |
| 0.6.0 | `feature/forum-tickets` | Discord forum tickets, status tags, requester mentions and support actions | PR #11 prepared for main on `a5d7de7`; version 0.6.0; final-head CI pending |
| 0.7.0 | `feature/interactive-map` | Interactive world map with filters | PR #13 updated with main at `3f974f5` (0.6.0); owner authorized merging into main |

Latest verified published release at reservation time: `v0.4.1`. The owner reassigned `0.5.0` from forum tickets to the completed 3D viewer and moved forum tickets to `0.6.0`. The viewer and map branches are now published as PRs #12 and #13. Do not reuse their branches, overwrite their changes, or assign their release numbers by inference. Fetch and integrate the viewer release before preparing the forum release; update this record when releases are published or the owner changes a reservation.

**Current owner instruction (2026-11-04): prepare forum PR #11 for main and version 0.6.0.** Main integration into the feature branch, conflict resolution, version preparation and retargeting are authorized now that viewer PR #12 is merged. The final PR merge, tagging and publication remain on hold until explicitly requested. Dependency PR #14 was separately authorized and merged into `main` at `9bb64c4`.
