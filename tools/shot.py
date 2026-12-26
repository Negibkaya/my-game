import sys,time
from playwright.sync_api import sync_playwright
def run(fn,w=1360,h=800):
    with sync_playwright() as p:
        b=p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        g=b.new_page(viewport={'width':w,'height':h}); errs=[]
        g.on('console',lambda m: errs.append(m.type+': '+m.text) if m.type in('error','warning') and 'GPU stall' not in m.text else None); g.on('pageerror',lambda e: errs.append('PAGEERROR '+str(e)+(e.stack or '')[:500]))
        g.add_init_script('window.__noAuto=1'); g.goto('file://' + __file__.rsplit('/', 2)[0] + '/dist/index.html'); g.wait_for_selector('#lobby',timeout=60000)
        try: fn(g)
        finally: print('\n'.join(dict.fromkeys(errs)) or 'консоль чистая'); b.close()
