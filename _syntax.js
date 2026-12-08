
(function () {
  "use strict";

  var COLS = 6, ROWS = 3;
  var PLAYER_MAX = 1000, ENEMY_MAX = 1000;
  var BUSTER_CD = 700, CHIP_CD = 600;
  var CHARGE_MS = 1500; // 自動集氣時間（普通射 10 傷 → 集氣 40 傷）
  var DECK_SIZE = 36; // 單一真相：P6 加卡時改呢度
  var REG_CAP = 10;   // Regular 起步容量 10 MB（MMKB 4.5 起步值來源未記載，照 brief 寫死）
  var booms = [], chargeStart = 0, pauseAt = 0; // pauseAt：組牌／揀對手頁開頁時間（暫停期間凍結充能同冷卻）
  var PROJ_SPEED = 5.5;

  // P3 對手庫：只讀常數，唔准 mutate（AI 參數差異＝技能）
  // P8 D：12 對手＝2 保留（met/quick）＋8 新＋2 升級（guts/shadow）；skillFx 驅動行為、skill＝顯示標籤
  // tourneyOnly＝只經比賽路線出場，唔入自由對戰清單（保持舊四卡 UI 不變）
  var OPPONENTS = [
    { id: "met", name: "Met", color: "#ff4d5e", hp: 800, moveMs: 900, fireMs: 1800, pushRate: 0.2, aim: "random", dmg: 10, skill: "", skillFx: "" },
    { id: "guts", name: "GutsMan", color: "#ff9c40", hp: 1400, moveMs: 1100, fireMs: 2000, pushRate: 0.35, aim: "playerRow", dmg: 16, skill: "前壓猛", skillFx: "hammer" },
    { id: "quick", name: "QuickMan", color: "#4da3ff", hp: 1000, moveMs: 500, fireMs: 1000, pushRate: 0.1, aim: "random", dmg: 8, skill: "快", skillFx: "" },
    { id: "shadow", name: "ShadowMan", color: "#a06bff", hp: 1200, moveMs: 700, fireMs: 1400, pushRate: 0.3, aim: "playerRow", dmg: 14, skill: "隱身", skillFx: "invisible" },
    { id: "fire", name: "FireMan", color: "#ff6a00", hp: 1100, moveMs: 900, fireMs: 1600, pushRate: 0.25, aim: "random", dmg: 12, skill: "大火柱", skillFx: "bigshot", tourneyOnly: true },
    { id: "aqua", name: "AquaMan", color: "#1e88e5", hp: 1200, moveMs: 1000, fireMs: 1700, pushRate: 0.5, aim: "playerRow", dmg: 14, skill: "強推", skillFx: "push", tourneyOnly: true },
    { id: "wood", name: "WoodMan", color: "#2e7d32", hp: 1300, moveMs: 1300, fireMs: 2000, pushRate: 0.3, aim: "random", dmg: 10, skill: "種子", skillFx: "seed", tourneyOnly: true },
    { id: "elec", name: "ElecMan", color: "#fdd835", hp: 1100, moveMs: 900, fireMs: 1400, pushRate: 0.2, aim: "random", dmg: 10, skill: "麻痺", skillFx: "stun", tourneyOnly: true },
    { id: "ice", name: "IceMan", color: "#81d4fa", hp: 1200, moveMs: 900, fireMs: 1600, pushRate: 0.25, aim: "random", dmg: 12, skill: "冰緩", skillFx: "slow", tourneyOnly: true },
    { id: "star", name: "StarMan", color: "#ffd700", hp: 1000, moveMs: 800, fireMs: 1200, pushRate: 0.2, aim: "random", dmg: 10, skill: "隕石", skillFx: "meteor", tourneyOnly: true },
    { id: "wind", name: "WindMan", color: "#26c6da", hp: 1200, moveMs: 1000, fireMs: 1500, pushRate: 0.4, aim: "playerRow", dmg: 12, skill: "吸風", skillFx: "vacuum", tourneyOnly: true },
    { id: "forte", name: "Forte", color: "#b71c1c", hp: 2000, moveMs: 800, fireMs: 1800, pushRate: 0.3, aim: "playerRow", dmg: 16, skill: "黑暗彈幕", skillFx: "darkness", tourneyOnly: true }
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
    barrier:   { name: "Barrier", kind: "shield", mb: 7, info: "擋下一擊（吸收傷害）" }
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

  // P6 對換表：2 碎片 → 1 張（8 款全換）
  var EXCHANGE = ["cannon", "wide", "bomb", "recover", "widesword", "spread", "homing", "barrier"];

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
  var _cellXYCache = null; // 批 C 修：格中心相對 #grid-wrap 快取（入戰/resize 建一次，避每幀 getBoundingClientRect）
  var lastCC = -1, lastSC = -1; // 上次加 charge／shielded 嘅玩家格 index（免每幀全掃 DOM）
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
    // fallback：舊邏輯生成 36 張（4×5＋4×4＝DECK_SIZE；壞檔／手改檔保底）
    var f = [];
    var oldTypes = ["cannon", "wide", "bomb", "recover"];
    var newTypes = ["widesword", "spread", "homing", "barrier"];
    for (i = 0; i < oldTypes.length; i++) for (j = 0; j < 5; j++) f.push(oldTypes[i]);
    for (i = 0; i < newTypes.length; i++) for (j = 0; j < 4; j++) f.push(newTypes[i]);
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
    if (!$("chg-ring")) {
      var ring = document.createElement("div");
      ring.id = "chg-ring";
      $("grid-wrap").appendChild(ring);
    }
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
    var _ring = $("chg-ring");
    if (_ring) {
      var _chg = Math.max(0, Math.min(1, (Date.now() - chargeStart) / CHARGE_MS));
      var _rq = cellXY(player.c, player.r);
      _ring.style.left = _rq.x + "px";
      _ring.style.top = _rq.y + "px";
      _ring.style.setProperty("--chg-pct", (_chg * 100).toFixed(1));
      _ring.style.setProperty("--chg-col", _chg >= 1 ? "#ffd94a" : "#35d6ff");
      _ring.classList.add("on");
    }
    $("p-hp-fill").style.width = (player.hp / curMaxHp * 100) + "%";
    $("e-hp-fill").style.width = (enemy.hp / enemy.maxHp * 100) + "%";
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

  function spawnProj(o) {
    var el = document.createElement("div");
    el.className = "proj " + o.cls;
    $("grid-wrap").appendChild(el);
    o.el = el;
    o.prev = o.c;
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
  }
  function cellXY(c, r) {
    // 彈幕 p.c 係浮點（如 2.37），p.r 亦可能浮點：先取整並 clamp 到合法格，免 cells[r][2.37] === undefined
    r = Math.round(r); c = Math.round(c);
    if (r < 0) r = 0; else if (r > ROWS - 1) r = ROWS - 1;
    if (c < 0) c = 0; else if (c > COLS - 1) c = COLS - 1;
    if (_cellXYCache && _cellXYCache[r] && _cellXYCache[r][c]) return _cellXYCache[r][c];
    // 退化路徑（cache 未建／格未 render／隱藏）：沿用舊公式
    var s = cellSize();
    return { x: c * s.w + s.w / 2, y: r * s.h + s.h / 2 };
  }

  function placeProj(o) {
    var q = cellXY(o.c, o.r);
    o.el.style.left = q.x + "px";
    o.el.style.top = q.y + "px";
  }

  function removeProj(i) {
    if (projs[i].el && projs[i].el.parentNode) projs[i].el.parentNode.removeChild(projs[i].el);
    projs.splice(i, 1);
  }

  var _fxStack = {}; // 批 B：per-cell 上次傷害數字時間，800ms 內重複就上移防疊字
  function fx(text, c, r, color) {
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
    el.style.top = (_q.y - _yOff) + "px";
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

  /* ===== 批 B：受擊白閃（敵人 .navi 級白 overlay；WAAPI 120ms，0 新 keyframes）===== */
  var _flashEl = null;
  function enemyWhiteFlash() {
    if (typeof enemy === "undefined" || !enemy || !cells || !cells.length) return;
    var cellEl = cells[enemy.r] && cells[enemy.r][enemy.c];
    var gwR = $("grid-wrap");
    if (!cellEl || !gwR) return;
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
  function spawnBreak(c, r) {
    var gw = $("grid-wrap"), cellEl = cells[r] && cells[r][c];
    if (!gw || !cellEl) return;
    // spawn 時取一次相對座標（cell rect 減 grid-wrap rect），粒子飛行期間唔再重算
    var cRect = cellEl.getBoundingClientRect(), gRect = gw.getBoundingClientRect();
    var cx = cRect.left - gRect.left + cRect.width / 2, cy = cRect.top - gRect.top + cRect.height / 2;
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
    if (!brkRaf) { brkLast = 0; brkRaf = requestAnimationFrame(brkStep); }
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
    else { sfx("hit"); kickShake(8); }
    enemyWhiteFlash();                                    // 批 B：敵人受擊白閃
    if (enemy.hp <= 0) spawnBreak(enemy.c, enemy.r);      // 批 B：擊破粒子
    glogEv("hurtE", { dmg: dmg, hp: enemy.hp, pRow: player.r, eRow: enemy.r, pC: player.c, eC: enemy.c });
    checkEnd();
  }

  function hurtPlayer(dmg) {
    if (gameOver) return;
    if (player.shield) {
      player.shield = false;
      fx("BARRIER!", player.c, player.r, "#6ec1ff");
      sfx("shield"); kickShake(8);
      glogEv("hurtP", { dmg: 0, absorbed: dmg, hp: player.hp, blocked: true, pRow: player.r, eRow: enemy.r, pC: player.c, eC: enemy.c });
      render();
      return;
    }
    player.hp = Math.max(0, player.hp - dmg);
    fx("-" + dmg, player.c, player.r, "#ffda7a");
    sfx("phit"); kickShake(8);
    playerHitVignette();                                  // 批 B：玩家受擊紅暈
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
      skill.last = "push";
      if (skill.pushAcc >= 1) {
        skill.pushAcc -= 1;
        player.c = Math.min(COLS - 1, player.c + 1);
        fx("推!", player.c, player.r, "#1e88e5");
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
          player.c = Math.max(0, Math.min(COLS - 1, player.c + vacuum.dir));
          s.last = "vacuum:tick";
          fx("風 -8", player.c, player.r, "#26c6da");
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
    if (battleActive && !testForceView) return; // A.4 精神：戰鬥中唔開比賽頁（test 逃生門除外）
    if (deckOpen || oppOpen || mapOpen || shopOpen) return; // fix3：同四 view 互斥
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

  function playerAI() {
    if (gameOver) return;
    if (isStunned()) return; // 麻痺 1.2s 唔郁
    if (slowUntil > Date.now() && Math.random() > 0.4) return; // 冰緩 60%：每 tick 只有 40% 機會行動
    var dirs = [], cand;
    if (player.r === enemy.r) {
      if (player.r > 0) dirs.push({ c: player.c, r: player.r - 1 });
      if (player.r < ROWS - 1) dirs.push({ c: player.c, r: player.r + 1 });
      if (dirs.length) {
        cand = dirs[Math.floor(Math.random() * dirs.length)];
        if (!(cand.c === enemy.c && cand.r === enemy.r)) {
          player.c = cand.c; player.r = cand.r;
        }
      }
    } else if (Math.random() < Math.min(0.9, 0.3 * spdMul(loadGame()))) { // P6 G5：spd 影響行動率（唔動 interval）
      dirs = [];
      if (player.c > 0) dirs.push({ c: player.c - 1, r: player.r });
      if (player.c < 2) dirs.push({ c: player.c + 1, r: player.r });
      if (player.r > 0) dirs.push({ c: player.c, r: player.r - 1 });
      if (player.r < ROWS - 1) dirs.push({ c: player.c, r: player.r + 1 });
      if (dirs.length) {
        cand = dirs[Math.floor(Math.random() * dirs.length)];
        if (!(cand.c === enemy.c && cand.r === enemy.r)) {
          player.c = cand.c; player.r = cand.r;
        }
      }
    }
    render();
  }

  function enemyAI() {
    if (gameOver) return;
    var dirs = [], cand;
    if (enemy.r > 0) dirs.push(enemy.r - 1);
    if (enemy.r < ROWS - 1) dirs.push(enemy.r + 1);
    if (dirs.length) {
      cand = dirs[Math.floor(Math.random() * dirs.length)];
      enemy.r = cand;
    }
    // 前壓（近戰卡先有得中；min c=3，30%/次）
    if (enemy.c > 3 && Math.random() < enemy.def.pushRate) enemy.c--;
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

  function fireBuster() {
    if (deckOpen || oppOpen || shopOpen || mapOpen) return; // L1：組牌／揀對手／商店／地圖頁期間唔准射（鍵盤、觸控、__t 一律攔）
    if (gameOver) return;
    if (isStunned()) return; // 麻痺期間唔可出招
    if (Date.now() < busterUntil) return;
    var ready = (Date.now() - chargeStart >= CHARGE_MS);
    var dmg = Math.max(1, Math.round((ready ? 40 : 10) * atkMul(loadGame()))); // P6 M10
    spawnProj({ cls: ready ? "buster charged" : "buster", c: player.c + 0.3, r: player.r, dir: 1, side: "p", dmg: dmg });
    if (ready) fx("集氣!", player.c + 0.7, player.r, "#ffd94a");
    else fx("射擊", player.c + 0.7, player.r, "#ffe27a");
    glogEv("buster", { row: player.r, eRow: enemy.r, eC: enemy.c, dmg: dmg, kind: ready ? "charged" : "normal" });
    busterUntil = Date.now() + BUSTER_CD;
    chargeStart = Date.now();
    renderStatus();
  }

  function fireSelected() {
    if (deckOpen || oppOpen || shopOpen || mapOpen) return; // L1：四 view 期間唔准出招（同 fireBuster 一致）
    if (gameOver) return;
    if (isStunned()) return; // 麻痺期間唔可出招
    if (Date.now() < chipUntil) return;
    if (selected < 0 || !hand[selected]) return;
    var type = hand[selected];
    var def = CHIP_DEFS[type];
    var mul = atkMul(loadGame()); // P6 M9：呼叫側乘（p.dmg 位唔再乘）
    hand[selected] = null;
    chipUntil = Date.now() + CHIP_CD;
    glogEv("card", { type: type, row: player.r, eRow: enemy.r, eC: enemy.c, eHp: enemy.hp });

    if (def.kind === "heal") {
      player.hp = Math.min(curMaxHp, player.hp + def.heal);
      fx("+" + def.heal, player.c, player.r, "#6dff9b");
    } else if (def.kind === "bomb") {
      var tc = Math.min(Math.max(enemy.c, player.c + 2), COLS - 1);
      spawnProj({ cls: "bomb", c: player.c + 0.3, r: player.r, dir: 1,
        side: "p", dmg: Math.max(1, Math.round(def.dmg * mul)), targetC: tc, targetR: player.r, kind: "bomb" });
    } else if (def.kind === "melee") {
      var swordHit = cellHit("widesword");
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
      p.c += p.dir * PROJ_SPEED * (p.spd || 1) * dt;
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
          if (p.r < enemy.r) p.r = Math.min(enemy.r, p.r + 2.2 * dt);
          else if (p.r > enemy.r) p.r = Math.max(enemy.r, p.r - 2.2 * dt);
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
    stepShake(dt); // 批 A：震屏衰減（dt*22 px/s），只寫 #grid-wrap
    if (!gameOver) {
      if (!deckOpen && !oppOpen && !mapOpen && !shopOpen) { stepProjs(dt); if (!manualSkillTick) updateSkills(dt); } // 組牌／揀對手／地圖／商店頁期間零推進
      var now = Date.now(), i;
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
    var keepMapNode = mapBattleNode; // M1：地圖開嘅仗要保留標記，勝利先推進 map（非地圖戰鬥本身為 null）
    homeOpen = false;
    var hvEl = $("homeview"); if (hvEl) hvEl.classList.remove("open");
    battleActive = true; // P7a：restart ＝正式開戰
    oppOpen = false; deckOpen = false; mapOpen = false; mapFromOpp = false;
    shopOpen = false;
    var svEl = $("shopview"); if (svEl) svEl.classList.remove("open");
    mapResult = "";
    pauseAt = 0;
    clearTimers();
    var i;
    for (i = 0; i < projs.length; i++) {
      if (projs[i].el && projs[i].el.parentNode) projs[i].el.parentNode.removeChild(projs[i].el);
    }
    projs = [];
    booms.length = 0;
    // 批 B：回收本場殘粒回 brkPool，新一場開頭零殘粒
    for (i = 0; i < brkActive.length; i++) brkRetire(brkActive[i]);
    brkActive.length = 0;
    if (brkRaf) { cancelAnimationFrame(brkRaf); brkRaf = 0; }
    brkLast = 0;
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
    enemy = { c: 5, r: 1, hp: oppDef.hp, maxHp: oppDef.hp, def: oppDef, wave: 1 };
    resetSkill(oppDef); // P8 D：每次開戰重置 skillFx 計時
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
  // P8 A.2：touchbar 只喺戰鬥中出現（battleActive=true），平時成條 hide
  function syncTouchbar() {
    var tb = $("touchbar");
    if (tb) tb.style.display = battleActive ? "flex" : "none";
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
  }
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
    var t = e.target;
    while (t && t.parentNode && t.parentNode.id !== "hand") t = t.parentNode;
    if (!t || !t.parentNode || t.parentNode.id !== "hand") return;
    var idx = Array.prototype.indexOf.call(t.parentNode.children, t);
    if (idx < 0 || !hand[idx] || typeof hand[idx] === "undefined") return;
    if (selected === idx) fireSelected();
    else { selected = idx; render(); }
  });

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
    if (battleActive && !testForceView) return; // P8 A.4：戰鬥中一律唔開 view
    if (oppOpen) return; // 重入防護
    if (deckOpen || mapOpen || shopOpen) return; // 四 view 互斥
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

  $("hv-battle").addEventListener("click", function (e) {
    e.preventDefault();
    syncHomeBattleBtn(); // L1：click 時重查存檔，唔信 showHome 時 cache 嘅 flag
    if (homeBtnTourney) { openTournament(); } else { startBattle(); }
  });
  $("hv-map").addEventListener("click", function (e) { e.preventDefault(); openMap(); });
  $("hv-deck").addEventListener("click", function (e) { e.preventDefault(); openDeck(); });
  $("hv-shop").addEventListener("click", function (e) { e.preventDefault(); openShop(); });
  $("hv-quest").addEventListener("click", function (e) { e.preventDefault(); openShop(); }); // 任務卡喺商店頁
  $("hv-tourney").addEventListener("click", function (e) { e.preventDefault(); openTournament(); });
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
    chipUntil = 0; busterUntil = 0; chargeStart = 0;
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
    chipUntil = 0; busterUntil = 0; chargeStart = 0;
    for (var pi = 0; pi < projs.length; pi++) {
      if (projs[pi].el && projs[pi].el.parentNode) projs[pi].el.parentNode.removeChild(projs[pi].el);
    }
    projs = []; burns.length = 0; booms.length = 0;
    clearTimers();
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

  function openShop() {
    if (battleActive && !testForceView) return; // P8 A.4：戰鬥中一律唔開 view
    if (shopOpen) return; // 重入防護
    if (deckOpen || oppOpen || mapOpen) return; // 四 view 互斥
    hideHome(); // P7a：由主頁開頁即收主頁
    shopOpen = true;
    markPause();
    clearTimers(); // 同其他 overlay：pause 四個 interval
    shopMsg("");
    renderShop();
    updateHud();
    $("shopview").classList.add("open");
    staggerIn($("shopview"));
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
    if (battleActive && !testForceView) return; // P8 A.4：戰鬥中一律唔開 view
    if (mapOpen) return; // 重入防護
    if (oppOpen || deckOpen || shopOpen) return; // 對戰中嘅揀對手／組牌／商店頁唔准開地圖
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
    if (battleActive && !testForceView) return; // P8 A.4：戰鬥中一律唔開 view
    if (deckOpen) return; // 重入防護
    if (oppOpen || mapOpen || shopOpen) return; // 四 view 互斥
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
        if (typeof rv !== "string" || !Object.prototype.hasOwnProperty.call(CHIP_DEFS, rv)) {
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
    killPlayer: function () { player.shield = false; hurtPlayer(99999); },
    setHand: function (arr) {
      hand = [null, null, null, null, null];
      for (var i = 0; i < arr.length && i < 5; i++) if (CHIP_DEFS[arr[i]]) hand[i] = arr[i];
      chipUntil = 0; selected = -1; render();
    },
    setPos: function (p, e) {
      if (p) { player.c = Math.max(0, Math.min(COLS - 1, p.c | 0)); player.r = Math.max(0, Math.min(ROWS - 1, p.r | 0)); }
      if (e) { enemy.c = Math.max(0, Math.min(COLS - 1, e.c | 0)); enemy.r = Math.max(0, Math.min(ROWS - 1, e.r | 0)); }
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
          skill: o.skill || "", skillFx: o.skillFx || "", tourneyOnly: !!o.tourneyOnly };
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
    applyHit: function () { applyHitFx(); return this.skillInfo(); },
    projsInfo: function () { return projs.map(function (p) { return { cls: p.cls, dmg: p.dmg, spd: p.spd || 1, r: p.r, side: p.side }; }); },
    activeMatch: function () { return tourneyMatch ? JSON.parse(JSON.stringify(tourneyMatch)) : null; }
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
  buildGrid();
  // P7a／M1：boot 永遠返主頁，唔讀任何 sessionStorage 標記、唔自動開戰
  battleActive = false;
  showHome();
  requestAnimationFrame(frame);
})();
