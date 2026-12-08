import json
from playwright.sync_api import sync_playwright
def put(k,v): print("###",k,json.dumps(v,ensure_ascii=False)[:1600],flush=True)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_page(viewport={"width":1200,"height":900})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8123/index.html", wait_until="load")
    pg.wait_for_timeout(600)
    pg.click("#hv-battle"); pg.wait_for_timeout(700)
    put("after_battle_click", pg.evaluate("""() => ({
      opp: document.getElementById('oppview').className,
      map: document.getElementById('mapview').className,
      home: document.getElementById('homeview').className,
      overlay: (document.getElementById('overlay')||{}).className
    })"""))
    # try select opp card
    try:
        pg.click("#ov-card, .ov-card")
        pg.wait_for_timeout(200)
    except Exception as e: put("selerr",str(e))
    try:
        pg.click("#ov-go")
        pg.wait_for_timeout(1200)
    except Exception as e: put("goerr",str(e))
    put("state", pg.evaluate("""() => ({
      home: document.getElementById('homeview').className,
      opp: document.getElementById('oppview').className,
      touchbar: [...document.querySelectorAll('[id*=touch],[class*=touch]')].map(e=>e.id||e.className),
      gridVisible: (()=>{const g=document.getElementById('grid'); if(!g) return null; const r=g.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height)};})()
    })"""))
    for i in range(5):
        pg.keyboard.press("x"); pg.wait_for_timeout(150)
    put("proj", pg.evaluate("""() => {
      const gw=document.getElementById('grid-wrap'), gr=gw.getBoundingClientRect();
      return [...document.querySelectorAll('#grid-wrap .proj, #grid-wrap .fx')].slice(0,8).map(el=>{
        const r=el.getBoundingClientRect();
        const cx=r.left+r.width/2-gr.left, cy=r.top+r.height/2-gr.top;
        let best=null,bd=1e9;
        document.querySelectorAll('#grid .cell').forEach(c=>{
          const cr=c.getBoundingClientRect();
          const x=cr.left+cr.width/2-gr.left, y=cr.top+cr.height/2-gr.top;
          const d=Math.hypot(cx-x,cy-y);
          if(d<bd){bd=d;best=[+x.toFixed(1),+y.toFixed(1)];}
        });
        return {cls:el.className,txt:(el.textContent||'').slice(0,6),style:[el.style.left,el.style.top],actual:[+cx.toFixed(1),+cy.toFixed(1)],nearest:best,dist:+bd.toFixed(2)};
      });
    }"""))
    put("errs", errs)
    b.close()
