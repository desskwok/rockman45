import io
lines = io.open("C:/Users/kwoky/mmkb_reg.md", encoding="utf-8", errors="replace").read().splitlines()
st = en = None
for i, l in enumerate(lines):
    if l.startswith("####") and "Rockman EXE 4.5" in l:
        st = i
    elif st is not None and l.startswith("####") and i > st:
        en = i
        break
seg = lines[st:(en if en is not None else len(lines))]
print("SEG", st, en, len(seg))
for l in seg:
    if l.startswith("|") and "**" in l:
        print(l)
