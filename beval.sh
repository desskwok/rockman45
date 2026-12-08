#!/bin/bash
# usage: beval "js expression"
cd /c/Users/kwoky/.local/bin || exit 1
SID=${BSK_SID:-suok}
SYNC=$(./bsk.exe cooperate sync --session "$SID" --json 2>/dev/null)
CTX=$(printf '%s' "$SYNC" | python -c "import sys,json;d=json.load(sys.stdin);print(d['context_id'])")
OBS=$(printf '%s' "$SYNC" | python -c "import sys,json;d=json.load(sys.stdin);print(d['observation_id'])")
./bsk.exe evaluate --session "$SID" --context "$CTX" --observation "$OBS" "$1" 2>&1 | grep -v "new bsk version"
