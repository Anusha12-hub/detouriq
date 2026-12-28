# Deploying DetourIQ

The current release is verified locally. Use a new empty cloud database. Do not upload local volumes, accounts, logs, browser traces or .env files. Obtain approval before provisioning services or publishing the repository. Select a region near the database and review pricing first.

## 1. GitHub

Create an empty repository without a README, license or initial commit. Check the local author email before publishing. From the project root in PowerShell run these commands after replacing the two placeholders.

```powershell
git status --short
git log -1 --oneline
git remote -v
git remote add origin https://github.com/OWNER/REPOSITORY.git
git push -u origin main
```

If Git on Windows reports dubious ownership after sandbox initialization, first verify the folder is your own DetourIQ checkout. For this workspace only, use `git -c safe.directory=C:/Users/admin/Downloads/DetourIQ status` and apply the same -c option to each Git command. Avoid global wildcard trust.

If origin already exists, verify its URL and skip the add command. Stop if the target contains other work. Never force push. Enable branch protection and require the verify workflow. It runs Maven verify, Docker builds, npm ci, Vitest, TypeScript and Vite, then Chromium against a disposable PostGIS database. Live network tests and local moderator setup are opt-in.

## 2. Neon

Create a separate PostgreSQL 16 database named detouriq, using a direct endpoint without the pooler suffix. Select a dedicated role that owns this empty database and can create objects in public. In the Neon SQL editor as a role allowed to install extensions, run

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
SELECT PostGIS_Full_Version();
SELECT has_schema_privilege(current_user,'public','CREATE');
```

Verify the last result for the app role. If permission fails, have the owner install PostGIS and grant the app role USAGE and CREATE on this database's public schema. Flyway runs through the same role, which must own its application tables. Never grant unrelated database privileges. If PostGIS is unavailable, use another PostgreSQL installation with PostGIS. No pgvector is required. V1 creates core tables, V2 creates the stored WGS84 geography and GiST index, V3 adds the initial budget and V4 adds favourites and revocable public snapshots.

Use only the host from the Neon connection dialog. Supply separate credentials and the exact JDBC format below. A raw postgresql URI, embedded password, missing port, pooled hostname or extra query parameters are inappropriate here. The production profile enforces the URL shape, sets verify-full and uses the JVM trust store via DefaultJavaSSLFactory. Do not disable certificate checks. Use a simple database name containing letters, numbers, underscores or hyphens. Hikari permits five connections per instance with zero minimum idle.

[Neon PostGIS](https://neon.com/docs/extensions/postgis) · [PostgreSQL JDBC TLS](https://jdbc.postgresql.org/documentation/ssl/)

## 3. Publish the backend and deploy an existing image

Use the [Publish backend workflow](https://github.com/Anusha12-hub/detouriq/actions/workflows/docker-publish.yml). A push to main starts it automatically. To retry, select Run workflow and choose main. The workflow calls the existing CI suite and uses Buildx with a shared GitHub Actions layer cache. After a production smoke test on disposable TLS PostGIS, it logs into GHCR using the built-in GITHUB_TOKEN. No Neon or Render credentials belong in Actions. Only the publish job has packages:write. If organization policy blocks publishing, allow Actions to publish packages and grant this repository Actions write access under the existing package's settings.

The workflow tags `ghcr.io/anusha12-hub/detouriq-backend:latest` and a unique `sha-<full-commit>-<run-id>-<attempt>` tag. It verifies both push digests agree and pulls the digest on a fresh runner to compare the image ID and source revision. Wait for all jobs including Pull to succeed. Copy the immutable `ghcr.io/anusha12-hub/detouriq-backend@sha256:...` reference from the run summary. Digests are immutable. The workflow never reuses a release tag, but registry administrators can move tags. Keep the previous good digest for rollback.

### Registry access

Open [GitHub Packages](https://github.com/Anusha12-hub?tab=packages) and select detouriq-backend. First publication normally defaults to private. Either keep it private and give Render a GitHub Container Registry credential with a GitHub username and a PAT (classic) limited to read:packages, or choose Package settings → Danger Zone → Change visibility → Public. Public packages allow anonymous pulls. Public visibility can be irreversible. Do not put the token into application variables or the image. For a private package the account needs read access and any required SSO authorization. [GHCR authentication](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)

### Render dashboard

1. Keep the Git-backed service. Create a separate service via New → Web Service → Existing Image. Use the verified digest above and connect registry credentials only if private. Do not import the legacy Git-backed render.yaml or configure a Dockerfile, build context, root directory or build command.
2. Choose a unique service name, Singapore and Free (512 MiB) if available. Stop if only paid plans are offered. Free instance hours are shared across your workspace. Avoid simultaneous production deployments of the legacy and new services. Disable automatic deploys on the old service if necessary.
3. Leave Docker Command and Pre-Deploy Command blank. The image CMD runs /bin/sh /opt/detouriq/start.sh and execs Java. Set the health path to /actuator/health. Render supplies PORT. Enter the variables below in the new service. Leave Flyway enabled. Do not copy the read-only test settings. The first deployment creates the application schema.
4. Confirm the digest, launcher messages, Spring prod profile, Flyway completion, Tomcat port and HTTP 200 health before changing Vercel RENDER_ORIGIN to the new Render origin and redeploying the frontend. Check anonymous GET /api/v1/journeys returns 401. If startup still exits silently, collect the service ID, deployment ID, UTC time, image digest and container start error from Render support. [Startup investigation](RENDER_STARTUP.md)
5. Publishing to GHCR alone does not deploy a new revision. Update the service image to the next verified digest and deploy manually. For rollback choose the previous compatible digest. [Render image deployment](https://render.com/docs/deploying-an-image)

| Render variable | Value |
| --- | --- |
| SPRING_PROFILES_ACTIVE | prod |
| DB_URL | jdbc:postgresql://YOUR-DIRECT-HOST:5432/DATABASE?sslmode=verify-full |
| DB_USER | Neon role name |
| DB_PASSWORD | Neon role password stored as a Render secret |
| FRONTEND_URL | https://YOUR-PROJECT.vercel.app with no path or trailing slash |
| PROVIDER_AGENT | DetourIQ/1.0 (contact: YOUR-PUBLIC-CONTACT) |
| ENABLE_DEMO | false |
| PORT | Render supplies this automatically, fallback 8080 |
| GEOCODER | Optional Nominatim-compatible origin, default https://nominatim.openstreetmap.org |
| OSRM | Optional routing origin supporting route and table, default https://router.project-osrm.org |
| OVERPASS | Optional interpreter URL, default https://overpass-api.de/api/interpreter |
| CORRIDOR_METERS | Optional 4000, bounded to 100–10000 |

Use DB_USER exactly. DB_USERNAME is not mapped. Render reads service environment variables, not the ignored local backend/.env.neon file. Replace HOST and DATABASE with the direct Neon hostname and actual database name, include :5432 even for the default port and use ?sslmode=verify-full as the only query parameter. Keep the password in DB_PASSWORD. The production initializer checks these formats before Flyway connects.

The production profile enforces Secure and HttpOnly session cookies with SameSite Strict. HTTPS_ONLY applies to the default local profile. There is no JWT signing key, AI key, WebSocket endpoint or object storage integration. Authentication and current previews are in process. Use one instance until a shared session store and distributed request limits are configured. Restarting or sleeping loses sign-in and previews. Saved records persist in Neon. Only the exact configured HTTPS origin is permitted by credentialed CORS. Local proxy limits can aggregate clients behind a gateway.

[Render Blueprint fields](https://render.com/docs/blueprint-spec) · [Free service limitations](https://render.com/docs/free)

## 4. Vercel

Import the same repository, set production branch main, root frontend, framework Vite, Node 24, install command npm ci, build command npm run build and output dist. The project uses [vercel.ts](https://vercel.com/docs/project-configuration/vercel-ts) in place of the old invalid vercel.json. Do not add a second configuration. Supply the following build variables, then redeploy after changing any value.

| Vercel variable | Value |
| --- | --- |
| RENDER_ORIGIN | https://YOUR-SERVICE.onrender.com without a trailing slash |
| VITE_API_BASE_URL | /api/v1 |
| VITE_ENABLE_DEMO | false |
| VITE_TILE_URL | Optional public XYZ template, default https://tile.openstreetmap.org/{z}/{x}/{y}.png |
| VITE_WEATHER_URL | Optional public compatible endpoint, default https://api.open-meteo.com/v1/forecast |

Keep /api/v1 relative. The external rewrite sends /api requests to Render before the SPA fallback serves index.html. The browser sees same-origin sessions and can refresh /plan, /trips and /shared. Direct requests between unrelated Vercel and Render domains can lose Strict cookies even with CORS. Never put credentials in VITE variables. Use an isolated staging API and database for previews or disable preview deployments. Never forward preview traffic to production. Production disables simulation on both ends. Local Compose opts in explicitly.

## 5. Provider approval and capacity

Public endpoints are for limited interactive testing. Before opening access, obtain adequate hosted capacity or self-host compatible services. Keep OSM attribution and update the UI attribution before changing data sources. Preserve the browser Referer for tiles and HTTP caching. No automated tile prefetch or offline map downloads. Search is user initiated. The Java adapter serializes requests with at least 1.1 seconds between starts per host per process, caches up to 100 results for 24 hours for name searches and 15 minutes otherwise, and pauses on throttling. This does not enforce daily quotas or coordinate multiple replicas. Do not send sensitive locations. Never substitute simulated routes for failed requests.

- [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/) limits public usage to one request per second across the app and requires identification. No autocomplete.
- [Tile policy](https://operations.osmfoundation.org/policies/tiles/) requires visible attribution and respect for caching. No guaranteed service.
- [OSRM demo](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server) is shared capacity. Replace it for public production.
- [Overpass guidance](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html) suggests staying below roughly 10,000 requests and 1 GB per day. Requests may still be refused.
- [Open-Meteo pricing](https://open-meteo.com/en/pricing) limits free access to noncommercial use and 10,000 daily requests. A commercial key needs a server-side adapter before launch. The current browser fetch supports public endpoints only.

Review [Vercel Hobby eligibility](https://vercel.com/docs/plans/hobby), [Neon compute and storage quotas](https://neon.com/pricing) and Render plan conditions. Render free web services can sleep after 15 idle minutes. Cold starts and long route calls can exceed proxy timeouts. Commercial use, always-on capacity, database storage, traffic, backups and dedicated providers can incur charges.

## 6. Acceptance and troubleshooting

1. Confirm Render logs show successful Flyway startup and HTTPS GET /actuator/health returns UP. Check database versions with the queries below. For startup failures verify direct host, credentials, TLS trust, extension and schema rights. Keep existing migration checksums intact.
2. Open the Vercel production URL and refresh /plan. Inspect /api/v1/me for JSON and no-store. HTML indicates a rewrite problem. A 502 may indicate cold start or incorrect RENDER_ORIGIN. A 403 calls for checking FRONTEND_URL and X-Detour. A 401 after login calls for checking Secure Set-Cookie through the proxy and the same-origin API path.
3. Register a disposable account, log out and back in, discover Chennai to Pondicherry and London to Oxford, verify actual roads, tiles, attractions and weather. Check travel limits, add and reorder stops, ask the companion for alternatives and download a PDF. A 429 requires waiting and reviewing provider and proxy capacity.
4. Save a journey and record expenses. Verify persistence after a new login. Check private access from another account. Publish only a test summary, open the link in a private window, revoke and reload. Confirm a community submission remains pending until moderation. Group editing is unavailable.
5. Check mobile navigation, dark mode and deep links. Verify simulation is absent and the API rejects demo discovery. Verify failure messaging with a staging provider outage. Check backup restore and rollback procedures before public traffic.

```sql
SELECT version, success FROM flyway_schema_history ORDER BY installed_rank;
SELECT indexname FROM pg_indexes WHERE indexname='places_geo';
```

For rollback, redeploy a compatible prior application revision. Use a tested database backup if schema recovery is necessary. Never reset a live volume or import local fixtures.
