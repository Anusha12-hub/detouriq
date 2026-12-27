# DetourIQ final application audit

27 December 2026 · Windows, Docker Desktop, Linux containers and Chrome

**Local verdict.** Open [DetourIQ](http://localhost:5173). The city restriction is fixed. Live search is the default, and the original simulation remains available by explicit choice. The shipping decision is **hold for public release**. The product still lacks several modules from the master brief.

## 1. Reproduction and root cause

The original hero supplied Tirupati and Bengaluru as input values, the Zustand defaults contained the same pair and demo=true, and Home silently set demo based on exact text equality. The planner opened in simulation and its source selector described that one drive. The deterministic Java Demo adapter correctly rejected destinations outside its own network. The original live path could already route other typed names but offered no search results, took only the first Nominatim match and rejected every route over 450 km. These were separate problems. No two-city allowlist, seeded location table, missing API key or database restriction was responsible. The initial running Docker stack had a healthy PostGIS database with one saved trip and three applied migrations.

The audit covered the master request, repository instructions, prior verification and implementation reports, React screens, provider adapters, Java optimizer, API, authentication filter, schema, tests and deployment configuration. The root .env was checked by variable name. Its only active setting was DB_PASSWORD. Credentials were not copied to the report.

### Changes and how to use them

1. **frontend/src/main.tsx and model.ts.** Empty live inputs replace the two defaults. Enter both endpoints and choose **Explore my route**. Confirm both matches. Typing Tirupati and Bengaluru follows exactly the same live process. **Try Tirupati → Bengaluru demo** and the planner's Simulation setting are the explicit alternatives.
2. **LocationPicker.tsx and Planner.tsx.** Enter or Search submits a name. A keyboard-accessible dialog shows the full display name, municipality or district when supplied, state, country, type and coordinates. Cities sort ahead of other types, with other matches retained. Choose a result or use **Map or GPS**. Latitude, longitude in decimal degrees is accepted. GPS is requested only from **Use my location**. Five recent named selections remain in memory and can be cleared. Closing, cancelling or changing text aborts a pending client request. An already-dispatched server request can finish and populate the cache.
3. **Locations.java and Application.java.** Public POST /api/v1/locations/search accepts a JSON query field. Search is limited, submit-based and identified. Geocoder results are parsed from up to eight matches. Coordinate input bypasses the geocoder. The browser submits the chosen fromCoords and toCoords separately from human-readable names. Legacy direct API calls without coordinates still select the first provider result. Use the search endpoint first for ambiguous names.
4. **Live.java and Corridor.java.** OSRM receives longitude first. The adapter requests a directed matrix and full driving geometries. It verifies the selected coordinates against returned geometry and waypoint distances, limits road snapping to 1 km and reports failed options. The former 450 km barrier was removed. Overpass gets one to four sections of the actual road geometry with up to 61 sample vertices each. Approved community places use ST_DWithin and ST_Distance against the PostGIS geography column. Candidate filtering includes accessibility, processed IDs, name and location deduplication, interest and distance. Only eight candidates proceed to the matrix.
5. **Planner.java and Api.java.** Infeasible single stops are excluded. Multi-stop options are checked again on their ordered route, duplicate winning orders share final verification, locked IDs are required, and the direct reference remains available for comparison. Replans retain selected destination coordinates and unprocessed locks. Older saved plans can omit the new fields. A lock requires membership, not a fixed sequence position.
6. **Compose, nginx, Dockerfile and tests.** Provider hosts and corridor width now pass through Compose. The proxy allows up to 180 seconds of upstream inactivity. The Maven layer uses a BuildKit cache. Added JUnit fixtures, Vitest/React Testing Library, Chrome interaction checks and an opt-in long-route script. CI includes unit tests. No new schema migration, database reset or deployment was required.

## 2. Actual geography checks

Each live check used driving, up to 120 additional minutes, ₹1,000 estimated additional budget, three 30-minute visits, Nature, Heritage and Food. Direct time is rounded up to minutes. Balanced time includes visits. Public provider data can change and requests within the cache period may reuse provider responses.

| Live journey | Selected latitude, longitude | Direct | Balanced | Evidence |
|---|---|---|---|---|
| Chennai → Puducherry city | 13.0800915, 80.2807978 → 11.9340568, 79.8306447 | 148.7514 km, 149 min | 148.7513 km, 239 min, 3 stops | 8 candidates, Chrome lifecycle and weather |
| London → Oxford | 51.5074456, −0.1277653 → 51.7520131, −1.2578499 | 96.2363 km, 92 min | 96.2363 km, 182 min, 3 stops | 8 candidates, Chrome lifecycle |
| Paris → Lyon | 48.8534951, 2.3483915 → 45.7578137, 4.8320114 | 462.4565 km, 297 min | 462.4564 km, 387 min, 3 stops | 8 candidates, live API check beyond old cutoff, no browser lifecycle |
| Tirupati → Bengaluru | Nominatim city queries with India qualifier | Positive driving distance | Candidate list nonempty | Java LiveTest passed in 10.26 s. It does not record precise city coordinates or require a nonempty optimized option |

The first three balanced options estimated ₹0 of extra driving because their routed distances were equal to, or within 0.1 metre below, the baseline. This only applies to the chosen road segments. The Chennai experience option added 91 minutes and ₹1 and the London experience option added 90 minutes and ₹2. Alternative itinerary objectives can converge on the same stops. The cost model uses ₹8 per incremental kilometre even outside India. It cannot verify entrance, meal or parking costs, local currency or an all-in budget. No public trip cost is guaranteed.

**What failed before correction.** Pondicherry returned both a state and a city. The state centre produced a 306.905 km direct route. A subsequent multi-waypoint response reported a 142,644 metre displacement of the starting point and a misleading 149.67 km route. Independent OSRM output confirmed the displacement. The new guard rejects this response. The corrected city result starts in Chennai. Leaflet also emitted two asynchronous position errors during the original live lifecycle. Disabling transition animations during map replacement removed these errors. The later runs passed with a page-error assertion.

**Deterministic regression coverage.** GeographyTest ran all rows below through synthetic geocoder, road, Overpass and matrix responses. All 19 passed. Each uses distinct fixture coordinates and an intentionally shared 501 km road to exercise segmentation. These distances and POIs are synthetic. The assertions check order, endpoints, two segments, duplicate removal, out-of-corridor filtering, a selected waypoint, combined duration, cost and changing interest score. They do not independently verify each city's current coverage or map tiles.

| Region | Fixture pairs | Live subset above |
|---|---|---|
| South India | Chennai–Pondicherry, Bengaluru–Mysuru, Hyderabad–Vijayawada, Chittoor–Chennai, Tirupati–Bengaluru, Kochi–Munnar, Coimbatore–Ooty, Visakhapatnam–Araku Valley, Madurai–Rameswaram | Chennai and Tirupati |
| Other Indian regions | Mumbai–Pune, Delhi–Jaipur, Ahmedabad–Vadodara, Chandigarh–Shimla, Kolkata–Digha | None |
| International | Paris–Lyon, London–Oxford, New York–Philadelphia, Dubai–Abu Dhabi, Quito–Otavalo | Paris and London |

The old 250 km, 300-minute Tirupati example is still simulated. Its fabricated road spurs and stop allowances are confined to Demo.java. Other references to these two cities occur in the explicit demo controls, tests and documentation. No production city array limits a live query.

## 3. Feature matrix

| Capability | Classification | Verification and remaining boundary |
|---|---|---|
| Home, navigation, theme and error page | Verified sample | Chrome checked seven route states across six widths. Mobile menu, brand, form, signup and demo exercised. Browser history combinations and every footer link were not exhaustively exercised |
| Sign-up, login, logout, ownership | Verified | Browser registration and API login/logout, session privacy and forbidden reads and writes passed |
| Profile, account settings, recovery, JWT refresh | Missing | Current authentication uses server sessions and BCrypt |
| Travel preferences | Partial | Per-route time, distance, visit length, budget, interests, accessibility and deadline. No profile defaults, dietary model or adjustable score weights |
| Location search | Verified | Live searches and selection, synthetic ambiguity and no-match results, cancellation, API outage, coordinate rejection and recent list implementation. GPS used a simulated browser position. No physical device measurement |
| Road geometry, interactive map, compare | Verified sample | Chrome route overlays, recenter, marker popup, endpoint assertions, tiles, direct and optimized comparison. Driving only. No separate OSRM alternative-road or transit mode |
| Discovery, facilities, place details | Partial | Live candidates and distance estimates returned. Nodes include viewpoint, heritage, worship, peaks, waterfalls, beaches, parks, wildlife, food, lodging and named facilities. No test of every tag, full polygons, charger compatibility or live availability |
| Detour Worthiness Score | Partial | Tests verified varying interest and time scores. Missing factors still use 22.5 neutral points. No weather, season, rating or hours adjustment |
| Time, money and itinerary optimization | Verified within current model | JUnit covers exact boundaries, direct deadline, budget, ordered backtracking, missing access tags and required locks. UI covers adding, removing, reordering, locking and unlocking. Hours and total trip-wide constraints remain incomplete |
| Saved and active journeys | Verified sample | Two complete live workflows included registering, selecting, comparing, manual edits, saving, reloading, starting, replanning with delay, marking visited and completing. Simulated workflows added skipping. No background tracking, explicit per-stop extension or GPS-based active replan |
| Reverse planning | Missing | Both endpoints required |
| Weather and scenic planning | Partial | Open-Meteo forecast rendered. Daily sunrise/sunset fields exist. No golden-hour targeting or weather-aware ranking |
| Hidden gems and moderation | Verified sample | Temporary moderator fixture submitted, approved and rejected one record. Traveller denied. New community query ran on PostGIS. The test did not prove a particular approved record reached the top eight |
| Photos, upload, reviews, ratings, bookmarks, reporting | Missing | Text community records only |
| Group editing, invitations, voting, WebSockets | Missing | Owner-only trips |
| Expenses, splitting, settlement | Partial | PostgreSQL decimal entries, CSV content, equal and custom calculator, stale revision and repeated replan checks passed. Shares are transient. No settlement ledger |
| Travel assistant | Partial | Rule-based label, live preview inputs and six synthetic question tests. No generative AI. It explains or filters existing options and directs users to explicit replanning. It cannot change saved trips, autonomously fetch weather, or plan an unrelated route |
| Passport and history | Partial | Completed journeys and manual visit counts verified, including labelled simulations. No independent GPS proof, journal or badges |
| JSON, CSV, print, sharing | Partial | Download and CSV contents exercised. Browser print exists, PDF file generation unverified. No public links or sharing workflow |
| Offline | Implemented but unverified | Manifest, production shell worker and network indicator. No private itinerary sync, offline notes or tile downloads |
| Notifications, administration and privacy settings | Missing | Moderation controls exist, no general admin console, account deletion or privacy dashboard |

## 4. Reliability, security and deployment

- Spring Boot, nginx and PostgreSQL survived Compose rebuilds. Flyway V1, V2 and V3 were successful. PostGIS 3.5, places_geo GiST index and three foreign keys confirmed. The count of trips created before this audit remained one across restarts. No existing volumes or user records were removed. Browser tests create disposable user accounts and records. The opt-in moderator test cleans up its own temporary account only.
- Prepared SQL, server-side validation and owner checks are in place. The second test account could neither read another user's trip or expenses nor start the trip or add an expense. MockMvc rejected missing write headers and anonymous private reads. Roles are checked in the database for moderation. Spring uses a custom request gate, same-site session cookies and X-Detour for writes. No credential values are needed in JavaScript. No upload or public sharing endpoints exist.
- Security gaps include session expiry UX, process-local throttling and previews, request limits aggregated behind nginx, no central revocation, no production CSP, no audit trail and incomplete retention controls. The default Compose user initializes PostgreSQL and should be split into migration and least-privilege runtime roles for hosting. A dashboard with many trips requests expenses separately per trip and lacks pagination. No broad exploit assessment was performed.
- npm audit reported zero known vulnerabilities in this dependency tree. No Java advisory scanner or hosted environment was verified. .env and variants are ignored except .env.example. This workspace lacks Git metadata, so historical commits and tracked secrets were not verifiable.
- The provider adapter identifies the client, serializes external calls, spaces requests to each host by at least 1.1 s, uses 5 s connect and 15 s request timeouts, retries selected connection/server errors with increasing delays and pauses on throttling. Location responses can be reused for 24 hours and other responses for 15 minutes in a 100-entry process cache. The display time is the calculation timestamp, not a POI edit timestamp. No autocomplete traffic is sent. A missing Overpass or matrix response can leave a verified direct route and a notice. The UI never substitutes the simulated trip on failure.
- Public searches share locations with the providers. Keep sensitive addresses out of test data. The planner sends coordinates to OSRM and the corridor to Overpass, and weather only on request. Tile requests disclose a viewport. Provider cancellation in the browser does not abort a Java call already in progress.
- CI, Dockerfiles, nginx, Render and Vercel files reviewed. CI was not executed on GitHub. Vercel still requires a real same-origin API rewrite target. Render needs DB_URL, DB_USER, DB_PASSWORD and HTTPS_ONLY=true behind TLS. Verify PostGIS availability, extension privileges and TLS on the selected Neon database before use. Check cookie forwarding, proxy limits and provider capacity. No external deployment or paid service was created.
- Only DB_PASSWORD is mandatory for local Compose. Preserve the existing .env. A fresh install should generate a unique high-entropy value with a password manager. Optional provider overrides are GEOCODER, PROVIDER_AGENT, OSRM, OVERPASS and CORRIDOR_METERS. The current public providers require no key for this local configuration. Configure an identifiable contact before public use. No AI, image storage, JWT or email key is consumed, and providing a key alone will not implement those services.

## 5. Build, test and performance evidence

| Check | Result |
|---|---|
| Maven verify with LIVE_SMOKE=true | 31 passed, zero skipped. Includes the live Tirupati integration and 19 synthetic city pairs |
| Docker Maven package | 30 passed, one optional provider test skipped |
| TypeScript and Vite | Production builds passed locally and inside Docker |
| Vitest + React Testing Library | Three tests passed, including six companion queries |
| Playwright | 17 passed in 1.4 minutes with LIVE_SMOKE and DOCKER_QA. Separate order.spec.ts passed in 1.7 seconds. Both live lifecycle tests passed again in 15.7 seconds after adding a tile loading assertion. First attempts revealed endpoint, Leaflet and CSS defects |
| Compose | Configuration validated quietly. Three services running, db healthy, internal Spring health UP, localhost HTTP 200 |

The six widths were 360, 390, 768, 1024, 1440 and 1920 CSS pixels. Browser checks covered text, overflow, images, dark mode and JavaScript exceptions on home, planner, registration, login, community, passport entry and 404. The mobile demo button previously moved between pointer-down and pointer-up because hover restored a desktop auto margin. The corrected mobile layout keeps it stationary. Mobile planning now scrolls to the result and offers a link back to preferences. The layout remains stacked. These tests do not establish full WCAG compliance or physical-device support.

[Layout overview](docs/layout-audit.png) · [Desktop](docs/home-1440.png) · [Mobile](docs/home-390.png) · [Chennai](docs/live-Chennai.png) · [London](docs/live-London.png)

**Measured samples.** Fresh home navigation took 896 ms, with fonts ready at 1,026 ms. A live London–Oxford run took 2,423 ms through both browser selections and 7,808 ms from selection to route results. Server measurements included 1,292 ms for direct routing, 1,646 ms for discovery, 470 ms for the matrix and 4,382 ms for waypoint validation. Optimization was below the whole-millisecond timer resolution. Map DOM appeared 49 ms after the result. A later cached run took 40 ms for the routing response. This is cache reuse, not a production speed guarantee. Paris and Lyon name requests took 1,858 and 1,411 ms. That route took 2,277 ms direct, 6,499 ms discovery, 773 ms matrix and 4,052 ms verification. A read-only ST_DWithin plan on an empty approved subset took 0.182 ms execution and 18.831 ms planning. PostgreSQL chose the status index for that sample. No high-load benchmark was run.

**Additional limitations.** Very long routes use at most four search sections. Sampling, provider limits, node-only filtering and the eight-candidate cap can omit places. Some matches share a name. Coordinates may represent an administrative centre. Verify the country and type before choosing. Unsupported or isolated locations may require a closer road point. The search provider can time out, refuse traffic or return incomplete information. Replans are based on the last recorded visit or origin, current clock and remaining budget. They do not reconstruct actual driving or fully enforce cumulative elapsed detour time. Optimization remains exact only over its bounded shortlist. No Testcontainers suite is configured. The Docker checks used the running local stack.

## 6. Restart and reproduce

In Windows PowerShell, use the existing project and environment file.

```powershell
Set-Location C:\Users\admin\Downloads\DetourIQ
docker compose config --quiet
docker compose up --build -d
docker compose ps
docker compose exec -T web wget -qO- http://api:8080/actuator/health
```

Open [http://localhost:5173](http://localhost:5173). The backend is internal. nginx forwards /api to api:8080. Register a local account to save a trip. No seeded application credentials are required. Use docker compose stop to retain the stack and volume when done.

For the audit suite use a development database, installed Chrome, Node and Java 21. Live checks send only the public test queries to providers. Do not schedule bulk traffic. Enable DOCKER_QA only on this local Compose stack since it creates and removes a dedicated test moderator fixture.

```powershell
Set-Location C:\Users\admin\Downloads\DetourIQ
$env:LIVE_SMOKE='true'
Set-Location backend
..\apache-maven-3.9.11\bin\mvn.cmd -B verify
Set-Location ../frontend
npm.cmd ci
npm.cmd run build
npm.cmd run test:unit
$env:BASE_URL='http://localhost:5173'
$env:DOCKER_QA='true'
npm.cmd test -- --workers=1
Set-Location ..
node scripts/layout-review.cjs
node scripts/live-check.cjs
```

The Maven wrapper is also available on a fresh checkout. Omit the optional switches and long-route script for an offline-provider test run. Local ignored logs include geo-all-maven.log, geo-compose.log, geo-rebuild.log, geo-final.log and live-regression.log.
