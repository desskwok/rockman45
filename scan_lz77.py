# -*- coding: utf-8 -*-
"""GBA ROM LZ77(type 0x10) 掃描：搵真壓縮 gfx 塊 → 解壓 → 4bpp → png"""
import os, json, subprocess
from pathlib import Path

WORK = Path(r"C:\Users\kwoky\Temp\rockman45")
ROM = WORK / "Rockman EXE 4.5 - Real Operation (Japan).gba"
data = ROM.read_bytes()
N = len(data)
GBAGFX = str(WORK / "gbagfx.exe")

def lz_decompress(src, pos):
    """照 gbagfx LZDecompress 邏輯；成功回傳 (dest, end_pos)，失敗回傳 None"""
    if pos + 4 > N or src[pos] != 0x10:
        return None
    dest_size = src[pos+1] | (src[pos+2] << 8) | (src[pos+3] << 16)
    if not (64 <= dest_size <= 4_000_000):
        return None
    p = pos + 4
    dest = bytearray()
    try:
        while len(dest) < dest_size:
            if p >= N:
                return None
            flags = src[p]; p += 1
            for i in range(8):
                if flags & 0x80:
                    if p + 1 >= N:
                        return None
                    b1, b2 = src[p], src[p+1]; p += 2
                    block_size = (b1 >> 4) + 3
                    dist = (((b1 & 0xF) << 8) | b2) + 1
                    start = len(dest) - dist
                    if start < 0:
                        return None
                    for j in range(block_size):
                        dest.append(dest[start + j])
                        if len(dest) == dest_size:
                            break
                else:
                    if p >= N:
                        return None
                    dest.append(src[p]); p += 1
                if len(dest) == dest_size:
                    return bytes(dest), p
                flags = (flags << 1) & 0xFF
    except Exception:
        return None
    return None

hits = []
i = 0
while i < N - 4:
    if data[i] == 0x10:
        r = lz_decompress(data, i)
        if r is not None:
            dest, end = r
            csize = end - i
            # 合理性：壓縮率唔好太誇張（dest/csize 1.05-64 倍常見）
            ratio = len(dest) / csize
            if 1.0 <= ratio <= 64:
                hits.append({"offset": i, "csize": csize, "dsize": len(dest), "ratio": round(ratio, 2)})
                i = end  # 塊內唔再掃
                continue
    i += 1

print(f"LZ blocks found: {len(hits)}", flush=True)
(WORK / "lz_blocks.json").write_text(json.dumps(hits, indent=1), encoding="utf-8")

# 對每塊：解壓 data 寫 .4bpp → gbagfx 轉 png（width 64）
made = 0
for n, h in enumerate(hits):
    r = lz_decompress(data, h["offset"])
    if r is None:
        continue
    dest, _ = r
    bpp = WORK / f"lz{n:03d}.4bpp"
    png = WORK / f"lz{n:03d}.png"
    bpp.write_bytes(dest)
    # width 64px（4bpp → 32 bytes/行）；高度自動
    subprocess.run([GBAGFX, str(bpp), str(png), "-width", "64"],
                   capture_output=True, timeout=60)
    if png.exists():
        made += 1
    bpp.unlink(missing_ok=True)
print(f"png made: {made}", flush=True)

# 摘要寫檔
lines = [f"{h['offset']:#08x} c={h['csize']} d={h['dsize']} r={h['ratio']}" for h in hits]
(WORK / "lz_summary.txt").write_text("\n".join(lines), encoding="utf-8")
print("DONE", flush=True)
