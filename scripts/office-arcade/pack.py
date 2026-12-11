from PIL import Image,ImageOps,ImageDraw
from pathlib import Path
import math,sys,os
frame=Path(os.environ.get('OFFICE_PROP_FRAMES','office-prop-frames')); assets=Path(__file__).resolve().parents[2]/'game'
tile=296
def product(i):
 imgs=[]
 for f in range(5):
  im=Image.open(frame/f'{i}_{f}.png').convert("RGBA")
  im=im.rotate([27,30,24,26,26,27,31,32,32,19][i],Image.Resampling.BICUBIC,expand=True)
  imgs.append(im)
 b=[im.getchannel('A').point(lambda a:255 if a>3 else 0).getbbox() for im in imgs]
 union=(min(q[0] for q in b),min(q[1] for q in b),max(q[2] for q in b),max(q[3] for q in b))
 ims=[im.crop(union) for im in imgs]; aspect=ims[0].height/ims[0].width
 size=(int(min(tile-8,(tile-8)/aspect)),int(min(tile-8,(tile-8)*aspect)))
 atlas=Image.new("RGBA",(5*tile,tile))
 for k,im in enumerate(ims):
  im=im.resize(size,Image.Resampling.LANCZOS)
  atlas.alpha_composite(im,(k*tile+(tile-size[0])//2,(tile-size[1])//2))
 atlas.save(assets/f'prop-{i}.webp',quality=86,method=6)
 return atlas
args=sys.argv[1:]
for i in (map(int,args) if args else range(10)):product(i)
if not args:
 contact=Image.new('RGB',(750,1000),'#d5d3cc')
 for i in range(10):
  im=Image.open(assets/f'prop-{i}.webp').crop((tile*2,0,tile*3,tile)).resize((242,242))
  contact.paste(im,((i%3)*250,(i//3)*250),im);d=ImageDraw.Draw(contact);d.text(((i%3)*250+6,(i//3)*250+6),str(i),fill='black')
 contact.save(frame/'models-preview.jpg')
