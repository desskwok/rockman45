# 任務紙：Rockman45 兩項小改＋回歸

## 主檔
C:\Users\kwoky\Temp\rockman45\prototype\index.html
3055 行，全 CRLF，bare LF 0，node --check 現 OK。

## 測試
C:\Users\kwoky\Temp\rockman45\ego\round-06~10，現全綠 13/6/13/13/21
跑法：cd C:/Users/kwoky/Temp/rockman45/ego && python run4.py
JSON 頂層 key = pass/total/R（正則 r'"pass":\s*(\d+),\s*"total":\s*(\d+)'）

---

## 改一：主頁出戰鈕（比賽進行中變「返回比賽」）

金魚已審 14 缺口，照落，唔好重計。三個精確點（行尾 \r\n）：

### 點①
在 `  // 出戰＝現 restart 語義（起新一仗）；主頁／選單入口先收主頁` 之前插入：
- 兩行繁中註解：只掛 showHome（主頁唯一顯示點）／讀 loadGame()（migration 清洗後）／flag 判斷唔靠文字全等／try-catch 自保
- `  var homeBtnTourney = false;`
- `  function syncHomeBattleBtn() {` 內容：
  - var act = false;
  - try { var sv = loadGame(); var a = (sv && sv.tournament) ? sv.tournament.active : null;
    act = !!(a && Array.isArray(a.route) && typeof a.idx === "number" && a.idx >= 0 && a.idx < a.route.length); }
  - catch (e) { act = false; }
  - homeBtnTourney = act;
  - var b = $("hv-battle"); if (b) b.textContent = act ? "⚔ 返回比賽" : "⚔ 出戰";
  - 結束 `}`

### 點②
showHome 尾，`    syncTouchbar(); // P8：非戰鬥 hide 整條 touchbar` 後面加一行：
`    syncHomeBattleBtn(); // P8：比賽進行中出戰鈕→返回比賽`

### 點③
listener 改：
現：`$("hv-battle").addEventListener("click", function (e) { e.preventDefault(); startBattle(); });`
改：點擊時若 homeBtnTourney 為 true → openTournament()，否則 startBattle()。

### 硬規
只准呢三個點改。絕對唔准掂 startBattle()/restart()/__t.startBattle
（round-10 有 10 次 boot(startBattle) 喺 active 非 null 時跑，掂咗連環炸）。

---

## 改二：普通/集氣彈射程視覺

stepProjs 預設分支（普通/集氣彈）現判定：
`if (p.c + 0.15 >= enemy.c - 0.35 && p.c - 0.15 <= enemy.c + 0.5)`
（掂敵格左邊就爆，視覺飛唔入格）

改「彈心飛到敵格右邊界先爆」：
- 左條件 enemy.c - 0.35 → enemy.c + 0.5
- 右緩衝 enemy.c + 0.5 → enemy.c + 1

規則：
- 只改呢個預設分支。wide/bomb/homing/敵方彈四條分支一律唔准掂
- 改完確認尾除 `if (p.c > COLS + 0.5)` 冇飛過頭（敵 col5 時命中點 5.35 < 5.5 應安全，唔得就微調命中點到 enemy.c + 0.35）
- shotMissRow/MISS 分支跟同一位置觸發，照原樣

---

## 驗收（全部要做）
1. node --check（抽 <script> 內容）
2. bare LF = 0
3. 五份全綠 13/6/13/13/21。若 round 因射程時序 FAIL，只准改 setup/等待時間，斷言/期望值零改；有矛盾寫低我裁決
4. 臨時 chk-btn.mjs（round-10 同款 taskSpace/boot 骨架）驗 4 條：
   - boot 後鈕文字 = ⚔ 出戰
   - __t.joinTournament('bronze') + closeTournament 後 = ⚔ 返回比賽，且點鈕後 tournamentview open
   - abandonTournament 後 = ⚔ 出戰
   - setTourneyIdx 到 route.length 後 = ⚔ 出戰（G10 防軟鎖）

## 回報尾行
「改2項：鈕4/4、五份：13/6/13/13/X、node OK」
用繁體中文。
