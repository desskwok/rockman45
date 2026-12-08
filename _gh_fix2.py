"""GH 上傳 v3：shell=False list 形式 add（避開 cmd.exe 傳參問題）→ commit → push。"""
import os, subprocess, sys

ROOT = r"C:\Users\kwoky\Temp\rockman45"
os.chdir(ROOT)

def run(args, hard=False, show=True):
    r = subprocess.run(args, cwd=ROOT, capture_output=True, text=True,
                       encoding="utf-8", errors="replace")   # ← shell=False（list）
    out, err = (r.stdout or "").strip(), (r.stderr or "").strip()
    if show:
        print(f"$ {' '.join(args)}\n  rc={r.returncode}")
        if out: print("  " + out[:1200].replace("\n", "\n  "))
        if err: print("  [err] " + err[:600].replace("\n", "\n  "))
    if hard and r.returncode != 0: sys.exit(1)
    return r

# 1. add（list 形式）
run(["git", "add", "-A"])
staged = run(["git", "diff", "--cached", "--name-only"], show=False).stdout.splitlines()
print(f"[1] staged = {len(staged)}")
if len(staged) <= 1:
    print("[1] ❌ add 仍然冇效"); sys.exit(1)

# 2. 驗版權物
bad = [f for f in staged
       if f.lower().endswith((".gba", ".gbc", ".4bpp", ".8bpp", ".bin", ".zip", ".rar", ".7z"))
       or (os.path.basename(f).startswith("lz") and f.endswith(".png"))
       or (os.path.basename(f).startswith("seg") and f.endswith(".png"))
       or os.path.basename(f).startswith(("_tmp", "_probe", "_diag"))
       or "/shots/" in f.replace("\\", "/")]
if bad:
    print(f"[2] ❌ {len(bad)} 個唔該入：{bad[:10]}"); sys.exit(1)
tot = sum(os.path.getsize(os.path.join(ROOT, f)) for f in staged if os.path.exists(os.path.join(ROOT, f)))
print(f"[2] ✅ 冇版權物/垃圾 — {len(staged)} 檔 / {tot/1024/1024:.1f} MB")

# 3. commit + push
run(["git", "commit", "-m", "Add prototype, assets, acceptance tools, docs"], hard=True)
run(["git", "push", "origin", "main"], hard=True)

# 4. 驗證 remote 有嘢
n = run(["git", "ls-remote", "--heads", "origin"], show=False)
print(f"[4] remote refs: {n.stdout.strip()[:200]}")
print("[4] ✅ push 完成")
