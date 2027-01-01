"""Facade kits and guest-room bays. In each bay +z faces the corridor."""
from fittings import *
def fronts():
    for field,col,symbol in [('Urgencias','007e89','cross'),('Comisaría','213e69','shield'),('Claustro','94462e','book'),('Lectura','386050','book'),('Recepción','523544','star'),('Parking','354958','P'),('Ventas','ae4628','shade'),('Bomberos','9b3229','shield'),('Fábrica','496572','gear')]:
        start(field,166,39,58)
        b(0,0,0,166,5,58,ink,7);b(0,5,0,166,3,58,edge,7)
        b(0,8,-19,156,23,14,col);b(0,31,-19,161,4,15,white)
        for x in [-65,-51,-37,37,51,65]:b(x,12,-11,8,14,3,glass if symbol!='shade' else white,3)
        if symbol=='shield':
            for y in range(5):b(0,9+4*y,-8,7+4*y,4,5,edge,7)
            b(0,17,-5,9,10,2,col);b(0,20,-3,15,4,2,white)
        if symbol=='cross':
            b(0,10,-9,7,21,5,white,3);b(0,17,-9,21,7,5,white,3)
        if symbol=='book':
            for i in range(6):b((i-2.5)*5,15-abs(i-2.5),-10,4,12+i%3,6,books[i])
        if symbol=='P':
            b(-7,9,-8,5,20,4,white)
            for y in [15,25]:b(0,y,-8,14,4,4,white)
            b(6,15,-8,4,14,4,white)
        if symbol in ('gear','star'):
            for x in [-17,0,17]:
                for y in range(5):b(x,11+4*y,-10,13-abs(2-y)*5,4,6,edge,7)
        if symbol=='shade':
            for i in range(16):b((i-7.5)*10,8,5,10,3,45,col if i%2 else white)
    start('Persiana de garaje',124,116,13)
    b(0,0,0,124,116,10,ink)
    for i in range(19):b(0,2+i*6,5,110,5,3,steel if i!=12 else glass)
    for x in [-58,58]:
        for j in range(10):b(x,j*10,5,7,6,3,edge if j%2 else ink)
    start('Galería de cristal',100,105,9)
    b(0,0,0,100,105,6,'396273',7)
    for i in range(4):
        for j in range(3):
            x=i*25-37.5;y=2+j*35
            b(x,y,3,22,32,2,'78a5b0' if (i+j)%3 else 'bbd9d5',7)
            b(x-5,y,4,4,32,1,'dcebe4',7)
def hotels():
    # Two irregular sites. A row on the straight wing of each footprint.
    result={}
    for key,(ox,oz,ux,uz,length,depth,count) in {
        'V0113':(31.5,-15.1,-.327,.945,39,5.75,5),
        'V1349':(18.95,-14.15,1,0,11.4,8,2),
        'annex':(32.92,13.64,-1,0,15.7,7.45,2)
    }.items():
        step=length/count
        def pt(x,z):return [round(ox+x*ux-z*uz,4),round(oz+x*uz+z*ux,4)]
        walls=[];rooms=[]
        for i in range(count):
            a=i*step;e=a+step
            rooms.append([pt(a,0),pt(e,0),pt(e,depth),pt(a,depth)])
            walls.append([pt(a,depth),pt(e,depth),True])
            walls.append([pt(a,0),pt(a,depth),False])
        walls.extend([[pt(length,0),pt(length,depth),False],[pt(0,0),pt(length,0),False]])
        result[key]=[walls,rooms]
    w,r=result.pop('annex')
    for arr,extra in zip(result['V1349'],[w,r]):arr.extend(extra)
    return result
