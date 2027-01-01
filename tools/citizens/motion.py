"""A separate angular spring, stride and expression for each citizen."""
from math import atan2, sin, cos, exp
def steer(yaw,rate,goal,dt):
    gap=atan2(sin(goal-yaw),cos(goal-yaw))
    rate+=(max(-3.3,min(3.3,4.3*gap))-rate)*(1-exp(-dt*8))
    return [yaw+rate*dt,rate,max(-1.4,min(1.4,gap))]
def gestures(activity,role,age,t,rate,walking):
    beat=sin(t*3.9)
    breath=sin(t*1.9)
    pitch=0.12 if age>=65 else 0.015
    pitch+=breath*0.018
    nod=0
    left=0
    right=0
    mouth=0
    joy=0
    sleep=0
    if not walking:
        if activity in ['Familia','Conversar','Sacerdote','Docente','Profesor','Guía','Tendero','Cliente','Policía','Funcionario']:
            mouth=max(0,sin(8*t)+sin(15*t))*2.4
            joy=0.32+breath*0.14
            nod=0.09*beat
            right=0.65+0.46*beat
            left=0.28+0.21*breath
        elif activity in ['Desayunar','Cenar','Almorzar','Comensal']:
            right=1.12+0.69*breath
            pitch+=0.16
            nod=0.17*breath
            mouth=max(0,beat)*2.4
        elif activity=='Bañarse':
            left=1.85+0.33*beat
            right=1.85-0.33*beat
            nod=0.19
        elif activity=='Despertar':
            left=2.37+breath*0.29
            right=left
            nod=-0.25
        elif activity=='Dormir':
            sleep=1
            nod=0.35
        elif activity in ['Descansar','Creyente','Preso','Jubilado']:
            nod=0.27
            left=0.41
            right=0.41
        elif activity in ['Panadero','Cocinero','Mecánico','Carpintero','Alfarero']:
            pitch+=0.26+0.11*beat
            left=0.86+0.32*beat
            right=left if role=='Panadero' else 0.86-0.32*beat
        elif activity!='Reposo':
            pitch+=0.12
            left=0.56+0.18*beat
            right=0.76-0.26*beat
            nod=0.16
    return [pitch,nod,left,right,mouth,joy,sleep,rate*0.085]

def waypoint(x,z,seed,time,valid):
    for k in range(14):
        a=seed+time*0.49+k*2.4
        length=1.2+0.33*(k%10)
        dx=length*sin(a)
        dz=length*cos(a)
        clear=True
        for j in range(12):
            if not valid(x+dx*(j+1)/12,z+dz*(j+1)/12):
                clear=False
                break
        if clear:
            return [x+dx,z+dz]
    return [x,z]

def approach(x,z,target,yaw,pace,dt):
    dx=target[0]-x
    dz=target[1]-z
    goal=atan2(dx,dz)
    speed=pace*max(0,cos(goal-yaw))*min(1,2*(dx*dx+dz*dz))
    return [x+speed*dt*sin(goal),z+speed*dt*cos(goal),speed,goal]
