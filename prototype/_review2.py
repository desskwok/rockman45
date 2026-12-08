import json
from playwright.sync_api import sync_playwright
OUT={}
def put(k,v):
    OUT[k]=v; print("###",k,json.dumps(v,ensure_ascii=False)[:1500],flush=True)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_page(viewport={"width":1200,"height":900})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8123/index.html", wait_until="load")
    pg.wait_for_timeout(700)
    put("geo_home", pg.evaluate("""() => {
      const gw=document.getElementById('grid-wrap'), g=document.getElementById('grid');
      if(!g) return 'nogrid';
      const a=gw.getBoundingClientRect(), c=g.getBoundingClientRect();
      return {wrapL:Math.round(a.left),wrapW:Math.round(a.width),gridL:Math.round(c.left),gridW:Math.round(c.width),offsetX:Math.round(c.left-a.left),cell:getComputedStyle(g).getPropertyValue('--cell')};
    }"""))
    pg.click("#hv-battle"); pg.wait_for_timeout(900)
    put("geo_battle", pg.evaluate("""() => {
      const gw=document.getElementById('grid-wrap'), g=document.getElementById('grid');
      const a=gw.getBoundingClientRect(), c=g.getBoundingClientRect();
      return {wrapL:Math.round(a.left),wrapW:Math.round(a.width),gridL:Math.round(c.left),gridW:Math.round(c.width),offsetX:Math.round(c.left-a.left),offsetY:Math.round(c.top-a.top)};
    }"""))
    pg.keyboard.press("x"); pg.wait_for_timeout(120)
    put("proj_check", pg.evaluate("""() => {
      const gw=document.getElementById('grid-wrap');
      const gr=gw.getBoundingClientRect();
      const out=[];
      document.querySelectorAll('#grid-wrap .proj').forEach(el=>{
        const r=el.getBoundingClientRect();
        const cx=r.left+r.width/2-gr.left, cy=r.top+r.height/2-gr.top;
        // find nearest cell center
        let best=null,bd=1e9;
        document.querySelectorAll('#grid .cell').forEach(c=>{
          const cr=c.getBoundingClientRect();
          const x=cr.left+cr.width/2-gr.left, y=cr.top+cr.height/2-gr.top;
          const d=Math.hypot(cx-x,cy-y);
          if(d<bd){bd=d;best={x:+x.toFixed(1),y:+y.toFixed(1)};}
        });
        out.push({styleL:el.style.left,styleT:el.style.top,actual:[+cx.toFixed(1),+cy.toFixed(1)],nearestCell:best,dist:+bd.toFixed(2)});
      });
      return out;
    }"""))
    # fx numbers
    for i in range(6):
        pg.keyboard.press("x"); pg.wait_for_timeout(90)
    put("fx_check", pg.evaluate("""() => {
      const gw=document.getElementById('grid-wrap'), gr=gw.getBoundingClientRect();
      return [...document.querySelectorAll('#grid-wrap .fx')].slice(0,6).map(el=>{
        const r=el.getBoundingClientRect();
        const cx=r.left+r.width/2-gr.left, cy=r.top+r.height/2-gr.top;
        let best=null,bd=1e9;
        document.querySelectorAll('#grid .cell').forEach(c=>{
          const cr=c.getBoundingClientRect();
          const x=cr.left+cr.width/2-gr.left, y=cr.top+cr.height/2-gr.top;
          const d=Math.hypot(cx-x,cy-y);
          if(d<bd){bd=d;best=[+x.toFixed(1),+y.toFixed(1)];}
        });
        return {txt:el.textContent, styleL:el.style.left, styleT:el.style.top, nearest:best, dist:+bd.toFixed(2)};
      });
    }"""))
    put("errs", errs)
    b.close()
