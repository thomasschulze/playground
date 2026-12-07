#!/usr/bin/env python3
"""montage.py <prg> <out.png> <crop x0,y0,x1,y1 or ''> <frames...>
Runs VICE headless once per frame count (cycles = boot + frames*19656) in parallel and tiles the screenshots."""
import subprocess, sys, os, concurrent.futures
from PIL import Image
prg, out, crop = sys.argv[1], sys.argv[2], sys.argv[3]
frames = [int(x) for x in sys.argv[4:]]
BOOT = 3300000
here = os.path.dirname(os.path.abspath(__file__))

def run(i_f):
    i, f = i_f
    png = f"/tmp/mont_{os.getpid()}_{i}.png"
    cyc = BOOT + f * 19656
    subprocess.run([os.path.join(here, 'shot.sh'), prg, str(cyc), png], check=False)
    return png

with concurrent.futures.ThreadPoolExecutor(4) as ex:
    pngs = list(ex.map(run, list(enumerate(frames))))
ims = []
for p in pngs:
    im = Image.open(p).convert('RGB')
    if crop:
        x0, y0, x1, y1 = [int(v) for v in crop.split(',')]
        im = im.crop((x0, y0, x1, y1))
    ims.append(im)
w, h = ims[0].size
cols = 2 if len(ims) > 1 else 1
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (w * cols, h * rows))
for i, im in enumerate(ims):
    sheet.paste(im, ((i % cols) * w, (i // cols) * h))
sheet = sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST)
sheet.save(out)
