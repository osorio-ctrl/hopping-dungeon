"""Generate eroded scarps, tilted beds and scree for the Earth terrain.

Run from any directory with Python, NumPy and SciPy. No input meshes.
Coordinates for the relief fields run from -1 to +1 in east/north.
"""
from pathlib import Path
import gzip
import struct
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import ConvexHull

OUT = Path(__file__).resolve().parents[1] / 'web' / 'rocks'
N = 513


def smooth(t):
    u = np.clip(t, 0, 1)
    return u*u*(3-2*u)


def relief(kind):
    # Ridges share the original needles' fault lines and surface noise.
    family = 2 if kind == 4 else kind
    rng = np.random.default_rng(173 + 23*family)
    y, x = np.mgrid[-1:1:complex(N), -1:1:complex(N)]

    def noise(n):
        v = rng.uniform(-1, 1, (n, n))
        return map_coordinates(v, [(y+1)*(n-1)/2, (x+1)*(n-1)/2], order=3)

    # Warp whole faults together so fragments share the bedding direction.
    def fault():
        return .046*noise(6)+.014*noise(17)+.003*noise(53)+.0009*noise(120)

    a, b = x+fault(), y+fault()
    r = np.hypot(a,b)
    height = np.zeros_like(x)
    split = noise(27)
    fracture = noise(78)
    grain = noise(178)

    def block(cx,cy,rx,ry,angle,top,tilt=0,steep=12):
        # Clip each ledge with a family of oblique planes. A narrow bevel
        # catches the sun, with split buttresses and a talus fan at the foot.
        margin = int((rx+ry+.12)*N/2)
        j,i = int((cy+1)*N/2),int((cx+1)*N/2)
        s = np.s_[max(0,j-margin):j+margin, max(0,i-margin):i+margin]
        u,v = a[s]-cx,b[s]-cy
        c,d = np.cos(angle), np.sin(angle)
        p,q = (u*c+v*d)/rx, (v*c-u*d)/ry
        edge = np.minimum(1-np.abs(p), 1-np.abs(q))
        for k in range(4):
            edge = np.minimum(edge,rng.uniform(1.24,1.87)-(-1)**k*p-(-1)**(k//2)*q)
        edge += .038*split[s]+.016*fracture[s]
        roof = top*(1+tilt*q+rng.uniform(-.09,.09)*p-.08*abs(p))
        face = top*np.maximum(0, np.minimum(.24+edge*steep, .96+edge*.79))
        foot = top*np.maximum(0,.18+.49*edge)
        height[s] = np.maximum(height[s],np.maximum(foot,np.minimum(roof,face)))

    if kind==0:
        # A naturally breached amphitheatre, with inward dipping beds.
        for band,count in enumerate((31,23,16)):
            for i in range(count):
                angle = 2*np.pi*i/count + .07*band
                if np.sin(angle)<-.72 and np.cos(angle)>-.55: continue
                h = (.74-.185*band)*rng.uniform(.74,1.22)
                dist = .723-.182*band+rng.uniform(-.05,.05)
                block(dist*np.cos(angle),dist*np.sin(angle),rng.uniform(.095,.18),
                      rng.uniform(.09,.15),angle+np.pi/2+rng.normal(0,.12),h,-.59,4.8)
        height += .07*smooth((r-.12)/.55)
    elif kind==1:
        # Step faults. Offset shelves overlap the bottoms of the taller faces.
        for row in range(3):
            for k in range(11):
                cx = (k-5)*.142+rng.uniform(-.055,.055)
                cy = .32-.22*row+.17*np.sin(6*cx+1)+rng.uniform(-.07,.07)
                block(cx,cy,rng.uniform(.08,.21),rng.uniform(.13,.26),rng.uniform(-.36,.36),
                      (.78-.24*row)*(1-.44*abs(cx))*rng.uniform(.83,1.16),.075)
    elif kind==2:
        # Groups of tilted needles separated by saddles.
        for _ in range(8):
            cx,cy = rng.uniform(-.59,.59,2)
            for i in range(6):
                size = .95**i
                block(cx+rng.normal(0,.108),cy+rng.normal(0,.105),.104*size,.128*size,
                      rng.uniform(.37,1.04),(.98-.141*i)*rng.uniform(.72,1.09),.34,1.8)
    elif kind==4:
        # Three broad shoulders, each with a tilted crown and a lower shelf.
        ridges = [(-.39,-.18,.33,.79,.45), (.19,.21,.43,1.01,.65), (.47,-.29,.26,.56,.56)]
        for cx,cy,span,top,yaw in ridges:
            for j in range(3):
                offset = (j-1)*span*.52
                bx = cx+np.cos(yaw)*offset
                by = cy+np.sin(yaw)*offset
                block(bx,by,span*rng.uniform(.54,.76),span*rng.uniform(.48,.74),
                      yaw+rng.uniform(-.14,.14),top*(.68,1.,.83)[j],.10,4.3)
                block(bx+.043,by-.138,span*.62,span*.55,yaw-.18,
                      top*(.36,.54,.40)[j],.09,4.0)
    else:
        # Exposed slabs on both sides of a sinuous pass.
        for side in (-1,1):
            for j in range(14):
                cy = (j-7)*.104
                cx = side*rng.uniform(.28,.54)+.141*np.sin(5*cy)
                block(cx,cy,rng.uniform(.14,.32),rng.uniform(.072,.115),
                      rng.uniform(.05,.53),rng.uniform(.33,.96),.48,4)
    # Joint lines cross more than one bench. Branching cracks narrow at the tips.
    cut = smooth(1-np.abs(split+.14*fracture)*12)*smooth((fracture+.35)*2)
    cut2 = smooth(1-np.abs(fracture-.19*grain)*7)*smooth(grain+.27)
    height *= 1-.087*cut-.037*cut2+.023*split+.008*grain
    height *= smooth((.995-np.hypot(x,y))/.208)
    return np.rint(np.clip(height,0,1.45)*40000).astype('<u2')


def boulder(seed):
    """A half-space intersection via polar duality. Chamfered edges, split faces."""
    rng = np.random.default_rng(seed)
    cuts = np.vstack([np.eye(3),-np.eye(3),rng.normal(size=(23,3))])
    cuts /= np.linalg.norm(cuts,axis=1)[:,None]
    cuts /= rng.uniform(.9,1.32,size=(len(cuts),1))
    dual = ConvexHull(cuts)
    pts = -dual.equations[:,:3]/dual.equations[:,3,None]
    pts[:,0] += pts[:,2]*rng.uniform(-.55,.55)
    pts[:,2] *= rng.uniform(.51,1.14)
    pts[:,1] *= rng.uniform(.64,1.04)
    hull = ConvexHull(pts)
    faces = hull.simplices.copy()
    p,q,r = pts[faces].transpose(1,0,2)
    flip = (np.cross(q-p,r-p)*hull.equations[:,:3]).sum(axis=1)<0
    faces[flip] = faces[flip,::-1]
    assert hull.volume > .4 and pts[:,2].min()<0<pts[:,2].max()
    return pts[faces].reshape(-1,3).astype('<f4')


def main():
    OUT.mkdir(exist_ok=True)
    for i in range(5):
        z = relief(i)
        assert z.max()>23000 and not np.any(z[[0,-1]]) and not np.any(z[:,[0,-1]])
        (OUT / f'bed{i}.bin').write_bytes(gzip.compress(z.tobytes(),mtime=0))
        print(i, z.max()/40000, np.count_nonzero(z))
    with (OUT/'scree.bin').open('wb') as output:
        for i in range(10):
            v = boulder(1977+i)
            output.write(struct.pack('<I',len(v)))
            output.write(v.tobytes())


if __name__=='__main__':
    main()
