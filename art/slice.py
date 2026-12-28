# Нарезка листов 4x3 на отдельные картинки: python3 art/slice.py
from PIL import Image
import numpy as np
from scipy import ndimage as nd
SH={'objects':['m-classic','m-silly','m-omaha','m-short','m-blitz','m-duel','cup','gift','chip','stack','key','crown'],
'bots':['b-kamen','b-vihr','b-lipa','b-schet','b-lisa','b-tih','b-gvozd','b-shum','b-baron','b-iskra','b-dym','b-kometa'],
'animals':[f'a-{i}' for i in range(12)]}
for sh,names in SH.items():
    im=Image.open(f'art/raw-{sh}.png').convert('RGBA'); a=np.array(im); H,W=a.shape[:2]
    m=a[...,3]>60; lab,n=nd.label(nd.binary_dilation(m,iterations=2)); 
    areas=nd.sum(m,lab,range(1,n+1)); cen=nd.center_of_mass(m,lab,range(1,n+1))
    cells={k:[] for k in range(12)}
    big=[(i+1,cen[i]) for i in range(n) if areas[i]>9000]
    for i in range(n):
        if areas[i]<60: continue
        y,x=cen[i]
        # мелкие части — к ближайшему крупному объекту
        by,bx=min((c for _,c in big),key=lambda c:(c[0]-y)**2+(c[1]-x)**2) if areas[i]<=9000 else (y,x)
        cells[int(by*3//H)*4+int(bx*4//W)].append(i+1)
    for k,nm in enumerate(names):
        mk=np.isin(lab,cells[k]); mk=nd.binary_dilation(mk,iterations=2)
        c=a.copy(); al=c[...,3].astype(float); al=np.clip((al-14)*255/241,0,255); c[...,3]=np.where(mk,al,0).astype('uint8')
        ys,xs=np.where(c[...,3]>8); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
        t=Image.fromarray(c[y0:y1,x0:x1]); s=max(t.size); o=Image.new('RGBA',(s,s)); o.paste(t,((s-t.width)//2,(s-t.height)//2))
        size=240 if sh=='objects' else 160
        o.resize((size,size),Image.LANCZOS).save(f'client/img/{nm}.webp',quality=88,method=6)
    print(sh,W,H,n,[len(v) for v in cells.values()])
fs=sum(SH.values(),[]); S=Image.new('RGB',(12*110,3*110),(40,90,160))
for i,f in enumerate(fs):
    t=Image.open(f'client/img/{f}.webp').resize((100,100)); S.paste(t,(i%12*110+5,i//12*110+5),t)
S.save('/tmp/contact.png')
