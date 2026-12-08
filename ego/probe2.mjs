
const task = await taskSpace("probe2-" + Date.now());
const page = task.page("p1");
const ev = (s) => page.evaluate("(" + s + ")()");
await page.goto("http://localhost:8000/");
await page.waitForLoadState("domcontentloaded");
console.log(JSON.stringify(await ev("() => ({hidden: document.hidden, vis: document.visibilityState, focus: document.hasFocus && document.hasFocus()})")));
