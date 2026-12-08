# -*- coding: utf-8 -*-
import re, json, collections, io, sys, os

SRC = r"C:\Users\kwoky\Temp\rockman45\prototype\index.html"
OUTDIR = r"C:\Users\kwoky\Temp\rockman45\ego\audit_out"
os.makedirs(OUTDIR, exist_ok=True)

raw = open(SRC, "rb").read().decode("utf-8-sig", errors="replace")

# Extract all <style> blocks
styles = re.findall(r"<style[^>]*>(.*?)</style>", raw, flags=re.S | re.I)
css = "\n".join(styles)
open(os.path.join(OUTDIR, "extracted_styles.css"), "w", encoding="utf-8").write(css)

# strip comments for token parsing but keep original for line numbers
def count(items):
    c = collections.Counter(items)
    return [{"value": v, "count": n} for v, n in c.most_common()]

# ---- colors: hex ----
hexes = re.findall(r"#[0-9a-fA-F]{3,8}\b", css)
hexes_norm = [h.lower() for h in hexes]
# ---- rgba / rgb / hsl ----
funcs = re.findall(r"rgba?\([^)]*\)|hsla?\([^)]*\)", css)
funcs_norm = [re.sub(r"\s+", "", f).lower() for f in funcs]

# ---- box-shadow values (capture up to ; or }) ----
shadows = re.findall(r"box-shadow\s*:\s*([^;\}]+)", css, flags=re.I)
shadows = [re.sub(r"\s+", " ", s.strip()) for s in shadows]

# ---- clip-path polygon(...) ----
clips = re.findall(r"clip-path\s*:\s*(polygon\([^;]*?\)|inset\([^;]*?\)|circle\([^;]*?\))", css, flags=re.I)
clips = [re.sub(r"\s+", " ", c.strip()) for c in clips]

# ---- border-radius ----
radii = re.findall(r"border-radius\s*:\s*([^;\}]+)", css, flags=re.I)
radii = [re.sub(r"\s+", " ", r.strip()) for r in radii]

# ---- font-family ----
fonts = re.findall(r"font-family\s*:\s*([^;\}]+)", css, flags=re.I)
fonts = [re.sub(r"\s+", " ", f.strip()) for f in fonts]

# ---- font-size ----
sizes = re.findall(r"font-size\s*:\s*([^;\}]+)", css, flags=re.I)
sizes = [re.sub(r"\s+", " ", s.strip()) for s in sizes]

# ---- animation / keyframes ----
keyframes = re.findall(r"@keyframes\s+([A-Za-z0-9_-]+)", css)
animations = re.findall(r"animation(?:-name)?\s*:\s*([^;\}]+)", css, flags=re.I)
animations = [re.sub(r"\s+", " ", a.strip()) for a in animations]

# ---- padding / gap ----
paddings = re.findall(r"padding\s*:\s*([^;\}]+)", css, flags=re.I)
paddings = [re.sub(r"\s+", " ", p.strip()) for p in paddings]
gaps = re.findall(r"gap\s*:\s*([^;\}]+)", css, flags=re.I)
gaps = [re.sub(r"\s+", " ", g.strip()) for g in gaps]

def uniq_vals(lst):
    # preserve order unique
    seen = []; out = []
    for x in lst:
        if x not in seen:
            seen.append(x); out.append(x)
    return out

tokens = {
    "colors_hex": count(hexes_norm),
    "colors_func": count(funcs_norm),
    "shadows": count(shadows),
    "clips": count(clips),
    "radii": count(radii),
    "fonts": count(fonts),
    "sizes": count(sizes),
    "keyframes": uniq_vals(keyframes),
    "animations": count(animations),
    "paddings": count(paddings),
    "gaps": count(gaps),
    "meta": {
        "style_blocks": len(styles),
        "css_chars": len(css),
        "unique_hex": len(set(hexes_norm)),
        "unique_shadows": len(set(shadows)),
        "unique_clips": len(set(clips)),
        "unique_radii": len(set(radii)),
        "unique_sizes": len(set(sizes)),
    }
}
open(os.path.join(OUTDIR, "tokens_raw.json"), "w", encoding="utf-8").write(json.dumps(tokens, ensure_ascii=False, indent=2))
print(json.dumps(tokens["meta"], ensure_ascii=False))
print("STYLE_BLOCKS", len(styles))
print("UNIQUE_KEYFRAMES", " ".join(keyframes))
print("--- top hex ---")
for x in tokens["colors_hex"][:20]: print(x)
print("--- top func ---")
for x in tokens["colors_func"][:15]: print(x)
