#!/bin/bash
# 用法: ./_dbg_run.sh <script> <out> <err>  —— 見到 pass/total 或 Error 即殺 node（shim 嘅 ws 唔會自己關，要殺）
cd /c/Users/kwoky/Temp/rockman45/ego
S=$(date +%s)
node --import ./ego-shim.mjs "$1" > "$2" 2> "$3" &
P=$!
for i in $(seq 1 150); do
  sleep 2
  if grep -q '"total"' "$2" 2>/dev/null; then break; fi
  if grep -q "Error:" "$3" 2>/dev/null; then break; fi
  if ! kill -0 $P 2>/dev/null; then break; fi
done
sleep 1
kill -9 $P 2>/dev/null
wait $P 2>/dev/null
echo "elapsed=$(( $(date +%s) - S ))s"
