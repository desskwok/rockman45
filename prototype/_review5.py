import json
from playwright.sync_api import sync_playwright
def put(k,v): print("###",k,json.dumps(v,ensure_ascii=False)[:1600],flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1200,"height":900})
    pg.goto("http://localhost:8123/index.html"); pg.wait_for_timeout(700)
    pg.click("#hv-battle"); pg.wait_for_timeout(800)
    put("state", pg.evaluate("""() => ({home:document.getElementById('homeview').className, tb:getComputedStyle(document.getElementById('touchbar')||document.body).display, grid:(()=>{const g=document.getElementById('grid'); const r=g.getBoundingClientRect(); return [Math.round(r.width),Math.round(r.height)];})()})"""))
    pg.keyboard.press("1"); pg.wait_for_timeout(80)
    for i in range(4):
        pg.keyboard.press("x"); pg.wait_for_timeout(120)
    put("proj", pg.evaluate("""() => {
      const gw=document.getElementById('grid-wrap'), gr=gw.getBoundingClientRect();
      return [...document.querySelectorAll('#grid-wrap .proj')].slice(0,5).map(el=>{
        const r=el.getBoundingClientRect();
        const cx=r.left+r.width/2-gr.left, cy=r.top+r.height/2-gr.top;
        let best=null,bd=1e9;
        document.querySelectorAll('#grid .cell').forEach(c=>{
          const cr=c.getBoundingClientRect();
          const x=cr.left+cr.width/2-gr.left, y=cr.top+cr.height/2-gr.top;
          const d=Math.abs(cx-x); if(d<bd){bd=d;best=[+x.toFixed(1),+y.toFixed(1)];}
        });
        return {cls:el.className, style:[el.style.left,el.style.top], actual:[+cx.toFixed(1),+cy.toFixed(1)], nearestCellCenterX:best&&best[0], dx:+(cx-(best?best[0]:0)).toFixed(1)};
      });
    }"""))
    put("gridOffset", pg.evaluate("""() => {const gw=document.getElementById('grid-wrap'), g=document.getElementById('grid'); const a=gw.getBoundingClientRect(), c=g.getBoundingClientRect(); return {offsetX:Math.round(c.left-a.left), wrapW:Math.round(a.width), gridW:Math.round(c.width)};}"""))
    for i in range(8):
        pg.keyboard.press("x"); pg.wait_for_timeout(140)
    put("fx", pg.evaluate("""() => {
      const gw=document.getElementById('grid-wrap'), gr=gw.getBoundingClientRect();
      return [...document.querySelectorAll('#grid-wrap .fx')].slice(0,6).map(el=>{
        const r=el.getBoundingClientRect();
        const cx=r.left+r.width/2-gr.left;
        let best=null,bd=1e9;
        document.querySelectorAll('#grid .cell').forEach(c=>{const cr=c.getBoundingClientRect(); const x=cr.left+cr.width/2-gr.left; const d=Math.abs(cx-x); if(d<bd){bd=d;best=+x.toFixed(1);}});
        return {txt:el.textContent.slice(0,5), styleLeft:el.style.left, nearest:+best, dx:+(cx-best).toFixed(1)};
      });
    }"""))
    b.close()
