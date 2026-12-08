// 爆機防線：模擬 fireBuster 充能邏輯（自動模式），正確版 vs 三種典型寫錯
// 時間單位全部 ms（同 game.js 一致：Date.now()）
var BUSTER_CD = 700, CHARGE_MS = 1500, AUTO_MS = 700, AUTO_CHARGE_TAX = 350;

function sim(mode, seconds) {
  var t = 0, dt = 1000 / 60, end = seconds * 1000;
  var busterUntil = 0, chargeStart = 0, autoFireAcc = 0;
  var shots = 0, charged = 0, normal = 0;
  var fire = function () {
    if (t < busterUntil) return;
    var ready = (t - chargeStart >= CHARGE_MS);
    busterUntil = t + BUSTER_CD;
    if (mode === 'correct') {
      // 改 3 實裝：手動／ready 必 reset；自動普攻只延後 350ms
      if (ready) chargeStart = t;
      else chargeStart = Math.min(t, chargeStart + AUTO_CHARGE_TAX);
    } else if (mode === 'bug-no-ready-reset') {
      // 漏咗 ready 分支：ready 之後 chargeStart 只 +350 -> 一直維持 ready（每 700ms 40 傷）
      chargeStart = Math.min(t, chargeStart + AUTO_CHARGE_TAX);
    } else if (mode === 'bug-always-reset') {
      chargeStart = t; // 自動普攻都照 reset -> 永遠 ready 唔到（集氣炮消失）
    }
    shots++;
    if (ready) charged++; else normal++;
  };
  while (t < end) {
    t += dt;
    autoFireAcc += dt;
    if (autoFireAcc >= AUTO_MS) { autoFireAcc = 0; fire(); }
  }
  return { mode: mode, seconds: seconds, shots: shots, charged: charged, normal: normal,
           avgSecPerCharged: charged ? +(seconds / charged).toFixed(2) : null };
}

['correct', 'bug-no-ready-reset', 'bug-always-reset'].forEach(function (m) {
  console.log(JSON.stringify(sim(m, 60)));
});

// 對照：唔自動射，純企定等充能（手動理論上限）60 秒
var t = 0, cs = 0, ch = 0, bu = 0, end = 60000, dt = 1000 / 60;
while (t < end) { t += dt; if (t - cs >= CHARGE_MS && t >= bu) { ch++; bu = t + BUSTER_CD; cs = t; } }
console.log(JSON.stringify({ mode: 'idle-only-manual-cadence', seconds: 60, charged: ch }));

// 20 秒逐發記錄（正確版）證明節奏 ~2.8s 而唔係 0.7s
var t2 = 0, bu2 = 0, cs2 = 0, acc2 = 0, log = [];
while (t2 < 20000) {
  t2 += dt; acc2 += dt;
  if (acc2 >= AUTO_MS) {
    acc2 = 0;
    if (t2 >= bu2) {
      var rdy = (t2 - cs2 >= CHARGE_MS);
      log.push((rdy ? 'C@' : 'n@') + Math.round(t2));
      bu2 = t2 + BUSTER_CD;
      if (rdy) cs2 = t2; else cs2 = Math.min(t2, cs2 + AUTO_CHARGE_TAX);
    }
  }
}
console.log(log.join(' '));
