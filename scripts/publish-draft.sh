#!/bin/sh
# Push data/map.json to the draft squidmaps map in .squidmaps-draft.json.
# If that draft has expired or was claimed into an account, make a new draft.
set -e
cd "$(dirname "$0")/.."
if [ -f .squidmaps-draft.json ]; then
  ID=$(node -p "require('./.squidmaps-draft.json').id")
  TOKEN=$(node -p "require('./.squidmaps-draft.json').editToken")
  CODE=$(curl -sS -o /tmp/sq-put.json -w '%{http_code}' -X PUT "https://squidmaps.io/api/ephemeral-maps/$ID" \
    -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' --data-binary @data/map.json)
  if [ "$CODE" = "200" ]; then echo "updated https://squidmaps.io/claim/$ID"; exit 0; fi
  echo "update failed ($CODE): $(cat /tmp/sq-put.json)"
fi
curl -sS -X POST https://squidmaps.io/api/ephemeral-maps -H 'Content-Type: application/json' \
  --data-binary @data/map.json -o .squidmaps-draft.json
echo "created $(node -p "require('./.squidmaps-draft.json').url")"
