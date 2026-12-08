#!/bin/bash
# usage: q.sh "<js expr>"
SID=fyjs
out=$(bsk sync --session $SID --json 2>/dev/null)
oid=$(printf '%s' "$out" | python -c "import sys,json;print(json.load(sys.stdin).get('observation_id',''))")
bsk evaluate --session $SID --observation "$oid" "$1" 2>&1 | grep -v "^A new bsk version"
