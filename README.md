# DetourIQ

**Make every mile meaningful.**

DetourIQ compares stops along a drive and checks extra driving, visit duration, distance and estimated cost against your limits. Compare routes, reorder and lock stops, save private journeys, replan, split expenses, submit hidden gems, favourite places and download PDFs. Optional public summaries are revocable. The companion uses rules and route data. Real-time group editing is unavailable.

**Quick start:** Follow [PostgreSQL and Docker](#postgresql-and-docker) and open [localhost:5173](http://localhost:5173). See the [deployment guide](DEPLOYMENT_GUIDE.md) for the GitHub, Neon, Render and Vercel setup and the [implementation status](IMPLEMENTATION_STATUS.md) for verification gaps.

The React 19 and TypeScript client calls /api/v1 through a same-origin proxy. The Java 21 Spring Boot API uses cookie sessions, JDBC and Flyway with PostgreSQL and PostGIS. The routing adapters supply the deterministic optimizer. [Planner screenshot](docs/ui-after-1440.png) · [Mobile planner](docs/ui-after-390.png) · [Example itinerary](docs/demo-itinerary.pdf)

![Desktop screenshot](docs/home-1440.png)

[Mobile screenshot](docs/hero-390.png) · [Demo walkthrough](docs/DEMO_GUIDE.md) · [API reference](docs/API.md)

## Search any supported location

Open [DetourIQ in Docker](http://localhost:5173). Live driving is the default. Type two places and choose **Explore my route**. Confirm the correct match for each end, checking the country and place type. For example, Puducherry city and the union territory have different centres. The planner also accepts decimal latitude, longitude, map pins and optional device location via **Map or GPS**. No location permission is needed to type a search.

Local Compose supports an opt-in demo. Production disables it by default. Choose **Try a demo journey** on the home page or choose Simulation in the planner. Typing those same cities in live mode still queries real providers. If a search fails, refine the name, retry or explicitly choose the demo.

Public geocoding runs on submission only. A 1 km road snapping limit prevents distant substitutions. For large regions, select a specific building or road instead of an administrative centre. Set GEOCODER, OSRM, OVERPASS, PROVIDER_AGENT and CORRIDOR_METERS in .env to customize the Compose providers. The width is in metres from the route, default 4000, clamped to 100–10000. Use dedicated services for production volume.

See [geography audit](FINAL_AUDIT_REPORT.md) for tested routes and limitations.

## Run locally on Windows

Use the Docker setup below for the existing local database. The independent H2 setup uses a separate account and journey store.

### H2 alternative

Open the project folder in VS Code. Use a Java 21 JDK with JAVA_HOME set, Node 24 or compatible and two PowerShell terminals. The wrapper downloads Maven on first use. The initial npm and Maven builds require internet access.

Terminal one, from the repository root

```powershell
Set-Location backend
.\mvnw.cmd package
$env:PORT="8098"
$env:DB_URL="jdbc:h2:file:./detour-local;MODE=PostgreSQL"
java -jar target/detouriq.jar --server.address=127.0.0.1
```

Terminal two, from the repository root

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Open [DetourIQ](http://127.0.0.1:5174), [health](http://127.0.0.1:8098/actuator/health) or [Swagger UI](http://127.0.0.1:8098/swagger-ui/index.html). If the servers are already running, use the links directly. Stop the Java process before repackaging on Windows or run a copy of the executable JAR. The file database persists across restarts. H2 is intended for local exploration only.

There are no seeded passwords. Register a disposable local account to save or track a drive. Guest planning and the simulation require no third-party keys. The optional demo is a **simulation** with synthetic road lengths, visit allowances and illustrative geometry. For real driving requests select Live explicitly in the planner and submit. Map tiles and live providers require internet. Avoid entering private addresses.

## PostgreSQL and Docker

Start Docker Desktop with Linux containers. On a fresh checkout, copy .env.example to .env next to docker-compose.yml and set DB_PASSWORD to a unique random password before first startup. Preserve the existing .env on subsequent runs. The PostgreSQL image uses the password to initialize an empty volume. Changing .env alone will not rotate an existing database password. Shell variables can override the file.

```powershell
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

Visit http://127.0.0.1:5173 once Spring finishes startup. nginx proxies /api to the internal application. No frontend key, JWT secret or separate database URL is required for Compose. Use `docker compose stop` to stop the stack while retaining the volume. Avoid sharing unredacted output from `docker compose config`.

For a separately managed database, set DB_URL to a JDBC PostgreSQL URL and supply DB_USER and DB_PASSWORD to the Java process. Flyway runs at startup. The PostgreSQL role must be able to use PostGIS. A push to main runs the backend publishing workflow. After its registry pull check succeeds, create a Render Existing Image web service using the GHCR digest and prod profile. Verify the Render origin in frontend/vercel.json before deploying the frontend. Follow the [configuration and acceptance checklist](DEPLOYMENT_GUIDE.md).

## Code guide

| Area | Implementation |
|---|---|
| UI | React, TypeScript, Vite, Tailwind, React Router, React Query, Zustand, React Hook Form, Zod and Leaflet |
| API | Spring Boot 3, MVC, Security, validation, Flyway, Spring JDBC, springdoc and Actuator |
| Search | Java records, direct road routing, corridor sampling, matrix-based enumeration and final route validation |
| Persistence | Private journey snapshots, revision checks, expense records and moderated community submissions |
| Testing | JUnit, MockMvc, Mockito and Playwright |

[Architecture diagram](docs/ARCHITECTURE.md) · [ER diagram](docs/DATABASE.md) · [Search algorithm](docs/ALGORITHMS.md) · [Security](docs/SECURITY.md) · [Verification](docs/TESTING.md) · [Interview notes and resume bullets](docs/INTERVIEW_GUIDE.md)

## Sources

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. Map tiles from OpenStreetMap. Geocoding uses Nominatim, routing uses OSRM and named POIs come from Overpass. The forecast control sends coordinates to [Open-Meteo](https://open-meteo.com/) on demand. Time, expense, availability and route suitability require independent verification. Operator settings are listed in .env.example. Use your own provider capacity before public deployment.

The illustrative [mountain](https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05) and [forest](https://images.unsplash.com/photo-1473448912268-2022ce9509d8) photographs are from [Unsplash](https://unsplash.com/license). Playfair Display and Manrope are bundled through Fontsource. The MIT license covers original code only.

## Next milestones

The local PostgreSQL/PostGIS profile has passed the Docker audit. Prioritize production authentication, schedule constraints, provider reliability and group editing. See IMPLEMENTATION_STATUS.md for the remaining scope.
