#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""build.py — 將 src/ 各部分按 manifest byte 原序 join 出 build/index.html

規格（_brief_split.md v2 + critic3 fix3）:
  * 全部 binary I/O（rb/wb），零 encode/decode 重寫
  * 零生成字元：輸出 = 各段 bytes 原序 b"".join，唔加 header/分隔/尾換行
  * 切點由 src/manifest.json 嘅 byte 偏移 + 行偏移記錄（原檔無 banner，唔准加字元）
  * 切點 assert：每段大括號淨深度 == manifest 該段 brace_depth 欄位
    （IIFE 內切點可標 1，唔再一刀切封死再拆）
  * 語法／結構 gate：node --check src/game.js、尾 bytes CRLF、
    <script>/<style> 開合 tag 數同 index.html 相同、BOM、bareLF==0
  * 原子寫入：先寫 build/index.html.tmp → 驗 sha → 一致先 os.replace；
    任何 assert / 驗證 fail → 清走 tmp、exit 1、正式 build/index.html 原封不動
  * D0 = 即時三方比對：sha(build 輸出) vs sha(index.html) vs sha(server root)
    stored orig_sha256 只作輔助提示，唔係判準（C3-03）
  * 每次 build / check 都 append 一行去 build/build.log（時間戳＋三 sha＋exit＋命令）
用法:
    python build.py            # 原子寫 build/index.html（三方一致先 rename）
    python build.py --check    # 只比對，唔寫檔；三方一致 exit 0
    python build.py --no-server  # 冇 server 時只做兩方（build vs index.html）
"""
import datetime
import hashlib
import json
import os
import subprocess
import sys
import urllib.request

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "src")
OUTDIR = os.path.join(BASE, "build")
OUT = os.path.join(OUTDIR, "index.html")
TMP = OUT + ".tmp"
LOG = os.path.join(OUTDIR, "build.log")
INDEX = os.path.join(BASE, "index.html")
MANIFEST = os.path.join(SRC, "manifest.json")
SERVER_URL = os.environ.get("BUILD_SERVER_URL", "http://localhost:8000/")
BOM = b"\xef\xbb\xbf"


def load_manifest():
    with open(MANIFEST, "rb") as f:
        return json.loads(f.read().decode("utf-8"))


def read_part(rel):
    path = os.path.join(BASE, rel.replace("/", os.sep))
    try:
        with open(path, "rb") as f:
            return f.read()
    except OSError as e:
        raise SystemExit("ERROR: 讀唔到 %s（%s）" % (rel, e))


def brace_depth(data):
    """粗略大括號深度：跳過 // 行註釋、字串、template（本檔 0 backtick）"""
    depth = 0
    i = 0
    n = len(data)
    quote = None
    while i < n:
        c = data[i:i + 1]
        if quote:
            if c == b"\\":
                i += 2
                continue
            if c == quote:
                quote = None
            i += 1
            continue
        if c == b"/" and data[i:i + 2] == b"//":
            j = data.find(b"\n", i)
            i = n if j < 0 else j + 1
            continue
        if c == b"/" and data[i:i + 2] == b"/*":
            j = data.find(b"*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if c in (b'"', b"'"):
            quote = c
            i += 1
            continue
        if c == b"{":
            depth += 1
        elif c == b"}":
            depth -= 1
        i += 1
    return depth


def sha_of_bytes(data):
    return hashlib.sha256(data).hexdigest()


def sha_of_file(path):
    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(1 << 20), b""):
                h.update(chunk)
    except OSError:
        return None
    return h.hexdigest()


def fetch_server_sha(url):
    """即時攞 server root 響應 sha；連唔到回 (None, 原因)"""
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(url, timeout=4) as r:
            body = r.read()
        return sha_of_bytes(body), "http=%s bytes=%d" % (url, len(body))
    except Exception as e:  # noqa: BLE001 — 任何網絡錯都當 unavailable
        return None, "unavailable(%s)" % e


def build_bytes(m):
    """按 manifest 原序 join；同時驗 byte 長度、BOM、切點深度==manifest 標稱"""
    parts = m["parts"]
    chunks = []
    offset = 0
    for p in parts:
        data = read_part(p["path"])
        if len(data) != p["end_byte"] - p["start_byte"]:
            raise SystemExit("ERROR: %s 長度 %d != manifest %d"
                             % (p["path"], len(data), p["end_byte"] - p["start_byte"]))
        if p["start_byte"] != offset:
            raise SystemExit("ERROR: %s start_byte %d != 累計 %d"
                             % (p["path"], p["start_byte"], offset))
        if not p.get("keep_bom", False) and data.startswith(BOM):
            raise SystemExit("ERROR: %s 帶 BOM（BOM 只留主 html 開頭）" % p["path"])
        if p.get("brace_check"):
            if "brace_depth" not in p:
                raise SystemExit("ERROR: %s brace_check 但 manifest 冇 brace_depth 欄位" % p["path"])
            actual = brace_depth(data)
            if actual != p["brace_depth"]:
                raise SystemExit("ERROR: %s 大括號淨深度 %d != manifest brace_depth %d"
                                 % (p["path"], actual, p["brace_depth"]))
        offset += len(data)
        chunks.append(data)
    return b"".join(chunks)


def structural_asserts(data, m, baseline):
    """C3-05：語法／結構 gate（全部 fail-loud，唔寫檔）"""
    if len(data) != m["orig_bytes"]:
        raise SystemExit("ERROR: 合併 %d bytes != manifest orig_bytes %d"
                         % (len(data), m["orig_bytes"]))
    if data[:3] != BOM:
        raise SystemExit("ERROR: 輸出缺少 BOM")
    if not data.endswith(b"</html>\r\n"):
        raise SystemExit("ERROR: 輸出尾 bytes %r != b'</html>\\r\\n'"
                         % data[-16:])
    crlf = data.count(b"\r\n")
    bare_lf = data.count(b"\n") - crlf
    if bare_lf != 0:
        raise SystemExit("ERROR: 輸出有 %d 個 bare LF（CRLF 被破壞）" % bare_lf)
    for tag in (b"<script", b"</script", b"<style", b"</style"):
        got = data.count(tag)
        want = baseline["counts"][tag]
        if got != want:
            raise SystemExit("ERROR: 輸出 %s 數 %d != index.html %d"
                             % (tag.decode(), got, want))
    game = os.path.join(SRC, "game.js")
    r = subprocess.run(["node", "--check", game], capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit("ERROR: node --check src/game.js 失敗\n%s%s"
                         % (r.stdout, r.stderr))
    return {"crlf": crlf, "bare_lf": bare_lf}


def baseline_from_index():
    """即時由 index.html 取結構期望值（唔靠 stored sha / 常數）"""
    try:
        with open(INDEX, "rb") as f:
            idx = f.read()
    except OSError as e:
        raise SystemExit("ERROR: 讀唔到 index.html（%s）" % e)
    counts = {t: idx.count(t) for t in (b"<script", b"</script", b"<style", b"</style")}
    return {"sha": sha_of_bytes(idx), "bytes": len(idx), "counts": counts}


def three_way(sha_build, sha_index, server_sha):
    """即時三方比對；stored sha 唔參與判定"""
    vals = [v for v in (sha_build, sha_index, server_sha) if v]
    return len(set(vals)) == 1 and len(vals) == 3


def log_line(event, cmd, sha_build, sha_index, sha_server, code):
    try:
        if not os.path.isdir(OUTDIR):
            os.makedirs(OUTDIR)
        ts = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
        with open(LOG, "a", encoding="utf-8", newline="\n") as f:
            f.write("%s | event=%s | cmd=%s | sha_build=%s | sha_index=%s | "
                    "sha_server=%s | exit=%d\n"
                    % (ts, event, cmd, sha_build, sha_index, sha_server, code))
    except OSError as e:
        print("[warn] 寫唔到 build.log：%s" % e)


def main():
    m = load_manifest()
    check_only = "--check" in sys.argv
    no_server = "--no-server" in sys.argv
    cmd = "python build.py" + (" --check" if check_only else "") + (" --no-server" if no_server else "")
    data = build_bytes(m)
    base = baseline_from_index()
    stats = structural_asserts(data, m, base)
    sha_build = sha_of_bytes(data)

    server_sha, server_note = (None, "skipped(--no-server)") if no_server else fetch_server_sha(SERVER_URL)
    sha_index = base["sha"]

    print("[sha] build=%s" % sha_build)
    print("[sha] index=%s" % sha_index)
    print("[sha] server=%s (%s)" % (server_sha, server_note))
    print("[stat] bytes=%d crlf=%d bareLF=%d bom=%s orig_sha256(stored)=%s"
          % (len(data), stats["crlf"], stats["bare_lf"], data[:3] == BOM, m["orig_sha256"]))

    gate = (sha_build == sha_index) and (no_server or server_sha == sha_build)

    if check_only:
        verdict = "OK" if gate else "MISMATCH"
        print("[check] gate=%s three_way=%s" % (verdict, three_way(sha_build, sha_index, server_sha)))
        code = 0 if gate else 1
        log_line("check", cmd, sha_build, sha_index, server_sha, code)
        return code

    if not gate:
        if os.path.exists(TMP):
            os.remove(TMP)
        print("[build] gate=FAIL — 唔寫正式檔；build/index.html 保持原狀")
        log_line("build", cmd, sha_build, sha_index, server_sha, 1)
        return 1

    try:
        with open(TMP, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        tmp_sha = sha_of_file(TMP)
        if tmp_sha != sha_build:
            raise SystemExit("ERROR: tmp 讀回 sha %s != 記憶體 %s" % (tmp_sha, sha_build))
        os.replace(TMP, OUT)
    except BaseException:
        if os.path.exists(TMP):
            os.remove(TMP)
        log_line("build", cmd, sha_build, sha_index, server_sha, 1)
        raise

    print("[build] gate=OK 已原子寫入 build/index.html")
    log_line("build", cmd, sha_build, sha_index, server_sha, 0)
    return 0


if __name__ == "__main__":
    sys.exit(main())
