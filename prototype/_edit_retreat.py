import io, sys

SRC = r"C:\Users\kwoky\Temp\rockman45\prototype\src"
def load(p):
    d = open(p, 'rb').read().decode('utf-8')
    assert '\n' in d
    return d

def save(p, d):
    open(p, 'wb').write(d.encode('utf-8'))

def rep(d, old, new, tag):
    assert d.count(old) == 1, (tag, d.count(old))
    return d.replace(old, new)

# ---------------- game.js ----------------
p = SRC + r"\game.js"
g = load(p)

g = rep(g,
  "  var testForceOpp = null; // P8：test-only 強制對手（__t.setOpp），繞過解鎖校驗\r\n",
  "  var testForceOpp = null; // P8：test-only 強制對手（__t.setOpp），繞過解鎖校驗\r\n"
  "  var rtOpen = false; // 2026-12-06 撤退：確認框開住＝戰鬥暫停（frame／鍵盤全凍結）\r\n",
  "state")

g = rep(g,
  'if (!deckOpen && !oppOpen && !mapOpen && !shopOpen) { stepProjs(dt); if (!manualSkillTick) updateSkills(dt); } // 組牌／揀對手／地圖／商店頁期間零推進',
  'if (!deckOpen && !oppOpen && !mapOpen && !shopOpen && !rtOpen) { stepProjs(dt); if (!manualSkillTick) updateSkills(dt); } // 組牌／揀對手／地圖／商店／撤退確認期間零推進',
  "frame gate")

g = rep(g,
  '  window.addEventListener("keydown", function (e) {\r\n',
  '  window.addEventListener("keydown", function (e) {\r\n'
  '    if (rtOpen) { if (e.key === "Escape") { e.preventDefault(); closeRetreat(true); } return; } // 撤退確認框：只認 Esc＝取消\r\n',
  "keydown")

BLOCK = r'''  // ===== 撤退掣（2026-12-06）：戰鬥頁角位細掣 → 確認 → 結束戰鬥返主頁（零獎零罰）=====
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
    if (resume !== false) shiftCharge(); // 取消：補返暫停期間，唔白送充能／冷卻
  }
  // 撤退＝結束戰鬥返主頁：唔寫勝負、唔派獎、唔扣血、唔推進地圖（零存檔寫入）。
  // 比賽仗：路線要勝負先推進，撤退當「輸」處理 —— t.active 保留（同輸咗一樣可再戰、history 唔記），
  // 只清 runtime tourneyMatch，免之後自由對戰被當成比賽場（dangling state 清乾淨）。
  function performRetreat() {
    if (!battleActive) return;
    closeRetreat(false);
    battleActive = false; gameOver = null; mapBattleNode = null; tourneyMatch = null;
    player = null; enemy = null; hand = []; gauge = 0; selected = -1;
    chipUntil = 0; busterUntil = 0; chargeStart = 0;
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
    shakeAmt = 0; if (shakeEl) shakeEl.style.transform = "";
    clearTimers();
    showHome();
    syncTouchbar();
    toast("已撤退：呢場唔計勝");
  }
'''
g = rep(g,
  '  document.body.appendChild(tbar);\r\n',
  '  document.body.appendChild(tbar);\r\n' + BLOCK.replace('\n', '\r\n'),
  "insert block")

g = rep(g,
  '    if (tb) tb.style.display = battleActive ? "flex" : "none";\r\n',
  '    if (tb) tb.style.display = battleActive ? "flex" : "none";\r\n'
  '    if (!battleActive && rtOpen) closeRetreat(false); // 戰鬥已完（勝／負／撤退）→ 收確認框防殘留\r\n',
  "syncTouchbar")

g = rep(g,
  '    touchbarCount: function () { return document.querySelectorAll("#touchbar button").length; },\r\n',
  '    touchbarCount: function () { return document.querySelectorAll("#touchbar button").length; },\r\n'
  '    retreatVisible: function () { var b = $("tb-retreat"); return !!(b && b.offsetParent !== null && getComputedStyle(b).display !== "none"); },\r\n'
  '    retreatOpen: function () { return !!rtOpen; },\r\n'
  '    openRetreat: function () { openRetreat(); return !!rtOpen; },\r\n'
  '    cancelRetreat: function () { closeRetreat(true); return !rtOpen; },\r\n'
  '    confirmRetreat: function () { performRetreat(); return { battle: battleActive, home: homeOpen, open: rtOpen }; },\r\n'
  '    tourneyActive: function () { return !!(tournOf(loadGame()).active); },\r\n',
  "test hooks")

save(p, g)

# ---------------- index.mid.html ----------------
p = SRC + r"\index.mid.html"
h = load(p)
MODAL = '''  <div id="rt-modal" class="rt-modal" role="dialog" aria-modal="true" aria-labelledby="rt-title" aria-hidden="true">
    <div class="rt-card">
      <div class="rt-title" id="rt-title">撤退</div>
      <div class="rt-msg">撤退即結束呢場？唔計勝</div>
      <div class="rt-note">唔會獲得獎勵，亦唔會扣減存檔進度。</div>
      <div class="rt-acts">
        <button id="rt-cancel" type="button" class="rt-btn">繼續作戰</button>
        <button id="rt-ok" type="button" class="rt-btn danger">確定撤退</button>
      </div>
    </div>
  </div>
'''
h = rep(h,
  '    <button id="ov-home">🏠 主頁</button>\r\n  </div>\r\n</div>\r\n',
  '    <button id="ov-home">🏠 主頁</button>\r\n  </div>\r\n' + MODAL.replace('\n', '\r\n') + '</div>\r\n',
  "modal markup")
save(p, h)

# ---------------- style.css ----------------
p = SRC + r"\style.css"
c = load(p)
CSS = '''
  /* ===== 撤退（2026-12-06）：戰鬥頁角位細掣＋確認框（零 keyframes，只用 hover/active）===== */
  #tb-retreat { flex: 0 0 auto; align-self: center; min-height: 42px; padding: 0 12px;
    font-size: 12px; font-weight: 700; letter-spacing: .06em;
    color: #ffc2ca; background: #2a1b22; border: 1px solid #7a3b46; border-radius: 8px;
    cursor: pointer; -webkit-tap-highlight-color: transparent; }
  #tb-retreat:hover { background: #37232c; }
  #tb-retreat:active { transform: translateY(1px); }
  .rt-modal { position: fixed; inset: 0; z-index: 300; display: none; align-items: center;
    justify-content: center; padding: 18px; background: rgba(4, 8, 14, .74); }
  .rt-modal.show { display: flex; }
  .rt-card { width: min(320px, 92vw); padding: 18px 16px 14px;
    background: rgba(12, 20, 32, .98); border: 1px solid rgba(0, 240, 255, .5); border-radius: 10px;
    filter: drop-shadow(0 0 12px rgba(0, 240, 255, .3));
    clip-path: polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px); }
  .rt-title { font-size: 15px; font-weight: 800; color: #d8f6ff; letter-spacing: .08em; }
  .rt-msg { margin-top: 8px; font-size: 14px; font-weight: 700; color: #ffd7dc; }
  .rt-note { margin-top: 6px; font-size: 11.5px; line-height: 1.5; color: #8fa6bb; }
  .rt-acts { display: flex; gap: 8px; margin-top: 14px; }
  .rt-btn { flex: 1; min-height: 44px; font-size: 13px; font-weight: 700; color: #e8ecf4;
    background: #232a38; border: 1px solid #4a5165; border-radius: 8px; cursor: pointer;
    -webkit-tap-highlight-color: transparent; }
  .rt-btn.danger { background: #5a2029; border-color: #a3424f; color: #ffe1e5; }
  .rt-btn:hover { filter: brightness(1.12); }
  .rt-btn:active { transform: translateY(1px); }
  @media (max-width: 360px) { #tb-retreat { padding: 0 8px; font-size: 11px; } }
'''
c = c.rstrip('\r\n') + '\r\n' + CSS.replace('\n', '\r\n')
save(p, c)
print("OK edits applied")
