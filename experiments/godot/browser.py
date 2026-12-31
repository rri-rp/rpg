"""Run with python3 browser.py /absolute/path/to/review-directory."""
import http.server, json, os, sys, threading
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path(sys.argv[1]).resolve()
handler = partial(http.server.SimpleHTTPRequestHandler, directory=str(out/'web'))
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width':1280,'height':720})
    log = []
    page.on('console', lambda m: (log.append(m.text), print(m.text, flush=True)))
    page.on('pageerror', lambda err: print('PAGE ERROR', err))
    def wait_for(prefix):
        for _ in range(200):
            if any(line.startswith(prefix) for line in log):
                return
            page.wait_for_timeout(100)
        raise RuntimeError('Timeout waiting for '+prefix)
    page.goto('http://127.0.0.1:'+str(server.server_port)+'/')
    import time
    wait_for('SCREEN hub / 0')
    def snap(name):
        page.wait_for_timeout(350)
        page.screenshot(path=out/(name+'.png'))
    def tap(x,y=634):
        page.mouse.click(x,y)
        page.wait_for_timeout(230)
    snap('hub')
    tap(300)
    wait_for('SCREEN inspect')
    tap(800)
    wait_for('SCREEN chamber / 1')
    snap('chamber')
    start=time.monotonic()
    for x in (246,512,246,246):
        tap(x)
    wait_for('SCREEN result / 1 / 1')
    print('Chamber automated seconds',round(time.monotonic()-start,2))
    snap('marker')
    tap(966)
    wait_for('SCREEN tactics / 2 / 1')
    snap('tactics')
    for x,y in [(2,1),(3,0),(4,0),(4,0),(4,0),(5,0),(6,0)]:
        tap(86+135*x,230+105*y)
        page.wait_for_timeout(1120)
    wait_for('SCREEN result / 2 / 1')
    snap('extraction')
    tap(300)
    wait_for('SCREEN hub / 2 / 1')
    snap('return')
    events=[json.loads(line[7:]) for line in log if line.startswith('RESULT ')]
    assert [(e['mode'],e['run_id'],e['outcome']) for e in events]==[('chamber',1,'victory'),('tactics',2,'victory')]
    assert not page.evaluate('Object.keys(localStorage).length')
    (out/'browser-trace.json').write_text(json.dumps(events,indent=2))
    print('PASS browser',browser.version)
    browser.close()
server.shutdown()
