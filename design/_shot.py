
import time, os, threading, http.server, socketserver, functools
os.chdir(r"C:/Users/kwoky/Temp/rockman45/prototype")
H = functools.partial(http.server.SimpleHTTPRequestHandler)
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(("127.0.0.1", 8123), H)
threading.Thread(target=httpd.serve_forever, daemon=True).start()
time.sleep(1)
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={"width":390,"height":844}, device_scale_factor=2)
    pg.goto("http://127.0.0.1:8123/index.html", wait_until="networkidle")
    pg.wait_for_timeout(2500)
    pg.screenshot(path=r"C:/Users/kwoky/Temp/rockman45/design/shot-ours.png")
    pg2 = b.new_page(viewport={"width":390,"height":844}, device_scale_factor=2)
    pg2.goto("file:///C:/Users/kwoky/Temp/rockman45/design/petos-teacher-reference.html", wait_until="networkidle")
    pg2.wait_for_timeout(3000)
    pg2.screenshot(path=r"C:/Users/kwoky/Temp/rockman45/design/shot-teacher.png")
    b.close()
httpd.shutdown()
for f in ("shot-ours.png","shot-teacher.png"):
    p = r"C:/Users/kwoky/Temp/rockman45/design" + "\\" + f
    print(f, os.path.getsize(p))
