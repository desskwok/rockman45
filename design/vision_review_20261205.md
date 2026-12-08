# Rockman45 v5 介面視覺評價 — PET 科幻終端機質感對比

**日期：** 2026-12-05
**評審工具：** MiMo v2.6-flash（vision-mimo skill 直 call Go endpoint）
**受評截圖：**
- `v5_teacher_home.png` — 主頁
- `v5_teacher_deck.png` — 組牌頁
**參考目標：** 《洛克人EXE》(Mega Man Battle Network) PET 個人終端機 — 切角／霓虹發光／掃描線／HUD 立繪／多層次 depth／螢光主調

---

## 總結評分（兩版合併）

| 畫面 | 老實評分 | 一句總結 |
|:--|:--|:--|
| 主頁 `v5_teacher_home` | **5 / 10** | 骨架啱、立繪本身唔錯，但四個 PET 識別特徵（大切角／掃描線／發光／CRT 質感）全部 under-delivered |
| 組牌頁 `v5_teacher_deck` | **5.5 / 10** | 可讀性最好嘅一版，但似暗色 dashboard 多過似機件面板；完全冇立繪 |
| **整體** | **約 5 / 10** | 「設計良好嘅暗色科幻 dashboard」，但仲未係一部「PET」 |

> ⚠️ 誠實備註：MiMo 三次提問給出嘅數字分數有波動（6、8、5 都有出現），其中一次 8/10 嘅理由甚至同詳細評審相反（話光效「過強」）；但**結構性診斷在三次評審完全一致**——切角唔夠狠、發光不足、冇掃描線、層次扁平、組牌頁冇立繪。本評分係綜合結構診斷而定，非單取任何一次數字。

---

## 共通結論（兩版都中）

呢個介面嘅「骨架」係啱嘅：藍色調、數字化面板、chip folder 概念、HUD 佈局全部到位。但**皮肉骨血唔夠**：
- 拿走底部 nav bar 個高亮，擺上 Steam 商店或者 Notion 都信得過。
- 冇 scanline、冇 glow、冇 CRT 質感、切角唔夠大 —— 四大 PET 識別特徵全部未達標。

---

## 逐項評審

### 1. 切角（Chamfered Corners）— 差
- **主頁：最致命問題。** 面板基本上全部係普通圓角（border-radius），冇真正 45° 硬邊斜切（clip-path / polygon）。剝走藍色配色後同一般現代 App dashboard 冇分別。
- **組牌頁：** 主面板有做切角，但「唔敢做」—— 斜邊太細，接近普通直角；頂部狀態列、底部 nav bar 更加完全冇切角，全直角矩形。一旦唔一致，成個「機殼」概念就散。
- **點改：** 全站統一用 clip-path 做 8–12px 嘅 45° 斜切，至少令主面板、狀態列、nav bar 三個層級都用同一套切角語言。

### 2. 發光 / Neon — 不足（under）
- 面板 border 死實實一條線，冇 box-shadow 向外擴散嘅 neon 光暈。
- 重要數值（200 Z、HP 1000/1000）只有普通白字，冇 text-shadow 發光。
- 「自動組牌」橙色 button 夠搶眼但冇外發光 halo；底部 active nav 只係變色冇 glow ring。
- 唯一光得啱嘅係左上角 PET.OS 圓點同 200 Z 金色，但整體 glow budget 太慳。
- **點改：** 邊框加 1–2px 同色低透明度 box-shadow bloom；關鍵數字加 text-shadow；active 元件加 glow ring。

### 3. 掃描線 / CRT 質感 — 基本冇
- 背景有 0/1 二進制雨同三角機械紋，但**唔係 scanline**，亦冇 CRT barrel distortion、phosphor trailing、vignette 暗角、chromatic aberration、微 flicker。
- 成個畫面讀做「desktop dark-mode dashboard」，唔讀做「望住一部手持 PET 螢幕」。
- **點改：** 加一層低透明度 horizontal scanline overlay + 微弱 glow bloom + 邊緣輕微 chromatic aberration / vignette，呢個係最平、回報最高嘅一步。

### 4. 立繪 / 插圖 — 主頁中等偏上，組牌頁缺失
- **主頁：** 角色繪畫質素唔錯（藍色機體線路、關節機械細節、姿態正），但佔比偏細、周圍留白太多、唔夠霸氣；光錐太淡太窄似普通 spotlight 唔似全息投影；背景 ghost text 太模糊睇唔清浪費咗；**冇 hologram scan 掃過角色表面**呢個關鍵加分位。
- **組牌頁：** 完全冇立繪/Navi 插圖 —— 最大風格損失。變成純 spreadsheet。
- **點改：** 主頁放大立繪、加強光錐同加 scan 掃描動畫；組牌頁 header 起碼擺個切角+glow 嘅 Navi 頭像框，chip list 每粒左邊加小 icon art。

### 5. 層次（Depth）— 有分層但紙片感重
- 有分層意識（背景→主面板→內容→底部資訊→nav），但面板同背景之間冇明顯陰影/立體投影，好似貼紙貼喺背景上面。
- 對話框同 HOLO-PROJECTION 面板之間冇高度差；chip 行同面板底之間冇 inner shadow / inset bevel。
- 底部存檔列同 nav bar 兩個直通通 bar 疊埋，冇物理分層。
- 背景 pattern 同前景冇景深（blur）差異，前景冇 drop shadow 浮起。
- **點改：** 面板加 1px 外框 + 內層 inset 高光線（左上亮右下暗）；chip 行 hover 微微 lift；背景 pattern 加 10–15% blur。

### 6. 可讀性 — 全場最好嘅一項（尤其組牌頁）
- 等寬字體用得啱、行距舒服、code letter（A/B/C/S）顏色分清楚、MB 右對齊。橙色 button 對比夠。
- **不足：**
  - 組牌頁每行右邊四個小 icon（▲▼✕ⓘ）太細太密、擠喺 60px 內、觸控難、冇 label。
  - 「清空」同「自動組牌」視覺權重太接近但功能差好遠，易誤觸。
  - 主頁「HOLO-PROJECTION // 實體投影」副標題灰色喺深藍底偏暗；底部 nav 字偏細。
  - 「BUILD YOUR DECK」ghost text 太淡近乎裝飾。
- **點改：** 放大 nav 字／縮細 icon 調比例；danger 動作（清空）用紅色同加確認；副標題提亮。

---

## 三大最明顯缺點（跨兩版，按影響排序）

1. **切角唔夠狠、唔一致**（主頁近乎全圓角、組牌頁斜邊太細且 nav/狀態列冇切角）→ 全站統一 clip-path 做 8–12px 45° 硬切，三個層級用同一套語言。呢個係 PET 視覺語言嘅靈魂，唔改一切都只係普通 dashboard。

2. **完全冇掃描線 / CRT 質感、發光整體 under**（邊框冇 bloom、數字冇 text-shadow、冇 scanline/vignette/色差）→ 加一層低透明度 scanline overlay + 邊框/數字 glow + 邊緣 vignette，最平回報最高，即刻由「網頁」變「螢幕」。

3. **組牌頁完全冇立繪 / 層次扁平有紙片感**（純數據行、chip 行貼紙感、背景無景深）→ header 加 Navi 頭像框（切角+glow）、chip 每粒加 icon art、面板加 inset 高光線、背景 pattern 加 blur 分前景後景。

---

## 一句話向主人交代
呢版係**設計良好嘅暗色科幻 dashboard（約 5/10）**，骨架同可讀性合格，但同《洛克人EXE》PET 嗰種「通電硬體感」仲差一層——補齊「大切角＋掃描線＋發光＋立繪」呢四樣，分數可以即刻上到 7.5+。
