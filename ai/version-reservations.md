# Version reservations

Coordinate release numbers here before preparing package versions or tags. Fetch remote branches before integrating concurrent features; an unpublished local branch is not visible to other contributors. Reservations do not imply that a release is ready or published.

| Version | Feature branch | Scope | Status |
| --- | --- | --- | --- |
| 0.5.0 | 3D viewer contributor's branch | 3D viewer | Assigned by the owner on 2026-11-04; contributor preparing release |
| 0.6.0 | `feature/forum-tickets` | Discord forum tickets, status tags, requester mentions and support actions | Reserved by the owner on 2026-11-04; implementation in progress |

Latest verified published release at reservation time: `v0.4.1`. The owner reassigned `0.5.0` from forum tickets to the completed 3D viewer and moved forum tickets to `0.6.0`. Other contributors will publish their branches. Do not reuse their branches, overwrite their changes, or assign their release numbers by inference. Fetch and integrate the viewer release before preparing the forum release; update this record when releases are published or the owner changes a reservation.

**Owner hold (2026-11-04): do not merge branches until the owner explicitly says to.** Finish, validate, document and commit the forum feature on its own branch; do not publish its release while this hold applies. Keep package versions unchanged until integration is authorized and the viewer release is available.
