# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Baby Tracker is a PWA for one household to log a baby's feedings, solids and diaper changes. It is live at https://baby.brownserv.org and holds real family data.

`frontend/` (React SPA) and `infra/` (AWS CDK app plus Lambda handlers) are independent npm projects. There is no root `package.json`, so run commands from inside each one.

## AWS profile

Every AWS and CDK command must use the `superchair` profile (`us-east-1`). The default profile is a different account, and the stack does not pin `env`, so nothing stops a deploy to the wrong one. Use `AWS_PROFILE=superchair npx cdk ...` or `aws --profile superchair ...`.

## Commands

Frontend (`cd frontend`):

```bash
npm run dev      # needs .env.local with VITE_API_URL pointing at a deployed API (see .env.local.example)
npm run build    # tsc -b && vite build
npm run lint     # oxlint
```

Infra (`cd infra`):

```bash
npx tsc --noEmit                    # type-check
npm test                            # jest
npx jest test/infra.test.ts         # one file
npx jest -t "name of test"          # one test by name
AWS_PROFILE=superchair npx cdk diff
```

`npm test` covers only the solids, exposures, milestones and photo handlers, with DynamoDB and S3 mocked, plus the table and photo bucket settings; `test/infra.test.ts` is an empty placeholder. The frontend has no test runner.

There is no local backend: `npm run dev` talks to the deployed API, so events logged locally are written to the production table.

Deploying covers both halves. CDK uploads whatever is in `frontend/dist`, so build the frontend first or a stale bundle ships:

```bash
cd frontend && npm run build && cd ../infra && AWS_PROFILE=superchair npx cdk deploy
```

## Architecture

**Request path:** SPA → API Gateway HTTP API → Lambda authorizer → one Lambda per route → DynamoDB. `infra/lib/infra-stack.ts` wires together the pieces in the other `infra/lib/` files. Adding an endpoint means a handler at `infra/lambda/<name>/index.ts`, an entry in `lib/lambdas.ts` (the name must match the directory) and a route in `lib/api.ts`.

**Runtime config:** the API URL is not baked into the frontend build. CDK writes `/config.json` at deploy time, and `ConfigGate` in `App.tsx` loads it before anything else renders. `VITE_API_URL` is the fallback when that file is missing.

**API contract:** types are maintained by hand on both sides, in `infra/lambda/shared/types.ts` (Zod schemas, source of truth) and `frontend/src/api/types.ts`. Change them together. The allergen list is also duplicated there. A new event type also touches `EVENT_META` in `frontend/src/utils/eventMeta.ts` and the reminder logic in `lambda/reminderCheck`.

**Auth:** Auth0 handles login, and the authorizer verifies the access token through JWKS. The email allowlist is an Auth0 Login Action that exists only in the Auth0 dashboard, not in this repo.

- `createdBy` comes from the client-supplied `X-Caregiver-Name` header (percent-encoded). It is for attribution only; never use it for access control.
- That header is also one of the authorizer's identity sources, so API Gateway rejects requests without it as 401, even with a valid token.
- `api/client.ts` cannot use React hooks, so `AuthContext` pushes the token getter and caregiver name into the `api/authToken.ts` and `api/caregiverName.ts` modules. On a 401, the client dispatches a window event that `AuthContext` handles by logging out.

**Single-table DynamoDB:** item shapes are documented in `infra/lib/table.ts`. There is one hard-coded baby (`BABY_ID = "default"`).

- An event's `startTime` is part of its sort key. Update and delete therefore need the original `startTime` as well as the id, and changing the time (`newStartTime`) is a transactional delete and put.
- Range queries compare `startTime` as a string, so it must always be UTC in `Date.toISOString()` format. The API only checks that it is non-empty.
- Listing by type uses `GSI1`; listing everything uses the main table.
- `GET /exposures` counts allergen exposures by reading every solids event, with no date limit.
- `GET /events` silently clamps to 90 days and 1000 items, and defaults to the last 30 days. Pass `limit` when only the latest event is needed, as the dashboard does.

**Milestones:** these are not events. Each reached milestone is one item keyed by its id, so it can only be reached once, and it holds a `yyyy-mm-dd` calendar date rather than a UTC timestamp.

- The ids are in `infra/lambda/shared/types.ts` and `frontend/src/api/types.ts`; labels, groups and typical ages are in `frontend/src/utils/milestones.ts`. Never rename an id that has shipped, because it is stored in the table.
- The feature only celebrates. Never show a milestone as late or overdue.

**Photos:** optional, up to 6 per milestone. The files are in a private S3 bucket (`infra/lib/photos.ts`), and the milestone item holds only their ids. Key shapes are in `infra/lambda/shared/photos.ts`.

- The browser resizes each photo, uploads it to `pending/` through a link from `POST /photo-uploads`, then sends its id in `PUT /milestones/{id}`, which copies it under the milestone. A lifecycle rule empties `pending/` after a day.
- `PUT` takes `addPhotoIds` and `removePhotoIds`, never the full list, so that saving from a stale page can't delete someone else's photo.
- Deleting is immediate and permanent, and only resized copies are kept. See `docs/adr/0001-photos-are-scrapbook-copies.md`.
- View links expire after an hour, so don't store them or cache them in the service worker.

**Reminders:** EventBridge runs `reminderCheck` every 15 minutes. It dedupes by storing the `startTime` of the event it last notified about in `lastNotifiedAt` on the config item. Push endpoints are restricted by `isAllowedPushEndpoint` to prevent SSRF, checked both when subscribing and before sending. VAPID keys live in Secrets Manager and are created by `infra/scripts/setup-secrets.mjs`; re-running it breaks existing subscriptions.

**Bundle splitting:** pages are lazy-loaded, and `DailyActivityChart` is lazy-loaded separately within the dashboard, to keep Recharts out of the initial bundle. Don't import Recharts from eagerly loaded code.

## Further reading

- `infra/README.md`: first-time setup, deployment and secrets bootstrap.
- `SECURITY_REVIEW.md`: known issues and deliberate trade-offs. Check it before reporting or "fixing" something, and mark items there when they are addressed.

## Agent skills

### Issue tracker

Specs and tickets are GitHub issues on `superchair/baby-tracker`, managed with the `gh` CLI. The repo is public, so keep family data and secrets out of them. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
