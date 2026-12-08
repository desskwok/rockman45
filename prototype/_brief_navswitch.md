# Brief v2 — 世界地圖直轉頁面（_brief_navswitch.md 修訂，接金魚 deleg_dad87974 2026-12-06 05:12）

**目標**：地圖（#mapview.open）開住時，撳 #appbar rail 任一導航掣（hv-battle/hv-map/hv-deck/hv-shop/hv-quest/hv-tourney）→ 直接轉到目標頁，唔使先手動關圖、唔出「請先關閉目前頁面」。

**做法（金魚 S1 推薦，唔借 closeMap）**：game.js 加 4 行 helper：
```js
function dropMapForNav() {
  if (!mapOpen) return;
  mapOpen = false; mapFromOpp = false;
  var el = $("mapview"); if (el) el.classList.remove("open");
}
```
- 六個 hv-* handler 開頭各加一行 `dropMapForNav();`；hv-battle 放 `syncHomeBattleBtn()` 之前。
- **hv-map 例外（金魚 S2）**：handler 開頭 `if (mapOpen) return;`（保持 openMap 重入語義，唔准關咗即重開）。
- 六個 handler 指五個目的地（hv-quest 同 hv-shop 共用 openShop）——兩條都要加。

**已知 bug 一齊修（金魚 H1）**：`restart()`（L1324 附近）移除 shopview/deckview/oppview `.open` 但冇移除 `#mapview.open` → 「地圖開住撳出戰」仗喺背後開、地圖（z100）蓋住戰場。修：restart 內補移除 `#mapview.open`＋`mapOpen=false`（此為「地圖直轉」同類必要修，屬允許範圍）。

**限制**
1. 只准改 src/game.js：六個 hv-* handler 開頭＋restart 補移除 mapview＋dropMapForNav helper；openMap/closeMap 本體、其他 view 互斥、A.4（battleActive 時 openX 要 toast）一律唔郁。
2. **唔准 call closeMap() 轉頁**（金魚 H2/H3/H4：showHome 閃格、hv-map 自我重開、resumeBattle 靜解 pause 全部因此消失）。
3. src/index.html 零手改：一切經 build.py 重生；改前 baseline sha bf8339c28b8feed6753bdd1d619189405c5ecf9cfbfe8a2436ec4b68cad0582e，改後三方（build/index/server）一致即可。
4. game.js 本身無 BOM；保持 CRLF（utf-8-sig 註：game.js 用 CRLF，bareLF 0）。
5. ⚠️ 並行：src/style.css 有人改緊（批E），一律唔准碰；只改 game.js。

**驗收（金魚 S3，用 DOM 判定，唔使改 __t）**
1. node --check 過；python build.py + --check + node ego/verify_shas.mjs 三方 sha 一致。
2. 實測（ego-shim CDP，localhost:8000）：①openMap → click hv-deck → #deckview.open=true 且 #mapview.open=false、冇 toast「請先關閉目前頁面」②hv-map 地圖開住 click → 地圖保持原狀（唔重畫、scroll 唔變）③地圖開住 click hv-battle（無進行中）→ 開仗且 #mapview.open=false（H1 回歸）④A.4：`__t.openMap(true)` 後 dispatch hv-deck click → 仍出「戰鬥中，暫時唔開得」⑤hv-quest 同 hv-shop 各測一次（共用 openShop 兩條路徑）。
3. 全套安全網：run4 72/72、chk-home 15/15、chk-btn 4/4、visual 11/11、zz_fixedbar 8/8、zz_railfit 3/4（exit 1 預期）、audit count=5、BOM/CRLF 核對（index.head BOM=true、build bareLF 0）。
