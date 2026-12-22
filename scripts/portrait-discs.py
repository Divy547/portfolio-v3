# The photo -> a small map the wall draws the portrait from (left half: tone, right half: distance to the outline),
# plus two stills of the same discs. The site ships only what this writes, never the photo. Runs locally:
#   uvx --with pillow,numpy,scipy,scikit-image python scripts/portrait-discs.py <photo> <cut-out matte> public/media/portrait
import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage import exposure
from skimage.morphology import remove_small_objects as rso, disk
from skimage.restoration import denoise_tv_chambolle as tv
photo,matte,out=sys.argv[1:4]
W,H=768,1024; FW,FH,SPREAD=120,160,6.0; g=nd.gaussian_filter
load=lambda f:np.asarray(Image.open(f).convert('L').resize((W,H),Image.LANCZOS))/255.
L,M=load(photo),load(matte); body=M>.5
lo,hi=np.percentile(L[body],[1,99.3]); N=np.where(body,np.clip((L-lo)/(hi-lo),0,1),0)
T=tv(.4*N+.6*exposure.equalize_adapthist(N,kernel_size=(H//4,W//4),clip_limit=.014),weight=.03)
sil=rso(g(nd.binary_opening(body,disk(7))*1.,3)>.5,20000)
# the last few pixels before the edge carry the photo's bright background: repeat the tone from further in instead
core=nd.binary_erosion(sil,disk(9)); T=T[tuple(nd.distance_transform_edt(~core,return_indices=True)[1])]
T=g(T,2.2); T=np.clip(T+.7*(T-g(T,7)),0,1)
small=lambda a:np.asarray(Image.fromarray(a.astype('float32')).resize((FW,FH),Image.BOX))
d=small((nd.distance_transform_edt(sil)-nd.distance_transform_edt(~sil))*192/W)
edge=np.clip(.5+d/(2*SPREAD),0,1)
# no more detail than the wall can show: about one step per disc, only the four inks and the
# steps between them, nothing outside the outline
INKS=np.array([.03,.135,.27,.395,.52,.66,.86]); t0=small(T)
tone=np.where(d>-3,INKS[np.abs(t0[...,None]-INKS).argmin(-1)],0)
Image.fromarray(np.round(np.hstack([tone,edge]).clip(0,1)*255).astype('uint8')).save(out+'/tone.webp',lossless=True,quality=100,method=6)
# ---- stills: the same rules as the portrait part of the shader in engine.ts ----
c=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
w,h,S=1080,1440,2; p=26/3*S; yy,xx=np.mgrid[0:h*S,0:w*S].astype('float32')
ss=lambda a,b,x:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
def at(a,x,y): return nd.map_coordinates(a,[y*FH-.5,x*FW-.5],order=1,mode='nearest')
px,py=xx/(w*S),yy/(h*S); cx,cy=(np.floor(xx/p)+.5)*p/(w*S),(np.floor(yy/p)+.5)*p/(h*S)
r=np.hypot(xx%p-p/2,yy%p-p/2)/p; t=at(tone,cx,cy); soft=.75/p*1.4
keep=ss(0,1,(.985-cy)/.17)*np.where(cy>.6,np.clip((.985-cx)/.07,0,1),1)
size=np.interp(t,[0,.2,.5,.9],[.32,.41,.46,.49])*np.sqrt(keep); dot=(1-ss(-soft,soft,r-size))*(at(edge,cx,cy)>.5)*(keep>.02)
back=ss(.5+.02,.5+.05,at(edge,px,py))*np.where(keep>.99,1,1-ss(-soft,soft,r-.74*np.sqrt(keep)))
q=np.interp(t,[0,.27,.52,.8],[0,1,2,3]); q=np.floor(q)+np.clip((q%1-.5)*1.9+.5,0,1)
for n,cs in (('dark',('#1A1410','#5A2E1E','#E8794F','#EBDFCE')),('light',('#2B1F17','#8A3A1C','#D9582A','#F3EADC'))):
    I=np.stack([c(x) for x in cs]); k=np.minimum(np.floor(q).astype(int),2); f=(q-k)[...,None]; ink=I[k]*(1-f)+I[k+1]*f
    a=np.maximum(dot,back); o=I[0]*(1-dot[...,None])+ink*dot[...,None]
    Image.fromarray(np.dstack([o,a*255]).clip(0,255).astype('uint8')).resize((w,h),Image.BOX).save(f'{out}/{n}.webp',quality=62,alpha_quality=60,method=6)
