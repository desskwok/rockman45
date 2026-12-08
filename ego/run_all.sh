#!/bin/bash
cd /c/Users/kwoky/Temp/rockman45/ego
for r in round-06 round-07 round-08 round-09; do
  echo "=== $r ==="
  timeout 100 node --import ./ego-shim.mjs "$r.mjs" 2>&1 | grep -iE '"pass"|"total"|"fail"|FAIL|Error:' | tail -6
  echo "exit=$?"
done
