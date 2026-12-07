import sys, os
sys.path.insert(0, os.path.dirname(__file__))
import gen_assets as g, preview as pv
from PIL import Image
blocks,names,npf,ntf,pf,tf=g.build_sprites()
P=g.PALETTE
rgb=pv.rgb
sel=[(0,'p'),(1,'p'),(2,'p'),(3,'p'),(5,'p'),(6,'p'),(7,'p'),(8,'p'),(9,'p'),(10,'p'),
     (0,'t'),(1,'t'),(2,'t'),(5,'t'),(6,'t'),(9,'t'),(10,'t'),(11,'t')]
K=4
cols=9
rows=(len(sel)+cols-1)//cols
sheet=Image.new('RGB',(cols*26*K,rows*23*K),(60,60,60))
for k,(i,t) in enumerate(sel):
    if t=='p':
        b=blocks[names['PUPIL']+i]; col=[None,rgb(P[10]),rgb(P[2]),rgb(P[0])]
    else:
        b=blocks[names['TEACH']+i]; col=[None,rgb(P[10]),rgb(P[6]),rgb(P[0])]
    sheet.paste(pv.sprite_image(b,True,col,K),((k%cols)*26*K,(k//cols)*23*K))
sheet.save(os.path.join(g.BUILD,'spr_big.png'))
