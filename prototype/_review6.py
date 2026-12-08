import json
from playwright.sync_api import sync_playwright
def put(k,v): print("###",k,json.dumps(v,ensure_ascii=False)[:900],flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1200,"height":900})
    pg.goto("http://localhost:8123/index.html"); pg.wait_for_timeout(700)
    pg.click("#hv-battle"); pg.wait_for_timeout(800)
    pg.keyboard.press("1"); pg.wait_for_timeout(80)
    samples=[]
    for i in range(10):
        pg.keyboard.press("x")
        pg.wait_for_timeout(16)
        samples.append(pg.evaluate("() => [...document.querySelectorAll('#grid-wrap .proj')].map(e=>e.style.left).slice(0,3)"))
    put("samples_16ms", samples[:8])
    b.close()
