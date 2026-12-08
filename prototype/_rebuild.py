import json, hashlib, os
BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "src")
MP = os.path.join(SRC, "manifest.json")
m = json.load(open(MP, encoding="utf-8"))
off = 0
line = 1
chunks = []
for p in m["parts"]:
    d = open(os.path.join(BASE, p["path"]), "rb").read()
    p["bytes"] = len(d)
    p["start_byte"] = off
    off += len(d)
    p["end_byte"] = off
    p["start_line"] = line
    p["lines"] = d.count(b"\n")
    line += p["lines"]
    chunks.append(d)
data = b"".join(chunks)
m["orig_bytes"] = len(data)
m["orig_sha256"] = hashlib.sha256(data).hexdigest()
with open(MP, "wb") as f:
    f.write(json.dumps(m, ensure_ascii=False, indent=1).encode("utf-8"))
with open(os.path.join(BASE, "index.html"), "wb") as f:
    f.write(data)
print("wrote index.html", len(data), m["orig_sha256"][:16])
