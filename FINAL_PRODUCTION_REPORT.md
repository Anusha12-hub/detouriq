# DetourIQ production readiness audit

28 December 2026 · Production baseline 811abd4 · Windows, headless Chrome and Playwright

**Release decision — hold general launch.** Authentication, direct routing with coordinates and saving worked. A traveller entering city names could not reliably get to a route. All five live drives reported incomplete discovery. No positive recommendation or nonzero detour could be verified.

## Deployed architecture and scope

- [Vercel frontend](https://detouriq-zxh8-coral.vercel.app) serves React and Vite. The browser uses same-origin /api/v1 requests. Vercel forwards them to [Render](https://detouriq-api.onrender.com) ahead of the React fallback.
- The Spring Boot service uses server sessions and a Java optimizer. The live adapters request Nominatim name matches, OSRM driving geometry and Overpass places. Neon PostgreSQL stores application data with PostGIS and Flyway.
- Production evidence below comes from public HTTPS requests, Chrome interacting with the hosted application and an independent read-only JDBC check. No mock responses or demo routes were used for hosted results. Two generated audit registrations returned 200. One test journey was saved. These records remain. No existing user records were deleted.

## Service and security checks

| Check | Production result |
|---|---|
| [Backend health](https://detouriq-api.onrender.com/actuator/health) | HTTP 200 UP. A warm repeat took 0.645 s from the test machine. |
| Database | Read-only JDBC with TLS verify-full succeeded. PostgreSQL 18.7, PostGIS 3.6.4, V1–V4 successful, zero failed migrations and spatial index present. Save and retrieval also exercised the hosted database path. |
| Rewrite | Vercel / and /plan served HTML. /api/v1/me served JSON 200 and anonymous /api/v1/journeys returned JSON 401. Direct API returned the same codes. |
| CORS | POST preflight with content-type and X-Detour accepted the exact production frontend origin with credentials. An unrelated origin received 403. |
| Sessions | Registration and login survived reload. The browser recorded Secure, HttpOnly, SameSite Strict on JSESSIONID. Logout returned 200, me became anonymous and private journeys returned 401. Initial short-wait registration check timed out after 200. The longer independent run completed. |
| Credential handling | Anonymous me returned no-store. No matching database URI, Neon password pattern, private key marker or selected token patterns in the public entry JS. Git listed only .env.example among checked environment/key files. Limited check, not a comprehensive security assessment. |

## Five live journeys

The name workflow failed before destination selection. Tirupati initially exceeded the wait and a separate mobile retry returned 503. Chennai, Mumbai, Delhi and Bengaluru returned 503 with Nominatim unavailable or cooling down. The picker performs explicit searches, not continuous autocomplete. Destination name searches remain unverified.

For a separate test, Chrome entered city coordinates through the production form, selected both matches and requested discovery with demo disabled, 120 extra minutes and INR 1,000. All five discovery responses were HTTP 200. Distances depend on the exact points selected.

| Journey | Endpoint coordinates (latitude, longitude) | Direct km | Rounded minutes | Geometry points |
|---|---|---:|---:|---:|
| Tirupati → Bengaluru | 13.6288,79.4192 → 12.9716,77.5946 | 241.31 | 202 | 2676 |
| Chennai → Hyderabad | 13.0827,80.2707 → 17.3850,78.4867 | 626.58 | 485 | 7619 |
| Mumbai → Pune | 19.0760,72.8777 → 18.5204,73.8567 | 144.74 | 121 | 2548 |
| Delhi → Jaipur | 28.6139,77.2090 → 26.9124,75.7873 | 284.89 | 217 | 3391 |
| Bengaluru → Mysuru | 12.9716,77.5946 → 12.2958,76.6394 | 143.45 | 119 | 1979 |

- **Passed for direct routes.** Independently recomputed duration from rounded road minutes, visits and delay, arrival from departure plus duration, and distance and driving time differences from the direct route. Estimated cost uses rounded-up INR 8 per extra km plus stop allowances. Each direct option had zero extra distance, time and cost and the expected arrival. These are estimates without traffic validation.
- **Failed for discovery.** All five had zero candidates and only Direct. Overpass was reported unavailable or cooling down. These are incomplete results, not evidence that no attractions exist. Nonzero costs, stop selection, comparison, ranking, score quality and budget boundary behavior remain unverified in production.
- **Map evidence.** Each route showed loaded Leaflet tiles and SVG paths. Mobile map point selection populated the destination. Full tile coverage was not verified.

## Browser workflows

| Feature | Evidence and limits |
|---|---|
| Companion | Asked for food within 60 minutes on the first route. The rule-based response reported no verified match and reflected the time and budget limits. Positive suggestions and follow-up discovery remain untested. |
| Persistence | Saved the Tirupati direct route, saw Start journey after reload and again after logout and a fresh login. Journey execution, replanning and persistence across a server restart were not tested. |
| Export | Download itinerary produced 568,732 bytes with PDF header and EOF. Chrome print rendering produced 171,049 bytes. No physical printer, print dialog or page-by-page visual validation. |
| Responsive layout | Home, login, registration, planner, gems, anonymous trips and unknown route were checked at 360, 390, 768, 1024 and 1440 CSS pixels wide and 900 high. No horizontal document overflow, hero card overrun or completed broken images detected on those screens. Route results were exercised at desktop width. |
| Navigation and states | Mobile menu opened planner, dark mode toggled, 404 returned home, gems showed the empty state and mobile search displayed loading followed by a retry alert. Direct /shared without a fragment displayed an unavailable message but sent an avoidable HTTP 400 request. |
| Console and network | HTTP 503 search and 400 empty-share errors reached the console. No uncaught page exception recorded in the instrumented flows. Chrome also logged aborted tile, image, script and API requests during map changes, navigation and reloads. Full asset completion cannot be inferred. |

## Fix and local regression tests

The shared page now checks the UUID fragment before starting the API query. Missing or malformed fragments retain the existing recovery link. Local production Chrome confirmed zero shared API requests for both cases and navigation back to the planner. A valid share was created, opened and revoked in the local regression suite. After push c69832a, the normal production /shared URL served index-BEnl2Y-y.js. A fresh Chrome session observed zero shared API calls and recovered to the planner. The full audit predates this small patch.

- Frontend unit tests 6 passed. TypeScript, Vite production build and Chrome production smoke passed.
- Local Playwright with isolated H2 and Vite had 17 passed, 4 skipped (optional provider and local PostgreSQL moderation scenarios). Maven had 33 passed and 1 live test skipped. Fixture-based local checks are separate from production evidence.

## Open release gates

1. Inspect Render outbound provider status, timeouts, throttling and configured provider identity. The observed 503s and discovery notices do not establish an upstream root cause. Recheck named locations and require a positive stop result before signing off on detour math or recommendations. No provider switch or fabricated fallback was made.
2. Check a valid authorized share on the hosted deployment. The empty-link fix passed the hosted retest.
3. Test after a confirmed Render idle period with deployment logs available. Cold-start duration and recovery were not isolated. The first browser home heading and font check took about 27 s including client assets. This is not a server startup measurement.
4. Remaining coverage includes real devices, other browsers, exhaustive controls and external links, production cross-account ownership and moderation, valid hosted share revocation, weather, expenses, offline recovery and load testing. No administrator credentials, private deployment logs or paid infrastructure were used.
