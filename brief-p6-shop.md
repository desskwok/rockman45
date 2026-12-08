# P6 任務＋強化＋對換（brief v2——金魚 18 缺口全修）

【藍圖依據】L29「P6 任務＋強化＋對換——成長循輯」＋L16 #4 對換 #5 任務 #6 強化。
【檔案】C:\Users\kwoky\Temp\rockman45\prototype\index.html（1891 行、IIFE "use strict"、CRLF）。只改呢個檔。
【背景】P0-P4 已交。defaultSave L1689-1714 已有 `progress.quests{active,done}`、`navi.roster.rockman{exp,level,stats{atk,hp,spd},forms}` 空殼、`economy{zenny,shards}`、`collection{owned,deck}`。⚠️ 行號有漂移（金魚實測：keydown 守衛 L1024、frame L919-920、#mapview CSS L171-208、touchbar L1041-1058）——**一律以 grep/實際檔案為準，brief 行號只做參考**。

## 高危修法（金魚 #1-5，寫死）

**G1 hpVal 遞歸（#1）**：`hpVal` 絕對唔准呼叫 `loadGame()`/`maxHpOf(loadGame())`。改法：`hpVal(v, max)`——max 參數冇傳就用 `PLAYER_MAX`；mergeSave L1739 傳 `PLAYER_MAX`（或者由 mergeSave 入面已知嘅 default/progress 計，總之唔准 loadGame）。clamp 上限用 `maxHpOf(saveObj)` 嘅位（restart/renderStatus 等）獨立改，hpVal 本身保持純函式。**寫死：hpVal(v, max=PLAYER_MAX)**。

**G2 漏 L806 補血（#2）**：`player.hp = Math.min(PLAYER_MAX, ...)` 嘅位（Recovery heal）加埋入 maxHpOf 清單——grep `Math.min(PLAYER_MAX` 全部命中一齊改。

**G3 拆卡破 deck（#3+補充2）**：對換拆卡規則寫死——**只准拆 `owned[id] > deck現用數` 嘅卡，且拆完 owned[id] ≥ deck現用數**（即係拆多出嚟嘅 spare，唔會令 ownedAll < DECK_SIZE 警告、唔會令 validDeck fallback 重生）。UI：只有 `owned[id] > deck用緊` 先顯示拆鈕，否則 disabled。shards→換卡正常 +1（ownedAll 變 37 冇問題——renderDeck L1562 係 `!==36 || ownedAll<36`？——**驗證**：grep dv-save.disabled 實際條件，若 `ownedAll < DECK_SIZE` 先壞，加卡冇事；`total!==36` 係 deck 數唔關 owned。照實際條件守）。

**G4 mapcleared 三個加位（#4）**：`stats.mapcleared` 於 `m.cleared.push` 三個位同步 +1（事件 L1403 區、rest L1365 區、advanceMapAfterWin L1443 區）——只喺「push 成功」（即係原本 indexOf<0）時加。**唔用 cleared.length 派生**（setMap splice 會倒扣）。

**G5 spdMul（#5）**：真正 interval 喺 `startTimers` L988 `setInterval(playerAI, 500)`。改法：唔好動 setInterval 慣例——改 `playerAI` 內部 L744 擲骰：`Math.random() < 0.3` 改 `Math.random() < Math.min(0.9, 0.3 * spdMul)`（擲中即行——更快＝更常行）。**唔改 interval 長度**（restart/resume 重建機制複雜）。驗收 6 改為「setStats spd=3 → 實測 playerAI 行動率上升（30%→37.2%，0.3×1.24）」。

## 中修法（#6-14）

**M6 bosses 時序（#6）**：`stats.bosses` 判斷放喺 `advanceMapAfterWin` 入面（推進前，查 MAP_NODES node.type==="boss" 且今場 mapBattleNode===node.id），或者放 endGame win 但喺 advanceMapAfterWin call **之前**。寫死：**放 advanceMapAfterWin 入面，推進邏輯前**。

**M7 自動接 q1（#7）**：唔改 defaultSave。加 helper `ensureQuests(s)`——loadGame 後 call：若 `quests.done` 冇 "q1" 且 `quests.active` 冇 "q1" 就 push "q1"。**只接 q1**；重複接由 indexOf 擋。寫入點：loadGame 尾（mergeSave 後）＋ ensureQuests 內若改咗就 saveGame。

**M8 stats 撞名（#8）**：進度計數欄改名 **`progress.counts{wins,events,bosses,mapcleared}`**（同 roster stats 分開）。`__t` 鉤改名：`counts()` 返 progress.counts、`naviStats()` 返 roster.rockman.stats、`setNaviStats(o)` 寫 roster。defaultSave 加 `progress.counts` 空殼；mergeSave 自動補。

**M9 atkMul 5 處（#9）**：呼叫側 L811(bomb)/816(sword)/821(spread)/824(homing)/830(shot) 全部乘；**L859/877/892/900 套用 p.dmg 嘅位唔准再乘**（雙倍）。L816 直接 hurtEnemy(def.dmg) 嘅位包 `Math.round(def.dmg * atkMul(loadGame()))`。**統一寫法**：喺發傷害前 `var mul = atkMul(loadGame()); var d = Math.max(1, Math.round(raw * mul));`——各卡路徑 raw 由 def.dmg 或常數。

**M10 buster NaN（#10）**：L786 寫 `Math.round((ready?40:10) * atkMul(loadGame()))`——**括號要 `(loadGame())`**，下限 `Math.max(1, ...)`。

**M11 spendZenny（#11）**：寫死實作——`function spendZenny(n){ var s=loadGame(); var z=ecoVal(s.economy.zenny); if(z<n) return false; s.economy.zenny=z-n; saveGame(s); return true; }`（spendShards 同模式）。**唔好用全域 zenny**。

**M12 買速度生效（#12）**：playerAI 擲骰改法（G5）即時生效（每 call 讀 save）——唔使 restart。驗收 6 照 G5 改寫。

**M13 ownedCache 殘留（#13）**：`addCard`/拆卡 寫 save 後 call `ownedMap()` refresh（grep ownedMap/cache 位，有 refresh 函式就 call；冇就加 `ownedCache = null` 清緩存）。

**M14 每 frame loadGame 卡（#14）**：`maxHpOf(loadGame())` 唔好放 per-frame render L557-561。改法：**全域 `var curMaxHp = PLAYER_MAX;`**——restart/startBattle/renderStatus（非 per-frame）時更新；render L557-561 用 `curMaxHp`。事件/rest/endGame 各處用佢哋已有嘅 save 變量計（唔再 loadGame）。

## 低修法（#15-18）

**L15 行號漂移**：brief 行號僅參考，改前 grep 確認。
**L16 touchbar 7 粒爆 76px**：第 7 粒加 `min-width:0; font-size:11px`（現有粒一齊加防換行）；`paddingBottom` 改動態：touchbar 建完後 `document.body.style.paddingBottom = (touchbar.offsetHeight + 8) + "px"`（取代寫死 76px）。
**L17 買 HP 補血**：買 HP 上限時 `progress.hp = maxHpOf(s)`（補到新上限）＋ saveGame。
**L18 round-08 污染**：round-09.mjs 每個大項前 `__t.reset()`；round-06/07/08 唔改（佢哋開頭已有 clear 逻辑——若實際冇，round-09 跑完清返）。
**補充1 openDeck/openOpp 互不設防**：openDeck 加 `if (oppOpen || mapOpen || shopOpen) return;`、openOpp 加 `if (deckOpen || mapOpen || shopOpen) return;`、openMap 加 `shopOpen`、openShop 加 `deckOpen||oppOpen||mapOpen`——四個 view 全互斥。

## 設計其餘照 v1（重新寫死）

### A. 強化（shop）
- 新 `#shopview` overlay（fixed inset z100、`.open` 慣例、開頁 markPause→clearTimers→render→.open、關頁 resumeBattle）。touchbar 第 7 粒「🛒 商店」（L16 修法）。
- 三項：HP `stats.hp` 每級+100 上限5級價 200×n；攻 `stats.atk` 每級+10% 上限5級價 300×n；速 `stats.spd` 每級+8%（G5 擲骰）上限3級價 500×n。寫入 `navi.roster.rockman.stats`。
- `maxHpOf(s)` = `PLAYER_MAX + (s.navi.roster.rockman.stats.hp||0)*100`；`atkMul(s)` = `1 + (stats.atk||0)*0.10`；`spdMul(s)` = `1 + (stats.spd||0)*0.08`。全部純函式（s 傳入，唔 loadGame）。
- maxHp 用家清單（grep PLAYER_MAX 全改，**包括 G2 L806**）：L214 HP 文字、L231 gauge、L557-561 render、L958 出戰、hpVal clamp、L1364 rest、L1398 事件 hp、L706 lose、L806 recover。用 M14 curMaxHp 策略（per-frame 位用快取）。
- `spendZenny`/`spendShards` 照 M11。
- 驗收 17：買 HP 即補 progress.hp 到新上限。

### B. 任務（quests）
- 唯讀 `QUESTS`（EVENTS 附近）：q1 首勝 z100／q2 三勝 z300／q3 行3節點 s2／q4 完成2事件 z200／q5 贏2 Boss s3＋card bomb×1／q6 五勝 z500。`{id,title,type,target,reward:{z?,s?,card?}}`。
- 計數欄 `progress.counts{wins,events,bosses,mapcleared}`（M8）。加位：wins= endGame win 分支；events= mapChoose 揀咗完成事件；bosses= advanceMapAfterWin 內（M6）；mapcleared= cleared.push 成功三處（G4）。
- 進度派生 `prog = counts[type]`；完成 `prog>=target`。`quests.active` 已接未領 id、`done` 已領 id。開局 ensureQuests 自動接 q1（M7）。
- 任務頁掛 `#shopview` 上半區「📋 任務」（下半商店、底對換）。
- 領獎：reward.z→zenny（直接加，同事件 eff 慣例）、s→shards、card→`addCard(id,n)`（clamp 99、refresh cache、saveGame）；完成且 in active 先領；領完 push done、active splice。
- UI：active 逐項（title、x/target、領獎鈕）；未接（接取鈕）；done 灰底。

### C. 對換（shopview 第三區）
- shards→卡：`EXCHANGE` 表 8 張全換，2 shards→1 張（spendShards(2)+addCard）。
- 拆卡：**G3 規則**（只拆 spare、拆完 ≥ deck 用緊；冇 spare disabled）→ owned-1、shards+1。
- 換/拆後 renderShop＋updateHud＋refresh owned cache。

### D. 守衛/慣例
- 四 view 全互斥（補充1）；keydown 加 `|| shopOpen`；frame 加 `&& !shopOpen`；restart 尾關 shopview 清 shopOpen。
- updateHud 唔加 row；help 一行收斂。

### E. 測試鉤 `__t`
`shopOpen()`、`openShop()`、`quests()`（quests+counts 快照）、`counts()`、`grantWins(n)`（counts.wins+=n；同時提供 `grantCount(type,n)` 通用）、`naviStats()`、`setNaviStats(o)`（寫 roster stats＋saveGame＋更新 curMaxHp）。

## 唔准改
frame 主邏輯、fireSelected/renderHand/buildDeck、#deckview/#oppview/#mapview 行為（除互斥守衛）、log 既有欄、存檔既有 key 語意（counts 係新欄、quests/stats 係現有空殼）、SAVE_V、OPPONENTS、MAP_NODES、EVENTS、CHIP_DEFS 字面、round-06/07/08.mjs、brief。

## 成功點驗（round-09 真 browser）
1. touchbar 7 粒唔換行唔爆高（量 touchbar height≤80px）；撳商店 → #shopview.open、四 view 互斥
2. 買 HP：夠錢→扣款、stats.hp+1、**progress.hp 補到新上限**；下一級貴（200→400）
3. 唔夠錢→買唔到、zenny 唔負唔 NaN
4. maxHp：setNaviStats hp=2 → 出戰分母 1200（HP 文字/gauge）
5. atk：setNaviStats atk=5 → buster 普通 15、集氣 60；chip（bomb）傷害同步乘；**唔係 NaN**
6. spd：setNaviStats spd=3 → playerAI 行動率 30%→37.2%（0.3×1.24，門檻 0.372，實測統計）
7. 任務：q1 active、grantWins(1) → 1/1、領獎 zenny+100、入 done、唔重領
8. 未接任務顯示接取鈕；未接狀態 grantCount → 唔計進度（接咗先計）
9. bosses：setMap n6 打贏 → counts.bosses+1（普通對手唔加）
10. 對換：2 shards 換卡 shards-2 owned+1 clamp；拆 spare owned-1 shards+1；冇 spare 拆唔到（disabled）、deck 用緊數唔會超
11. 持久：買＋領＋換後 reload → counts/quests/stats/economy/owned/progress.hp 全持久；ensureQuests 唔重複接
12. 回歸：round-06 13/13、round-07 6/6、round-08 13/13（若 maxHp 改動破 round-08 hp 斷言，只准微調對應斷言並註明，唔准放水）
13. window.__errs=0
