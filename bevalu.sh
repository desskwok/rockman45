#!/bin/bash
# unverified eval with fresh context (page may be animating)
cd /c/Users/kwoky/.local/bin || exit 1
SID=${BSK_SID:-suok}
./bsk.exe cooperate wait --session "$SID" --timeout-ms 25000 --json >/dev/null 2>&1
SYNC=$(./bsk.exe cooperate sync --session "$SID" --json 2>/dev/null)
CTX=$(printf '%s' "$SYNC" | python -c "import sys,json;print(json.load(sys.stdin)['context_id'])")
./bsk.exe evaluate --session "$SID" --context "$CTX" --unverified "$1" 2>&1 | grep -v "new bsk version"
