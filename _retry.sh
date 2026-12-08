#!/bin/bash
# usage: ./_retry.sh "<js expression>"
EXPR="$1"
for i in $(seq 1 12); do
  OBS=$(bsk cooperate sync --session jiqj --json 2>/dev/null | python -c "import sys,json;print(json.load(sys.stdin)['observation_id'])" 2>/dev/null)
  if [ -z "$OBS" ]; then sleep 2; continue; fi
  OUT=$(bsk evaluate --session jiqj --observation "$OBS" "$EXPR" 2>&1)
  if ! echo "$OUT" | grep -q "^error:"; then
    echo "OK_TRY$i:"
    echo "$OUT" | grep -v "new bsk version"
    exit 0
  fi
  sleep 2
done
echo "FAILED"
echo "$OUT" | tail -4
