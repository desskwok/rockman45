# 二輪挑刺報告（純靜態分析）

分析員：critic2　時間：2026-12-06
範圍：`_critic2.diff`（331 行）、`_critic_review.md`（9 條）、`_fix_report.json`、`index.html`（4096 行）、`ego/*.mjs`
方法：read_file / grep / 自己計數 / `node --check`（抽出 script 134,897 字元 → SYNTAX_OK）。
**全程冇開瀏覽器、冇跑 ego-shim**。凡「動態」結論以 context 內既有實測為前提，自己推嘅一律標（估）。
行號一律指 **現檔 index.html**（除註明 `.mjs`）。

---

## A. 第一輪 9 條嘅修復狀態（逐條）

| # | 第一輪問題 | 狀態 | 依據 |
|---|---|---|---|
| 1 | 390px 第 6 粒被裁 | **部分**（390 修好，320 仍溢出，且根因判斷有偏差 → 見 F1） | 331-332、846 |
| 2 | 組牌頁撳出戰＝睇唔到嘅戰鬥 | **一半**（「睇唔到」修好；「靜靜丟草稿」仍在 → F4） | 2274-2275、2836-2839 |
| 3 | `--ab-h` webfont 後 stale | **已修，做法正確** | 2441-2442 |
| 4 | 互斥守衛靜默 return | **部分**：openShop/openMap/openTournament 有 toast；openDeck/openOpp 冇（→ F2） | 3215-3217、3395-3397、2009-2010 vs 3637-3639、2512-2514 |
| 5 | `overflow-y:hidden` 切光暈 | **未修** | 329-330（→ F8） |
| 6 | `width:100%` 靠特異度壓 | **未修，且變本加厲**（3 個屬性靠特異度） | 424-426 vs 331-332（→ F7） |
| 7 | `chk-home #6` 恆真 | **部分**：加咗 #15，但 #6 仍恆真、#15 判準偏鬆 | chk-home.mjs:48-49、尾（→ F5） |
| 8 | 4 支 check 冇 exit | **已加，但加錯**：無條件 `exit(0)`，失敗照樣綠燈 | chk-home/chk-btn/visual-check/zz_fixedbar/zz_railfit 尾（→ F3） |
| 9 | report 數字 vs log 不一致 | **處理好**：新 `_fix_report.json` 自己列出 railfit 3/4、anomalies 3 條，冇再作數 | `_fix_report.json` |

---

## B. 問題清單

### F1 — MED — 320px 溢出嘅真正根因係「世界地圖」4 字標籤，`min-width:42px` 對佢完全無效；修者只寫「可接受」冇講根因
- 行：`331-332` `#appbar .ab-rail .hv-btn { flex: 0 0 auto; width: auto; min-width: 42px; min-height: 38px; padding: 4px 5px; }`；`424-426` `#appbar .hv-btn { ... font-size: 11px; padding: 4px 6px }`；`846` `<button id="hv-map" class="hv-btn">…<span>世界地圖</span></button>`
- 算式（可自行覆核）：`flex:0 0 auto` + `width:auto` ⇒ 基準闊＝max-content，**唔會 shrink**；`min-width` 只係下限，`overflow:hidden` 只係遮 overflow，唔會換行。
  - `世界地圖` = 4 × 11px + padding 10 + border 2 = **56px**
  - 其餘 5 粒 2 字 = max(42, 22+12) = **42px**
  - 總 = 56 + 42×5 + gap 8×5 + rail padding 4 ≈ **310–313px**（＝實測 `scrollWidth` 320:313 / 390:362 的內容寬）
  - 由 390 實測 `tourneyRight=325` 反推：16 + 42 + 8 + **56** + 8 + 42×4 + 8×5 ≈ 325 ✓（若 hv-map 係 42，反推只會得 311，對唔上 325）
- 觸發：任何 ≤ 390 之前嘅窄機；320px 必中（21px 溢出要橫拉）。
- 重現：320 寬 → `document.querySelectorAll('#appbar .ab-rail .hv-btn')` 量 offsetWidth，會見到 `[42,56,42,42,42,42]`；`document.getElementById('hv-map').scrollWidth` > clientWidth 與否唔重要，重點係佢係唯一唔係 42 嘅掣。
- 後果：① 6 粒闊度唔一致（56 vs 42），視覺上「世界地圖」特別肥；② 320 溢出主因就係呢 +14px。
- 註：**即使 6 粒全部 42px，總寬 = 42×6 + 40 + 4 = 296 > 320 機可用 292**，仍然超 4px ⇒「42px 令 6 粒 390 內放得落」成立，但 320 就算改 label 都要再減 gap（8→6）或 padding 才夠。建議把 320 由「可接受」升級為「已知未修 + 有明確兩步方案」。

### F2 — MED — `openDeck` / `openOpp` 仍然靜默 return，令同一條頂欄一半有提示、一半冇
- 行：`3636-3639`（openDeck：`if (battleActive…) return; if (deckOpen) return; if (oppOpen || mapOpen || shopOpen) return;`）、`2511-2514`（openOpp 同款）；對比已修嘅 `3215-3217`、`3395-3397`、`2009-2010`
- 觸發／重現：開「世界地圖」→ 撳「組牌」→ 畫面零變化、冇 toast、冇 disabled 樣；同一刻撳「商店」就有「請先關閉目前頁面」。玩家只會覺得「組牌壞咗」。
- 附加：`2854-2855` 商店同任務**共用 `openShop`**，所以喺商店頁撳「任務」會撞 `3216 if (shopOpen) return;` 靜默（同理喺任務面板撳「商店」）。呢個同 F2 係同一類「撳咗等於冇撳」。
- 為何重要：第一輪 #4 嘅原句就係「全局橫欄撳落去靜靜雞冇反應」；6 個入口只補 3 個，等於同一 bug 留低 2.5 個出口。修者自己在 `_fix_report.json anomalies[0]` 承認，但當成「範圍外」交貨。

### F3 — MED — 5 支 check 全部無條件 `process.exit(0)`：斷言 fail 都係 exit 0，安全網由「紅燈」變「永遠綠燈」
- 證據：`ego/chk-home.mjs` 尾：`const pass=…; const total=…; console.log(JSON.stringify({pass,total,R},null,1)); process.exit(0);` — 完全冇用 `pass/total` 決定 exit code。`chk-btn.mjs`、`visual-check.mjs`、`zz_fixedbar.mjs` 同款。
- **最硬證據**：`zz_railfit.mjs` 嘅 `fit_320` 係 fail（report 自己寫 pass 3 / total 4），但同一支腳本尾照樣 `process.exit(0)` ⇒ 一支已知有 fail 嘅測試綠燈離場。
- 觸發：任何一次改動令斷言變 false → CI/腳本鏈只看 exit code 的話永遠唔會知。
- 重現：`node ego/zz_railfit.mjs; echo $?` → 0，而 stdout JSON 係 pass:3/total:4。
- 建議：`process.exit(pass === total ? 0 : 1)`。
- 另（估，屬 Node 已知行為）：Windows 上 `console.log` 寫 pipe 係異步，緊接 `process.exit()` 有機會截斷最後一段 JSON；現時 `_m_*.log` 全部完整，所以未見症狀，但屬風險。若要保險，用 `process.exitCode = …` 而唔係 `process.exit()`。

### F4 — MED — 「出戰」仍然無確認就丟未儲存草稿；`restart()` 收 view 但唔清 draft 狀態（#2 只修了一半）
- 行：`2836-2839` `function startBattle(){ hideHome(); restart(); }`；`2264-2275` restart 直接 `dvEl/ovEl.classList.remove("open")`；`3663-3666` 只有 `closeDeck()` 會 `deckDraft=null; ownedCache=null; deckCorrupt=false;`
- 觸發：開首頁 → 組牌 → 改幾張卡（未儲存）→ 撳頂欄「出戰」→ 戰局即刻開始，改動蒸發，全程冇 confirm。修好嘅只係「睇唔到場」嗰半。
- 重現：改完卡唔儲存 → 撳 hv-battle → `__t.deckDraft()`（`3932`）仍然返回舊草稿（因為冇行 closeDeck），但畫面上已經係戰鬥；再開組牌就 `deckDraft = draftFromSave()`（`3644`）覆蓋。即係「狀態殘留 + 靜默丟失」同時存在。
- 唔可以簡單改成 `closeDeck()`：`3668-3670` closeDeck 尾會 `restart()` ⇒ 遞歸。正確最小修法係 restart 內補 `deckDraft = null; ownedCache = null; deckCorrupt = false;`（同 closeDeck 對齊），或者出戰前 `if (deckOpen && dirty) confirm`。

### F5 — LOW — `chk-home #15` 用「視窗右緣」做判準，容許最多 ~51px 溢出仍然 pass；而且只驗 390
- 行：`ego/chk-home.mjs` 尾 `ok("15_rail_fit390", fit390.n===6 && fit390.rights.every(r => r <= fit390.vw), …)`
- 數：390 時最後一粒右緣 325、rail 右緣 ≈376（＝390−14），即**有 51px 鬆弛**；只要 6 粒加起來未頂到 390 就算過，即使 rail 本身已經要橫拉（`.rail-overflow` 已亮）。正確判準應係 `right <= rail.getBoundingClientRect().right` 或 `rail.scrollWidth <= rail.clientWidth + 1`。
- 另：只驗 390；320（已知未 fit）冇任何斷言，等於「已知缺口無鎖」。
- 同舊 #6（`chk-home.mjs:48-49` `geo.b <= geo.vh`，rail fixed 釘頂後恆真）並存 → #6 仍然係空斷言，只係多咗一條半鬆嘅 #15。

### F6 — LOW（潛在）— `.rail-overflow` 只喺 `syncAppbarH()` 內更新，但 `syncHomeBattleBtn()` 會改寫出戰標籤而唔重算
- 行：`2833` `b.innerHTML = '…<span>' + (act ? "返回比賽" : "出戰") + "</span>"`；`2429-2437` syncAppbarH 係唯一 toggle `.rail-overflow` 嘅地方（另有 boot/0/300/resize/fonts.ready）
- 計算：390 下「返回比賽」≈ 58.6px，總寬 ≈ 326 < 362 ⇒ **今日無症狀**，屬潛在 stale（若日後再收窄或加第 7 粒就會出現「已溢出但冇漸變提示」）。
- 建議：`syncHomeBattleBtn()` 尾加 `syncAppbarH()`（一行）。

### F7 — LOW — `#appbar .hv-btn` 同 `.ab-rail .hv-btn` 之間嘅特異度互壓由「1 個屬性」變成「3 個屬性」
- 行：`424-426` `#appbar .hv-btn { width:100%; min-height:40px; padding:4px 6px; font-size:11px }`（1 id + 1 class）vs `331-332` `#appbar .ab-rail .hv-btn { width:auto; min-width:42px; min-height:38px; padding:4px 5px }`（1 id + 2 class）
- width／min-height／padding **三個**都係靠「後面條規則特異度低」而失效；任何人日後合併／刪 331，即刻 6 粒各 100% 闊。第一輪 #6 未修，今次改 padding 令風險面擴大。建議把 rail 規則寫成 `.ab-rail .hv-btn` 唯一來源，或 `#appbar .hv-btn` 唔再宣告 width/padding。

### F8 — LOW — `#appbar .ab-rail { overflow-y: hidden; padding: 2px 2px 8px }` 切走發光（第一輪 #5 未修）
- 行：`329-330`；對應 `424-430` `filter: drop-shadow(0 0 5px …)` + `clip-path` 切角；上邊只留 2px ⇒ 光暈被切直線。320 更明顯，因為同一條右邊仲加咗 `::after` 漸變（`335-337`）蓋住尾 26px。

### F9 — LOW — 新 toast 全部省略 `err` 參數，警示同一般提示同一種青色外觀
- 行：`2719 function toast(msg, err)`；新 call `2009-2010`、`3215-3217`、`3395-3397` 全部只傳 msg。`err` 會轉紅框（`.toast.err` 746）。用法同檔內唯一舊 call `3017 toast(t, err)` 一致（唔算錯），但「戰鬥中／請先關閉」屬阻斷式提示，用 err 樣式更清楚。

### F10 — LOW — `#appbar .ab-inner` 宣告兩次（`327` 同 `333`），第二次只為 `position: relative`
- 純整潔問題，cascade 上無害（兩條都生效）。

---

## C. 我查過而**冇**問題嘅範圍（免得你以為漏驗）

- **`--ab-h` 覆蓋面**：正好 6 個 fixed 層用 `var(--ab-h, 0px)` — deckview 186／oppview 225／mapview 256／shopview 294／homeview 340／tournamentview 449，冇第七個漏、冇第八個多。
- **`--ab-h` 生命週期**：`syncTouchbar`（2423-2428）設 `ab.style.display` 後即 `syncAppbarH()`；restart 2341、showHome、boot 2446-2449、resize、`document.fonts.ready`（2441-2442）全部叫到；函數宣告提升 ⇒ `fonts.ready.then(syncAppbarH)` 喺定義前引用唔會爆。戰鬥中 `h=0`、`.rail-overflow` 因 0>1=false 自動移除，離戰重算，冇殘留。
- **第一輪 #2 的「睇唔到」半邊**：`2274-2275` 補咗 deck/opp 兩行，同 shopview 寫法一致、有 null guard；restart 內 `battleActive=true`（2270）先於收 view（2274-2275），之後 2341 `syncTouchbar()` 會把 `#appbar` 設 `display:none`、touchbar 露出 ⇒ 入戰後冇「頂欄蓋住子頁」嘅死局。
- **JS 語法**：抽出 script（134,897 字元）`node --check` → OK；冇新增 `@keyframes`（全檔仍 6 個）；BOM=true、CRLF 4096 / LF 4096（冇裸 LF）、202,340 bytes。
- **`hideHome()` 會 `closeTournament()`（2686）** ⇒ 由「比賽」頁撳商店/地圖/組牌唔會出現 z-index 121 蓋住 z 100 嘅「撳咗冇反應」陷阱，`tournamentOpen` 亦一併清；openTournament 的守衛（2010）已含全部 4 個 view，互斥表冇漏。
- **`toast()` 在多層之上可見**：`#toast-stack` z-index 250（735-737）> appbar 130 > tournamentview 121 > 子頁 100，且 bottom:24px 唔撞頂欄；deckview 開住時 toast 實測見到（context 記錄）。
- **`.rail-overflow` CSS 本身**：`335-337` 用 `::after` + 靜態漸變、`pointer-events:none`、`z-index:2`，冇新增 animation ⇒ keyframes 仍 6；只在真溢出時由 JS 加 class，390/420/500 唔會誤亮（`scrollWidth>clientWidth+1`）。`.ab-inner` 有 `position:relative`（333）⇒ 定位正確。
- **`出戰` 降級是否乾淨**：`.primary` 已由 56px/17px 改為 38px/11px/column（`432-435`），與其他掣同高；`hv-sweep` 動畫保留；`syncHomeBattleBtn` 的「返回比賽」4 字喺 42px 下限下唔會換行（max-content 58.6，height 仍 44，符合 `chk-home #2` 的 36–44 區間）。
- **markup 搬遷**：`832-853` `#appbar > .ab-inner > (.hv-topbar, .ab-rail)`，6 個 id 齊全且唯一；`#homeview`（855）只餘 scene/say/card；`#tournamentview` 自己的 `.hv-menu`（886）未被誤傷。
- **測試腳本其他部分**：`chk-home` 15 條、`chk-btn` 4 條、`visual-check` 11 條（`9_deck_navi_avatar`／`10_deck_chip_icon` 兩條係新 scope 下仍成立）、`zz_fixedbar` 8 條（`vi_no_page_overflow` 用 documentElement scrollWidth，同 rail 內部橫拉唔矛盾）；`zz_railfit` 明確驗 `overflowed===false && lastFullyVisible` ⇒ 佢 fail 係真 fail，唔係腳本壞。
- **`_fix_report.json` 誠實度**：anomalies 3 條（openDeck/openOpp 靜默、restart 未收 tournamentview、320 溢出）同我靜態核對一致；`restart` 未收 tournamentview 呢點我追過可達路徑 —— 出戰掣喺 `homeBtnTourney` 時走 `openTournament()`（2850）而唔係 restart，`hideHome()` 又會先收比賽頁 ⇒ 今日無可達路徑，同意「唔郁」。

---

## D. 一句總結

第二輪修得比第一輪紮實（`--ab-h` 生命週期、互斥 toast、fonts.ready 都係正解），但**收貨前應處理 4 個 MED**：F3（exit(0) 令安全網永遠綠燈，最易補、影響最大）、F1（320 溢出根因係 4 字標籤，方案要寫清楚）、F2（openDeck/openOpp 靜默，同一 bug 半修）、F4（出戰仍靜默丟草稿）。6 個 LOW 可以排隊。
