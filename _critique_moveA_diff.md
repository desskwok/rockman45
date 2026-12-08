# Diff — 走位升級 A（rockman45 playerAI）— 挑刺任務紙

## 背景
- 洛克人 EXE 類 6×6 格網頁遊戲。玩家企左邊 3 欄（player.c ∈ 0..2），敵人企右邊。格：`COLS=6, ROWS=3`。
- 玩家移動由 `playerAI()` 每 500ms 一個 tick 驅動；原本邏輯：同行必避（每 tick 必郁，無閘）；其餘只有 `Math.random() < min(0.9, 0.3*spdMul(save))` 時先隨機揀一個鄰格郁（無威脅概念 → 會呆企/行入彈道）。
- 子彈：`PROJ_SPEED=5.5` 格/秒，敵彈 `side==="e"`、`dir=-1`（向左飛）、`p.r` 固定。敵彈打玩家判定（stepProjs，L1824-1827）：
  - 帶：`p.c + 0.12 >= player.c - 0.35 && p.c - 0.12 <= player.c + 0.5`（即 p.c ∈ [player.c-0.47, player.c+0.62]）
  - 行：`player.r === p.r` 先 hurtPlayer；**帶一穿過（不論行）就 removeProj**（子彈過咗 player 欄位即消）。
- 敵人每 moveMs tick 隨機上下＋按 pushRate 前壓（最低 c=3）；手牌 `hand` = 5 格 string|null（card id 如 "wide"/"cannon"）。
- 本次改動目標（規格）：走位由「隨機」改為分級挑選 —— ①1.2s 前瞻威脅格（只計敵彈）優先避 ②冇威脅時戰術（敵 c≤4 前壓 → 池內優先退後 c 更細；手上有 wide/cannon → 池內優先去 enemy.r 行）③全部威脅 → 揀最早被撞時刻最遲 ④都冇 → 均勻抽。同行必避分支維持免閘，但 up/down 改經同一挑選（優先安全行）。30%×spd 行動率閘維持不變。

## 改動位置
- `prototype/src/game.js` L1580-1645：新增 `moveThreat()`、`pickMove()`，重寫 `playerAI()`。
- `prototype/src/game.js` L3868-3871（`__t` 測試掛勾區）：新增 4 行 `spawnE` / `moveThreat` / `pickMove` / `clearTimers`。

## OLD（原本 playerAI，verbatim）
```js
  function playerAI() {
    if (!player || !enemy) return;
    var dirs = [], cand;
    if (player.r === enemy.r) {
      if (player.r > 0) dirs.push({ c: player.c, r: player.r - 1 });
      if (player.r < ROWS - 1) dirs.push({ c: player.c, r: player.r + 1 });
      if (dirs.length) {
        cand = dirs[Math.floor(Math.random() * dirs.length)];
        player.c = cand.c;
        player.r = cand.r;
      }
    } else if (Math.random() < Math.min(0.9, 0.3 * spdMul(loadGame()))) {
      dirs = [];
      if (player.c > 0) dirs.push({ c: player.c - 1, r: player.r });
      if (player.c < 2) dirs.push({ c: player.c + 1, r: player.r });
      if (player.r > 0) dirs.push({ c: player.c, r: player.r - 1 });
      if (player.r < ROWS - 1) dirs.push({ c: player.c, r: player.r + 1 });
      if (dirs.length) {
        cand = dirs[Math.floor(Math.random() * dirs.length)];
        if (!(cand.c === enemy.c && cand.r === enemy.r)) {
          player.c = cand.c;
          player.r = cand.r;
        }
      }
    }
    render();
  }
```

## NEW（verbatim，現行檔）
```js
  // A 走位升級：候選格威脅 —— 敵彈向左飛，hit帶 c ∈ [cc-0.47, cc+0.62]（照 stepProjs 敵彈判定）
  // 回傳 horizon 秒內最早入帶時刻；冇威脅 = Infinity。只計 side==="e"（自己嘅彈唔算威脅）
  function moveThreat(cc, rr, horizon) {
    var best = Infinity, i, p, v, tIn, tOut;
    for (i = 0; i < projs.length; i++) {
      p = projs[i];
      if (p.side !== "e" || p.r !== rr) continue;
      v = PROJ_SPEED * (p.spd || 1);
      if (v <= 0) continue;
      tIn = (p.c - (cc + 0.62)) / v;
      if (tIn > horizon) continue;
      tOut = (p.c - (cc - 0.47)) / v;
      if (tOut < 0) continue; // 已飛過
      if (tIn < 0) tIn = 0;
      if (tIn < best) best = tIn;
    }
    return best;
  }

  // A：候選池揀一格 —— 安全優先 → 戰術（敵前壓退後／wide·cannon 對行）→ 冇安全行揀最遲被撞 → 均勻抽
  function pickMove(dirs) {
    if (!dirs.length) return null;
    var HZ = 1.2, i, safe = [], tac = [], bestEta = -1, late = [];
    for (i = 0; i < dirs.length; i++) {
      dirs[i].eta = moveThreat(dirs[i].c, dirs[i].r, HZ);
      if (dirs[i].eta === Infinity) safe.push(dirs[i]);
    }
    if (safe.length) {
      if (enemy.c <= 4) { // 敵前壓 → 池內優先退後（c 更細）
        for (i = 0; i < safe.length; i++) if (safe[i].c < player.c) tac.push(safe[i]);
      }
      if (!tac.length && (hand.indexOf("wide") >= 0 || hand.indexOf("cannon") >= 0)) {
        for (i = 0; i < safe.length; i++) if (safe[i].r === enemy.r) tac.push(safe[i]); // 主動對行
      }
      if (tac.length) safe = tac;
      return safe[Math.floor(Math.random() * safe.length)];
    }
    for (i = 0; i < dirs.length; i++) if (dirs[i].eta > bestEta) bestEta = dirs[i].eta; // 冇安全行 → 最遲被撞
    for (i = 0; i < dirs.length; i++) if (dirs[i].eta === bestEta) late.push(dirs[i]);
    return late[Math.floor(Math.random() * late.length)];
  }

  function playerAI() {
    if (!player || !enemy) return;
    var dirs = [], cand;
    if (player.r === enemy.r) {
      // 同行必避：每 tick 必郁（豁免行動率閘，維持現狀）；up/down 優先安全行（A）
      if (player.r > 0) dirs.push({ c: player.c, r: player.r - 1 });
      if (player.r < ROWS - 1) dirs.push({ c: player.c, r: player.r + 1 });
      cand = pickMove(dirs);
      if (cand) { player.c = cand.c; player.r = cand.r; }
    } else if (Math.random() < Math.min(0.9, 0.3 * spdMul(loadGame()))) {
      dirs = [];
      if (player.c > 0) dirs.push({ c: player.c - 1, r: player.r });
      if (player.c < 2) dirs.push({ c: player.c + 1, r: player.r });
      if (player.r > 0) dirs.push({ c: player.c, r: player.r - 1 });
      if (player.r < ROWS - 1) dirs.push({ c: player.c, r: player.r + 1 });
      cand = pickMove(dirs);
      if (cand && !(cand.c === enemy.c && cand.r === enemy.r)) {
        player.c = cand.c;
        player.r = cand.r;
      }
    }
    render();
  }
```

## __t 掛勾新增（L3868-3871，verbatim）
```js
    spawnE: function (o) { o = o || {}; spawnProj({ cls: "enemy", c: typeof o.c === "number" ? o.c : enemy.c + 0.5, r: typeof o.r === "number" ? o.r : player.r, dir: -1, side: "e", dmg: typeof o.dmg === "number" ? o.dmg : 8, spd: typeof o.spd === "number" ? o.spd : 1 }); return projs.length; }, // A 探針：注入敵彈（測試掛勾）
    moveThreat: function (cc, rr, h) { return moveThreat(cc, rr, h); }, // A 探針：直測威脅計算（只讀掛勾）
    pickMove: function (dirs) { return pickMove((dirs || []).map(function (d) { return { c: d.c, r: d.r }; })); }, // A 探針：直測挑選（輸入會被加 eta 故 clone）
    clearTimers: function () { clearTimers(); }, // A 探針：停四 interval 做隔離單測
```

## 環境／部署事實
- 單檔：`prototype/src/game.js`（CRLF、無 BOM）→ `prototype/_rebuild.py` + `prototype/build.py`（gate：node --check＋CRLF/BOM＋長度＋sha）→ `build/index.html`。
- 安全網：`ego/run4.py`（72 tests）、`ego/chk-btn.mjs`、`ego/chk-home.mjs`、探針 `ego/_moveA_probe.mjs`（跑法 `cd ego && node --import ./ego-shim.mjs _moveA_probe.mjs <label>`）。
- 對手 Met：moveMs900/fireMs1800/aim random；玩家 hp 1000。
- `hand.indexOf` 可能有 null 槽；`spdMul(loadGame())` 可 <1 或 >1；`enemy.c` 最低 3。

## 要你做（只讀，唔准改任何檔案）
逐項回報，每項必須寫「**邊一行 ＋ 乜情況會出事 ＋ 點重現**」，按 P0（會壞玩法/當機）／P1（錯行為但可玩）／P2（瑕疵）分級：
1. `moveThreat` 數學：tIn/tOut 符號、band 邊界、已飛過、horizon 邊界、敵彈方向假設（dir 全部 -1？有冇敵彈唔係向左？）。
2. `pickMove` 邏輯：分支次序有冇矛盾、tac 空/非空路徑、`late` fallback 有冇可能返回 null/空陣、mutate 輸入 dirs 有冇問題。
3. `playerAI` 整合：同行分支、閘、render()、原本行為有冇被改走嘅嘢（回歸風險）。
4. 掛勾 4 行：有冇生產風險（唔係測試時會唔會被玩家碰到）。
5. 規格 vs 實現：有冇偏離上面「改動目標」嘅位。
