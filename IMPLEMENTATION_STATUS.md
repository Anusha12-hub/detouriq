# Implementation status

## Production audit · 28 December 2026

See [production evidence and release gates](FINAL_PRODUCTION_REPORT.md). Hosted sessions, saves and five coordinate-based direct drives passed. Name search failed and Overpass supplied no usable stops. The frontend now rejects incomplete share links locally before sending a request. Six unit tests and 17 local Playwright cases passed, with four browser cases skipped. The hosted /shared retest on the new Vercel bundle made zero shared API requests and recovered to the planner.

## Vercel import fix · 28 December 2026

The static frontend/vercel.json lists the Render /api/v1 proxy before the SPA fallback and retains the security headers. The official schema accepted this file and rejected a missing destination. Local checks passed for TypeScript, Vite, three unit tests, the production Chrome smoke test and Playwright against an isolated H2 backend. Playwright recorded no failures. Optional live-provider tests were not enabled. An isolated ESLint check covered 23 files because the project has no lint script. Maven reported 33 passed and one skipped.

Hosted Render returned health UP, anonymous me 200 and journeys 401. CORS allowed https://detouriq.vercel.app and rejected an unrelated origin. Vercel import, the assigned production domain and session persistence through the hosted rewrite still need verification.

## GHCR release pipeline · 28 December 2026

Main pushes and manual main runs call the existing checks, build an AMD64 image, smoke-test it against a temporary TLS database, then publish and verify it by digest on a fresh runner. Check the Actions summary for the actual digest. Local Maven verify passed 33 tests with one opt-in skip. Three frontend tests, the Vite build and browser production smoke passed. The local 512 MiB prod container started in 8.221 seconds and sampled 212.9 MiB. Health returned 200, anonymous private access returned 401 and V1–V4 succeeded. Render health still requires hosted verification. The previous Git-backed Blueprint is retained for reference.

## Maven Central rate limiting · 27 December 2026

An independent AMD64 Docker build with an empty Maven repository resolved Spring Boot 3.5.7 and completed verify on Java 21. A repeat build reused both Maven layers. The Docker test run passed 33 tests with one opt-in skip. Local Maven verify with LIVE_SMOKE enabled passed all 34 tests. The frontend production build passed. Simulated 429s exercised the bounded 15/45/90 second retry schedule and mirror selection. Google mirror validation passed independently, and its parent POM SHA-256 matched Central and the cached copy. The actual cold build did not encounter a 429.

The rebuilt prod image started in 6.256 seconds at a 512 MiB limit. Health returned UP, private access returned 401, and Flyway applied V1–V4 on an isolated TLS PostGIS instance. Neon was not used for this build test. A Render redeploy is still required to verify the hosted build.

## Neon read-only verification · 27 December 2026

Revision 9ae479d connected to Neon using a verified TLS JDBC connection. The direct JDBC probe confirmed read-only mode, PostGIS availability and schema usage and creation privileges. The standalone production image passed health (200 UP) and private access (401 without sign-in) on port 10000 at a 512 MiB limit with Flyway disabled and read-only connections for the probe. No application relations or Flyway history were present before or after testing. The first normal production startup must run migrations. The hosted Render runtime remains unverified.

## Production preflight follow-up

The production initializer now validates settings before Flyway can obtain a connection. The launcher explicitly diagnoses DB_USERNAME without DB_USER. The isolated production image passed health on port 10000 and rejected anonymous access to private journeys (401). PostgreSQL TLS 1.3 and migrations V1–V4 were verified against a disposable local PostGIS database under a 512 MiB container limit. Maven verify ran 34 tests, with 33 passing and one optional live test skipped. Both negative configuration probes exited 1. The reported silent Render exit 128 remains unconfirmed.

## Render startup investigation · 27 December 2026

Both the original and revised standalone AMD64 images returned HTTP 200 on port 10000 at a 512 MiB limit with the prod profile and an isolated TLS PostGIS database. Java and container startup markers now distinguish the two stages. A missing DB_URL produced a named error and exit 1. Maven verify passed with 32 tests and one optional skip. Frontend build passed. Render exit 128 was not reproduced. See [evidence and next checks](RENDER_STARTUP.md).

## Landing page · 27 December 2026

The search form now stays in the hero's normal flow with a centered 1100 px maximum width. Chrome checked the rebuilt Compose frontend at 360, 390, 768, 1024, 1280, 1440 and 1920 px. All fields and the submit button measured 48 px high. Bottom clearance ranged from 28 to 64 px. Five Playwright checks passed including demo journeys, location lookup and map selection. Two opt-in live journeys were skipped. Vite production build and three unit tests passed. Maven passed 32 tests with one live test skipped. [Desktop](docs/home-1440.png) · [Full mobile page](docs/hero-390.png)

## Deployment preparation · 27 December 2026

All 20 Playwright tests passed on the rebuilt local stack with live smoke tests and the disposable moderator fixture enabled. A first run exposed a stale journey revision between replan and skip. Controls now wait for the refreshed record. Tests covered registration, login, location resolution, live Chennai–Pondicherry and London–Oxford drives with eight candidates each, weather, constrained planning, simulated Tirupati lifecycle, rule-based companion, expenses, community moderation, private ownership, PDF and link creation and revocation. Layout checks covered 360, 390, 768, 1024, 1280, 1440 and 1920 pixels.

See [deployment guide](DEPLOYMENT_GUIDE.md) for current settings. The production profile requires the verified PostgreSQL JDBC format, credentials, operator identification and an HTTPS frontend origin. Secure session cookies and a Vercel same-origin API rewrite preserve authentication. Simulation defaults off in the production client and server. Local Compose retains the demo.

Local checks passed for Maven verify with LIVE_SMOKE enabled (33 tests including the live Java route and production policy checks), three Vitest tests, TypeScript and Vite, the production SPA smoke test and both Compose image builds. The production smoke test uses a stub account response. The Docker API reported UP. PostgreSQL reported migrations V1–V4 successful, PostGIS 3.5.2 and places_geo present. The production bundle and Git index were checked for local secret values and common token patterns. There was no earlier Git history.

Release limits include single-process sessions and throttling, third-party capacity, and missing group editing, generative AI and image storage. No hosted GitHub Actions run, Render deployment, Neon TLS handshake or Vercel cookie round-trip has been verified. The YAML files parsed locally. Older notes below describe prior builds.

Docker Desktop verified 27 December 2026. Use http://localhost:5173 for Compose. The [earlier audit](VERIFICATION_REPORT.md) describes the separate Windows profile on 5174. Production acceptance remains open.

## UI refinement · 27 December 2026

[UI report, screenshots and sample itinerary](UI_REFINEMENT_REPORT.md). Compose rebuilt and verified on port 5173 with additive V4 for favourites and revocable public summaries. Planner and passport now show timezone-aware metrics and downloadable PDFs. The rule-based companion supports additional bounded live discovery. Final checks passed in two Playwright groups (13 + 7), three frontend unit tests and 30 Maven tests with one optional skip. Seven viewport widths checked. Device sharing, external access to local links and detailed place metadata remain limited. The latest report supersedes older export and sharing notes.

## Location audit · 27 December 2026

[Final audit and evidence](FINAL_AUDIT_REPORT.md) supersedes the initial startup snapshot below. The app on http://localhost:5173 now defaults to live search. Use the explicit demo control for the fixed South India simulation. Name lookup returns up to eight geographic matches. A map, decimal coordinates and optional foreground GPS can supply either endpoint. The adapter includes a 1 km road snap guard, bounded segmented POI search and indexed approved community place lookup.

The final live-enabled Maven run passed 31 tests. Three Vitest/RTL tests passed. Chrome passed 17 checks including two full live travel workflows and all six viewport widths, plus an additional stop reordering test. Paris–Lyon passed the long-drive API smoke test. Original trip count was checked after Docker restart.

## Initial Docker Desktop verification · 27 December 2026

- Compose v5.8.1 validated quietly. The ignored root .env supplies DB_PASSWORD to both services. No JWT or frontend secret required. Preserve this file alongside the database volume.
- Docker Engine 29.10.2 ran `docker compose up --build -d`. All three services started. PostgreSQL was healthy, PostGIS reported 3.5 and Flyway history confirmed V1, V2 and V3 succeeded.
- The internal Spring health endpoint returned UP. nginx served / and /plan as HTML and /api/v1/me and /api/v1/places as JSON, all HTTP 200.
- Host and container frontend builds passed. Both Maven runs passed seven tests and skipped the opt-in live provider test. Chrome passed the Docker simulation test for the map, manual edits, limits, rule assistant and JSON export. The entire previous suite and live providers were not rerun under Docker.

| Capability | Status | Evidence or next action |
|---|---|---|
| React/TypeScript production build | Verified | npm run build with Vite 7.3.8 |
| Java executable | Verified | Maven verify passed all 31 tests with LIVE_SMOKE enabled. |
| HTTP API | Verified | PostgreSQL-backed Spring Boot on 8098. Health UP, Swagger and schema 200. |
| H2 and Flyway | Verified | Fresh file database migrated V1 and V3 |
| PostgreSQL | Verified | Native PostgreSQL 16.16, Flyway V1 and V3, Playwright with real persistence. |
| PostGIS | Verified in Compose | Spring applied V2 on PostgreSQL with PostGIS 3.5. Standalone Windows PostgreSQL still uses common migrations only. |
| Live driving | Verified | Geocoding, route geometry, eight POIs, matrix, route comparison, weather and map tiles. See audit report for figures. |
| Simulation and optimization | Verified | Ordered search, matrix costs, score behavior, insufficient budget/time, invalid backtracking and direct route |
| Registration, login, logout and ownership | Verified | Chrome registration, API login/logout, denial of another user's trip and expenses, ordinary user moderation rejection |
| Responsive layout | Verified sample | Seven page states checked at 360, 390, 768, 1024, 1440 and 1920 px. Full demo tested at 390 and 1440 px. |
| Basic passport and INR expenses | Verified | Recorded visits/completions, create and retrieve expense. Simulated trips included in totals |
| Planner interaction | Partial | Map popup, recenter, manual add/remove, locking, reordering, comparison, rule assistant, JSON download and expense CSV passed. Printing and all filter combinations remain unverified. |
| Community moderation | Verified | Temporary local moderator approved and rejected a test submission. Traveller denial and missing coordinate validation passed. |
| Weather | Partial | Browser received a live Open-Meteo forecast. No weather-aware optimization. |
| Rule-based companion | Verified | Food within 60 min response. No generative model. |
| Production shell cache and network warning | Implemented, unverified | No private response caching. Installability, offline trip storage and note sync pending |
| CI, Vercel, Render | Prepared, unverified | No public deployment, provider tier checks or managed accounts. Replace invalid Vercel target before use |
| Refresh JWT, recovery, account deletion, profile, roles dashboard | Not implemented | BCrypt and servlet sessions in use. Current roles managed by operator |
| Reverse trips, transport modes beyond driving, opening window enforcement, adjustable weights, larger-set heuristic | Not implemented | Fixed small-set exact planner only |
| Adaptive weather, golden-hour scheduling, continuous GPS tracking, fuel and EV range planning | Not implemented | Basic facility categories in live query only |
| Community uploads, duplicate detection, reports, ratings, bookmarks, place media | Not implemented | Approved community locations now participate in PostGIS corridor search |
| Expense sharing | Partial | Tested equal/custom travel-party calculator on actual totals. No persisted shares, contributions or settlements. |
| Group workspace, invitations, voting, WebSockets | Not implemented | Single-owner journeys only. |
| Notifications, public links, travel journal, achievements, detailed analytics and administration | Not implemented | Basic private history only |
| Spring AI, RAG, Redis, pgvector, JPA, Testcontainers | Not implemented | JDBC and small in-process cache in use |

## Known issues

- Time, distance and budget limits refer to the current route computation. Replans restart the clock from now and use the last visited stop. They do not reconstruct mileage already driven, enforce cumulative detour minutes or track actual GPS. V3 stores initial budgets on new trips. Legacy snapshots without this value use their current budget.
- Live candidate geometry is approximate until routed. The bounded 61-vertex sampling per section, POI limit and eight-stop shortlist can omit important stops. Accessibility relies on OSM tags. Opening hours, actual fees and road conditions require independent checks. Synthetic lines are schematic.
- Provider access is serialized and has a cooldown with bounded backoff for selected failures. Overpass and matrix outages can reduce results to a direct drive with notices. Cache age is bounded for reuse but the UI shows calculation time. No public load testing.
- Sessions, latest preview and throttles live in one JVM. Multiple tabs can invalidate the preview. Review docs/SECURITY.md before exposing it. Avoid entering personal data.
- Browser tests use Chrome at six viewport sizes, not physical mobile devices. Mobile planning uses a stacked layout. Landing page includes an illustrative feature, how-to and FAQ. Editorial collections, trends and other advanced requested sections remain open.

## Continuation

1. Follow README to run Compose on port 5173. Ports 5174 and 8098 belong to the alternative standalone profile.
2. Verify CI and managed deployment templates. Use a separate database for automated tests.
3. Prioritize authorization hardening, session revocation and account lifecycle. Split iq.Api by domain. Expand existing mocked provider and repeated replan tests. Preserve the simulation as a regression baseline.
4. Work through the remaining rows above, testing each positive and negative flow. See docs/TESTING.md and docs/DEPLOYMENT.md. Keep deployments private until approved.
