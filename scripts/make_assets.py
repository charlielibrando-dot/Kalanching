"""Generates every original Kalanching asset (SVG, WAV, Android PNGs). Run: npm run assets"""
import math, os, struct, subprocess, wave
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / 'src/assets'
CREAM, LEAF, FRESH, SUN, ORANGE, CORAL, BROWN, WHITE = '#FFF8E7', '#4F8A5B', '#8BCB88', '#FFD166', '#F4A261', '#E98973', '#493D32', '#FFFFFF'

FONT_DIR = ROOT / 'node_modules/@fontsource/nunito/files'
FONTS = [TTFont(FONT_DIR / f'nunito-{s}-800-normal.woff2') for s in ('latin', 'latin-ext')]

def text(s, x, y, size, fill=BROWN, anchor='middle'):
    """Text as outlines so it renders identically everywhere (SVG <img> can't load web fonts)."""
    glyphs, width = [], 0
    for ch in s:
        for f in FONTS:
            name = f.getBestCmap().get(ord(ch))
            if name: break
        else: raise ValueError('missing glyph ' + ch)
        gs = f.getGlyphSet(); pen = SVGPathPen(gs); gs[name].draw(pen)
        glyphs.append((width, pen.getCommands())); width += f['hmtx'][name][0]
    k = size / FONTS[0]['head'].unitsPerEm
    x0 = x - width * k * {'start': 0, 'middle': .5, 'end': 1}[anchor]
    return f'<g transform="translate({x0:.1f} {y}) scale({k:.4f} {-k:.4f})" fill="{fill}">' + ''.join(
        f'<path transform="translate({dx} 0)" d="{d}"/>' for dx, d in glyphs if d) + '</g>'

def advance(s, size):
    total = 0
    for ch in s:
        for f in FONTS:
            name = f.getBestCmap().get(ord(ch))
            if name:
                total += f['hmtx'][name][0]; break
    return total * size / FONTS[0]['head'].unitsPerEm

def save(rel, body, w=200, h=200):
    p = A / rel; p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{body}</svg>\n')

def S(fill, sw=5, stroke=BROWN): return f'fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"'
def coin(x, y, r, fill=SUN, label='₱'):
    return f'<circle cx="{x}" cy="{y}" r="{r}" {S(fill, max(3, r/8))}/><circle cx="{x}" cy="{y}" r="{r*.72:.1f}" fill="none" stroke="{BROWN}" stroke-width="{r/14:.1f}" opacity=".35"/>' + text(label, x, y + r * .34, r * (.95 if len(label) < 3 else .72))
def shadow(y=178): return f'<ellipse cx="100" cy="{y}" rx="68" ry="9" fill="{BROWN}" opacity=".13"/>'
def slot(x, y, w=40): return f'<rect x="{x - w/2}" y="{y}" width="{w}" height="10" rx="5" fill="{BROWN}"/>'
def face(x, y, gap=34):
    return ''.join(f'<circle cx="{x+d}" cy="{y}" r="5" fill="{BROWN}"/><circle cx="{x+d*1.6}" cy="{y+14}" r="7" fill="{CORAL}" opacity=".7"/>' for d in (-gap/2, gap/2)) + f'<path d="M{x-10} {y+10}q10 10 20 0" fill="none" stroke="{BROWN}" stroke-width="5" stroke-linecap="round"/>'

# ---------- alkansyas ----------
CLAY = '#D9825B'
ALK = {
 'clay': shadow() + f'<path d="M70 52h60l-6 16c30 12 46 34 46 60 0 32-30 48-70 48s-70-16-70-48c0-26 16-48 46-60z" {S(CLAY)}/><rect x="62" y="38" width="76" height="18" rx="9" {S(ORANGE)}/>' + slot(100, 74) + f'<path d="M38 140q15 12 31 0t31 0t31 0t31 0" fill="none" stroke="{SUN}" stroke-width="7" stroke-linecap="round"/>' + face(100, 108),
 'piggy': shadow() + f'<rect x="56" y="140" width="22" height="34" rx="9" {S(CORAL)}/><rect x="120" y="140" width="22" height="34" rx="9" {S(CORAL)}/><path d="M52 66l-6-32 36 18zM146 66l8-32-36 16z" {S(CORAL)}/><ellipse cx="100" cy="106" rx="74" ry="56" {S("#F2A99A")}/>' + slot(100, 60) + f'<ellipse cx="100" cy="122" rx="24" ry="18" {S(CORAL)}/><circle cx="92" cy="122" r="4" fill="{BROWN}"/><circle cx="108" cy="122" r="4" fill="{BROWN}"/><circle cx="72" cy="96" r="6" fill="{BROWN}"/><circle cx="128" cy="96" r="6" fill="{BROWN}"/>',
 'jar': shadow() + f'<rect x="46" y="56" width="108" height="120" rx="28" {S("#DCEFF0")}/><rect x="56" y="30" width="88" height="30" rx="8" {S(LEAF)}/>' + slot(100, 40) + coin(76, 150, 18) + coin(114, 154, 18, ORANGE) + coin(132, 128, 16) + coin(96, 128, 17, FRESH) + f'<path d="M62 80v36" stroke="{WHITE}" stroke-width="10" stroke-linecap="round"/>',
 'tin': shadow() + f'<rect x="34" y="66" width="132" height="110" rx="14" {S(LEAF)}/><rect x="28" y="48" width="144" height="28" rx="10" {S(FRESH)}/>' + slot(100, 57) + f'<rect x="34" y="100" width="132" height="48" {S(CREAM)}/>' + text('BISKWIT', 100, 133, 25, ORANGE),
 'bamboo': shadow() + f'<rect x="58" y="34" width="84" height="142" rx="16" {S("#C9D77A")}/><path d="M58 76h84M58 134h84" stroke="{LEAF}" stroke-width="10"/>' + slot(100, 50) + face(100, 100) + f'<path d="M142 76q30-34 42-20-10 26-42 20zM58 134q-32-28-42-10 12 24 42 10z" {S(FRESH, 4)}/>',
 'modern': shadow() + f'<rect x="40" y="52" width="120" height="124" rx="40" {S(SUN)}/><path d="M40 120h120v16a40 40 0 0 1-40 40H80a40 40 0 0 1-40-40z" {S(ORANGE)}/>' + slot(100, 66, 52) + coin(100, 108, 24, CREAM),
 'generic': shadow() + f'<path d="M40 74h120l-10 102H50z" {S(ORANGE)}/><rect x="32" y="52" width="136" height="26" rx="10" {S(SUN)}/>' + slot(100, 60) + coin(100, 124, 30),
}
for k, v in ALK.items(): save(f'illustrations/alkansya/{k}.svg', v)

# ---------- currency: decorative tokens, deliberately unlike real Philippine money ----------
for v, fill, r in [(1, '#D9D6CF', 58), (5, '#E8D8A8', 64), (10, '#F2C27A', 70), (20, SUN, 78)]:
    save(f'currency/coins/coin-{v}.svg', coin(90, 90, r, fill, f'₱{v}'), 180, 180)
for v, fill in [(20, '#F8C78F'), (50, '#F1A895'), (100, '#C9C3F0'), (500, '#F6E08C'), (1000, '#A9D8E8')]:
    label = f'₱{v:,}'
    save(f'currency/bills/bill-{v}.svg', f'<rect x="6" y="8" width="208" height="112" rx="18" {S(fill)}/><rect x="18" y="20" width="184" height="88" rx="10" fill="none" stroke="{BROWN}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" opacity=".5"/>'
         + text(label, 110, 82, 52 if v < 1000 else 44) + text('PANG-IPON LANG · HINDI PERA', 110, 101, 9), 220, 128)

# ---------- empty states ----------
def empty(k, extra): save(f'illustrations/empty-states/{k}.svg', f'<circle cx="100" cy="100" r="92" fill="{FRESH}" opacity=".22"/>' + extra)
def mini(name, s=.7, x=30, y=40): return f'<g transform="translate({x} {y}) scale({s})">{ALK[name]}</g>'
empty('no-alkansya', mini('clay') + coin(154, 56, 20) + f'<path d="M46 40v24M34 52h24" stroke="{LEAF}" stroke-width="9" stroke-linecap="round"/>')
empty('no-transactions', f'<rect x="52" y="40" width="96" height="124" rx="12" {S(WHITE)}/>' + ''.join(f'<path d="M70 {y}h60" stroke="{FRESH}" stroke-width="8" stroke-linecap="round"/>' for y in (68, 92, 116)) + coin(142, 150, 26))
empty('no-history', f'<circle cx="100" cy="100" r="58" {S(WHITE)}/><path d="M100 68v34l24 16" fill="none" stroke="{LEAF}" stroke-width="10" stroke-linecap="round"/>' + coin(150, 152, 22))
empty('no-harvest', mini('jar') + f'<path d="M152 42l5 13 13 5-13 5-5 13-5-13-13-5 13-5z" {S(SUN, 3)}/>')
empty('no-results', f'<circle cx="88" cy="88" r="46" {S(WHITE, 8)}/><path d="M122 122l38 38" stroke="{BROWN}" stroke-width="14" stroke-linecap="round"/>' + text('?', 88, 108, 60, ORANGE))
empty('no-backup', f'<path d="M58 140a30 30 0 0 1 4-60 42 42 0 0 1 80-4 32 32 0 0 1 2 64z" {S(WHITE)}/><path d="M100 126V92M84 106l16-16 16 16" fill="none" stroke="{ORANGE}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>')

# ---------- achievements ----------
def badge(k, fill, label, icon=''):
    save(f'illustrations/achievements/{k}.svg', f'<path d="M62 120l-20 66 30-12 18 24 16-62zM138 120l20 66-30-12-18 24-16-62z" {S(CORAL)}/><circle cx="100" cy="88" r="74" {S(fill)}/><circle cx="100" cy="88" r="56" {S(CREAM, 4)}/>' + (icon or text(label, 100, 101, 36 if len(label) < 5 else 29, LEAF)))
badge('first-hulog', SUN, '', coin(100, 88, 34))
badge('save-100', FRESH, '₱100'); badge('save-1000', ORANGE, '₱1k')
badge('p25', SUN, '25%'); badge('p50', FRESH, '50%'); badge('p75', ORANGE, '75%')
badge('goal', LEAF, '', f'<path d="M100 48l12 27 30 3-22 20 6 30-26-15-26 15 6-30-22-20 30-3z" {S(SUN)}/>')
badge('first-harvest', CORAL, '', f'<g transform="translate(52 40) scale(.48)">{ALK["clay"]}</g>')

# ---------- decorative: banig-inspired weave ----------
save('illustrations/decorative/banig.svg', ''.join(f'<path d="M{x} {y}l10-10 10 10-10 10z" fill="{[LEAF, SUN, ORANGE][(x//20 + y//20) % 3]}" opacity=".55"/>' for x in range(0, 200, 20) for y in (10,)), 200, 20)

# ---------- branding ----------
def mark(bg=True):
    jar = f'<path d="M58 66h84c22 14 34 34 34 56 0 32-32 52-76 52s-76-20-76-52c0-22 12-42 34-56z" {S(CLAY if bg else CLAY, 7)}/><rect x="56" y="52" width="88" height="20" rx="10" {S(ORANGE, 7)}/>' + slot(100, 84, 48) + face(100, 122, 40) + coin(100, 30, 24)
    return (f'<rect width="200" height="200" rx="46" fill="{LEAF}"/><g transform="translate(14 16) scale(.86)">{jar}</g>' if bg else jar)
save('branding/app-icon/icon.svg', mark())
save('branding/kalanching-icon.svg', mark())
for suffix, ink in [('', LEAF), ('-light', LEAF), ('-dark', CREAM)]:  # -light: for light backgrounds
    save(f'branding/kalanching-logo{suffix}.svg', f'<g transform="translate(0 4) scale(.56)">{mark()}</g>' + text('Kalan', 128, 82, 64, ink, 'start') + text('ching', 128 + advance('Kalan', 64), 82, 64, ORANGE, 'start'), 470, 120)

# ---------- sounds ----------
def tone(name, notes, vol=.22):
    sr = 22050; out = []
    for freq, dur in notes:
        for i in range(int(sr * dur)):
            t = i / sr; env = min(1, t / .004) * math.exp(-t * 14)
            out.append(int(32767 * vol * env * (math.sin(2*math.pi*freq*t) + .4*math.sin(2*math.pi*freq*2.76*t)) / 1.4))
    p = A / f'sounds/{name}.wav'; p.parent.mkdir(exist_ok=True)
    with wave.open(str(p), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(struct.pack(f'<{len(out)}h', *out))
tone('coin', [(1975, .07), (2637, .25)]); tone('confirm', [(660, .09), (880, .18)], .16); tone('achievement', [(784, .11), (988, .11), (1319, .35)])

# ---------- Android launcher icon + splash (only once `cap add android` has run) ----------
RES = ROOT / 'android/app/src/main/res'
def png(svg, path, w, h):
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['rsvg-convert', '-w', str(w), '-h', str(h), '-o', str(path)], input=svg.encode(), check=True)
def wrap(body, w=200, h=200): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{body}</svg>'
if RES.exists():
    fg = wrap(f'<g transform="translate(50 52) scale(.5)">{mark(False)}</g>')  # inside adaptive safe zone
    bg = wrap(f'<rect width="200" height="200" fill="{LEAF}"/>')
    for d, k in [('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)]:
        out = RES / f'mipmap-{d}'
        png(fg, out / 'ic_launcher_foreground.png', int(108*k), int(108*k))
        png(bg, out / 'ic_launcher_background.png', int(108*k), int(108*k))
        png(wrap(mark()), out / 'ic_launcher.png', int(48*k), int(48*k))
        png(wrap(f'<circle cx="100" cy="100" r="100" fill="{LEAF}"/><g transform="translate(30 30) scale(.7)">{mark(False)}</g>'), out / 'ic_launcher_round.png', int(48*k), int(48*k))
    adaptive = '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@mipmap/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n'
    for n in ('ic_launcher', 'ic_launcher_round'): (RES / f'mipmap-anydpi-v26/{n}.xml').write_text(adaptive)
    for p in RES.glob('drawable*/splash.png'):
        w, h = struct.unpack('>II', p.read_bytes()[16:24]); s = min(w, h) / 2.4
        logo = f'<g transform="translate({(w-s)/2} {(h-s)/2 - s*.12}) scale({s/200})">{mark()}</g>' + text('Kalanching', w/2, (h+s)/2 + s*.18, s*.24, LEAF)
        png(wrap(f'<rect width="{w}" height="{h}" fill="{CREAM}"/>{logo}', w, h), p, w, h)
    png(wrap(f'<path d="M100 20a80 80 0 1 0 0 160a80 80 0 1 0 0-160zm-22 45h44v14h-44zm0 30h44v14h-44z" fill="#fff" fill-rule="evenodd"/>'), RES / 'drawable/ic_stat_coin.png', 96, 96)
    print('android resources written')
