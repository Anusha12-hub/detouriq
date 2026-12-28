#!/usr/bin/env bash
# No production settings are read. All credentials and database files are temporary.
set -euo pipefail
export MSYS_NO_PATHCONV=1
image=${1:?Pass the local backend image name}
test "$(docker image inspect "$image" --format '{{.Os}}/{{.Architecture}}')" = linux/amd64
test "$(docker image inspect "$image" --format '{{.Config.User}}')" = detouriq:detouriq
test "$(docker image inspect "$image" --format '{{json .Config.Cmd}}')" = '["/bin/sh","/opt/detouriq/start.sh"]'
test "$(docker image inspect "$image" --format '{{len .Config.Entrypoint}}')" = 0
if docker image inspect "$image" --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -Ei '^(DB_|.*PASSWORD=|.*SECRET=|.*TOKEN=|.*API_KEY=)' >/dev/null; then
  echo 'Unexpected credential configuration in image' >&2
  exit 1
fi
docker run --rm --network none --entrypoint /bin/sh "$image" -ec '
  test "$(id -u)" = 10001
  test -r /app.jar && test -s /app.jar && test -x /opt/detouriq/start.sh
  java -version 2>&1 | grep "version .*21\."
'
suffix=$(openssl rand -hex 6)
net=detour-test-$suffix
db=db-$suffix
api=api-$suffix
dir=$(mktemp -d)
if command -v cygpath >/dev/null; then dir=$(cygpath -m "$dir"); fi
cleanup() {
  docker rm -f "$api" "$db" >/dev/null 2>&1 || true
  docker network rm "$net" >/dev/null 2>&1 || true
  rm -f "$dir/trust.p12"
  rmdir "$dir"
}
trap cleanup EXIT
docker network create --internal "$net" >/dev/null
DB_PASSWORD=$(openssl rand -hex 32)
export POSTGRES_PASSWORD="$DB_PASSWORD" DB_PASSWORD
docker run -d --name "$db" --network "$net" --tmpfs /var/lib/postgresql/data:rw,size=256m \
  -e POSTGRES_USER=probe -e POSTGRES_DB=probe -e POSTGRES_PASSWORD postgis/postgis:16-3.5 >/dev/null
docker exec -u postgres "$db" openssl req -x509 -newkey rsa:2048 -nodes -days 1 \
  -subj "/CN=$db" -addext "subjectAltName=DNS:$db" -keyout /tmp/db.key -out /tmp/db.crt 2>/dev/null
docker exec -u postgres "$db" chmod 600 /tmp/db.key
docker exec "$db" cat /tmp/db.crt | keytool -importcert -noprompt -alias test-db \
  -keystore "$dir/trust.p12" -storepass changeit
chmod 644 "$dir/trust.p12"
for i in {1..45}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U probe -d probe >/dev/null; then break; fi
  sleep 1
done
sql() { docker exec "$db" psql -v ON_ERROR_STOP=1 -At -U probe -d probe "$@"; }
sql -c "ALTER SYSTEM SET ssl_cert_file='/tmp/db.crt'" -c "ALTER SYSTEM SET ssl_key_file='/tmp/db.key'" \
    -c "ALTER SYSTEM SET ssl='on'" -c "SELECT pg_reload_conf()"
test "$(sql -c 'SHOW ssl')" = on
docker run -d --name "$api" --network "$net" --memory=512m --memory-swap=512m \
  --mount "type=bind,source=$dir/trust.p12,target=/trust.p12,readonly" \
  -e 'JAVA_TOOL_OPTIONS=-Djavax.net.ssl.trustStore=/trust.p12 -Djavax.net.ssl.trustStorePassword=changeit' \
  -e SPRING_PROFILES_ACTIVE=prod -e PORT=10000 -e ENABLE_DEMO=false \
  -e FRONTEND_URL=https://frontend.example.org -e PROVIDER_AGENT=DetourIQ-CI \
  -e "DB_URL=jdbc:postgresql://$db:5432/probe?sslmode=verify-full" -e DB_USER=probe -e DB_PASSWORD "$image" >/dev/null
for i in {1..60}; do
  if docker exec "$api" curl -fs --max-time 4 "http://$api:10000/actuator/health" | grep -q '"status":"UP"'; then break; fi
  if [[ $(docker inspect "$api" --format '{{.State.Running}}') != true ]]; then break; fi
  sleep 1
done
docker logs "$api" 2>&1 | grep -E 'DetourIQ launcher|DetourIQ JVM started|Started Application|Tomcat started|^Caused by:' | sed -E 's/^(Caused by: [^:]+).*/\1/' || true
docker exec "$api" curl -fsS "http://$api:10000/actuator/health" | grep '"status":"UP"'
test "$(docker exec "$api" curl -s -o /dev/null -w '%{http_code}' "http://$api:10000/api/v1/journeys")" = 401
test "$(sql -c "SELECT count(*) FROM flyway_schema_history WHERE success AND version IN ('1','2','3','4')")" = 4
test "$(sql -c "SELECT EXISTS(SELECT 1 FROM pg_stat_ssl WHERE ssl)")" = t
docker stats --no-stream --format '{{.MemUsage}}' "$api"
test "$(docker inspect "$api" --format '{{.State.OOMKilled}}')" = false
echo 'Production image passed health, authentication, migrations and TLS checks.'
