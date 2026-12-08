// shots.mjs —— 截圖：主頁 + 組牌頁（for 視覺複評）
import fs from "node:fs";
const task = await taskSpace("shots-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
const shot = async (name) => {
  const r = await page.cdp("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync("C:/Users/kwoky/Temp/rockman45/design/v6_" + name + ".png", Buffer.from(r.data, "base64"));
};
await page.goto("http://localhost:8000/");
await page.waitForTimeout(1200);
await shot("home");
await ev("() => { document.getElementById('hv-deck').click(); }");
await page.waitForTimeout(600);
await shot("deck");
console.log("shots ok");
