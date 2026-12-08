# 獨立挑刺：prototype/index.html 佈局改造（固定 #appbar）

審核對象：`_layout.diff`（273 行）、`index.html`（4084 行）、`index.html.bak-layout`、
`ego/chk-home.mjs`、`visual-check.mjs`、`audit_views.mjs`、`zz_fixedbar.mjs`、五份 `_m_*.log`、`_layout_report.json`。
**唔信 report，以下每條都係自己讀檔／自己計出嚟。**

行號一律指 **新檔 index.html**。

---

## 問題清單

1. **HIGH — 390px（即你自己嘅測試寬度）下第 6 粒「比賽」掣 90% 被裁走，等於冇入口**
   - 行：`328-330` `#appbar .ab-rail { display:flex; gap:8px; overflow-x:auto; ... padding:2px 2px 8px }`＋`331-332` `.hv-btn { flex:0 0 auto; min-width:62px; padding:4px 10px }`（掣在 `845`）
   - 算式（用你自己 log 反推）：`_m_fixed.log` `iii_rail_hscroll sw=843 cw=362 n=12` → 單掣 = (843−4−11×8)/12 = **62.58px**。真實 6 粒 = 6×62.58 + 5×8 + 4 = **419.5px**，但 rail clientWidth 只有 **362px**（390−28 ab-inner padding−4 rail padding）。第 6 粒起點 = 2+5×70.58 = **354.9px** → 只露出 **約 7px**（一條青邊）。320px 機更差，只見到約 4.5 粒。
   - 觸發：任何寬度 ≤ ~420px（手機會員機全部中招）；而且鐵路係 `overflow-x:auto`，手機冇 scrollbar、`scrollbar-width:thin` 亦唔顯示，用戶完全唔知右邊仲有掣。比賽頁係唯一入口（`hv-tourney` 2844），即係手機上「比賽」功能實際上封咗。
   - 重現：390×780 開首頁 → 截圖或 `rail.scrollWidth`（≈419）vs `rail.clientWidth`（362）；或者 `document.getElementById('hv-tourney').getBoundingClientRect().right` = 417 > 390。
   - 為何 8/8 過：`zz_fixedbar.mjs` 嘅 `iii_rail_hscroll` **自己 clone 咗 6 粒假掣入去**先量 `scrollWidth`（見 `for (var i=0;i<6;i++) ... r.appendChild(c)`），即係用「注入後」證明「可橫拉」，反而掩蓋咗「原本 6 粒已經唔夠位」。`chk-home #6`（`chk-home.mjs:48`）只驗 `rail.bottom <= innerHeight`，係垂直方向，同橫向溢出完全無關。
   - 應加斷言：390px 下 `scrollWidth <= clientWidth`，或 6 粒 `.hv-btn` 嘅 `right <= rail.right`。

2. **HIGH — 喺「組牌」頁撳頂欄「出戰」＝ 開一場睇唔到嘅戰鬥，草稿靜靜被丟**
   - 行：`2835-2839` `$("hv-battle").addEventListener("click", ... startBattle())`；`2824-2827` `function startBattle(){ hideHome(); restart(); }`；`2259-2268` `restart()` 只 `oppOpen=deckOpen=mapOpen=shopOpen=false`（旗標），元素層只 `$("shopview").classList.remove("open")`（2268）同 `$("mapview")...`（2325），**冇 `#deckview` / `#oppview` 嘅 classList.remove("open")**。`hideHome()`（2670-2675）只收 homeview＋tournamentview。
   - 觸發：`#deckview` z-index 100 蓋住成個 stage（`186`）；`#touchbar` z-index 99（`2395`）被壓在下面；`syncTouchbar()`（2334）見到 `battleActive=true` 會把 `#appbar` 設 `display:none`（2418）→ 頂欄連逃生出入口都消失。結果：見到組牌頁、AI 喺底下打、`deckDraft` 被 `restart()` 內 `buildDeck()` 覆蓋（2310）**冇確認就冇咗**。用戶要自己撳「返回對戰」先回到戰局（`closeDeck` 3650-3659 冇早退，會 restart），但佢唔會知。
   - 重現：開首頁 → 撳「組牌」→ 改幾張卡（唔儲存）→ 撳頂欄「出戰」→ 畫面仍然係組牌頁，但 `battleActive===true`、`#appbar` display:none、`#touchbar` 被遮；再撳「返回對戰」就見到戰局已經開始、草稿已失。
   - 註：`restart()` 呢個漏收係舊 bug（鍵盤 `r` 都踩到），但以前「出戰」掣住喺 `#homeview` 內，開組牌時 homeview 已 `display:none`，**根本撳唔到**；搬上全局頂欄後呢條路正式開通，屬本次改動引入嘅可達性。

3. **MED — `--ab-h` 只用 boot / 0ms / 300ms / resize 量，webfont 遲到就會 stale**
   - 行：`2423-2427` `syncAppbarH(){ ... ab.offsetHeight ... setProperty("--ab-h", h+"px") }`；`2436-2438` `syncAppbarH(); setTimeout(...,0); setTimeout(...,300)`；`2439` 只有 `resize`。
   - 觸發：`visual-check` 自己報 `fonts.chakra: true / loaded 12`，即係有 Chakra Petch webfont 異步載入。掣高唔係由 `min-height:38` 決定，而係內容撐出嚟（log：`battle=44, nav=[44×6]`，即 svg16+gap2+文字行高+padding8+border2）——**文字行高跟字體 metrics 走**。字體遲過 300ms 換入（慢網／首次冷快取／離線 PWA）→ appbar 實際高度變幾個 px，但 `--ab-h` 唔會再更新 → 6 個 view 頂部露出 appbar 底邊或者被壓住幾 px。
   - 重現：DevTools Network 「Slow 3G」+ Disable cache → reload → 等 `document.fonts.ready` 之後比對 `document.getElementById('appbar').offsetHeight` 同 `getComputedStyle(document.documentElement).getPropertyValue('--ab-h')`；兩者會唔一致（實測環境字體快，所以 11/11 全綠睇唔到）。
   - 修法：`document.fonts.ready.then(syncAppbarH)`，或用 `ResizeObserver` 盯 `#appbar`（一勞永逸蓋埋 pt-skin 切換、縮放）。

4. **MED — 全局橫欄撳落去「靜靜雞冇反應」：四個 view 嘅互斥守衛冇提示**
   - 行：`3202-3205`（openShop：`if (deckOpen||oppOpen||mapOpen) return;`）、`3382-3386`（openMap：`if (oppOpen||deckOpen||shopOpen) return;`）、`2003-2006`（openTournament：`if (deckOpen||oppOpen||mapOpen||shopOpen) return;`）。
   - 觸發：以前呢 6 粒掣只喺首頁出現，首頁一開子頁就收埋，所以「撳咗等於冇撳」呢個情況**根本冇機會發生**；而家條 bar 永遠喺上面，用戶喺組牌頁撳「商店／任務」、喺商店頁撳「世界地圖」、喺組牌頁撳「比賽」，全部靜默 return，冇 toast、冇震、冇 disabled 樣。
   - 重現：開首頁 → 撳「組牌」→ 撳「商店」→ 畫面零變化（`shopOpen===false`）。同一頁撳「出戰」就反而會開戰（見 #2），行為極唔一致。
   - 建議：`return` 前先 `closeX()` 再開，或者最少出個提示／`disabled` 態。

5. **LOW — 橫欄 `overflow-y:hidden` 會切走掣嘅發光／切角陰影**
   - 行：`328-330` `overflow-y: hidden; padding: 2px 2px 8px;`，而掣有 `filter: drop-shadow(0 0 5px ...)`（425）＋ `clip-path` 切角（424）。
   - 觸發：任何 viewport；drop-shadow 向上下各散 5px，rail 上邊只留 2px padding → 頂邊光暈被硬切成一條直線，同 pt-skin 其他位置嘅柔和光暈唔一致。
   - 重現：390px 開首頁，放大截圖睇 `#appbar .hv-btn` 頂邊，見到光暈齊口切斷。

6. **LOW — `#appbar .hv-btn { width: 100% }`（419-420）靠 331 嘅高特異度規則壓住，屬易碎設計**
   - 行：`419-420` `#appbar .hv-btn { ... width: 100%; ... }` vs `331` `#appbar .ab-rail .hv-btn { width: auto; ... }`。
   - 觸發：只要有人以後改動／刪走 331（例如把 rail 規則合併、或者加 media query 覆寫），`width:100%` 即刻生效 → 6 粒掣各佔 100% 闊，rail 變成 6 屏闊。呢個「靠另一條規則抵銷」嘅寫法冇測試保護（`chk-home #2` 只量高度）。
   - 重現：臨時停用 331 行 → 6 粒掣變全寬。

7. **LOW — 驗證被「遷就實現」削弱：`chk-home #6` 已失去原本保護力**
   - 行：`chk-home.mjs:48` `({ b: rail.getBoundingClientRect().bottom, vh: innerHeight })`，`ok` 條件 `b <= vh`。
   - 觸發：rail 而家係 `position:fixed` 釘喺頂，`bottom` 永遠 ≈97 < innerHeight，呢個斷言**恆真**，等於冇驗。舊版驗「首屏見得到成個 menu、唔需要捲」，新版本最需要驗嘅係「6 粒喺 390px 內橫向都放得落」（即 #1），但冇驗。
   - 重現：把 rail 改成 `width: 3000px` 都仍然 pass。

8. **LOW — `process.exit` 缺失：4 支 check 全部 exit code 124 被 timeout 殺**
   - 證據：report `anomalies[0]` 自己承認；`_m_home/_m_btn/_m_visual/_m_fixed.log` 只见 JSON、冇 exit 訊息。
   - 影響：斷言跑完先印 JSON，所以數字可信；但腳本永遠唔會自然結束 → CI 上任何「跑完之後」嘅步驟（例如比對 exit code）永遠 fail，而且真係 hang 死嗰時同「正常但唔 exit」分辨唔到。屬可持續性問題，唔影響今次結論。

9. **LOW — report 數字同 log 有輕微唔一致（唔影響功能判斷）**
   - `_layout_report.json` 寫 `build_audit.py ... views 8、shots 7`，但 `_m_audit.log` 同 `screenshots[]` 只有 **5 張**；report 自己在 `anomalies[3]` 承認 `view_opp.png`／`view_map.png` 係 23:17 舊圖 → 「8 views / 7 shots」呢個數唔係今次 build 嘅產物，唔應該當成今次證據。

---

## 我檢查過而**冇**問題嘅範圍（避免你以為漏驗）

- **CSS scope 遷移完整性**：全檔再冇任何 `#homeview .hv-{btn,menu,topbar,cur,sys,dot,sig,fill}` 殘留死規則（grep 0 命中）；`#tournamentview .hv-menu/.hv-btn`（451-452、616）完好無被誤傷；`body.pt-skin` 段（593-604）scope 已同步為 `#appbar`。
- **`hv-menu` 移除影響**：tournamentview 自己嗰個 `.hv-menu` 係 `#tournamentview` scope，不受影響；homeview 內已無 menu 子元素。
- **markup 搬遷完整性**：`#appbar` 內 6 個 id（hv-battle/map/deck/shop/quest/tourney）齊全、`#homeview` 只餘 hv-scene/hv-say/hv-card；我用 HTMLParser 驗過 div/svg 開合平衡（0 mismatch、0 未閉合）、全檔 id 無重複（=0）。
- **BOM / CRLF**：BOM=true、CRLF 4084 / LF 4084（相等，冇裸 LF）、201141 bytes，同 report 一致。
- **z-index 層序**：appbar 130 > homeview 120 > tournament 121 > 4 個子頁 100 > touchbar 99；`#grain` 290、固定 overlay 300 均 `pointer-events:none`，唔會搶撳。戰鬥時 appbar `display:none`（2418）由 `restart()`（2334）、`endGame` 路徑（1836）都會觸發，唔會蓋住戰鬥 HUD——呢點係做對嘅。
- **戰鬥路徑**：`battleActive` 只有 2265/2861/2873/4078 四處賦值，`syncTouchbar` 喺 showHome（2764）＋ restart（2334）＋ boot（2434）都叫到，入戰／離戰嗰刻 `--ab-h` 會正確重算（0 ↔ 97）。`endGame` 期間 `battleActive` 仍為 true，所以結算畫面唔會突然彈返頂欄。
- **`--ab-h` 用家**：正好 6 個 view（186/225/256/294/335/444），冇第七個該加而漏加；`var(--ab-h, 0px)` fallback 合理。
- **`tv-home` 預期值 50→40**：查 `.bak-layout:441` `#tournamentview .hv-btn { min-height: 40px }`，改前本身就係 40，舊預期 50 確係殘值，改成 40 **唔算遷就實現**，可接受。
- **`visual-check` 取樣改 `#appbar .hv-btn`**（`visual-check.mjs:24`）：仍然取到 `.primary` 嘅 8px 切角，斷言內容（`/8px/`）冇放寬 → 合理。
- **`audit_views` scope 改 null**（`audit_views.mjs:76-83`）：`measureExpr` 對 null scope 有 `: document` fallback，唔會爆；`#hv-battle` 由 homeview 元素變全局元素，量到嘅 rect 仍然有效（只係分類語意漂移，非 bug）。
- **log 數字對 report**：`_m_home` 14/14、`_m_btn` 4/4、`_m_visual` 11/11（keyframes 6）、`_m_fixed` 8/8、`_m_audit` DONE errors=[] —— 逐個對過，report 冇作數。
- **JS 綁定時序**：`dotBlink` 改找 `#appbar .hv-sys .hv-dot`（1092 附近）仍搵到；6 個 addEventListener（2835-2844）喺 DOM 之後執行，id 全部存在；handler 冇被搬遷破壞（`chk-btn` 4/4 佐證）。
