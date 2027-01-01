"""Build the Echo Lake lift and Mercado street furniture on the mage's 56.25 mm grid.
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
# The city mesh owns the paving. Two rows of open striped market stalls.
for s in [-1,1]:
    for i,z in enumerate([14,31]):
        # Stalls face the central aisle, signs repeated above the canopies.
        x=20*s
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
        sign('FRUTAS' if s<0 else 'PAN',x,7.43,z+3.85,3)

    for x,z in [(9*s,11),(9*s,31),(30*s,22)]:
        post(x,z,0,5,.28,'283d44',0,True)
        for y,w in [(.3,.85),(.68,.58),(.86,.44),(4.67,.63),(5,.89)]:
            box(x,y,z,w,.24,w,bronze)
            box(x,y+.14,z,w,.06,w,gold)
        lamp(x,5.12,z,1.3)
        for side in [-1,1]:
            box(x+side*.61,4.49,z,1.22,.17,.22,'283d44')
            lamp(x+side*1.19,4.58,z,.86)
    # Slatted benches with cast iron feet and planters.
    for x,z in [(s*10,22),(s*34,17),(s*34,27)]:
        for k in [-1,1]:
            box(x,.48,z+2*k,1.62,.91,.26,ink)
            box(x+s*.74,1.37,z+2*k,.18,1.85,.24,ink)
            box(x,.96,z+3.63*k,1.86,1.92,1.86,'826557',0,True)
            for y in [.19,1.58,1.85]:box(x,y,z+3.63*k,2,.18,2,'d2b985')
            for j in range(19):
                u=x+rng.uniform(-.8,.8);v=z+3.63*k+rng.uniform(-.8,.8)
                box(u,2,v,.52,.49,.51,rng.choice(['306042','60894b','52814c']))
                box(u,rng.uniform(2.22,2.46),v,.26,.26,.27,rng.choice(['ee7165','fabb45','fff6ba']))
        for i in range(5):
            box(x+s*(i-2)*.32,.94,z,.27,.17,4.92,'a46340')
            box(x+s*(.74+.03*i),1.22+.26*i,z,.15,.19,4.92,'8b5232')
        walls.append([x,z,.92,2.46])
# Victorian station clock, exterior only. No walls across the square.
group='platform'
for side in [-1,1]:
    x=side*14
    post(x,5.5,0,8,.43,ink)
    for y,w,h in [(.6,1,1.2),(1.25,.8,.15),(6.45,.67,.28),(7.9,.84,.42)]:
        box(x,y,5.5,w,h,w,bronze)
        box(x,y+h/2,5.5,w,.11,w,gold)
    lamp(x,8.21,5.5,1.2)
    box(side*10.5,6.7,5.5,7,.24,.35,ink)
    for j in range(6):
        box(side*(13.61-j*.32),5.2+j*.28,5.5,.52,.36,.25,bronze)
    sign('METRO',side*10,5.71,5.5,3)
    for j in range(16):
        l=2*sqrt(1-((j-7.5)/8)**2)
        box(x,8+(j-7.5)*.17,5.5,l*1.37,.18,.52,gold)
        box(x,8+(j-7.5)*.15,5.5,l*1.2,.16,.61,cream)
    for j in range(12):
        a=j*pi/6
        box(x+cos(a),8+sin(a),5.87,.125,.16,.1,night)
    for j in range(7):
        box(x+j*.095,8+j*.1,5.92,.16,.16,.11,night)
        box(x-j*.092,8+j*.04,5.92,.16,.16,.11,night)
    for j in range(-36,37):
        box(j*.5,.057,side*3.46,.39,.112,.36,'edb147')
# Free-standing access pavilions sit on the native street pavers.
group='entrance'
for side in [-1,1]:
    x=3.63*side
    post(x,0,0,6.12,.47,'234139')
    for y,w,h,c in [(.42,1.04,.84,'796049'),(1.06,.81,.56,'365447'),(1.44,.67,.12,gold),(5.39,.71,.14,gold),(5.67,.83,.45,bronze)]:
        box(x,y,0,w,h,w,c)
    for i in range(5):
        box(x-side*(.4+i*.29),4.58+.28*i,0,.33,.33,.38,'224137')
    for a in [-1,1]:
        lamp(x,3.24,.48*a,.95)
        for j in range(14):
            box(x,.93,a*(.56+j*.23),.12,1.84,.11,'20443c')
            box(x,1.83,a*(.56+j*.23),.19,.12,.25,gold)
        post(x,3.75*a,0,2.09,.34,'24453a')
        lamp(x,2.2,3.75*a,.64)
for j in range(5):
    box(0,5.98+j*.17,0,8.8-.32*j,.18,1.86-.32*j,'294a43' if j%2 else gold)
for a in [-1,1]:sign('METRO',0,5.23,a*.27,3,a)
# One car on the original character grid. Axles run 7.6 m apart.
group='train'
ink='1d2531';red='a82f30';cream='ebd9b0';gold='d4a259'
for y,w,h,d,c in [(1.03,11.8,.73,4.53,ink),(1.47,12.17,.29,4.95,bronze),
    (2.38,12.12,1.65,4.97,red),(3.03,12.28,.17,5.11,gold),
    (4.22,12.03,2.24,4.86,cream),(5.28,12.21,.33,5.04,red),(5.49,12.3,.19,5.12,ink)]:
    box(0,y,0,w,h,d,c)
for k in range(6):
    box(0,5.64+k*.12,0,12.13-.13*k,.15,4.87-.48*k,'4e5965')
for u in [-3,0,3]:
    box(u,6.4,0,1.91,.44,1.62,ink)
    for k in range(9):box(u-.8+k*.2,6.63,0,.12,.085,1.53,'828d8e')
for s in [-1,1]:
    box(0,1.91,2.51*s,12.11,.13,.13,cream)
    for j in range(-13,14):
        box(j*.437,2.15,2.52*s,.09,.09,.11,gold)
    for i in range(-3,4):
        x=i*1.66;door=abs(i)==2
        if door:
            box(x,3.34,2.54*s,1.65,3.79,.18,ink)
            for k in [-1,1]:
                box(x+k*.384,3.35,2.64*s,.70,3.58,.095,'952e2c')
                box(x+k*.384,4.24,2.71*s,.57,1.49,.11,'254254')
                box(x+k*.16,3.05,2.71*s,.09,.55,.09,gold)
                box(x,1.44,2.58*s,1.72,.098,.52,'7c8686')
        else:
            box(x,4.18,2.46*s,1.5,1.92,.14,bronze)
            box(x,4.18,2.54*s,1.35,1.74,.12,'234059')
            box(x,4.71,2.62*s,1.28,.55,.07,'557782')
            for h in [3.33,4.49,5.06]:box(x,h,2.61*s,1.49,.09,.13,gold)
            for j in range(5):box(x-.54+j*.14,3.56+j*.14,2.61*s,.13,.16,.07,'496478')
    for x in [-3.8,3.8]:
        for k in [-1,1]:
            for j in range(9):
                w=sqrt(1-((j-4)/4.5)**2)
                box(x+.72*k,.69+.147*(j-4),s*1.77,w*1.31,.16,.51,ink)
                box(x+.72*k,.69+.124*(j-4),s*2.07,w,.14,.12,'70818a')
            box(x+.72*k,.69,2.18*s,.47,.47,.22,bronze)
        box(x,.93,s*2.32,2.68,.27,.25,'38404b')
    for k in [-1,1]:
        box(6.06*s,4.13,k*1.07,.18,1.91,2.06,ink)
        box(6.17*s,4.13,k*1.07,.09,1.63,1.86,'36576c')
        box(6.23*s,4.64,k*1.07,.08,.5,1.84,'688995')
        box(6.15*s,2.38,k*1.61,.25,.81,.81,ink)
        box(6.32*s,2.38,k*1.61,.13,.53,.53,'ffda7e',1)
        for j in range(5):box(6.13*s,2.53-j*.113,k*(.51-j*.12),.16,.125,.23,gold)
    box(s*6.21,1.07,0,.7,.47,1.12,ink)
data=dict(unit=U,groups=G,walls=walls)
blob=json.dumps(data,separators=(',',':')).encode()
path=Path(sys.argv[1]) if len(sys.argv)>1 else Path('web/leviatham/abyss.b64')
if len(sys.argv)==1 and not path.parent.exists():path=Path(__file__).with_name('abyss.b64')
path.write_bytes(base64.b64encode(gzip.compress(blob,mtime=0)))
print({k:len(v)//8 for k,v in G.items()},path.stat().st_size)



