# My Gymnastics Skills

A personal sign-off tracker for the NGA Men's program, Levels 1N–10N. Based on the NGA Men's Technical Handbook (Aug 2026) and draft judging worksheets built from it. **Not an official NGA form.**

## Run in Docker

```sh
docker compose up --build -d
```

Open **http://localhost:8080**. To stop: `docker compose down`. The port is bound to localhost only; to open the app on another device on your network, change `127.0.0.1:8080:8080` in `compose.yaml` to `8080:8080` and use your computer's LAN address. Only do this on a trusted network.

The Docker deployment includes the web app, API, and PostgreSQL database. Account-backed
family profiles and signed progress are stored in PostgreSQL; the Compose volume keeps
the database when containers are rebuilt. Guest profiles remain local to the browser
and are clearly marked **Local only**. Use **Back up** and **Restore** only for guest
profiles; signed-in profiles use the account API and are not stored in the browser's
service-worker cache.

## Skill statuses and coach mode

Each skill is Not started, Learning, Practicing, or Competing. Prescribed vaults
have a separate status for each level where they count; other skills share one
status across levels. Not started is represented by no saved status entry.

For a guest profile, anyone can set Learning or Practicing. Approving a skill for
competition, editing its approval, or moving it away from Competing requires local
coach mode. Set a 4–12 digit coach PIN, then sign in for a fixed 15-minute session.
The PIN is **a speed bump, not real security** for guest profiles: browser data and
backups can be edited.

For an account-backed profile, signed progress is controlled by the API. Adult
approval uses the account signing PIN. Competitive child sessions can change
unsigned stages between Learning and Practicing, but cannot approve or change
Competing sign-offs, edit legacy progress, manage profiles, or
access sibling data. They can read shared notes and log their own Competitive
practice through the separate practice-session API.

## Groups and practice

- Categories have a Rec or Competitive type. Groups inherit that type; there is
  no independent group-mode setting. Existing mixed categories are split during
  migration without changing group IDs or invitation targets.
- Joining a group never changes a gymnast's program. A guardian must approve
  Competitive activation with a signing PIN. The requesting adult can withdraw
  their pending activation request; a withdrawn request cannot be approved.
- Group Work previews let coaches deselect absent gymnasts before applying
  unsigned stage changes. Sign-offs and legacy progress remain protected.
- Competitive practice sessions record a calendar date and the actual skills
  practiced. Gymnasts, guardians and linked coaches can log individual practice;
  coaches can preview and log practice for selected group members.
- Practice logging does not alter assessed stages, approvals, notes or program
  mode. Repeat submissions use a recorder-scoped submission ID. Separate
  practices on the same date are allowed.
- Practice history is retained when activity ages out or its source group is
  deleted. Sessions are append-only in this release: correction permissions
  must be agreed before editing another person's record is enabled.

Child View's **My skills** shows activity from the last 30 days plus active
group focus skills. Apparatus rows expand in place; skill and note links reveal
and focus the exact destination, including level-specific vault progress.
**Notifications**, **Celebrations**, and **Practice** have separate child-scoped
pages with browser Back/refresh support. Older practice remains in history.

Practice dates are currently validated against the server's UTC calendar date;
timestamps are stored separately. A future local-timezone policy should be
introduced explicitly rather than converting stored practice dates.

Only a SHA-256 hash of `nga-tracker:` followed by the PIN is saved, never the PIN.
Browsers without `crypto.subtle` use a simple string hash prefixed with `d`.
That fallback is deliberately weak. HTTPS or localhost is recommended for
SHA-256 support. Coach mode is not saved in backups.

Event levels are calculated from the skill checklists. The overall **Competing
level** selector only supplies a focus level when no checklist is complete.
Practicing levels are not age-limited. Competing levels are capped using the
gymnast's completed age on the first meet date, or today if no meet is entered.
No birthday means age eligibility is not checked.

The local storage key is `gym-signoff-v1`. On first load, old per-level sign-offs
are migrated automatically, including data under the previous
`nga-mens-skills-v1` key. Legacy marks and the old key are retained; new changes
update only the new status model. Old JSON backups can also be restored.
Account-backed profiles sync through the API. Authenticated API responses are
network-only in the service worker; private account data is not available offline.

## Run without Docker

```sh
npm ci
npm run dev
```

Open the address Vite prints (usually `http://localhost:5173`). The Vite server
proxies `/v1` to `http://localhost:3001`; start the API and PostgreSQL separately
when developing the account-backed flow. Guest browser storage is specific to the
URL, so `localhost:5173` and `localhost:8080` do not share guest sign-offs.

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

The production image serves the web client; the API requires PostgreSQL and runs
its migrations when `AUTO_MIGRATE` is enabled. Configure database credentials,
session settings, allowed web origins, and secure cookies through the API
environment. Guest browser storage remains origin-specific; account-backed data
is not rolled back by changing the web image.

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
