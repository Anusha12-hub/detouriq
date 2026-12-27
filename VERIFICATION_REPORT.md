# DetourIQ verification report

26 December 2026 · Windows · Local development release

**The application runs locally with PostgreSQL. Public deployment is not ready.** The audit used the original master prompt, project instructions, README, implementation matrix, application source, tests, migrations and infrastructure files. Verification below applies only to the listed scenarios.

## Running services

| Service | Evidence |
|---|---|
| [React frontend](http://127.0.0.1:5174/) | Vite through loopback, Chrome and proxied account request passed |
| [Spring Boot](http://127.0.0.1:8098/actuator/health) | Health returned UP. API base /api/v1 |
| [Swagger](http://127.0.0.1:8098/swagger-ui/index.html) and [OpenAPI](http://127.0.0.1:8098/v3/api-docs) | Both returned 200. Writes require X-Detour set to 1 |
| Native PostgreSQL 16.16 | New workspace-only cluster on 127.0.0.1 port 55432, SCRAM authentication. Flyway applied common V1 and V3. Browser tests exercised persisted data |
| PostGIS 3.7 | Verified separately in experimental in-memory PGlite. All three SQL files applied. A test point returned ST_DWithin true and ST_Distance 0 metres at the same coordinates |
| H2 | Prior file retained. Baseline browser suite and in-memory Java tests passed. Previous H2 accounts and trips have not been imported into PostgreSQL |

No shared demonstration password. Register a new local account. Automated tests generate unique accounts and may leave disposable trips in the test database. The temporary moderator account and its submission were removed. The local database password is random and stored in the ignored .tools directory. Do not publish that directory, database files, private exports or browser test artifacts.

## Tirupati → Bengaluru

Chrome submitted the city names, a 120-minute allowance, ₹1,000 extra budget, up to three 30-minute visits and interests Nature, Heritage and Food. Live results are from the audit session and can change. The provider cache can reuse results for 15 minutes.

| Live OSRM option | Distance | Added time including visits | Stops | Additional driving estimate |
|---|---:|---:|---:|---:|
| Direct | 242.79 km | 0 min | 0 | ₹0 |
| Balanced | 243.60 km | 92 min | 3 | ₹7 |
| Experience | 243.60 km | 92 min | 3 | ₹7 |
| Lowest cost stop | 242.79 km | 30 min | 1 | ₹0 |

Nominatim, OSRM, Overpass, OpenStreetMap tiles and the Open-Meteo daily forecast responded. The shortlist contained eight candidates. Matching objective values can produce identical routes. ₹7 is the rounded estimate for extra kilometres at ₹8/km. The system cannot enforce an all-inclusive ₹1,000 limit when admission, food, parking and tolls are unknown. Zero extra kilometres can result from routing snaps. A named OSM node does not establish that a destination is open, reachable on foot or an attraction of verified quality.

The separate **simulation** has a 250 km trunk, 300-minute direct drive, artificial spurs, synthetic allowances and schematic lines. The automated lifecycle uses this simulation with real accounts and database writes. The live tests exercised discovery, comparison, road geometry, map tiles and forecast. They did not drive the route or complete a live trip.

## Verification results

| Domain | Result and boundary |
|---|---|
| Registration and login | Passed browser registration, API logout/login and session isolation. BCrypt and server sessions. No JWT refresh flow, email recovery or account settings |
| Authorization | Anonymous journey access rejected. Cross-account reads of trip and expenses rejected. Traveller moderation forbidden. Missing write header rejected. Stale revision returned 409 |
| Validation | Negative budget and missing coordinates rejected. Java tests cover deadline, time, cost, wheelchair filtering, backtracking and score behavior |
| Search and optimizer | Live and simulated searches passed. Matrix-based ordered enumeration bounded to eight candidates and five stops. Independent tests accepted exactly ₹184 and 40 minutes, rejected ₹183 or 39 minutes. No adjustable score weights or opening-hours enforcement |
| Map | Recenter, marker popup, changing route, manual add and removal passed. Live tiles loaded separately. Manual reordering, all facility combinations and PDF printing lack end-to-end coverage |
| Saving and active travel | Simulated save, start, mark visited, delay, replan, skip, complete and passport count passed on desktop and mobile. Two successive replans retained one visited stop, a two-stop limit and ₹874 remaining after spending ₹125.50. No live tracking or locked stops |
| Weather | Live daily data rendered. Forecast date follows departure. No automatic reweighting, golden-hour itinerary or safety guarantee |
| Hidden gems | Submitted from browser, pending record hidden from public results. Local moderator approved and rejected it. No uploads, merge workflow or review threads |
| Expenses | Saved and retrieved decimals, CSV content verified. New local split calculator divides ₹125.50 into ₹41.84, ₹41.83 and ₹41.83. Custom split detects ₹1 difference and accepts balanced totals. Shares are transient. No settlement records |
| Assistant | Rule-based question about food within 60 minutes passed. No LLM, RAG or itinerary mutation |
| Passport | Manual visit and completion totals passed. Includes simulations, clearly labelled. No independent location verification, badges or journal |
| Reverse planning, group collaboration, full administration | Missing. No reverse search, invites, WebSocket editing, group votes, user/role management dashboard or admin analytics |
| Export and offline | JSON download and expense CSV passed. No public sharing. Service worker limited to production shell. Offline private trips and synchronization missing |
| Other gaps | Notifications, favourites, user profile, account deletion, multilingual currency support, charge planning, non-driving modes, provider images and destination enrichment absent. See [matrix](IMPLEMENTATION_STATUS.md) |

## UI and browser coverage

[Layout contact sheet](docs/layout-audit.png) covers home, planner, registration, login, community, guest passport and unknown route at 390, 768 and 1440 CSS pixels. Chrome checked page text, theme toggle, document width, image loading and uncaught page exceptions. Desktop and mobile authenticated journeys were exercised separately. These checks do not establish WCAG conformance, physical device support or full keyboard and screen-reader coverage. The mobile planner still stacks the form above the map. No dead links were observed on the paths exercised.

## Fixes made

- Added workspace-local PostgreSQL startup with a generated credential, private loopback binding and a separate runtime JAR copy. The previous running JAR prevented Maven repackaging on Windows.
- Rechecked moderator privileges in the database, rejected absent coordinates, returned 404 for missing moderation targets and prioritized pending submissions.
- Validated request list entries and trip endpoints before routing. Avoided treating a missing matrix distance as free travel. Live replans reuse stored coordinates directly.
- Added a changed-preferences notice and blocked manual stop edits and saving against stale planner settings. Clarified driving-only estimates.
- Separated community sign-in and empty-state messages, improved guest and error screens, focus rings, mobile targets, menu state and dark-mode contrast.
- Added equal and custom split previews and Java/browser regression tests. Replaced an ambiguous text selector with an accessible button selector.
- Added a CI PostGIS startup step, loopback binding and a generated ephemeral database password. The backend accepts Render's PORT variable.

## Builds and tests

- Java 21.0.13.1, Maven 3.9.11. Eight tests including LiveTest passed in the network run. Packaging initially failed on a locked file. After stopping the previous app, Maven verify packaged the JAR successfully with seven ordinary tests and the optional network case skipped.
- Node 26.15.1, TypeScript and Vite 7.3.8. Production build passed. npm audit --omit=dev reported zero known vulnerabilities for the examined dependency tree. This does not cover Java dependencies.
- Playwright in installed Chrome against native PostgreSQL passed 10 of 10 tests in 44.9 seconds, including the optional live and local moderation checks. Earlier results included an ambiguous locator failure, fixed before the passing run. No Vitest or Testcontainers suite exists.
- The final regression after dark-mode changes passed 10 of 10 in 47.8 seconds. Raw logs are local and ignored. See verify.log, pg-build.log, pg-app.log, final-test.log, regression.log and frontend-build.log if retained. Browser tests deliberately avoid contacting public tile servers during simulated runs.

## Restart on this Windows workspace

Use the following from the repository root **when the corresponding servers are stopped**. The portable binaries already reside in this workspace. Check for running servers before starting duplicates. The two terminals remain open while developing.

Terminal one

```powershell
Set-Location C:\Users\admin\Downloads\DetourIQ
Set-Location backend
..\apache-maven-3.9.11\bin\mvn.cmd -B verify
Set-Location ..
node scripts/local.cjs
```

Terminal two

```powershell
Set-Location C:\Users\admin\Downloads\DetourIQ\frontend
npm.cmd run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

On a fresh checkout use Java 21 and backend\mvnw.cmd from the backend directory instead of the downloaded Maven installation. Run npm.cmd ci in frontend. For this portable Windows profile install local test tools from the project root first.

```powershell
npm.cmd install --prefix .tools --ignore-scripts @embedded-postgres/windows-x64@16.16.0-beta.19 pg@8.23.1 @electric-sql/pglite@0.6.4 @electric-sql/pglite-postgis@0.3.4
```

Run the full checks in a third terminal from the root. Only enable LOCAL_PG on a disposable instance created by this launcher. The live test sends public city names, route coordinates and a forecast request to external providers.

```powershell
node scripts/spatial-check.cjs
Set-Location backend
$env:LIVE_SMOKE='true'
..\apache-maven-3.9.11\bin\mvn.cmd -B test
Set-Location ../frontend
$env:BASE_URL='http://127.0.0.1:5174'
$env:LOCAL_PG='true'
npm.cmd run build
npm.cmd test -- --workers=1
Set-Location ..
node scripts/layout-review.cjs
```

Stop Vite and the JVM with Ctrl+C in their terminals. Stop only this project database from the root with the following command.

```powershell
.\.tools\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe stop -D .tools/database -m fast
```

## Deployment and security decision

**Hold public release.** Docker and Compose were unavailable. The two Dockerfiles and nginx config were inspected, YAML and Vercel JSON parsed, and CI updated. No image build, hosted workflow run, hosting plan verification, external deployment or purchase was performed. The Windows PostGIS archive connection terminated after a partial transfer. The launcher deliberately uses common Flyway migrations when the extension is absent. Neither PGlite SQL verification nor the portable PostgreSQL run verifies Spring with native PostGIS. Execute Compose on a Docker host before claiming that integration.

- Provide a TLS PostgreSQL JDBC DB_URL, DB_USER and DB_PASSWORD with appropriate migration privileges. The development launcher uses a cluster administrator. Provision a separate least-privilege runtime role for production. Never reuse the local password.
- Set HTTPS_ONLY=true behind TLS. Configure the real backend origin in frontend/vercel.json, which still contains an intentionally invalid placeholder. Confirm cookie forwarding, same-origin writes and health checks in staging. The nginx proxy and Vite proxy avoid browser cross-origin requests.
- Set PROVIDER_AGENT to an operator identity and configure GEOCODER, OSRM and OVERPASS with production capacity. Review tile and weather usage terms. No paid API key is required for the current development mode. No AI, mail or storage credentials are consumed. Adding keys alone will not enable missing integrations.
- Remaining risks include process-local sessions and throttling, aggregated proxy IP limits, a custom header-based request gate, incomplete account lifecycle, missing production CSP and audit trails, unbounded journey history responses, and retention of precise coordinates. Restrict database and Swagger access. No penetration test, dependency-wide certification or privacy compliance review is implied.
