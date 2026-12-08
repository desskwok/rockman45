# brief-fx4 — 搬 BATTLE FX LAB 個 4 個低風險效果入 rockman45

## 目標（搬 4 個，全部零 keyframes）
A. hitstop — 受擊定格 0.1s（打擊感靈魂）
B. HP 面板受擊閃 — .hp-block 受擊閃紅（panelFlash）
C. 毛玻璃 — topbar backdrop-filter:blur(10px)
D. 漸變文字 — 標題/大字 background-clip:text + linear-gradient

## 限制
- 零新增 @keyframes（rockman45 契約 keyframes=0）
- 唔改戰鬥核心傷害/勝負邏輯
- 編碼保 CRLF+BOM（bytes→decode utf-8→改→寫 bytes）
- :8000 server / index.html.bak-layout 唔准掂

## 唔做咩（FX LAB 有但我哋已有或另開 spec）
- Canvas 粒子（火花/煙/彈道）→ 高風險，另開 spec
- Web Audio 音效 → 我們已有 sfx()
- 傷害跳字 → 我們已有 fx()
- 部位破壞 anatomy → 高風險，另開 spec

## 成功點驗（全綠先交）
- chk_visual_v1 12/12、run4 72/72、5 支 check（railfit 唯一紅 fit_320）
- _rt_test 39/39、three_way gate=OK、:8000 回 200
- spawn 挑刺子 AI 對 diff
