import re, io, shutil, sys
p = r"C:\Users\kwoky\Temp\rockman45\ego\_rt_test.mjs"
src = io.open(p, "r", encoding="utf-8", newline="").read()
if "SEC " in src:
    print("already instrumented"); sys.exit(0)
shutil.copyfile(p, p + ".orig")
lines = src.splitlines(True)
out = []
sec = re.compile(r"^(//\s*[A-K]\d?:\s*)")
okline = re.compile(r"^(ok\(.*\);\s*)$")
nsec = nok = 0
for ln in lines:
    out.append(ln)
    body = ln.rstrip("\r\n")
    eol = ln[len(body):] or "\n"
    m = sec.match(body)
    if m:
        tag = body.split(":")[0].replace("//", "").strip()
        out.append("console.log('SEC %s');%s" % (tag, eol)); nsec += 1
        continue
    if okline.match(body):
        out.append("console.log('RES ' + JSON.stringify(R[R.length-1]));" + eol); nok += 1
io.open(p, "w", encoding="utf-8", newline="").write("".join(out))
print("sections", nsec, "oks", nok)
