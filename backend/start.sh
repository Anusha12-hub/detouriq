#!/bin/sh
set -eu
echo 'DetourIQ launcher: container command started' >&2
fail() {
    echo "DetourIQ launcher: $1" >&2
    exit 1
}
test -x /opt/java/openjdk/bin/java || fail 'Java executable unavailable'
test -s /app.jar && test -r /app.jar || fail 'Application JAR missing, empty or unreadable'
if [ "${SPRING_PROFILES_ACTIVE:-}" = prod ]; then
    if [ -z "${DB_USER:-}" ] && [ -n "${DB_USERNAME:-}" ]; then
        fail 'Rename DB_USERNAME to DB_USER in the service environment'
    fi
    for name in DB_URL DB_USER DB_PASSWORD FRONTEND_URL PROVIDER_AGENT; do
        test -n "$(printenv "$name")" || fail "Missing required variable $name"
    done
fi
echo 'DetourIQ launcher: starting Java' >&2
exec /opt/java/openjdk/bin/java -jar /app.jar
