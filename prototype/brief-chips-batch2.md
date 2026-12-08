# Brief v2 — 4 張 Chip（金魚審後修訂）

目標：加 4 張 chip——Wide Sword（距離式 |敵c−我c|∈{1,2} 且 |敵r−我r|≤1 即時斬 30 傷，唔飛彈）、Spread（spawnProj×3 行夾邊、同格去重、每發 15 傷，重用 cannon 彈道）、Homing（開牌快照 targetC/targetR、row 線性插值收斂、到敵列按 buster 判定，25 傷）、Barrier（player.shield bool；hurtPlayer 擋一擊＝log 沿用 hurtP 加 {blocked:true, dmg:0} hp 唔變、fx BARRIER、shield=false、restart 清、唔疊）。deck＝舊 4 種×5＋新 4 種×4＝36。架構：CHIP_DEFS[type].cells(ctx) 為唯一真相，render 預覽同 fireSelected 命中共用佢。

限制：唔改現有 4 張行為、唔改現有 log 欄位（Barrier 唔開新 event 名）；唔改 AI（距離式已免）；純 index.html 內 JS/CSS；touch 照舊；對賬測試前 clearLog＋裝 window.onerror。

唔做咩：chip code 連出、狀態異常、AI／gauge 改動、動畫升級（新卡用 fx／.pv／.boom 現成機制）。

成功點驗：用 __t.setHand 測試鉤子（唔靠 random 1.77% 抽牌）逐張出招——預覽格＝cells() 公式逐格 MATCH、log 事件齊（card／hurtE／hurtP blocked 等）、斬即時扣血、3 發各自判定、homing 收斂後命中、盾擋後 hp 唔變、零 pageerror。

唔收項（已記理由）：金魚建議「先交 1 melee＋1 Barrier 縮 scope」——唔收，主人已明確揀首批 4 張，且簡法（重用 cannon 分支／shield bool／快照插值）已將新機制壓到最低。
