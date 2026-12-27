#!/usr/bin/env bash
# Exercise the Docker wrapper without contacting repositories or sleeping.
set -euo pipefail
script="$(cd "$(dirname "$0")" && pwd)/build-maven.sh"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"

sleep() { echo "$1" >> waits; }
mvn() {
    echo "$*" >> calls
    if (( $(wc -l < calls) <= failures )); then
        echo "$message"
        return 7
    fi
}
export -f sleep mvn
run_case() {
    export failures="$1" message="$2"
    : > waits
    : > calls
    rm -f .google-central
    status=0
    bash "$script" verify || status=$?
    [[ "$status" == "$3" ]]
    [[ $(paste -sd, waits) == "$4" ]]
    [[ $(wc -l < calls) -eq $(($(wc -l < waits) + 1)) ]]
    grep -q -- '-C -U' calls
}

rate='Non-resolvable parent POM: Could not transfer artifact: status code: 429, reason phrase: Too Many Requests'
run_case 2 "$rate" 0 15,45
[[ $(grep -c google-central.xml calls) == 1 ]]
bash "$script" verify
[[ $(grep -c google-central.xml calls) == 2 ]]
run_case 5 "$rate" 7 15,45,90
run_case 1 'Could not transfer artifact: connection reset' 0 15
run_case 1 'Could not transfer artifact: status code: 503' 0 15
[[ ! -e .google-central ]]
run_case 1 'Could not transfer artifact: status code: 404' 7 ''
run_case 1 'Could not transfer artifact: PKIX path building failed' 7 ''
run_case 1 'Could not transfer artifact: checksum validation failed' 7 ''
run_case 1 'There are test failures' 7 ''
run_case 1 'Compilation error' 7 ''
echo 'Maven retry checks passed'
