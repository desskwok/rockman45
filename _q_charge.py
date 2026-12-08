import io, re, os
G = r"C:\Users\kwoky\Temp\rockman45\prototype\src\game.js"
t = io.open(G, encoding="utf-8").read()
lines = t.split("\n")

def show(label, pat, ctx=6):
    print(f"\n##### {label} #####")
    hits = 0
    for i, l in enumerate(lines):
        if re.search(pat, l):
            hits += 1
            for j in range(max(0, i - 1), min(len(lines), i + ctx)):
                print(f"  {j+1}|{lines[j]}")
            print("  ---")
            if hits >= 4: break
    if hits == 0: print("  (no hit)")

show("fxSpawn 定義 + append 目標", r"function fxSpawn", 14)
show("fxWrap / fxLayer 定義", r"(fxWrap|fxLayer)\s*=|getElementById\(.fx")
show("chargeStart 設值", r"chargeStart\s*=\s*[^=]", 3)
show("fxChargeUpdate call site", r"fxChargeUpdate\(", 2)
