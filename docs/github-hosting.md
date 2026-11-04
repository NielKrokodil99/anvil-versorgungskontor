# GitHub container publishing and Pages

## Container workflow

The `Verify` workflow builds and smoke-tests the Docker image for pull requests and pushes to `main` / `dev/**` and version tags. Only successful `main` pushes and validated `v*` tags invoke the reusable `Publish container` workflow. Pull requests and development branches never publish packages. Tag validation must agree with the package/lockfile SemVer before publication.

The registry is `ghcr.io/<lowercase-owner>/<lowercase-repository>`, currently `ghcr.io/nielkrokodil99/anvil-versorgungskontor`. Publishing uses GitHub's generated `GITHUB_TOKEN` with job-scoped `packages: write`; no Docker Hub account or long-lived publishing secret is required. Repository/org policy must permit the selected actions and package writes. The workflow links the image to the source repository with OCI metadata, uses pinned action commits, includes build provenance/SBOM, and caches BuildKit layers. [GitHub package publishing](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images)

| Tag | Meaning |
| --- | --- |
| `latest` | Most recently published stable SemVer image; prereleases and main builds never update it |
| `main` | Latest successful main-branch build; mutable, not a numbered release |
| `sha-<full commit SHA>` | Identifies the source commit |
| `0.3.0` or `0.3.0-rc.1` | Example of an explicitly pushed matching `v0.3.0` / `v0.3.0-rc.1` release tag |

`latest` is emitted alongside stable version tags using Docker metadata-action’s `latest=auto` behavior. Tags such as `0.3.0-rc.1` retain their versioned tag without updating `latest`. Use the digest recorded in the Actions job summary for a fixed deployment; GitHub tags and image tags should not be treated as immutable storage. Only `linux/amd64` is built and smoke-tested. ARM64 support is not claimed.

GHCR packages can be private. Check the package visibility and repository Actions access after the first successful publication; public source does not itself guarantee anonymous image pulls. For private packages authenticate Docker to GHCR with an appropriate read-only package credential on the deployment host. Never put that credential in the application image or `.env` committed to Git. [GHCR access](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)

For an existing release published before this policy, or to repair a missing alias, run **Promote stable image** from GitHub Actions on `main` (or `gh workflow run promote-stable.yml --ref main`). It selects GitHub’s latest published non-prerelease, requires a successful tag verification/publication run at the same commit, copies the existing registry manifest to `latest`, and checks that the digest is identical. It does not rebuild the image or move Git/version tags. Run this recovery workflow after the intended stable release has been published.

## Run a published image

Keep the Compose files and configured, ignored `.env` on the host. Set `KONTOR_IMAGE` in `.env` to the desired `ghcr.io/...:tag` or `ghcr.io/...@sha256:...` value. To follow stable releases, use `KONTOR_IMAGE=ghcr.io/nielkrokodil99/anvil-versorgungskontor:latest`. Keep a numbered tag or digest when you want explicit version selection. Pulling and recreating the services is still required; `latest` does not update running containers automatically. Then:

```sh
docker compose pull web
docker compose up --no-build --detach --wait web
```

For the optional bot, use `docker compose --profile bot pull` followed by `docker compose --profile bot up --no-build --detach --wait`. For PostgreSQL, include `-f compose.yaml -f compose.postgres.yaml` on every command. The same application image runs web and bot; the data volumes and runtime secrets remain on the host. Take a database backup before updates and follow the [Docker runbook](deploy-docker.md).

Publishing an image does not restart or deploy any existing application server. No release tag is created by a merge to main.

## Can GitHub Pages use the SQLite instance?

GitHub Pages serves static HTML/CSS/JavaScript. It cannot run this project's Node server, Better Auth endpoints, or writable shared SQLite database. Uploading a SQLite file would serve a downloadable file, potentially exposing private records; it would not create a database service. [GitHub Pages hosting model](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

A Pages frontend could call a separately hosted HTTPS API backed by SQLite. That server would still need persistent storage and uptime. The current app uses same-origin `/api` paths and strict origin checks, so this is not a deploy-only change: it requires configurable API URLs, exact CORS/trusted-origin policy, cookie/CSRF handling, OAuth redirects, and project-subpath asset routing. Third-party cookie behavior also needs browser testing when the frontend and backend are on different sites. Do not loosen the origin policy to `*` to make it work.

The practical complete-app choices remain Docker + SQLite on your host, or Workers + D1. Pages can separately host project documentation or a public catalog/planner-only build. Such a static build would deliberately omit private orders, secrets, sessions, and management actions. No Pages deployment workflow is included for the current full app because it would not be functional there.
