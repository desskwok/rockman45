# -*- coding: utf-8 -*-
import io

p = r'C:\Users\kwoky\SuperAgent專區\現在做緊.md'
s = io.open(p, encoding='utf-8').read()

add = (
    "\n\n## 2026-12-05 下午 — rockman45 手機連線 ✅ 收貨\n"
    "- 視覺移植全綠（90 契約 / BOM / 字體位移 0px / icon 19 / MiMo 無缺陷）；仲欠交貨前挑刺 diff 審（等主人點頭）\n"
    "- 新增開機排程 **SUGAR_11_rockman45web**（run_hidden.vbs + rockman45_web.bat，登入後 20 秒，pythonw 無窗口，Last Result 0）\n"
    "- 根因兩個：① bat 用 start \"\" pythonw → 收唔到 stderr → http.server 寫 log 抛錯空回應（已改直跑＋log 落 %TEMP%\\rockman45_web.log）② iPhone Tailscale VPN 冇開 → 100.x 冇路由（主人開返 VPN 即通）\n"
    "- 教訓：本機 curl 自己 100.x 係假證據（local delivery），要主人實際試先算\n"
    "- server: PID 16068, 0.0.0.0:8000 → http://100.89.117.76:8000/\n"
)

if 'SUGAR_11_rockman45web' not in s:
    with io.open(p, 'a', encoding='utf-8') as f:
        f.write(add)
    print('appended', len(add), 'chars')
else:
    print('already present - no change')
