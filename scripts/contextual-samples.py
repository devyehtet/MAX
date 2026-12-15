# Original typographic sample cards drawn from primitives, with no external assets.
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
S=4
out=Path(__file__).resolve().parent.parent/'examples'
def font(size,bold=False):
 return ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial'+(' Bold' if bold else '')+'.ttf',size*S)
def box(d,xy,fill,r=0,outline=None,width=1):
 d.rounded_rectangle(tuple(int(n*S) for n in xy),radius=r*S,fill=fill,outline=outline,width=width*S)
def line(d,xy,fill,width=2):d.line(tuple(int(n*S) for n in xy),fill=fill,width=width*S)
for cat,accent,title,sub,cta in [('restaurant','#ffc17e',['A table worth','finding.'],'Good food. Local favourites.','Explore food & drink'),('hotel','#a8bfff',['Stay somewhere','good.'],'Find your next city stay.','Explore places to stay'),('travel','#7ee7c2',['Take the','scenic route.'],'New places. Better journeys.','Explore travel guides')]:
 im=Image.new('RGB',(300*S,250*S),'#0b1918');d=ImageDraw.Draw(im)
 box(d,[198,0,300,215], '#132b29')
 d.text((20*S,18*S),'sidestreet.',font=font(16,True),fill='#f6f3ed')
 d.text((20*S,46*S),cat.upper()+' / SAMPLE AD',font=font(8,True),fill=accent)
 # Small category symbol in the right-hand corner.
 if cat=='restaurant':
  d.ellipse((235*S,22*S,279*S,66*S),outline=accent,width=2*S);d.ellipse((244*S,31*S,270*S,57*S),outline=accent,width=S)
  line(d,[225,24,225,66],accent);line(d,[218,24,218,41,232,41,232,24],accent)
 elif cat=='hotel':
  box(d,[237,19,278,68],None,outline=accent,width=2)
  for x in [245,260]:
   for y in [28,40]:box(d,[x,y,x+8,y+5],accent)
  box(d,[251,53,264,68],accent)
 else:
  line(d,[225,55,277,27],accent,3);line(d,[245,43,242,24],accent,3);line(d,[245,43,266,52],accent,3)
 for i,t in enumerate(title):d.text((20*S,(81+34*i)*S),t,font=font(29,True),fill='#f6f3ed' if i==0 else accent)
 d.text((20*S,157*S),sub,font=font(11),fill='#c0d1cc')
 box(d,[20,181,210,207],accent,r=3);d.text((30*S,188*S),cta,font=font(10,True),fill='#0b1918')
 # Lower 39px are intentionally left for the ad-server targeting caption.
 im.resize((300,250),Image.Resampling.LANCZOS).save(out/('sidestreet-'+cat+'-300x250.png'))
print('Created Restaurant, Hotel and Travel sample card assets.')
