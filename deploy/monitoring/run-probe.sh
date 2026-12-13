#!/usr/bin/env bash
set -euo pipefail

probe=${1:-}
case "$probe" in
  postgres|openrouter) ;;
  *) echo 'Usage: run-probe.sh {postgres|openrouter}' >&2; exit 2 ;;
esac

script_dir=$(cd -- "$(dirname -- "$0")" && pwd)
status_dir="$script_dir/status"

cd -- "${SVOD_PROJECT_DIR:-/opt/svod}"
probe_status=0
timeout 90s docker compose -f docker-compose.surveys.yml exec -T api \
  python - "$probe" < "$script_dir/probe.py" || probe_status=$?

if (( probe_status == 0 )); then
  checked_at=$(date +%s)
else
  echo "$probe: probe failed with exit code $probe_status" >&2
  checked_at=0
fi

# The HTTP server either sees the previous result or the complete new result.
pending_status=$(mktemp "$status_dir/.$probe.XXXXXX")
trap 'rm -f -- "$pending_status"' EXIT
printf '%s\n' "$checked_at" > "$pending_status"
chmod 0644 "$pending_status"
mv -f -- "$pending_status" "$status_dir/$probe"

exit "$probe_status"
