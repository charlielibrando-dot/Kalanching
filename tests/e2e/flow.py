"""End-to-end run against the production build. Usage: npm run build && python3 tests/e2e/flow.py"""
import functools, http.server, json, os, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SHOTS = Path(os.environ.get('SHOTS', '/tmp/shots')); SHOTS.mkdir(parents=True, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.wasm': 'application/wasm', '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT / 'www/browser')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_port}/'
problems, passed = [], []

def ok(cond, label):
    (passed if cond else problems).append(label); print(('PASS ' if cond else 'FAIL ') + label, flush=True)

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
    g = ctx.new_page(); g.set_default_timeout(8000)
    g.on('console', lambda m: m.type == 'error' and problems.append('console: ' + m.text))
    external = []
    g.on('request', lambda r: r.url.startswith('http') and not r.url.startswith(BASE) and external.append(r.url))
    g.on('pageerror', lambda e: problems.append('pageerror: ' + str(e)))
    g.on('response', lambda r: r.status >= 400 and problems.append(f'{r.status} {r.url}'))
    live = lambda: g.locator('.ion-page:not(.ion-page-hidden)').last
    def wait(t=700): g.wait_for_timeout(t)
    def shot(n): wait(); g.screenshot(path=str(SHOTS / f'{n}.png'))
    def has(t):
        try: g.get_by_text(t).locator('visible=true').first.wait_for(timeout=4000); return True
        except Exception: return False
    def button(t): g.locator('ion-button:visible', has_text=t).last.click(); wait()
    def alert(t): g.locator('ion-alert button', has_text=t).last.click(); wait()
    def dismiss():
        if g.locator('.party').count(): g.locator('.party ion-button').click(); wait(200)
    def broken(): return g.evaluate("[...document.images].filter(i=>i.complete && !i.naturalWidth).map(i=>i.src)")

    def fill(i, v): g.locator('kc-lock ion-input input').nth(i).fill(v)
    def unlock(pin='1234'): fill(0, pin); button('Buksan'); wait(1000)
    g.goto(BASE); g.locator('kc-lock').wait_for(); shot('00-register'); ok(g.evaluate("(()=>{const f=document.querySelector('kc-lock form'),k=[...f.children].filter(e=>e.offsetHeight);return Math.abs((k[0].getBoundingClientRect().top)-(innerHeight-k.at(-1).getBoundingClientRect().bottom))})()") <= 12, 'register is vertically centred')
    fill(0, 'Juan'); fill(1, '1234'); fill(2, '1234'); fill(3, 'Bantay'); button('Register'); wait(1500)
    ok(has('Hello, Juan!'), 'register opens the app'); shot('01-empty')
    g.reload(); wait(1500); ok(g.locator('kc-lock').count() == 1 and g.locator('ion-router-outlet').count() == 0, 'reload asks for PIN, no data rendered')
    shot('00-login'); ok(g.evaluate("(()=>{const f=document.querySelector('kc-lock form'),k=[...f.children].filter(e=>e.offsetHeight);return Math.abs((k[0].getBoundingClientRect().top)-(innerHeight-k.at(-1).getBoundingClientRect().bottom))})()") <= 12, 'login is vertically centred'); unlock('0000'); ok(has('Maling PIN'), 'wrong PIN refused')
    button('Nakalimutan ang PIN?'); fill(0, 'bantay'); fill(1, '4321'); fill(2, '4321'); button('Palitan ang PIN'); wait(1500)
    ok(g.locator('kc-lock').count() == 0, 'security question resets PIN')
    live().locator('ion-tab-button, a').first.wait_for()
    g.goto(BASE + '#/tabs/settings'); wait(1000); button('Exit app'); alert('Huwag muna'); ok(g.locator('kc-lock').count() == 0, 'cancel exit stays in')
    button('Logout'); alert('Logout'); ok(g.locator('kc-lock').count() == 1, 'logout asks for PIN again')
    unlock('4321'); ok(g.locator('kc-lock').count() == 0 and '#/tabs/home' in g.url, 'login after logout lands on Home')
    g.goto(BASE + '#/tabs/settings'); wait(1000)
    pins = live().locator('ion-input[type=password] input'); pins.nth(0).fill('4321'); pins.nth(1).fill('1234'); button('Palitan ang PIN'); ok(has('Napalitan na ang PIN'), 'change PIN')
    g.goto(BASE + '#/tabs/home'); wait(1000)
    button('Create Alkansya')
    g.locator('ion-input input:visible').nth(0).fill('New Phone Fund')
    g.locator('ion-input input:visible').nth(1).fill('1000')
    g.locator('button.cover', has_text='Baboy').click(); shot('02-create')
    button('Save'); ok(has('Wala pang transaction'), 'create alkansya opens details')

    button('Hulog')
    for name in ['₱20 coin', '₱20 coin', '₱20 bill', '₱100 bill', '₱500 bill']: g.get_by_role('button', name='Add ' + name).click()
    ok(has('₱660'), 'hulog running total'); shot('03-hulog')
    button('Confirm Hulog'); ok(has('Kalahati na'), 'achievement celebration'); shot('04-celebrate'); dismiss()
    ok(has('₱20 coin × 2') and has('₱20 bill × 1'), '₱20 coin and bill separate'); ok(has('66%'), 'progress 66%'); shot('05-detail')

    button('Bawas')
    q = g.get_by_label('Quantity of ₱20 coin'); q.fill('9'); q.press('Tab'); wait()
    ok(q.input_value() == '2', 'bawas quantity clamped to inventory')
    q.fill('1'); q.press('Tab'); shot('06-bawas'); button('Confirm Bawas'); alert('Bawas'); ok(has('₱640'), 'bawas updates balance')

    g.locator('kc-entry a:visible').first.click(); wait(); shot('07-transaction')
    button('Undo'); alert('Undo'); ok(has('Bawas (binawi)'), 'undo marks transaction')
    live().locator('ion-back-button').click(); wait(); ok(has('₱660'), 'undo restores balance')

    button('Buksan na ang Alkansya')
    cash = g.locator('ion-input input:visible').first
    for v, word in [('700', 'SOBRA'), ('600', 'KULANG'), ('660', 'SAKTO')]:
        cash.fill(v); ok(has(word), f'harvest shows {word}')
    shot('08-harvest'); button('Start New Cycle'); alert('Huwag muna'); ok(has('Recorded balance'), 'cancel keeps data')
    button('Start New Cycle'); alert('Oo, start'); dismiss(); ok(has('0%'), 'new cycle starts at zero')

    g.goto(BASE + '#/tabs/history'); wait(1200); ok(has('Harvest: SAKTO'), 'history keeps harvest'); shot('09-history')
    live().locator('ion-segment-button', has_text='Cycles').click(); ok(has('New Phone Fund'), 'completed cycle listed')

    g.goto(BASE + '#/new'); wait(); g.locator('ion-input input:visible').nth(0).fill('Emergency'); g.locator('ion-input input:visible').nth(1).fill('20000'); button('Save')
    button('Hulog'); g.get_by_role('button', name='Add ₱1,000 bill').click(); button('Confirm Hulog'); dismiss()
    button('Edit Alkansya'); g.locator('ion-input input:visible').nth(0).fill('Emergency Fund'); button('Save'); ok(has('Emergency Fund'), 'edit alkansya')

    g.goto(BASE + '#/tabs/home'); wait(1200); ok(has('₱1,000'), 'dashboard total'); shot('10-home')
    g.get_by_label('Hide balance').click(); wait()
    ok(not re.search(r'₱\s?\d', live().inner_text()), 'home hides all amounts'); shot('11-hidden')
    g.goto(BASE + '#/tabs/history'); wait(1200); ok(not re.search(r'₱\s?\d', live().inner_text()), 'history hides all amounts')
    g.reload(); wait(2000); unlock(); ok(not re.search(r'₱\s?\d', live().inner_text()), 'hide setting persists')
    g.goto(BASE + '#/tabs/settings'); wait(1200)
    live().locator('ion-toggle', has_text='Hide Balance').click(); wait()
    live().locator('ion-toggle', has_text='Sound').click(); wait()
    live().locator('ion-toggle', has_text='Paalala').click(); wait(); ok(has('Gaano kadalas'), 'reminder options show')
    live().locator('ion-select', has_text='Theme').click(); g.get_by_role('radio', name='Dark').click(); wait()
    ok(g.evaluate("document.documentElement.classList.contains('ion-palette-dark')"), 'dark theme'); shot('12-settings-dark')

    with g.expect_download() as d: button('Export backup')
    path = d.value.path(); data = json.loads(Path(path).read_text()); ok(len(data['data']['alkansyas']) == 2, 'backup export')
    g.goto(BASE + '#/tabs/home'); wait(1200); shot('13-home-dark'); ok(not broken(), 'no broken images (dark home)')
    live().locator('a.card', has_text='Emergency').click(); wait(); shot('14-detail-dark')
    button('Hulog'); g.get_by_role('button', name='Add ₱500 bill').click(); button('Confirm Hulog'); dismiss()
    g.goto(BASE + '#/tabs/settings'); wait(1200)
    live().locator('input[type=file]').set_input_files(str(path)); wait(); alert('Restore')
    g.goto(BASE + '#/tabs/home'); wait(1200); ok(has('₱1,000') and not has('₱1,500'), 'restore replaces records')
    g.reload(); wait(2000); unlock(); ok(has('Emergency Fund') and has('New Phone Fund'), 'data persists after reload')
    ok(not broken(), 'no broken images')

    g.goto(BASE + '#/tabs/history'); wait(); g.goto(BASE + '#/tabs/home'); wait()  # load browser chunks first; the phone app bundles them
    ctx.set_offline(True); g.goto(BASE + '#/tabs/history'); wait(); g.goto(BASE + '#/tabs/home'); ok(has('Emergency Fund'), 'works with network off'); ctx.set_offline(False)
    ok(not external, 'no requests to outside servers')

    small = browser.new_context(viewport={'width': 320, 'height': 568}).new_page()
    small.goto(BASE); small.locator('kc-lock').wait_for(); ok(small.locator('kc-lock h1').bounding_box()['y'] > 0, 'small screen: top is not cut off'); small.screenshot(path=str(SHOTS / '15-small.png'))
    ok(small.evaluate('document.documentElement.scrollWidth <= 320'), '320px has no sideways scroll')

    # every asset referenced by the app exists and every asset generated is served
    for f in (ROOT / 'src/assets').rglob('*'):
        if f.is_file():
            r = g.request.get(BASE + str(f.relative_to(ROOT / 'src'))); r.ok or problems.append('missing ' + str(f))
    browser.close()
srv.shutdown()
print(f'\n{len(passed)} checks passed; problems: {problems or "none"}')
raise SystemExit(1 if problems else 0)
