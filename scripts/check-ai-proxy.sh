#!/usr/bin/env bash
# Times a tiny OpenRouter chat completion through each given proxy, with the key and model of the
# production backend/.env (the key is never printed). Run on the production server:
#   bash scripts/check-ai-proxy.sh 82.47.155.186 82.148.246.216
# From a workstation (PowerShell):
#   Get-Content scripts\check-ai-proxy.sh -Raw | ssh root@194.58.118.39 "tr -d '\r' | bash -s -- 82.47.155.186 82.148.246.216"
set -u
cd /opt/svod
KEY="$(grep -m1 '^OPENROUTER_API_KEY=' backend/.env | cut -d= -f2- | tr -d '"\r')"
MODEL="$(grep -m1 '^OPENROUTER_MODEL=' backend/.env | cut -d= -f2- | tr -d '"\r')"
MODEL="${MODEL:-z-ai/glm-5.3-flash}"
BODY="{\"model\":\"$MODEL\",\"messages\":[{\"role\":\"user\",\"content\":\"Say ok\"}],\"max_tokens\":20}"

for P in "$@"; do
  echo "== proxy $P (model $MODEL)"
  rm -f /tmp/ai-check.json  # a failed request must not show the previous proxy's answer
  curl -sS -m 90 -x "http://$P:8888" -o /tmp/ai-check.json \
    -w "chat: HTTP %{http_code}, %{time_total}s\n" \
    https://openrouter.ai/api/v1/chat/completions \
    -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" -d "$BODY" || true
  head -c 200 /tmp/ai-check.json 2>/dev/null; echo
done
rm -f /tmp/ai-check.json
