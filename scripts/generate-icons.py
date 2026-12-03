import sys, pathlib
from playwright.sync_api import sync_playwright
from PIL import Image
root = pathlib.Path(sys.argv[1]); pub = root/'public'
svg = (pub/'favicon.svg').read_text()
fonts = root/'node_modules/@fontsource'
def ff(pkg, w): return (fonts/pkg/'files'/f'{pkg}-latin-{w}-normal.woff2').as_uri()
og = f'''<html><head><style>
@font-face{{font-family:CP;src:url({ff('chakra-petch',600)})}}
@font-face{{font-family:AR;src:url({ff('archivo',400)})}}
body{{margin:0;width:1200px;height:630px;background:#101C2C;
background-image:linear-gradient(rgba(32,201,151,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(32,201,151,.08) 1px,transparent 1px);
background-size:30px 30px;color:#fff;font-family:AR;display:flex;flex-direction:column;justify-content:center;padding:0 90px;box-sizing:border-box}}
.row{{display:flex;align-items:center;gap:28px}} svg{{width:120px;height:120px}}
h1{{font-family:CP;font-size:76px;margin:0;font-weight:600;letter-spacing:-1px}}
p{{font-size:32px;color:#B9C7D6;margin:36px 0 0;line-height:1.35;max-width:980px}}
.bar{{margin-top:48px;display:flex;gap:14px}} .bar span{{font-family:CP;font-size:26px;padding:8px 20px;border-radius:8px}}
</style></head><body><div class="row">{svg}<h1>Capstone Tracker</h1></div>
<p>Portable Edge-AI Inspection Chamber for Dual-Sided PCB Component Detection and Tri-Tier Classification</p>
<div class="bar"><span style="background:#20C997;color:#101C2C">Pass</span><span style="background:#E5484D">Fail</span><span style="background:#D9E021;color:#101C2C">Review</span></div>
</body></html>'''
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width':512,'height':512})
    pg.set_content(f'<html><body style="margin:0;background:transparent">{svg.replace("<svg ","<svg width=512 height=512 ")}</body></html>')
    pg.screenshot(path=str(pub/'icon-512.png'), omit_background=True, clip={'x':0,'y':0,'width':512,'height':512})
    pg2 = b.new_page(viewport={'width':1200,'height':630})
    import tempfile; f=pathlib.Path(tempfile.mkdtemp())/'og.html'; f.write_text(og); pg2.goto(f.as_uri()); pg2.wait_for_timeout(600)
    pg2.screenshot(path=str(pub/'og-image.png'))
    b.close()
im = Image.open(pub/'icon-512.png').convert('RGBA')
im.resize((192,192), Image.LANCZOS).save(pub/'icon-192.png')
im.resize((192,192), Image.LANCZOS).save(pub/'favicon.png')
# apple touch: opaque background
bg = Image.new('RGBA',(180,180),'#101C2C'); bg.alpha_composite(im.resize((180,180), Image.LANCZOS)); bg.convert('RGB').save(pub/'apple-touch-icon.png')
im.save(pub/'favicon.ico', sizes=[(16,16),(32,32),(48,48),(64,64)])
print('done')
