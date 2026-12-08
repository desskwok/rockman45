# Rockman EXE 4.5 Real Operation 玩法規格書

> **資料來源（僅此兩檔）**
> - `C:/Users/kwoky/Temp/mmbn45_main.json` → key `data.markdown`（頁面：Rockman EXE 4.5 Real Operation）
> - `C:/Users/kwoky/Temp/mmbn45_chips.json` → key `data.markdown`（頁面：List of Rockman.EXE 4.5 Real Operation Battle Chips）
>
> **撰寫原則**：每節標明來源 json key；來源有記載嘅數值一律照錄；來源冇記載嘅項目標「**來源未記載**」，不作臆測補完。Chip 效果欄保留來源原文（英文）——來源本身註明「The Battle Chip descriptions are from different English games」。

---

## 0. 遊戲概述

- 本作係 Rockman EXE 系列嘅外傳，只在日本發售（Game Boy Advance），劇情同本傳無關，玩法風格亦不同。玩家可以操控過往作品嘅 **21 個 NetNavi** 參加 NetBattle 錦標賽。
- GBA 主機本身「某程度上充當 PET」，玩家透過主機控制唔同 NetNavi。
- 同 Battle Chip Gate（GBA 周邊，可插入實體玩具 Battle Chip）相容；亦可以同《Rockman EXE 4》玩家或其他《Real Operation》玩家連線對戰。
- 開發期約半年；遊戲內建 clock function（時鐘功能），同 21 個各有細節嘅 Navi 一齊令編劇工作好痛苦。

**來源**：`mmbn45_main.json` → `data.markdown` → 導言段、「Gameplay」段、「Development」段。

---

## 1. 對戰系統

### 1.1 戰場地格

**來源**：`mmbn45_main.json` → `data.markdown`（Gameplay 段只寫「chips … cause different effects on the enemy and battlefield」）＋ `mmbn45_chips.json` → `data.markdown`（chip 效果欄出現嘅空間詞）。

來源**冇直接寫明「3×3」**。以下係兩檔可以坐實嘅戰場描述：

| 來源用語 | 出處（chip 效果原文） | 對空間嘅含義 |
| --- | --- | --- |
| `9sq` | NumberMan：`Bomb 3 ahead! Hits 9sq` | 一次波及 9 格 |
| `3sq` | 多張 chip（如 Wide Shot `Fires 3sq shotgun blast!`、ThunderMan `Lightning strikes 3sq ahead`） | 以 3 格為單位嘅直線範圍 |
| `row` / `back line` | Deathmatch `Turns all rows to swamp`；Bamboo Lance `Lances through back line` | 戰場有「行（row）」同「底線（back line）」概念 |
| `enemy area` / `your area` / `half enmy area` | White Web `Stretches web over enemy area`；Forte `Buster rake half enmy area` | 場地分敵方半場／己方半場 |
| `left edge` | Area Steal `Steals left edge from enemy` | 半場有邊（edge）可被搶 |

**結論**：戰場係分敵／我半場、有行結構嘅格仔戰場；「3×3」喺兩檔**冇字面記載**，但 `9sq`、`3sq`、`half area` 等用語同雙方半場格仔佈局一致。若規格書必須寫死 3×3，需要另找來源（本任務限定只讀兩檔，故不補）。

### 1.2 移動規則

**來源**：`mmbn45_main.json` → `data.markdown`（各 Navi Ability 欄）＋ `mmbn45_chips.json` → `data.markdown`（Notes 段）。

來源冇獨立嘅「移動規則」章節，只有以下可坐實事項：

- **Mode chip 生效期間**：「the navi will move around across the stage and keep attacking with what seems to be unlimited ammo of what's on the mode chip for a period of time」——Navi 會**自己喺場上移動**並持續攻擊一段時間。
- **移動方式因 Navi 異**（Ability 原文）：
  - 跳躍移動：WoodMan `moves by jumping`、KnightMan `moves by jumping`
  - 浮空：Roll `Float`、MetalMan `Float`、StarMan `Float`
  - 冰面唔打滑：AquaMan `Doesn't slip on ice panels`、IceMan `Can not slip on ice panels`
- **可移除／互動嘅地形障礙**（Ability 原文）：巨石、樹樁、火焰塔、龍捲風、? 門、電門（詳見第 4 節能力分類）。

**來源未記載**：基本移動速度、每回合移動格數、撞牆／穿過障礙規則、冰面打滑具體效果。

### 1.3 攻擊點擊方式

**來源**：`mmbn45_main.json` → `data.markdown`（各 Navi Attacks 欄）＋ `mmbn45_chips.json` → `data.markdown`（chip 效果欄）。

- **Navi 固有攻擊**：每個 Navi 有 2–3 個固有攻擊（Attacks 欄），多數包含 `Buster`（例如 Rockman 係 `Rock Buster, Charge Shot, Shield`）。
- **按鍵操作證據（chip 效果原文）**：
  - `Iai Form`：`Cut while A Button is held!`——**按住 A 鍵**期間斬擊
  - `Delta Ray Edge`：`A Button power up by 3 swrd`
  - `Circle Gun 1/2/3`：`Stop site w/ Button and attack`——**用 Button 指定落點**再攻擊
  - `Gun del Sol`：`Sunshine appear w/ Button`
  - `Magnum`：`Cursor destroys panel!`——**游標（Cursor）**指定
- **Mode chip**：生效時 Navi 自行移動攻擊（見 1.2），不需逐下點擊。

**來源未記載**：Buster 連射間隔、傷害值、按鍵配置全表、鎖定／預判機制。

### 1.4 HP 與傷害

**來源**：`mmbn45_chips.json` → `data.markdown`（Damage 欄、Recovery／Barrier chip 效果）。

- 每張 attack chip 有 **Damage 值**（見第 5 節全表）；有明確數值者範圍：Standard **10–300**、Mega **10–250**、Giga **50–260**；另有 `???`／`-` 者（見 5.1）。
- **回復 HP chip**（效果原文 `Recovers NHp`）：Recovery 10／30／50／80／120／150／200／300。
- **Barrier 吸收傷害**：`Barrier` 無效化 **10 HP** 傷害；`Barrier 100` 無效化 **100 HP**；`Barrier 200` 無效化 **200 HP**。
- **`Dream Aura`（Mega）**：`Repels all attck under 200`——彈開 **200 以下**攻擊。
- **`Life Synchro`**：`Makes enemy's HP same`——令敵方 HP 變成相同。
- **`Muramasa Blade`（Mega, EvilChip）**：`Power = HP lost`——威力＝已損失 HP。
- **`Black Weapon`（Mega）**：`Power up Buster w/ own HP`——用自身 HP 強化 Buster。

**來源未記載**：各 Navi 基本 HP 上限、屬性相克倍率、防禦力／減傷公式、`???` 欄 chip 嘅實際數值。

---

## 2. Battle Chip 系統

### 2.1 Chip 分類

**來源**：`mmbn45_chips.json` → `data.markdown` → 頁面三級標題。

| 級別 | 標題 key 位置 | 張數 | ID 格式 |
| --- | --- | --- | --- |
| Standard Chips | `data.markdown` → `## Standard Chips` | **190** | 001–190 |
| Mega Chips | `data.markdown` → `## Mega Chips` | **85** | 1–85 |
| Giga Chips | `data.markdown` → `## Giga Chips` | **11** | 1–11 |
| **合計** | | **286** | |

- **Mode chip**（Sword Mode、Hougan Mode、Cannon Mode 等）係《Real Operation》**獨有**（Notes 段）。
- Mode chip 效果：Navi 自行喺場上移動並持續攻擊一段時間，彈藥看似無限（Notes 段原文）。
- EvilChip 標記（效果原文自帶 `EvilChip!`）：Mega 嘅 Muramasa Blade、Poison Anubis、Element Dark、Black Wing；Giga 嘅 Bug Charge、Curse of Bug。

### 2.2 手牌／Custom Gauge 機制

**來源**：`mmbn45_chips.json` → `data.markdown` chip 效果欄（出現 `CustGauge`／`Cust Gauge` 者）。

兩檔**冇手牌張數、抽牌、重抽規則**嘅記載（**來源未記載**）。可以坐實嘅只有 Custom Gauge 相關 chip：

| Chip | 級別 | 效果原文 | 含義 |
| --- | --- | --- | --- |
| Heavy Gauge | Standard 127 | `CustGauge Temporary slow-down` | Custom Gauge 暫時減慢 |
| Quick Gauge | Standard 128 | `CustGauge Temporary speed-up` | Custom Gauge 暫時加快 |
| Full Custom | Mega 9 | `CustGauge instantly refills` | Custom Gauge 即時補滿 |
| Custom Sword | Standard 059 | `Cust Gauge = Atk Str` | 攻擊力＝Custom Gauge（Damage 欄為 `???`） |

### 2.3 Chip 代碼分類

**來源**：`mmbn45_chips.json` → `data.markdown` → 三級 chip 表格欄位。

兩檔嘅 chip 表欄位只有 `# / Image / Name / Damage / Description`，**冇 chip 代碼（字母 code）欄**。

> **來源未記載**：A–S 等代碼分類、每張 chip 嘅代碼歸屬。本節無法由指定兩檔整理。

### 2.4 裝備／發射規則

**來源**：`mmbn45_main.json` → `data.markdown`（Gameplay、Release Notes）＋ `mmbn45_chips.json` → `data.markdown`（Notes 段）。

- **Mode chip 發射規則**（Notes 段）：生效後 Navi 自行喺場上移動，並以「看似無限彈藥」持續攻擊一段時間。
- **Battle Chip Gate**：插入實體玩具 Battle Chip 即可在遊戲中使用；插入 **Navi Data Battle Chip** 可解鎖對應 Navi（兩種解鎖途徑之一，見第 3 節）。
- **同梱版**（Release Notes）：Battle Chip Gate Pack Edition 附 Blues 版 Gate ＋ 5 張 chip：StarMan（Navi Data Chip）、Marking、Roll Arrow 1、Guts Punch 1、Z-Saber。
- **連線**：可同《Rockman EXE 4》玩家或其他《Real Operation》玩家對戰。

**來源未記載**：裝備欄數量、每場可用次數限制、chip 使用冷卻、「揀 chip → 發射」流程細節。

### 2.5 同代碼組合（Program Advance 等）

**來源**：`mmbn45_main.json` → `data.markdown` 僅喺頁尾 Related Pages 出現 `Program Advance` 連結字樣；`mmbn45_chips.json` → `data.markdown` 無任何組合規則。

> **來源未記載**：同 code 連發規則、PA 觸發條件、組合清單。本節無法由指定兩檔整理。

---

## 3. 錦標賽流程

**來源**：`mmbn45_main.json` → `data.markdown` → `Gameplay` 段、`Playable NetNavis → Unlockable` 段。

### 3.1 推進方式

- 玩家「engage in various tournaments」（參加各種錦標賽）——總綱一句，**冇賽程表、勝場數、晉級條件記載**（**來源未記載**）。
- **官方錦標賽解鎖流程**（Unlockable 段原文）：
  1. 完成 **ShadeMan 任務**；
  2. 以**星期幾（weekday）**去揀「開咗道門嘅嗰個 Navi」；
  3. 同佢講嘢 → 可進入 **official tournament**；
  4. 呢個係取得 9 個 Unlockable Navi 嘅**兩個方法之一**。

### 3.2 另一條解鎖路徑

- 將對應嘅 **Navi Data Battle Chip** 插入 **Battle Chip Gate** → 直接取得對應 Navi（Unlockable 段原文：`The other way is to insert the appropriate Navi Data Battle Chip into the Battle Chip Gate`）。
- Battle Chip Gate 專屬嘅 8 個 Navi：只能插 Navi Data Chip，**或者打贏 Forte**（`or by defeating Forte`）。

### 3.3 對手排列

> **來源未記載**：對手分組、種子、對戰表（bracket）、對手順序、難度曲線。兩檔均無錦標賽結構資料。

---

## 4. 21 個可操作 NetNavi（能力分類 ＋ 解鎖條件）

**來源**：`mmbn45_main.json` → `data.markdown` → `Playable NetNavis` 三個小節（`### Standard`、`### Unlockable`、`### Unlockable with Battle Chip Gate`）。

### 4.1 起手 4 個（Standard：`available at the start of the game`）

| # | NetNavi | 攻擊（Attacks） | 能力（Ability） |
| --- | --- | --- | --- |
| 1 | Rockman | Rock Buster, Charge Shot, Shield | None |
| 2 | Roll | Buster, Roll Arrow, Barrier | Float and First Barrier. |
| 3 | GutsMan | Buster, Guts Machine Gun, Guts Hammer | Can break boulders. |
| 4 | NumberMan | Dice Bomb, Buster, Shield | Can open ? doors. |

### 4.2 解鎖 9 個（Unlockable）

**解鎖條件（二選一）**：① 完成 ShadeMan 任務後，weekday 去搵開門 Navi 談話 → 進入 official tournament；② 插入對應 Navi Data Battle Chip 入 Battle Chip Gate。

| # | NetNavi | 攻擊（Attacks） | 能力（Ability） |
| --- | --- | --- | --- |
| 1 | FireMan | Fire Arm, Buster, Shield | Can remove tree stumps and flame towers. |
| 2 | AquaMan | Aqua Hose, Buster, Shield | Doesn't slip on ice panels. |
| 3 | WindMan | Buster, Vacuum, Wind | Can remove tornadoes. |
| 4 | WoodMan | Seed Gun, Death Forest, Buster | Can remove tree stumps and moves by jumping. |
| 5 | MetalMan | Metal Fist, Break Buster, Metal Blade | Can break boulders, Super Armor, Float, and Buster obtain break. |
| 6 | JunkMan | Poltergeist, Buster, Junk Press | Will summon junk blocks, talks differently. |
| 7 | SearchMan | Scope Gun, Buster, Shield | None. |
| 8 | Blues | Long Sword, Buster, Shield | Can open ? doors. |
| 9 | ThunderMan | Thunder Bolt, Buster, Shield | Can open electricity-covered doors. Has a cloud that will paralyze. |

### 4.3 Battle Chip Gate 專屬 8 個（`Unlockable with Battle Chip Gate`）

**解鎖條件**：插入對應 Navi Data Battle Chip 入 Battle Chip Gate；（Forte 一條註明亦可透過**打贏 Forte** 取得）。

| # | NetNavi | 攻擊（Attacks） | 能力（Ability） |
| --- | --- | --- | --- |
| 1 | IceMan | Freeze Bomb, Buster, Shield | Can not slip on ice panels, can remove flame towers. |
| 2 | ElecMan | Thunderball, Buster, Shield | Can open electric-covered doors. |
| 3 | ShadowMan | Buster, Invisible, Shuriken | Can open ? doors. |
| 4 | KnightMan | Buster, Kingdom Crusher, Royal Wrecking Ball | Can remove boulders and moves by jumping. |
| 5 | StarMan | Sparkling Meteor, Buster, Shield | Float. |
| 6 | PlantMan | Plant Weed, Buster, Shield | Can remove tree stumps. |
| 7 | NapalmMan | Buster, Fire Bomb, Napalm Bomb | Can remove tree stumps and flame towers. |
| 8 | Forte | Buster, Shooting Buster, Darkness Overload | Can remove tornadoes. |

### 4.4 能力（Ability）分類總表

**來源**：`mmbn45_main.json` → `data.markdown` → 各 Navi `Ability` 欄原文歸納。

| 能力類別 | Ability 原文關鍵 | NetNavi |
| --- | --- | --- |
| 破壞巨石 | `Can break boulders` / `Can remove boulders` | GutsMan、MetalMan、KnightMan |
| 移除樹樁 | `Can remove tree stumps` | FireMan、WoodMan、PlantMan、NapalmMan |
| 移除火焰塔 | `flame towers` | FireMan、IceMan、NapalmMan |
| 移除龍捲風 | `Can remove tornadoes` | WindMan、Forte |
| 冰面唔打滑 | `slip on ice panels`（否定） | AquaMan、IceMan |
| 跳躍移動 | `moves by jumping` | WoodMan、KnightMan |
| 浮空 | `Float` | Roll、MetalMan、StarMan |
| 開 ? 門 | `Can open ? doors` | NumberMan、Blues、ShadowMan |
| 開電門 | `electricity-covered doors` / `electric-covered doors` | ThunderMan、ElecMan |
| Super Armor | `Super Armor` | MetalMan |
| First Barrier | `First Barrier` | Roll |
| 麻痺雲 | `Has a cloud that will paralyze` | ThunderMan |
| 召喚垃圾塊／講嘢方式不同 | `Will summon junk blocks, talks differently` | JunkMan |
| Buster 獲取破壞 | `Buster obtain break` | MetalMan |
| 無特殊能力 | `Ability: None` | Rockman、SearchMan |

**Attacks 欄整理**（來源同上）：全部 21 個 Navi 嘅 Attacks／Ability 全文見 4.1–4.3 三表。

---

## 5. 數值總表（傷害／HP／次數限制）

**來源**：`mmbn45_chips.json` → `data.markdown` → 三級 chip 表 `Damage` 欄 ＋ 效果欄；`mmbn45_main.json` → `data.markdown` 無數值。

### 5.1 傷害數值統計

| 級別 | 張數 | 有明確數值 | 範圍（最低–最高） | `???` | `-`（非攻擊／無傷害欄） |
| --- | --- | --- | --- | --- | --- |
| Standard | 190 | 131 | 10–300 | 4 | 55 |
| Mega | 85 | 29 | 10–250 | 41 | 15 |
| Giga | 11 | 6 | 50–260 | 2 | 3 |

### 5.2 HP 相關數值

- **回復**：Recovery 10／30／50／80／120／150／200／300（Standard 109–116，效果原文 `Recovers NHp`）。
- **Barrier 無效化**：10 / 100 / 200 HP（Standard 135–137）。
- **Dream Aura 彈開門檻**：200 以下（Mega 10）。
- **攻擊強化 chip**：Attack+10（Std 148）、Navi+20（Std 149）、Color Point +10（Std 150）、Attack+30（Mega 12）、Double Point +20（Mega 13）、Fire Plus +40（Mega 81）、Thunder Plus +40（Mega 82）、Aqua Power ×2（Mega 83）、Wood Power ×2（Mega 84）。

### 5.3 次數／多段 hits（效果欄原文）

| 級別 | ID | Chip | 次數關鍵字 | 效果原文 |
| --- | --- | --- | --- | --- |
| Standard | 005 | Vulcan 1 | `3-shot` | 3-shot to pierce 1 panel! |
| Standard | 006 | Vulcan 2 | `5-shot` | 5-shot to pierce 1 panel! |
| Standard | 007 | Vulcan 3 | `7-shot` | 7-shot to pierce 1 panel! |
| Standard | 079 | Moko Rush 1 | `3 Molokos` | 3 Molokos charge the enemy |
| Standard | 080 | Moko Rush 2 | `3 Molokos` | 3 Molokos charge the enemy |
| Standard | 081 | Moko Rush 3 | `3 Molokos` | 3 Molokos charge the enemy |
| Standard | 163 | Meteor Rain 1 | `5 Meteors` | Fires 5 Meteors at enemy |
| Standard | 164 | Meteor Rain 2 | `5 Meteors` | Fires 5 Meteors at enemy |
| Standard | 165 | Meteor Rain 3 | `5 Meteors` | Fires 5 Meteors at enemy |
| Standard | 169 | Hayabusa Giri 1 | `Cut twice` | Cut twice once wide once long |
| Standard | 170 | Hayabusa Giri 2 | `Cut twice` | Cut twice once wide once long |
| Standard | 171 | Hayabusa Giri 3 | `Cut twice` | Cut twice once wide once long |
| Standard | 172 | Number Ball 1 | `3-shot` | 3-shot ball atk reduce HP |
| Standard | 173 | Number Ball 2 | `4-shot` | 4-shot ball atk reduce HP |
| Standard | 174 | Number Ball 3 | `5-shot` | 5-shot ball atk reduce HP |
| Mega | 1 | Super Vulcan | `12-shot` | 12-shot vulcan cannon |
| Mega | 28 | SearchMan | `fire 5 shots` | Stop site and fire 5 shots |
| Mega | 29 | SearchMan SP | `fire 5 shots` | Stop site and fire 5 shots |
| Mega | 30 | SearchMan DS | `fire 5 shots` | Stop site and fire 5 shots |
| Mega | 40 | NumberMan | `Bomb 3 ahead` | Bomb 3 ahead! Hits 9sq |
| Mega | 41 | NumberMan SP | `Bomb 3 ahead` | Bomb 3 ahead! Hits 9sq |
| Mega | 42 | NumberMan DS | `Bomb 3 ahead` | Bomb 3 ahead! Hits 9sq |
| Mega | 80 | Z-Saber | `cuts 3 times` | Repliroid swrd cuts 3 times |
| Giga | 8 | Forte Another | `hits 4 times` | A ring that hits 4 times |

**來源未記載**：每場 chip 使用次數上限、手牌上限、Custom Gauge 每場填充次數。

---

## 6. Chip 全表（傷害＋效果）

**來源**：`mmbn45_chips.json` → `data.markdown` → `## Standard Chips` / `## Mega Chips` / `## Giga Chips` 三表逐行照錄。

#### 6.1 Standard Chips（001–190）

| # | 名稱（EN） | 名稱（日） | 傷害 | 效果（來源原文） |
| --- | --- | --- | --- | --- |
| 001 | Cannon | キャノン | 40 | Cannon to attack 1 enemy |
| 002 | Hi-Cannon | ハイキャノン | 80 | Cannon to attack 1 enemy |
| 003 | Mega Cannon | メガキャノン | 120 | Cannon to attack 1 enemy |
| 004 | Air Shoot | エアシュート | 20 | Knocks enemy back 1 |
| 005 | Vulcan 1 | バルカン１ | 10 | 3-shot to pierce 1 panel! |
| 006 | Vulcan 2 | バルカン２ | 10 | 5-shot to pierce 1 panel! |
| 007 | Vulcan 3 | バルカン３ | 10 | 7-shot to pierce 1 panel! |
| 008 | Spread Gun | スプレッドガン | 30 | Creates a large explosion |
| 009 | Heat Shot | ヒートショット | 40 | Explodes 1 square behind |
| 010 | Heat-V | ヒートブイ | 70 | Explodes 2 diag. squares |
| 011 | Heat Side | ヒートサイド | 100 | Explodes up, down on hit |
| 012 | Bubble Shot | バブルショット | 50 | Explodes 1 square behind |
| 013 | Bubble-V | バブルブイ | 80 | Explodes 2 diag. squares |
| 014 | Bubble Side | バブルサイド | 110 | Explodes up, down on hit |
| 015 | Thunder Ball 1 | サンダーボール１ | 40 | Paralyzing electric attack! |
| 016 | Thunder Ball 2 | サンダーボール２ | 60 | Paralyzing electric attack! |
| 017 | Thunder Ball 3 | サンダーボール３ | 80 | Paralyzing electric attack! |
| 018 | Wide Shot 1 | ワイドショット１ | 60 | Fires 3sq shotgun blast! |
| 019 | Wide Shot 2 | ワイドショット２ | 80 | Fires 3sq shotgun blast! |
| 020 | Wide Shot 3 | ワイドショット３ | 100 | Fires 3sq shotgun blast! |
| 021 | Flame Line 1 | フレイムライン１ | 70 | Firebeam 2sq ahead 3sq long! |
| 022 | Flame Line 2 | フレイムライン２ | 120 | Firebeam 2sq ahead 3sq long! |
| 023 | Flame Line 3 | フレイムライン３ | 170 | Firebeam 2sq ahead 3sq long! |
| 024 | Gun del Sol | ガンデルソル１ | - | Sunshine appear w/ Button |
| 025 | Gun del Sol 2 | ガンデルソル２ | - | Sunshine appear w/ Button |
| 026 | Gun del Sol 3 | ガンデルソル３ | - | Sunshine appear w/ Button |
| 027 | Blizzard | ブリザード | 100 | Snowstorm attack! Ice Panel |
| 028 | Heat Breath | ヒートブレス | 90 | Magma Firestorm attack! |
| 029 | Elec Shock | エレキショック | 80 | Cracker Electric blast |
| 030 | Woody Powder | ウッディパウダー | 100 | Changes panels to grass |
| 031 | Sand Ring | サンドリング | - | Opens a pitfall trap |
| 032 | Twin Fang 1 | ツインファング１ | 70 | Launch 2 fangs up and down |
| 033 | Twin Fang 2 | ツインファング２ | 100 | Launch 2 fangs up and down |
| 034 | Twin Fang 3 | ツインファング３ | 130 | Launch 2 fangs up and down |
| 035 | Element Flare | エレメントフレア | 100 | 3-sq atk<br>Powerful on magma! |
| 036 | Element Ice | エレメントアイス | 100 | 3-sq atk<br>Powerful on ice |
| 037 | Element Leaf | エレメントリーフ | 80 | 3-sq atk<br>Powerful on grass |
| 038 | Element Sand | エレメントサンド | 120 | 3-sq atk<br>Powerful on pitfall |
| 039 | Mag Bolt 1 | マグボルト１ | 90 | Shocks an enemy ahead |
| 040 | Mag Bolt 2 | マグボルト２ | 110 | Shocks an enemy ahead |
| 041 | Mag Bolt 3 | マグボルト３ | 130 | Shocks an enemy ahead |
| 042 | Tornado | トルネード | 20 | Creates 8 whirlwind ahead |
| 043 | Noise Storm | ノイズストーム | 20 | A static blast 2sq ahead |
| 044 | Mini Bomb | ミニボム | 50 | Throws a bomb 3 squares |
| 045 | Energy Bomb | エナジーボム | 40 | Throws bomb 3sq ahead |
| 046 | Mega Energy Bomb | メガエナジーボム | 60 | Throws bomb 3sq ahead |
| 047 | Hougan | ホウガン | 140 | Breaks 3rd panel ahead |
| 048 | Black Bomb | ブラックボム | 210 | Firebomb hits 3rd sq ahead! |
| 049 | Kanketsusen | カンケツセン | 200 | Geyser 3 squares forward |
| 050 | Bug Bomb | バグボム | - | Throws a bug-bomb 3sq ahead |
| 051 | Bound Note 1 | バウンドノート１ | 60 | Fires a sonic blast |
| 052 | Bound Note 2 | バウンドノート２ | 80 | Fires a sonic blast |
| 053 | Bound Note 3 | バウンドノート３ | 100 | Fires a sonic blast |
| 054 | Sword | ソード | 80 | Cuts enemy in front! Range: 1 |
| 055 | Wide Sword | ワイドソード | 80 | Cuts enemy in front! Range: 3 |
| 056 | Long Sword | ロングソード | 80 | Cuts enemy in front! Range: 2 |
| 057 | Wide Blade | ワイドブレード | 130 | Cuts enemy in front! Range: 3 |
| 058 | Long Blade | ロングブレード | 130 | Cuts enemy in front! Range: 2 |
| 059 | Custom Sword | カスタムソード | ??? | Cust Gauge = Atk Str |
| 060 | Variable Sword | バリアブルソード | 150 | A magical shifting sword |
| 061 | Iai Form | イアイフォーム | 240 | Cut while A Button is held! |
| 062 | Fuujin Racket | フウジンラケット | 100 | Blow enemy in front! Range: 3 |
| 063 | Air Hockey 1 | エアホッケー１ | 50 | Ricochet attack to right |
| 064 | Air Hockey 2 | エアホッケー２ | 60 | Ricochet attack to right |
| 065 | Air Hockey 3 | エアホッケー３ | 70 | Ricochet attack to right |
| 066 | Counter 1 | カウンター１ | 70 | Counter-attack to enemy |
| 067 | Counter 2 | カウンター２ | 110 | Counter-attack to enemy |
| 068 | Counter 3 | カウンター３ | 150 | Counter-attack to enemy |
| 069 | Boomerang 1 | ブーメラン１ | 60 | Boomerang encircles field |
| 070 | Boomerang 2 | ブーメラン２ | 80 | Boomerang encircles field |
| 071 | Boomerang 3 | ブーメラン３ | 100 | Boomerang encircles field |
| 072 | Side Bamboo 1 | サイドバンブー１ | 80 | Lance attack 3sq ahead |
| 073 | Side Bamboo 2 | サイドバンブー２ | 110 | Lance attack 3sq ahead |
| 074 | Side Bamboo 3 | サイドバンブー３ | 140 | Lance attack 3sq ahead |
| 075 | Bamboo Lance | バンブーランス | 130 | Lances through back line |
| 076 | White Web 1 | ホワイトウェブ１ | 40 | Stretches web over enemy area |
| 077 | White Web 2 | ホワイトウェブ２ | 40 | Stretches web on enemy area |
| 078 | White Web 3 | ホワイトウェブ３ | 40 | Stretches web under enemy area |
| 079 | Moko Rush 1 | モコラッシュ１ | 60 | 3 Molokos charge the enemy |
| 080 | Moko Rush 2 | モコラッシュ２ | 90 | 3 Molokos charge the enemy |
| 081 | Moko Rush 3 | モコラッシュ３ | 120 | 3 Molokos charge the enemy |
| 082 | Circle Gun 1 | サークルガン１ | 80 | Stop site w/ Button and attack |
| 083 | Circle Gun 2 | サークルガン２ | 100 | Stop site w/ Button and attack |
| 084 | Circle Gun 3 | サークルガン３ | 120 | Stop site w/ Button and attack |
| 085 | Come on Snake | カモンスネーク | 20 | Snake from hole in area |
| 086 | Magnum | マグナム | 130 | Cursor destroys panel! |
| 087 | Big Hammer 1 | ビッグハンマー１ | 160 | Hammr atk smashes in front! |
| 088 | Big Hammer 2 | ビッグハンマー２ | 220 | Hammr atk smashes in front! |
| 089 | Big Hammer 3 | ビッグハンマー３ | 280 | Hammr atk smashes in front! |
| 090 | Boy's Bomb 1 | ボーイズボム１ | 220 | Places BoyBom in your area |
| 091 | Boy's Bomb 2 | ボーイズボム２ | 250 | Places BoyBom in your area |
| 092 | Boy's Bomb 3 | ボーイズボム３ | 280 | Places BoyBom in your area |
| 093 | Count Bomb | カウントボム | 150 | An area-wide time bomb |
| 094 | Stealth Mine | ステルスマイン | 300 | Places a mine in enemy area |
| 095 | Stone Cube | ストーンキューブ | - | Places a rock cube in front |
| 096 | Toppuu | トップウ | - | WindBox blows at enemy area |
| 097 | Suikomi | スイコミ | - | VacuumFan pulls enemies |
| 098 | Ouenka | オウエンカ | - | Take no dmg for a while |
| 099 | Discord | ディスコード | - | Confuses enemies w/ music |
| 100 | Timpani | ティンパニー | - | Paralyzes enemies w/ music |
| 101 | Silence | サイレンス | - | MuteAnt to blind enemy |
| 102 | Waraningyou | ワラニンギョウ | - | Throws VDoll ahead |
| 103 | Met Guard 1 | メットガード１ | 50 | Repels enemy's attack |
| 104 | Met Guard 2 | メットガード２ | 80 | Repels enemy's attack |
| 105 | Met Guard 3 | メットガード３ | 110 | Repels enemy's attack |
| 106 | Crack Out | クラックアウト | - | Destroys 1 panel in front |
| 107 | Double Crack | ダブルクラック | - | Destroys 2 panels in front |
| 108 | Triple Crack | トリプルクラック | - | Destroys 3 panels in front |
| 109 | Recovery 10 | リカバリー１０ | - | Recovers 10HP |
| 110 | Recovery 30 | リカバリー３０ | - | Recovers 30HP |
| 111 | Recovery 50 | リカバリー５０ | - | Recovers 50HP |
| 112 | Recovery 80 | リカバリー８０ | - | Recovers 80HP |
| 113 | Recovery 120 | リカバリー１２０ | - | Recovers 120HP |
| 114 | Recovery 150 | リカバリー１５０ | - | Recovers 150HP |
| 115 | Recovery 200 | リカバリー２００ | - | Recovers 200HP |
| 116 | Recovery 300 | リカバリー３００ | - | Recovers 300HP |
| 117 | Repair | リペアー | - | Recovers HP of items |
| 118 | Panel Steal | パネルスチール | - | Steals 1 enemy square! |
| 119 | Area Steal | エリアスチール | - | Steals left edge from enemy |
| 120 | Steal Jelly | スチールゼリー | 120 | Gel attack steals a panel! |
| 121 | Steal Punish | スチールパニシュ | - | Retaliate stolen panels! |
| 122 | Steal Revenge | スチールリベンジ | - | Retaliate stolen panels! |
| 123 | Panel Return | パネルリターン | - | Fix your area's panels |
| 124 | Deathmatch 1 | デスマッチ１ | - | Cracks all panel on screen |
| 125 | Deathmatch 2 | デスマッチ２ | - | Breaks all empty panels |
| 126 | Deathmatch 3 | デスマッチ３ | - | Turns all panels to swamp |
| 127 | Heavy Gauge | ヘビーゲージ | - | CustGauge Temporary slow-down |
| 128 | Quick Gauge | クイックゲージ | - | CustGauge Temporary speed-up |
| 129 | Blind | ブラインド | - | Blinds enemy w/ light |
| 130 | Super Kitakaze | スーパーキタカゼ | - | Wind blows off aura, barriers |
| 131 | Holy Panel | ホーリーパネル | - | Creates a HolyPanl in front |
| 132 | Dark Hole | ダークホール | - | Appears Hole in front |
| 133 | Invisible | インビジブル | - | Invisible for a while |
| 134 | Yukashita | ユカシタ | - | Attacks frm under ground |
| 135 | Barrier | バリア | - | Nullifies 10 HP of damage |
| 136 | Barrier 100 | バリア１００ | - | Nullifies 100 HP of damage |
| 137 | Barrier 200 | バリア２００ | - | Nullifies 200 HP of damage |
| 138 | Kakigenkin | カキゲンキン | 200 | Fire atk damages you |
| 139 | Daikouzui | ダイコウズイ | 200 | Water atk damages you |
| 140 | Hiraishin | ヒライシン | 200 | Elec atk damages you |
| 141 | Mayoi no Mori | マヨイノモリ | 200 | Wood atk damages you |
| 142 | Kawarimi | カワリミ | 120 | Sets trap and throw stars |
| 143 | Shirahadori | シラハドリ | 100 | Retaliate for sword damage |
| 144 | Navi Scout | ナビスカウト | - | Takes the enemy's Navi away |
| 145 | Bad Medicine | バッドメディスン | - | Damages enemy in recovery |
| 146 | Copy Damage | コピーダメージ | - | Duplicate damage to 2nd enemy |
| 147 | Life Synchro | ライフシンクロ | - | Makes enemy's HP same |
| 148 | Attack+10 | アタック＋１０ | - | +10 for selected atk chip |
| 149 | Navi+20 | ナビ＋２０ | - | +20 for selected Navi chip |
| 150 | Color Point | カラーポイント | - | +10 for next chip attack |
| 151 | Roll Arrow 1 | ロールアロー１ | 50 | RollArrow destroys chips |
| 152 | Roll Arrow 2 | ロールアロー２ | 70 | RollArrow destroys chips |
| 153 | Roll Arrow 3 | ロールアロー３ | 90 | RollArrow destroys chips |
| 154 | Guts Punch 1 | ガッツパンチ１ | 100 | Launches GutPunch ahead |
| 155 | Guts Punch 2 | ガッツパンチ２ | 140 | Launches GutStrgt ahead |
| 156 | Guts Punch 3 | ガッツパンチ３ | 180 | Launches GutImpct ahead |
| 157 | Propeller Bomb 1 | プロペラボム１ | 120 | Rushing causes an explosion |
| 158 | Propeller Bomb 2 | プロペラボム２ | 160 | Rushing causes an explosion |
| 159 | Propeller Bomb 3 | プロペラボム３ | 200 | Rushing causes an explosion |
| 160 | Search Bomb 1 | サーチボム１ | 80 | Throws a bomb at the enemy |
| 161 | Search Bomb 2 | サーチボム２ | 110 | Throws a bomb at the enemy |
| 162 | Search Bomb 3 | サーチボム３ | 140 | Throws a bomb at the enemy |
| 163 | Meteor Rain 1 | メテオレイン１ | 50 | Fires 5 Meteors at enemy |
| 164 | Meteor Rain 2 | メテオレイン２ | 60 | Fires 5 Meteors at enemy |
| 165 | Meteor Rain 3 | メテオレイン３ | 70 | Fires 5 Meteors at enemy |
| 166 | Lightning 1 | ライトニング１ | 100 | Thunder strikes obstacles |
| 167 | Lightning 2 | ライトニング２ | 130 | Thunder strikes obstacles |
| 168 | Lightning 3 | ライトニング３ | 160 | Thunder strikes obstacles |
| 169 | Hayabusa Giri 1 | ハヤブサギリ１ | 80 | Cut twice once wide once long |
| 170 | Hayabusa Giri 2 | ハヤブサギリ２ | 90 | Cut twice once wide once long |
| 171 | Hayabusa Giri 3 | ハヤブサギリ３ | 100 | Cut twice once wide once long |
| 172 | Number Ball 1 | ナンバーボール１ | ??? | 3-shot ball atk reduce HP |
| 173 | Number Ball 2 | ナンバーボール２ | ??? | 4-shot ball atk reduce HP |
| 174 | Number Ball 3 | ナンバーボール３ | ??? | 5-shot ball atk reduce HP |
| 175 | Metal Gear 1 | メタルギア１ | 100 | Gear crushes enemy area |
| 176 | Metal Gear 2 | メタルギア２ | 130 | Gear crushes enemy area |
| 177 | Metal Gear 3 | メタルギア３ | 160 | Gear crushes enemy area |
| 178 | Panel Shoot 1 | パネルシュート１ | 100 | Lifts panel and throws it |
| 179 | Panel Shoot 2 | パネルシュート２ | 60 | Lifts panel and throws it |
| 180 | Panel Shoot 3 | パネルシュート３ | 80 | Lifts panel and throws it |
| 181 | Aqua Upper 1 | アクアアッパー１ | 110 | Raises AquaTowrs frm crack |
| 182 | Aqua Upper 2 | アクアアッパー２ | 140 | Raises AquaTowrs frm crack |
| 183 | Aqua Upper 3 | アクアアッパー３ | 170 | Raises AquaTowrs frm crack |
| 184 | Green Wood 1 | グリーンウッド１ | 120 | Raises WoodTowrs frm grass |
| 185 | Green Wood 2 | グリーンウッド２ | 140 | Raises WoodTowrs frm grass |
| 186 | Green Wood 3 | グリーンウッド３ | 160 | Raises WoodTowrs frm grass |
| 187 | Marking | マーキング | - | Chase the enemy and attack! |
| 188 | Cannon Mode | キャノンモード | - | Briefly fire many Cannons |
| 189 | Hougan Mode | ホウガンモード | - | Briefly thrw many CannBalls |
| 190 | Sword Mode | ソードモード | - | Briefly slsh many LongSwrds |

#### 6.2 Mega Chips（1–85）

| # | 名稱（EN） | 名稱（日） | 傷害 | 效果（來源原文） |
| --- | --- | --- | --- | --- |
| 1 | Super Vulcan | スーパーバルカン | 10 | 12-shot vulcan cannon |
| 2 | Neo Variable | ネオバリアブル | 240 | A magical shifting sword |
| 3 | Ryuusei Gun | リュウセイグン | 40 | Drop many meteor on enmy area |
| 4 | God Hammer | ゴッドハンマー | 250 | Places a stone statue |
| 5 | Ojizou-san | オジゾウサン | 200 | Statue retaliate when hit |
| 6 | Jealousy | ジェラシー | 80 | More chip mean more damage |
| 7 | Bug Chain | バグチェーン | - | Fires bugs into enmy area |
| 8 | Bug Fix | バグシュウセイ | - | Repairs & removes bugs |
| 9 | Full Custom | フルカスタム | - | CustGauge instantly refills |
| 10 | Dream Aura | ドリームオーラ | - | Repels all attck under 200 |
| 11 | Sanctuary | サンクチュアリ | - | Chng all own panel to holy |
| 12 | Attack+30 | アタック＋３０ | - | +30 for selected atk chip |
| 13 | Double Point | ダブルポイント | - | +20 for next chip attack |
| 14 | Muramasa Blade | ムラマサブレード | ??? | EvilChip! Power = HP lost |
| 15 | Poison Anubis | ポイズンアヌビス | - | EvilChip! Anubis poisons |
| 16 | Element Dark | エレメントダーク | 220 | EvilChip! Powerful ovr swamp |
| 17 | Black Wing | ブラックウイング | 20 | EvilChip! Wings descend |
| 18 | Dark Line | ダークライン | - | Turns all rows into Holes |
| 19 | Roll | ロール | 20 | Attcks an enmy, then heals you |
| 20 | Roll SP | ロールＳＰ | ??? | Attcks an enmy, then heals you |
| 21 | Roll DS | ロールＤＳ | ??? | Attcks an enmy, then heals you |
| 22 | GutsMan | ガッツマン | 80 | GutsHammr destroys enmy area |
| 23 | GutsMan SP | ガッツマンＳＰ | ??? | GutsHammr destroys enmy area |
| 24 | GutsMan DS | ガッツマンＤＳ | ??? | GutsHammr destroys enmy area |
| 25 | WindMan | ウインドマン | 40 | Whirlwind that spin acrss 3sq |
| 26 | WindMan SP | ウインドマンＳＰ | ??? | Whirlwind that spin acrss 3sq |
| 27 | WindMan DS | ウインドマンＤＳ | ??? | Whirlwind that spin acrss 3sq |
| 28 | SearchMan | サーチマン | 20 | Stop site and fire 5 shots |
| 29 | SearchMan SP | サーチマンＳＰ | ??? | Stop site and fire 5 shots |
| 30 | SearchMan DS | サーチマンＤＳ | ??? | Stop site and fire 5 shots |
| 31 | FireMan | ファイアマン | 100 | Fire burn to front side |
| 32 | FireMan SP | ファイアマンＳＰ | ??? | Fire burn to front side |
| 33 | FireMan DS | ファイアマンＤＳ | ??? | Fire burn to front side |
| 34 | ThunderMan | サンダーマン | 90 | Lightning strikes 3sq ahead |
| 35 | ThunderMan SP | サンダーマンＳＰ | ??? | Lightning strikes 3sq ahead |
| 36 | ThunderMan DS | サンダーマンＤＳ | ??? | Lightning strikes 3sq ahead |
| 37 | Blues | ブルース | 100 | Rush up to enemy and slice |
| 38 | Blues SP | ブルースＳＰ | ??? | Rush up to enemy and slice |
| 39 | Blues DS | ブルースＤＳ | ??? | Rush up to enemy and slice |
| 40 | NumberMan | ナンバーマン | 30 | Bomb 3 ahead! Hits 9sq |
| 41 | NumberMan SP | ナンバーマンＳＰ | ??? | Bomb 3 ahead! Hits 9sq |
| 42 | NumberMan DS | ナンバーマンＤＳ | ??? | Bomb 3 ahead! Hits 9sq |
| 43 | MetalMan | メタルマン | 160 | Iron fist crushes 1sq ahead |
| 44 | MetalMan SP | メタルマンＳＰ | ??? | Iron fist crushes 1sq ahead |
| 45 | MetalMan DS | メタルマンＤＳ | ??? | Iron fist crushes 1sq ahead |
| 46 | JunkMan | ジャンクマン | 100 | Throw any objects on field |
| 47 | JunkMan SP | ジャンクマンＳＰ | ??? | Throw any objects on field |
| 48 | JunkMan DS | ジャンクマンＤＳ | ??? | Throw any objects on field |
| 49 | AquaMan | アクアマン | 70 | Water Gun sprays 2sq ahead |
| 50 | AquaMan SP | アクアマンＳＰ | ??? | Water Gun sprays 2sq ahead |
| 51 | AquaMan DS | アクアマンＤＳ | ??? | Water Gun sprays 2sq ahead |
| 52 | WoodMan | ウッドマン | 130 | WoodTowr pierce to enmy area |
| 53 | WoodMan SP | ウッドマンＳＰ | ??? | WoodTowr pierce to enmy area |
| 54 | WoodMan DS | ウッドマンＤＳ | ??? | WoodTowr pierce to enmy area |
| 55 | TopMan | タップマン | 20 | Attck hit 3 panels ahead |
| 56 | TopMan SP | タップマンＳＰ | ??? | Attck hit 3 panels ahead |
| 57 | TopMan DS | タップマンＤＳ | ??? | Attck hit 3 panels ahead |
| 58 | ColdMan | コールドマン | 100 | Ices over all and slides! |
| 59 | ColdMan SP | コールドマンＳＰ | ??? | Ices over all and slides! |
| 60 | ColdMan DS | コールドマンＤＳ | ??? | Ices over all and slides! |
| 61 | SparkMan | スパークマン | 70 | SparkWave blinds enemy! |
| 62 | SparkMan SP | スパークマンＳＰ | ??? | SparkWave blinds enemy! |
| 63 | SparkMan DS | スパークマンＤＳ | ??? | SparkWave blinds enemy! |
| 64 | ShadeMan | シェードマン | 120 | CrshNoise attck all direction |
| 65 | ShadeMan SP | シェードマンＳＰ | ??? | CrshNoise attck all direction |
| 66 | ShadeMan DS | シェードマンＤＳ | ??? | CrshNoise attck all direction |
| 67 | BurnerMan | バーナーマン | 60 | 3-direct burnr fry 2 ahead! |
| 68 | BurnerMan SP | バーナーマンＳＰ | ??? | 3-direct burnr fry 2 ahead! |
| 69 | BurnerMan DS | バーナーマンＤＳ | ??? | 3-direct burnr fry 2 ahead! |
| 70 | LaserMan | レーザーマン | 100 | A laser pierces 1 thru! |
| 71 | LaserMan SP | レーザーマンＳＰ | ??? | A laser pierces 1 thru! |
| 72 | LaserMan DS | レーザーマンＤＳ | ??? | A laser pierces 1 thru! |
| 73 | KendoMan | ケンドーマン | 70 | Attck hit an enemy in front |
| 74 | KendoMan SP | ケンドーマンＳＰ | ??? | Attck hit an enemy in front |
| 75 | KendoMan DS | ケンドーマンＤＳ | ??? | Attck hit an enemy in front |
| 76 | VideoMan | ビデオマン | 25 | Attack tape slam 2.5 in |
| 77 | VideoMan SP | ビデオマンＳＰ | ??? | Attack tape slam 2.5 in |
| 78 | VideoMan DS | ビデオマンＤＳ | ??? | Attack tape slam 2.5 in |
| 79 | Gun del Sol EX | ガンデルソルＥＸ | - | Fires a spread sunbeam |
| 80 | Z-Saber | Ｚセイバー | 100 | Repliroid swrd cuts 3 times |
| 81 | Fire Plus | ファイアプラス | - | Temporary Fire chip dmg +40 |
| 82 | Thunder Plus | サンダープラス | - | Temporary Elec chip dmg +40 |
| 83 | Aqua Power | アクアパワー | - | Temporary Aqua chip dmg x2! |
| 84 | Wood Power | ウッドパワー | - | Temporary Wood chip dmg x2! |
| 85 | Black Weapon | ブラックウェポン | - | Power up Buster w/ own HP |

#### 6.3 Giga Chips（1–11）

| # | 名稱（EN） | 名稱（日） | 傷害 | 效果（來源原文） |
| --- | --- | --- | --- | --- |
| 1 | Meteo Red Sun | メテオレッドサン | ??? | A RedSun bombards 3 ahead |
| 2 | Holy Dream | ホーリードリーム | 50 | Holy shot sucks in HolyPanl! |
| 3 | Forte | フォルテ | 60 | Buster rake half enmy area |
| 4 | Bug Charge | バグチャージ | 80 | EvilChip! Gets powr with turn |
| 5 | Black Barrier | ブラックバリア | - | A dark barrier regenerate |
| 6 | Blue Moon Ray | ブルームーンレイ | ??? | Blue moon drains 3 ahead |
| 7 | Signal Red | シグナルレッド | - | Enmy chip is no use while red |
| 8 | Forte Another | フォルテアナザー | 160 | A ring that hits 4 times |
| 9 | Curse of Bug | カースオブバグ | - | EvilChip! Make enmy buggy! |
| 10 | Delta Ray Edge | デルタレイエッジ | 260 | A Button power up by 3 swrd |
| 11 | Final Gun | ファイナルガン | 50 | Charge up ultimate attack! |

---

## 附錄：來源對照索引

| 本文章節 | 來源 json | json key 路徑 | 頁面內位置 |
| --- | --- | --- | --- |
| 0 遊戲概述 | mmbn45_main.json | `data.markdown` | 導言、Gameplay、Development |
| 1.1 戰場地格 | 兩檔 | `data.markdown` | main Gameplay；chips 各 chip Description |
| 1.2 移動規則 | 兩檔 | `data.markdown` | main Navi Ability；chips Notes |
| 1.3 攻擊點擊方式 | 兩檔 | `data.markdown` | main Navi Attacks；chips Description |
| 1.4 HP 與傷害 | mmbn45_chips.json | `data.markdown` | Damage 欄、Recovery/Barrier 描述 |
| 2.1 Chip 分類 | mmbn45_chips.json | `data.markdown` | `## Standard/Mega/Giga Chips` |
| 2.2 手牌／Custom Gauge | mmbn45_chips.json | `data.markdown` | Heavy/Quick Gauge、Full Custom、Custom Sword |
| 2.3 Chip 代碼分類 | — | — | 兩檔均無 code 欄（未記載） |
| 2.4 裝備／發射規則 | 兩檔 | `data.markdown` | main Gameplay/Release Notes；chips Notes |
| 2.5 同代碼組合 | — | — | 兩檔均無（未記載） |
| 3 錦標賽流程 | mmbn45_main.json | `data.markdown` | Gameplay、Unlockable 段 |
| 3.3 對手排列 | — | — | 兩檔均無（未記載） |
| 4 NetNavi 一覽 | mmbn45_main.json | `data.markdown` | `### Standard/Unlockable/Unlockable with Battle Chip Gate` |
| 5 數值總表 | mmbn45_chips.json | `data.markdown` | Damage 欄＋Description |
| 6 Chip 全表 | mmbn45_chips.json | `data.markdown` | 三級 chip 表 |

*本規格書由指定兩檔 JSON 自動解析生成；所有「來源未記載」項均因兩檔缺乏對應資料，未由外部補完。*
