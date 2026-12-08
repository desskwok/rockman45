# 挑刺報告 #3 — 拆檔工具鏈（build.py + src/manifest + 驗證次序）

日期：2026-12-06　方法：讀碼 + **隔離目錄實跑**（複製 build.py + src/ 去 `%LOCALAPPDATA%/Temp/critic3_split*`，全程冇寫過 prototype/ 內任何檔）
獨立重產結果：`bytes=202714 crlf=4100 bom=True sha256=bf8339c28b…0582e`、`cmp` → IDENTICAL、`--check` EXIT=0。**D0 本身係真嘅**，以下問題唔關 D0 真假，關「之後仲有冇 gate」。

---

## 問題清單（3 high / 3 med / 4 low）

### C3-01　HIGH　build 先寫檔、後驗 sha：壞 build 會覆蓋 dist，之後才 exit 1
- 位置：`build.py:112-118`（寫檔 114-115，驗 sha 117-118）；無 `.rej`、無原子 rename、無 fsync。
- 觸發：任何**長度不變**嘅 src 內容改動（改數值、改字串、swap 字元）→ 長度檢查全過 → 錯檔照寫入 `build/index.html` → 之後才 `d0_match=False` / `EXIT=1`。
- 重現（實跑）：隔離目錄改 `src/game.js` 內 `PLAYER_MAX = 1000` → `9999`（同長度），
  `python build.py` → 印 `sha256=dd04f22d…`、`d0_match=False`、`EXIT=1`，
  但 `soft build/index.html` 已被換成 `dd04f22d…`（`cmp` → `T1_OUTPUT_CORRUPTED_WRITTEN`）。
- 後果：只要流程係「跑 build；exit code 冇睇／用 `|| true`／下一步照跑」，腐敗產物就留喺 dist，仲可以被 deploy/預覽取用。金魚審第 9 條（唔准覆蓋舊 dist、留 .rej）**未落實**。
- 建議：先算 sha，`sha != orig` 即刻 raise，唔寫檔；或寫 `build/index.html.tmp` 再 `os.replace`。

### C3-02　HIGH　安全網永遠讀唔到 build 產出（D1 今日只係「邏輯等價」）
- 位置：全部 `ego/*.mjs` 都 `page.goto("http://localhost:8000/")`；server root 實測 = `prototype/`。
- 證據（實跑 curl）：`/src/manifest.json → 200`、`/_brief_split.md → 200`、`/build/index.html → 200`；即 root 係 `prototype/`，而**冇任何一支 mjs 用 `/build/` 路徑**，全 `ego/` 亦冇一個 `createHash`/sha 斷言。
- 現狀無害：`curl -s localhost:8000/ | sha256sum` = `bf8339c2…0582e` = `index.html` = `build/index.html`，所以今日測 A 等於測 B（`_split_report.json:130` 嘅論證成立，我獨立驗過）。
- 出事方式：下一輪改 `src/` → build 出 `build/index.html`（可能係錯）→ 冇人 copy 去 `index.html`（或 copy 漏）→ 5 支 check 照樣對舊 `index.html` 全綠。**「build 壞咗但安全網照綠」完全可能，而且係預設路徑。**
- 金魚審第 4 條已寫「呢個係最嚴重」，但本輪**冇修**（只係用文字等價去繞過）。
- 建議：server root 改指 `build/`（或 `python build.py && cp build/index.html index.html` 入同一條命令），並且每個 check log 印 `served_sha` 並斷言 == build sha。

### C3-03　HIGH　D0 錨點同被驗物放喺同一個可寫檔 → 第一次正常改動就自我認證
- 位置：`src/manifest.json:4`（`orig_sha256`）、`build.py:117-118`（唯一比對來源）。
- 觸發：改 `src/` 任何內容 → build `EXIT=1` → 開發者最自然嘅修法就係把 build 印出嘅 sha 抄入 `orig_sha256` → 之後永遠綠。而本目錄**唔係 git repo**（`_split_report.json:143`），冇 diff/歷史可補。
- 重現（實跑）：`PLAYER_MAX 1000→9999` 後，只改 `manifest.orig_sha256` → `python build.py` **EXIT=0**、`--check` **CHECK=0**，而輸出同真原檔 `DIFFERS_FROM_TRUE_ORIGINAL_BUT_GREEN`。
- 後果：D0 係一次性真理，呢個設計令佢**變成永續 gate 嘅假象**——同金魚審「最大方法論漏洞」同構。
- 建議：baseline sha 放**另一個唯讀檔**（`BASELINE.sha256`，內容改動要獨立 commit/明示），build 只准同 baseline 比；manifest 內只留結構（offset），唔留「正確答案」。

### C3-04　MED　`brace_check` 要求每段 depth==0，等於**禁止再拆 game.js**
- 位置：`build.py:90-92`；`src/manifest.json:44`（`game.js` 用 `brace_check:true`）。
- 事實：`src/game.js:1` = `(function () {`，`src/game.js:3151` = `})();`，全檔一個 IIFE（3150 行、151 個 `^  function`、15 個 `  // =====` 段標記）。
- 觸發：想把 game.js 沿段標記切成 8-10 個檔（同一 `<script>` 內 `b"".join` 仍然 byte 透明）→ 每段淨深度 = 0 以外嘅值（IIFE 內 depth 1）→ build 直接 `ERROR: 大括號不平衡 depth=1`。**工具把最想要嘅下一步定為犯規。**
- 後果：146KB / 3150 行嘅真正痛點原封不動；5 段（45KB CSS + 146KB JS）只是把兩坨嘢搬出嚟。
- 建議：manifest 每段加 `expect_start_depth` / `expect_end_depth`（IIFE 內切點 = 1/1），保留「唔准切穿 block」原意而唔封死再拆。

### C3-05　MED　build 冇任何語法／結構 gate（更新 baseline 後可以靜靜出壞嘢）
- 位置：`build.py:75-98` 全部檢查只有：每段長度、累計 offset、非頭段無 BOM、brace 淨值、總 bytes、sha（**只 print，唔 assert**）。
- 缺：`node --check src/game.js`（交貨報告有跑，但冇入 build.py）、`count(b"<style")==1`、`count(b"<script")==1`、backtick==0、`crlf==4100`、`endswith(b"</html>\r\n")` —— 金魚審 §3 建議嘅「三個免費 assert」一個都冇入。
- 觸發：改完 src 順手更新 baseline（見 C3-03）→ brace 剛好平衡嘅壞 JS／漏 `</script>` 都 build 綠。
- 建議：把上述 assert + `node --check` 寫入 build.py，失敗即 exit≠0 且唔寫檔。

### C3-06　MED　驗證次序冇可重放證據（D0 只存在於自述報告）
- 位置：`_split_report.json:45-55`、`150-159`（logs 清單無 build log）；`ego/` 實測冇 `_s_build.log`（`_s_build_audit.log` 係 audit_views 嘅產物）。
- 事實：`build/index.html` 與 `_s_chk-home.log` 都係 03:08（分鐘級，無法證先後）；冇任何 log 印過 `served_sha == build sha`。
- 後果：auditor 只可以信報告文字；「D0 先過先准繼續」係口號而唔係證據鏈。（我獨立重產補到 D0 真實性，但無補到次序。）
- 建議：`python build.py > ego/_s_build.log 2>&1`，D1 每支 log 首行印 served sha。

### C3-07　LOW　manifest 元數據自相矛盾，而 build 從不讀 → 會靜靜腐爛
- 位置：`src/manifest.json:10-13`（head：477B / 10 個 CRLF / `lines:10`）vs `:49-53`（tail：29B / 3 個 CRLF / `lines:4`，`start_line:4098` + 4 = 4102 > 全檔 4101）。
- 事實：`lines` / `start_line` / `bytes`（= `end-start` 嘅重複欄位）**冇一行 build.py 讀過**；brief 要求嘅「行偏移」實際只做裝飾。
- 觸發：任何一次人手改行數／分檔 → 數字飄，冇人知，仲會誤導下一個 reviewer。
- 建議：刪走重複欄位，或 build 時 assert `p["bytes"] == end-start` 並用 `\r\n` 數對 `start_line`。

### C3-08　LOW　無 `--out`，輸出寫死 `build/index.html`
- 位置：`build.py:22-23`；`--check` 只比對現存 OUT（`build.py:108-110`）。
- 觸發：CI／並行 build／隔離驗證都要成個目錄複製（本輪我就係咁做）；`--check` 亦分唔清「OUT 唔存在」同「OUT 走樣」，兩者都印 `相同=False`。
- 建議：加 `--out PATH`；`--check` 分開印 `missing` / `mismatch`。

### C3-09　LOW　錯誤路徑唔整齊
- 位置：`build.py:33-36`（`read_part` 缺檔 → 原生 `FileNotFoundError` traceback，唔係一行 `ERROR:`）；`build.py:108`（`open(OUT,"rb").read()` 未 close）。
- 觸發：manifest 打錯 path、src 檔被移走 → 出一大段 traceback 混住其他輸出；`-W error` 環境會多一個 ResourceWarning。

### C3-10　LOW　`brace_depth` 唔識 template literal（今天安全，將來 fail-silent 風險）
- 位置：`build.py:39-72`（docstring 自認「本檔 0 backtick」；`//` 判斷喺 quote 狀態**之後**，所以字串內 `://` 會被當註釋吞到行尾）。
- 今日實測無事：全檔 backtick=0；`game.js` 含 `://` 行 = 0；`style.css` 只有 1 行 `//`（第 708 行 data-URI，喺雙引號內，quote 狀態已跳過）。
- 觸發：將來有人加 template literal（內含 `{`/`}`）或未加引號嘅 `http://` → 深度算錯：多數會 fail-loud（build 停），但 `//` 吞行屬 fail-silent（漏數 `}`）。
- 建議：換 `esprima`/`acorn` tokenizer 階段先講，短期至少在 docstring 加「加 backtick 前必須改呢個函式」嘅硬警告。

---

## 查過而**冇問題**嘅範圍（正面確認）

1. **零生成字元真守住**：`build.py:33-36, 95` 全程 `rb`/`b"".join`，內容 bytes **從未 decode/encode**（唯一 `decode` 係 `load_manifest` 讀 JSON）；冇 header、冇分隔、冇尾換行補齊。獨立重產 `cmp` → IDENTICAL，`bom=True crlf=4100 bareLF=0`。
2. **段長度／累計 offset／總 bytes 三重抓 drift，方向正確**：LF 化（`143316 != 146466`）、`+1` byte（`45432 != 45431`）、缺檔、重排／插段全部即 ERROR。即「有人用錯 editor 儲存」會**即刻大叫**，唔會靜靜出貨。
3. **brace 淨值檢查有效**：把 `style.css` 尾 `}` 換成 `]`（同長度）→ `ERROR: … depth=1`。
4. **5 段切點本身完全正確**：head 尾 = `…<style>\r\n`、mid 首 = `</style>\r\n</head>…`、mid 尾 = `…\r\n\r\n<script>\r\n`、tail = `</script>\r\n</body>\r\n</html>\r\n`；全檔 `<style>`/`</style>`/`<script>`/`</script>` 各 1 個、`<!--` 0 個 —— 冇切穿 tag，冇加 banner 字元。
5. **BOM 規則**：只有 head `keep_bom:true`，其餘 4 段無 BOM（實測），輸出 `b[:3]==BOM`。
6. **原檔未被動**：`prototype/index.html` sha 仍 = `bf8339c2…0582e`，mtime 02:51 未變。
7. **順序由 offset 強制**：`start_byte == 累計 offset` 令 manifest 無法靜靜重排。

## 一句總結
搬位本身係乾淨、可信嘅（我獨立重產 byte-identical）；**問題全部喺「之後」**：gate 錨點同被驗物綁死（C3-03）、安全網根本冇讀 build 產出（C3-02）、build 壞都照覆蓋 dist（C3-01），再加 `brace_check` 封死再拆（C3-04）。修好 C3-01/02/03 三條，呢套工具鏈才由「一次性搬屋證明」變成「長期可用嘅源碼結構」。
