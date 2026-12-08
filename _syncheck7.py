# -*- coding: utf-8 -*-
import io, re, os, subprocess, sys
p = r"C:\Users\kwoky\Temp\rockman45\prototype\index.html"
raw = open(p, "rb").read()
print("BOM", raw[:3] == b"\xef\xbb\xbf", "size", len(raw))
print("bareLF", raw.replace(b"\r\n", b"").count(b"\n"))
s = raw.decode("utf-8-sig")
blocks = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", s, re.S)
print("inline scripts", len(blocks), [len(b) for b in blocks])
d = r"C:\Users\kwoky\AppData\Local\Temp\rm45chk"
os.makedirs(d, exist_ok=True)
ok = True
for i, b in enumerate(blocks):
    fp = os.path.join(d, "s%d.mjs" % i)
    open(fp, "w", encoding="utf-8").write(b)
    r = subprocess.run(["node", "--input-type=module", "--check", fp], capture_output=True, text=True)
    print("script", i, "rc", r.returncode, r.stderr.strip()[:500])
    ok = ok and r.returncode == 0
print("transition:all count", s.count("transition:all"), s.count("transition: all"))
names = re.findall(r"@keyframes\s+([A-Za-z0-9_-]+)", s)
print("keyframes", len(names), names)
print("ALL OK" if ok else "SYNTAX FAIL")
sys.exit(0 if ok else 1)
