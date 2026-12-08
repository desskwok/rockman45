# 拆檔 brief v2（2026-12-06，已過金魚審 `_goldfish_split_review.md`，v1 三處基線錯已修正）

【目標】將 prototype/index.html 拆成源碼多檔 ＋ python build.py 合併出單檔；**D0 驗收＝build 輸出同現有 index.html sha256 byte-for-byte 相同**，證明純搬位零行為改變。

【檔案事實（實測，以此為準，v1 嘅 4084/14-14/兩段 style 全錯）】
- index.html = 4101 行、4100 個 CRLF、**尾有 \r\n**（唔係無）、202,714 bytes、UTF-8 BOM 只在開頭
- 內含**只有 1 段 `<style>`、1 段 `<script>`、0 個 backtick、0 個 HTML 註釋**
- 首要 sha（D0 基準）＝現檔 sha256，build 前先讀一次存落報告

【硬規格（金魚審重點，全部必守）】
1. **全部 binary I/O**（`open(..., 'rb'/'wb')`、`b"".join`）；text-mode 一讀一寫會由 202,714 變 198,614 bytes，違例
2. build.py **零生成字元**：唔准加 header/分隔註釋/尾換行，輸出=各段 bytes 原序 join
3. 切點用顯眼 banner（如 `<!-- ==== SPLIT:檔名 ==== -->` 由金魚建議 18 個 `=====`），切前 assert 該點大括號深度=1（JS）或 0（CSS）；banner 屬源碼本身（因輸出須 byte-identical，所以 banner 必須喺原檔已經存在 —— 若原檔冇 banner，改用「行數偏移 manifest」記錄切點，唔准喺原檔加任何字元）
4. 每個 src 檔**唔准帶 BOM**（BOM 只留喺主 html 開頭）；字節層切片，唔准 encode/decode 後重寫
5. git 若會動（autocrlf），拆檔後驗 `git diff --stat` 冇把 src 轉型；冇 git 就 skip

【驗收（次序固定，唔准調亂）】
- **D0**：`build.py` 輸出到 `build/index.html` → sha256 == 現有 index.html sha256（首行報告 2 個 sha 原文）→ **一致先准繼續**
- **D1**（sha 一致前提下，check 讀 localhost:8000 原檔＝讀 build 產出，等價成立，報告要寫明呢句邏輯）：
  - chk-home.mjs 15/15、chk-btn.mjs 4/4、visual-check.mjs 11/11、zz_fixedbar.mjs 8/8
  - **zz_railfit.mjs 3/4 且 exit 1 屬預期**（320px 已接受溢出）—— 禁 `set -e`、禁「以 exit code 判全綠」，一律 parse JSON 嘅 pass/total
  - audit_views.mjs + python build_audit.py → count=5、errors=[]
  - run4.py 冇 sys.exit（永綠）→ 只記 pass/total 輸出，唔准當 pass/fail 判準
- BOM/CRLF 終驗：輸出檔 `b[:3]==BOM`、CRLF 數=4100、行數=4101

【唔做咩】唔改 index.html 任何字元（拆檔=搬，輸出須 byte 一致）；唔改遊戲邏輯/數值/存檔/設計語彙；唔郁備份 index.html.bak-layout；唔加新依賴；security header 返工（本輪範圍外）。

【成功點驗】D0 sha 相同 + D1 數字逐項同基線一致 + BOM/CRLF 終驗，三樣齊先交貨；全部數字貼 log 原文，出錯照報。
