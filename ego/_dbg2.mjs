const task = await taskSpace("dbg");
const page = task.page("p1");
try { await page.goto("http://localhost:8000/prototype/"); console.log("goto ok"); } catch(e){ console.log("goto fail", e.message); }
await page.waitForTimeout(500);
try { console.log("title:", await page.title()); } catch(e){ console.log("title fail", e.message); }
try { console.log("u:", await page.evaluate("location.href")); } catch(e){ console.log("eval fail", e.message); }
process.exit(0);
