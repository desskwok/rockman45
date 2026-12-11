# 任務紙：影子人 A 影縫＋C 百鬼夜行＋分身鏡像 fix（Phase 1 收尾）（2026-12-11）

## 背景
Repo `C:\Users\kwoky\Temp\rockman45`（Windows，git-bash；Python=python）。影子人（shadow）三招設計：A 影縫・暗夜突刺（遁地＋定身）、B 百手裏劍（**已實裝** `spawnShadowClones`，L1938-1956 呼叫位）、C 百鬼夜行斬（全場暗影＋Z 字斬）。FX 三招效果已做好：`shadow_stitch`／`shadow_clone_barrage`／`hyakki_night_slash`（《戰鬥效果樣板間》架構，`.fxLayer`／`.spark`／`ring`／`shakeOnce`／`ep`，純 CSS）。主人已確認「見到 B」、投訴「分身未做鏡像反轉，面向唔啱」、要 A+C 補齊。

## 目標
1. **A 影縫・暗夜突刺**：影子人遁地（本體短暫消失/半透明入地 FX）→ 彈出玩家格鄰 → 對玩家定身（短暫 freeze，用現有 isStunned/stun 機制或同級）→ 傷害判定一擊；配 `shadow_stitch` FX。
2. **C 百鬼夜行斬**：全場暗影壓暗（全屏暗影層）→ Z 字路徑斬過玩家格（分段 hit 或單段大傷）→ 暗影散；配 `hyakki_night_slash` FX。
3. **分身鏡像 fix**：B 招分身（shadow clone）面向／sprite flip 同本體相反或跟玩家，現狀「面向唔啱」——按 characters.json `shadow.flip=-1` 基準修正（分身要面向玩家格）。
4. A/C 加入影子人 skill 池（照 B 嘅接駁方式、合理 cooldown／血量門檻，同 fireMs/moveMs 節奏夾好），唔好令影子人變太頻（放慢節奏剛生效，A+C 招間隔 ≥ 敵人 moveMs 數倍）。

## 驗證（全過先交）
- node --check、CRLF bareLF=0、build gate=OK＋--check three_way=True＋curl 200、accept 17/19 新紅 0（紅 5b/9 基線）。
- CDP probe：force 觸發 A（遁地→定身→傷害→FX 出現）、C（暗影層→Z 斬 hit→散）、B 分身 flip 方向正確（讀 transform 矩陣 sign）；A/C cooldown 到期先再出；零 error/console。
- 截圖 ≥2（A 定身瞬間、C 暗影全屏）。

## 唔准
- 唔郁 B 招邏輯（只修 flip／面向）；唔郁劍卡 AI、彈速 1.7、0.22 行動率、moveMs（A+C 節奏單 17:2x 剛交）。
- 唔准角色姿勢圖 asset（唔用 poses）；credential 值 [REDACTED]。

## 四固定檔＋state
- 寫檔範圍：`prototype/src/game.js`＋`style.css`（如需）＋build 產物；備份 `cp prototype/src/game.js prototype/src/game.js.bak-20261211-HHMM`。
- timeout：單次 terminal ≤300s；node probe ≤300s。
- script 落檔：probe 用 `ego/probe_shadow_ac.mjs`（新檔）。
- 插件頂層：唔郁 plugins/。
- state 段：寫 `C:\Users\kwoky\AppData\Local\hermes\delegation\state\shadow-ac-20261211.md`。
- 若接近迭代上限（45 步）→ 停手交簡短狀態，唔好死於總結。
