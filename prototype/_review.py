import json, traceback
from playwright.sync_api import sync_playwright

OUT = {}
def put(k, v):
    OUT[k] = v
    print("###", k, json.dumps(v, ensure_ascii=False)[:1200], flush=True)

errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 430, "height": 860})
    pg.on("console", lambda m: errs.append((m.type, m.text)) if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errs.append(("pageerror", str(e))))
    pg.goto("http://localhost:8123/index.html", wait_until="load")
    pg.wait_for_timeout(700)
    put("console", errs)

    put("styles", pg.evaluate("""() => {
      const g = getComputedStyle(document.getElementById('grain'));
      const tb = getComputedStyle(document.querySelector('#homeview .hv-topbar'));
      const ch = getComputedStyle(document.querySelector('#homeview .hv-char'));
      const sh = getComputedStyle(document.querySelector('#homeview .hv-sheen'));
      const dot = getComputedStyle(document.querySelector('#homeview .hv-dot'));
      const fill = getComputedStyle(document.querySelector('#homeview .hv-fill'), '::before');
      const tbB = getComputedStyle(document.querySelector('#homeview .hv-topbar'), '::before');
      return {grainBgLen: g.backgroundImage.length, grainBlend: g.mixBlendMode, grainZ: g.zIndex,
        tbBorderBottomWidth: tb.borderBottomWidth, tbBorderStyle: tb.borderBottomStyle,
        tbBorderImage: tb.borderImageSource.slice(0,45),
        tbBeforeW: tbB.width, tbBeforeImg: tbB.backgroundImage.slice(0,26),
        charAnim: ch.animationName, charLeft: ch.left, charZ: ch.zIndex,
        sheenZ: sh.zIndex, sheenAnim: sh.animationName,
        dotAnim: dot.animationName, dotTrans: dot.transition.slice(0,40),
        fillAnim: fill.animationName, fillOrigin: fill.transformOrigin};
    }"""))

    pg.click("#hv-shop"); pg.wait_for_timeout(50)
    put("shop_early", pg.evaluate("""() => {
      const sv = document.getElementById('shopview');
      return {cls: sv.className, kids: [...sv.children].map(c => ({n: c.className||c.id, op: getComputedStyle(c).opacity, tr: getComputedStyle(c).transform}))};
    }"""))
    pg.wait_for_timeout(1200)
    put("shop_after", pg.evaluate("""() => {
      const sv = document.getElementById('shopview');
      return {cls: sv.className, ops: [...sv.children].map(c => getComputedStyle(c).opacity)};
    }"""))

    put("shop_btn_count", pg.evaluate("() => document.querySelectorAll('#sh-upgrade button').length"))
    try:
        pg.click("#sh-upgrade button")
    except Exception as e:
        print("clickfail", e)
    pg.wait_for_timeout(150)
    put("toast1", pg.evaluate("""() => {
      const st = document.getElementById('toast-stack');
      if (!st) return {n: 0};
      const t = st.querySelector('.toast');
      return {n: st.children.length, msg: t?t.textContent:null, op: t?getComputedStyle(t).opacity:null,
              inline: (document.getElementById('sh-msg')||{}).textContent};
    }"""))

    for i in range(6):
        try: pg.click("#sh-upgrade button")
        except Exception as e: pass
    pg.wait_for_timeout(150)
    put("toast_spam", pg.evaluate("() => document.getElementById('toast-stack')?document.getElementById('toast-stack').children.length:0"))
    put("toast_stack_rect", pg.evaluate("""() => {const s=document.getElementById('toast-stack'); if(!s) return null; const r=s.getBoundingClientRect(); return {l:Math.round(r.left),w:Math.round(r.width),t:Math.round(r.top),b:Math.round(r.bottom)};}"""))

    # toast overlapping touchbar? check touchbar presence
    put("touchbar", pg.evaluate("""() => {const t=document.querySelector('#touchbar')||document.querySelector('.touchbar'); if(!t) return null; const r=t.getBoundingClientRect(); const cs=getComputedStyle(t); return {z:cs.zIndex, top:Math.round(r.top), disp:cs.display};}"""))

    # reopen flicker
    pg.click("#sh-back"); pg.wait_for_timeout(90)
    pg.click("#hv-shop"); pg.wait_for_timeout(40)
    put("reopen_early", pg.evaluate("() => [...document.getElementById('shopview').children].map(c=>getComputedStyle(c).opacity)"))

    pg.wait_for_timeout(1100)
    pg.click("#sh-back"); pg.wait_for_timeout(700)
    try:
        pg.click("#hv-battle"); pg.wait_for_timeout(1000)
    except Exception as e:
        print("battlefail", e)
    put("grid_geo", pg.evaluate("""() => {
      const gw=document.getElementById('grid-wrap'), g=document.getElementById('grid');
      if(!gw||!g) return 'no grid';
      const a=gw.getBoundingClientRect(), c=g.getBoundingClientRect();
      const fxs=document.querySelectorAll('#grid-wrap .fx, #grid-wrap .proj');
      return {wrapL:Math.round(a.left),wrapW:Math.round(a.width),gridL:Math.round(c.left),gridW:Math.round(c.width),
        offsetX:Math.round(c.left-a.left),offsetY:Math.round(c.top-a.top),fxCount:fxs.length,
        fxPos:[...fxs].slice(0,4).map(e=>({l:e.style.left,t:e.style.top,c:e.className}))};
    }"""))
    pg.wait_for_timeout(500)
    put("console2", errs)
    pg.screenshot(path="C:/Users/kwoky/Temp/rockman45/prototype/_review_battle.png")
    b.close()
