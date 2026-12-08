import json
from playwright.sync_api import sync_playwright
def put(k,v): print("###",k,json.dumps(v,ensure_ascii=False)[:1400],flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":430,"height":860})
    pg.goto("http://localhost:8123/index.html"); pg.wait_for_timeout(700)
    # 1) spam toasts in one task
    pg.click("#hv-shop"); pg.wait_for_timeout(1000)
    put("toast_spam10", pg.evaluate("""() => {
      for (let i=0;i<10;i++){ const b=document.querySelector('#sh-upgrade button'); if(b) b.click(); }
      const st=document.getElementById('toast-stack');
      const r=st.getBoundingClientRect();
      return {n: st.children.length, top: Math.round(r.top), h: Math.round(r.height), vh: innerHeight};
    }"""))
    pg.wait_for_timeout(300)
    pg.screenshot(path="_shot_toastspam.png")
    # 2) back to home -> stagger replay厚度
    pg.click("#sh-back"); pg.wait_for_timeout(60)
    put("home_after_back", pg.evaluate("""() => {
      const hv=document.getElementById('homeview');
      const w=hv.querySelector('.hv-wrap');
      return {hvOpen: hv.className, wrapCls: w.className, kids: [...w.children].map(c=>({n:c.className,op:getComputedStyle(c).opacity}))};
    }"""))
    pg.wait_for_timeout(1200)
    put("home_settled", pg.evaluate("""() => {
      const hv=document.getElementById('homeview'); const w=hv.querySelector('.hv-wrap');
      return {wrapCls: w.className, ops:[...w.children].map(c=>getComputedStyle(c).opacity), max: document.getElementById('hv-max').textContent};
    }"""))
    # 3) click a home button at t=30ms while opacity 0 -> does it navigate?
    pg.click("#hv-shop"); pg.wait_for_timeout(900); pg.click("#sh-back"); pg.wait_for_timeout(40)
    put("home_midfade_clicks", pg.evaluate("""() => {
      const w=document.querySelector('#homeview .hv-wrap');
      const op=[...w.children].map(c=>+getComputedStyle(c).opacity);
      const b=document.getElementById('hv-map');
      const r=b.getBoundingClientRect();
      const hit=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
      return {ops:op, hitId: hit?hit.id||hit.className:null, mapOpacity:getComputedStyle(b.closest('.hv-menu')||b).opacity};
    }"""))
    b.close()
