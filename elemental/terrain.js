// Physical channels remain in simulation coordinates, never screen coordinates.
const remembered = ['scorch', 'moisture', 'cracks'];
const channels = Object.freeze({
  scorch: 'quei', moisture: 'umi', cracks: 'trin', ash: 'cinza', puddle: 'poca',
  lava: 'lava', ice: 'gelo', mud: 'lama'
});

class Ground {
  constructor(field) {
    this.f = field;
  }
  sample(x,y) {
    const f=this.f;
    if(!(x>=0 && y>=0 && x<f.W && y<f.H)) return null;
    const i=Math.floor(x)+Math.floor(y)*f.W;
    const result={solid:!!f.sol[i],water:!!f.agua?.[i]};
    for(const [key,id] of Object.entries(channels)) result[key]=f[id][i];
    return result;
  }
  snapshot() {
    const f=this.f, out={width:f.W,height:f.H,version:1};
    for(const [key,id] of Object.entries(channels)){
      if(!remembered.includes(key)) continue;
      const pairs=[];
      for(let i=0;i<f.n;i++) if(f[id][i]>0) pairs.push(i, f[id][i]);
      out[key]=pairs;
    }
    return out;
  }
  restore(data) {
    const f=this.f;
    if(data?.width!==f.W || data.height!==f.H || data.version!==1) throw Error('Sala incompatible');
    for(const key of remembered){
      const a=data[key];
      if(!Array.isArray(a)||a.length%2||a.length>2*f.n) throw Error('Capa incompatible');
      for(let j=0;j<a.length;j+=2)
        if(!Number.isInteger(a[j])||a[j]<0||a[j]>=f.n||!Number.isFinite(a[j+1])||
          a[j+1]<0||a[j+1]>2) throw Error('Dato de terreno inválido');
    }
    for(const [key,id] of Object.entries(channels)){
      if(!remembered.includes(key)) continue;
      const a=data[key];
      f[id].fill(0);
      for(let j=0;j<a.length;j+=2) f[id][a[j]]=a[j+1];
    }

  }
}
