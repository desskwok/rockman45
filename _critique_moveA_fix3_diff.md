# Diff v3 — 二輪挑刺 2a 修正（hold 安全距離）— 第三輪挑刺任務紙

## 背景（承接兩輪）
- rockman45 網頁遊戲（6×6 格，玩家 c∈0..2）。`playerAI()` 500ms tick；同行必避分支加持槍例外（一輪 P1 修）：手上有 wide/cannon ＋ 現位 1.2s 內無威脅 → holdTicks 積 3 tick 企穩（最多 1.5s）開炮，否則照舊每 tick 必郁。
- 二輪挑刺 P1-2a：貼身時敵彈 spawn→入帶只需 0.16s（敵 c=3 玩家 c=2、spd5.5），短過一個 tick → hold 期間「彈入窗先郁」唔切，且 hold 令玩家必定企喺敵人行 → aim=playerRow 敵人傷害期望升。
- 本修正＝hold 條件加距離限制。

## 本次 diff（NEW，現行檔 verbatim）
`playerAI()` 同行分支嘅 hold 條件由：
```js
      if ((hand.indexOf("wide") >= 0 || hand.indexOf("cannon") >= 0) &&
          moveThreat(player.c, player.r, 1.2) === Infinity && holdTicks < 3) {
```
改為：
```js
      if ((hand.indexOf("wide") >= 0 || hand.indexOf("cannon") >= 0) &&
          enemy.c - player.c >= 3 &&
          moveThreat(player.c, player.r, 1.2) === Infinity && holdTicks < 3) {
```
＋註釋更新為：
```js
      // 持槍例外（挑刺 P1/2a）：手上有 wide/cannon ＋ 敵人未貼身（距離≥3 格）＋ 現位 1.2s 內冇威脅
      // → 企穩最多 3 tick（1.5s）俾 autoFire 開到炮。彈一入 1.2s 窗口 moveThreat 即非 Inf → 失效照郁；
      // 敵人 push 到 c≤4 貼身（spawn 入帶 <500ms 短過一個 tick）→ 距離唔夠，唔 hold 照郁避彈
```
其他（`holdTicks` var、頂部歸零、pickMove/moveThreat/掛勾）冇再改。

## 相關事實
- 敵人 push 下限 c=3（前壓）；玩家 c∈0..2 → `enemy.c - player.c` 範圍 1..6。
- 敵彈 spawn 位 `enemy.c - 0.5`、速度 `PROJ_SPEED=5.5`、入帶 `p.c ≤ player.c + 0.62`。
- `holdTicks` 0..3，離開同行分支歸零；跨戰鬥持久（P2 記錄不修）。
- 驗證：node --check ✓、build gate=OK（273,875B sha ca00bf12…）、run4 72/72、chk-btn/home、探針 A1-A4 全過（A4a 強威脅必中斷 hold＋hp 無損、A4b 貼身 c=3 距離2 必郁）。
- 部署：`prototype/src/game.js`（CRLF 無 BOM）→ `_rebuild.py`＋`build.py` → `build/index.html`。

## 要你做（只讀，唔准改任何檔案）
逐項「**邊一行 ＋ 乜情況會出事 ＋ 點重現**」，P0/P1/P2：
1. 距離式 `enemy.c - player.c >= 3`：邊界值（等於3 hold、2 唔 hold）啱唔啱對應「spawn 入帶時間 vs tick 粒度」？有冇敵人 c > 玩家 c 嘅路徑令條件變負數（永不 hold）？敵人換行/前壓中途令距離由 ≥3 變 <3，holdTicks 唔歸零有冇問題（現有邏輯 holdTicks 幾時清）？
2. 距離夠但彈速非標準（spd 欄位）會唔會令「1.2s 窗口 + 距離≥3」組合仍然食彈？
3. 有冇場景：距離 ≥3 ＋ 無彈 ＋ wide —— hold 3 tick 期間敵人 push 落嚟（c 由 5→4→3）貼面，最後 1-2 tick 食彈？呢個係 P0 定 P1？
4. 驗證盲區：探針 A4 有冇 cover 唔到嘅重要回歸？
5. 整體：呢個 diff 有冇引入新問題（相對三行改動嘅面積）？
