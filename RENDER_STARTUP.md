# Render startup investigation

## What the local runs establish

The supplied Render log ends with status 128 without Java output. It does not identify a cause. The original main revision 024f249 built and ran independently of Compose. Its final linux/amd64 image had a readable 38,078,954-byte /app.jar, a numeric UID 10001 without a named account, an exec-form java -jar /app.jar entrypoint, no CMD and no startup script. The Dockerfile was LF in Git and CRLF in the Windows checkout. It was parsed by Docker, never executed by Linux.

Both probes used Java 21, SPRING_PROFILES_ACTIVE=prod, PORT=10000, 512 MiB memory and swap capped at the memory limit. A separate PostgreSQL 16/PostGIS container on a private Docker network used temporary database storage and a test certificate trusted only for the probes. JDBC used verify-full with hostname validation. PostgreSQL reported TLS 1.3. This exercise did not connect to the Render service.

| Observation | Original | Revised |
| --- | --- | --- |
| Spring startup | 6.117 s | 8.039 s |
| JAR | readable | 38,079,266 bytes, mode 0444 |
| PID 1 | Java | /opt/java/openjdk/bin/java |
| User | 10001, group 0 | detouriq, UID and GID 10001 |
| Flyway | applied V1–V4 | validated V1–V4 |
| GET /actuator/health | 200 UP from another container | 200 UP on published loopback port |
| Docker stats sample | 201.4 MiB | 207.7 MiB |
| cgroup memory.peak sample | 224292864 bytes | 230039552 bytes |
| State.Status / State.Error / OOMKilled | running / empty / false | running / empty / false |

Docker reported State.ExitCode 0 while both were running. Neither process had exited at the health check. A negative test with production variables omitted exited 1, State.Error empty, OOMKilled false and logged the missing DB_URL name. Unauthenticated GET /api/v1/journeys returned 401. Measurements cover startup, not load or Singapore network performance.

## Reproduction and Render configuration

Run from the repository root. Use a private ignored backend/.env.probe with the variables in [the deployment guide](DEPLOYMENT_GUIDE.md), pointing to a disposable TLS database. Starting the service applies Flyway migrations. Never use production data for this test.

```powershell
docker build --platform linux/amd64 -f backend/Dockerfile -t detouriq:probe backend
docker run -d --name detouriq-check --memory=512m --memory-swap=512m --env-file backend/.env.probe -e PORT=10000 -e SPRING_PROFILES_ACTIVE=prod -p 127.0.0.1:19100:10000 detouriq:probe
docker inspect --format '{{json .State}}' detouriq-check
docker logs detouriq-check 2>&1 | Select-String 'DetourIQ launcher|DetourIQ JVM started|Started Application|Tomcat started'
curl.exe -i http://127.0.0.1:19100/actuator/health
```

Local Compose builds backend, uses the default profile, local database host db without SSL, port 8080 behind nginx and allows simulation. Render uses backend as root, ./Dockerfile, build context ., Docker runtime, main, an HTTPS frontend origin, the prod profile, direct TLS JDBC and the platform PORT. Use /actuator/health. A manually created service may have different settings from render.yaml. Check its dashboard. Leave Docker Command and Pre-Deploy Command empty. The image has no inherited entrypoint and its CMD is /bin/sh /opt/detouriq/start.sh. The LF launcher is mode 0555 and replaces itself with Java. No JWT variable is used.

## If the next deploy fails

1. Check the exact deployed commit and service branch. Use a fresh build of the new commit. Check service settings, environment groups, secret file mounts and any command override. Check both runtime logs and the deployment event log without filters. Do not paste environment values or raw Docker inspect output.
2. If there is no **DetourIQ launcher: container command started**, ask Render support for the container create/start error and resolved image digest, architecture, command, working directory, UID/GID, mount or permission errors and stdout/stderr delivery. Supply the service ID, deploy ID, UTC timestamps, Singapore region and commit SHA. Request the exit signal and OOM event record. No marker can also mean the command was overridden or logs were unavailable.
3. If **starting Java** appears without **DetourIQ JVM started**, check the Java binary, process limits and any injected JAVA_TOOL_OPTIONS, JDK_JAVA_OPTIONS or _JAVA_OPTIONS. Do not put credentials in JVM options.
4. If the JVM marker appears, inspect the first Spring exception, required variable names, database URL format, DNS, TLS trust, PostGIS and migration privileges. If the service reaches Tomcat, check the selected port, health response and timing. A 512 MiB local startup does not exclude a platform resource event.
