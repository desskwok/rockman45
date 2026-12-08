import io, sys

def edit(path, pairs):
    with open(path, "rb") as f:
        data = f.read()
    for old, new in pairs:
        o = old.encode("utf-8"); n = new.encode("utf-8")
        c = data.count(o)
        assert c == 1, (path, old[:60], c)
        data = data.replace(o, n)
    with open(path, "wb") as f:
        f.write(data)
    print("OK", path, len(data))

css_old = '  #homeview .hv-scene.bg-b canvas#hv-bgb { display: block; }\r\n'
css_new = css_old + \
    '  /* A 態：攞走硬圖等動態背景透出，主人 2026-12-06 要求 */\r\n' + \
    '  #homeview .hv-scene.bg-a { background-image: none; }\r\n'
edit("src/style.css", [(css_old, css_new)])

js_old1 = '    if (scene && scene.classList) scene.classList.remove("bg-b");\r\n'
js_new1 = js_old1 + '    if (scene && scene.classList) scene.classList.remove("bg-a");\r\n'
js_old2 = ('      if (fx) fx.style.display = "";\r\n'
           '      if (cvA) cvA.style.display = "";\r\n'
           '      bgTargetCv = cvA;\r\n')
js_new2 = ('      if (fx) fx.style.display = "";\r\n'
           '      if (cvA) cvA.style.display = "";\r\n'
           '      if (scene && scene.classList) scene.classList.add("bg-a");\r\n'
           '      bgTargetCv = cvA;\r\n')
edit("src/game.js", [(js_old1, js_new1), (js_old2, js_new2)])
