# Diff v2 — 挑刺 P1 修正（持槍例外）— 第二輪挑刺任務紙

## 背景（承接第一輪）
- rockman45 網頁遊戲（6×6 格，玩家 c∈0..2，COLS=6 ROWS=3）。`playerAI()` 每 500ms tick；同行必避分支（player.r === enemy.r）原本每 tick 必郁（無行動率閘）。
- 第一輪挑刺 P1：`pickMove` 戰術「手上有 wide/cannon → 去 enemy.r 對行」會被下一 tick 同行必避即刻拉走 → row ping-pong，企唔穩開炮（autoFire 700ms 節拍 vs tick 500ms）。
- 本修正＝同行必避分支加持槍例外（AI 策略層，唔改遊戲規則）。
- 相關既有事實：`hand` 5 格 string|null（"wide"/"cannon"）；`moveThreat(cc,rr,horizon)` 回傳 1.2s 內最早入帶時刻／Infinity＝冇威脅；`autoFireOn` 700ms 節拍；Met moveMs900/fireMs1800；`holdTicks` 係 IIFE scope 新 closure var（跨戰鬥持久，無 reset hook）。
- 部署：`prototype/src/game.js`（CRLF 無 BOM）→ `_rebuild.py`＋`build.py` gate → `build/index.html`。安全網：`ego/run4.py`（72）、`ego/chk-btn.mjs`、`ego/chk-home.mjs`、`ego/_moveA_probe.mjs`。

## 本次 diff（NEW，現行檔 verbatim）
新增 closure var（`pickMove` 定義之前）：
```js
  var holdTicks = 0; // A：對行持槍企穩計數（挑刺 P1 修）
```

`playerAI()` 頂部：
```js
  function playerAI() {
    if (!player || !enemy) return;
    if (player.r !== enemy.r) holdTicks = 0; // 已離開敵人行：清持槍計數
    var dirs = [], cand;
```

同行分支（原本係「直接 up/down pickMove」）改為：
```js
    if (player.r === enemy.r) {
      // 持槍例外（挑刺 P1）：手上有 wide/cannon 且現位 1.2s 內冇威脅 → 企穩最多 3 tick（1.5s）俾 autoFire 開到炮；
      // 彈一入 1.2s 窗口 moveThreat 即非 Inf，例外自動失效 → 照舊每 tick 必郁避彈
      if ((hand.indexOf("wide") >= 0 || hand.indexOf("cannon") >= 0) &&
          moveThreat(player.c, player.r, 1.2) === Infinity && holdTicks < 3) {
        holdTicks++;
      } else {
        holdTicks = 0;
        // 同行必避：每 tick 必郁（豁免行動率閘，維持現狀）；up/down 優先安全行（A）
        if (player.r > 0) dirs.push({ c: player.c, r: player.r - 1 });
        if (player.r < ROWS - 1) dirs.push({ c: player.c, r: player.r + 1 });
        cand = pickMove(dirs);
        if (cand) { player.c = cand.c; player.r = cand.r; }
      }
    } else if (Math.random() < Math.min(0.9, 0.3 * spdMul(loadGame()))) {
```
（其餘分支、`render()` 尾、`moveThreat`/`pickMove`/掛勾全部同第一輪，冇再改。）

## 驗證狀態（供參考，唔係要你信）
- `node --check` OK、build gate=OK（273,055→273,706B，sha eaf01cd2…）、run4 72/72、chk-btn/chk-home EXIT=0。
- 探針 A3（wide 手牌＋同行＋無彈）：3 tick 企穩（r=1,1,1）→ 第 4 tick 必郁 ✓；A1/A2 照舊全過。

## 要你做（只讀，唔准改任何檔案）
逐項回報「**邊一行 ＋ 乜情況會出事 ＋ 點重現**」，P0/P1/P2：
1. `holdTicks` 生命週期：有冇路徑令佢卡住（例如 >3、或歸零後唔郁、跨戰鬥殘留造成錯行為）？
2. 例外條件本身：「無威脅先 hold」有冇漏洞（例如 moveThreat 假 Infinity、敵人近戰/撞、aim=playerRow 未出生嘅彈）？hold 3 tick 期間食彈風險係咪可接受／有冇 P0 級後果？
3. 例外與其他分支交互：hold 期間 gauge/卡牌/其他系統有冇嘢靠「playerAI 每 tick 都郁」運作會壞？（例如集氣、autoFire、渲染）
4. 邊界：hand 持 wide 但 gauge 唔夠、cannon 冇子彈、gameOver/overlay 期間 hold 會點？
5. 測試掛勾／探針（probe A3 用 70ms pin loop 釘敵人）有冇令生產檔引入風險？
