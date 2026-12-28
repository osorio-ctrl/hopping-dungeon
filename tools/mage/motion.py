"""Periodic choreography. Angles in degrees, t is normalized clip time."""
from math import pi,cos,sin,sqrt,atan2,degrees
import numpy as np
from scipy.spatial.transform import Rotation
from rig import bones

clips = dict(Idle=2.5, Run=.75, Jump=1.25, Attack=1, Dodge=1.25, Sit=2.5,
             Charge=2, Spell=1.75, Shield=1.5, Fly=2, Fall=1.25, Swim=1.5)
pos={k:p for k,(_,p) in bones.items()}
identity=np.eye(3)
def rot(x=0,y=0,z=0):
    return Rotation.from_euler('xyz',[x,y,z],degrees=True).as_matrix()
def unit(v):
    return v/max(1e-7,np.linalg.norm(v))
def aim(a,b):
    a,b=unit(a),unit(b)
    axis=np.cross(a,b)
    return Rotation.from_rotvec(unit(axis)*atan2(np.linalg.norm(axis),a@b)).as_matrix()
def smooth(t,a,b):
    f=min(1,max(0,(t-a)/(b-a)))
    return f*f*(3-2*f)
def window(t,a,b,c,d):
    return smooth(t,a,b)*(1-smooth(t,c,d))

def pose(name,t):
    # Local offsets and transforms in the hierarchy, before conversion to metres.
    P={n:p-pos.get(parent,0) for n,(parent,p) in bones.items()}
    R={n:identity for n in bones}
    S={n:np.full(3,.0001 if n in effects else 1.) for n in bones}
    def show(n,k=1):
        S[n]=np.full(3,max(.0001,k))
    a=2*pi*t
    w,c=sin(a),cos(a)
    h=.34*w
    roll=twist=lean=hip=skirt=wind=0
    neck=1.7*w
    look=3*c
    staff=np.array([0.,30.5+.55*w,11.])
    sr=rot(z=1.8*c)
    free={}
    legs={}
    for s in (-1,1):legs[s]=(-2-1.6*c,4+3.2*c,0)
    if name=='Run':
        h=-.58+1.8*w*w
        lean=19+3*sin(a*2)
        twist=13*w
        wind=55
        neck=-13
        staff=np.array([1.2*w,31+1.6*sin(a*2),11])
        sr=rot(0,-24+10*c,-25+6*w)
        for s in (-1,1):
            bend=12+89*max(0,s*c)**2
            legs[s]=(-14+s*53*w-18*max(0,s*c),bend,-12*s)
        skirt=-13+4*sin(2*a)
    elif name=='Jump':
        flight=max(0,1-((t-.50)/.325)**2)
        squat=window(t,.0,.13,.14,.24)+window(t,.76,.84,.88,1)
        tuck=window(t,.16,.39,.56,.83)
        h=26*flight-4.7*squat
        lean=23*squat-9*tuck
        wind=23*tuck-33*sin(2*a)*tuck
        skirt=-26*tuck
        legs[-1]=(-44*squat-75*tuck,85*squat+85*tuck,0)
        legs[1]=(-44*squat+13*tuck,85*squat+33*tuck,0)
        staff[1]+=8*tuck-3*squat
        sr=rot(0,-18*tuck,27*tuck)
    elif name=='Attack':
        load=window(t,0,.24,.25,.48)
        strike=window(t,.25,.49,.58,.96)
        h=-2*load-3*strike
        twist=48*load-48*strike
        lean=-9*load+30*strike
        roll=-9*load+12*strike
        look=-twist*.62
        staff=np.array([0.,31+10*load-4*strike,11.5])
        sr=rot(0,-18*strike,37*load-47*strike)
        legs[-1]=(-33*load+19*strike,54*load+20*strike,-8*strike)
        legs[1]=(-23*load-58*strike,43*load+75*strike,7*strike)
        wind=32*strike
        show('Slash',window(t,.29,.43,.5,.63))
    elif name=='Dodge':
        slide=window(t,.05,.31,.6,.97)
        h=-14*slide
        P['Root']=np.array([0,0,-11*slide])
        lean=-59*slide
        neck=37*slide
        roll=12*slide
        skirt=-53*slide
        wind=-30*slide
        legs[-1]=(-78*slide,9*slide,-6*slide)
        legs[1]=(-90*slide,118*slide,34*slide)
        sr=rot(0,-20*slide,13*slide)
        staff[1]+=5*slide
        if slide:
            free[-1]=[-14,24,5-8*slide]
    elif name=='Sit':
        h=-10.2
        lean=4+2*w
        skirt=-54
        neck=10+2*c
        legs={s:(-87,82,0) for s in (-1,1)}
        staff=np.array([0.,25.5+.22*w,10.2])
        sr=rot(z=-19)
        show('Stone')
    elif name=='Charge':
        power=.5-.5*c
        h=2+7*power
        lean=-6*power
        neck=-12*power
        wind=15+28*power
        legs={s:(3+6*s,8+8*power,-7*s) for s in (-1,1)}
        staff=np.array([0.,31+2*power,13])
        sr=rot(z=68)
        show('Aura',.8+.24*power)
        R['Aura']=rot(y=360*t)
        P['Aura']=np.array([0,1+2*power,0])
    elif name=='Spell':
        ready=window(t,0,.22,.27,.42)
        blast=window(t,.24,.41,.7,.98)
        recoil=window(t,.38,.45,.45,.58)
        lean=-12*ready+11*blast-14*recoil
        twist=-8*blast
        look=7*blast
        h=-2.7*blast
        wind=61*blast
        staff=np.array([0,31+8*ready+4*blast,11-3*blast-2*recoil])
        sr=rot(0,-49*blast,25*ready-19.3*blast)
        legs[-1]=(15*blast,18*blast,-9*blast)
        legs[1]=(-44*blast,64*blast,13*blast)
        show('Beam',window(t,.4,.51,.66,.79))
        show('Burst',window(t,.34,.43,.72,.82)*(1+.14*sin(9*a)))
    elif name=='Shield':
        guard=window(t,.02,.23,.7,.98)
        hit=window(t,.4,.48,.48,.68)
        lean=15*guard-16*hit
        h=-5*guard
        legs={s:(-44*guard,86*guard,4*s*guard) for s in (-1,1)}
        staff[1]+=4*guard
        sr=rot(0,0,20*guard)
        show('Shield',guard*(1+.08*hit))
        R['Shield']=rot(-lean,0,360*t)
        P['Shield']=np.array([0,6,23-4*hit])
    elif name=='Fly':
        h=10+2.6*w
        hip=77+3*c
        neck=-63+2*w
        wind=68
        legs={s:(s*12*c,13+8*s*w,0) for s in (-1,1)}
        staff=np.array([-14.,26.,6.])
        sr=rot(0,6,-125)
        free[1]=[9,51,7]
    elif name=='Fall':
        h=10+1.7*w
        lean=-13+6*w
        roll=7*c
        neck=13
        wind=131
        skirt=7*sin(2*a)
        legs={s:(-29+23*s*c,46+23*s*w,10*s) for s in (-1,1)}
        free={s:[23*s,40+4*s*w,2] for s in (-1,1)}
        show('Staff',0)
    elif name=='Swim':
        h=-6+1.3*cos(a*2)
        hip=87
        twist=10*w
        neck=-67+6*sin(2*a)
        look=-18+9*w
        wind=72
        legs={s:(s*15*sin(2*a),15+14*s*cos(2*a),0) for s in (-1,1)}
        for s in (-1,1):
            free[s]=[s*(10+2*c*c),36+15*s*c,14*s*w]
        show('Staff',0)
        show('Wave')
        show('Spray',.95+.07*w)
        P['Wave']=np.array([0,15+w,-3*c])
        P['Spray']=np.array([0,15+3*sin(2*a),-5*w])
    if name in ('Sit','Charge'):
        S['Lids']=np.array([1.,1.,.64])
    P['Hips']=np.array([0.,22+h,0])
    R['Hips']=rot(hip)
    R['Spine']=rot(lean,twist,roll)
    R['Skirt']=rot(skirt)
    R['Head']=rot(neck,look,-roll*.42)
    P['Staff']=staff-pos['Spine']
    R['Staff']=sr
    R['Ruby']=rot(y=360*t)
    for s,suf in [(-1,'.R'),(1,'.L')]:
        thigh,knee,side=legs[s]
        R['Thigh'+suf]=rot(thigh,0,side)
        R['Knee'+suf]=rot(knee)
        R['Foot'+suf]=rot(-min(52,max(-45,(thigh+knee)*.78)))
        R['Hair'+suf]=rot(wind*.7+5*sin(a-.5*s),2*c,s*(5+3*w)-roll*.5)
        R['Lock'+suf]=rot(.23*wind+7*sin(a-1.2),4*c,s*(3+5*sin(a-.7)))
        R['Curl'+suf]=rot(9*sin(a-1.9),7*c,6*s*cos(a-1.5))
        # Solve the two-link chain from the grip, in the spine coordinate frame.
        arm,elbow,wrist=[b+suf for b in ('Arm','Elbow','Wrist')]
        anchor=pos[arm]
        span=.42 if name=='Charge' else .66 if name=='Spell' else 1.
        grip=staff+sr@((pos[wrist]-pos['Staff'])*span)
        if name=='Fly':grip=staff
        if s in free:
            target=np.array(free[s])
            grip=target if name!='Dodge' else grip*(1-slide)+target*slide
        d=grip-anchor
        l=max(.01,np.linalg.norm(d))
        u=unit(d)
        pole=np.array([s*.68,-1.,-.65])
        v=unit(pole-u*(pole@u))
        A,B=P[elbow],P[wrist]
        l1,l2=np.linalg.norm(A),np.linalg.norm(B)
        x=(l*l+l1*l1-l2*l2)/(2*l)
        a1=u*x+v*sqrt(max(0,l1*l1-x*x))
        a2=d-a1
        r1,r2=aim(A,a1),aim(B,a2)
        R[arm]=r1
        R[elbow]=r1.T@r2
        P[elbow]=r1.T@a1
        P[wrist]=r2.T@a2
        R[wrist]=r2.T@sr if s not in free or name=='Dodge' else identity
    return P,R,S

effects=['Stone','Slash','Aura','Beam','Burst','Shield','Wave','Spray','Lids']
