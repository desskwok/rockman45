# Brief v2（2026-12-06，金魚審後修訂）

目標：prototype/index.html 改成「固定頂欄 + 內容區」三層佈局——全站單一共享頂欄（System 框每頁常駐，唔係每頁複製一份）；其下一條短掣橫欄（世界地圖/組牌/商店/任務/比賽）同 System 框一齊釘死，掣縮短、原生 CSS overflow-x 可橫拉（唔准新 keyframes）；橫欄以下先係換頁內容區，只有內容區向下捲。
範圍：第一期只做 6 個 fixed view（home/deck/shop/tournament/opp/map）；battle（#app 流式，21-23 無 height/overflow）第二期另計。
限制：單檔 4056 行 BOM+CRLF，補丁式修改（搵段換段，每次 1-2 個 section，禁全檔重寫）；唔准加新依賴；搬離 #homeview 時 CSS scope 必須同步搬（驗 getComputedStyle('.hv-topbar').borderImageSource ≠ none）；複製 markup 唔准造成重複 id（#hv-map/#hv-deck 等 getElementById 一次性綁定會死）；z-index 層序保持 touchbar 99 < views 100-121 < toast 250 < grain 290 < pt-crt 300。
安全網（預期值允許同步更新，但改一條就要列一條）：run4 全套 + chk-home + chk-btn + visual-check + audit_views 全部跑；已知必變預期：chk-home #1_grid_2col（2欄→橫欄）、#2_btn_sizes（nav ≤44→新短掣尺寸）、#6_menu_firstscreen；visual-check #8 keyframes 上限 6 不得超越。
唔做咩：唔改遊戲邏輯/戰鬥數值/存檔；唔加新功能頁（只預留橫拉）；唔改字型/色票/切角設計語彙；battle 頁本期唔動；唔改 desktop/mobile 以外響應行為。
成功點驗：(1) 實測腳本：頂欄視窗座標捲動前後不變；內容區 scrollTop > 0 可捲；橫欄注入假掣（或收窄 viewport）後 scrollWidth > clientWidth 可向右捲；(2) 安全網全 pass，fail 者逐條分「值改變（附前後實測數字）」定「真破壞」。
