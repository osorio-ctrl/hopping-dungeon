"""Build the Echo Lake lift and the separate concourse on the mage's 56.25 mm grid.
Run with python tools/abyss.py web/leviatham/abyss.b64. No DCC or external models.
Coordinates are metres, +Y up. Boxes are merged runs of identical voxels.
"""
from math import sin,cos,pi,sqrt
import json,gzip,base64,sys,random
from pathlib import Path
from collections import defaultdict
rng=random.Random(7310)
U=.05625
G=defaultdict(list)
walls=[]
def box(x,y,z,w,h,d,c,lit=0,hit=False):
    p=[]
    for a,b in ((x,w),(y,h),(z,d)):
        low=round((a-b*.5)/U)
        p.append((low,max(1,round((a+b*.5)/U)-low)))
    G[group].extend([i for i,j in p]+[j for i,j in p]+[int(c,16),lit])
    if hit:walls.append([round(v,3) for v in (x,z,w/2,d/2)])
def post(x,z,y,h,w,c,lit=0,hit=False):box(x,y+h/2,z,w,h,w,c,lit,hit)
ink='122539';night='0b1c30';steel='31526a';lapis='205572';jade='137875';sea='35bda8'
mint='84fff1';cream='ffedbc';gold='e4a852';bronze='865039';wood='783f33';red='c54b41'
# Five by seven luminous tile lettering. Readable from both approaches.
font=dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',[
'0e11111f111111','1e11111e11111e','0f10101010100f','1e11111111111e','1f10101e10101f','1f10101e101010','0f10101711110f','1111111f111111','1f04040404041f','0702020212120c','11121418141211','1010101010101f','111b1515111111','11191513111111','0e11111111110e','1e11111e101010','0e11111115120d','1e11111e141211','0f10100e01011e','1f040404040404','1111111111110e','11111111110a04','11111115151b11','11110a040a1111','11110a04040404','1f01020408101f','0e11131519110e','040c040404040e','0e11010204081f','1e01010e01011e','02060a121f0202','1f10101e01011e','0e10101e11110e','1f010204080808','0e11110e11110e','0e11110f01010e']))
def sign(txt,x,y,z,size=3,f=1,col=cream):
    s=size*U
    for dz,w,h,c in [(0,6*len(txt)+4,11,gold),(.08,6*len(txt)+3,10,night)]:
        box(x,y,z+dz*f,w*s,h*s,.14,c)
    for i,k in enumerate(txt):
        for j,bits in enumerate(bytes.fromhex(font.get(k,'00'*7))):
            for l in range(5):
                if bits&(16>>l):
                    box(x+f*(6*i+l-3*len(txt)+1)*s,y+(3-j)*s,z+f*.19,s,s,.095,col,1)
def lamp(x,y,z,s=1):
    for dy,w,h,c,t in [(0,.64,.15,bronze,0),(.17,.52,.12,gold,0),(.54,.43,.68,'ffca67',1),(.54,.32,.55,cream,1),(.94,.59,.17,gold,0),(1.1,.36,.18,bronze,0),(1.23,.15,.14,gold,0)]:
        box(x,y+dy*s,z,w*s,h*s,w*s,c,t)
def ring(x,y,z,r,t,h,c,count=48,light=0):
    for i in range(count):
        a=2*pi*i/count
        box(x+r*cos(a),y,z+r*sin(a),max(t,6.32*r/count),h,max(t,6.32*r/count),c,light)
def pillar(x,z,h):
    post(x,z,0,h,1.58,lapis,0,True)
    for y,w,k,c in [(.48,2.56,.96,ink),(1,2.38,.18,gold),(1.38,2,.56,steel),(h-1.74,2,.45,gold),(h-1.16,2.38,.74,jade),(h-.44,3,.73,bronze)]:
        box(x,y,z,w,k,w,c)
    for s in [-1,1]:
        for v in [-1,1]:
            post(x+s*.73,z+v*.73,1.5,h-3,.22,gold)
        box(x, h*.5,z+s*.8,.16,h-4,.09,mint,1)
    lamp(x,3.6,z+1,1.4)
group='cabin'
# Marble and brass compass floor, fluted pilasters, riveted rails, indicator panel.
box(0,-.4,0,12,.8,10,ink)
for i in range(-10,10):
    for j in range(-8,8):
        x=(i+.5)*.56;z=(j+.5)*.56
        r=(x*x+z*z)**.5
        c=gold if 2.92<r<3.36 or min(abs(x),abs(z))<.35 and r<2.9 else (jade if abs(x)+abs(z)<3 else [steel,lapis][(i+j)%2])
        box(x,0,z,.54,.07,.54,c)
for s in [-1,1]:
    for x in [-5.72,5.72]:
        post(x,s*4.65,0,8.25,.78,bronze)
        for j in [-1,0,1]:post(x+j*.19,s*4.21,.55,6.8,.1,gold)
        for y in [.32,1.04,6.94,7.5,7.94]:box(x,y,s*4.65,1,.17,1,gold)
        lamp(x,s*0+4.65,s*4.03,.92)
    for y,h,c in [(.65,1.3,ink),(1.45,.15,gold),(1.89,.13,gold),(6.83,.98,jade),(7.48,.28,gold)]:
        box(s*5.75,y,0,.38,h,9.2,c)
    for i in range(-4,5):
        post(s*5.72,i,1.35,5,.135,bronze)
        for j in [0,1]:box(s*5.47,.4+.42*j,i,.12,.14,.14,gold)
    for z in [-4.65,4.65]:
        box(s*4.06,3.72,z,2.9,7.44,.42,jade)
        for dx in [-1.24,1.24]:
            post(s*4.06+dx,z,0,7.44,.55,gold)
        for i in range(7):
            box(s*4.06,i+.85,z,.98,.62,.5,lapis)
            box(s*4.06,i+.85,z,.34,.34,.59,sea)
    box(s*3.54,2.09,-4.3,.84,1.92,.26,ink)
    for i in range(4):
        for j in range(2):
            box(s*3.54+(j-.5)*.35,1.54+i*.36,-4.1,.2,.2,.22,mint if i==3 else gold,i==3)
box(0,3.45,4.71,5.5,6.9,.22,lapis)
for i in range(-11,12):box(i*.21,3.1,4.55,.1,5.89,.1,steel if i%4 else bronze)
for i in range(40):
    a=2*pi*i/40
    box(1.48*cos(a),3.72+1.48*sin(a),4.34,.26,.26,.17,gold)
for i in range(-6,7):box(i*.18,3.3+abs(i)*.17,4.2,.18,.27,.23,mint,1)
for side in [-1,1]:
    sign('ASCENSOR',0,6.88,-4.72,3,side)
    for i in range(6):
        box(0,5.32+i*.18,-4.68,5+i*.35,.18,.89,bronze if i%2 else gold)
group='roof'
for i in range(5):
    box(0,7.9+i*.32,0,12.75-1.4*i,.4,10.8-1.43*i,[gold,ink,jade,bronze,steel][i])
for x in [-5,5]:lamp(x,8,0,1.55)
for side in [-1,1]:
    group='left' if side<0 else 'right'
    x=side*1.32
    box(x,2.72,-4.7,2.67,5.44,.3,bronze)
    for j in range(10):box(x+(j-4.5)*.255,2.72,-4.7,.2,5.4,.4,jade if j%2 else lapis)
    for y in [.4,1,4.45,5]:box(x,y,-4.7,2.62,.18,.47,gold)
    box(x-side*1.18,2.72,-4.7,.13,5.4,.47,mint,1)
    for i in range(9):box(x+side*(abs(i-4)*.22-.55),1.93+i*.21,-4.7,.26,.25,.52,gold)
group='gate'
# Mosaic of the lake, visible through the upper landing doors.
box(0,3,-10,18,13,.6,ink)
box(0,-.16,-7.5,15,.3,5,steel)
for i in range(-21,22):
    for j in range(12):
        y=j*.53+round(1.3*sin(i*.39+j*.71))*.16875
        box(i*.4,y,-9.65,.41,.56,.16,[jade,steel,lapis,sea][(j//2)%4])
    for side in [-1,1]:
        box(side*7,3,i*.4,.16,12,.42,steel if i%3 else jade)
sign('LAGO',0,2.78,-9.4,4)
for s in [-1,1]:
    for i in range(6):
        post(s*(3+i*.42),-9,0,3+sin(i)*1.2,.32,bronze)
    lamp(s*3.1,-8,2.8,1.4)
group='shaft'
for i in range(-4,5):
    y=8*i
    for s in [-1,1]:
        box(s*7.47,y,0,.5,8.05,15,night)
        box(s*7.03,y,0,.54,.44,15,bronze)
        for z in [-5,-2,2,5]:
            box(s*6.95,y+3,z,.4,4.55,.5,steel)
            box(s*6.7,y+1.8,z,.18,2,.25,mint,1)
        box(0,y,7*s,15,8.05,.5,ink)
        box(0,y,6.66*s,15,.48,.42,gold)
        box(0,y+.58,6.66*s,15,.14,.42,mint,1)
group='hall'
# Arcade court, 104 x 112 metres, with radiating inlaid paving.
box(0,-.59,-48,104,1,112,ink)
for i in range(-26,26):
    for j in range(-28,28):
        x=i*2+1;z=j*2-47
        if abs(x)<6 and z>=-5:continue
        d=(x*x+(z+46)**2)**.5
        c=gold if abs(d-13)<.82 or abs(x)==9 or abs(z+46)==9 else (
            rng.choice(['257c85','2b707e','2e7784']) if d<12 else rng.choice(['445776','4b6080','536780']) if abs(x)<9 or abs(z+46)<9 else rng.choice(['253c53','2d445e','293e58']))
        box(x,-.059,z,2,.14,2,c)
for s in [-1,1]:
    for i in range(48):
        z=-6-i*2
        box(6.4*s,.04,z,.29,.073,1.86,gold)
        if i%2==0:box(5.77*s,.05,z,.45,.075,.45,mint,1)
    for i in range(10):
        for j in range(-3,4):
            box(j*.43,.04,-11-i*8+abs(j)*.43,.44,.08,.44,cream if i<3 else gold)
    for x in [12,34,48]:
        for z in [-12,-34,-58,-80,-98]:
            pillar(x*s,z,18)
        box(s*x,18,-52,3,1.4,98,steel)
        for a in [-1,1]:box(s*x+1.5*a,18,-52,.25,.24,98,gold)
    for z in range(-96,1,8):
        box(51*s,12,z,1,24,8,night)
        box(50*s,10,z,.6,16,6,lapis)
        box(49.6*s,10,z,.2,15,4,sea)
        for j in range(3):box(s*49.4,8+j*3,z,.2,.23,5,gold)
    for j in range(-5,6):
        x=j*9
        box(x,12,7 if s>0 else -103,9,24,.9,night)
        for i in range(5):
            box(x+i*1.5-3,11,6.4 if s>0 else -102,1.1,19-abs(i-2)*2,.6,steel)
            box(x+i*1.5-3,11,6 if s>0 else -101.6,.28,15-abs(i-2)*2,.1,sea,1)
# Ribbed vaulted roof with luminous skylights.
for i in range(-21,22):
    y=20+10*sqrt(max(0,1-(i/22)**2))
    box(i*2.4,y,-48,2.44,1.4,112,night if i%3 else ink)
    for z in [-12,-34,-58,-80,-98]:
        box(i*2.4,y-1,-48+(z+48),2.44,1.26,1.2,bronze)
        box(i*2.4,y-1.64,z,2.44,.16,.43,gold)
for z in [-22,-46,-69,-92]:
    post(0,z,18,11,.32,gold)
    for r in [1.5,3,4.4]:
        ring(0,17+r/2,z,r,.39,.48,gold)
        ring(0,16.64+r/2,z,r,.39,.23,mint,48,1)
# Lantern pool with a suspended crystal and small animated water jets.
box(0,.43,-46,13,.91,13,ink,0,True)
for r,y,c in [(8,.39,bronze),(7.7,.76,gold),(7.32,.92,cream),(7,.84,jade)]:
    ring(0,y,-46,r,.56,.48,c,96)
for j in range(-13,14):
    l=2*sqrt(49-(j*.5)**2)
    box(0,.98,-46+j*.5,l,.1,.5,rng.choice([sea,'48cecd','5ec8db']),1)
for i in range(8):
    a=i*pi/4
    for j in range(12):
        r=1.9+j*.36
        box(cos(a)*r,1.4+3*sin((j+1)*pi/13),-46+sin(a)*r,.32,.48,.32,mint,2)
for j in range(30):
    w=max(.34,4.3*(1-abs(j-14)/15))
    box(0,4.57+j*.34,-46,w,.35,w,'58deef' if j%3 else mint,2)
for i in range(4):box(0,1+i*.83,-46,5-i,.85,5-i,[gold,lapis,jade,bronze][i])
for s in [-1,1]:
    for i,z in enumerate([-26,-48,-70]):
        # Stalls face the central aisle, signs repeated above the canopies.
        x=21*s
        box(x,1,z,11,2,6.4,wood,0,True)
        for j in range(14):
            box(x-5.1+j*.78,1.12,z+3.24,.68,1.66,.15,bronze)
        for j in range(11):
            tone=cream if j%2 else (red if s<0 else jade)
            for a in range(6):box(x-5+j,6.55-a*.22,z-2.92+a*1.38,1, .32,1.5,tone)
            box(x-5+j,5.21,z+4.56,1,.71,.31,tone)
        for a in [-1,1]:
            post(x+a*5,z+2.8,0,5.6,.36,gold)
            post(x+a*5,z-2.8,0,6.8,.36,wood)
            lamp(x+a*4.4,2.5,z+2.9,1.3)
        for j in range(5):
            dx=x+j*1.75-3.5
            box(dx,2.2,z+2,1.6,.54,1.6,bronze)
            for u in range(3):
                for v in range(3):
                    color=rng.choice(['f66738','ffd16a','bc3151','8bc656'] if s<0 else ['d18441','f9c361','d99c51'])
                    a,b=dx+(u-1)*.45,z+2+(v-1)*.45
                    box(a,2.58,b,.4,.31,.4,color)
                    box(a,2.77,b,.27,.11,.26,color)
                    if s<0:
                        box(a,2.88,b,.06,.12,.06,wood)
                        box(a+.07,2.89,b,.17,.056,.09,'74b940')
                    else:
                        for m in [-1,1]:box(a+m*.08,2.83,b,.056,.056,.19,cream)
        sign('FRUTAS' if s<0 else 'PAN',x,7.43,z+3.85,4)
        for j in range(8):
            box(38*s,1.35,z+j*.7-2.4,4.7,.3,.61,wood)
        box(38*s,.68,z,4.7,1.35,5.6,bronze,0,True)
    for z in [-19,-41,-65,-88]:
        x=s*28
        box(x,.74,z,4,1.5,4,steel,0,True)
        box(x,1.51,z,4.26,.25,4.26,gold)
        post(x,z,1.5,4.5,.82,wood)
        for i in range(55):
            angle=rng.random()*pi*2;r=rng.uniform(0,2.8)
            box(x+r*cos(angle),7-r*.59+rng.random()*1.9,z+r*sin(angle),1.58,1.56,1.58,rng.choice(['0d625e','197f71','319179','3db593']))
        lamp(x,3,z+1.3,1.2)
# Platforms, tracks, terminal clock, brass turnstiles.
for j in range(-22,23):
    box(j*2,.14,-93,1.36,.28,11,wood)
for z in [-90,-96]:box(0,.25,z,93,.54,.48,steel)
box(0,.3,-87.1,99,.64,1.14,gold,0,True)
for x in range(-8,9,4):
    box(x,1,-83,1.16,2,3.55,steel,0,True)
    box(x,2.03,-83,1.16,.16,3.55,gold)
    box(x,1.8,-81.1,.64,.39,.12,mint,1)
for x,t in [(-31,'LONDRES'),(0,'METRO'),(31,'PUERTO')]:
    for s in [-1,1]:
        pillar(x+9*s,-86,11.55)
    box(x,11,-86,21,1.6,3,jade)
    sign(t,x,9.47,-84,6)
for i in range(60):
    a=i*pi/30
    box(3.38*cos(a),15+3.38*sin(a),-86,.38,.39,.34,cream if i%5==0 else gold,1 if i%5==0 else 0)
for i in range(11):
    box(i*.2,15+i*.15,-85.96,.27,.27,.35,mint,1)
    box(-i*.12,15+i*.1,-85.96,.27,.23,.35,cream,1)
sign('PLAZA ABISAL',0,12,-9,5)
sign('LAGO',0,11,-6,5,-1)
group='train'
for i in range(-2,3):
    x=17*i
    box(x,3.96,-93,16.4,5.8,6.4,red)
    box(x,6.8,-93,16.7,.86,6.56,cream)
    box(x,1.5,-93,16.48,1,6.6,ink)
    for j in range(-3,4):
        box(x+2*j,4.6,-89.74,1.76,2.45,.25,bronze)
        box(x+2*j,4.6,-89.55,1.49,2.13,.2,cream if (i+j)%2 else 'f4aa65',1)
    for j in [-6,6]:
        box(x+j,3.89,-89.46,1.94,4.9,.22,lapis)
        box(x+j,4.69,-89.29,1.41,2,.12,mint,1)
        box(x+j,.95,-90.5,2.6,1.6,1,night)
    box(x,2.88,-89.63,16.48,.26,.21,gold)
data=dict(unit=U,groups=G,walls=walls)
blob=json.dumps(data,separators=(',',':')).encode()
path=Path(sys.argv[1]) if len(sys.argv)>1 else Path('web/leviatham/abyss.b64')
if len(sys.argv)==1 and not path.parent.exists():path=Path(__file__).with_name('abyss.b64')
path.write_bytes(base64.b64encode(gzip.compress(blob,mtime=0)))
print({k:len(v)//8 for k,v in G.items()},path.stat().st_size)


