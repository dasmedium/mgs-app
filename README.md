# My Gymnastics Skills

A personal sign-off tracker for the NGA Men's program, Levels 1N–10N. Based on the NGA Men's Technical Handbook (Aug 2026) and draft judging worksheets built from it. **Not an official NGA form.**

## Run in Docker

```sh
docker compose up --build -d
```

Open **http://localhost:8080**. To stop: `docker compose down`. The port is bound to localhost only; to open the app on another device on your network, change `127.0.0.1:8080:8080` in `compose.yaml` to `8080:8080` and use your computer's LAN address. Only do this on a trusted network.

Data is saved in **your browser's localStorage**, not inside the Docker container. Rebuilding/removing the container does not remove your browser data as long as you keep the same URL and browser profile. Use **Back up** to download JSON before clearing browser data or switching devices; use **Restore** on the other device.

## Run without Docker

```sh
npm ci
npm run dev
```

Open the address Vite prints (usually `http://localhost:5173`). Note that browser storage is specific to the URL, so `localhost:5173` and `localhost:8080` do not share sign-offs. Use Back up/Restore to move them.

## Checks

```sh
npm test
npm run build
npm audit
# Node 20+ and Playwright Chromium required. Run against the local container:
npm run test:browser
```

## Production deployment

This repository builds and scans the image before publishing it to
`ghcr.io/dasmedium/mgs-app` with an immutable source-commit tag. The production
deployment, domain, TLS, and resource decisions live only in `dasmedium/vps-mgmt`.
`deploy/manifest.yaml` mirrors the Docker image labels; CI verifies the two
match. CI cannot access the VPS and cannot deploy it.

The app has no database, server-side sign-offs, workers, migrations, secret
files, or persistent server volumes. `PORT` is the only runtime setting.
Image rollback does not roll back browser localStorage. Export a JSON backup
before moving to a different origin (for example, a new hostname), since
browser storage is origin-specific.

Every successful push to `main` that publishes a new image also proposes a
release PR in `dasmedium/vps-mgmt` through its reusable workflow. The proposal
changes only that app's `image` and `release_ref`; a human reviews and merges
it, and the reconciler then deploys the pinned digest. Pull requests and manual
dispatches build and scan but never propose a release.

Proposal creation uses a fine-grained `VPS_MGMT_RELEASE_TOKEN` repository secret
scoped to `dasmedium/vps-mgmt` (Contents and Pull requests: read/write, 90-day
expiry). The token must not have VPS access or merge privileges. Raise the
reusable workflow pin in `.github/workflows/publish-image.yml` deliberately when
`dasmedium/vps-mgmt`'s `create-release-pr.yml` changes.
