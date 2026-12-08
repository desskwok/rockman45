# -*- coding: utf-8 -*-
"""_ms_diag.py — 純唯讀診斷：server 服務緊邊份檔 + build.py/manifest 合併行為。
只讀檔、唔寫任何現有檔案（除本 script 自身同 curl 暫存去 %TEMP%）。
"""
import hashlib, io, json, os, subprocess, sys, tempfile, urllib.request

ROOT = r"C:\Users\kwoky\Temp\rockman45"
PROTO = os.path.join(ROOT, "prototype")
SRC = os.path.join(PROTO, "src")
TMP = os.path.join(os.environ.get("LOCALAPPDATA", tempfile.gettempdir()), "Temp")


def sha16(b):
    return hashlib.sha256(b).hexdigest()[:16]


def sha(b):
    return hashlib.sha256(b).hexdigest()


def info(label, data):
    return "%-46s size=%-7d lines=%-5d moveStyle=%-3d tourneyOnly=%-3d sha16=%s" % (
        label, len(data), data.count(b"\n"), data.count(b"moveStyle"),
        data.count(b"tourneyOnly"), sha16(data))


print("=" * 100)
print("1) SERVER 8000")
print("=" * 100)
out = subprocess.run(["netstat", "-ano"], capture_output=True).stdout.decode(
    "utf-8", "replace")
pids = sorted({ln.split()[-1] for ln in out.splitlines()
               if ":8000" in ln and "LISTENING" in ln.upper()})
print("netstat :8000 LISTENING pids =", pids)
ps = ("Get-CimInstance Win32_Process -Filter \"%s\" | Select-Object ProcessId,"
      "ParentProcessId,Name,ExecutablePath,CommandLine | Format-List"
      % " or ".join("ProcessId=%s" % p for p in pids))
raw = subprocess.run(["powershell.exe", "-NoProfile", "-Command", ps],
                     capture_output=True, text=True, encoding="utf-8", errors="replace").stdout
print(raw.replace("\r", ""))
try:
    import psutil
    for p in pids:
        try:
            pr = psutil.Process(int(p))
            print("  pid %s cwd = %s" % (p, pr.cwd()))
        except Exception as e:
            print("  pid %s cwd ERR %s" % (p, e))
except ImportError:
    print("  (psutil 未裝)")

print("\n-- 路徑歸屬探測（邊個 root 對得上）--")
for u in ("/", "/index.html", "/build/index.html", "/src/game.js",
          "/prototype/", "/prototype/index.html", "/src/manifest.json"):
    dst = os.path.join(TMP, "_ms_probe.html")
    r = subprocess.run(["curl", "-s", "-o", dst, "-w", "%{http_code}",
                        "--max-time", "6", "http://localhost:8000" + u],
                       capture_output=True, text=True)
    body = b""
    if os.path.exists(dst):
        body = open(dst, "rb").read()
    print("  %-24s http=%-4s %s" % (u, r.stdout.strip() or "ERR", info("", body).strip()))

print("\n-- curl 8000 root vs 兩個 index.html --")
b_srv = urllib.request.build_opener(urllib.request.ProxyHandler({})).open(
    "http://localhost:8000/", timeout=8).read()
b_idx = open(os.path.join(PROTO, "index.html"), "rb").read()
b_bld = open(os.path.join(PROTO, "build", "index.html"), "rb").read()
for lab, d in (("curl http://localhost:8000/", b_srv),
               ("prototype/index.html", b_idx),
               ("prototype/build/index.html", b_bld)):
    print("  " + info(lab, d))
print("  server == prototype/index.html ? ", sha(b_srv) == sha(b_idx))
print("  server == build/index.html ?     ", sha(b_srv) == sha(b_bld))
print("  prototype/index.html == build ?  ", sha(b_idx) == sha(b_bld))

print("\n-- Temp 底下 size>100000 嘅 .html（搵 sha16=3c07c4b01774b794 / 246060B）--")
targets = set()
for base in (r"C:\Users\kwoky\Temp", r"C:\Users\kwoky\OneDrive\桌面"):
    for dp, dn, fn in os.walk(base):
        dn[:] = [d for d in dn if d not in ("node_modules", ".git")]
        for f in fn:
            if f.lower().endswith((".html", ".htm")):
                p = os.path.join(dp, f)
                try:
                    if os.path.getsize(p) > 100000:
                        b = open(p, "rb").read()
                except OSError:
                    continue
                print("  %-72s size=%-7d moveStyle=%-3d sha16=%s"
                      % (p.replace(base, "…"), len(b), b.count(b"moveStyle"), sha16(b)))
                targets.add(sha16(b))
print("  有冇 3c07c4b01774b794 ? ", "3c07c4b01774b794" in targets)
print("  有冇 any 246060 bytes ? 見上表")

print()
print("=" * 100)
print("2) MANIFEST vs 實際")
print("=" * 100)
mb = open(os.path.join(SRC, "manifest.json"), "rb").read()
print("manifest.json size = %d bytes" % len(mb))
m = json.loads(mb.decode("utf-8"))
print("orig_bytes=%d orig_sha256=%s" % (m["orig_bytes"], m["orig_sha256"]))
print("\nparts:")
acc = 0
for p in m["parts"]:
    data = open(os.path.join(PROTO, p["path"].replace("/", os.sep)), "rb").read()
    span = p["end_byte"] - p["start_byte"]
    print("  %-22s start=%-7d end=%-7d span=%-7d real=%-7d lines mf=%-5d real=%-5d "
          "delta_bytes=%+d delta_lines=%+d start_ok=%s"
          % (p["path"], p["start_byte"], p["end_byte"], span, len(data),
             p["lines"], data.count(b"\n"), len(data) - span,
             data.count(b"\n") - p["lines"], p["start_byte"] == acc))
    if p["path"] == "src/game.js":
        print("     -> game.js: manifest 記 %d bytes / %d 行；實際 %d bytes / %d 行；"
              "bytes 差 %+d（+%.2f%%）、行數差 %+d"
              % (span, p["lines"], len(data), data.count(b"\n"),
                 len(data) - span, (len(data) - span) / span * 100.0,
                 data.count(b"\n") - p["lines"]))
        print("     -> 之後所有 part 嘅 start_byte 理論上要 shift +%d" % (len(data) - span))
    acc += span
print("\n  合計 span 累加 = %d ; orig_bytes = %d ; 相符=%s" % (acc, m["orig_bytes"], acc == m["orig_bytes"]))
print("  實際 parts 合併 bytes = %d ; 預期 orig_bytes = %d (因為 build.py 會 assert 相等)"
      % (sum(len(open(os.path.join(PROTO, p["path"].replace("/", os.sep)), "rb").read())
              for p in m["parts"]), m["orig_bytes"]))

print()
print("=" * 100)
print("3) 模擬 build.py build_bytes() 檢查（唯讀，唔執行 build.py）")
print("=" * 100)
offset = 0
fail = 0
for p in m["parts"]:
    data = open(os.path.join(PROTO, p["path"].replace("/", os.sep)), "rb").read()
    # build.py:126
    if len(data) != p["end_byte"] - p["start_byte"]:
        print("  BUILD.PY:126 FAIL  %s 長度 %d != manifest %d  -> SystemExit"
              % (p["path"], len(data), p["end_byte"] - p["start_byte"]))
        fail += 1
    # build.py:129
    if p["start_byte"] != offset:
        print("  BUILD.PY:129 FAIL  %s start_byte %d != 累計 offset %d -> SystemExit"
              % (p["path"], p["start_byte"], offset))
        fail += 1
    offset += len(data)
total = offset
if total != m["orig_bytes"]:
    print("  BUILD.PY:148 FAIL  合併 %d bytes != manifest orig_bytes %d -> SystemExit" % (total, m["orig_bytes"]))
    fail += 1
print("  => 預計 build.py 會喺第 126 行即刻 SystemExit，總共 %d 個 assert 會 fail" % fail)

print()
print("=" * 100)
print("4) build.log 尾 40 行")
print("=" * 100)
log = os.path.join(PROTO, "build", "build.log")
if os.path.exists(log):
    lines = io.open(log, encoding="utf-8", errors="replace").read().splitlines()
    print("  log 共 %d 行, mtime=%s" % (len(lines),
          __import__("datetime").datetime.fromtimestamp(os.path.getmtime(log)).isoformat()))
    for ln in lines[-40:]:
        print("  " + ln)
else:
    print("  MISSING", log)
