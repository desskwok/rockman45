const task = await taskSpace("a-layer-probe-" + Date.now());
const page = task.page("p1");
await page.goto("http://localhost:8000/?v=probe" + Date.now());
await page.waitForTimeout(400);
const r = await page.evaluate("() => { var o = { hasT: !!window.__t, keys: window.__t ? Object.keys(window.__t).slice(0,20) : null }; try { o.cd = window.__t.chipDefs(); } catch(e){ o.err = String(e); } o.cdCount = o.cd && o.cd.count; o.newType = o.cd && typeof o.cd.newIds; o.newLen = o.cd && o.cd.newIds && o.cd.newIds.length; return o; }");
console.log(JSON.stringify(r, null, 1));
await task.finish({ keep: "all" });
