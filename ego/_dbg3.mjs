const task = await taskSpace("dbg3");
const page = task.page("p1");
await page.goto("http://localhost:8000/");
await page.waitForTimeout(1200);
const r = await page.evaluate(`(() => {
  const e = window.__errs || window.__t && window.__t.errs && window.__t.errs();
  return {
    errs: String(e),
    touchbar: !!document.getElementById('touchbar'),
    btns: Array.from(document.querySelectorAll('#touchbar button')).map(b=>b.textContent.trim()),
    bodyKids: Array.from(document.body.children).map(x=>x.id||x.className||x.tagName).slice(0,15),
    screen: Array.from(document.querySelectorAll('.screen,.pg')).filter(x=>getComputedStyle(x).display!=='none').map(x=>x.id||x.className).slice(0,6)
  };
})()`);
console.log(JSON.stringify(r,null,1));
process.exit(0);
