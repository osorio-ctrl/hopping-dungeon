"""Coordinates use the Errante's 1/40 design grid and bind pose."""
from math import sin, cos
from town import roll

skins=[0xffefd9,0xf7d4ab,0xeeb993,0xd39268,0xb97753,0x99593e,0x784432,0x57302b]
hairs=[0x322735,0x5c3732,0x934836,0xecc681,0x392e34,0x342525,0x784054,0xb86943,0x384955,0xd6ebea,0x7bb9cd,0xf8e7ce]
eyeColors=[0x9e5931,0x459e92,0x5877ab,0x936597,0xb47b27,0x466453,0x604337]
dyes={
    'pan':[0x995336,0xfbe5bc,0xeaa353,0x552f31], 'cocina':[0x624043,0xffefda,0xa34235,0x33303a],
    'tienda':[0x30665c,0xf2d8b1,0xe0ab59,0x412c33], 'clero':[0x322e43,0x433c53,0xffe5a6,0x222032],
    'uniforme':[0x283f5c,0x374f71,0xe8b865,0x20263a], 'preso':[0x9e512e,0xe1934c,0x41292a,0x503934],
    'docente':[0x663454,0xdbc4b1,0xc69553,0x3e3445], 'estudio':[0x384967,0x647da0,0xb75042,0x262837],
    'campo':[0x455f4b,0xcfa866,0xb95d3a,0x593d31], 'taller':[0x465967,0x849599,0xe39a40,0x313440],
    'mar':[0x274561,0xede7d7,0xcc5341,0x263b52], 'traje':[0x424053,0x686175,0x8fb7ba,0x302c36],
    'rescate':[0xb03b2e,0x852e27,0xffc25f,0x393740], 'bata':[0xe3e6d9,0xfff6df,0x389793,0x345664],
    'escena':[0x8b354f,0xeeb971,0x7fb5a8,0x44293c], 'correo':[0x305675,0x4f7c90,0xf5ca75,0x2d3e51],
    'calle':[0x336969,0x639881,0xf5d093,0x40333a]
}
def tone(c,f):
    return (min(255,int((c>>16)*f))<<16)|(min(255,int(((c>>8)&255)*f))<<8)|min(255,int((c&255)*f))

def wardrobe(c):
    suit=c['suit']
    kind=c['kind']
    skin=skins[c['skin']]
    hair=hairs[c['hair']] if c['age']<62 else [0xc6bdb4,0xf2eadd,0x968b87][c['id']%3]
    swatch=dyes[suit]
    if suit in ['calle','escena','tienda','docente'] and c['id']%3!=0:
        swatch=dyes[['tienda','docente','campo','escena','calle','traje','correo'][roll(c['id'],12,7)]]
    dye=tone(swatch[0],0.90+roll(c['id'],13,20)/100)
    trim=swatch[2]
    serial=c['id']*1879%4096
    enamel=((64+(serial>>8)*12)<<16)|((64+((serial>>4)&15)*12)<<8)|(64+(serial&15)*12)
    p={'snow':tone(hair,1.13),'ivory':hair,'flax':tone(hair,0.83),'shade':tone(hair,0.71),
       'face':skin,'cheek':tone(skin,0.96),'umber':dye,'fold':tone(dye,0.82),'bark':tone(dye,1.08),
       'light':0xffe4ad,'gold':trim,'leather':tone(trim,0.81),'deep':swatch[3],'coal':swatch[3],
       'pants':swatch[3],'trim':tone(swatch[3],0.79),'teal':trim,'moss':enamel,'sleeve':swatch[1],
       'cuff':tone(swatch[1],0.78),'cream':0xfff4d9,'rose':0xe59d8c,'metal':0xd7af63,'glass':0x403139,
       'wing':0x84c8df if kind=='Ave' else 0xeee4d2,'tip':0x3e5a76,'accent':enamel}
    pieces=[]
    for s in [-1,1]:
        if kind=='Humano':
            pieces.append([7.52*s,47,0.9,1,1.54,1.15,3,'cheek',4])
        if kind in ['Liebre','Felino','Zorro','Dragón']:
            length=12 if kind=='Liebre' else 6
            for j in range(length):
                t=j/length
                x=s*(5.7+(3.3 if kind=='Liebre' else 2.3)*t)
                r=2.7-2.08*t
                pieces.append([x,55+j,0,r,1.52,r,3,'flax' if t>0.77 else 'ivory',4])
                pieces.append([x,55+j,r-0.2,r*0.55,0.91,0.45,3,'rose',4])
        if kind in ['Dragón','Ciervo']:
            for j in range(13):
                x=s*(5.2+0.52*j+1.15*sin(j*0.47))
                y=55+0.88*j
                r=1.48-0.065*j
                pieces.append([x,y,-2,r,1.1,r,3,'metal' if kind=='Dragón' else 'flax',4])
                if j in [6,9]:
                    for h in range(5):
                        pieces.append([x+s*(h+1)*0.94,y+h*0.5,-2,1,0.96,0.9,3,'metal' if kind=='Dragón' else 'ivory',4])
        if kind in ['Polilla','Ave']:
            for j in range(7):
                x=s*(7.5+1.2*j)
                y=36-1.26*j
                for k in range(10):
                    r=1.9-0.12*k
                    pieces.append([x+s*k*0.29,y-k*1.72,-5.1-0.58*k,r,2,1.25,3,
                                  'tip' if k==9 or (kind=='Polilla' and k==6 and j%2==0) else 'cream' if j%2==0 else 'wing',3])
            if kind=='Polilla':
                for j in range(12):
                    pieces.append([s*(4+0.49*j),56+j,-1,0.76+sin(j*0.27),1.3,0.85,3,'tip',4])
        if c['glasses']:
            for j in range(32):
                a=j*0.19634954
                pieces.append([s*3.37+2.91*sin(a),47.7+2.38*cos(a),8.1,0.35,0.36,0.43,3,'glass',4])
            pieces.append([s*6.49,48,5.3,0.45,0.49,3,3,'glass',4])
            pieces.append([0,47.8,8.1,0.86,0.39,0.43,3,'metal',4])
        if c['cut']==2:
            pieces.append([s*6,53,-6,4,4,4,2.2,'ivory',4])
        if c['cut']==3:
            for j in range(8):
                pieces.append([s*(0.5+j*1.01),54+2*sin(0.41*j),5,1.9,2.26,2,2.1,'snow' if j%2 else 'ivory',4])
        if c['age']>66 and c['id']%2==0:
            pieces.append([s*2.5,42.92,6,2.4,1.15,1.1,3,'ivory',4])
    if kind in ['Zorro','Felino','Dragón','Liebre']:
        for j in range(5 if kind=='Liebre' else 19):
            size=2.25+sin(0.23*j) if kind!='Felino' else 1.13
            pieces.append([7*sin(j*0.12),23+0.059*j*j-0.86*j,-4-j*0.98,size,size,size,2.8,'cream' if j>14 else 'flax',1])
            if kind=='Dragón' and j%3==1:
                pieces.append([7*sin(j*0.12),25.56+0.059*j*j-0.86*j,-4-j*0.98,1,1.7,1.1,2,'metal',1])
    if suit in ['uniforme','pan','cocina','mar','correo','rescate','campo','taller']:
        hat='cream' if suit in ['cocina','mar'] else 'metal' if suit in ['taller','campo'] else 'umber'
        pieces.append([0,58,0,10,2.3,9,3,hat,4])
        pieces.append([0,58,6,14 if suit=='campo' else 8,0.73,5,3,'trim' if suit=='uniforme' else hat,4])
        pieces.append([0,60,0,9.35,2.6,8,2.6,hat,4])
        if suit=='cocina':
            for j in range(5):
                pieces.append([3.3*j-6.6,62,0,2.91,3.2,7.4,2.7,'cream',4])
        pieces.append([0,59,8.6,1.7,1.72,0.65,2,'metal',4])
    if suit in ['pan','cocina','tienda','clero','bata']:
        for side in [-1,1]:
            joint=7 if side<0 else 19
            length=13 if suit=='clero' else 8 if suit=='bata' else 6
            for k in range(length):
                band=k==length-2
                dyeName='gold' if band else 'fold' if suit=='clero' else 'umber'
                pieces.append([side*(3.5+k*0.10),25-k,3.85,3.82+k*0.066,0.86,0.78,5,dyeName,joint if k<10 else joint+1])
                if suit in ['clero','bata']:
                    pieces.append([side*(3.5+k*0.10),25-k,-3.88,3.7+k*0.065,0.86,1.24,5,dyeName,joint if k<10 else joint+1])
                    pieces.append([side*(6.55+k*0.16),25-k,0,1,0.86,4.1,5,dyeName,joint if k<10 else joint+1])
    if suit=='estudio':
        pieces.append([0,32,-7.38,6.6,7.7,3.7,4,'trim',3])
        pieces.append([0,31,-10.5,5,3,1.5,4,'bark',3])
    if suit=='clero':
        pieces.append([0,40,5,1.72,1.28,1.1,4,'cream',3])
    return {'palette':p,'pieces':pieces,'kind':kind,'cut':c['cut'],'suit':suit,'eye':eyeColors[c['eyes']]}

def textile(suit,s,x,y,z,t,a,old):
    if s!=0:
        if t>0.87:
            return 'deep' if t>0.95 else 'gold'
        if suit=='uniforme' and t<0.24 and abs(x)>9:
            return 'metal'
        if suit=='mar' and int(y/2)%2==0:
            return 'tip'
        return 'sleeve' if cos(a*6)>-0.68 else 'cuff'
    if t>0.94:
        return 'trim'
    if z>0 and t<0.23 and abs(x)<(0.24-t)*18:
        return 'cream'
    if suit in ['pan','cocina','tienda','campo','taller']:
        if t<0.42 and abs(abs(x)-3.6)>0.75:
            return 'sleeve'
        if z>0 and 0.61<t and t<0.68 and abs(x)<3.7:
            return 'metal'
        if suit=='pan' and (int(abs(x)*1.4)%4==0 or int(y*1.4)%4==0):
            return 'bark'
        return 'fold' if abs(x)>5.7 else 'umber'
    if suit=='clero' and z>0 and abs(abs(x)-3)<0.87:
        return 'metal'
    if suit in ['uniforme','rescate','traje','correo','bata','estudio','docente']:
        if t>0.84 and suit=='rescate':
            return 'gold'
        if z>0 and abs(x)<0.82:
            return 'gold' if int(y*1.4)%4==0 else 'fold'
        if z>0 and abs(x-3.65)<1.46 and 0.43<t and t<0.56:
            return 'gold'
        return 'umber' if cos(a*8)>-0.81 else 'fold'
    return old
