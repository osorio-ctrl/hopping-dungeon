"""Rest pose in voxels. +Y up, +Z forward, 40 cells to the metre."""
from sculpt import parts, use, line, oval, box, dot, gold, ivory, dark, boot, hair
from math import sin,cos,pi
import numpy as np

bones={}
pieces={}
def bone(name,parent,pivot,*objects):
    bones[name]=(parent,np.array(pivot,float))
    for obj in objects:
        pieces[obj]=name

def split(name,predicate,other):
    group=parts[name]
    parts[other]={p:group.pop(p) for p in list(group) if predicate(*p)}

# Close each joint independently. Interior voxels are revealed on flexion.
bone('Root',None,(0,0,0))
bone('Hips','Root',(0,22,0))
split('Vestido',lambda x,y,z:y<=26,'Falda')
bone('Skirt','Hips',(0,27,0),'Falda')
bone('Spine','Hips',(0,28,0),'Vestido')
bone('Head','Spine',(0,41,0),'Rostro','Cabello')
for s,label,side in [(-1,'I','R'),(1,'D','L')]:
    suffix='.'+side
    leg='Pierna.'+label
    arm='Brazo.'+label
    pony='Coleta.'+label
    split(leg,lambda x,y,z:y<6,'Boot'+suffix)
    split(leg,lambda x,y,z:y<13,'Shin'+suffix)
    bone('Thigh'+suffix,'Hips',(s*4.7,22,s*.75),leg)
    bone('Knee'+suffix,'Thigh'+suffix,(s*7.4,13,1+s*.75),'Shin'+suffix)
    bone('Foot'+suffix,'Knee'+suffix,(s*9,6,s*.75),'Boot'+suffix)
    use('Shin'+suffix)
    line((s*7,12,1+s*.75),(s*7,13,1+s*.75),2.8,dark[3])
    use('Boot'+suffix)
    line((s*9,5,s*.75),(s*9,6,s*.75),2.7,boot[2])
    split(arm,lambda x,y,z:z>=8,'Hand'+suffix)
    split(arm,lambda x,y,z:z>=4 or y<=29,'Forearm'+suffix)
    bone('Arm'+suffix,'Spine',(s*7,36,0),arm)
    bone('Elbow'+suffix,'Arm'+suffix,(s*10,28 if s<0 else 30,2),'Forearm'+suffix)
    bone('Wrist'+suffix,'Elbow'+suffix,(s*10,27 if s<0 else 34,11),'Hand'+suffix)
    use(arm)
    line((s*10,29 if s<0 else 30,2),(s*10,29 if s<0 else 30,2),2.55,ivory[3])
    use('Hand'+suffix)
    line((s*10,27 if s<0 else 33,8),(s*10,27 if s<0 else 33,9),2.51,boot[3])
    split(pony,lambda x,y,z:y<44,'Lock'+suffix)
    split('Lock'+suffix,lambda x,y,z:y<34,'Curl'+suffix)
    bone('Hair'+suffix,'Head',(s*10,57,-3),pony)
    bone('Lock'+suffix,'Hair'+suffix,(s*26,44,-6),'Lock'+suffix)
    bone('Curl'+suffix,'Lock'+suffix,(s*22,34,-4),'Curl'+suffix)
    for j,n,x,z,r in [(44,'Lock',26,-7,2.65),(34,'Curl',22,-4,2.1)]:
        use(n+suffix)
        line((s*x,j-1,z),(s*x,j,z),r,hair[3])
bone('Staff','Spine',(0,30.5,11),'Báculo')
bone('Ruby','Staff',(28,43.5,11),'Rubí')

# Each accessory has its own transform so that the effects travel with the cast.
def fx(name,parent,pivot):
    bone(name,parent,pivot,name)
    use(name)

fx('Stone','Root',(0,0,0))
for y,r in enumerate([14,14,13,13,12,12,10,10,9]):
    oval(0,y,-2,r,r*.72,['403954','504a68','686182','8987a3'][y//3 if y<8 else 3],3)
fx('Slash','Staff',(0,30.5,11))
for i in range(49):
    a=i*.038+.32
    line((30*cos(a),30+30*sin(a),11),(30*cos(a),30+30*sin(a),11),.72+1.2*sin(pi*i/48),'ffb22c')
    dot(32*cos(a),30+32*sin(a),11,'ffefae')
fx('Aura','Root',(0,0,0))
for i in range(160):
    a=i*pi/80
    dot(19*cos(a),0,19*sin(a),'ffcb45')
    if i%20<12:dot(21*cos(a),1,21*sin(a),'fff2af')
    if i%3==0:
        for phase in [0,pi]:
            t=a+phase
            dot(20*cos(t),a*9,20*sin(t),'ffe591')
            if i%12==0:dot(22*cos(t),a*9+2,22*sin(t),'fffbe8')
fx('Beam','Staff',(28,43.5,11))
for x in range(31,69):
    y=43.5+(x-28)*.35
    for j in range(-3,4):
        for k in range(-3,4):
            if j*j+k*k<10:
                dot(x,y+j,11+k,'fffddd' if j*j+k*k<5 else 'ffac25' if (x+j)%4 else 'ff7836')
    if x%8<4:
        dot(x,y+5,11,'ff7339')
        dot(x,y-5,11,'ffb931')
fx('Burst','Staff',(28,43.5,11))
for i in range(15):
    a=i*pi*2/15
    for r in range(6,12+5*(i%2)):
        dot(28+r*cos(a),43+r*sin(a),11+2*sin(3*a),'ffe995' if r<10 else 'ff9320')
fx('Shield','Spine',(0,33,21))
for i in range(180):
    a=i*pi/90
    for r in [25,26,28]:
        if r!=28 or i%30<20:dot(r*cos(a),33+r*sin(a),21,'aaffff' if r==26 else '27dcef')
    for r in [15,21]:
        if i%45<28:dot(r*cos(a),33+r*sin(a),23,'60faff')
    if i%30==0:
        for j in range(4):
            for sign in [-1,1]:
                for d in [-1,1]:dot(20*cos(a)+sign*j,33+20*sin(a)+d*(3-j),24,'dfffff')
fx('Wave','Root',(0,0,0))
for j in range(-36,40):
    for s in [-1,1]:
        x=s*(16+2*sin(j*.45))
        y=1.9*sin(j*.29)
        line((x,y,j),(x,y,j),1.54,'22c5d8')
        dot(x,y+2,j,'a8ffff')
        if j%6==0:dot(x*1.15,y+4,j,'bfffff')
    if j%3:
        dot(25*sin(j),-2,j,'128ebe')
        dot(-23*sin(j),-2,j,'31bddd')
fx('Spray','Root',(0,0,0))
for i in range(24):
    dot(21*cos(i),2+(i*5)%9,31*sin(2*i),'aaffff')
# Thin lids cover the eye pixels during meditation and rest.
fx('Lids','Head',(0,49,9))
for side in [-1,1]:
    for x in range(3,8):
        for y in range(46,52):
            closed = y==48 if x<7 else y==49
            dot(side*x,y,10,'382238' if closed else 'ffcc98')
