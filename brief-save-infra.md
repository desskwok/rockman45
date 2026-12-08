# Brief v2 — P1 存檔基建（2026-12-03，修 17 缺口後；v1 已過金魚審）

## 目標
喺 C:\Users\kwoky\Temp\rockman45\prototype\index.html 加 localStorage 存檔基建（key `rm45save`），零掛 boot、零 UI。

## Schema（v1，欄位型別＋預設值全定死——實作人唔准自創形狀）
```js
const SAVE_V = 1;
function defaultSave() {
  return {
    v: SAVE_V,                          // number，頂層
    created: Date.now(),                // number（ms）
    updated: Date.now(),                // number（ms），每次 saveGame 更新
    profile:   { name: "Rock" },        // string
    collection: {
      owned:  { cannon:5, wide:5, bomb:5, recover:5,
                widesword:4, spread:4, homing:4, barrier:4 },  // object：卡種id(string)→數目(number)
      deck:   ["cannon","cannon",...]   // array<string>，已組 36 張上場清單（P2 編輯）。語意：同 runtime 抽牌堆「deck」無關——runtime deck 係每局 buildDeck 重建嘅 draw pile，永遠唔入存檔
    },
    navi: {
      active: "rockman",                // string id
      roster: { rockman: { exp:0, level:1, stats:{ atk:0, hp:0, spd:0 }, forms:[] } }  // object map id→obj
    },
    progress: {
      map:     { current:"start", cleared:[] },   // string / array<string>
      quests:  { active:[], done:[] },            // array
      rewards: []                                 // array<string>
    },
    tournament: { active:null, history:[] },      // null|array / array
    economy:   { zenny:0, shards:0 }              // number×2
  };
}
```
空骨架一律用上面嘅 default 值，冇 null section（除 tournament.active 明定 null）。

## API 語意（定死）
- `loadGame()` — **純讀、唔回寫** localStorage（fixture 唔會被覆蓋）。流程：
  1. `localStorage.getItem("rm45save")` 冇／係 null → return `defaultSave()`
  2. `JSON.parse` try/catch；parse 唔到 → return `defaultSave()`（唔 throw）
  3. parse 到但 `typeof obj !== "object" || obj === null || Array.isArray(obj)` → `defaultSave()`（合法 JSON 型別錯都擋）
  4. migration：`typeof obj.v !== "number" || obj.v < SAVE_V` → **deep merge**（`mergeSave(def, obj)`：dict 逐層合、obj 嘅欄優先、缺嘅欄用 def 補、array／標量用 obj）——補齊**section 級同子欄級**（navi 缺 roster、economy 缺 shards 都補）
  5. `obj.v > SAVE_V` → **原樣 return obj（唔 merge、唔補欄）**＋console.warn——forward 時未來 schema 唔會被舊骨架靜默覆蓋
  6. return merged
- `saveGame(obj)` — 入口先 `isSaveDict(obj)` 驗證，非 plain object → `console.error` + return false（唔准寫垃圾）；內部 clone 一份再 stamp `updated`（frozen 物件都唔會假報失敗）；try/catch `setItem`；成功 return true；quota／私隱模式 throw → `console.error` + return false（**唔可以靜靜吞**）
- `__t.save()` 無參 = **touch**（`saveGame(loadGame())`：保留 created 同全部進度，只更新 updated）——**唔准** defaultSave 覆蓋
- `resetSave()` — 只 `removeItem`，**唔郁記憶體、唔阻止之後 saveGame 寫返**（已知限制：真正「新遊戲」流程 P2 先接 reset+restart）
- 鉤子：`window.__t.save(obj)` = `saveGame(obj || defaultSave())`；`window.__t.load()` = `loadGame()`（**純回傳 object，唔改遊戲 state**）；`window.__t.reset()` = `resetSave()`
- **開機（boot）唔 call loadGame**——基建零掛鉤，現有 `buildGrid(); restart(); rAF(frame)` 照舊一字唔改
- **存檔事件唔寫入 rm45log**（glogEv 一律唔用喺 save/load/reset——對賬純淨）

## 限制
- 只改 index.html（CRLF 保持）；唔改對戰核心／render／log 機制／現有 __t 成員
- 純數據基建：冇組牌／地圖／任務／經濟邏輯，只係 schema 骨架
- 已知限制（寫明唔做）：雙 tab 同時開冇防護（舊 tab save 可蓋新 tab——P2+ 再傾）；resetSave 唔郁記憶體

## 成功點驗（交貨前必測，全部喺 ego-browser）
1. `__t.save()` → reload → `__t.load()` 比對：除 updated/created 全 equal；**另加 schema 欄位型別斷言表**（逐欄 typeof：v/created/updated=number、owned=object、deck=array、navi.active=string、economy.zenny=number…）——唔係自己同自己比
2. poke localStorage 塞殘缺 JSON（缺 navi／缺 economy.shards／deck 缺一半）→ loadGame 補齊子欄 default、保留已有欄
3. 塞壞 JSON（`{garbage`）＋塞型別錯（`"null"`、`123`、`[]`、`{"navi":"x"}`）→ loadGame 全部回 default、零 error（測試要先裝 error listener 再 poke）
4. `__t.reset()` → loadGame = defaultSave（逐欄 equal）
5. saveGame 失敗契約：mock localStorage.setItem throw → 回傳 false + console.error（可用 evaluate 覆蓋 setItem 測）
6. 現有全套測試重跑全綠（8 pv＋4 卡行為＋零 __errs）
7. 靜態：抽 <script> `node --check` OK；全檔 CRLF（bare LF=0）
