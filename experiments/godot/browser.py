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
    page = browser.new_page(viewport={'width':960,'height':540})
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
    wait_for('READY 1')
    page.wait_for_timeout(500)
    page.screenshot(path=out/'web-ready.png')
    for x,marker in [(235,'RESULT '),(480,'READY 2'),(725,'EXIT 2'),(480,'READY 3')]:
        page.mouse.click(x,477)
        wait_for(marker)
    events=[json.loads(line[7:]) for line in log if line.startswith('RESULT ')]
    assert [(e['run_id'],e['outcome']) for e in events]==[(1,'victory'),(2,'abandoned')]
    (out/'browser-trace.json').write_text(json.dumps(events,indent=2))
    print('PASS browser',browser.version)
    browser.close()
server.shutdown()
