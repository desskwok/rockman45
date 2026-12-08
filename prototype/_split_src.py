#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""一次性切檔器：由 index.html 位元組原樣切出 src/ 各部分 + manifest。
唔會改 index.html；唔會加任何字元。"""
import hashlib
import json
import os

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "src")
FILE = os.path.join(BASE, "index.html")
BOM = b"\xef\xbb\xbf"

# (檔名, 起始行, 結束行含) —— 行號 1-indexed，行邊界切
PLAN = [
    ("src/index.head.html", 1, 10),      # BOM + <head> ... <style>
    ("src/style.css", 11, 747),          # <style> 內容（全部 CSS）
    ("src/index.mid.html", 748, 947),    # </style> ... <script>
    ("src/game.js", 948, 4097),          # <script> 內容（全部 JS）
    ("src/index.tail.html", 4098, 4101), # </script> ... EOF
]


def main():
    with open(FILE, "rb") as f:
        data = f.read()
    orig_sha = hashlib.sha256(data).hexdigest()
    # 行起始 offset（以 b"\n" 切，保留行終結符）
    raw = data.split(b"\n")
    starts = []
    pos = 0
    for ln in raw[:-1]:
        starts.append(pos)
        pos += len(ln) + 1
    assert pos == len(data), (pos, len(data))
    total_lines = len(raw)  # 4101（尾 b"" 亦計一行）

    parts = []
    for path, l0, l1 in PLAN:
        s = starts[l0 - 1]
        e = starts[l1] if l1 < total_lines else len(data)
        chunk = data[s:e]
        full = os.path.join(BASE, path.replace("/", os.sep))
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "wb") as f:
            f.write(chunk)
        parts.append({
            "path": path,
            "start_byte": s,
            "end_byte": e,
            "start_line": l0,
            "lines": l1 - l0 + 1,
            "bytes": len(chunk),
            "keep_bom": l0 == 1,
            "brace_check": path.endswith((".css", ".js")),
        })

    manifest = {
        "source": "index.html",
        "orig_bytes": len(data),
        "orig_sha256": orig_sha,
        "note": "切點以 byte 偏移 + 行偏移記錄（原檔無 SPLIT banner，唔准加字元）；build = 原序 b\"\".join",
        "parts": parts,
    }
    with open(os.path.join(SRC, "manifest.json"), "wb") as f:
        f.write(json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8"))

    # 自我驗證：join 後要一模一樣
    joined = b"".join(open(os.path.join(BASE, p["path"].replace("/", os.sep)), "rb").read()
                      for p in parts)
    print("parts", len(parts), "joined_bytes", len(joined),
          "byte_equal", joined == data,
          "sha_equal", hashlib.sha256(joined).hexdigest() == orig_sha)
    for p in parts:
        print(p["path"], p["bytes"], "bytes", p["lines"], "lines")


if __name__ == "__main__":
    main()
