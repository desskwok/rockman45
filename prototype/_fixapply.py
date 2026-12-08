import io
p = r"C:\Users\kwoky\Temp\rockman45\prototype\_apply_muzzle_v4.py"
s = io.open(p, encoding="utf-8", newline="").read()
lines = s.replace("\r\n", "\n").split("\n")
out = []
i = 0
while i < len(lines):
    ln = lines[i]
    if ln.startswith('src = io.open(P, "r", encoding="utf-8", newline="").read()'):
        out.append('src = io.open(P, "r", encoding="utf-8", newline="").read().replace("\\r\\n", "\\n")')
        i += 3  # 跳過被弄壞嘅兩行殘留
        continue
    if ln.startswith('io.open(P, "w", encoding="utf-8", newline="").write('):
        out.append('io.open(P, "w", encoding="utf-8", newline="").write(src.replace("\\n", "\\r\\n"))')
        i += 3
        continue
    out.append(ln)
    i += 1
io.open(p, "w", encoding="utf-8", newline="\n").write("\n".join(out))
print("\n".join(out[4:10]))
print("...")
print("\n".join(out[-4:]))
