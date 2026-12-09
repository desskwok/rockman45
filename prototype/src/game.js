(function () {
  "use strict";

  var COLS = 6, ROWS = 3;
  var PLAYER_MAX = 1000, ENEMY_MAX = 1000;
  var BUSTER_CD = 700, CHIP_CD = 600;
  var AUTO_MS = 700;           // B：自動普攻節奏 = BUSTER_CD
  var AUTO_CHARGE_TAX = 350;   // B：每發自動普攻延後充能 350ms（≈50% 充能率）
  var autoFireAcc = 0;
  var autoFireOn = true; // B：自動攻擊開關（預設開；__t.setAuto 供測試隔離）
  var CHARGE_MS = 1500; // 自動集氣時間（普通射 10 傷 → 集氣 40 傷）
  var DECK_SIZE = 36; // 單一真相：P6 加卡時改呢度
  var REG_CAP = 10;   // Regular 起步容量 10 MB（MMKB 4.5 起步值來源未記載，照 brief 寫死）
  var booms = [], chargeStart = 0, pauseAt = 0; // pauseAt：組牌／揀對手頁開頁時間（暫停期間凍結充能同冷卻）
  var PROJ_SPEED = 5.5;
  var PLAYER_PROJ_MUL = 1.5;   // C：玩家側彈速 ×1.5（乘性；敵側唔郁）
  var HOMING_TRACK = 2.2 * PLAYER_PROJ_MUL;  // homing 追蹤率跟住倍率（挑刺 fix）

  // P3 對手庫：只讀常數，唔准 mutate（AI 參數差異＝技能）
  // P8 D：12 對手＝2 保留（met/quick）＋8 新＋2 升級（guts/shadow）；skillFx 驅動行為、skill＝顯示標籤
  // tourneyOnly＝只經比賽路線出場，唔入自由對戰清單（保持舊四卡 UI 不變）
  var OPPONENTS = [
    { id: "met", name: "Met", color: "#ff4d5e", hp: 800, moveMs: 900, fireMs: 1800, pushRate: 0.2, aim: "random", dmg: 10, skill: "", skillFx: "", moveStyle: "turtle" },
    { id: "guts", name: "GutsMan", color: "#ff9c40", hp: 1400, moveMs: 1100, fireMs: 2000, pushRate: 0.35, aim: "playerRow", dmg: 16, skill: "前壓猛", skillFx: "hammer", moveStyle: "rush" },
    { id: "quick", name: "QuickMan", color: "#4da3ff", hp: 1000, moveMs: 500, fireMs: 1000, pushRate: 0.1, aim: "random", dmg: 8, skill: "快", skillFx: "", moveStyle: "rhythm" },
    { id: "shadow", name: "ShadowMan", color: "#a06bff", hp: 1200, moveMs: 700, fireMs: 1400, pushRate: 0.3, aim: "playerRow", dmg: 14, skill: "隱身", skillFx: "invisible", moveStyle: "rush" },
    { id: "fire", name: "FireMan", color: "#ff6a00", hp: 1100, moveMs: 900, fireMs: 1600, pushRate: 0.25, aim: "random", dmg: 12, skill: "大火柱", skillFx: "bigshot", moveStyle: "rhythm", tourneyOnly: true },
    { id: "aqua", name: "AquaMan", color: "#1e88e5", hp: 1200, moveMs: 1000, fireMs: 1700, pushRate: 0.5, aim: "playerRow", dmg: 14, skill: "強推", skillFx: "push", moveStyle: "rush", tourneyOnly: true },
    { id: "wood", name: "WoodMan", color: "#2e7d32", hp: 1300, moveMs: 1300, fireMs: 2000, pushRate: 0.3, aim: "random", dmg: 10, skill: "種子", skillFx: "seed", moveStyle: "turtle", tourneyOnly: true },
    { id: "elec", name: "ElecMan", color: "#fdd835", hp: 1100, moveMs: 900, fireMs: 1400, pushRate: 0.2, aim: "random", dmg: 10, skill: "麻痺", skillFx: "stun", moveStyle: "turtle", tourneyOnly: true },
    { id: "ice", name: "IceMan", color: "#81d4fa", hp: 1200, moveMs: 900, fireMs: 1600, pushRate: 0.25, aim: "random", dmg: 12, skill: "冰緩", skillFx: "slow", moveStyle: "turtle", tourneyOnly: true },
    { id: "star", name: "StarMan", color: "#ffd700", hp: 1000, moveMs: 800, fireMs: 1200, pushRate: 0.2, aim: "random", dmg: 10, skill: "隕石", skillFx: "meteor", moveStyle: "rhythm", tourneyOnly: true },
    { id: "wind", name: "WindMan", color: "#26c6da", hp: 1200, moveMs: 1000, fireMs: 1500, pushRate: 0.4, aim: "playerRow", dmg: 12, skill: "吸風", skillFx: "vacuum", moveStyle: "rush", tourneyOnly: true },
    { id: "forte", name: "Forte", color: "#b71c1c", hp: 2000, moveMs: 800, fireMs: 1800, pushRate: 0.3, aim: "playerRow", dmg: 16, skill: "黑暗彈幕", skillFx: "darkness", moveStyle: "rush", tourneyOnly: true }
  ];

  // P8 比賽路線（固定序、逐場解鎖）：12 對手全落路線；won 存 oppId
  var TOURNEY_ROUTES = {
    bronze: ["met", "quick", "guts"],
    silver: ["fire", "aqua", "wood", "elec"],
    gold:   ["ice", "star", "wind", "shadow", "forte"]
  };
  var TOURNEY_LEVELS = ["bronze", "silver", "gold"];
  // 場勝／大獎（每 level 大獎只發一次，場勝無限次）；c＝隨機卡數
  // 已知設計（挑刺 #5 不修）：棄賽可重報、場勝獎可無限刷 Z——平衡問題已知，暫按現設計保留
  var TOURNEY_META = {
    bronze: { name: "🥉 初級", win: { z: 200, sh: 0, c: 0 },  big: { z: 500,  sh: 0,  c: 0 } },
    silver: { name: "🥈 中級", win: { z: 400, sh: 5, c: 0 },  big: { z: 1000, sh: 20, c: 0 } },
    gold:   { name: "🥇 高級", win: { z: 800, sh: 10, c: 1 }, big: { z: 2000, sh: 50, c: 1 } }
  };

  // P4 世界地圖：只讀常數，唔准 mutate
  var MAP_NODES = [
    { id: "n1", name: "港灣碼頭", type: "event",  next: "n2" },
    { id: "n2", name: "廢工場",   type: "event",  next: "n3" },
    { id: "n3", name: "中央高架", type: "rest",   next: "n4" },
    { id: "n4", name: "地下通道", type: "event",  next: "n5" },
    { id: "n5", name: "數據塔",   type: "battle", next: "n6" },
    { id: "n6", name: "終點站",   type: "boss",   next: "done" }
  ];

  // P4 預製事件池：只讀；eff 全 optional
  var EVENTS = [
    { id: "supply", text: "路邊一個半開嘅補給箱，入面閃住微光。",
      choices: [
        { label: "撬開（+80 Z／-50 HP）", eff: { z: 80, hp: -50 }, result: "箱入面有 80 Z，但陷阱擦傷你 50 HP。" },
        { label: "無視離開", eff: {}, result: "你決定唔冒險，繞過補給箱。" }
      ] },
    { id: "signal", text: "廢棄終端播出斷續嘅異常訊號。",
      choices: [
        { label: "追蹤訊號（+3 碎片／-30 HP）", eff: { s: 3, hp: -30 }, result: "追到訊號源，拾得 3 塊數據碎片，但被殘餘電流灼傷 30 HP。" },
        { label: "切斷電源（+20 Z）", eff: { z: 20 }, result: "你拆走終端零件，賣得 20 Z。" }
      ] },
    { id: "merchant", text: "一名流浪商人推住貨車經過。",
      choices: [
        { label: "幫忙搬貨（+60 Z／+1 碎片）", eff: { z: 60, s: 1 }, result: "商人多謝你，畀咗 60 Z 同一塊碎片。" },
        { label: "拒絕（安全離開）", eff: {}, result: "你搖頭離開，冇賺冇蝕。" }
      ] },
    { id: "virus", text: "一堆病毒殘骸仲喺度放電。",
      choices: [
        { label: "淨化殘骸（+2 碎片／-40 HP）", eff: { s: 2, hp: -40 }, result: "你淨化殘骸，取得 2 塊碎片，但被電擊扣 40 HP。" },
        { label: "繞路（冇收穫）", eff: {}, result: "你兜路行，避開咗殘骸。" }
      ] },
    { id: "cache", text: "牆入面嵌住一個晶片快取匣。",
      choices: [
        { label: "下載資料（+40 Z）", eff: { z: 40 }, result: "你下載咗快取資料，兌換得 40 Z。" },
        { label: "格式化（+2 碎片）", eff: { s: 2 }, result: "你格式化快取匣，抽出 2 塊乾淨碎片。" }
      ] },
    { id: "survivor", text: "一名導航員被困喺瓦礫下面。",
      choices: [
        { label: "救援（+30 Z／+2 碎片／-20 HP）", eff: { z: 30, s: 2, hp: -20 }, result: "你救出導航員，佢送你 30 Z 同 2 塊碎片；你擦傷 20 HP。" },
        { label: "無視（安全離開）", eff: {}, result: "你行開咗，冇人知。" }
      ] }
  ];

  // mb＝Regular 容量式 MB（MMKB 4.5 初始 folder 表）；// MB推測＝同名表推算，未核實
  var CHIP_DEFS = {
    cannon: { name: "Cannon", kind: "shot", dmg: 30, mb: 8, info: "傷害 30（直線到敵半場盡頭）" },
    wide:   { name: "Wide Shot", kind: "shot", dmg: 20, mb: 20, info: "傷害 20（命中 ±1 行擴散）" }, // MB推測
    bomb:   { name: "Bomb", kind: "bomb", dmg: 40, mb: 11, info: "傷害 40（3×3 範圍，燒 1 秒）" }, // MB推測
    recover:{ name: "Recovery", kind: "heal", heal: 50, mb: 24, info: "回復 50 HP" },
    widesword: { name: "Wide Sword", kind: "melee", dmg: 30, mb: 16, info: "斬擊 30（面前 1-2 格×3 行，即時）" },
    spread:    { name: "Spread", kind: "spread", dmg: 15, mb: 10, info: "3 發直彈各 15 傷（行夾邊去重）" }, // MB推測
    homing:    { name: "Homing", kind: "homing", dmg: 25, mb: 15, info: "追蹤彈 25（行自動收斂追敵）" }, // MB推測
    barrier:   { name: "Barrier", kind: "shield", mb: 7, info: "擋下一擊（吸收傷害）" },
    panelgrab: { name: "Panel Grab", kind: "panelgrab", mb: 6, info: "搶對手 1 格變己方（可走入敵半場）" },
    panelout:  { name: "Panel Out", kind: "panelout", mb: 6, info: "破壞面前 1 格變禁行（雙方不可行）" }
  };

  // P6 任務表：只讀常數；type 對應 progress.counts 嘅欄
  var QUESTS = [
    { id: "q1", title: "首勝", type: "wins", target: 1, reward: { z: 100 } },
    { id: "q2", title: "三勝", type: "wins", target: 3, reward: { z: 300 } },
    { id: "q3", title: "探險家（清 3 節點）", type: "mapcleared", target: 3, reward: { s: 2 } },
    { id: "q4", title: "事件處理（完成 2 事件）", type: "events", target: 2, reward: { z: 200 } },
    { id: "q5", title: "Boss 獵人（贏 2 Boss）", type: "bosses", target: 2, reward: { s: 3, card: { id: "bomb", n: 1 } } },
    { id: "q6", title: "五勝", type: "wins", target: 5, reward: { z: 500 } }
  ];

  // P6 對換表：2 碎片 → 1 張（10 款全換，含地形 chip）
  var EXCHANGE = ["cannon", "wide", "bomb", "recover", "widesword", "spread", "homing", "barrier", "panelgrab", "panelout"];

  // P6 強化表：上限／每級價（價 = cost × 下一級）
  var SHOP = {
    hp:  { label: "HP 上限 +100", stat: "hp",  max: 5, cost: 200 },
    atk: { label: "攻擊 +10%",   stat: "atk", max: 5, cost: 300 },
    spd: { label: "速度 +8%",    stat: "spd", max: 3, cost: 500 }
  };

  var player, enemy, hand, deck, gauge, selected;
  var busterUntil, chipUntil, gameOver;
  var projs = [], burns = [];
  var timers = [];
  var cells = [];
  // 地形權屬 state：0 無主／1 己方／2 禁行（平行陣列；restart 重建）
  var terrain = [];
  var terrainUntil = []; // F4：每格地形到期時刻（0＝唔到期）；與 terrain 平行
  var TERRAIN_BLOCK_MS = 5000; // F4：panelout 禁行／panelgrab 己方格一律 5 秒（防敵永久卡死）
  function resetTerrain() {
    var r, c;
    terrain = [];
    terrainUntil = [];
    for (r = 0; r < ROWS; r++) {
      terrain[r] = [];
      terrainUntil[r] = [];
      for (c = 0; c < COLS; c++) { terrain[r][c] = 0; terrainUntil[r][c] = 0; }
    }
  }
  // F4：到期同步——到點就清返 0 並 re-apply class（blockedAt／ownedAt／terrainTick 共用）
  function syncTerrainAt(r, c) {
    if (!(terrain[r] && terrain[r][c])) return;
    var u = (terrainUntil[r] && terrainUntil[r][c]) || 0;
    if (u && Date.now() >= u) {
      terrain[r][c] = 0;
      terrainUntil[r][c] = 0;
      applyTerrainClass(r, c);
    }
  }
  // F4：每幀掃到期（就算冇人 query 該格，class 都會即時 re-apply）
  function terrainTick() {
    var r, c;
    for (r = 0; r < ROWS; r++) {
      if (!terrain[r]) continue;
      for (c = 0; c < COLS; c++) if (terrain[r][c]) syncTerrainAt(r, c);
    }
  }
  function blockedAt(r, c) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
    syncTerrainAt(r, c); // F4：到期當 0
    return !!(terrain[r] && terrain[r][c] === 2);
  }
  function ownedAt(r, c) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
    syncTerrainAt(r, c); // F4：玩家格同款，到期當 0
    return !!(terrain[r] && terrain[r][c] === 1);
  }
  function applyTerrainClass(r, c) {
    var el = cells[r] && cells[r][c];
    if (!el) return;
    el.classList.remove("terr-p", "terr-b");
    var t = terrain[r] && terrain[r][c];
    if (t === 1) el.classList.add("terr-p");
    else if (t === 2) el.classList.add("terr-b");
  }
  function applyAllTerrain() {
    var r, c;
    for (r = 0; r < ROWS; r++)
      for (c = 0; c < COLS; c++) applyTerrainClass(r, c);
  }
  // 玩家可否踏入：敵半場只准入己方格；禁行一律唔得
  function playerCanEnter(r, c) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
    if (blockedAt(r, c)) return false;
    if (c <= 2) return true;
    return ownedAt(r, c);
  }
  function filterPlayerDirs(dirs) {
    var out = [], i, d;
    for (i = 0; i < dirs.length; i++) {
      d = dirs[i];
      // F5：同行 up/down（唔跨欄）只攔禁行、唔要求己方格；只對 c+1 跨欄入敵半場要求權屬
      if (d.c > player.c) { if (playerCanEnter(d.r, d.c)) out.push(d); }
      else if (!blockedAt(d.r, d.c)) out.push(d);
    }
    return out;
  }
  function filterBlockedDirs(dirs) {
    var out = [], i;
    for (i = 0; i < dirs.length; i++)
      if (!blockedAt(dirs[i].r, dirs[i].c)) out.push(dirs[i]);
    return out;
  }
  // load clamp：目標格唔合法（禁行／半場權屬唔啱）→ 沿行搵最近合法格；
  // F1：玩家只可落 c<=2 或 ownedAt 格、敵人只可落 c>=3 格；一個都冇 → 翻返原位（唔亂搬）
  function clampOffBlocked(pos, fallbackC, fallbackR) {
    var d, nc, origC = pos.c, origR = pos.r, isP = (pos === player);
    function legal(c) {
      if (blockedAt(pos.r, c)) return false;
      if (isP) return c <= 2 || ownedAt(pos.r, c);
      return c >= 3;
    }
    if (legal(pos.c)) return pos;
    for (d = 1; d <= COLS; d++) {
      nc = pos.c - d;
      if (nc >= 0 && legal(nc)) { pos.c = nc; return pos; }
      nc = pos.c + d;
      if (nc < COLS && legal(nc)) { pos.c = nc; return pos; }
    }
    pos.c = origC; pos.r = origR; // 都唔得：翻返原位（fallback 參數保留相容，但唔跨半場硬搬）
    return pos;
  }
  var _cellXYCache = null; // 批 C 修：格中心相對 #grid-wrap 快取（入戰/resize 建一次，避每幀 getBoundingClientRect）
  var lastCC = -1, lastSC = -1; // 上次加 charge／shielded 嘅玩家格 index（免每幀全掃 DOM）
  var lastPoseIdx = -1; // 上次立繪擺位格 index（變格先寫 style）
  var _hitstopUntil = 0; // FX4-A：受擊定格截止時間
  var _lastPHp = -1, _lastEHp = -1; // FX4-B：HP 閃追蹤
  function hitstop(ms) { _hitstopUntil = Date.now() + Math.min(ms || 90, 130); } // 挑刺#4: 封頂130ms，防意外每幀 call 致 loop 長停
  var rafLast = 0;
  var deckOpen = false, deckDraft = null;
  // P4 地圖狀態
  var mapOpen = false, mapFromOpp = false;
  var pendingEvent = null; // { node: "<節點id>", def: EVENTS[i] }
  var mapBattleNode = null; // 由地圖開嘅 battle/boss 節點 id（防非地圖仗亂推進）
  var mapResult = "";
  var ownedCache = null, deckCorrupt = false;
  var deckReg = "", regMsg = ""; // 組牌頁草稿 Regular id／紅字提示（跨 render 保留，唔靠 DOM）
  var shopOpen = false, curMaxHp = PLAYER_MAX; // P6：商店開關＋per-frame 用嘅 HP 上限快取
  var homeOpen = false, battleActive = false; // P7a：Pet 主頁開關＋是否有戰局進行中
  var testForceView = false; // P8：test-only 逃生門（__t.openX(true) 專用），正常入口唔會 bypass guard
  var tournamentOpen = false; // P8：比賽頁開關
  var tourneyMatch = null;     // P8：進行中嘅比賽場次 {level, oppId, idx, route, replay}；null＝非比賽戰
  // P8 D：skillFx 執行狀態（每次 restart 重建）
  var skill = null, seeds = [], stunUntil = 0, slowUntil = 0, invisUntil = 0;
  var vacuum = null; // {until, dir, tickAt, nextDmg}
  var testForceOpp = null; // P8：test-only 強制對手（__t.setOpp），繞過解鎖校驗
  var rtOpen = false; // 2026-12-06 撤退：確認框開住＝戰鬥暫停（frame／鍵盤全凍結）
  var manualSkillTick = false; // test-only：用過 __t.tickSkill 之後，frame 唔再自動推進技能，時間由測試嘅 tick 決定

  function $(id) { return document.getElementById(id); }

  // 批 C：綠點閃爍（opacity transition ＋ 定時切 .dim；主頁唔開就唔動）
  (function dotBlink() {
    var dot = document.querySelector("#appbar .hv-sys .hv-dot");
    if (!dot) return;
    setInterval(function () {
      var ab = $("appbar");
      if (!ab || ab.style.display === "none") { dot.classList.remove("dim"); return; }
      dot.classList.toggle("dim");
    }, 700);
  })();

  // 牌組有效判定（buildDeck 與 ensureDeck 共用）：格式啱＋每款唔超擁有數
  function deckWithinOwned(d, owned) {
    var cnt = {}, i, k;
    for (i = 0; i < d.length; i++) cnt[d[i]] = (cnt[d[i]] || 0) + 1;
    for (k in cnt) {
      if (!Object.prototype.hasOwnProperty.call(cnt, k)) continue;
      if (cnt[k] > clampOwned(owned ? owned[k] : 0)) return false;
    }
    return true;
  }
  function validDeck(d, owned) {
    return Array.isArray(d) && d.length === DECK_SIZE &&
      d.every(function (x) { return typeof x === "string" && !!CHIP_DEFS[x]; }) &&
      deckWithinOwned(d, owned || {});
  }

  function buildDeck() {
    var i, j, d = null, owned = null;
    try {
      var s = loadGame();
      d = (s && s.collection) ? s.collection.deck : null;
      owned = (s && s.collection) ? s.collection.owned : null;
    } catch (e) { d = null; owned = null; }
    // 有效判定：格式啱＋長度啱＋每張認得＋唔超過擁有數（手改超額視為無效）
    if (validDeck(d, owned || {})) {
      var valid = d.slice();
      for (i = valid.length - 1; i > 0; i--) {
        var k1 = Math.floor(Math.random() * (i + 1));
        var t1 = valid[i]; valid[i] = valid[k1]; valid[k1] = t1;
      }
      return valid;
    }
    // fallback：補返舊 8 款原有張數（5/4/4/4/4/3/3/4＝31 張，唔好削）；
    // 新 2 款（panelgrab/panelout）嘅額外張數用抽卡池補夠 DECK_SIZE（36）
    var f = [];
    var oldDeck = [["cannon", 5], ["wide", 4], ["bomb", 4], ["recover", 4],
                   ["widesword", 4], ["spread", 3], ["homing", 3], ["barrier", 4]];
    var terrPool = ["panelgrab", "panelout"];
    for (i = 0; i < oldDeck.length; i++)
      for (j = 0; j < oldDeck[i][1]; j++) f.push(oldDeck[i][0]);
    for (j = 0; j < terrPool.length; j++) f.push(terrPool[j]); // 新 2 款各 1
    while (f.length < DECK_SIZE) f.push(terrPool[Math.floor(Math.random() * terrPool.length)]);
    for (i = f.length - 1; i > 0; i--) {
      var k = Math.floor(Math.random() * (i + 1));
      var t = f[i]; f[i] = f[k]; f[k] = t;
    }
    return f;
  }

  function drawToFull() {
    var drew = 0, i;
    for (i = 0; i < hand.length && deck.length > 0; i++) {
      if (hand[i] === null) { hand[i] = deck.pop(); drew++; }
    }
    return drew;
  }

  function buildGrid() {
    var grid = $("grid"), r, c;
    grid.innerHTML = "";
    cells = [];
    for (r = 0; r < ROWS; r++) {
      cells[r] = [];
      for (c = 0; c < COLS; c++) {
        var d = document.createElement("div");
        d.className = "cell " + (c < 3 ? "side-p" : "side-e");
        d.dataset.c = c;
        d.dataset.r = r;
        var n = document.createElement("div");
        n.className = "navi";
        n.innerHTML = '<i class="sp-fin"></i><i class="sp-helm"></i><i class="sp-visor"></i>' +
          '<i class="sp-core"></i><i class="sp-arm l"></i><i class="sp-arm r"></i>' +
          '<i class="sp-leg l"></i><i class="sp-leg r"></i>';
        d.appendChild(n);
        grid.appendChild(d);
        cells[r][c] = d;
      }
    }
    applyAllTerrain(); // buildGrid 尾段統一 re-apply（restart 重建後地形 class 唔流失）
  }

  function cellSize() {
    var g = $("grid");
    return { w: g.clientWidth / COLS, h: g.clientHeight / ROWS };
  }

  function spreadRows(pr) {
    var rows = [], seen = {}, cand = [pr - 1, pr, pr + 1], i;
    for (i = 0; i < cand.length; i++) {
      if (cand[i] >= 0 && cand[i] <= 2 && !seen[cand[i]]) { seen[cand[i]] = 1; rows.push(cand[i]); }
    }
    return rows;
  }

  // 唯一真相：render 預覽同命中判定共用（金魚審查建議）
  function chipCells(type) {
    var pr = player.r, pc = player.c, out = [], rr, cc, btc, rows, i;
    if (type === "recover" || type === "barrier") return [{ r: pr, c: pc }];
    if (type === "panelgrab") return [{ r: enemy.r, c: enemy.c }]; // 目標格定死：搶對手脚下
    if (type === "panelout") {
      if (pc >= COLS - 1) return []; // F2：面前冇格（c=5）→ 唔 clamp 落自己脚下；highlight 唔好誤導
      return [{ r: pr, c: pc + 1 }]; // 目標格定死：面前 1 格
    }
    if (type === "widesword") {
      for (rr = Math.max(0, pr - 1); rr <= Math.min(2, pr + 1); rr++)
        for (cc = pc + 1; cc <= Math.min(5, pc + 2); cc++) out.push({ r: rr, c: cc });
      return out;
    }
    if (type === "cannon") {
      for (cc = pc + 1; cc <= 5; cc++) out.push({ r: pr, c: cc });
      return out;
    }
    if (type === "homing") {
      for (cc = pc + 1; cc <= 5; cc++) out.push({ r: enemy.r, c: cc });
      return out;
    }
    if (type === "spread") {
      rows = spreadRows(pr);
      for (i = 0; i < rows.length; i++)
        for (cc = pc + 1; cc <= 5; cc++) out.push({ r: rows[i], c: cc });
      return out;
    }
    if (type === "bomb") {
      btc = Math.min(Math.max(enemy.c, pc + 2), 5);
      for (rr = Math.max(0, pr - 1); rr <= Math.min(2, pr + 1); rr++)
        for (cc = Math.max(0, btc - 1); cc <= Math.min(5, btc + 1); cc++) out.push({ r: rr, c: cc });
      return out;
    }
    // wide（預設）
    for (rr = Math.max(0, pr - 1); rr <= Math.min(2, pr + 1); rr++)
      for (cc = pc + 1; cc <= 5; cc++) out.push({ r: rr, c: cc });
    return out;
  }

  function cellHit(type) {
    var list = chipCells(type), i;
    for (i = 0; i < list.length; i++)
      if (list[i].r === enemy.r && list[i].c === enemy.c) return true;
    return false;
  }

  function render() {
    var r, c, i, rr, cc;
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        var n = cells[r][c].querySelector(".navi");
        n.className = "navi";
      }
    }
    cells[player.r][player.c].querySelector(".navi").className = "navi player" + (player.shield ? " shielded" : "");
    cells[enemy.r][enemy.c].querySelector(".navi").className = "navi enemy" + (invisUntil > Date.now() ? " invis" : "");

    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS; c++) {
        cells[r][c].classList.remove("burning");
      }
    }
    // charge／shielded 只跟玩家格走：記住上次格 index，變位先清舊格（唔再每幀 querySelectorAll）
    var pIdx = player.r * COLS + player.c;
    if (lastCC >= 0 && lastCC !== pIdx) cells[(lastCC / COLS) | 0][lastCC % COLS].classList.remove("charge");
    if (lastSC >= 0 && lastSC !== pIdx) cells[(lastSC / COLS) | 0][lastSC % COLS].classList.remove("shielded");
    lastCC = pIdx; lastSC = pIdx;
    // 視覺 v1 修：立繪企喺玩家格（左中→translate -50%,-100% 落格底）；只喺變格先寫 style，零 rect 讀取
    if (lastPoseIdx !== pIdx && player) {
      lastPoseIdx = pIdx;
      var _pim = $("playerPose");
      if (_pim) {
        var _pq = cellXY(player.c, player.r), _ps = cellSize();
        _pim.style.left = _pq.x + "px";
        _pim.style.top = (_pq.y + _ps.h / 2) + "px";
        posePlaced = true;
        cachePoseRect();   // P1-1：只喺轉格呢個分支讀 rect（唔係每幀）
      }
    }
    for (i = 0; i < burns.length; i++) {
      cells[burns[i].r][burns[i].c].classList.add("burning");
    }
    for (rr = 0; rr < ROWS; rr++)
      for (cc = 0; cc < COLS; cc++) cells[rr][cc].classList.remove("pv", "boom", "seedcell");
    for (i = 0; i < seeds.length; i++) cells[seeds[i].r][seeds[i].c].classList.add("seedcell");
    if (selected >= 0 && hand[selected] && !gameOver) {
      var pvList = chipCells(hand[selected]), pi;
      for (pi = 0; pi < pvList.length; pi++) cells[pvList[pi].r][pvList[pi].c].classList.add("pv");
    }
    for (i = 0; i < booms.length; i++)
      for (rr = 0; rr < booms[i].cells.length; rr++)
        cells[booms[i].cells[rr].r][booms[i].cells[rr].c].classList.add("boom");
    var pcell = cells[player.r][player.c];
    pcell.classList.toggle("charge", Date.now() - chargeStart < CHARGE_MS);
    pcell.classList.toggle("shielded", !!player.shield);

    $("p-hp-text").textContent = player.hp + " / " + curMaxHp;
    $("e-hp-text").textContent = enemy.hp + " / " + enemy.maxHp;
    var _wv = enemyWave(), _wt = $("wave-tag");
    if (_wt) { _wt.textContent = "WAVE " + _wv + " / 4"; _wt.classList.toggle("hot", _wv >= 3); }
    fxChargeUpdate(Date.now()); // FX pack：集氣收集／儲滿保持（純視覺）
    $("p-hp-fill").style.width = (player.hp / curMaxHp * 100) + "%";
    $("e-hp-fill").style.width = (enemy.hp / enemy.maxHp * 100) + "%";

    if (_lastPHp >= 0 && player.hp < _lastPHp) hpFlash("p-hp-fill"); // FX4-B
    if (_lastPHp >= 0 && player.hp > _lastPHp) spawnHeal(player.c, player.r); // FX pack：回血粒子＋光環

    _lastPHp = player.hp;

    if (_lastEHp >= 0 && enemy.hp < _lastEHp) hpFlash("e-hp-fill"); // FX4-B

    _lastEHp = enemy.hp;
    $("hp-bottom").textContent = "HP：玩家 " + player.hp + " / " + curMaxHp +
      "｜敵方 " + enemy.hp + " / " + enemy.maxHp;

    $("gauge-fill").style.width = gauge + "%";
    $("gauge-text").textContent = gauge + "%";

    renderHand();
    renderStatus();
  }

  function renderHand() {
    var h = $("hand"), i;
    h.innerHTML = "";
    for (i = 0; i < 5; i++) {
      var d = document.createElement("div");
      var type = hand[i];
      d.className = "chip" + (type ? "" : " empty") + (selected === i && type ? " sel" : "");
        var html = '<div class="key">[' + (i + 1) + ']</div>';
      if (type) {
        var def = CHIP_DEFS[type];
        html += '<div class="nm">' + def.name + "</div>";
        html += '<div class="dmg">' + def.info + "</div>";
        if (selected === i) html += '<div class="sel-tag">已選</div>';
      } else {
        html += '<div class="nm">（空）</div>';
      }
      d.innerHTML = html;
      if (type) {
        d.dataset.chip = type;
        // 卡面：深色遮罩 + SVG 原比例（contain），文字仍可讀
        // 地形 chip 冇新 SVG → renderHand 特判 CSS 漸變 fallback（唔准空白卡）
        if (type === "panelgrab" || type === "panelout") {
          d.style.backgroundImage = (type === "panelgrab")
            ? "linear-gradient(135deg, rgba(61,139,255,.5), rgba(6,9,15,.92) 55%), linear-gradient(180deg, #1a3a6b, #0d1f3c)"
            : "linear-gradient(135deg, rgba(255,80,80,.4), rgba(6,9,15,.92) 55%), linear-gradient(180deg, #3a1a1a, #150a0a)";
        } else {
          d.style.backgroundImage = 'linear-gradient(rgba(6,9,15,.74), rgba(6,9,15,.74)), url("assets/chips/chip_' + type + '.svg")';
        }
      }
      h.appendChild(d);
    }
  }

  function renderStatus() {
    var now = Date.now();
    var b = Math.max(0, busterUntil - now);
    var c = Math.max(0, chipUntil - now);
    var be = $("cd-buster"), ce = $("cd-chip");
    if (busterUntil < now) { be.textContent = "Buster 就緒"; be.className = "ok"; }
    else { be.textContent = "Buster 冷卻中"; be.className = "busy"; }
    if (c > 0) { ce.textContent = "Chip 冷卻 " + (c / 1000).toFixed(1) + "s"; ce.className = "busy"; }
    else { ce.textContent = "Chip 就緒"; ce.className = "ok"; }

    var si = $("sel-info");
    if (selected >= 0 && hand[selected]) {
      var def = CHIP_DEFS[hand[selected]];
      si.textContent = "已選：" + def.name + "（" + def.info + "）";
    } else {
      si.textContent = "未選 chip";
    }

    var tip = $("charge-tip");
    if (tip) {
      if (Date.now() - chargeStart >= CHARGE_MS) {
        tip.textContent = (busterUntil > now) ? "⚡集氣完成·冷卻中" : "⚡集氣完成（Z=40 傷）";
      } else tip.textContent = "⚡充能中…";
    }
  }

  // 視覺 v1：主角三態立繪（idle/shoot/hit）——全 JS timer，零 keyframes
  var POSE_SRC = { idle: "assets/poses/player_idle.png", shoot: "assets/poses/player_shoot.png", hit: "assets/poses/player_hit.png" };
  var poseState = "idle", poseTimer = 0, chipInfoPressAt = 0;
  function setPlayerPose(state, ms) {
    var img = $("playerPose");
    if (!img) return;
    if (state === "shoot" && poseState === "hit") return; // 受擊優先於射擊
    poseState = state;
    var src = POSE_SRC[state];
    if (src && img.getAttribute("src") !== src) img.setAttribute("src", src);
    if (poseTimer) { clearTimeout(poseTimer); poseTimer = 0; }
    if (state !== "idle" && ms > 0) {
      poseTimer = setTimeout(function () { poseTimer = 0; setPlayerPose("idle", 0); }, ms);
    }
  }
  function poseShoot() { setPlayerPose("shoot", 200); } // FX5: 槍口火光移除（setTimeout(50) 同 pose timer 競爭致 idleAt 遲 50ms；射擊視覺靠 .proj 拖尾）
  function poseHit() { setPlayerPose("hit", 350); }
  /* ===== brief muzzle_anchor v4：角色錨點（立繪矩形 ＋ 每角色 muzzle 百分比）=====
     P1-4：內嵌常量＝build 產物唯一正式來源（build.py 只 byte-join src/ parts，唔 copy json）；
     characters.json 只服務標定工具；fetch 到就覆寫（server root = prototype/ → 路徑必須 src/characters.json，P1-3）。 */
  var MUZZLE_DEF = { player: [0.9989, 0.2908] };   // 0.9989 = 895/896（PNG 最右實心 column）；0.2908 = 349/1200
  var MUZZLE = { player: MUZZLE_DEF.player.slice() };
  var poseRectCache = null, muzzleReady = false, posePlaced = false, muzzleWarned = false, cuReadyShown = false;
  try {
    fetch("src/characters.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return;
      for (var k in j) {
        var mm = j[k] && j[k].muzzle;
        if (mm && mm.length === 2 && isFinite(mm[0]) && isFinite(mm[1])) MUZZLE[k] = [+mm[0], +mm[1]];
      }
    }).catch(function () {});
  } catch (e) {}   // file:// 單檔 build：fetch 被 CORS 擋 → 用內嵌常量（唔會 fallback 舊路）
  // P1-1：只喺 render 轉格／resize／img load 讀 rect，唔准每幀讀；P1-2：width===0（src 未 decode）唔覆寫
  function cachePoseRect() {
    var img = $("playerPose"), gw = $("grid-wrap");
    if (!img || !gw || !posePlaced) return;
    var ir = img.getBoundingClientRect();
    if (!ir.width || !ir.height) return;
    var gr = gw.getBoundingClientRect();
    poseRectCache = { x: ir.left - gr.left, y: ir.top - gr.top, w: ir.width, h: ir.height }; // P0-2：一律減 gw rect
    var expect = 896 / 1200, ratio = ir.width / ir.height;
    if (!muzzleWarned && Math.abs(ratio - expect) / expect > 0.05) {   // P0-3：寬高比偏離 5% → 警報
      muzzleWarned = true;
      if (window.console && console.warn) console.warn("[muzzle] 立繪寬高比偏離 896/1200 超 5%：" + ratio.toFixed(4));
    }
    muzzleReady = true;
  }
  (function () { // 預載：三張圖隨戰鬥頁 DOM 一齊存在
    for (var k in POSE_SRC) { var pi = new Image(); pi.src = POSE_SRC[k]; }
    var pim = $("playerPose");
    if (pim) pim.addEventListener("load", function () { cachePoseRect(); });   // P1-2：decode 完補讀一次
  })();

  function spawnProj(o) {
    var el = document.createElement("div");
    el.className = "proj " + o.cls;
    $("grid-wrap").appendChild(el);
    o.el = el;
    o.prev = o.c;
    if (o.side === "p" && muzzleReady && player) {   // P0-1：只喺呢度算一次，存彈身
      var _m = poseAnchor();
      if (_m) { var _q0 = cellXY(o.c, o.r); var _qp = cellXY(player.c, player.r); o.ax = _m.mx - _q0.x; o.ay = _m.my - _qp.y; }   // P1-1 fix：ay 基準＝玩家行（唔係彈自己行），防 spread 多行塌成一條線
    }
    projs.push(o);
    placeProj(o);
  }

  /* 批 C 修：入戰／resize 時量一次，記低每格中心相對 #grid-wrap 嘅座標；之後純算術，唔再每幀 getBoundingClientRect */
  function buildCellXYCache() {
    var gw = $("grid-wrap"), r, c;
    _cellXYCache = null;
    if (!gw) return;
    var gRect = gw.getBoundingClientRect(), arr = [], ok = true;
    for (r = 0; r < ROWS; r++) {
      arr[r] = [];
      for (c = 0; c < COLS; c++) {
        var el = cells[r] && cells[r][c];
        if (!el) { ok = false; arr[r][c] = null; continue; }
        var cr = el.getBoundingClientRect();
        if (!cr.width) { ok = false; arr[r][c] = null; continue; }
        arr[r][c] = { x: cr.left - gRect.left + cr.width / 2, y: cr.top - gRect.top + cr.height / 2 };
      }
    }
    _cellXYCache = ok ? arr : null; // 有任何格未 render → 整份 cache 作廢，行退化公式
    lastPoseIdx = -1; // 格座標變咗（入戰／resize）→ 下一幀重擺立繪
    poseRectCache = null; // resize：立繪矩形一併作廢（下一幀 render 331 分支重讀）
  }
  function cellXY(c, r) {
    // FX-smooth：保留小數，唔再 Math.round 到整數格；喺相鄰格中心之間雙線性插值（純繪製，狀態層 c/r 不變）
    if (c < 0) c = 0; else if (c > COLS - 1) c = COLS - 1;
    if (r < 0) r = 0; else if (r > ROWS - 1) r = ROWS - 1;
    var c0 = Math.floor(c), r0 = Math.floor(r);
    var c1 = c0 < COLS - 1 ? c0 + 1 : c0, r1 = r0 < ROWS - 1 ? r0 + 1 : r0;
    var fc = c - c0, fr = r - r0, _s = null;
    function _cen(ri, ci) {
      if (_cellXYCache && _cellXYCache[ri] && _cellXYCache[ri][ci]) return _cellXYCache[ri][ci];
      if (!_s) _s = cellSize();
      return { x: ci * _s.w + _s.w / 2, y: ri * _s.h + _s.h / 2 };
    }
    var a = _cen(r0, c0);
    if (!fc && !fr) return { x: a.x, y: a.y };
    var b = _cen(r0, c1);
    var x0 = a.x + (b.x - a.x) * fc, y0 = a.y + (b.y - a.y) * fc;
    if (!fr) return { x: x0, y: y0 };
    var d = _cen(r1, c0), e = _cen(r1, c1);
    var x1 = d.x + (e.x - d.x) * fc, y1 = d.y + (e.y - d.y) * fc;
    return { x: x0 + (x1 - x0) * fr, y: y0 + (y1 - y0) * fr };
  }

  /* 立繪錨點（#grid-wrap 相對）：mx/my = 槍口，cy = 立繪矩形中心 Y */
  function poseAnchor() {
    if (!poseRectCache || !player) return null;
    var m = MUZZLE.player || MUZZLE_DEF.player;
    return {
      mx: poseRectCache.x + poseRectCache.w * m[0],
      my: poseRectCache.y + poseRectCache.h * m[1],
      cy: poseRectCache.y + poseRectCache.h / 2
    };
  }
  // 玩家側視覺 dy：立繪矩形中心 Y − 玩家格中心 Y（敵側一律 0）
  function playerFxDY() {
    var a = poseAnchor();
    if (!a) return 0;
    var q = cellXY(player.c, player.r);
    return a.cy - q.y;
  }

  function placeProj(o) {
    var q = cellXY(o.c, o.r);
    o.el.style.left = (q.x + (o.ax || 0)) + "px";   // P0-1：偏移只喺 spawn 算一次，呢度淨係跟彈道
    o.el.style.top = (q.y + (o.ay || 0)) + "px";
  }

  function removeProj(i) {
    if (projs[i].el && projs[i].el.parentNode) projs[i].el.parentNode.removeChild(projs[i].el);
    projs.splice(i, 1);
  }

  var _fxStack = {}; // 批 B：per-cell 上次傷害數字時間，800ms 內重複就上移防疊字
  function fx(text, c, r, color, dy) {
    var el = document.createElement("div");
    el.className = "fx";
    el.textContent = text;
    var col = color || "#fff";
    el.style.color = col;
    el.style.fontSize = "19px";
    el.style.textShadow = "0 0 8px " + col + ", 0 0 3px #000";
    var _fk = c + "," + r, _fn = (window.performance && performance.now) ? performance.now() : Date.now();
    var _isDmg = /^[+-]\d+$/.test(text);  // 只有傷害／治療數字疊位；BARRIER!/SLOW!/麻痺! 等狀態字零偏移
    var _yOff = 0;
    if (_isDmg) {
      var _fs = _fxStack[_fk];   // 同格 800ms 窗口：逾時重置 n=1，否則 +1，上限 3（-36px 唔跨格）
      if (_fs && _fn - _fs.t <= 800) { _fs.n = Math.min(_fs.n + 1, 3); _fs.t = _fn; }
      else { _fxStack[_fk] = { t: _fn, n: 1 }; _fs = _fxStack[_fk]; }
      _yOff = (_fs.n - 1) * 18;  // 第 2 個上移 18px、第 3 個 36px
    }
    var _q = cellXY(c, r);
    el.style.left = _q.x + "px";
    el.style.top = (_q.y - _yOff + (dy || 0)) + "px";
    $("grid-wrap").appendChild(el);
    // 批 A：傷害數字上飄（只 transform／opacity，用 WAAPI 動畫，唔新增 CSS 動畫規則）
    if (el.animate) {
      try {
        el.animate([
          { transform: "translate(-50%,-50%) scale(.62)", opacity: 0 },
          { transform: "translate(-50%,calc(-50% - 12px)) scale(1.28)", opacity: 1, offset: 0.2 },
          { transform: "translate(-50%,calc(-50% - 48px)) scale(1.38)", opacity: 0 }
        ], { duration: 850, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
      } catch (e) {}
    }
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 820);
  }

  /* ===== 批 A：震屏（只震 #grid-wrap 棋盤，HUD 係兄弟節點唔受影響）===== */
  var shakeAmt = 0, shakeEl = null;
  function kickShake(v) { if (v > shakeAmt) shakeAmt = v; }
  function isBossFight() { return !!(enemy && enemy.def && enemy.def.id === "forte"); }
  function stepShake(dt) {
    if (!shakeEl) shakeEl = $("grid-wrap");
    if (!shakeEl) return;
    if (shakeAmt > 0) {
      shakeAmt = Math.max(0, shakeAmt - dt * 22);
      if (shakeAmt <= 0.05) {
        shakeAmt = 0;
        shakeEl.style.transform = "";
      } else {
        var k = shakeAmt;
        shakeEl.style.transform = "translate(" + ((Math.random() * 2 - 1) * k).toFixed(2) + "px," +
          ((Math.random() * 2 - 1) * k).toFixed(2) + "px)";
      }
    }
  }

  /* ===== FX5：衝擊波 ring ＋槍口火光（WAAPI，0 新 keyframes）===== */
  function spawnRing(c, r) {
    var gw = $("grid-wrap"), cellEl = cells[r] && cells[r][c];
    if (!gw || !cellEl) return;
    var q = cellXY(c, r), s = cellSize(); // 挑刺#6: 用快取避 getBoundingClientRect 同步 layout
    if (!s.w) return;
    var el = document.createElement("div"); el.className = "ring";
    el.style.left = (q.x + s.w / 2) + "px";
    el.style.top = (q.y + s.h / 2) + "px";
    gw.appendChild(el);
    try { el.animate([
      { opacity: 1, transform: "translate(-50%,-50%) scale(.4)" },
      { opacity: 0, transform: "translate(-50%,-50%) scale(3.6)" }
    ], { duration: 340, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }); } catch (e) {}
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 380);
  }
  /* spawnMuzzle 已刪：無 call site（死碼），射擊視覺靠 .proj 拖尾 */
  /* ===== 斬擊視覺：近戰刀斬弧光（向寬劍判定格掃一刀；WAAPI、per-element timer、0 新 keyframes）===== */
  function spawnSlash() {
    var gw = $("grid-wrap");
    if (!gw) return;
    var list = chipCells("widesword"), i;
    if (!list.length) return;
    var s = cellSize();
    if (!s.w || !s.h) return;
    var minR = 99, maxR = -1, minC = 99, maxC = -1;
    for (i = 0; i < list.length; i++) {
      if (list[i].r < minR) minR = list[i].r;
      if (list[i].r > maxR) maxR = list[i].r;
      if (list[i].c < minC) minC = list[i].c;
      if (list[i].c > maxC) maxC = list[i].c;
    }
    var q0 = cellXY(minC, minR), q1 = cellXY(maxC, maxR);
    var left = q0.x - s.w / 2, top = q0.y - s.h / 2 + playerFxDY();   // 對齊立繪矩形中心 Y（框高唔改）
    var w = (q1.x + s.w / 2) - left, h = (q1.y + s.h / 2) - top;

    var el = document.createElement("div"); el.className = "slash";
    el.style.left = left + "px";
    el.style.top = top + "px";
    el.style.width = w + "px";
    el.style.height = h + "px";
    gw.appendChild(el);
    if (el.animate) {
      try {
        el.animate([
          { opacity: 0, transform: "translate(-22%, 5%) rotate(-20deg) scale(.84, 1.05)" },
          { opacity: 1, transform: "translate(0%, 0%) rotate(-20deg) scale(1, 1)", offset: .34 },
          { opacity: .8, transform: "translate(9%, -3%) rotate(-20deg) scale(1.04, 1)", offset: .6 },
          { opacity: 0, transform: "translate(24%, -8%) rotate(-20deg) scale(1.08, 1)" }
        ], { duration: 300, easing: "cubic-bezier(.22,.7,.18,1)", fill: "forwards" });
      } catch (e) {}
    }
    if (el._slashT) clearTimeout(el._slashT);
    el._slashT = setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 340);
  }


  function hpFlash(fillId) { // FX4-B: HP 面板受擊閃（transition，0 新 keyframes）
    var f = $(fillId); if (!f) return;
    var el = f.closest ? f.closest(".hp-block") : f.parentElement; // 挑刺#1: class 要加喺 .hp-block（CSS 揀 .hp-block.hit）
    if (!el) return;
    el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit");
    if (el._flashT) clearTimeout(el._flashT); // 挑刺#2: per-element 清舊 timer，防連環受擊截斷
    el._flashT = setTimeout(function () { el._flashT = null; el.classList.remove("hit"); }, 170);
  }

  /* ===== 批 B：受擊白閃（敵人 .navi 級白 overlay；WAAPI 120ms，0 新 keyframes）===== */
  var _flashEl = null;
  function enemyWhiteFlash() {
    if (typeof enemy === "undefined" || !enemy || !cells || !cells.length) return;
    var cellEl = cells[enemy.r] && cells[enemy.r][enemy.c];
    var gwR = $("grid-wrap");
    if (!cellEl || !gwR) return;
    hitstop(80); // FX4-A（挑刺#5: 移去 early return 後，敵人死/格未建立唔定格）
    var cRect = cellEl.getBoundingClientRect(), gRect = gwR.getBoundingClientRect();
    if (!cRect.width) return;
    if (!_flashEl) {
      _flashEl = document.createElement("div");
      _flashEl.className = "hit-flash";
      $("grid-wrap").appendChild(_flashEl);
    }
    var w = cRect.width * 0.6, h = cRect.height * 0.6;  // 同 .navi（60%）一致
    _flashEl.style.width = w + "px";
    _flashEl.style.height = h + "px";
    // 相對 grid-wrap 定位：cell rect 減 wrap rect（flex 置中／震屏 translate 都一併抵銷）
    _flashEl.style.left = (cRect.left - gRect.left + cRect.width / 2 - w / 2) + "px";
    _flashEl.style.top = (cRect.top - gRect.top + cRect.height / 2 - h / 2) + "px";
    if (!_flashEl.animate) return;
    try {
      if (_flashEl.getAnimations) {
        var olds = _flashEl.getAnimations();
        for (var oi = 0; oi < olds.length; oi++) olds[oi].cancel();
      }
      _flashEl.animate([
        { opacity: 1, transform: "scale(1)" },
        { opacity: .6, transform: "scale(1.12)", offset: .5 },
        { opacity: 0, transform: "scale(1)" }
      ], { duration: 120, easing: "ease-out" });
    } catch (e) {}
  }

  /* ===== 批 B：玩家受擊全屏紅暈（單一節點重用，只動 opacity）===== */
  var _vigEl = null;
  function playerHitVignette() {
  hitstop(110); // FX4-A
      if (!_vigEl) {
      _vigEl = document.createElement("div");
      _vigEl.id = "hit-vignette";
      _vigEl.setAttribute("aria-hidden", "true");
      document.body.appendChild(_vigEl);
    }
    if (!_vigEl.animate) return;
    try {
      if (_vigEl.getAnimations) {
        var ov = _vigEl.getAnimations();
        for (var vi = 0; vi < ov.length; vi++) ov[vi].cancel();
      }
      _vigEl.animate([
        { opacity: 0 },
        { opacity: .8, offset: .22 },
        { opacity: 0 }
      ], { duration: 340, easing: "ease-out" });
    } catch (e) {}
  }

  /* ===== 批 B：擊破粒子（DOM 節點池重用；同步上限 40，超限 drop 最舊；
     grav 340、life .3-.7s、位置只用 transform:translate3d）===== */
  var BRK_MAX = 40, brkActive = [], brkPool = [], brkRaf = 0, brkLast = 0;
  function brkNode() {
    var el = brkPool.pop();
    if (!el) { el = document.createElement("div"); el.className = "brk"; }
    return el;
  }
  function brkRetire(q) {
    if (q.el.parentNode) q.el.parentNode.removeChild(q.el);
    q.el.style.opacity = "0";
    if (brkPool.length < BRK_MAX) brkPool.push(q.el);
  }
  function brkStep(ts) {
    if (!brkLast) brkLast = ts;
    var dt = Math.min(0.05, (ts - brkLast) / 1000);
    brkLast = ts;
    for (var i = brkActive.length - 1; i >= 0; i--) {
      var q = brkActive[i];
      q.vy += 340 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      var k = (ts - q.t0) / q.life;
      if (k >= 1) { brkActive.splice(i, 1); brkRetire(q); continue; }
      q.el.style.transform = "translate3d(" + q.x.toFixed(1) + "px," + q.y.toFixed(1) + "px,0)";
      q.el.style.opacity = (1 - k * k).toFixed(3);
    }
    if (brkActive.length) { brkRaf = requestAnimationFrame(brkStep); }
    else { brkRaf = 0; brkLast = 0; }
  }
  function spawnBreak(c, r, dy) {
    var gw = $("grid-wrap"), cellEl = cells[r] && cells[r][c];
    if (!gw || !cellEl) return;
    // spawn 時取一次相對座標（cell rect 減 grid-wrap rect），粒子飛行期間唔再重算
    var cRect = cellEl.getBoundingClientRect(), gRect = gw.getBoundingClientRect();
    var cx = cRect.left - gRect.left + cRect.width / 2, cy = cRect.top - gRect.top + cRect.height / 2 + (dy || 0);
    var n = 18 + Math.floor(Math.random() * 5);          // 18-22 粒
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    for (var i = 0; i < n; i++) {
      while (brkActive.length >= BRK_MAX) { brkRetire(brkActive.shift()); } // 超限 drop 最舊
      var el = brkNode();
      var ang = Math.random() * Math.PI * 2, spd = 60 + Math.random() * 190;
      var q = {
        el: el, x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 120,
        life: 300 + Math.random() * 400,
        t0: now
      };
      el.style.opacity = "1";
      el.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0)";
      gw.appendChild(el);
      brkActive.push(q);
    }
    var _bs = cellSize();
    if (_bs.w) fxBoomCore(cx, cy, _bs);
    if (!brkRaf) { brkLast = 0; brkRaf = requestAnimationFrame(brkStep); }
  }

  /* ===== FX pack：6 效果共用粒子引擎（DOM 池重用＋rAF；每效果獨立上限，超限 drop 最舊）===== */
  var FX_MAX = { spark: 24, boom: 36, chargeup: 26, heal: 22 };
  var fxParts = { spark: [], boom: [], chargeup: [], heal: [] };
  var fxPool = [], fxRaf = 0, fxLast = 0, fxPoolMax = 96;
  var FX_DEBRIS_CLIP = [
    "polygon(50% 0,100% 38%,82% 100%,18% 100%,0 42%)",
    "polygon(50% 0,98% 50%,50% 100%,2% 50%)",
    "polygon(0 20%,70% 0,100% 60%,40% 100%)",
    "polygon(50% 0,100% 72%,20% 100%)"
  ];
  function fxNow() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function fxNode(cls) {
    var el = fxPool.pop();
    if (!el) el = document.createElement("div");
    el.className = "fxp " + cls;
    el.style.cssText = "";
    return el;
  }
  function fxRetire(list, q) {
    var i = list.indexOf(q);
    if (i >= 0) list.splice(i, 1);
    if (q.el && q.el.parentNode) q.el.parentNode.removeChild(q.el);
    if (q.el) { q.el.style.cssText = ""; if (fxPool.length < fxPoolMax) fxPool.push(q.el); }
  }
  function fxClearAll() {
    for (var k in fxParts) {
      var list = fxParts[k];
      for (var i = list.length - 1; i >= 0; i--) {
        if (list[i].el && list[i].el.parentNode) list[i].el.parentNode.removeChild(list[i].el);
      }
      list.length = 0;
    }
    if (fxRaf) { cancelAnimationFrame(fxRaf); fxRaf = 0; }
    fxLast = 0;
    fxChargeHideReady();
    var _gw2 = document.getElementById("grid-wrap"); if (_gw2) _gw2.classList.remove("fx-death");   // 批 C：结算提层开关，清场时还原
  }
  function fxStep(ts) {
    if (!fxLast) fxLast = ts;
    var dt = Math.min(0.05, (ts - fxLast) / 1000); fxLast = ts;
    var any = false;
    for (var k in fxParts) {
      var list = fxParts[k];
      for (var i = list.length - 1; i >= 0; i--) {
        var q = list[i];
        var t = (ts - q.t0) / q.life;
        if (t >= 1) { fxRetire(list, q); continue; }
        any = true;
        var x, y, op, sc = q.s0 + (q.s1 - q.s0) * t, rot = q.rot || 0;
        if (q.collect) {
          if (q.followFn) { var _f = q.followFn(); if (_f) {
          // 挑刺 A1 修：起終點一齊平移 — 只搬 tx 會令 sx 凍結、角色移格時粒子硬跳一格
          var _fdx = _f.x - q.tx, _fdy = _f.y - q.ty;
          q.tx += _fdx; q.ty += _fdy; q.sx += _fdx; q.sy += _fdy;
        } } // 終點每幀追目標（角色移動唔甩粒子），起點同步搬 → 保持環繞偏移（A2）
          var e = t * t; // 加速入中心
          x = q.sx + (q.tx - q.sx) * e;
          y = q.sy + (q.ty - q.sy) * e;
          op = Math.sin(Math.PI * t) * 0.85;
        } else {
          if (q.grav) q.vy += q.grav * dt;
          if (q.drag) { var df = 1 - q.drag * dt; if (df < 0) df = 0; q.vx *= df; q.vy *= df; }
          q.x += q.vx * dt; q.y += q.vy * dt;
          x = q.x; y = q.y;
          if (q.spin) rot = (q.rot || 0) + q.spin * (ts - q.t0) / 1000;
          op = q.op0 + (q.op1 - q.op0) * t;
        }
        q.el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) translate(-50%,-50%) rotate(" + rot.toFixed(0) + "deg) scale(" + sc.toFixed(2) + ")";
        q.el.style.opacity = op.toFixed(3);
      }
    }
    if (any) fxRaf = requestAnimationFrame(fxStep);
    else { fxRaf = 0; fxLast = 0; }
  }
  function fxSpawn(cat, q) {
    var gw = $("grid-wrap");
    if (!gw) return;
    var list = fxParts[cat];
    while (list.length >= FX_MAX[cat]) fxRetire(list, list[0]); // 超限 drop 最舊
    var el = fxNode(q.cls);
    if (q.style) el.style.cssText = q.style;
    q.el = el;
    q.t0 = fxNow();
    if (!q.rot) q.rot = 0;
    var ix = q.collect ? q.sx : q.x, iy = q.collect ? q.sy : q.y;
    el.style.transform = "translate3d(" + ix.toFixed(1) + "px," + iy.toFixed(1) + "px,0) translate(-50%,-50%) rotate(" + (q.rot || 0).toFixed(0) + "deg) scale(" + (q.s0 || 1).toFixed(2) + ")";
    el.style.opacity = q.collect ? "0" : (q.op0 != null ? String(q.op0) : "1");
    gw.appendChild(el);
    list.push(q);
    if (!fxRaf) { fxLast = 0; fxRaf = requestAnimationFrame(fxStep); }
  }
  /* 中心白光閃（火花用） */
  function fxWhiteFlash(cx, cy, size, dur) {
    var gw = $("grid-wrap"); if (!gw) return;
    var el = document.createElement("div"); el.className = "fxp-flash";
    el.style.width = el.style.height = size + "px";
    gw.appendChild(el);
    var t0 = "translate3d(" + cx + "px," + cy + "px,0) translate(-50%,-50%)";
    try { el.animate([
      { opacity: .95, transform: t0 + " scale(.5)" },
      { opacity: 0, transform: t0 + " scale(1.3)" }
    ], { duration: dur, easing: "ease-out", fill: "forwards" }); } catch (e) {}
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, dur + 40);
  }
  /* 火花：命中時 18 粒（2/3 光條＋1/3 碎片）＋中心白光 */
  var SPARK_N = 18;
  function spawnSpark(c, r) {
    var q = cellXY(c, r), s = cellSize();
    if (!s.w || !s.h) return;
    var cx = q.x, cy = q.y;
    fxWhiteFlash(cx, cy, Math.max(34, s.w * 0.5), 60);
    var cols = ["#fff5c2", "#ffd94a", "#ff9a3c", "#ff6a3c"];
    for (var i = 0; i < SPARK_N; i++) {
      var col = cols[i % 4];
      var a = Math.random() * Math.PI * 2;
      var d = (0.6 + Math.random() * 0.9) * s.w;
      var dur = 300 + Math.random() * 220;
      var v = d / (dur / 1000);
      if (i % 3 === 2) {
        var sz = Math.max(5, s.w * 0.12) * (0.7 + Math.random() * 0.6);
        fxSpawn("spark", {
          cls: "fxp-debris", x: cx, y: cy,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2.4,
          spin: (Math.random() < .5 ? -1 : 1) * (200 + Math.random() * 400),
          life: dur, s0: 1, s1: 0.3, op0: 1, op1: 0,
          style: "width:" + sz.toFixed(1) + "px;height:" + sz.toFixed(1) + "px;background:" + col + ";box-shadow:0 0 6px " + col + ";clip-path:" + FX_DEBRIS_CLIP[i % FX_DEBRIS_CLIP.length]
        });
      } else {
        fxSpawn("spark", {
          cls: "fxp-streak", x: cx, y: cy, rot: a * 180 / Math.PI,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2.4, spin: 0,
          life: dur, s0: 1.15, s1: 0.3, op0: 1, op1: 0,
          style: "width:" + (10 + Math.random() * 6).toFixed(1) + "px;height:" + (3 + Math.random() * 1.5).toFixed(1) + "px;background:linear-gradient(90deg,rgba(255,255,255,0)," + col + " 68%,#fff);box-shadow:0 0 8px " + col
        });
      }
    }
  }
  /* 死亡爆炸加成：內芯＋3 火環＋24 碎屑（光條＋碎片）；brk 自身 18-22 粒照留 */
  function fxBoomCore(cx, cy, s) {
    var gw = $("grid-wrap"); if (!gw) return;
    var core = document.createElement("div"); core.className = "fxp-core";
    core.style.left = cx + "px"; core.style.top = cy + "px";
    gw.appendChild(core);
    try { core.animate([{ opacity: 1, transform: "translate(-50%,-50%) scale(.3)" }, { opacity: 0, transform: "translate(-50%,-50%) scale(3.4)" }], { duration: 520, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" }); } catch (e) {}
    setTimeout(function () { if (core.parentNode) core.parentNode.removeChild(core); }, 560);
    for (var k = 0; k < 3; k++) {
      (function (kk) {
        var ring = document.createElement("div"); ring.className = "fxp-ring";
        ring.style.left = cx + "px"; ring.style.top = cy + "px";
        ring.style.borderColor = kk ? "rgba(255,170,80,.7)" : "rgba(255,245,200,.95)";
        gw.appendChild(ring);
        try { ring.animate([{ opacity: .95, transform: "translate(-50%,-50%) scale(.4)" }, { opacity: 0, transform: "translate(-50%,-50%) scale(" + (4 + kk * 2.2) + ")" }], { duration: 420 + kk * 140, delay: kk * 60, easing: "cubic-bezier(.15,.7,.3,1)", fill: "forwards" }); } catch (e) {}
        setTimeout(function () { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 420 + kk * 140 + kk * 60 + 80);
      })(k);
    }
    var cols = ["#fff7d6", "#ffd94a", "#ff9a3c", "#ff4d3c", "#9fe6c0"];
    for (var i = 0; i < 24; i++) {
      var col = cols[i % 5];
      var a = Math.random() * Math.PI * 2;
      var spd = (0.8 + Math.random() * 1.6) * s.w;
      var dur = 480 + Math.random() * 420;
      if (i % 3 === 2) {
        var sz2 = Math.max(6, s.w * 0.13) * (0.6 + Math.random() * 0.7);
        fxSpawn("boom", {
          cls: "fxp-debris", x: cx, y: cy,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, grav: 260, drag: 1.2,
          spin: (Math.random() < .5 ? -1 : 1) * (200 + Math.random() * 400),
          life: dur, s0: 1, s1: 0.3, op0: 1, op1: 0,
          style: "width:" + sz2.toFixed(1) + "px;height:" + sz2.toFixed(1) + "px;background:" + col + ";box-shadow:0 0 6px " + col + ";clip-path:" + FX_DEBRIS_CLIP[i % FX_DEBRIS_CLIP.length]
        });
      } else {
        fxSpawn("boom", {
          cls: "fxp-streak", x: cx, y: cy, rot: a * 180 / Math.PI,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, grav: 200, drag: 1.2, spin: 0,
          life: dur, s0: 1.2, s1: 0.28, op0: 1, op1: 0,
          style: "width:" + (12 + Math.random() * 6).toFixed(1) + "px;height:" + (3 + Math.random() * 1.5).toFixed(1) + "px;background:linear-gradient(90deg,rgba(255,255,255,0)," + col + " 66%,#fff);box-shadow:0 0 8px " + col
        });
      }
    }
  }
  /* 集氣收集／儲滿保持（只視覺，chargeStart/CHARGE_MS 只讀） */
  var cuCore = null, cuHalo = null, cuLast = 0, CU_EMIT_MS = 95;
  function fxChargeEmit() {
    var gw = $("grid-wrap"); if (!gw || !player) return;
    var q = cellXY(player.c, player.r), s = cellSize();
    if (!s.w) return;
    var a = Math.random() * Math.PI * 2;
    var rad = s.w * (1.0 + Math.random() * 0.7);
    var sz = Math.max(4, s.w * 0.09);
    var _cy = q.y + playerFxDY();   // 立繪矩形中心 Y
    fxSpawn("chargeup", {
      cls: "fxp-orb", collect: true,
      sx: q.x + Math.cos(a) * rad, sy: _cy + Math.sin(a) * rad,
      tx: q.x + Math.cos(a) * s.w * 0.12, ty: _cy + Math.sin(a) * s.w * 0.12,
      life: 700 + Math.random() * 260, s0: 0.7, s1: 0.35,
      followFn: function () { if (!player) return null; var _q = cellXY(player.c, player.r); return { x: _q.x, y: _q.y + playerFxDY() }; },
      style: "width:" + sz.toFixed(1) + "px;height:" + sz.toFixed(1) + "px;background:radial-gradient(circle,#fff 0%,#7ef9ff 45%,rgba(60,200,255,0) 100%);box-shadow:0 0 8px #35d6ff"
    });
  }
  function fxChargeShowReady() {
    var gw = $("grid-wrap"); if (!gw || !player) return;
    var q = cellXY(player.c, player.r), s = cellSize();
    if (!s.w) return;
    if (!cuCore) { cuCore = document.createElement("div"); cuCore.className = "fxp-cuready-core"; gw.appendChild(cuCore); }
    if (!cuHalo) { cuHalo = document.createElement("div"); cuHalo.className = "fxp-cuready-halo"; gw.appendChild(cuHalo); }
    var cs = Math.max(26, s.w * 0.5);
    var _cuY = q.y + playerFxDY();   // 立繪矩形中心 Y
    cuCore.style.left = q.x + "px"; cuCore.style.top = _cuY + "px";
    cuCore.style.visibility = "visible"; cuCore.style.width = cuCore.style.height = cs + "px"; cuCore.style.opacity = ".92";
    cuHalo.style.visibility = "visible"; cuHalo.style.left = q.x + "px"; cuHalo.style.top = _cuY + "px";
    cuHalo.style.width = cuHalo.style.height = (cs * 1.5) + "px"; cuHalo.style.opacity = ".85";
    if (!cuCore._anim && cuCore.animate) {
      try { cuCore._anim = cuCore.animate([{ transform: "translate(-50%,-50%) scale(.9)" }, { transform: "translate(-50%,-50%) scale(1.06)" }, { transform: "translate(-50%,-50%) scale(.9)" }], { duration: 760, iterations: Infinity, easing: "ease-in-out" }); } catch (e) {}
      try { cuHalo._anim = cuHalo.animate([{ transform: "translate(-50%,-50%) scale(1)", opacity: .55 }, { transform: "translate(-50%,-50%) scale(1.12)", opacity: .9 }, { transform: "translate(-50%,-50%) scale(1)", opacity: .55 }], { duration: 760, iterations: Infinity, easing: "ease-in-out" }); } catch (e) {}
    }
  }
  function fxChargeHideReady() {
    // visibility 隱形（挑刺 F1-F3/F6/F10 方案）：WAAPI opacity 動畫係 animation origin 蓋過 inline opacity；cancel 雖隱到但令 halo 每次由 ct=0 重播、同 core free-run 反相。visibility 不郁動畫相位、唔跳位、devtools 改返 opacity 都照 hidden
    if (cuCore) { cuCore.style.opacity = "0"; cuCore.style.visibility = "hidden"; }
    if (cuHalo) { cuHalo.style.opacity = "0"; cuHalo.style.visibility = "hidden"; }
  }
  function fxChargeUpdate(now) {
    if (!battleActive || !player || !enemy) { cuReadyShown = false; fxChargeHideReady(); return; }   // 離戰清旗（主頁→開戰，防殘留令第一鋪唔補讀 cache）
    if (deckOpen || oppOpen || mapOpen || shopOpen || rtOpen) { fxChargeHideReady(); return; }
    if (!chargeStart) { cuReadyShown = false; fxChargeHideReady(); return; }   // 射擊/reset 後清旗，下次現身先會補讀 cache
    var el = now - chargeStart;
    if (el >= CHARGE_MS) {
      if (!cuReadyShown) { cuReadyShown = true; cachePoseRect(); }   // 剛現身嗰刻先補讀立繪 rect 一次（一次性）：防用舊 poseRectCache 致球/halo top lag 100-250ms
      fxChargeShowReady();
    }
    else {
      cuReadyShown = false;
      fxChargeHideReady();
      if (el > 60 && now - cuLast >= CU_EMIT_MS) { cuLast = now; fxChargeEmit(); }
    }
  }
  /* 回血：腳底綠光＋+ 號＋10 粒上升粒子 */
  function spawnHeal(c, r) {
    var gw = $("grid-wrap"); if (!gw) return;
    var q = cellXY(c, r), s = cellSize();
    if (!s.w || !s.h) return;
    var cx = q.x, cy = q.y + playerFxDY();   // 對齊立繪矩形中心 Y（同其他玩家視覺一致）
    var glow = document.createElement("div"); glow.className = "fxp-footglow";
    glow.style.left = cx + "px"; glow.style.top = (cy + s.h * 0.32) + "px";
    glow.style.width = (s.w * 1.1) + "px";
    gw.appendChild(glow);
    try { glow.animate([{ opacity: 0 }, { opacity: .85, offset: .3 }, { opacity: 0 }], { duration: 1100, fill: "forwards" }); } catch (e) {}
    setTimeout(function () { if (glow.parentNode) glow.parentNode.removeChild(glow); }, 1140);
    var plus = document.createElement("div"); plus.className = "fxp-plus"; plus.textContent = "+";
    plus.style.left = cx + "px"; plus.style.top = (cy - s.h * 0.2) + "px";
    gw.appendChild(plus);
    try { plus.animate([{ opacity: 0, transform: "translate(-50%,-50%) translateY(6px) scale(.4)" }, { opacity: 1, offset: .35, transform: "translate(-50%,-50%) translateY(-6px) scale(1.15)" }, { opacity: 0, transform: "translate(-50%,-50%) translateY(-26px) scale(1.35)" }], { duration: 1000, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" }); } catch (e) {}
    setTimeout(function () { if (plus.parentNode) plus.parentNode.removeChild(plus); }, 1040);
    for (var i = 0; i < 10; i++) {
      var sz = Math.max(6, s.w * 0.13) * (0.7 + Math.random() * 0.5);
      fxSpawn("heal", {
        cls: "fxp-healP",
        x: cx + (Math.random() * 2 - 1) * s.w * 0.28,
        y: cy + s.h * 0.32 - Math.random() * s.h * 0.1,
        vx: (Math.random() * 2 - 1) * s.w * 0.5, vy: -s.h * (1.0 + Math.random() * 0.6),
        drag: 0.4, life: 900 + Math.random() * 380, s0: 1, s1: 0.35, op0: 0.15, op1: 0,
        style: "width:" + sz.toFixed(1) + "px;height:" + sz.toFixed(1) + "px;background:#b5ffdb;box-shadow:0 0 12px #4dffb0,0 0 4px #eafff5"
      });
    }
  }

  /* ===== 批 A：WebAudio 即時合成（beep／noise 兩 primitive，hit／phit／boom 三配方）===== */
  var AC = null, sfxN = 0, _noiseBuf = null, _sfxLast = {};
  window.__sfxCount = function () { return sfxN; };
  function ac() {
    if (AC) return AC;
    try { var C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); } catch (e) { AC = null; }
    return AC;
  }
  function audioResume() {
    var a = ac();
    if (a && a.state === "suspended" && a.resume) { try { a.resume(); } catch (e) {} }
  }
  // autoplay 政策：必須綁首次用戶手勢先 resume，否則一直靜音
  window.addEventListener("pointerdown", audioResume);
  window.addEventListener("keydown", audioResume);
  window.addEventListener("touchstart", audioResume, { passive: true });
  document.addEventListener("click", audioResume, true);
  function sBeep(o) {
    var a = ac(); if (!a) return;
    var d = o.dur || 0.1, t = a.currentTime;
    var osc = a.createOscillator(), g = a.createGain();
    osc.type = o.type || "square";
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.05, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g); g.connect(a.destination);
    osc.start(t); osc.stop(t + d + 0.02);
  }
  function sNoise(o) {
    var a = ac(); if (!a) return;
    var d = o.dur || 0.12, t = a.currentTime;
    if (!_noiseBuf) {
      var n = Math.floor(a.sampleRate * 0.4), b = a.createBuffer(1, n, a.sampleRate), dd = b.getChannelData(0);
      for (var i = 0; i < n; i++) dd[i] = Math.random() * 2 - 1;
      _noiseBuf = b;
    }
    var src = a.createBufferSource(); src.buffer = _noiseBuf;
    var f = a.createBiquadFilter(); f.type = o.filter || "lowpass"; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f0 || 1600, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), t + d);
    var g = a.createGain();
    g.gain.setValueAtTime(o.vol || 0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(f); f.connect(g); g.connect(a.destination);
    src.start(t); src.stop(t + d + 0.02);
  }
  function sfx(name) {
    var a = ac(); if (!a || a.state !== "running") return; // suspended 時唔排隊
    // 批 B：同名音效 40ms 最小間隔，防多彈幕同一 frame 疊音削波
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (_sfxLast[name] && now - _sfxLast[name] < 40) return;
    _sfxLast[name] = now;
    sfxN += 1;
    if (name === "hit") {
      sBeep({ type: "square", f0: 880, f1: 420, dur: 0.07, vol: 0.045 });
      sNoise({ filter: "highpass", f0: 3200, dur: 0.05, vol: 0.05 });
    } else if (name === "phit") {
      sBeep({ type: "sawtooth", f0: 240, f1: 70, dur: 0.18, vol: 0.06 });
      sNoise({ filter: "lowpass", f0: 900, f1: 180, dur: 0.12, vol: 0.07 });
    } else if (name === "boom") {
      sBeep({ type: "sine", f0: 170, f1: 38, dur: 0.34, vol: 0.085 });
      sNoise({ filter: "lowpass", f0: 2000, f1: 120, dur: 0.32, vol: 0.1 });
    } else if (name === "shield") {
      // 批 B：護盾吸收 —— 高頻短 ping（1200Hz、0.08s、低增益）
      sBeep({ type: "sine", f0: 1200, f1: 1500, dur: 0.08, vol: 0.03 });
    }
  }

  var glog = [];
  try { glog = JSON.parse(localStorage.getItem("rm45log") || "[]"); } catch (e) { glog = []; }
  function glogEv(type, o) {
    o = o || {};
    o.t = Math.round(performance.now());
    o.type = type;
    glog.push(o);
    if (glog.length > 3000) glog.shift();
    try { localStorage.setItem("rm45log", JSON.stringify(glog)); } catch (e2) {}
  }

  // 四波：以敵人 HP 四分一段（100-75 / 75-50 / 50-25 / 25-0），只讀寫 wave 標記
  function enemyWave() {
    if (!enemy || !enemy.maxHp) return 1;
    var f = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
    return Math.min(4, 1 + Math.floor((1 - f) * 4));
  }

  function hurtEnemy(dmg) {
    if (gameOver) return;
    enemy.hp = Math.max(0, enemy.hp - dmg);
    var _nw = enemyWave(), _pw = enemy.wave || 1;
    if (_nw !== _pw) {
      enemy.wave = _nw;
      if (_nw > _pw) {
        fx("WAVE " + _nw + "/4", enemy.c - 1, enemy.r, _nw >= 4 ? "#ff6a00" : "#ffd94a");
        kickShake(_nw >= 4 ? 7 : 4);
        glogEv("wave", { wave: _nw, hp: enemy.hp, maxHp: enemy.maxHp });
      }
    }
    fx("-" + dmg, enemy.c, enemy.r, "#ffda7a");
    if (enemy.hp <= 0) { sfx("boom"); kickShake(isBossFight() ? 14 : 10); }
    else { sfx("hit"); }
    enemyWhiteFlash();                                    // 批 B：敵人受擊白閃
    spawnRing(enemy.c, enemy.r);                         // FX5: 衝擊波
    spawnSpark(enemy.c, enemy.r);                        // FX pack：命中火花（18 光條＋碎片）
    if (enemy.hp <= 0) spawnBreak(enemy.c, enemy.r);      // 批 B：擊破粒子＋爆炸光環
    glogEv("hurtE", { dmg: dmg, hp: enemy.hp, pRow: player.r, eRow: enemy.r, pC: player.c, eC: enemy.c });
    checkEnd();
  }

  function hurtPlayer(dmg) {
    if (gameOver) return;
    if (player.shield) {
      player.shield = false;
      fx("BARRIER!", player.c, player.r, "#6ec1ff");
      sfx("shield");
      glogEv("hurtP", { dmg: 0, absorbed: dmg, hp: player.hp, blocked: true, pRow: player.r, eRow: enemy.r, pC: player.c, eC: enemy.c });
      render();
      return;
    }
    player.hp = Math.max(0, player.hp - dmg);
    fx("-" + dmg, player.c, player.r, "#ffda7a", playerFxDY());
    sfx("phit");
    poseHit();
    playerHitVignette();                                  // 批 B：玩家受擊紅暈
    if (player.hp <= 0 && enemy.hp > 0) {                 // 批 C：玩家死亡爆炸（spawnBreak 已內含 fxBoomCore，唔好再 call）
      sfx("boom");
      kickShake(14);
      spawnBreak(player.c, player.r, playerFxDY());
      var _gw = document.getElementById("grid-wrap");     // #overlay z20 会盖住粒子 z6/7 → 结算期间提层先见到
      if (_gw) _gw.classList.add("fx-death");
    }
    glogEv("hurtP", { dmg: dmg, hp: player.hp, pRow: player.r, eRow: enemy.r, pC: player.c, eC: enemy.c });
    checkEnd();
  }

  // ===== P8 D：skillFx（行為只由 skillFx 驅動；計時由 restart 起算、開戰 reset）=====
  function resetSkill(def) {
    skill = { fx: (def && def.skillFx) || "", t: 0, fire: 0, hamWarn: null, meteor: null,
      hamT: 0, seedT: 0, metT: 0, vacT: 0, invT: 0, invFired: false, pushAcc: 0, last: "" };
    seeds = []; stunUntil = 0; slowUntil = 0; invisUntil = 0; vacuum = null;
  }
  function isStunned() { return Date.now() < stunUntil; }
  function applyHitFx() {
    if (!skill) return;
    var now = Date.now();
    if (skill.fx === "stun" && Math.random() < 0.25) { stunUntil = now + 1200; skill.last = "stun"; fx("麻痺!", player.c, player.r, "#fdd835"); }
    else if (skill.fx === "slow") { slowUntil = now + 2000; skill.last = "slow"; fx("SLOW!", player.c, player.r, "#81d4fa"); }
    else if (skill.fx === "push") {
      skill.pushAcc += 0.5; // 推力 0.5 格（累積滿 1 格先實際推）
      var _pn = Math.min(COLS - 1, player.c + 1);
      var _pblk = blockedAt(player.r, _pn); // 禁行格唔准入（穿模攔截）
      if (!_pblk) skill.last = "push"; // F6：目的地禁行 → 人冇郁，唔寫 s.last
      if (skill.pushAcc >= 1) {
        skill.pushAcc -= 1;
        if (!_pblk) { player.c = _pn; fx("推!", player.c, player.r, "#1e88e5"); } // F6：唔出 fx
      }
    }
  }
  function updateSkills(dt) {
    if (!skill || !battleActive || gameOver) return;
    var s = skill, now = Date.now(), i, d;
    s.t += dt;
    if (s.fx === "hammer") {
      if (!s.hamWarn) {
        s.hamT += dt;
        if (s.hamT >= 5) { s.hamWarn = { r: player.r, at: now + 1000 }; s.hamT = 0; s.last = "hammer:warn"; fx("⚠ 震波", enemy.c, player.r, "#ff9c40"); }
      } else if (now >= s.hamWarn.at) {
        var wr = s.hamWarn.r; s.hamWarn = null; s.last = "hammer:hit";
        booms.push({ cells: (function () { var a = [], k; for (k = 0; k < COLS; k++) a.push({ r: wr, c: k }); return a; })(), until: now + 500 });
        if (player.r === wr) hurtPlayer(40);
      }
    } else if (s.fx === "seed") {
      s.seedT += dt;
      if (s.seedT >= 5) {
        s.seedT = 0;
        if (seeds.length < 3) { seeds.push({ c: Math.floor(Math.random() * COLS), r: Math.floor(Math.random() * ROWS), until: now + 8000 }); s.last = "seed:place"; }
      }
      for (i = seeds.length - 1; i >= 0; i--) {
        if (seeds[i].until <= now) { seeds.splice(i, 1); continue; }
        if (player.c === seeds[i].c && player.r === seeds[i].r) {
          fx("種子 -15", player.c, player.r, "#2e7d32");
          s.last = "seed:hit";
          seeds.splice(i, 1);
          hurtPlayer(15);
        }
      }
    } else if (s.fx === "meteor") {
      if (!s.meteor) {
        s.metT += dt;
        if (s.metT >= 6) { s.meteor = { c: player.c, r: player.r, at: now + 1000 }; s.metT = 0; s.last = "meteor:warn"; fx("⚠ 隕石", player.c, player.r, "#ffd700"); }
      } else if (now >= s.meteor.at) {
        // 批 D：落點改為 impact 當刻玩家位置 —— 預警只係浮字、冇地面標記，而玩家由 playerAI
        // 每 500ms 自動移（同 row 必行），1 秒內可移 2 格 → 舊寫法落喺舊位、0 傷（15_star_meteor）
        s.meteor.c = player.c; s.meteor.r = player.r;
        d = Math.abs(player.c - s.meteor.c) + Math.abs(player.r - s.meteor.r);
        booms.push({ cells: [{ r: s.meteor.r, c: s.meteor.c }], until: now + 500 });
        s.last = "meteor:hit";
        if (d <= 1.25) hurtPlayer(30);
        s.meteor = null;
      }
    } else if (s.fx === "vacuum") {
      if (!vacuum) {
        s.vacT += dt;
        if (s.vacT >= 8) { vacuum = { until: now + 2000, dir: player.c < 1 ? 1 : -1, tickAt: 0 }; s.vacT = 0; s.last = "vacuum:start"; }
      }
      if (vacuum) {
        if (now >= vacuum.until) vacuum = null;
        else if (now >= vacuum.tickAt) {
          vacuum.tickAt = now + 500;
          var _vn = Math.max(0, Math.min(COLS - 1, player.c + vacuum.dir));
          var _vblk = blockedAt(player.r, _vn); // 禁行格唔准入
          if (!_vblk) {
            player.c = _vn;
            s.last = "vacuum:tick"; // F6：目的地禁行 → 人冇郁，唔寫 s.last／唔出 fx
            fx("風 -8", player.c, player.r, "#26c6da");
          }
          hurtPlayer(8);
        }
      }
    } else if (s.fx === "invisible") {
      if (now >= invisUntil) {
        if (invisUntil && !s.invFired) {
          s.invFired = true; // 出隱即手裏劍 3×8
          var rr0 = player.r;
          spawnProj({ cls: "enemy", c: enemy.c + 0.5, r: rr0, dir: -1, side: "e", dmg: 8, spd: 1.4 });
          if (rr0 > 0) spawnProj({ cls: "enemy", c: enemy.c + 0.5, r: rr0 - 1, dir: -1, side: "e", dmg: 8, spd: 1.4 });
          if (rr0 < ROWS - 1) spawnProj({ cls: "enemy", c: enemy.c + 0.5, r: rr0 + 1, dir: -1, side: "e", dmg: 8, spd: 1.4 });
        }
        invisUntil = 0;
        s.invT += dt;
        if (s.invT >= 6) { s.invT = 0; s.invFired = false; invisUntil = now + 1500; s.last = "invis"; fx("隱身", enemy.c, enemy.r, "#a06bff"); }
      }
    } else if (s.fx === "darkness") {
      s.t2 = (s.t2 || 0) + dt;
      if (s.t2 >= 12) {
        s.t2 = 0;
        var rows8 = [0, 0, 0, 1, 1, 2, 2, 2];
        s.last = "darkness:8";
        for (i = 0; i < rows8.length; i++)
          spawnProj({ cls: "enemy", c: enemy.c + 0.5, r: rows8[i], dir: -1, side: "e", dmg: enemy.def.dmg, spd: 0.5 });
      }
    }
  }

  function checkEnd() {
    if (enemy.hp <= 0) endGame("win");
    else if (player.hp <= 0) endGame("lose");
  }

  function endGame(result) {
    gameOver = result;
    var t = $("overlay-text");
    t.textContent = result === "win" ? "YOU WIN" : "YOU LOSE";
    t.className = result === "win" ? "win" : "lose";

    // 結算即時讀寫存檔（唔靠舊物件，防蓋檔）
    var s = loadGame();
    if (!s.progress || typeof s.progress !== "object") s.progress = defaultSave().progress;
    var opp = s.progress.opponents || (s.progress.opponents = { current: "met", cleared: [] });
    var cleared = Array.isArray(opp.cleared) ? opp.cleared : (opp.cleared = []);
    var tm = tourneyMatch; // P8：是否比賽戰（勝利派獎、隱藏一般「下一個對手」）
    if (result === "win" && !tm && cleared.indexOf(enemy.def.id) < 0) {
      cleared.push(enemy.def.id);
      saveGame(s);
    }
    if (result === "win") { // P6 任務：勝場計數（喺 advanceMapAfterWin 之前寫）
      countsOf(s).wins += 1;
      saveGame(s);
    }
    if (result === "win" && !tm) advanceMapAfterWin(); // P4：battle/boss 勝利推進地圖
    if (result === "lose") { mapBattleNode = null; s.progress.hp = maxHpOf(s); saveGame(s); } // 輸咗滿血重試（防 1HP 無限循環）

    var freeOpps = OPPONENTS.filter(function (o) { return !o.tourneyOnly; }); // fix9：自由對戰清單排除比賽專用角
    var curId = opp.current, idx = -1, i;
    for (i = 0; i < freeOpps.length; i++) if (freeOpps[i].id === curId) idx = i;
    $("ov-next").style.display = (result === "win" && !tm && idx >= 0 && freeOpps[idx + 1]) ? "inline-block" : "none";
    $("ov-again").style.display = "inline-block";
    var tbEl = $("touchbar");
    if (tbEl) tbEl.style.pointerEvents = "none"; // touchbar z99 喺 overlay 上，結算期間停用
    syncTouchbar(); // P8：結算非戰鬥，hide touchbar
    // P8：比賽結算——勝派獎＋顯示獎勵；敗保留 active 可再戰；ov-tourney 只喺比賽顯示
    var ovT = $("ov-tourney"), ovR = $("ov-reward");
    if (ovR) ovR.textContent = "";
    if (tm && result === "win") {
      var res = tournWin(tm);
      if (ovR && res) {
        if (res.replay) ovR.textContent = "重打：本屆已贏，無獎勵";
        else {
          var rt = "獎勵：+" + res.total.z + " Z";
          if (res.total.sh) rt += "、+" + res.total.sh + " 💎";
          if (res.total.c) rt += "、隨機卡 x" + res.total.c;
          if (res.big) rt += "（完成路線大獎！）";
          ovR.textContent = rt;
        }
      }
      $("ov-again").style.display = "none"; // 勝利用返回比賽，不設再戰
      if (ovT) ovT.style.display = "inline-block";
    } else {
      if (ovT) ovT.style.display = "none";
    }
    $("overlay").classList.add("show");
    render();
  }

  // ===== P8 比賽：報名／路線／開戰／棄賽／獎勵 =====
  function tournOf(s) {
    if (!s.tournament || typeof s.tournament !== "object") s.tournament = { active: null, history: [] };
    if (!Array.isArray(s.tournament.history)) s.tournament.history = [];
    if (s.tournament.active !== null && typeof s.tournament.active !== "object") s.tournament.active = null;
    return s.tournament;
  }
  function tournLevelDone(t, level) {
    for (var i = 0; i < t.history.length; i++) if (t.history[i] && t.history[i].level === level) return true;
    return false;
  }
  function tournUnlocked(t, level) {
    if (level === "bronze") return true;
    if (level === "silver") return tournLevelDone(t, "bronze");
    if (level === "gold") return tournLevelDone(t, "silver");
    return false;
  }
  function oppName(id) {
    for (var i = 0; i < OPPONENTS.length; i++) if (OPPONENTS[i].id === id) return OPPONENTS[i].name;
    return id;
  }
  function joinTournament(level) {
    var s = loadGame(), t = tournOf(s);
    if (TOURNEY_ROUTES[level] === undefined) return false;
    var route = TOURNEY_ROUTES[level];
    if (t.active) return false;                 // 有比賽進行中，先棄賽
    if (!tournUnlocked(t, level)) return false;  // 未解鎖
    t.active = { level: level, route: route.slice(), idx: 0, won: [] }; // B.2：route 存落 active
    saveGame(s);
    if (tournamentOpen) renderTournament();
    return true;
  }
  function abandonTournament() {
    var s = loadGame(), t = tournOf(s);
    if (!t.active) return false;
    t.active = null;
    saveGame(s);
    tourneyMatch = null;
    if (tournamentOpen) renderTournament();
    return true;
  }
  function launchTourneyMatch() {
    var s = loadGame(), t = tournOf(s), a = t.active;
    if (!a) return false;
    var route = (Array.isArray(a.route) && a.route.length) ? a.route : (TOURNEY_ROUTES[a.level] || []);
    if (a.idx >= route.length) return false;     // 路線已完成
    var oppId = route[a.idx];
    tourneyMatch = { level: a.level, oppId: oppId, idx: a.idx, route: route, replay: (a.won || []).indexOf(oppId) >= 0 };
    closeTournament();
    hideHome();
    restart();
    return true;
  }
  // 派隨機卡：池＝全部 CHIP_DEFS；全擁有 → +500 Z 補償
  function giveRandomCard(s) {
    var ids = Object.keys(CHIP_DEFS);
    var owned = (s.collection && s.collection.owned) ? s.collection.owned : {};
    var allOwned = ids.length > 0;
    for (var i = 0; i < ids.length; i++) { if (clampOwned(owned[ids[i]]) <= 0) { allOwned = false; break; } }
    if (allOwned) return { card: null, bonus: 500 };
    var pick = ids[Math.floor(Math.random() * ids.length)];
    return { card: pick, bonus: 0 };
  }
  function tournWin(tm) {
    var s = loadGame(), t = tournOf(s), a = t.active;
    if (!a || !tm || a.level !== tm.level) return null;
    var meta = TOURNEY_META[a.level];
    if (!meta) return null;
    var oppId = tm.oppId;
    if (!Array.isArray(a.won)) a.won = [];
    var replay = a.won.indexOf(oppId) >= 0; // B.4：靠 won 判重
    if (!replay) { a.won.push(oppId); a.idx = (a.idx || 0) + 1; }
    var total = { z: 0, sh: 0, s: 0, c: 0 };
    if (!s.economy || typeof s.economy !== "object") s.economy = { zenny: 0, shards: 0 };
    var cards = [], ci;
    // 場勝獎（每屆每場一次；重打已贏場唔再派 —— won 判重）
    if (!replay) {
      s.economy.zenny = ecoVal(s.economy.zenny) + meta.win.z;
      s.economy.shards = ecoVal(s.economy.shards) + meta.win.sh;
      total.z += meta.win.z; total.sh += meta.win.sh;
      for (ci = 0; ci < meta.win.c; ci++) {
        var g = giveRandomCard(s);
        if (g.card) cards.push(g.card); else { total.z += g.bonus; s.economy.zenny += g.bonus; }
      }
    }
    // 完成整條路線 → 大獎（每 level 一次）
    var route = (Array.isArray(a.route) && a.route.length) ? a.route : (TOURNEY_ROUTES[a.level] || []);
    var completed = (a.idx || 0) >= route.length;
    var bigFlag = false;
    if (completed && !tournLevelDone(t, a.level)) {
      bigFlag = true;
      s.economy.zenny = ecoVal(s.economy.zenny) + meta.big.z; // fix6：經 ecoVal，防舊檔字串串接
      s.economy.shards = ecoVal(s.economy.shards) + meta.big.sh;
      total.z += meta.big.z; total.sh += meta.big.sh;
      for (ci = 0; ci < meta.big.c; ci++) {
        var g2 = giveRandomCard(s);
        if (g2.card) cards.push(g2.card); else { total.z += g2.bonus; s.economy.zenny += g2.bonus; }
      }
      t.history.push({ level: a.level, rewards: { z: meta.big.z, sh: meta.big.sh, s: route.length, c: meta.big.c }, ts: Date.now() });
    }
    if (completed) t.active = null; // fix7：完成路線一律清 active（大獎已領亦然），免軟鎖
    total.c = cards.length;
    total.s = a.won.length;
    saveGame(s);
    for (ci = 0; ci < cards.length; ci++) addCard(cards[ci], 1); // 用派卡函式獨立存檔，免蓋檔
    tourneyMatch = null;
    return { completed: completed, big: bigFlag, total: total, cards: cards, replay: replay };
  }

  function renderTournament() {
    var body = $("tv-body"); if (!body) return;
    var s = loadGame(), t = tournOf(s), a = t.active, html = "";
    for (var li = 0; li < TOURNEY_LEVELS.length; li++) {
      var lv = TOURNEY_LEVELS[li], meta = TOURNEY_META[lv], route = TOURNEY_ROUTES[lv];
      var unlocked = tournUnlocked(t, lv), done = tournLevelDone(t, lv);
      var isActive = a && a.level === lv, won = isActive ? (a.won || []) : [];
      var cls = "tv-lv" + (unlocked ? "" : " locked") + (done ? " done" : "");
      html += '<div class="' + cls + '"><div class="tv-nm">' + meta.name + (done ? " ✔ 已完成" : "") + '</div>';
      html += '<div class="tv-route">路線：';
      for (var ri = 0; ri < route.length; ri++) {
        var oid = route[ri];
        var mark = won.indexOf(oid) >= 0 ? "✔ " : (isActive && ri === a.idx ? "▶ " : "・");
        html += '<span>' + mark + oppName(oid) + '</span>';
      }
      html += '</div>';
      if (!unlocked) {
        html += '<div class="tv-route">🔒 需先完成 ' + TOURNEY_META[lv === "silver" ? "bronze" : "silver"].name + '</div>';
      } else if (isActive) {
        var nextId = route[a.idx];
        html += '<div class="tv-act">';
        if (nextId !== undefined) html += '<button class="primary" data-tv="fight">開戰（' + oppName(nextId) + '）</button>';
        else html += '<span class="tv-route">🎉 路線已完成</span>';
        html += '<button class="danger" data-tv="abandon">棄賽</button></div>';
      } else if (a) {
        html += '<div class="tv-route">（有其他比賽進行中，請先棄賽）</div>';
      } else {
        html += '<div class="tv-act"><button class="primary" data-tv="join" data-lv="' + lv + '">報名</button></div>';
      }
      html += '</div>';
    }
    body.innerHTML = html;
  }
  function openTournament() {
    if (battleActive && !testForceView) { toast("戰鬥中，暫時唔開得"); return; } // A.4 精神：戰鬥中唔開比賽頁（test 逃生門除外）
    if (deckOpen || oppOpen || mapOpen || shopOpen) { toast("請先關閉目前頁面"); return; } // fix3：同四 view 互斥
    hideHome(); // fix3：由主頁開比賽頁即收主頁
    tournamentOpen = true;
    var el = $("tournamentview"); if (el) el.classList.add("open");
    renderTournament();
    staggerIn(document.querySelector("#tournamentview .hv-wrap"));
  }
  function closeTournament() {
    tournamentOpen = false;
    var el = $("tournamentview"); if (el) el.classList.remove("open");
  }

  function clearTimers() {
    var i;
    for (i = 0; i < timers.length; i++) clearInterval(timers[i]);
    timers = [];
  }

  function freeCellsHalf(half) {
    var list = [], r, c0 = half === "p" ? 0 : 3, c;
    for (r = 0; r < ROWS; r++) {
      for (c = c0; c < c0 + 3; c++) list.push({ c: c, r: r });
    }
    return list;
  }

  // A 走位升級：候選格威脅（敵我雙向）
  //   side==="e"：敵彈向左飛，hit帶 c ∈ [cc-0.47, cc+0.62]（照 stepProjs 敵彈判定）—— 原公式一字不動
  //   side==="p"：玩家彈向右飛（dir=+1、速度 ×PLAYER_PROJ_MUL），鏡像入帶 cc-0.47、出帶 cc+0.62
  // 回傳 horizon 秒內最早入帶時刻；冇威脅 = Infinity。
  function moveThreatSide(cc, rr, horizon, side) {
    var best = Infinity, i, p, v, tIn, tOut;
    for (i = 0; i < projs.length; i++) {
      p = projs[i];
      if (p.side !== side || p.r !== rr) continue;
      v = PROJ_SPEED * (p.spd || 1);
      if (side === "p") v *= PLAYER_PROJ_MUL;
      if (v <= 0) continue;
      if (side === "p") {
        // 對齊 stepProjs 真實判定：玩家彈 p.c+0.15>=enemy.c+0.5 且 p.c-0.15<=enemy.c+1
        // → 命中帶＝[cc+0.35, cc+1.15]（唔係 brief 寫嘅 [cc-0.47,cc+0.62]，嗰個係敵彈帶）
        tIn = ((cc + 0.35) - p.c) / v;   // 由左邊入帶
        tOut = ((cc + 1.15) - p.c) / v;  // 由右邊出帶
      } else {
        tIn = (p.c - (cc + 0.62)) / v;   // 由右邊入帶（敵彈向左）
        tOut = (p.c - (cc - 0.47)) / v;
      }
      if (tIn > horizon) continue;
      if (tOut < 0) continue; // 已飛過
      if (tIn < 0) tIn = 0;
      if (tIn < best) best = tIn;
    }
    return best;
  }
  // 舊入口封裝（玩家側 call site 全部照舊 → 行為零變化）
  function moveThreat(cc, rr, horizon) { return moveThreatSide(cc, rr, horizon, "e"); }

  var holdTicks = 0; // A：對行持槍企穩計數（挑刺 P1 修）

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
    if (player.r !== enemy.r) holdTicks = 0; // 已離開敵人行：清持槍計數
    var dirs = [], cand;
    if (player.r === enemy.r) {
      // 持槍例外（挑刺 P1/2a+三輪 P1-2）：手上有 wide/cannon ＋ 敵人未貼身 ＋ 現位 1.2s 內冇威脅
      // → 企穩最多 3 tick（1.5s）俾 autoFire 開到炮。彈一入 1.2s 窗口 moveThreat 即非 Inf → 失效照郁。
      // 距離門檻推導（PROJ_SPEED=5.5、tick=0.5s、spawn=enemy.c+0.5、帶右緣=player.c+0.62）：
      //   入帶=(diff-0.12)/v，diff=4 → 0.705s（邊際 155ms）；diff=3 只有 0.523s（邊際 23ms 落喺 timer 抖動內）→ 取 4。
      // 已知限制：未 spawn 嘅突襲彈（ShadowMan 隱身手裏劍 spd=1.4）moveThreat 天生見唔到 —— 唔 hold 都會中（tick 相位決定），策略等價不設防；
      //   見咗嘅彈 moveThreat 按實際 p.spd 計 tIn，必及時中斷 hold。
      if ((hand.indexOf("wide") >= 0 || hand.indexOf("cannon") >= 0) &&
          enemy.c - player.c >= 4 &&
          moveThreat(player.c, player.r, 1.2) === Infinity && holdTicks < 3) {
        holdTicks++;
      } else {
        holdTicks = 0;
        // 同行必避：每 tick 必郁（豁免行動率閘，維持現狀）；up/down 優先安全行（A）
        if (player.r > 0) dirs.push({ c: player.c, r: player.r - 1 });
        if (player.r < ROWS - 1) dirs.push({ c: player.c, r: player.r + 1 });
        dirs = filterPlayerDirs(dirs); // 禁行攔截＋己方格放寬
        cand = pickMove(dirs);
        if (cand) { player.c = cand.c; player.r = cand.r; }
      }
    } else if (Math.random() < Math.min(0.9, 0.3 * spdMul(loadGame()))) {
      dirs = [];
      if (player.c > 0) dirs.push({ c: player.c - 1, r: player.r });
      if (player.c < 2) dirs.push({ c: player.c + 1, r: player.r });
      // 抢格放寬：連續己方格可走入敵半場（c≥3 只准入己方）
      if (player.c >= 2 && player.c < COLS - 1 && ownedAt(player.r, player.c + 1))
        dirs.push({ c: player.c + 1, r: player.r });
      if (player.r > 0) dirs.push({ c: player.c, r: player.r - 1 });
      if (player.r < ROWS - 1) dirs.push({ c: player.c, r: player.r + 1 });
      dirs = filterPlayerDirs(dirs); // 禁行攔截＋己方格放寬（一刀過濾）
      cand = pickMove(dirs);
      if (cand && !(cand.c === enemy.c && cand.r === enemy.r)) {
        player.c = cand.c;
        player.r = cand.r;
      }
    }
    render();
  }

  // 敵方走位性格（brief v2）：共用 moveThreatSide 框架，按 style 換評分權重
  //   rush   ：前壓權重高、避彈敏感度低（ETA < 0.4s 先避）
  //   turtle ：避彈敏感度高（ETA < 1.2s 即避）、候選格偏好 c 大（唔好再向前）
  // dirs 由 enemyAI 提供（已含 baseline pushRate 前壓格）；回傳選中格或 null
  function enemyPick(dirs, style) {
    if (!dirs || !dirs.length) return null;
    var horizon = (style === "turtle") ? 1.2 : 0.4;
    var i, safe = [], bestEta = -1, late = [];
    for (i = 0; i < dirs.length; i++) {
      dirs[i].eta = moveThreatSide(dirs[i].c, dirs[i].r, horizon, "p");
      if (dirs[i].eta === Infinity) safe.push(dirs[i]);
    }
    if (safe.length) {
      if (style === "turtle") { // 保持距離：偏好 c 大（敵 c 現實上唔會增加，效果＝唔好再向前）
        var maxC = -1, tsafe = [];
        for (i = 0; i < safe.length; i++) if (safe[i].c > maxC) maxC = safe[i].c;
        for (i = 0; i < safe.length; i++) if (safe[i].c === maxC) tsafe.push(safe[i]);
        safe = tsafe;
      } else { // rush：前壓優先（偏好 c 細）
        var minC = 99, rsafe = [];
        for (i = 0; i < safe.length; i++) if (safe[i].c < minC) minC = safe[i].c;
        for (i = 0; i < safe.length; i++) if (safe[i].c === minC) rsafe.push(safe[i]);
        if (Math.random() < 0.7) safe = rsafe; // 70% 揀最前，其餘隨機安全格（保留少少不確定）
      }
      return safe[Math.floor(Math.random() * safe.length)];
    }
    // 冇安全格 → 揀最遲被撞
    for (i = 0; i < dirs.length; i++) if (dirs[i].eta > bestEta) bestEta = dirs[i].eta;
    for (i = 0; i < dirs.length; i++) if (dirs[i].eta === bestEta) late.push(dirs[i]);
    return late[Math.floor(Math.random() * late.length)];
  }

  function enemyAI() {
    if (gameOver) return;
    if (!enemy || !enemy.def) return; // guard 對稱（挑刺 P3-9 修）：1664 有 guard、本行起要用 enemy.def
    // 敵方走位冷靜期（round-07 衝突裁決）：開場頭 2500ms 唔走位，只維持現有開火（brief 容許 1500→2500）
    if (enemy.moveAt && Date.now() < enemy.moveAt) { render(); return; }
    var style = (enemy && enemy.def && enemy.def.moveStyle) || "rush";
    // rhythm 節奏型：固定上下來回、固定拍子（interval 已＝moveMs）、唔避彈
    if (style === "rhythm") {
      if (!enemy.rhythmDir) enemy.rhythmDir = Math.random() < 0.5 ? -1 : 1;
      var nr = enemy.r + enemy.rhythmDir;
      if (nr < 0 || nr >= ROWS || blockedAt(nr, enemy.c)) { enemy.rhythmDir = -enemy.rhythmDir; nr = enemy.r + enemy.rhythmDir; }
      if (nr >= 0 && nr < ROWS && !blockedAt(nr, enemy.c)) enemy.r = nr;
      render();
      return;
    }
    // rush / turtle：候選格池＝上下同行（原隨機郁）
    var dirs = [];
    if (enemy.r > 0) dirs.push({ c: enemy.c, r: enemy.r - 1 });
    if (enemy.r < ROWS - 1) dirs.push({ c: enemy.c, r: enemy.r + 1 });
    // rush 額外前壓格（brief「額外加分：多郁一步向前」）— 受 2×pushRate 機率，唔好每 tick 必加（否則 2 秒釘死 c=3）
    if (style === "rush" && enemy.c > 3 && Math.random() < Math.min(1, enemy.def.pushRate * 2)) dirs.push({ c: enemy.c - 1, r: enemy.r });
    dirs = filterBlockedDirs(dirs); // 禁行攔截（enemyAI 一刀過濾）
    var _cBefore = enemy.c;
    var pick = enemyPick(dirs, style);
    if (pick) { enemy.c = pick.c; enemy.r = pick.r; }
    // baseline 前壓（brief 明文「嗰行保留做 baseline」）：獨立執行、唔經候選格評分 → turtle 都會郁（挑刺 P1-1 修）
    // 前壓格必先過避彈評估（挑刺 C1 修）：唔好喺避完彈後行入玩家彈道；禁行格唔准入（baseline 攔截）
    if (enemy.c === _cBefore && enemy.c > 3 && Math.random() < enemy.def.pushRate &&
        !blockedAt(enemy.r, enemy.c - 1) &&
        moveThreatSide(enemy.c - 1, enemy.r, style === "turtle" ? 1.2 : 0.4, "p") === Infinity) enemy.c--;
    render();
  }

  function enemyFire() {
    if (gameOver) return;
    var r = enemy.def.aim === "playerRow" ? player.r : Math.floor(Math.random() * ROWS);
    var dmg = enemy.def.dmg, cls = "enemy", spd = 1;
    if (skill && skill.fx === "bigshot") {
      skill.fire += 1; // 由開場計，每第 3 發火柱彈
      if (skill.fire % 3 === 0) { dmg = Math.round(enemy.def.dmg * 1.5); cls = "enemy bigshot"; skill.last = "bigshot"; fx("火柱!", enemy.c, r, "#ff6a00"); }
    }
    spawnProj({ cls: cls, c: enemy.c + 0.5, r: r, dir: -1, side: "e", dmg: dmg, spd: spd });
    // 4 波難度：第 3 波起機率追加側翼彈、第 4 波最多 2 發（唔郁任何現有彈速／傷害）
    var _wv = enemy.wave || 1, _extra = 0, _ei;
    if (_wv >= 3) {
      if (_wv >= 4) _extra = Math.random() < 0.75 ? 2 : 0;
      else _extra = Math.random() < 0.4 ? 1 : 0;
    }
    for (_ei = 0; _ei < _extra; _ei++) {
      spawnProj({ cls: "enemy", c: enemy.c + 0.5, r: (r + _ei + 1) % ROWS, dir: -1,
        side: "e", dmg: Math.max(1, Math.round(dmg * 0.55)), spd: 1 });
    }
  }

  function fireBuster(opt) {
    var _auto = !!(opt && opt.auto);
    if (deckOpen || oppOpen || shopOpen || mapOpen) return false; // L1：組牌／揀對手／商店／地圖頁期間唔准射（鍵盤、觸控、__t 一律攔）
    if (gameOver) return false;
    if (isStunned()) return false; // 麻痺期間唔可出招
    if (_auto && invisUntil > Date.now()) return false;  // 隱身期間玩家彈會穿過（L1375），自動唔好白射
    if (Date.now() < busterUntil) return false;
    var ready = (Date.now() - chargeStart >= CHARGE_MS);
    var rowMatch = (enemy.r === player.r);
    var useCharged = ready && (!_auto || rowMatch); // B-fix3：自動滿氣但唔對行 → 退化普攻，條氣保留，唔浪費 40 傷大彈
    var dmg = Math.max(1, Math.round((useCharged ? 40 : 10) * atkMul(loadGame()))); // P6 M10
    spawnProj({ cls: useCharged ? "buster charged" : "buster", c: player.c + 0.3, r: player.r, dir: 1, side: "p", dmg: dmg });
    if (!useCharged) fx("射擊", player.c + 0.7, player.r, "#ffe27a");
    glogEv("buster", { row: player.r, eRow: enemy.r, eC: enemy.c, dmg: dmg, kind: useCharged ? "charged" : "normal", skipChargedRow: (_auto && ready && !rowMatch) ? 1 : 0 });
    busterUntil = Date.now() + BUSTER_CD;
    if (!_auto || useCharged) chargeStart = Date.now();
    else chargeStart = Math.min(Date.now(), chargeStart + AUTO_CHARGE_TAX);
    poseShoot();
    renderStatus();
    return true;
  }

  function fireSelected() {
    if (deckOpen || oppOpen || shopOpen || mapOpen) return; // L1：四 view 期間唔准出招（同 fireBuster 一致）
    if (gameOver) return;
    if (isStunned()) return; // 麻痺期間唔可出招
    if (Date.now() < chipUntil) return;
    if (selected < 0 || !hand[selected]) return;
    var type = hand[selected];
    var def = CHIP_DEFS[type];
    // F2/F3：唔合法目標 → 唔消耗 chip、唔入冷卻、唔出招，只提示
    if (def.kind === "panelout" && player.c >= COLS - 1) {
      glogEv("paneloutBlocked", { msg: "前面冇格" }); toast("前面冇格"); return;
    }
    if (def.kind === "panelgrab" && blockedAt(enemy.r, enemy.c)) {
      glogEv("panelgrabDead", { msg: "嗰格已毀" }); toast("嗰格已毀"); return;
    }
    var mul = atkMul(loadGame()); // P6 M9：呼叫側乘（p.dmg 位唔再乘）
    hand[selected] = null;
    chipUntil = Date.now() + CHIP_CD;
    glogEv("card", { type: type, row: player.r, eRow: enemy.r, eC: enemy.c, eHp: enemy.hp });

    if (def.kind === "heal") {
      player.hp = Math.min(curMaxHp, player.hp + def.heal);
      fx("+" + def.heal, player.c, player.r, "#6dff9b", playerFxDY());
    } else if (def.kind === "bomb") {
      var tc = Math.min(Math.max(enemy.c, player.c + 2), COLS - 1);
      spawnProj({ cls: "bomb", c: player.c + 0.3, r: player.r, dir: 1,
        side: "p", dmg: Math.max(1, Math.round(def.dmg * mul)), targetC: tc, targetR: player.r, kind: "bomb" });
    } else if (def.kind === "melee") {
      var swordHit = cellHit("widesword");
      spawnSlash();
      booms.push({ cells: chipCells("widesword"), until: Date.now() + 350 });
      glogEv("sword", { pC: player.c, eC: enemy.c, pRow: player.r, eRow: enemy.r, hit: swordHit });
      if (swordHit) hurtEnemy(Math.max(1, Math.round(def.dmg * mul)));
      else fx("MISS", enemy.c, enemy.r, "#9aa4b8");
    } else if (def.kind === "spread") {
      var srows = spreadRows(player.r), si;
      for (si = 0; si < srows.length; si++)
        spawnProj({ cls: "spread", c: player.c + 0.3, r: srows[si], dir: 1, side: "p", dmg: Math.max(1, Math.round(def.dmg * mul)), kind: "shot" });
      glogEv("spread", { rows: srows });
    } else if (def.kind === "homing") {
      spawnProj({ cls: "homing", c: player.c + 0.3, r: player.r, dir: 1, side: "p", dmg: Math.max(1, Math.round(def.dmg * mul)), kind: "homing" });
    } else if (def.kind === "shield") {
      if (player.shield) { hand[selected] = type; chipUntil = 0; fx("Shield up!", player.c, player.r, "#6ec1ff"); }
      else { player.shield = true; fx("BARRIER", player.c, player.r, "#6ec1ff"); glogEv("shieldOn", {}); }
    } else if (def.kind === "panelgrab") {
      var pgr = enemy.r, pgc = enemy.c;
      if (pgr >= 0 && pgr < ROWS && pgc >= 0 && pgc < COLS) {
        terrain[pgr][pgc] = 1;
        terrainUntil[pgr][pgc] = Date.now() + TERRAIN_BLOCK_MS; // F4：時限 5s（玩家格同款）
        applyTerrainClass(pgr, pgc);
        fx("搶格!", pgc, pgr, "#4da3ff");
        glogEv("panelgrab", { r: pgr, c: pgc });
      }
    } else if (def.kind === "panelout") {
      var por = player.r, poc = player.c + 1; // F2：c=5 已被前置 guard 攔（前面冇格），唔會 clamp 落自己脚下
      if (por >= 0 && por < ROWS && poc >= 0 && poc < COLS) {
        terrain[por][poc] = 2;
        terrainUntil[por][poc] = Date.now() + TERRAIN_BLOCK_MS; // F4：時限 5s（防敵永久卡死）
        applyTerrainClass(por, poc);
        fx("破格!", poc, por, "#ff6b7a");
        glogEv("panelout", { r: por, c: poc });
      }
    } else {
      spawnProj({ cls: type === "cannon" ? "cannon" : "wide", c: player.c + 0.3,
        r: player.r, dir: 1, side: "p", dmg: Math.max(1, Math.round(def.dmg * mul)), kind: type });
    }
    render();
  }

  function doCustom() {
    if (gameOver) return;
    if (gauge < 100) return;
    if (deck.length === 0) { renderStatus(); return; }
    drawToFull();
    gauge = 0;
    render();
  }

  function bombLand(p) {
    var i;
    for (i = 0; i < burns.length; i++) {
      if (burns[i].c === p.targetC && burns[i].r === p.targetR) {
        burns.splice(i, 1); break;
      }
    }
    burns.push({ c: p.targetC, r: p.targetR, until: Date.now() + 1000 });
    var bc = [], rr2, cc2;
    for (rr2 = Math.max(0, p.targetR - 1); rr2 <= Math.min(2, p.targetR + 1); rr2++)
      for (cc2 = Math.max(0, p.targetC - 1); cc2 <= Math.min(5, p.targetC + 1); cc2++)
        bc.push({ r: rr2, c: cc2 });
    booms.push({ cells: bc, until: Date.now() + 900 });
    fx("BOOM", p.targetC, p.targetR, "#ffae42");
    glogEv("bombLand", { tC: p.targetC, tR: p.targetR, eC: enemy.c, eRow: enemy.r });
    if (Math.abs(enemy.c - p.targetC) <= 1 && Math.abs(enemy.r - p.targetR) <= 1) hurtEnemy(p.dmg);
    render();
  }

  function stepProjs(dt) {
    var i, p, prev;
    for (i = projs.length - 1; i >= 0; i--) {
      if (gameOver) break;
      p = projs[i];
      prev = p.c;
      p.prev = prev;
      p.c += p.dir * PROJ_SPEED * (p.spd || 1) * (p.side === "p" ? PLAYER_PROJ_MUL : 1) * dt;
      placeProj(p);

      if (p.side === "p") {
        if (invisUntil > Date.now()) { // 隱身：玩家彈穿過（敵方不受傷）
          if (p.c > COLS + 0.5) { removeProj(i); continue; }
          continue;
        }
        if (p.kind === "wide") {
          if (p.c + 0.22 >= enemy.c - 0.35 && p.c - 0.22 <= enemy.c + 0.35) {
            if (Math.abs(enemy.r - p.r) <= 1) {
              hurtEnemy(p.dmg);
              var fw = [];
              for (var wr = 0; wr < ROWS; wr++) fw.push({ r: wr, c: enemy.c });
              booms.push({ cells: fw, until: Date.now() + 450 });
            } else { glogEv("wideMissRow", { row: p.r, eRow: enemy.r }); fx("MISS", enemy.c, p.r, "#9aa4b8"); }
            removeProj(i); continue;
          }
        } else if (p.kind === "bomb") {
          if (p.c >= p.targetC) {
            bombLand(p); removeProj(i); continue;
          }
        } else if (p.kind === "homing") {
          if (p.r < enemy.r) p.r = Math.min(enemy.r, p.r + HOMING_TRACK * dt);
          else if (p.r > enemy.r) p.r = Math.max(enemy.r, p.r - HOMING_TRACK * dt);
          if (p.c >= enemy.c - 0.35 && p.c <= enemy.c + 0.35) {
            if (Math.abs(enemy.r - p.r) <= 0.75) { hurtEnemy(p.dmg); removeProj(i); continue; }
            if (p.c > COLS + 1) {
              glogEv("shotMiss", { row: Math.round(p.r * 100) / 100, eRow: enemy.r, c: Math.round(p.c * 100) / 100, kind: "homing" });
              removeProj(i); continue;
            }
          }
        } else {
          if (p.c + 0.15 >= enemy.c + 0.5 && p.c - 0.15 <= enemy.c + 1) {
            if (enemy.r === p.r) hurtEnemy(p.dmg);
            else glogEv("shotMissRow", { row: p.r, eRow: enemy.r, c: Math.round(p.c * 100) / 100, kind: p.kind });
            removeProj(i); continue;
          }
        }
        if (p.c > COLS + 0.5) { glogEv("tail", { cls: p.cls, row: p.r, eRow: enemy.r, eC: enemy.c }); removeProj(i); continue; }
      } else {
        if (p.c + 0.12 >= player.c - 0.35 && p.c - 0.12 <= player.c + 0.5) {
          if (player.r === p.r) { hurtPlayer(p.dmg); if (!gameOver) applyHitFx(); }
          removeProj(i); continue;
        }
        if (p.c < -1) { removeProj(i); continue; }
      }
    }
  }

  function frame(ts) {
    var dt = rafLast ? Math.min(0.05, (ts - rafLast) / 1000) : 0;
    rafLast = ts;
    if (!battleActive) { if (shakeAmt > 0 || (shakeEl && shakeEl.style.transform !== "")) { shakeAmt = 0; if (shakeEl) shakeEl.style.transform = ""; } requestAnimationFrame(frame); return; } // P7a：主頁期間唔推進、唔 render（player／enemy 未建立）
    if (Date.now() < _hitstopUntil) { requestAnimationFrame(frame); return; } // FX4-A: 受擊定格
    stepShake(dt); // 批 A：震屏衰減（dt*22 px/s），只寫 #grid-wrap
    if (!gameOver) {
      if (!deckOpen && !oppOpen && !mapOpen && !shopOpen && !rtOpen) {
        stepProjs(dt);
        if (autoFireOn) {
          autoFireAcc += dt; // B：自動普攻節拍（暫停頁期間唔累加）
          if (autoFireAcc >= AUTO_MS / 1000) {
            if (fireBuster({ auto: true })) autoFireAcc = 0; // B-fix1：射到先清零
            else autoFireAcc = Math.min(autoFireAcc, AUTO_MS / 1000); // 射唔到（守衛攔）→ 封頂保留，下幀即再試，唔蝕一整拍
          }
        }
        if (!manualSkillTick) updateSkills(dt);
      } // 組牌／揀對手／地圖／商店／撤退確認期間零推進
      var now = Date.now(), i;
      terrainTick(); // F4：每幀掃地形時限，到期即清 0＋re-apply class（唔靠 query 先同步）
      for (i = burns.length - 1; i >= 0; i--) {
        if (burns[i].until <= now) burns.splice(i, 1);
      }
      for (i = booms.length - 1; i >= 0; i--) {
        if (booms[i].until <= now) booms.splice(i, 1);
      }
      render();
    }
    requestAnimationFrame(frame);
  }

  function restart() {
    shakeAmt = 0; if (shakeEl) shakeEl.style.transform = ""; // 批 A：清殘留震動
    manualSkillTick = false; // fix1：清 test-only 手動 tick 旗標，否則 restart 後技能永久凍結
    _hitstopUntil = 0; _lastPHp = -1; _lastEHp = -1; // 挑刺#8: 清上局定格/HP 閃追蹤，防新局帶住舊狀態
    var keepMapNode = mapBattleNode; // M1：地圖開嘅仗要保留標記，勝利先推進 map（非地圖戰鬥本身為 null）
    homeOpen = false;
    var hvEl = $("homeview"); if (hvEl) hvEl.classList.remove("open");
    battleActive = true; // P7a：restart ＝正式開戰
    oppOpen = false; deckOpen = false; mapOpen = false; mapFromOpp = false;
    shopOpen = false;
    var svEl = $("shopview"); if (svEl) svEl.classList.remove("open");
    var dvEl = $("deckview"); if (dvEl) dvEl.classList.remove("open");
    var ovEl = $("oppview"); if (ovEl) ovEl.classList.remove("open");
    mapResult = "";
    pauseAt = 0;
    clearTimers();
    setPlayerPose("idle", 0);
    var i;
    for (i = 0; i < projs.length; i++) {
      if (projs[i].el && projs[i].el.parentNode) projs[i].el.parentNode.removeChild(projs[i].el);
    }
    projs = [];
    holdTicks = 0; // 三輪 P2-4：跨局清持槍計數
    booms.length = 0;
    // 批 B：回收本場殘粒回 brkPool，新一場開頭零殘粒
    for (i = 0; i < brkActive.length; i++) brkRetire(brkActive[i]);
    brkActive.length = 0;
    if (brkRaf) { cancelAnimationFrame(brkRaf); brkRaf = 0; }
    brkLast = 0;
    fxClearAll(); // FX pack：清殘粒
    mapFixCurrent(); // P4：舊／手改檔 current 唔對 id → n1（"done" 除外）
    var sv = loadGame();
    var oppCur = (sv && sv.progress && sv.progress.opponents) ? sv.progress.opponents.current : "met";
    var svCleared = (sv && sv.progress && sv.progress.opponents && Array.isArray(sv.progress.opponents.cleared)) ? sv.progress.opponents.cleared : [];
    var oppDef = OPPONENTS.filter(function (o) { return o.id === oppCur; })[0];
    var oppIdx = oppDef ? OPPONENTS.indexOf(oppDef) : -1;
    // P8：比賽場次強制用路線對手，繞過 cleared 順序解鎖校驗
    if (tourneyMatch) { oppCur = tourneyMatch.oppId; oppDef = OPPONENTS.filter(function (o) { return o.id === oppCur; })[0]; oppIdx = oppDef ? OPPONENTS.indexOf(oppDef) : -1; }
    // P8：test-only 強制對手（自由對戰都出得到新角色，供 round-10 驗 skillFx）
    else if (testForceOpp) { oppCur = testForceOpp; oppDef = OPPONENTS.filter(function (o) { return o.id === oppCur; })[0]; oppIdx = oppDef ? OPPONENTS.indexOf(oppDef) : -1; }
    // 校驗：手改檔 id 錯／缺欄／未解鎖 → 第一個未通關對手 → 再唔得 → OPPONENTS[0]
    if (!tourneyMatch && !testForceOpp && (oppIdx < 0 || oppDef.tourneyOnly || !oppUnlocked(oppIdx, svCleared))) { // fix9：舊檔殘留比賽專用角都踢返自由對戰
      oppDef = null;
      for (i = 0; i < OPPONENTS.length; i++) {
        if (OPPONENTS[i].tourneyOnly) continue; // fix9：比賽專用角唔入自由對戰
        if (svCleared.indexOf(OPPONENTS[i].id) < 0) { oppDef = OPPONENTS[i]; break; }
      }
      if (!oppDef) oppDef = OPPONENTS.filter(function (o) { return !o.tourneyOnly; })[0];
    }
    curMaxHp = maxHpOf(sv); // P6 M14：出戰時更新上限快取（render 唔再 loadGame）
    player = { c: 0, r: 1, hp: hpVal(sv && sv.progress ? sv.progress.hp : curMaxHp, curMaxHp), shield: false };
    enemy = { c: 5, r: 1, hp: oppDef.hp, maxHp: oppDef.hp, def: oppDef, wave: 1, moveAt: Date.now() + 2500 };
    resetSkill(oppDef); // P8 D：每次開戰重置 skillFx 計時
    resetTerrain(); applyAllTerrain(); // 地形：每局清零並 re-apply class（restart 重建唔流失）
    document.documentElement.style.setProperty("--e", oppDef.color);
    document.documentElement.style.setProperty("--e2", oppDef.color);
    var eLbl = $("e-hp-label");
    if (eLbl) eLbl.textContent = oppDef.name;
    deck = buildDeck();
    hand = [null, null, null, null, null];
    // 開戰注入 Regular（容量式 MB）：開局一次，Regular 卡必入 hand[0]，其餘照 drawToFull
    var regPick = regularOf(sv);
    if (regPick) { var regAt = deck.indexOf(regPick); if (regAt >= 0) hand[0] = deck.splice(regAt, 1)[0]; }
    drawToFull();
    gauge = 0;
    selected = -1;
    busterUntil = 0;
    chipUntil = 0;
    chargeStart = Date.now(); // 開局開始充能（第一撳 = 10 傷）
    autoFireAcc = 0; // B：新局清零自動普攻節拍
    gameOver = null;
    burns = [];
    $("overlay").classList.remove("show");
    var mvEl = $("mapview");
    if (mvEl) mvEl.classList.remove("open");
    render();
    buildCellXYCache(); // 批 C 修：入戰量一次格座標（此後彈幕／fx 純算術，零 rect 讀取）

    startTimers(oppDef);

    var tbEl = $("touchbar");
    if (tbEl) tbEl.style.pointerEvents = ""; // 結算畫面收起，touchbar 恢復可撳
    updateHud(); // P4：HUD 顯示 zenny／shards
    syncTouchbar(); // P8：入戰即顯示 touchbar（3 粒）並校正高度
    mapBattleNode = keepMapNode; // M1：保留地圖仗標記（R／closeDeck 重開後勝利仍可推進 map；非地圖仗本身 null，等同清）
    syncViewHomes(); // M4：入戰即收四 view 嘅 🏠
  }

  function startTimers(oppDef) {
    timers.push(setInterval(playerAI, 500));
    timers.push(setInterval(enemyAI, oppDef.moveMs));
    timers.push(setInterval(enemyFire, oppDef.fireMs));
    timers.push(setInterval(function () {
      if (gameOver) return;
      if (gauge < 100) gauge = Math.min(100, gauge + 10);
      render();
    }, 1000));
  }

  // 由揀對手頁返回：保留當前戰局（HP／位置／手牌），只重上 interval
  // 暫停補償：扣返開頁期間（充能／冷卻凍結，唔會白送充能）
  // 每次開 modal 前先補上一段凍結（防 pauseAt 被覆寫漏補）
  function markPause() {
    if (pauseAt) shiftCharge();
    pauseAt = Date.now();
  }

  function shiftCharge() {
    if (!pauseAt) return;
    var d = Date.now() - pauseAt;
    if (chargeStart) chargeStart += d;
    if (busterUntil) busterUntil += d;
    pauseAt = 0;
  }

  function resumeBattle() {
    shiftCharge();
    clearTimers();
    startTimers(enemy.def || OPPONENTS[0]);
    var tbEl = $("touchbar");
    if (tbEl) tbEl.style.pointerEvents = "";
    render();
  }

  window.addEventListener("keydown", function (e) {
    if (rtOpen) { if (e.key === "Escape") { e.preventDefault(); closeRetreat(true); } return; } // 撤退確認框：只認 Esc＝取消
    if (homeOpen || deckOpen || oppOpen || mapOpen || shopOpen) return; // 主頁／組牌／揀對手／地圖／商店頁期間鍵盤全隔離（R/1-5/X/Z/C 忽略）
    if (e.key >= "1" && e.key <= "5") {
      selected = parseInt(e.key, 10) - 1;
      render();
      return;
    }
    var k = e.key.toLowerCase();
    if (k === "x" || e.key === "Enter") {
      if (gameOver) { /* 結算中：Enter 放行畀 overlay 按鈕 */ }
      else { e.preventDefault(); fireSelected(); }
    }
    else if (k === "z" || e.code === "Space") { e.preventDefault(); if (e.repeat) return; fireBuster(); }
    else if (k === "c") { e.preventDefault(); doCustom(); }
    else if (k === "r") { e.preventDefault(); restart(); }
  });

  // ===== 觸控/點擊 UI（手機同滑鼠都玩到）=====
  var tbar = document.createElement("div");
  tbar.id = "touchbar";
  tbar.style.cssText = "position:fixed;bottom:0;left:0;right:0;display:flex;gap:8px;padding:8px 10px;background:rgba(22,26,34,.96);border-top:1px solid #3a4152;z-index:99";
  function mkBtn(label, fn, color) {
    var b = document.createElement("button");
    b.textContent = label;
    b.style.cssText = "flex:1;min-width:0;min-height:56px;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:1px solid #4a5165;border-radius:8px;background:" + (color || "#232a38") + ";color:#e8ecf4;cursor:pointer;-webkit-tap-highlight-color:transparent";
    b.addEventListener("click", function (e) { e.preventDefault(); fn(); });
    return b;
  }
  var _b1 = mkBtn("⚡ 出招", function () { fireSelected(); }, "#1f4b8f");
  var _b2 = mkBtn("Buster", function () { fireBuster(); }, "#232a38");
  var _b3 = mkBtn("♻ Custom", function () { doCustom(); }, "#6b4d1f");
  _b1.title = "出招（鍵盤：X 或 Enter）"; _b1.setAttribute("aria-label", "出招 X 或 Enter");
  _b2.title = "Buster 射擊／集氣炮（鍵盤：Z 或 Space）"; _b2.setAttribute("aria-label", "Buster Z 或 Space");
  _b3.title = "Custom（鍵盤：C）"; _b3.setAttribute("aria-label", "Custom C");
  tbar.appendChild(_b1);
  tbar.appendChild(_b2);
  tbar.appendChild(_b3);
  document.body.appendChild(tbar);
  // ===== 撤退掣（2026-12-06）：戰鬥頁角位細掣 → 確認 → 結束戰鬥返主頁（零獎零罰）=====
  var rtBtn = document.createElement("button");
  rtBtn.id = "tb-retreat";
  rtBtn.type = "button";
  rtBtn.textContent = "撤退";
  rtBtn.title = "撤退：結束呢場（唔計勝）";
  rtBtn.setAttribute("aria-label", "撤退，結束呢場");
  tbar.appendChild(rtBtn);
  rtBtn.addEventListener("click", function (e) { e.preventDefault(); openRetreat(); });
  (function () {
    var ok = $("rt-ok"), no = $("rt-cancel"), md = $("rt-modal");
    if (no) no.addEventListener("click", function (e) { e.preventDefault(); closeRetreat(true); });
    if (ok) ok.addEventListener("click", function (e) { e.preventDefault(); performRetreat(); });
    if (md) md.addEventListener("click", function (e) { if (e.target === md) closeRetreat(true); });
  })();
  function openRetreat() {
    if (!battleActive || gameOver || rtOpen) return;
    var m = $("rt-modal");
    if (!m) return;
    rtOpen = true;
    markPause(); // 開框期間凍結充能／冷卻（同組牌頁一致）
    clearTimers(); // pause：停 playerAI/enemyAI/enemyFire/gauge，開框期間不再生彈
    for (var pi = projs.length - 1; pi >= 0; pi--) { var pe = projs[pi]; if (pe && pe.parentNode) pe.parentNode.removeChild(pe); } // C5：開框＝暫停畫面，場上子彈清走
    projs = [];
    m.classList.add("show");
    m.setAttribute("aria-hidden", "false");
    var tbEl = $("touchbar"); if (tbEl) tbEl.style.pointerEvents = "none"; // 個框上面唔准隔住撳戰鬥掣
    var c = $("rt-cancel"); if (c && c.focus) c.focus();
  }
  function closeRetreat(resume) {
    if (!rtOpen) return;
    rtOpen = false;
    var m = $("rt-modal");
    if (m) { m.classList.remove("show"); m.setAttribute("aria-hidden", "true"); }
    var tbEl = $("touchbar"); if (tbEl) tbEl.style.pointerEvents = "";
    if (resume !== false) { shiftCharge(); if (battleActive && !gameOver) startTimers((enemy && enemy.def) || OPPONENTS[0]); } // 取消：補返暫停期間，唔白送充能／冷卻，並重啟四個 interval
  }
  // 撤退＝結束戰鬥返主頁：唔寫勝負、唔派獎、唔扣血、唔推進地圖（零存檔寫入）。
  // 比賽仗：路線要勝負先推進，撤退當「輸」處理 —— t.active 保留（同輸咗一樣可再戰、history 唔記），
  // 只清 runtime tourneyMatch，免之後自由對戰被當成比賽場（dangling state 清乾淨）。
  function performRetreat() {
    if (!battleActive) return;
    closeRetreat(false);
    battleActive = false; gameOver = null; mapBattleNode = null; tourneyMatch = null;
    player = null; enemy = null; hand = []; gauge = 0; selected = -1;
    chipUntil = 0; busterUntil = 0; chargeStart = 0; autoFireAcc = 0;
    skill = null; seeds = []; stunUntil = 0; slowUntil = 0; invisUntil = 0; vacuum = null;
    var i;
    for (i = 0; i < projs.length; i++) {
      if (projs[i].el && projs[i].el.parentNode) projs[i].el.parentNode.removeChild(projs[i].el);
    }
    projs = [];
    burns.length = 0;
    booms.length = 0;
    for (i = 0; i < brkActive.length; i++) brkRetire(brkActive[i]); // 回收爆格粒子，停殘留 rAF
    brkActive.length = 0;
    if (brkRaf) { cancelAnimationFrame(brkRaf); brkRaf = 0; }
    brkLast = 0;
    fxClearAll(); // FX pack：清殘粒
    shakeAmt = 0; if (shakeEl) shakeEl.style.transform = "";
    clearTimers();
    showHome();
    syncTouchbar();
    toast("已撤退：呢場唔計勝");
  }
  // P8 A.2：touchbar 只喺戰鬥中出現（battleActive=true），平時成條 hide
  function syncTouchbar() {
    var tb = $("touchbar");
    if (tb) tb.style.display = (battleActive && !gameOver) ? "flex" : "none"; // 結算（gameOver）時一起 hide，撤退掳不殘留
    if (!battleActive && rtOpen) closeRetreat(false); // 戰鬥已完（勝／負／撤退）→ 收確認框防殘留
    var ab = $("appbar");
    if (ab) ab.style.display = battleActive ? "none" : "block"; // 戰鬥頁（第二期）暫唔用固定頂欄
    syncAppbarH();
    syncTbarPad();
  }
  // 固定頂欄高度 → --ab-h（6 個 fixed view 用 top:var(--ab-h) 讓位）
  function syncAppbarH() {
    var ab = $("appbar");
    var h = (ab && ab.style.display !== "none") ? ab.offsetHeight : 0;
    document.documentElement.style.setProperty("--ab-h", h + "px");
    syncRailOverflow();
  }
  // 橫欄溢出：文字／字體／寬度改變後重算 .rail-overflow（無 keyframes）
  function syncRailOverflow() {
    var rail = document.querySelector("#appbar .ab-rail");
    var abEl = document.getElementById("appbar");
    if (rail && abEl) abEl.classList.toggle("rail-overflow", rail.scrollWidth > rail.clientWidth + 1);
  }
  // webfont 異步載入後高度可能變，重新計 --ab-h（無 keyframes）
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncAppbarH);
  // L16：paddingBottom 按 touchbar 實際高度計（取代寫死 76px）；P8：隱藏時唔留白
  function syncTbarPad() {
    var tb = $("touchbar");
    var h = (tb && tb.style.display !== "none") ? tb.offsetHeight : 0;
    document.body.style.paddingBottom = (h > 0 ? h + 8 : 0) + "px";
  }
  syncTouchbar();
  setTimeout(syncTouchbar, 0);
  syncAppbarH();
  setTimeout(syncAppbarH, 0);
  setTimeout(syncAppbarH, 300);
  window.addEventListener("resize", function () { syncAppbarH(); syncTbarPad(); buildCellXYCache(); });
  // chip 卡點擊：點一下=選、已選再點=出招
  document.addEventListener("click", function (e) {
    if (chipInfoPressAt && Date.now() - chipInfoPressAt < 800) { chipInfoPressAt = 0; return; } // 長按開 info 後吞掉該次 click
    var t = e.target;
    while (t && t.parentNode && t.parentNode.id !== "hand") t = t.parentNode;
    if (!t || !t.parentNode || t.parentNode.id !== "hand") return;
    var idx = Array.prototype.indexOf.call(t.parentNode.children, t);
    if (idx < 0 || !hand[idx] || typeof hand[idx] === "undefined") return;
    if (selected === idx) fireSelected();
    else { selected = idx; render(); }
  });

  // 視覺 v1：chip info 彈窗（雙擊/長按開）——大圖顯示該 chip 對應 SVG
  var ciOpen = false;
  function showChipInfo(id) {
    if (!id || !CHIP_DEFS[id]) return false;
    var m = $("chipInfo"), img = $("ci-img"), nm = $("ci-nm"), inf = $("ci-info");
    if (!m || !img) return false;
    var fb = $("ci-fb");
    if (id === "panelgrab" || id === "panelout") {
      // F8：地形 chip 冇新 SVG → CSS 漸變＋文字 fallback（同 renderHand 同款），唔准指 chip_<id>.svg
      img.style.display = "none";
      img.removeAttribute("src");
      if (!fb) {
        fb = document.createElement("div");
        fb.id = "ci-fb";
        fb.className = "ci-fb";
        img.parentNode.insertBefore(fb, img);
      }
      fb.style.display = "";
      fb.style.backgroundImage = (id === "panelgrab")
        ? "linear-gradient(135deg, rgba(61,139,255,.5), rgba(6,9,15,.92) 55%), linear-gradient(180deg, #1a3a6b, #0d1f3c)"
        : "linear-gradient(135deg, rgba(255,80,80,.4), rgba(6,9,15,.92) 55%), linear-gradient(180deg, #3a1a1a, #150a0a)";
      fb.textContent = CHIP_DEFS[id].name;
    } else {
      if (fb) fb.style.display = "none";
      img.style.display = "";
      img.onerror = function () { this.style.display = "none"; }; // SVG 欠一：隱藏圖，不出 broken icon
      img.src = "assets/chips/chip_" + id + ".svg";
      img.alt = CHIP_DEFS[id].name;
    }
    if (nm) nm.textContent = CHIP_DEFS[id].name;
    if (inf) inf.textContent = CHIP_DEFS[id].info;
    m.classList.add("show");
    m.setAttribute("aria-hidden", "false");
    ciOpen = true;
    return true;
  }
  function hideChipInfo() {
    var m = $("chipInfo");
    if (!m) return;
    m.classList.remove("show");
    m.setAttribute("aria-hidden", "true");
    ciOpen = false;
  }
  (function () {
    var h = $("hand");
    if (!h) return;
    h.addEventListener("dblclick", function (e) {
      var t = e.target;
      while (t && t.parentNode !== h) t = t.parentNode;
      if (!t) return;
      var i = Array.prototype.indexOf.call(h.children, t);
      if (i >= 0 && hand[i]) showChipInfo(hand[i]);
    });
    var lpTimer = 0, lpId = null;
    function cancelLp() { if (lpTimer) { clearTimeout(lpTimer); lpTimer = 0; } lpId = null; }
    h.addEventListener("pointerdown", function (e) {
      var t = e.target;
      while (t && t.parentNode !== h) t = t.parentNode;
      if (!t) return;
      var i = Array.prototype.indexOf.call(h.children, t);
      if (i < 0 || !hand[i]) return;
      cancelLp(); lpId = hand[i];
      lpTimer = setTimeout(function () {
        lpTimer = 0;
        if (lpId) { chipInfoPressAt = Date.now(); showChipInfo(lpId); }
      }, 550);
    });
    h.addEventListener("pointerup", cancelLp);
    h.addEventListener("pointercancel", cancelLp);
    h.addEventListener("pointerleave", cancelLp);
    var m = $("chipInfo");
    if (m) m.addEventListener("click", function (e) {
      if (e.target === m || e.target.id === "ci-close") hideChipInfo();
    });
    document.addEventListener("keydown", function (e) { if (ciOpen && e.key === "Escape") hideChipInfo(); });
  })();

  /* ===== 揀對手頁（P3）：揀完上場 ===== */
  /* ===== 揀對手頁（P3）===== */
  var oppOpen = false, oppPicked = null;

  function oppCleared() {
    var s = loadGame();
    var o = (s && s.progress && s.progress.opponents) ? s.progress.opponents : null;
    return (o && Array.isArray(o.cleared)) ? o.cleared : [];
  }

  // 統一補欄＋取寫入用的 opponents 物件（防手改檔缺欄）
  function oppState(s) {
    if (!s.progress) s.progress = {};
    if (!s.progress.opponents) s.progress.opponents = { current: "met", cleared: [] };
    return s.progress.opponents;
  }

  function oppUnlocked(i, cleared) {
    if (i === 0) return true; // 第一個永遠解鎖
    for (var j = 0; j < i; j++) if (cleared.indexOf(OPPONENTS[j].id) < 0) return false;
    return true;
  }

  function renderOpp() {
    var cleared = oppCleared();
    var s = loadGame();
    var cur = (s && s.progress && s.progress.opponents) ? s.progress.opponents.current : "met";
    if (oppPicked === null) oppPicked = cur;
    var list = $("ov-list"), i, o, unlocked, el, picked = -1;
    list.innerHTML = "";
    for (i = 0; i < OPPONENTS.length; i++) {
      o = OPPONENTS[i];
      if (o.tourneyOnly) continue; // P8 D：新角色只經比賽路線出場，自由對戰清單維持四卡
      unlocked = oppUnlocked(i, cleared);
      if (o.id === oppPicked) picked = i;
      el = document.createElement("div");
      el.className = "ov-card" + (unlocked ? "" : " locked") + (o.id === oppPicked ? " sel" : "");
      el.dataset.id = o.id;
      el.innerHTML = '<span class="ov-dot" style="background:' + o.color + '"></span>' +
        '<span class="ov-nm">' + o.name + '</span>' +
        '<span class="ov-info">HP ' + o.hp + '｜移動 ' + o.moveMs + 'ms｜開火 ' + o.fireMs + 'ms' +
        (o.skill ? '｜' + o.skill : '') + '</span>' +
        '<span class="ov-tag">' + (cleared.indexOf(o.id) >= 0 ? "✓ 通關" : (unlocked ? "" : "🔒")) + '</span>';
      list.appendChild(el);
    }
    $("ov-go").disabled = !(picked >= 0 && oppUnlocked(picked, cleared));
  }

  function openOpp() {
    if (battleActive && !testForceView) { toast("戰鬥中，暫時唔開得"); return; } // P8 A.4：戰鬥中一律唔開 view
    if (oppOpen) return; // 重入防護（已開，唔使提示）
    if (deckOpen || mapOpen || shopOpen) { toast("請先關閉目前頁面"); return; } // 四 view 互斥
    hideHome(); // P7a：由主頁開頁即收主頁
    oppOpen = true;
    oppPicked = null;
    markPause();
    clearTimers(); // pause：同組牌頁一樣清四個 interval
    renderOpp();
    $("oppview").classList.add("open");
    staggerIn($("oppview"));
  }

  function closeOpp() {
    oppOpen = false;
    oppPicked = null;
    $("oppview").classList.remove("open");
    if (!battleActive) { showHome(); return; } // P7a：由主頁開嘅頁，返回＝返主頁
    if (gameOver) restart();   // 結算畫面：照舊重開
    else resumeBattle();       // 對戰中：保留戰局返回
  }

  $("ov-list").addEventListener("click", function (e) {
    var t = e.target;
    while (t && t.parentNode && t.parentNode.id !== "ov-list") t = t.parentNode;
    if (!t || !t.parentNode || t.parentNode.id !== "ov-list") return;
    var id = t.dataset ? t.dataset.id : null;
    if (!id) return;
    var i = -1, k;
    for (k = 0; k < OPPONENTS.length; k++) if (OPPONENTS[k].id === id) i = k;
    if (i < 0 || !oppUnlocked(i, oppCleared())) return; // 鎖卡 click 無效
    oppPicked = id;
    renderOpp();
  });

  $("ov-go").addEventListener("click", function (e) {
    e.preventDefault();
    if ($("ov-go").disabled || !oppPicked) return;
    var s = loadGame();
    var opp = oppState(s);
    opp.current = oppPicked; // saveGame 先，restart 才讀到新值
    if (!saveGame(s)) {
      var m = $("ov-msg");
      if (m) { m.textContent = "⚠儲存失敗（當前對手未保存）"; m.style.color = "#ff6b7a"; }
      return;
    }
    var m2 = $("ov-msg");
    if (m2) { m2.textContent = ""; m2.style.color = ""; }
    // 上場：直接收 overlay＋restart 換對手（唔經 closeOpp 免得 resume 舊局）
    var keepBattleNode = mapBattleNode; // 地圖開嘅仗：restart 會清，補返
    oppOpen = false; oppPicked = null;
    $("oppview").classList.remove("open");
    restart();
    mapBattleNode = keepBattleNode;
  });

  $("ov-back").addEventListener("click", function (e) {
    e.preventDefault();
    if (mapFromOpp) {
      // P4：由地圖入嚟揀對手 → 返地圖（唔 resume 舊局）
      mapFromOpp = false;
      mapBattleNode = null; // 退出揀對手 = 唔係地圖開嘅仗
      oppOpen = false;
      oppPicked = null;
      $("oppview").classList.remove("open");
      openMap();
      return;
    }
    closeOpp(); // 唔改 current，重開返舊對手
  });

  $("ov-again").addEventListener("click", function (e) {
    e.preventDefault();
    restart();
  });

  $("ov-next").addEventListener("click", function (e) {
    e.preventDefault();
    if (gameOver !== "win") return; // 連擊防護：只喺勝利結算可用
    this.style.display = "none";    // 撳完即收，防連按推多級（restart 會按需要用返）
    var s = loadGame();
    var opp = oppState(s);
    var freeOpps = OPPONENTS.filter(function (o) { return !o.tourneyOnly; }); // fix9：自由對戰清單排除比賽專用角
    var curId = opp.current;
    var idx = -1, i;
    for (i = 0; i < freeOpps.length; i++) if (freeOpps[i].id === curId) idx = i;
    if (idx < 0 || !freeOpps[idx + 1]) return;
    opp.current = freeOpps[idx + 1].id;
    saveGame(s);
    restart();
  });

  /* ===== 世界地圖＋事件＋獎勵（P4）===== */
  function mapNode(id) {
    for (var i = 0; i < MAP_NODES.length; i++) if (MAP_NODES[i].id === id) return MAP_NODES[i];
    return null;
  }

  // 補欄＋取地圖物件（防手改檔缺欄）；cleared 只保留已知節點，未知 id 忽略
  function mapState(s) {
    if (!s.progress || typeof s.progress !== "object") s.progress = {};
    if (!s.progress.map || typeof s.progress.map !== "object") s.progress.map = { current: "start", cleared: [] };
    var m = s.progress.map;
    if (!Array.isArray(m.cleared)) m.cleared = [];
    var clean = [], i, j;
    for (i = 0; i < m.cleared.length; i++) {
      for (j = 0; j < MAP_NODES.length; j++) if (MAP_NODES[j].id === m.cleared[i]) { clean.push(m.cleared[i]); break; }
    }
    m.cleared = clean;
    return m;
  }

  // current 校驗：有效 id 或 "done" 才放行；否則設返 n1，回傳原本有冇效
  function mapValidCurrent(s) {
    var m = mapState(s), cur = m.current, i;
    if (cur === "done") return true;
    for (i = 0; i < MAP_NODES.length; i++) if (MAP_NODES[i].id === cur) return true;
    m.current = "n1";
    return false;
  }

  // 落盤版校驗：corrupt／無檔唔寫（沿用 ensureDeck 慣例）
  function mapFixCurrent() {
    var raw;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return; }
    if (raw === null || raw === undefined) return;
    try { JSON.parse(raw); } catch (e2) { return; }
    var s = loadGame();
    if (!mapValidCurrent(s)) saveGame(s);
  }

  // P6：純函式（絕對唔 loadGame）；max 冇傳就用 PLAYER_MAX
  function hpVal(v, max) {
    var cap = (typeof max === "number" && isFinite(max) && max > 0) ? max : PLAYER_MAX;
    v = Number(v);
    if (!isFinite(v)) return cap;
    return Math.max(1, Math.min(cap, Math.round(v)));
  }

  // P6 強化純函式：s 傳入（唔 loadGame）
  function statLv(s, k, cap) {
    var st = (s && s.navi && s.navi.roster && s.navi.roster.rockman && s.navi.roster.rockman.stats) || {};
    var v = Math.floor(Number(st[k]));
    if (!isFinite(v) || v < 0) v = 0;
    return Math.min(cap, v);
  }
  function maxHpOf(s) { return PLAYER_MAX + statLv(s, "hp", 5) * 100; }
  function atkMul(s) { return 1 + statLv(s, "atk", 5) * 0.10; }
  function spdMul(s) { return 1 + statLv(s, "spd", 3) * 0.08; }

  function ecoVal(v) {
    v = Number(v);
    return isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  }

  function mapTypeLabel(t) {
    return t === "event" ? "事件" : t === "rest" ? "休息" : t === "battle" ? "戰鬥" : "BOSS";
  }

  function updateHud() {
    var s = loadGame();
    var z = ecoVal(s.economy ? s.economy.zenny : 0);
    var sh = ecoVal(s.economy ? s.economy.shards : 0);
    var elZ = $("hud-zenny"), elS = $("hud-shards"), elE = $("mp-eco");
    if (elZ) elZ.textContent = "💰 " + z + " Z";
    if (elS) elS.textContent = "💎 " + sh;
    if (elE) elE.textContent = "💰 " + z + " Z　💎 " + sh;
  }

  /* ===== Pet 主頁＋選單（P7a）===== */
  function hideHome() {
    homeOpen = false;
    bgLeave(); // 主頁收起：停背景 rAF
    var hv = $("homeview");
    if (hv) hv.classList.remove("open");
    closeTournament(); // fix3：收主頁時一併收比賽頁，防疊層殘留
  }

  // M4：戰鬥中隱藏四 view 標題列嘅 🏠（防誤撳重開白打）；主頁模式照舊顯示
  var VIEW_HOME_IDS = ["dv-home", "opp-home", "mp-home", "sh-home"];
  function syncViewHomes() {
    for (var i = 0; i < VIEW_HOME_IDS.length; i++) {
      var b = $(VIEW_HOME_IDS[i]);
      if (!b) continue;
      if (battleActive) { b.style.display = "none"; b.disabled = true; }
      else { b.style.display = ""; b.disabled = false; }
    }
  }

  /* ===== 批 C：展示層小工具（stagger／toast／tweenNum）===== */
  // 入場 stagger：容器加 .view.active，子女先清 .in → reflow → 再加 .in
  // 同 frame 加 class 唔會觸發 transition，所以一定要 void offsetWidth 迫一次 reflow
  function staggerIn(host) {
    if (!host) return;
    host.classList.add("view");
    host.classList.add("active");
    var kids = host.children, i;
    for (i = 0; i < kids.length; i++) kids[i].classList.remove("in");
    void host.offsetWidth;
    for (i = 0; i < kids.length; i++) kids[i].classList.add("in");
    if (host.__stgT) clearTimeout(host.__stgT);
    host.__stgT = setTimeout(function () {
      host.classList.remove("active");   // 收工後放返正常 style，唔阻 :hover
      host.__stgT = 0;
    }, 900);
  }

  // Toast：translateX(120%) → 0，.35s；同時最多疊幾條，2.2s 後自動走
  function toast(msg, err) {
    if (!msg) return;
    var box = $("toast-stack");
    if (!box) {
      box = document.createElement("div");
      box.id = "toast-stack";
      box.setAttribute("aria-live", "polite");
      document.body.appendChild(box);
    }
    var el = document.createElement("div");
    el.className = "toast" + (err ? " err" : "");
    el.textContent = msg;
    box.appendChild(el);
    void el.offsetWidth;                 // 先 reflow，令 translateX(120%) 生效
    el.classList.add("in");
    setTimeout(function () {
      el.classList.remove("in");
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 380);
    }, 2200);
  }

  // 數字滾動：380ms easeOutCubic（只寫 textContent，唔碰遊戲數值）
  function tweenNum(el, to, ms, fmt) {
    if (!el || typeof to !== "number" || !isFinite(to)) return;
    var f = fmt || function (v) { return String(Math.round(v)); };
    var from = parseFloat(String(el.textContent).replace(/[^\d.-]/g, ""));
    if (!isFinite(from) || from === to) { el.textContent = f(to); return; }
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var dur = ms || 380;
    if (el.__twRaf) { cancelAnimationFrame(el.__twRaf); el.__twRaf = 0; }
    function step(ts) {
      var k = Math.min(1, (ts - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      if (k < 1) { el.textContent = f(from + (to - from) * e); el.__twRaf = requestAnimationFrame(step); }
      else { el.__twRaf = 0; el.textContent = f(to); }
    }
    step(t0);
  }

  // 主頁顯示：四 view 全收、主頁出（戰鬥中唔准中途返，避免誤觸中斷）
  function showHome() {
    if (battleActive) return;
    closeTournament(); // fix3：主頁顯示時一併收比賽頁
    oppOpen = false; deckOpen = false; mapOpen = false; shopOpen = false;
    mapFromOpp = false; oppPicked = null;
    testForceOpp = null; // P8：回主頁清 test-only 強制對手
    var ids = ["oppview", "deckview", "mapview", "shopview"], i;
    for (i = 0; i < ids.length; i++) { var el = $(ids[i]); if (el) el.classList.remove("open"); }
    var ov = $("overlay"); if (ov) ov.classList.remove("show");
    clearTimers();
    pauseAt = 0;
    rafLast = 0;
    homeOpen = true;
    renderHome();
    var hv = $("homeview"); if (hv) hv.classList.add("open");
    staggerIn(document.querySelector("#homeview .hv-wrap"));
    syncViewHomes();
    syncTouchbar(); // P8：非戰鬥 hide 整條 touchbar
    syncHomeBattleBtn(); // P8：比賽進行中出戰鈕→返回比賽
    bgEnter(); // 主頁動態背景：resume（15fps 封頂；戰鬥／hidden 停）
  }

  // 主頁卡片：全部只讀 loadGame，唔新增存檔欄位；缺欄／壞檔顯示 0／預設
  function renderHome() {
    var nm = "Rockman", maxHp = PLAYER_MAX, zenny = 0, shards = 0, hpCur = -1;
    var rs = { hp: 0, atk: 0, spd: 0 };
    try {
      var s = loadGame();
      var r = s && s.navi && s.navi.roster && s.navi.roster.rockman;
      if (r) {
        if (typeof r.name === "string" && r.name) nm = r.name;
        if (r.stats && typeof r.stats === "object") rs = r.stats;
      }
      maxHp = maxHpOf(s);
      hpCur = hpVal(s && s.progress ? s.progress.hp : maxHp, maxHp);
      if (s && s.economy) { zenny = ecoVal(s.economy.zenny); shards = ecoVal(s.economy.shards); }
    } catch (e) {}
    if (!(hpCur >= 0)) hpCur = maxHp;
    function lv(v, cap) {
      v = Math.floor(Number(v));
      if (!isFinite(v) || v < 0) v = 0;
      return Math.min(cap, v);
    }
    var lvHp = lv(rs.hp, 5), lvAtk = lv(rs.atk, 5), lvSpd = lv(rs.spd, 3);
    var eNm = $("hv-name"), eMax = $("hv-max"), eSt = $("hv-stats"),
        eZ = $("hv-zenny"), eS = $("hv-shards");
    if (eNm) eNm.textContent = nm;
    if (eMax) tweenNum(eMax, maxHp, 380);   // 批 C：數值滾動 380ms easeOutCubic
    if (eSt) eSt.textContent = "Lv" + lvHp + " / Lv" + lvAtk + " / Lv" + lvSpd;
    if (eZ) eZ.textContent = "💰 " + zenny + " Z";
    if (eS) eS.textContent = "💎 " + shards;
    // P7c：HP 條比例用 CSS 變數（唔覆寫容器 textContent，保留 badge/條結構）
    var card = document.querySelector("#homeview .hv-card");
    if (card) card.style.setProperty("--hp", String(Math.max(0, Math.min(1, hpCur / maxHp))));
    // P7c：三圍 badge 以子節點更新，hv-stats 原字串照舊可讀
    var bvs = document.querySelectorAll("#homeview .hv-bv");
    if (bvs.length >= 3) {
      var _lf = function (v) { return "Lv" + Math.round(v); };
      tweenNum(bvs[0], lvHp, 380, _lf);
      tweenNum(bvs[1], lvAtk, 380, _lf);
      tweenNum(bvs[2], lvSpd, 380, _lf);
    }
  }

  // 只掛 showHome（主頁唯一顯示點）：每次返主頁按存檔狀態刷新出戰鈕文字
  // 讀 loadGame()（migration 清洗後）判斷比賽進行中；flag 判斷唔靠文字全等，try-catch 自保
  var homeBtnTourney = false;
  function syncHomeBattleBtn() {
    var act = false;
    try {
      var sv = loadGame();
      var a = (sv && sv.tournament) ? sv.tournament.active : null;
      act = !!(a && Array.isArray(a.route) && typeof a.idx === "number" && isFinite(a.idx) && Math.floor(a.idx) === a.idx && a.idx >= 0 && a.idx < a.route.length);
    } catch (e) { act = false; }
    homeBtnTourney = act;
    var b = $("hv-battle"); if (b) b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ic-sword"/></svg><span>' + (act ? "返回比賽" : "出戰") + "</span>";
  }
  // 出戰＝現 restart 語義（起新一仗）；主頁／選單入口先收主頁
  function startBattle() {
    hideHome();
    restart();
  }

  // 四 view 嘅 🏠：一律行該 view 原有 close（做齊清理）；非戰鬥時 closeX 內建 showHome 分支
  // M7：唔再繞過 closeX 直接 showHome，避免 deckDraft／ownedCache／deckCorrupt 等殘留
  function homeOrClose(closeFn) {
    closeFn();
  }

  // 導航直轉（brief v2）：地圖開住撳 hv-* 導航掣 → 直接收地圖轉頁。
  // 唔借 closeMap：避免 showHome 閃格／hv-map 自我重開／resumeBattle 靜解 pause（金魚 H2/H3/H4）。
  function dropMapForNav() {
    if (battleActive) return; // 挑刺#1：戰鬥中唔收圖（A.4 拒絕時地圖要原封）
    if (!mapOpen) return;
    mapOpen = false; mapFromOpp = false;
    var el = $("mapview"); if (el) el.classList.remove("open");
  }

  // 導航直轉（deck/shop 修正）：組牌／商店開住撳 hv-* → 直接收頁，唔再撞「請先關閉目前頁面」。
  // 只做該頁 close 原有嘅狀態清理（跳過 closeX 入面嘅 showHome，免閃格／背景重入）；battleActive 照舊擋。
  function dropViewForNav() {
    if (battleActive) return; // A.4：戰鬥中一律唔收頁（擋嘅 toast 由 openX 出）
    if (deckOpen) { // 同 closeDeck 清理：草稿／cache／corrupt／停頓時鐘
      deckOpen = false; deckDraft = null; ownedCache = null; deckCorrupt = false; shiftCharge();
      var dv = $("deckview"); if (dv) dv.classList.remove("open");
    }
    if (shopOpen) {
      shopOpen = false;
      var shv = $("shopview"); if (shv) shv.classList.remove("open");
    }
    dropMapForNav();
  }

  $("hv-battle").addEventListener("click", function (e) {
    e.preventDefault();
    dropViewForNav(); // 地圖／組牌／商店開住撳出戰：先收頁（同 H1 restart 補移除同一類修）
    syncHomeBattleBtn(); // L1：click 時重查存檔，唔信 showHome 時 cache 嘅 flag
    if (homeBtnTourney) { openTournament(); } else { startBattle(); }
  });
  $("hv-map").addEventListener("click", function (e) { e.preventDefault(); if (mapOpen) return; dropViewForNav(); openMap(); }); // 例外：已開唔重入（唔重畫／scroll 不變）
  $("hv-deck").addEventListener("click", function (e) { e.preventDefault(); if (deckOpen) return; dropViewForNav(); openDeck(); }); // 已開唔重入（保留草稿）
  $("hv-shop").addEventListener("click", function (e) { e.preventDefault(); if (shopOpen) { shopSelectTab("shop"); return; } dropViewForNav(); openShop("shop"); });
  $("hv-quest").addEventListener("click", function (e) { e.preventDefault(); if (shopOpen) { shopSelectTab("quest"); return; } dropViewForNav(); openShop("quest"); }); // 任務卡喺商店頁：同 view，用 tab 分語意
  $("hv-tourney").addEventListener("click", function (e) { e.preventDefault(); dropViewForNav(); openTournament(); });
  (function () {
    var tb = $("tv-body");
    if (tb) tb.addEventListener("click", function (e) {
      var b = (e.target && e.target.closest) ? e.target.closest("button[data-tv]") : null;
      if (!b) return;
      e.preventDefault();
      var act = b.getAttribute("data-tv");
      if (act === "join") joinTournament(b.getAttribute("data-lv"));
      else if (act === "abandon") abandonTournament();
      else if (act === "fight") launchTourneyMatch();
    });
  })();
  var tvHomeBtn = $("tv-home");
  if (tvHomeBtn) tvHomeBtn.addEventListener("click", function (e) { e.preventDefault(); closeTournament(); showHome(); });
  $("ov-tourney").addEventListener("click", function (e) {
    e.preventDefault();
    battleActive = false; gameOver = null; mapBattleNode = null; tourneyMatch = null; // fix2：清比賽場次，免之後自由對戰被當成比賽
    player = null; enemy = null; hand = []; gauge = 0; selected = -1;
    chipUntil = 0; busterUntil = 0; chargeStart = 0; autoFireAcc = 0;
    for (var pi = 0; pi < projs.length; pi++) { if (projs[pi].el && projs[pi].el.parentNode) projs[pi].el.parentNode.removeChild(projs[pi].el); }
    projs = []; burns.length = 0; booms.length = 0;
    clearTimers();
    var tbEl = $("touchbar"); if (tbEl) tbEl.style.pointerEvents = "";
    $("overlay").classList.remove("show");
    openTournament();
  });
  $("ov-home").addEventListener("click", function (e) {
    e.preventDefault();
    battleActive = false;
    gameOver = null;
    // M6：清乾淨戰局殘留，尤其 mapBattleNode（否則之後贏仗 advanceMapAfterWin 會誤推進地圖）
    mapBattleNode = null;
    tourneyMatch = null; // fix2：清比賽場次，免自由對戰被騎劫成比賽場
    player = null; enemy = null;
    hand = [];
    gauge = 0; selected = -1;
    chipUntil = 0; busterUntil = 0; chargeStart = 0; autoFireAcc = 0;
    for (var pi = 0; pi < projs.length; pi++) {
      if (projs[pi].el && projs[pi].el.parentNode) projs[pi].el.parentNode.removeChild(projs[pi].el);
    }
    projs = []; burns.length = 0; booms.length = 0;
    clearTimers();
    fxClearAll();
    var tbEl = $("touchbar"); if (tbEl) tbEl.style.pointerEvents = ""; // M6：touchbar 復原
    hideHome(); // 保險：先清再經 showHome 重新出
    showHome();
  });
  $("dv-home").addEventListener("click", function (e) { e.preventDefault(); homeOrClose(closeDeck); });
  $("opp-home").addEventListener("click", function (e) { e.preventDefault(); homeOrClose(closeOpp); });
  $("mp-home").addEventListener("click", function (e) { e.preventDefault(); homeOrClose(closeMap); });
  $("sh-home").addEventListener("click", function (e) { e.preventDefault(); homeOrClose(closeShop); });

  /* ===== 商店／任務／對換（P6）===== */
  function naviStatsOf(s) {
    if (!s.navi || typeof s.navi !== "object") s.navi = defaultSave().navi;
    if (!s.navi.roster || typeof s.navi.roster !== "object") s.navi.roster = {};
    if (!s.navi.roster.rockman || typeof s.navi.roster.rockman !== "object")
      s.navi.roster.rockman = { exp: 0, level: 1, stats: { atk: 0, hp: 0, spd: 0 }, forms: [] };
    var r = s.navi.roster.rockman;
    if (!r.stats || typeof r.stats !== "object") r.stats = { atk: 0, hp: 0, spd: 0 };
    var st = r.stats;
    st.hp = Math.max(0, Math.min(5, Math.floor(Number(st.hp) || 0)));
    st.atk = Math.max(0, Math.min(5, Math.floor(Number(st.atk) || 0)));
    st.spd = Math.max(0, Math.min(3, Math.floor(Number(st.spd) || 0)));
    return st;
  }

  function questsOf(s) {
    if (!s.progress || typeof s.progress !== "object") s.progress = {};
    if (!s.progress.quests || typeof s.progress.quests !== "object") s.progress.quests = { active: [], done: [] };
    var q = s.progress.quests;
    if (!Array.isArray(q.active)) q.active = [];
    if (!Array.isArray(q.done)) q.done = [];
    // P6：接取快照基線（id → 接取時 counts）；舊存檔冇 base 一律由 0 起
    if (!q.bases || typeof q.bases !== "object") q.bases = {};
    return q;
  }

  function countsOf(s) {
    if (!s.progress || typeof s.progress !== "object") s.progress = {};
    if (!s.progress.counts || typeof s.progress.counts !== "object")
      s.progress.counts = { wins: 0, events: 0, bosses: 0, mapcleared: 0 };
    var c = s.progress.counts;
    c.wins = ecoVal(c.wins); c.events = ecoVal(c.events);
    c.bosses = ecoVal(c.bosses); c.mapcleared = ecoVal(c.mapcleared);
    return c;
  }

  // M7：開局自動接 q1（只 q1；冪等，已接／已領就唔動）
  function ensureQuests(s) {
    var q = questsOf(s);
    if (q.done.indexOf("q1") < 0 && q.active.indexOf("q1") < 0) { q.active.push("q1"); snapQuestBase(s, "q1"); return true; }
    return false;
  }

  function questById(id) {
    for (var i = 0; i < QUESTS.length; i++) if (QUESTS[i].id === id) return QUESTS[i];
    return null;
  }

  function questProg(s, type) {
    var c = (s && s.progress && s.progress.counts) ? s.progress.counts : {};
    return ecoVal(c[type]);
  }

  // P6：有效進度 = 現時 counts − 接取時快照（未接／舊檔無 base → 由 0 起）
  function questEff(s, q, quest) {
    var cur = questProg(s, quest.type);
    var base = (q && q.bases && q.bases[quest.id]) ? ecoVal(q.bases[quest.id][quest.type]) : 0;
    var v = cur - base;
    return v > 0 ? v : 0;
  }
  // 接取時快照（冪等：同一 id 只記第一次）
  function snapQuestBase(s, id) {
    var q = questsOf(s), c = countsOf(s);
    if (!q.bases[id]) q.bases[id] = { wins: c.wins, events: c.events, bosses: c.bosses, mapcleared: c.mapcleared };
    return q.bases[id];
  }

  // M11：唔用全域 zenny，即讀即寫存檔
  function spendZenny(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    var s = loadGame();
    if (!s.economy || typeof s.economy !== "object") s.economy = { zenny: 0, shards: 0 };
    var z = ecoVal(s.economy.zenny);
    if (z < n) return false;
    s.economy.zenny = z - n;
    saveGame(s);
    return true;
  }

  function spendShards(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    var s = loadGame();
    if (!s.economy || typeof s.economy !== "object") s.economy = { zenny: 0, shards: 0 };
    var sh = ecoVal(s.economy.shards);
    if (sh < n) return false;
    s.economy.shards = sh - n;
    saveGame(s);
    return true;
  }

  // 加卡：clamp 99＋refresh cache＋saveGame
  function addCard(id, n) {
    if (!CHIP_DEFS[id]) return false;
    n = Math.floor(Number(n));
    if (!isFinite(n) || n <= 0) n = 1;
    var s = loadGame();
    if (!s.collection || typeof s.collection !== "object") s.collection = defaultSave().collection;
    if (!s.collection.owned || typeof s.collection.owned !== "object") s.collection.owned = {};
    s.collection.owned[id] = clampOwned(Number(s.collection.owned[id] || 0) + n);
    var ok = saveGame(s);
    refreshOwnedCache(); // M13：清殘留 cache
    return ok;
  }

  function shopMsg(t, err) {
    var m = $("sh-msg");
    if (!m) return;
    m.textContent = t || "";
    m.className = "sh-msg" + (err ? " err" : "");
    if (t) toast(t, err);            // 批 C：同一句同步彈 Toast（滑入）
  }

  function renderShop() {
    var s = loadGame();
    var st = naviStatsOf(s);
    var q = questsOf(s);
    var ecoEl = $("sh-eco");
    if (ecoEl) ecoEl.textContent = "💰 " + ecoVal(s.economy && s.economy.zenny) + " Z　💎 " + ecoVal(s.economy && s.economy.shards);
    var i, id, row, nm, info, btn;

    // 任務
    var qBox = $("sh-quests");
    if (qBox) {
      qBox.innerHTML = '<div class="sh-h">📋 任務</div>';
      for (i = 0; i < QUESTS.length; i++) {
        var quest = QUESTS[i];
        var isDone = q.done.indexOf(quest.id) >= 0;
        var isAct = q.active.indexOf(quest.id) >= 0;
        row = document.createElement("div");
        row.className = "sh-row" + (isDone ? " done" : "");
        nm = document.createElement("div");
        nm.className = "sh-nm"; nm.textContent = quest.title;
        info = document.createElement("div");
        info.className = "sh-prog";
        info.textContent = isDone ? "已領取" : (Math.min(isAct ? questEff(s, q, quest) : 0, quest.target) + " / " + quest.target);
        row.appendChild(nm); row.appendChild(info);
        if (!isDone) {
          btn = document.createElement("button");
          btn.className = "sh-act";
          btn.dataset.q = quest.id;
          if (!isAct) { btn.textContent = "接取"; btn.dataset.act = "accept"; }
          else {
            btn.textContent = "領獎";
            btn.dataset.act = "claim";
            btn.disabled = questEff(s, q, quest) < quest.target;
          }
          row.appendChild(btn);
        }
        qBox.appendChild(row);
      }
    }

    // 強化
    var uBox = $("sh-upgrade");
    if (uBox) {
      uBox.innerHTML = '<div class="sh-h">⬆️ 強化</div>';
      var kinds = ["hp", "atk", "spd"];
      for (i = 0; i < kinds.length; i++) {
        var key = kinds[i], cfg = SHOP[key], lv = st[cfg.stat];
        row = document.createElement("div");
        row.className = "sh-row";
        nm = document.createElement("div");
        nm.className = "sh-nm"; nm.textContent = cfg.label + "　Lv." + lv + "/" + cfg.max;
        info = document.createElement("div");
        info.className = "sh-info";
        info.textContent = lv >= cfg.max ? "已滿級" : "費用 " + (cfg.cost * (lv + 1)) + " Z";
        btn = document.createElement("button");
        btn.className = "sh-act"; btn.dataset.buy = key;
        btn.textContent = lv >= cfg.max ? "滿級" : "購買";
        btn.disabled = lv >= cfg.max;
        row.appendChild(nm); row.appendChild(info); row.appendChild(btn);
        uBox.appendChild(row);
      }
    }

    // 對換（換卡／拆 spare）
    var eBox = $("sh-exchange");
    if (eBox) {
      eBox.innerHTML = '<div class="sh-h">🔁 對換（2 💎 → 1 張；拆 spare → +1 💎）</div>';
      var deckArr = (s.collection && Array.isArray(s.collection.deck)) ? s.collection.deck : [];
      var use = {}, ownedNow = (s.collection && s.collection.owned) || {};
      for (i = 0; i < deckArr.length; i++) use[deckArr[i]] = (use[deckArr[i]] || 0) + 1;
      var deckOk = deckArr.length >= DECK_SIZE; // L5：deck 無效（缺/少於 36）→ used 不可靠，暫停拆卡
      for (i = 0; i < EXCHANGE.length; i++) {
        id = EXCHANGE[i];
        var own = clampOwned(ownedNow[id]), used = use[id] || 0;
        row = document.createElement("div");
        row.className = "sh-row";
        nm = document.createElement("div");
        nm.className = "sh-nm"; nm.textContent = CHIP_DEFS[id].name;
        info = document.createElement("div");
        info.className = "sh-info"; info.textContent = "擁有 " + own + "（deck 用 " + used + "）";
        var bx = document.createElement("button");
        bx.className = "sh-act"; bx.dataset.ex = id; bx.textContent = "換（2💎）";
        bx.disabled = ecoVal(s.economy && s.economy.shards) < 2 || own >= 99; // M2：碎片不足或已達 99 上限都停用
        var bd = document.createElement("button");
        bd.className = "sh-act"; bd.dataset.dismantle = id; bd.textContent = "拆（+1💎）";
        bd.disabled = !deckOk || !(own > used); // G3：只拆 spare；L5：deck 無效一律停用
        row.appendChild(nm); row.appendChild(info); row.appendChild(bx); row.appendChild(bd);
        eBox.appendChild(row);
      }
    }
  }

  function shopBuy(kind) {
    var cfg = SHOP[kind];
    if (!cfg) return false;
    var s = loadGame(), st = naviStatsOf(s), lv = st[cfg.stat];
    if (lv >= cfg.max) { shopMsg("已達上限", true); renderShop(); return false; }
    var cost = cfg.cost * (lv + 1);
    if (!spendZenny(cost)) { shopMsg("Z 不足，需要 " + cost + " Z", true); renderShop(); return false; }
    var s2 = loadGame(), st2 = naviStatsOf(s2);
    st2[cfg.stat] = Math.min(cfg.max, lv + 1);
    if (kind === "hp") s2.progress.hp = maxHpOf(s2); // L17：買 HP 即補到新上限
    saveGame(s2);
    curMaxHp = maxHpOf(s2);
    if (player) {
      if (kind === "hp") player.hp = curMaxHp; // L4：買 HP 即生效，同步戰局 HP 到新上限（免兩把尺）
      else if (player.hp > curMaxHp) player.hp = curMaxHp;
    }
    updateHud(); renderShop(); render();
    shopMsg("已購買：" + cfg.label + "（Lv." + st2[cfg.stat] + "）");
    return true;
  }

  function shopAccept(id) {
    if (!questById(id)) return false;
    var s = loadGame(), q = questsOf(s);
    if (q.done.indexOf(id) >= 0) return false;
    if (q.active.indexOf(id) < 0) {
      q.active.push(id);
      snapQuestBase(s, id); // 接取快照：之前嘅 counts 唔計入進度
    }
    saveGame(s);
    renderShop();
    return true;
  }

  function shopClaim(id) {
    var quest = questById(id);
    if (!quest) return false;
    var s = loadGame(), q = questsOf(s);
    if (q.done.indexOf(id) >= 0) return false;
    if (q.active.indexOf(id) < 0) return false;
    if (questEff(s, q, quest) < quest.target) return false;
    if (!s.economy || typeof s.economy !== "object") s.economy = { zenny: 0, shards: 0 };
    var rw = quest.reward || {};
    if (rw.card && rw.card.id && CHIP_DEFS[rw.card.id]) { // M2：卡已滿 99 → 先攔，免卡獎蒸發
      var ownChk = (s.collection && s.collection.owned) ? s.collection.owned : {};
      if (clampOwned(ownChk[rw.card.id]) >= 99) { shopMsg("卡已達 99 上限，暫唔領取", true); renderShop(); return false; }
    }
    if (rw.z) s.economy.zenny = ecoVal(s.economy.zenny) + rw.z;
    if (rw.s) s.economy.shards = ecoVal(s.economy.shards) + rw.s;
    if (rw.card && rw.card.id && CHIP_DEFS[rw.card.id]) {
      if (!s.collection || typeof s.collection !== "object") s.collection = defaultSave().collection;
      if (!s.collection.owned || typeof s.collection.owned !== "object") s.collection.owned = {};
      s.collection.owned[rw.card.id] = clampOwned(Number(s.collection.owned[rw.card.id] || 0) + (Math.floor(Number(rw.card.n)) || 1));
    }
    q.active.splice(q.active.indexOf(id), 1);
    q.done.push(id);
    saveGame(s);
    refreshOwnedCache(); // M13
    updateHud(); renderShop();
    shopMsg("已領取：" + quest.title);
    return true;
  }

  function shopExchange(id) {
    if (!CHIP_DEFS[id]) return false;
    var chkS = loadGame(); // M2：扣費前先驗 99 上限，否則扣 2💎 得 0 張
    var chkOwned = (chkS.collection && chkS.collection.owned) || {};
    if (clampOwned(chkOwned[id]) >= 99) { shopMsg("該卡已達上限（99）", true); renderShop(); return false; }
    if (!spendShards(2)) { shopMsg("碎片不足（要 2 💎）", true); renderShop(); return false; }
    addCard(id, 1);
    updateHud(); renderShop();
    shopMsg("已換得：" + CHIP_DEFS[id].name);
    return true;
  }

  function shopDismantle(id) {
    if (!CHIP_DEFS[id]) return false;
    var s = loadGame();
    if (!s.economy || typeof s.economy !== "object") s.economy = { zenny: 0, shards: 0 };
    var owned = (s.collection && s.collection.owned) || {};
    var deckArr = (s.collection && Array.isArray(s.collection.deck)) ? s.collection.deck : [];
    if (deckArr.length < DECK_SIZE) { // L5：deck 無效 → 唔靠 used=0 拆到 owned=0
      shopMsg("deck 無效（唔夠 " + DECK_SIZE + " 張），暫停拆卡", true);
      renderShop();
      return false;
    }
    var used = 0, i;
    for (i = 0; i < deckArr.length; i++) if (deckArr[i] === id) used++;
    if (clampOwned(owned[id]) <= used) { // G3：只拆 spare
      shopMsg("冇 spare 可拆（deck 用緊 " + used + "）", true);
      renderShop();
      return false;
    }
    owned[id] = clampOwned(owned[id]) - 1;
    s.economy.shards = ecoVal(s.economy.shards) + 1;
    saveGame(s);
    refreshOwnedCache(); // M13
    updateHud(); renderShop();
    shopMsg("已拆 " + CHIP_DEFS[id].name + "，+1 💎");
    return true;
  }

  // 任務／商店係同一個 view（#sh-quests 只係 shopview 入面一段）：用 shopTab 分開語意。
  // 原本 hv-quest 只係 openShop() 別名、hv-shop 又早退，所以兩粒掣喺頁內完全等價、撳落去零反應。
  var shopTab = "shop";
  function shopSelectTab(tab) {
    shopTab = (tab === "quest") ? "quest" : "shop";
    var sv = $("shopview");
    if (sv) sv.setAttribute("data-tab", shopTab); // 驗收用：矩陣可讀實際落喺邊個 tab
    var tt = document.querySelector("#shopview .sh-title");
    if (tt) tt.textContent = shopTab === "quest" ? "\uD83D\uDCCB 任務" : "\uD83D\uDED2 商店";
    if (!sv) return;
    var qb = $("sh-quests");
    if (shopTab === "quest") { if (qb && qb.scrollIntoView) qb.scrollIntoView({ block: "start" }); }
    else { sv.scrollTop = 0; }
  }

  function openShop(tab) {
    if (battleActive && !testForceView) { toast("戰鬥中，暫時唔開得"); return; } // P8 A.4：戰鬥中一律唔開 view
    if (shopOpen) return; // 重入防護（已開，唔使提示）
    if (deckOpen || oppOpen || mapOpen) { toast("請先關閉目前頁面"); return; } // 四 view 互斥
    hideHome(); // P7a：由主頁開頁即收主頁
    shopOpen = true;
    markPause();
    clearTimers(); // 同其他 overlay：pause 四個 interval
    shopMsg("");
    renderShop();
    updateHud();
    $("shopview").classList.add("open");
    staggerIn($("shopview"));
    shopSelectTab(tab); // 預設 shop；hv-quest 傳 "quest" 直入任務段
  }

  function closeShop() {
    if (!shopOpen) return;
    shopOpen = false;
    $("shopview").classList.remove("open");
    if (!battleActive) { showHome(); return; } // P7a：由主頁開嘅頁，返回＝返主頁
    if (gameOver) restart();
    else resumeBattle();
  }

  $("sh-back").addEventListener("click", function (e) { e.preventDefault(); closeShop(); });
  $("shopview").addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.dataset) return;
    if (t.dataset.buy) shopBuy(t.dataset.buy);
    else if (t.dataset.q && t.dataset.act === "claim") shopClaim(t.dataset.q);
    else if (t.dataset.q && t.dataset.act === "accept") shopAccept(t.dataset.q);
    else if (t.dataset.ex) shopExchange(t.dataset.ex);
    else if (t.dataset.dismantle) shopDismantle(t.dataset.dismantle);
  });

  function renderMap() {
    var s = loadGame();
    mapValidCurrent(s); // 記憶體 fallback（start→n1；"done" 唔動）
    var m = mapState(s), cur = m.current;
    // 事件卡守衛：pendingEvent 對唔上當前節點或已非 event → 清（防殘留亂卡）
    if (pendingEvent) {
      var pn = mapNode(cur);
      if (pendingEvent.node !== cur || !pn || pn.type !== "event") pendingEvent = null;
    }
    var list = $("mp-list"), evBox = $("mp-event"), msg = $("map-msg");
    if (!list || !evBox || !msg) return;
    list.innerHTML = "";
    evBox.innerHTML = "";
    var done = cur === "done", i;

    if (done) {
      var dl = document.createElement("div");
      dl.className = "mp-done";
      dl.textContent = "🏁 地圖完成！可重挑對手";
      list.appendChild(dl);
    }

    for (i = 0; i < MAP_NODES.length; i++) {
      var n = MAP_NODES[i];
      var cleared = m.cleared.indexOf(n.id) >= 0;
      var isCur = !done && n.id === cur;
      var row = document.createElement("div");
      row.className = "mp-node" + (isCur ? " cur" : "") + (cleared ? " cleared" : "") + (!isCur && !cleared ? " locked" : "");

      var idx = document.createElement("span");
      idx.className = "mp-idx"; idx.textContent = String(i + 1);
      var nm = document.createElement("span");
      nm.className = "mp-nm"; nm.textContent = n.name;
      var ty = document.createElement("span");
      ty.className = "mp-type"; ty.textContent = mapTypeLabel(n.type);
      var tag = document.createElement("span");
      tag.className = "mp-tag"; tag.textContent = cleared ? "✓" : (isCur ? "📍" : "🔒");
      row.appendChild(idx); row.appendChild(nm); row.appendChild(ty); row.appendChild(tag);

      if (isCur) {
        var b = document.createElement("button");
        b.className = "mp-go";
        b.textContent = (n.type === "battle" || n.type === "boss") ? "前往（揀對手）" : "前進";
        b.disabled = !!pendingEvent; // 事件未揀 → 唔准再前進
        b.addEventListener("click", function () {
          if (this.disabled) return; // 重入／連擊防護
          this.disabled = true;
          mapAdvance();
        });
        row.appendChild(b);
      }
      list.appendChild(row);
    }

    // 事件卡：pendingEvent 保持同一事件直到揀咗（close/reopen 唔重抽）
    if (pendingEvent && !done && pendingEvent.node === cur && pendingEvent.def) {
      var ev = pendingEvent.def;
      var card = document.createElement("div");
      card.className = "mp-event";
      var txt = document.createElement("div");
      txt.className = "mp-ev-text"; txt.textContent = ev.text;
      card.appendChild(txt);
      for (i = 0; i < ev.choices.length; i++) {
        (function (ci) {
          var ch = ev.choices[ci];
          var cb = document.createElement("button");
          cb.className = "mp-choice";
          cb.textContent = ch.label;
          cb.addEventListener("click", function () { mapChoose(ci); });
          card.appendChild(cb);
        })(i);
      }
      evBox.appendChild(card);
    }

    msg.textContent = mapResult || "";
    msg.className = "mp-msg" + (mapResult && mapResult.indexOf("⚠") === 0 ? " err" : "");
  }

  function mapAdvance() {
    var s = loadGame(), m = mapState(s);
    mapValidCurrent(s);
    var node = mapNode(m.current);
    if (!node) { renderMap(); return; }

    if (node.type === "event") {
      if (!pendingEvent || pendingEvent.node !== node.id) {
        pendingEvent = { node: node.id, def: EVENTS[Math.floor(Math.random() * EVENTS.length)] };
      }
      mapResult = "";
      renderMap();
      return;
    }

    if (node.type === "rest") {
      if (m.cleared.indexOf(node.id) >= 0) { renderMap(); return; } // 已清唔再刷
      s.progress.hp = maxHpOf(s);
      if (m.cleared.indexOf(node.id) < 0) { m.cleared.push(node.id); countsOf(s).mapcleared += 1; }
      m.current = node.next || "done";
      pendingEvent = null;
      saveGame(s);
      mapResult = "休息完成：HP 已回滿！";
      updateHud();
      renderMap();
      return;
    }

    // battle／boss：先閂地圖（免兩個 z100 疊住）再開揀對手
    mapOpen = false;
    mapFromOpp = true;
    mapBattleNode = node.id; // 記錄由地圖開嘅仗（勝利先推進 map）
    pendingEvent = null;
    $("mapview").classList.remove("open");
    openOpp();
  }

  function mapChoose(ci) {
    if (!pendingEvent || !pendingEvent.def) return;
    var ev = pendingEvent.def, ch = ev.choices[ci];
    if (!ch) return;
    var s = loadGame(), m = mapState(s);
    var node = mapNode(m.current);
    if (!node || node.type !== "event" || pendingEvent.node !== node.id) return;
    if (m.cleared.indexOf(node.id) >= 0) return; // 已清唔再刷（防 setMap 鉤回頭刷）

    var eff = ch.eff || {};
    var dz = Number(eff.z||0) || 0, ds = Number(eff.s||0) || 0, dh = Number(eff.hp||0) || 0;
    if (!s.economy || typeof s.economy !== "object") s.economy = { zenny: 0, shards: 0 };
    s.economy.zenny = Math.max(0, ecoVal(s.economy.zenny) + dz);
    s.economy.shards = Math.max(0, ecoVal(s.economy.shards) + ds);
    s.progress.hp = Math.max(1, Math.min(maxHpOf(s), hpVal(s.progress.hp, maxHpOf(s)) + dh)); // H1：補傳 maxHpOf 做 hpVal 回落，免漏 max 用 PLAYER_MAX
    if (!Array.isArray(s.progress.rewards)) s.progress.rewards = [];
    s.progress.rewards.push({ id: ev.id, node: node.id, label: ch.label, t: Date.now() });
    while (s.progress.rewards.length > 50) s.progress.rewards.shift(); // 上限 50（while）

    if (m.cleared.indexOf(node.id) < 0) { m.cleared.push(node.id); countsOf(s).mapcleared += 1; }
    countsOf(s).events += 1; // P6 任務：完成事件計數
    m.current = node.next || "done";
    pendingEvent = null;
    saveGame(s); // 一次寫齊 eff＋rewards＋cleared＋current
    updateHud();
    mapResult = "✓ " + (ch.result || "完成。");
    renderMap();
  }

  function openMap() {
    if (battleActive && !testForceView) { toast("戰鬥中，暫時唔開得"); return; } // P8 A.4：戰鬥中一律唔開 view
    if (mapOpen) return; // 重入防護（已開，唔使提示）
    if (oppOpen || deckOpen || shopOpen) { toast("請先關閉目前頁面"); return; } // 對戰中嘅揀對手／組牌／商店頁唔准開地圖
    hideHome(); // P7a：由主頁開頁即收主頁
    mapOpen = true;
    mapFromOpp = false;
    markPause();
    clearTimers(); // 同組牌／揀對手頁：pause 四個 interval
    mapFixCurrent();
    mapResult = "";
    renderMap();
    updateHud();
    $("mapview").classList.add("open");
    staggerIn($("mapview"));
  }

  function closeMap() {
    if (!mapOpen) return;
    mapOpen = false;
    // 保留 pendingEvent：close/reopen 同一事件唔重抽（解決後 mapChoose 先清）
    $("mapview").classList.remove("open");
    if (!battleActive) { showHome(); return; } // P7a：由主頁開嘅頁，返回＝返主頁
    if (gameOver) restart();
    else resumeBattle();
  }

  // 戰鬥勝利回寫：current 係 battle／boss 且未清 → cleared＋推進（n6→"done"）
  function advanceMapAfterWin() {
    if (!mapBattleNode) return; // 只有由地圖開嘅仗先推進 map
    var s = loadGame(), m = mapState(s);
    if (!mapValidCurrent(s)) return;
    var node = mapNode(m.current);
    if (!node || (node.type !== "battle" && node.type !== "boss")) return;
    if (m.cleared.indexOf(node.id) >= 0) return;
    if (node.type === "boss") countsOf(s).bosses += 1; // P6 M6：Boss 計數（推進前）
    m.cleared.push(node.id);
    countsOf(s).mapcleared += 1;
    m.current = node.next || "done";
    saveGame(s);
    updateHud();
    mapBattleNode = null; // 推進一次即清
  }

  $("mp-back").addEventListener("click", function (e) {
    e.preventDefault();
    closeMap();
  });

  /* ===== 組牌頁（P2）===== */
  function clampOwned(v) {
    v = Math.floor(Number(v));
    if (!isFinite(v) || v < 0) v = 0;
    if (v > 99) v = 99;
    return v;
  }

  function ownedMap() {
    var ids = Object.keys(CHIP_DEFS), out = {}, i;
    if (ownedCache) {
      for (i = 0; i < ids.length; i++) out[ids[i]] = ownedCache[ids[i]];
      return out;
    }
    var s = loadGame();
    var owned = (s && s.collection && s.collection.owned) || {};
    for (i = 0; i < ids.length; i++) out[ids[i]] = clampOwned(owned[ids[i]]);
    return out;
  }

  function refreshOwnedCache() {
    var ids = Object.keys(CHIP_DEFS), m = {}, i;
    var s = loadGame();
    var owned = (s && s.collection && s.collection.owned) || {};
    for (i = 0; i < ids.length; i++) m[ids[i]] = clampOwned(owned[ids[i]]);
    ownedCache = m;
  }

  function ownedTotal(map) {
    var total = 0, k;
    for (k in map) if (Object.prototype.hasOwnProperty.call(map, k)) total += map[k];
    return total;
  }

  // Regular 讀檔白名單：只認 CHIP_DEFS 內嘅 id（容量喺設定時驗，舊檔超標唔在此攔）
  function regularOf(s) {
    var rg = (s && s.collection) ? s.collection.regular : "";
    return (typeof rg === "string" && Object.prototype.hasOwnProperty.call(CHIP_DEFS, rg)) ? rg : "";
  }

  function draftFromSave() {
    var s = loadGame(), d = (s && s.collection) ? s.collection.deck : null;
    var ids = Object.keys(CHIP_DEFS), out = {}, i;
    for (i = 0; i < ids.length; i++) out[ids[i]] = 0;
    if (Array.isArray(d)) {
      for (i = 0; i < d.length; i++) {
        if (typeof d[i] === "string" && Object.prototype.hasOwnProperty.call(out, d[i])) out[d[i]]++;
      }
    }
    // 讀入時逐款 clamp 到擁有數（超額草稿截斷）
    var owned = ownedMap();
    for (i = 0; i < ids.length; i++) {
      if (out[ids[i]] > owned[ids[i]]) out[ids[i]] = owned[ids[i]];
    }
    return out;
  }

  function draftTotal(draft) {
    var total = 0, k;
    for (k in draft) if (Object.prototype.hasOwnProperty.call(draft, k)) total += draft[k];
    return total;
  }

  function draftToDeck(draft) {
    var ids = Object.keys(CHIP_DEFS), d = [], i, k;
    for (i = 0; i < ids.length; i++)
      for (k = 0; k < (draft[ids[i]] || 0); k++) d.push(ids[i]);
    return d;
  }

  function renderDeck() {
    if (!deckDraft) return;
    var msgEl = $("dv-msg");
    if (msgEl) msgEl.textContent = ""; // 改動令舊已儲存提示過期
    var owned = ownedMap(), ids = Object.keys(CHIP_DEFS), i, id, def, cnt;
    var list = $("dv-list");
    list.innerHTML = "";
    for (i = 0; i < ids.length; i++) {
      id = ids[i]; def = CHIP_DEFS[id]; cnt = deckDraft[id] || 0;
      var row = document.createElement("div");
      row.className = "dv-row";
      row.innerHTML = '<div class="dv-nm">' + def.name + '</div>' +
        '<div class="dv-info">' + def.info + ' · MB ' + def.mb + '</div>' +
        '<div class="dv-owned">擁有 ' + owned[id] + '</div>';
      var thumb;
      if (id === "panelgrab" || id === "panelout") {
        // F8：地形 chip 冇新 SVG → div fallback（CSS 漸變＋文字，同 renderHand 同款），唔准指 chip_<id>.svg
        thumb = document.createElement("div");
        thumb.className = "dv-thumb dv-thumb-fb";
        thumb.style.backgroundImage = (id === "panelgrab")
          ? "linear-gradient(135deg, rgba(61,139,255,.5), rgba(6,9,15,.92) 55%), linear-gradient(180deg, #1a3a6b, #0d1f3c)"
          : "linear-gradient(135deg, rgba(255,80,80,.4), rgba(6,9,15,.92) 55%), linear-gradient(180deg, #3a1a1a, #150a0a)";
        thumb.textContent = def.name;
      } else {
        thumb = document.createElement("img");
        thumb.className = "dv-thumb";
        thumb.alt = def.name;
        thumb.src = "assets/chips/chip_" + id + ".svg";
        thumb.onerror = function () { this.style.display = "none"; }; // 無 SVG：退回文字行，不露白
      }
      row.insertBefore(thumb, row.firstChild);
      var star = document.createElement("button");
      star.className = "dv-star" + (deckReg === id ? " on" : "") + (def.mb > REG_CAP ? " over" : "");
      star.textContent = deckReg === id ? "★" : "☆";
      star.title = "設做 Regular（" + def.mb + " MB／容量 " + REG_CAP + "）";
      star.dataset.id = id;
      row.appendChild(star);
      var ctrl = document.createElement("div");
      ctrl.className = "dv-ctrl";
      var minus = document.createElement("button");
      minus.className = "dv-step"; minus.textContent = "－";
      minus.disabled = cnt <= 0;
      minus.dataset.id = id; minus.dataset.d = "-1";
      var num = document.createElement("span");
      num.className = "dv-num"; num.textContent = cnt;
      var plus = document.createElement("button");
      plus.className = "dv-step"; plus.textContent = "＋";
      plus.disabled = cnt >= owned[id];
      plus.dataset.id = id; plus.dataset.d = "1";
      ctrl.appendChild(minus); ctrl.appendChild(num); ctrl.appendChild(plus);
      row.appendChild(ctrl);
      list.appendChild(row);
    }
    var total = draftTotal(deckDraft), ownedAll = ownedTotal(owned);
    var totEl = $("dv-total");
    totEl.textContent = total + "/" + DECK_SIZE;
    totEl.className = "dv-total" + (total === DECK_SIZE ? "" : " bad");
    var warnEl = $("dv-warn");
    if (deckCorrupt) {
      warnEl.textContent = "存檔損壞——請加滿 36 張後儲存以重建";
      warnEl.style.color = "#ff6b7a";
    } else {
      warnEl.textContent = ownedAll < DECK_SIZE ? "⚠擁有數不足 36" : "";
      warnEl.style.color = "";
    }
    var regEl = $("dv-reg");
    if (regEl) regEl.textContent = "Regular 容量 " + REG_CAP + " MB（上限 50）" +
      (deckReg && CHIP_DEFS[deckReg] ? "：★ " + CHIP_DEFS[deckReg].name : "：未設");
    var regMsgEl = $("dv-regmsg");
    if (regMsgEl) regMsgEl.textContent = regMsg;
    $("dv-req").textContent = total === DECK_SIZE ? "" : "需 36 張（現 " + total + "）";
    $("dv-save").disabled = (total !== DECK_SIZE || ownedAll < DECK_SIZE);
  }

  // 加減：只改頁內草稿，唔郁對戰變量
  $("dv-list").addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.className || t.className.indexOf("dv-step") < 0) return;
    var id = t.dataset.id, step = parseInt(t.dataset.d, 10);
    if (!deckDraft || !id || !CHIP_DEFS[id] || !step) return;
    var owned = ownedMap();
    var next = (deckDraft[id] || 0) + step;
    if (next < 0) next = 0;
    if (next > owned[id]) next = owned[id];
    deckDraft[id] = next;
    renderDeck();
  });

  // ★ 設 Regular（容量式 MB）：MB 超過 REG_CAP 一律拒絕＋紅字，提示存狀態變數、重繪後仍在
  $("dv-list").addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.className || typeof t.className !== "string" || t.className.indexOf("dv-star") < 0) return;
    var sid = t.dataset.id;
    if (!sid || !CHIP_DEFS[sid]) return;
    if (CHIP_DEFS[sid].mb > REG_CAP) {
      regMsg = "✖ " + CHIP_DEFS[sid].name + " 需 " + CHIP_DEFS[sid].mb + " MB，超過 Regular 容量 " + REG_CAP + " MB，唔可以設做 Regular";
      renderDeck();
      return;
    }
    deckReg = (deckReg === sid) ? "" : sid;
    regMsg = "";
    renderDeck();
  });

  // 儲存：只喺 36 張且 enabled 時入得嚟
  $("dv-save").addEventListener("click", function (e) {
    e.preventDefault();
    if (!deckDraft) return;
    if ($("dv-save").disabled) return;
    // 第二層防：逐款驗草稿唔超擁有數（全部款先 enabled）
    var owned = ownedMap(), ids = Object.keys(CHIP_DEFS), i, ok = true;
    for (i = 0; i < ids.length; i++) {
      if ((deckDraft[ids[i]] || 0) > owned[ids[i]]) { ok = false; break; }
    }
    if (!ok) return;
    var s = loadGame();
    if (!s || typeof s !== "object" || Array.isArray(s)) return;
    if (!s.collection || typeof s.collection !== "object") s.collection = defaultSave().collection;
    s.collection.deck = draftToDeck(deckDraft);
    // Regular：草稿內 0 張就自動清空（防指向空氣）
    var regSaved = (deckReg && deckDraft[deckReg] > 0) ? deckReg : "";
    s.collection.regular = regSaved;
    var msg = $("dv-msg");
    if (!saveGame(s)) {
      msg.textContent = "⚠儲存失敗（storage 滿/被擋）（未儲存變更，返回會丟失）";
      msg.style.color = "#ff6b7a";
    } else {
      msg.textContent = "已儲存";
      msg.style.color = "#6dff9b";
      deckReg = regSaved;
      refreshOwnedCache();
      deckCorrupt = false; // 已重建正常檔
    }
  });

  $("dv-back").addEventListener("click", function (e) {
    e.preventDefault();
    closeDeck();
  });

  function openDeck() {
    if (battleActive && !testForceView) { toast("戰鬥中，暫時唔開得"); return; } // P8 A.4：戰鬥中一律唔開 view
    if (deckOpen) return; // 重入防護（已開，唔使提示）
    if (oppOpen || mapOpen || shopOpen) { toast("請先關閉目前頁面"); return; } // 四 view 互斥
    hideHome(); // P7a：由主頁開頁即收主頁
    deckOpen = true;
    deckCorrupt = detectCorrupt();
    refreshOwnedCache(); // 開頁時 parse 一次，加減用 cache
    deckDraft = draftFromSave();
    deckReg = regularOf(loadGame());
    regMsg = "";
    markPause();
    clearTimers(); // pause：清 playerAI/enemyAI/enemyFire/gauge 四個 interval
    $("dv-msg").textContent = "";
    $("deckview").classList.add("open");
    renderDeck();
    staggerIn($("deckview"));
  }

  function detectCorrupt() {
    var raw;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
    if (raw === null || raw === undefined) return false;
    try { JSON.parse(raw); return false; } catch (e) { return true; }
  }

  function closeDeck() {
    deckOpen = false;
    deckDraft = null; // 未儲存草稿直接丟棄
    ownedCache = null; // 清 cache
    deckCorrupt = false;
    shiftCharge(); // 回戰局路徑（restart 亦會清 pauseAt）
    $("deckview").classList.remove("open");
    if (!battleActive) { showHome(); return; } // P7a：由主頁開嘅頁，返回＝返主頁（唔起戰）
    restart(); // 返回＝新局＋新 deck 生效
  }

  // migration 三段：(a) 無檔→生成 36 寫入；(b) 有檔但 deck 無效→補 36 寫入；(c) corrupt→唔寫
  function ensureDeck() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      var ids = Object.keys(CHIP_DEFS), d, i, k, n;

      // (a) 真新玩家：getItem===null，生成 36 張預設 deck 並寫入
      if (raw === null || raw === undefined) {
        var s0 = loadGame();
        var owned0 = (s0 && s0.collection && s0.collection.owned) || {};
        d = [];
        for (i = 0; i < ids.length; i++) {
          n = clampOwned(owned0[ids[i]]);
          for (k = 0; k < n && d.length < DECK_SIZE; k++) d.push(ids[i]);
        }
        s0.collection.deck = d;
        if (d.length === DECK_SIZE) saveGame(s0);
        else console.warn("rm45save: ensureDeck(a) 生成不足 36（" + d.length + "），唔寫");
        return;
      }

      // (c) raw 存在但 JSON.parse 失敗（corrupt）：唔寫，留畀 #8 提示
      var obj;
      try { obj = JSON.parse(raw); } catch (e2) { return; }
      if (typeof obj !== "object" || obj === null || Array.isArray(obj)) return;

      // (b) raw 有效 JSON 但 deck 無效：補生成 36 寫入呢份檔
      var s = loadGame();
      if (!s.collection || typeof s.collection !== "object") s.collection = defaultSave().collection;
      var owned = s.collection.owned || {};
      var cur = s.collection.deck;
      if (!validDeck(cur, owned)) {
        d = [];
        for (i = 0; i < ids.length; i++) {
          n = clampOwned(owned[ids[i]]);
          for (k = 0; k < n && d.length < DECK_SIZE; k++) d.push(ids[i]);
        }
        s.collection.deck = d;
        if (d.length === DECK_SIZE) saveGame(s);
        else console.warn("rm45save: ensureDeck(b) 補生成不足 36（" + d.length + "），唔寫");
      }
    } catch (e) {}
  }

  /* ===== 存檔基建（localStorage key rm45save，零掛 boot、零 UI）===== */
  const SAVE_V = 1;
  const SAVE_KEY = "rm45save";

  function defaultSave() {
    return {
      v: SAVE_V,
      created: Date.now(),
      updated: Date.now(),
      profile: { name: "Rock" },
      collection: {
        owned: { cannon: 5, wide: 5, bomb: 5, recover: 5,
                 widesword: 4, spread: 4, homing: 4, barrier: 4 },
        deck: [],
        regular: ""
      },
      navi: {
        active: "rockman",
        roster: { rockman: { exp: 0, level: 1, stats: { atk: 0, hp: 0, spd: 0 }, forms: [] } }
      },
      progress: {
        hp: PLAYER_MAX,
        map: { current: "start", cleared: [] },
        quests: { active: [], done: [] },
        counts: { wins: 0, events: 0, bosses: 0, mapcleared: 0 },
        rewards: [],
        opponents: { current: "met", cleared: [] }
      },
      tournament: { active: null, history: [] },
      economy: { zenny: 0, shards: 0 }
    };
  }

  function isSaveDict(x) {
    return !!x && typeof x === "object" && !Array.isArray(x);
  }

  // deep merge：def 做骨架、obj 嘅欄優先、缺欄用 def 補；array／標量直接用 obj（型別唔夾先 fallback def）
  var BAD_KEYS = { "__proto__": 1, "constructor": 1, "prototype": 1 };

  function mergeSave(def, obj, path) {
    path = path || "";
    var out = {};
    var k;
    for (k in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
      if (BAD_KEYS[k]) continue; // 原型污染防護
      out[k] = obj[k];
    }
    for (k in def) {
      if (!Object.prototype.hasOwnProperty.call(def, k)) continue;
      if (BAD_KEYS[k]) continue; // 原型污染防護
      var dv = def[k], ov = obj[k];
      if (!Object.prototype.hasOwnProperty.call(obj, k) || ov === undefined) { out[k] = dv; continue; }
      if (isSaveDict(dv)) { out[k] = isSaveDict(ov) ? mergeSave(dv, ov, path + k + ".") : dv; continue; } // def 係 dict：obj 唔係就用 def
      if (Array.isArray(dv)) { out[k] = Array.isArray(ov) ? ov.slice() : dv; continue; }
      if (path === "progress." && k === "hp") { out[k] = (ov === null || ov === undefined) ? dv : hpVal(ov, 1e9); continue; } // 寬鬆轉換（上限由 finishLoad 用 maxHpOf 收，唔喺呢度 loadGame） // hp 寬鬆轉換（字串"300"/null 都安全；null 用預設滿血）
      out[k] = (ov !== null && typeof ov === typeof dv) ? ov : dv; // 標量：型別夾先用 obj
    }
    return out;
  }

  // 純讀、唔回寫 localStorage
  function loadGame() {
    var def = defaultSave();
    var raw;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return finishLoad(def); }
    if (raw === null || raw === undefined) return finishLoad(def);
    var obj;
    try { obj = JSON.parse(raw); } catch (e) { return finishLoad(def); }
    if (typeof obj !== "object" || obj === null || Array.isArray(obj)) return finishLoad(def); // L2：非 dict 都經共用收尾（ensureQuests＋maxHpOf）
    if (typeof obj.v !== "number" || obj.v < SAVE_V) {
      var m = mergeSave(def, obj);
      m.v = SAVE_V; // 舊／缺／字串 v 一律 stamp 做現行版本
      return finishLoad(m);
    }
    if (obj.v > SAVE_V) {
      try { console.warn("rm45save: 存檔版本 v" + obj.v + " 高於 SAVE_V " + SAVE_V + "，原樣照讀、唔 merge（免舊骨架覆蓋未來 schema）"); } catch (e2) {}
      return finishLoad(obj); // L2：未來版本都經共用收尾（ensureQuests＋maxHpOf 收 HP）
    }
    return finishLoad(mergeSave(def, obj));
  }

  // P6：load 尾統一補 q1＋用 maxHpOf 收 HP 上限（純計，唔再 loadGame）
  // P8 B.9：tournament migration —— boot 讀檔後恆為合法型別
  function migrateTournament(s) {
    if (!s || typeof s !== "object") return false;
    var t = s.tournament, changed = false;
    if (!t || typeof t !== "object" || Array.isArray(t)) { s.tournament = { active: null, history: [] }; return true; }
    if (!Array.isArray(t.history)) { t.history = []; changed = true; }
    if (t.active !== null && t.active !== undefined) {
      var a = t.active;
      // fix8：level 必須喺白名單、route 每個 id 都要真實存在，否則作廢（防 oppDef undefined 炸 frame）
      var routeOk = a && typeof a === "object" && !Array.isArray(a) && Array.isArray(a.route) &&
        TOURNEY_ROUTES[a.level] !== undefined &&
        a.route.every(function (id) { return OPPONENTS.some(function (o) { return o.id === id; }); });
      if (!routeOk) {
        t.active = null; changed = true; // 壞結構／未知 level／route 有假 id → 作廢
      } else {
        if (!Array.isArray(a.won)) { a.won = []; changed = true; }
        if (typeof a.idx !== "number" || !isFinite(a.idx) || a.idx < 0 || a.idx > a.route.length) {
          a.idx = a.won.length; changed = true;
        }
      }
    } else if (t.active === undefined) { t.active = null; changed = true; }
    return changed;
  }

  function finishLoad(s) {
    try {
      // L3：先收 HP 上限，再 ensureQuests（免缺 hp 舊檔被先 saveGame 寫成 def 嘅 1000）
      if (s && s.progress && typeof s.progress === "object") s.progress.hp = hpVal(s.progress.hp, maxHpOf(s));
      var migT = migrateTournament(s);
      var regChanged = false;
      if (s && s.collection && typeof s.collection === "object") {
        var rv = s.collection.regular;
        if (rv !== "" && (typeof rv !== "string" || !Object.prototype.hasOwnProperty.call(CHIP_DEFS, rv))) {
          s.collection.regular = ""; regChanged = true; // load 後白名單清洗：非 CHIP_DEFS id → ""
        }
      }
      if (ensureQuests(s) || migT || regChanged) saveGame(s);
    } catch (e) {}
    return s;
  }

  function saveGame(obj) {
    if (!isSaveDict(obj)) {
      try { console.error("rm45save: saveGame 收到非物件（" + (obj === null ? "null" : typeof obj) + "），拒絕寫入"); } catch (e0) {}
      return false;
    }
    try {
      var clone = {}, k;
      for (k in obj) {
        if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
        if (BAD_KEYS[k]) continue; // 原型污染防護
        clone[k] = obj[k];
      }
      clone.updated = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(clone));
      return true;
    } catch (e) {
      try { console.error("rm45save: 寫入失敗", e); } catch (e2) {}
      return false;
    }
  }

  function resetSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  }

  window.__t = {
    state: function () {
      if (!battleActive || !player || !enemy) { // P7a：主頁／未開戰：報 idle，唔炸
        return { battle: false, home: !!homeOpen, p: null, e: null,
          gauge: 0, hand: [], deck: 0, gameOver: gameOver || null,
          projs: 0, burns: 0, shield: false, chargeReady: false };
      }
      return { battle: true, home: false,
        p: { c: player.c, r: player.r, hp: player.hp },
        e: { c: enemy.c, r: enemy.r, hp: enemy.hp, maxHp: enemy.maxHp, defId: enemy.def.id },
        gauge: gauge, hand: hand.slice(), deck: deck.length,
        gameOver: gameOver, projs: projs.length, burns: burns.length,
        shield: !!player.shield,
        // F10豁免：terrain 唔入 save（saveGame 唔存 terrain；現時無續戰，reload 後全 0）
        terrain: (function () { var t = [], r, c; for (r = 0; r < ROWS; r++) { t[r] = []; for (c = 0; c < COLS; c++) t[r][c] = (terrain[r] && terrain[r][c]) || 0; } return t; })(),
        chargeReady: (Date.now() - chargeStart >= CHARGE_MS) && (Date.now() >= busterUntil) && chargeStart > 0 };
    },
    startBattle: function () {
      // P7a：測試入口＝restart 語義（M1：唔再寫任何 storage 標記）
      startBattle();
      return !homeOpen;
    }, // P7a：測試入口＝restart 語義
    homeOpen: function () { return homeOpen; },
    log: function () { return glog; },
    clearLog: function () { glog = []; try { localStorage.removeItem("rm45log"); } catch (e) {} },
    killEnemy: function () { hurtEnemy(99999); },
    fireBuster: function () { fireBuster(); },
    setAuto: function (v) { autoFireOn = !!v; autoFireAcc = 0; return autoFireOn; },
    autoOn: function () { return autoFireOn; },
    killPlayer: function () { player.shield = false; hurtPlayer(99999); },
    hurtPlayer: function (d) { hurtPlayer(typeof d === "number" && d > 0 ? d : 10); },
    pose: function () { var im = $("playerPose"); return { state: poseState, src: im ? im.getAttribute("src") : null }; },
    poseShoot: function () { poseShoot(); return poseState; },
    poseHit: function () { poseHit(); return poseState; },
    setHand: function (arr) {
      hand = [null, null, null, null, null];
      for (var i = 0; i < arr.length && i < 5; i++) if (CHIP_DEFS[arr[i]]) hand[i] = arr[i];
      chipUntil = 0; selected = -1; render();
    },
    setPos: function (p, e) {
      if (p) {
        player.c = Math.max(0, Math.min(COLS - 1, p.c | 0));
        player.r = Math.max(0, Math.min(ROWS - 1, p.r | 0));
        clampOffBlocked(player, 0, 1); // load clamp：禁行格唔准入
      }
      if (e) {
        enemy.c = Math.max(0, Math.min(COLS - 1, e.c | 0));
        enemy.r = Math.max(0, Math.min(ROWS - 1, e.r | 0));
        clampOffBlocked(enemy, COLS - 1, 1); // load clamp：禁行格唔准入
      }
      render();
    },
    shield: function () { return !!player.shield; },
    setRegular: function (id) {
      if (typeof id !== "string") return false;
      if (id === "") {
        var s0 = loadGame();
        if (s0 && s0.collection) { s0.collection.regular = ""; saveGame(s0); }
        deckReg = ""; regMsg = "";
        if (deckOpen) renderDeck();
        return true;
      }
      if (!Object.prototype.hasOwnProperty.call(CHIP_DEFS, id)) return false;
      if (CHIP_DEFS[id].mb > REG_CAP) { // MB 超容量：拒絕＋紅字（狀態變數，重繪仍在）
        regMsg = "✖ " + CHIP_DEFS[id].name + " 需 " + CHIP_DEFS[id].mb + " MB，超過 Regular 容量 " + REG_CAP + " MB，唔可以設做 Regular";
        if (deckOpen) renderDeck();
        return false;
      }
      var s = loadGame();
      if (!s.collection || typeof s.collection !== "object") s.collection = defaultSave().collection;
      s.collection.regular = id;
      if (!saveGame(s)) return false;
      deckReg = id; regMsg = "";
      if (deckOpen) renderDeck();
      return true;
    },
    regular: function () { return regularOf(loadGame()); },
    save: function (obj) { return saveGame(obj === undefined ? loadGame() : obj); },
    load: function () { return loadGame(); },
    reset: function () { return resetSave(); },
    deckOpen: function () { return deckOpen; },
    deckDraft: function () { return deckDraft ? draftToDeck(deckDraft) : null; },
    oppCurrent: function () {
      var s = loadGame();
      return (s && s.progress && s.progress.opponents) ? s.progress.opponents.current : "met";
    },
    setOpp: function (id) {
      var s = loadGame();
      oppState(s).current = id;
      testForceOpp = id; // 測試鉤：唔校驗，錯 id 由 restart fallback
      saveGame(s);
      restart();
    },
    forceFire: function (row) {
      var r = (typeof row === "number" && row >= 0 && row < ROWS) ? row : enemy.r;
      spawnProj({ cls: "enemy", c: enemy.c + 0.5, r: r, dir: -1, side: "e", dmg: enemy.def.dmg });
      return projs.length;
    },
    mapCurrent: function () {
      var s = loadGame(), m = mapState(s);
      mapValidCurrent(s); // 記憶體 fallback 後再報
      return { current: m.current, cleared: m.cleared.slice(),
        zenny: ecoVal(s.economy ? s.economy.zenny : 0),
        shards: ecoVal(s.economy ? s.economy.shards : 0),
        rewardsLen: (s.progress && Array.isArray(s.progress.rewards)) ? s.progress.rewards.length : 0 };
    },
    setMap: function (id) {
      var s = loadGame(), m = mapState(s);
      m.current = (typeof id === "string" && id) ? id : "n1";
      mapValidCurrent(s); // 校驗：錯 id → n1；"done" 放行
      // 跳去指定節點＝重玩該節：由 cleared 移除（配合「已清唔再刷」守衛）
      var ci = m.cleared.indexOf(m.current);
      if (ci >= 0) m.cleared.splice(ci, 1);
      saveGame(s);
      restart();
    },
    shopOpen: function () { return shopOpen; },
    openShop: function (force) { testForceView = !!force; try { openShop(); } finally { testForceView = false; } return shopOpen; },
    openMap: function (force) { testForceView = !!force; try { openMap(); } finally { testForceView = false; } return mapOpen; },
    openDeck: function (force) { testForceView = !!force; try { openDeck(); } finally { testForceView = false; } return deckOpen; },
    openOpp: function (force) { testForceView = !!force; try { openOpp(); } finally { testForceView = false; } return oppOpen; },
    closeOpp: function () { closeOpp(); return oppOpen; },
    touchbarCount: function () { return document.querySelectorAll("#touchbar button").length; },
    retreatVisible: function () { var b = $("tb-retreat"); return !!(b && b.offsetParent !== null && getComputedStyle(b).display !== "none"); },
    retreatOpen: function () { return !!rtOpen; },
    openRetreat: function () { openRetreat(); return !!rtOpen; },
    cancelRetreat: function () { closeRetreat(true); return !rtOpen; },
    confirmRetreat: function () { performRetreat(); return { battle: battleActive, home: homeOpen, open: rtOpen }; },
    tourneyActive: function () { return !!(tournOf(loadGame()).active); },
    closeShop: function () { closeShop(); return shopOpen; },
    quests: function () {
      var s = loadGame(), q = questsOf(s), c = countsOf(s);
      return { active: q.active.slice(), done: q.done.slice(),
        counts: { wins: c.wins, events: c.events, bosses: c.bosses, mapcleared: c.mapcleared } };
    },
    counts: function () {
      var c = countsOf(loadGame());
      return { wins: c.wins, events: c.events, bosses: c.bosses, mapcleared: c.mapcleared };
    },
    grantCount: function (type, n) {
      n = Math.floor(Number(n)); if (!isFinite(n)) n = 1;
      var s = loadGame(), c = countsOf(s);
      if (Object.prototype.hasOwnProperty.call(c, type)) c[type] = Math.max(0, c[type] + n);
      saveGame(s);
      return { wins: c.wins, events: c.events, bosses: c.bosses, mapcleared: c.mapcleared };
    },
    grantWins: function (n) {
      n = Math.floor(Number(n)); if (!isFinite(n)) n = 1;
      var s = loadGame(), c = countsOf(s);
      c.wins = Math.max(0, c.wins + n);
      saveGame(s);
      return { wins: c.wins, events: c.events, bosses: c.bosses, mapcleared: c.mapcleared };
    },
    naviStats: function () { var st = naviStatsOf(loadGame()); return { hp: st.hp, atk: st.atk, spd: st.spd }; },
    setNaviStats: function (o) {
      var s = loadGame(), st = naviStatsOf(s);
      if (o && typeof o === "object") {
        if (o.hp !== undefined) st.hp = Math.max(0, Math.min(5, Math.floor(Number(o.hp) || 0)));
        if (o.atk !== undefined) st.atk = Math.max(0, Math.min(5, Math.floor(Number(o.atk) || 0)));
        if (o.spd !== undefined) st.spd = Math.max(0, Math.min(3, Math.floor(Number(o.spd) || 0)));
      }
      saveGame(s);
      curMaxHp = maxHpOf(s);
      if (s.progress.hp > curMaxHp) { s.progress.hp = curMaxHp; saveGame(s); }
      render();
      return { hp: st.hp, atk: st.atk, spd: st.spd, maxHp: curMaxHp };
    },
    maxHp: function () { return maxHpOf(loadGame()); },
    curMaxHp: function () { return curMaxHp; },
    buy: function (k) { return shopBuy(k); },
    accept: function (id) { return shopAccept(id); },
    claim: function (id) { return shopClaim(id); },
    exchange: function (id) { return shopExchange(id); },
    dismantle: function (id) { return shopDismantle(id); },
    addCard: function (id, n) { return addCard(id, n); },
    grantEco: function (z, sh) {
      var s = loadGame();
      if (!s.economy || typeof s.economy !== "object") s.economy = { zenny: 0, shards: 0 };
      s.economy.zenny = Math.max(0, Math.floor(ecoVal(s.economy.zenny) + (Number(z) || 0)));
      s.economy.shards = Math.max(0, Math.floor(ecoVal(s.economy.shards) + (Number(sh) || 0)));
      saveGame(s);
      updateHud();
    },
    setEvent: function (id) {
      var ev = null, i;
      for (i = 0; i < EVENTS.length; i++) if (EVENTS[i].id === id) ev = EVENTS[i];
      if (!ev) return false;
      var s = loadGame(), m = mapState(s);
      var node = mapNode(m.current);
      if (!node || node.type !== "event") return false; // 只喺 event 節點先設事件
      pendingEvent = { node: m.current, def: ev };
      renderMap();
      return true;
    },
    // ===== P8 D/E：test-only 鉤（roster／skillFx／比賽）=====
    roster: function () {
      return OPPONENTS.map(function (o) {
        return { id: o.id, name: o.name, hp: o.hp, moveMs: o.moveMs, fireMs: o.fireMs,
          pushRate: o.pushRate, aim: o.aim, dmg: o.dmg, color: o.color,
          skill: o.skill || "", skillFx: o.skillFx || "", moveStyle: o.moveStyle || "", tourneyOnly: !!o.tourneyOnly };
      });
    },
    tourney: function () {
      var t = tournOf(loadGame());
      return { active: t.active ? JSON.parse(JSON.stringify(t.active)) : null,
        history: JSON.parse(JSON.stringify(t.history)) };
    },
    joinTournament: function (level) { return joinTournament(level); },
    openTournament: function (force) { testForceView = !!force; try { openTournament(); } finally { testForceView = false; } return tournamentOpen; }, // fix4：補 testForceView 逃生門，與其他四 view 一致
    closeTournament: function () { closeTournament(); return tournamentOpen; },
    abandonTournament: function () { return abandonTournament(); },
    launchTournament: function () { return launchTourneyMatch(); },
    setTourneyIdx: function (i) {
      var s = loadGame(), t = tournOf(s);
      if (!t.active) return false;
      t.active.idx = Math.max(0, Math.floor(Number(i) || 0));
      saveGame(s);
      return true;
    },
    skillInfo: function () {
      return { fx: skill ? skill.fx : "", t: skill ? skill.t : 0, fire: skill ? skill.fire : 0, last: skill ? skill.last : "",
        seeds: seeds.length, stunned: Date.now() < stunUntil, slow: Date.now() < slowUntil,
        invis: Date.now() < invisUntil, vacuum: !!vacuum,
        hamWarn: !!(skill && skill.hamWarn), meteor: !!(skill && skill.meteor), projs: projs.length };
    },
    tickSkill: function (sec) { manualSkillTick = true; updateSkills(Number(sec) || 0); render(); return this.skillInfo(); },
    setPlayerHp: function (n) { if (player) { player.hp = Math.max(1, Math.min(curMaxHp, Math.floor(Number(n) || 1))); render(); } },
    forceEnemyFire: function () { enemyFire(); return projs.length; },
    spawnE: function (o) { o = o || {}; spawnProj({ cls: "enemy", c: typeof o.c === "number" ? o.c : enemy.c + 0.5, r: typeof o.r === "number" ? o.r : player.r, dir: -1, side: "e", dmg: typeof o.dmg === "number" ? o.dmg : 8, spd: typeof o.spd === "number" ? o.spd : 1 }); return projs.length; }, // A 探針：注入敵彈（測試掛勾）
    moveThreat: function (cc, rr, h) { return moveThreat(cc, rr, h); }, // A 探針：直測威脅計算（只讀掛勾）
    pickMove: function (dirs) { return pickMove((dirs || []).map(function (d) { return { c: d.c, r: d.r }; })); }, // A 探針：直測挑選（輸入會被加 eta 故 clone）
    setMetFireMs: function (ms) { if (enemy && enemy.def) { enemy.def.fireMs = ms; clearTimers(); startTimers(enemy.def); } }, // A 探針：釘開火間隔並重排四 timer（防 aim 窗口 flake）
    clearTimers: function () { clearTimers(); }, // A 探針：停四 interval 做隔離單測
    applyHit: function () { applyHitFx(); return this.skillInfo(); },
    projsInfo: function () { return projs.map(function (p) { return { cls: p.cls, dmg: p.dmg, spd: p.spd || 1, r: p.r, side: p.side }; }); },
    activeMatch: function () { return tourneyMatch ? JSON.parse(JSON.stringify(tourneyMatch)) : null; }
  };


  /* ===== 主頁動態背景（brief 2026-12-05）：canvas 程序生成、15fps 上限、A/B/靜態三態＋粒子/雨字獨立開關 =====
     能耗紀律：靜態層 offscreen 畫一次；動態層 rAF 距上次 <66ms 即 skip；hidden／主頁收／開戰即停 rAF；
     粒子上限 40、雨字列 ≤40（字粒用 offscreen atlas 快照）；DPR 固定 1。零新 @keyframes。 */
  var BG_KEY = "rm45bg";
  var bgCfg = { mode: "A", p: true, r: true };
  var bgRaf = 0, bgLastPaint = 0, bgPaintCount = 0, bgInited = false, bgRndSeed = 20261205;
  var bgParts = [], bgCols = [], bgStatic = null, bgGlyphAtlas = null, bgTargets = [];
  var BG_GLYPHS = "01ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌ";

  function bgRnd() {
    bgRndSeed = (bgRndSeed * 1103515245 + 12345) % 2147483648;
    return bgRndSeed / 2147483648;
  }
  function bgLoadCfg() {
    try {
      var raw = localStorage.getItem(BG_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== "object") return;
      if (o.mode === "A" || o.mode === "B" || o.mode === "S") bgCfg.mode = o.mode;
      if (typeof o.p === "boolean") bgCfg.p = o.p;
      if (typeof o.r === "boolean") bgCfg.r = o.r;
    } catch (e) {}
  }
  function bgSaveCfg() {
    try { localStorage.setItem(BG_KEY, JSON.stringify({ mode: bgCfg.mode, p: !!bgCfg.p, r: !!bgCfg.r })); } catch (e) {}
  }
  // 依當前模式揀 canvas 清單（A＝全頁 #hv-bgc＋場景 #hv-bgb 雙塊同時跑；B＝場景單塊）
  // 每項 {cv, base}：base=false 只畫動態層（clear 後直接畫粒子/雨字），令下層 navi_bg 硬圖透出
  function bgTarget() {
    var fx = $("hv-bgfx"), cvA = $("hv-bgc"), cvB = $("hv-bgb");
    var scene = document.querySelector("#homeview .hv-scene");
    if (fx) fx.style.display = "none";
    if (cvA) cvA.style.display = "none";
    if (cvB) cvB.style.display = "none";
    if (scene && scene.classList) scene.classList.remove("bg-b");
    bgTargets = [];
    if (bgCfg.mode === "S") return bgTargets;
    if (bgCfg.mode === "B") {
      if (scene && scene.classList) scene.classList.add("bg-b");
      if (cvB) { cvB.style.display = ""; bgTargets.push({ cv: cvB, base: true }); }
    } else {
      // A 態：全頁 canvas（圖外可見區）＋ 場景 canvas（navi_bg 硬圖之上、hv-char 人物之下）
      if (fx) fx.style.display = "";
      if (cvA) { cvA.style.display = ""; bgTargets.push({ cv: cvA, base: true }); }
      if (cvB) { cvB.style.display = "block"; bgTargets.push({ cv: cvB, base: false }); }
    }
    return bgTargets;
  }
  function bgSizeOf(cv) {
    var w = Math.max(1, Math.round(cv.clientWidth || 0));
    var h = Math.max(1, Math.round(cv.clientHeight || 0));
    if (cv.width !== w) cv.width = w;      // DPR 上限 1：唔乘 devicePixelRatio
    if (cv.height !== h) cv.height = h;
    return { w: w, h: h };
  }
  function bgBuildGlyph() {
    var cs = 12, n = BG_GLYPHS.length, i;
    var c = document.createElement("canvas");
    c.width = n * cs; c.height = cs + 4;
    var g = c.getContext("2d");
    g.font = "700 " + cs + "px monospace";
    g.textBaseline = "top";
    g.fillStyle = "#9fe6d8";
    for (i = 0; i < n; i++) g.fillText(BG_GLYPHS.charAt(i), i * cs, 2);
    bgGlyphAtlas = c;
  }
  // 靜態層：深藍底＋頂部冷光暈＋靜態微星（只畫一次，resize 先重畫）
  function bgBuildStatic(w, h) {
    var c = document.createElement("canvas"), i;
    c.width = w; c.height = h;
    var g = c.getContext("2d");
    var lg = g.createLinearGradient(0, 0, 0, h);
    lg.addColorStop(0, "#0a2334");
    lg.addColorStop(.55, "#061423");
    lg.addColorStop(1, "#03070d");
    g.fillStyle = lg; g.fillRect(0, 0, w, h);
    var rg = g.createRadialGradient(w * .5, h * .12, 8, w * .5, h * .12, Math.max(w, h) * .85);
    rg.addColorStop(0, "rgba(0,240,255,.11)");
    rg.addColorStop(1, "rgba(0,240,255,0)");
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    for (i = 0; i < 70; i++) {
      var x = bgRnd() * w, y = bgRnd() * h, a = .04 + bgRnd() * .09;
      g.fillStyle = "rgba(160,230,255," + a.toFixed(3) + ")";
      g.fillRect(x, y, 1, 1);
    }
    bgStatic = c;
  }
  // 粒子上限 40、雨字列 ≤40；入場隨機一次
  function bgSeed(w, h) {
    var i, k;
    bgParts = [];
    var nP = Math.min(40, Math.max(18, Math.round(w * h / 12000)));
    for (i = 0; i < nP; i++) {
      bgParts.push({ x: bgRnd() * w, y: bgRnd() * h, vy: -(6 + bgRnd() * 14),
        vx: (bgRnd() - .5) * 10, r: .8 + bgRnd() * 1.1, a: .25 + bgRnd() * .5 });
    }
    bgCols = [];
    var cols = Math.min(40, Math.floor(w / 18));
    var step = w / Math.max(1, cols);
    for (i = 0; i < cols; i++) {
      var len = 4 + Math.floor(bgRnd() * 7), chars = [];
      for (k = 0; k < len; k++) chars.push(Math.floor(bgRnd() * BG_GLYPHS.length));
      bgCols.push({ x: i * step + bgRnd() * 4, y: bgRnd() * (h + 140) - 140,
        sp: 34 + bgRnd() * 80, len: len, chars: chars });
    }
  }
  // 狀態推進：每個 frame 只行一次（雙 canvas 共用同一份世界座標）。
  // 舊版積分寫喺 bgStep 內，A 態兩塊 canvas 各叫一次 bgStep → 同一 frame 疊加兩次位移 = 倍速。
  function bgAdvance(dt, w, h) {
    var i, k;
    if (bgCfg.p) {
      for (i = 0; i < bgParts.length; i++) {
        var p = bgParts[i];
        p.y += p.vy * dt; p.x += p.vx * dt;
        if (p.y < -6) { p.y = h + 6; p.x = bgRnd() * w; }
        if (p.x < -6) p.x = w + 6; else if (p.x > w + 6) p.x = -6;
      }
    }
    if (bgCfg.r && bgGlyphAtlas) {
      var aw = bgGlyphAtlas.width / BG_GLYPHS.length;
      for (i = 0; i < bgCols.length; i++) {
        var c2 = bgCols[i];
        c2.y += c2.sp * dt;
        if (c2.y - c2.len * aw > h) c2.y = -bgRnd() * 90;
        if (bgRnd() < .1) { k = Math.floor(bgRnd() * c2.len); c2.chars[k] = Math.floor(bgRnd() * BG_GLYPHS.length); }
      }
    }
  }
  // 純繪製：唔改任何狀態（同一個 frame 幾塊 canvas 都畫同一份世界）
  function bgStep(w, h, g, skipBase) {
    var i, k;
    if (!bgStatic) bgBuildStatic(w, h);
    g.clearRect(0, 0, w, h);
    if (!skipBase) g.drawImage(bgStatic, 0, 0, w, h);
    if (bgCfg.p) {
      g.fillStyle = "#aef7ff";
      for (i = 0; i < bgParts.length; i++) {
        var p = bgParts[i];
        g.globalAlpha = p.a;
        g.fillRect(p.x, p.y, p.r, p.r);
      }
      g.globalAlpha = 1;
    }
    if (bgCfg.r && bgGlyphAtlas) {
      var aw = bgGlyphAtlas.width / BG_GLYPHS.length;
      for (i = 0; i < bgCols.length; i++) {
        var c2 = bgCols[i];
        for (k = 0; k < c2.len; k++) {
          var gy = c2.y - k * aw;
          if (gy < -aw || gy > h) continue;
          g.globalAlpha = k === 0 ? .82 : .34 * (1 - k / c2.len);
          g.drawImage(bgGlyphAtlas, c2.chars[k] * aw, 0, aw, aw,
            Math.round(c2.x), Math.round(gy), aw, aw);
        }
        g.globalAlpha = 1;
      }
    }
  }
  function bgVisible() {
    return homeOpen && !battleActive && !document.hidden &&
      bgCfg.mode !== "S" && (bgCfg.p || bgCfg.r);
  }
  function bgLoop(ts) {
    bgRaf = 0;
    if (!bgVisible()) return;                     // 主頁已收／開戰／hidden：停，唔再排 rAF
    if (bgLastPaint && ts - bgLastPaint < 66) {   // 15fps 封頂：<66ms 即 skip
      bgRaf = requestAnimationFrame(bgLoop);
      return;
    }
    var dt = bgLastPaint ? Math.min(.12, (ts - bgLastPaint) / 1000) : .066;
    bgLastPaint = ts;
    var tgs = bgTargets.length ? bgTargets : bgTarget();
    var i, ts = [], w = 1, h = 1, sz;
    for (i = 0; i < tgs.length; i++) {
      if (!tgs[i].cv || !tgs[i].cv.getContext) continue;
      sz = bgSizeOf(tgs[i].cv);
      if (sz.w > w) w = sz.w;
      if (sz.h > h) h = sz.h;
      ts.push(tgs[i]);
    }
    if (!ts.length) return;
    if (!bgStatic || bgStatic.width !== w || bgStatic.height !== h) {
      bgBuildStatic(w, h); bgSeed(w, h);
    }
    bgAdvance(dt, w, h);
    for (i = 0; i < ts.length; i++) bgStep(w, h, ts[i].cv.getContext("2d"), !ts[i].base);
    bgPaintCount++;
    bgRaf = requestAnimationFrame(bgLoop);
  }
  function bgStart() {
    if (bgRaf || !bgVisible()) return;
    bgLastPaint = 0;
    bgRaf = requestAnimationFrame(bgLoop);
  }
  function bgStop() {
    if (bgRaf) { cancelAnimationFrame(bgRaf); bgRaf = 0; }
    bgLastPaint = 0;
  }
  function bgPaintOnce() {
    var tgs = bgTargets.length ? bgTargets : bgTarget();
    var i, cv, sz, g;
    for (i = 0; i < tgs.length; i++) {
      cv = tgs[i].cv;
      if (!cv || !cv.getContext) continue;
      sz = bgSizeOf(cv);
      if (!bgStatic || bgStatic.width !== sz.w || bgStatic.height !== sz.h) bgBuildStatic(sz.w, sz.h);
      g = cv.getContext("2d");
      g.clearRect(0, 0, sz.w, sz.h);
      if (tgs[i].base) g.drawImage(bgStatic, 0, 0);
    }
  }
  function bgSyncUI() {
    var i, bs = document.querySelectorAll("#hv-bgctl .hv-bgb");
    for (i = 0; i < bs.length; i++) {
      if (bs[i].getAttribute("data-bgm") === bgCfg.mode) bs[i].classList.add("on");
      else bs[i].classList.remove("on");
    }
    var ts = document.querySelectorAll("#hv-bgctl .hv-bgt");
    for (i = 0; i < ts.length; i++) {
      var on = ts[i].getAttribute("data-bgfx") === "p" ? bgCfg.p : bgCfg.r;
      if (on) ts[i].classList.add("on"); else ts[i].classList.remove("on");
      ts[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }
  // 套用當前設定：靜態模式＝畫一張（等同舊極簡）；A/B 有特效＝起 rAF；兩特效全關＝畫一張即停
  function bgApply() {
    bgSyncUI();
    bgStop();
    var tgs = bgTarget();
    if (bgCfg.mode === "S") return;
    if (!homeOpen || battleActive || document.hidden) return;
    if (tgs.length && (bgCfg.p || bgCfg.r)) bgStart();
    else bgPaintOnce();
  }
  function bgEnter() {
    if (!bgInited) bgInit();
    bgApply();
  }
  function bgLeave() { bgStop(); }
  function bgInit() {
    bgInited = true;
    bgLoadCfg();
    bgBuildGlyph();
    var ctl = $("hv-bgctl");
    if (ctl) ctl.addEventListener("click", function (ev) {
      var t = ev.target;
      if (!t || !t.getAttribute) return;
      var m = t.getAttribute("data-bgm"), k = t.getAttribute("data-bgfx");
      if (m) { bgCfg.mode = m; bgSaveCfg(); bgApply(); }
      else if (k) {
        if (k === "p") bgCfg.p = !bgCfg.p; else if (k === "r") bgCfg.r = !bgCfg.r;
        bgSaveCfg(); bgApply();
      }
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) bgStop();
      else if (homeOpen && !battleActive) bgApply();
    });
    window.addEventListener("resize", function () { if (bgCfg.mode !== "S") bgApply(); });
  }
  // test-only 讀數（唔影響行為）
  window.__rmBg = {
    cfg: function () { return { mode: bgCfg.mode, p: bgCfg.p, r: bgCfg.r }; },
    setMode: function (m) { if (m === "A" || m === "B" || m === "S") { bgCfg.mode = m; bgSaveCfg(); bgApply(); } return bgCfg.mode; },
    setFx: function (p, r) { if (typeof p === "boolean") bgCfg.p = p; if (typeof r === "boolean") bgCfg.r = r; bgSaveCfg(); bgApply(); return { p: bgCfg.p, r: bgCfg.r }; },
    frames: function () { return bgPaintCount; },
    cols: function () { return bgCols.map(function (c) { return { x: c.x, y: c.y, sp: c.sp, len: c.len }; }); },
    rafActive: function () { return !!bgRaf; },
    visible: function () { return bgVisible(); }
  };

  window.onerror = function () { window.__errs = (window.__errs || 0) + 1; };

  ensureDeck();
  // P3：舊檔補 progress.opponents 並落盤（loadGame 已 merge 補記憶體；corrupt 由 catch 吞、唔寫）
  try {
    var rawFields = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (rawFields && (!rawFields.progress || !rawFields.progress.opponents || !rawFields.progress.opponents.current)) {
      try { saveGame(loadGame()); } catch (e1) {}
    }
  } catch (e0) {}
  resetTerrain();
  buildGrid();
  // P7a／M1：boot 永遠返主頁，唔讀任何 sessionStorage 標記、唔自動開戰
  battleActive = false;
  showHome();
  requestAnimationFrame(frame);
})();
