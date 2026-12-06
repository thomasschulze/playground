"""Helligkeitsmessung für Screenshots (Phase 7, Lichtkalibrierung): python3 tools/light_stats.py a.png b.png …
Misst im mittleren Bildbereich (ohne HUD-Ränder) mittlere/mediane Helligkeit, 95. Perzentil, Anteil überstrahlter und sehr dunkler Pixel."""
import sys
from PIL import Image
import numpy as np
for f in sys.argv[1:]:
    a=np.asarray(Image.open(f).convert('RGB')).astype(float)
    lum=0.2126*a[...,0]+0.7152*a[...,1]+0.0722*a[...,2]
    # central 60% region (ohne HUD-Ränder)
    h,w=lum.shape
    c=lum[int(h*.2):int(h*.8), int(w*.2):int(w*.8)]
    ca=a[int(h*.2):int(h*.8), int(w*.2):int(w*.8)]
    clip=(ca.max(axis=2)>=250).mean()*100
    dark=(c<25).mean()*100
    print(f.split('/')[-1], "mean %.1f  median %.1f  p95 %.1f  clipped %.2f%%  dark<25 %.1f%%"%(c.mean(),np.median(c),np.percentile(c,95),clip,dark))
