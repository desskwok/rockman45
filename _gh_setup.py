"""GH 上傳 setup：.gitignore → git init → commit → gh repo create → 開 Pages。
驗證：git ls-files 唔准見到 ROM/垃圾檔。"""
import os, subprocess, sys, io

ROOT = r"C:\Users\kwoky\Temp\rockman45"
os.chdir(ROOT)

def sh(cmd, **kw):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True, encoding="utf-8",
                       errors="replace", **kw)
    print(f"$ {cmd}\n  rc={r.returncode}")
    if r.stdout.strip(): print("  " + r.stdout.strip().replace("\n", "\n  ")[:2000])
    if r.stderr.strip(): print("  [err] " + r.stderr.strip().replace("\n", "\n  ")[:800])
    return r

# ---------- 1. .gitignore ----------
GI = r"""# === 版權物：GBA ROM 同其衍生物（絕不上傳） ===
*.gba
*.gbc
*.bin
*.4bpp
*.8bpp
lz*.png
seg*.png
sheet*.png

# === 臨時/掃描垃圾 ===
_tmp*
_probe*
_diag*
_apply*
shots/
*.bak
*.bak-*
node_modules/

# === 大檔/壓縮包（唔使入 repo） ===
*.zip
*.7z
*.rar

# === 系統/編輯器 ===
Thumbs.db
desktop.ini
.DS_Store
__pycache__/
*.pyc
"""
io.open(".gitignore", "w", encoding="utf-8", newline="\n").write(GI)
print("[1] .gitignore 寫好")

# ---------- 2. git init + add ----------
if not os.path.isdir(".git"):
    sh("git init")
sh("git add -A")

# ---------- 3. 驗證：唔准有版權/垃圾檔 ----------
r = sh("git ls-files")
files = [l.strip() for l in r.stdout.splitlines() if l.strip()]
print(f"[3] 已 add {len(files)} 個檔")
bad = [f for f in files
       if f.lower().endswith((".gba", ".gbc", ".4bpp", ".8bpp", ".bin", ".zip"))
       or os.path.basename(f).startswith("lz") and f.endswith(".png")
       or os.path.basename(f).startswith("seg") and f.endswith(".png")
       or os.path.basename(f).startswith("_tmp")
       or os.path.basename(f).startswith("_probe")
       or "/shots/" in f.replace("\\", "/")]
if bad:
    print(f"[3] ❌ 有 {len(bad)} 個唔該入嘅檔，中止：")
    for b in bad[:20]: print("   ", b)
    sys.exit(1)
print("[3] ✅ 冇版權物/垃圾檔")

# 體積
tot = sum(os.path.getsize(f) for f in files if os.path.exists(f))
print(f"[3] 合計 {tot/1024/1024:.1f} MB")

# ---------- 4. commit ----------
sh('git config user.email >/dev/null 2>&1 || git config user.email "sucrose@local"')
sh('git config user.name >/dev/null 2>&1 || git config user.name "sucrose"')
sh('git commit -m "Initial commit: rockman45 prototype + acceptance tools"')

# ---------- 5. gh auth ----------
r = sh("gh auth status")
if r.returncode != 0:
    print("[5] ❌ gh 未 login — 停，要主人手動 gh auth login")
    sys.exit(2)
# owner
r = sh("gh api user --jq .login")
owner = r.stdout.strip().splitlines()[-1] if r.returncode == 0 else None
print(f"[5] owner = {owner}")

# ---------- 6. repo create + push ----------
REPO = "rockman45"
if not os.path.isdir(f".git/refs/remotes/origin"):
    sh(f'gh repo create {REPO} --public --source . --remote origin --push')
else:
    sh("git push -u origin HEAD")

# ---------- 7. Pages ----------
sh(f'gh api -X POST repos/{owner}/{REPO}/pages -f source[branch]=main -f source[path]=/ || '
   f'gh api repos/{owner}/{REPO}/pages')

# ---------- 8. URL ----------
url = f"https://{owner}.github.io/{REPO}/"
print(f"\n[8] Pages URL: {url}")
print(f"[8] 直達 game: {url}prototype/")
