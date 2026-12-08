"""GH 上傳 v2：git add . → branch rename → commit → repo create → push → Pages。"""
import os, subprocess, sys

ROOT = r"C:\Users\kwoky\Temp\rockman45"
REPO = "rockman45"
os.chdir(ROOT)

def sh(cmd, hard=False):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True,
                       encoding="utf-8", errors="replace")
    out = (r.stdout or "").strip()
    err = (r.stderr or "").strip()
    print(f"$ {cmd}\n  rc={r.returncode}")
    if out: print("  " + out[:1500].replace("\n", "\n  "))
    if err: print("  [err] " + err[:700].replace("\n", "\n  "))
    if hard and r.returncode != 0: sys.exit(1)
    return r

# 1. add（用 . 唔係 -A）
r = sh("git add .")
n = sh("git diff --cached --name-only").stdout.count("\n") + 1
print(f"[1] staged = {n}")
if n <= 1:
    print("[1] ❌ add 仲係冇效，停")
    sys.exit(1)

# 2. 驗證冇版權物
files = sh("git diff --cached --name-only").stdout.splitlines()
bad = [f for f in files
       if f.lower().endswith((".gba", ".gbc", ".4bpp", ".8bpp", ".bin", ".zip", ".rar", ".7z"))
       or (os.path.basename(f).startswith("lz") and f.endswith(".png"))
       or (os.path.basename(f).startswith("seg") and f.endswith(".png"))
       or os.path.basename(f).startswith(("_tmp", "_probe", "_diag"))
       or "/shots/" in f.replace("\\", "/")]
if bad:
    print(f"[2] ❌ {len(bad)} 個唔該入：{bad[:10]}")
    sys.exit(1)
print(f"[2] ✅ 冇版權物/垃圾（{len(files)} 檔）")

# 3. branch rename（GitHub default = main）
sh("git branch -M main")

# 4. commit
r = sh('git commit -m "Initial commit: rockman45 prototype + acceptance tools"')
if r.returncode != 0:
    print("[4] ❌ commit 失敗"); sys.exit(1)

# 5. repo create + push（已存在就只 push）
r = sh("git remote get-url origin")
if r.returncode != 0:
    sh(f"gh repo create {REPO} --public --source . --remote origin", hard=True)
sh("git push -u origin main", hard=True)

# 6. Pages
owner = "desskwok"
sh(f"gh api -X POST repos/{owner}/{REPO}/pages -f source[branch]=main -f source[path]=/")

# 7. URL + 驗證
url = f"https://{owner}.github.io/{REPO}/"
print(f"\n[7] Pages URL : {url}")
print(f"[7] 直達 game : {url}prototype/")
