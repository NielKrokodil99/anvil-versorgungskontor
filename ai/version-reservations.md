# Version reservations

Coordinate release numbers here before preparing package versions or tags. Fetch remote branches before integrating concurrent features; an unpublished local branch is not visible to other contributors. Reservations do not imply that a release is ready or published.

| Version | Feature branch | Scope | Status |
| --- | --- | --- | --- |
| 0.5.0 | `release/v0.5.0` | 3D viewer | PR #12 merged into main at `bd04313`; not yet integrated into dev |
| 0.6.0 | `feature/forum-tickets` | Discord forum tickets, status tags, requester mentions and support actions | PR #11 published; review findings addressed; local checks passed |
| 0.7.0 | `feature/interactive-map` | Interactive world map | Contributor release PR #13 published; not merged |

Latest verified published release at reservation time: `v0.4.1`. The owner reassigned `0.5.0` from forum tickets to the completed 3D viewer and moved forum tickets to `0.6.0`. The viewer and map branches are now published as PRs #12 and #13. Do not reuse their branches, overwrite their changes, or assign their release numbers by inference. Fetch and integrate the viewer release before preparing the forum release; update this record when releases are published or the owner changes a reservation.

**Owner hold (2026-11-04): forum and other feature PRs remain unmerged until explicitly authorized.** Dependency PR #14 was separately authorized and merged into `main` at `9bb64c4`; that permission does not release the forum feature. Finish, validate, document and commit the forum feature on its own branch; do not publish its release while this hold applies. Keep package versions unchanged until integration is authorized and the viewer release is available.
