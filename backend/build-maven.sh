#!/usr/bin/env bash
set -euo pipefail
log=$(mktemp)
trap 'rm -f "$log"' EXIT
delays=(15 45 90)
limited=0
for attempt in 1 2 3 4; do
    settings=()
    if [[ -f .google-central ]]; then
        settings=(-s google-central.xml)
        echo "Using Google's HTTPS Maven Central mirror"
    fi
    echo "Maven $1 attempt $attempt/4"
    # -U rechecks missing releases after a failed transfer. -C enforces checksums.
    if mvn -B -ntp -C -U -Dmaven.repo.local=/opt/maven-repo "${settings[@]}" "$@" 2>&1 | tee "$log"; then
        exit 0
    else
        status=$?
    fi
    if (( attempt == 4 )) || grep -Eiq 'checksum validation failed|PKIX|certificate_exception|compilation error|there are test failures' "$log"; then
        exit "$status"
    fi
    if ! grep -Eiq 'could not transfer|failed to transfer|non-resolvable parent|could not resolve|failed to read artifact descriptor|transfer failed' "$log" ||
       ! grep -Eiq 'too many requests|status (code:|code|:) *(429|50[0234])|timed out|connection reset|temporary failure in name resolution|network is unreachable|connection refused|unknownhostexception' "$log"; then
        exit "$status"
    fi
    if grep -Eiq '429|too many requests' "$log"; then
        limited=$((limited + 1))
        if (( limited >= 2 )); then
            # Persist the same repository ID into the following Docker layer.
            touch .google-central
        fi
    fi
    delay=${delays[attempt-1]}
    echo "Temporary Maven transfer failure. Retrying in ${delay}s."
    sleep "$delay"
done
