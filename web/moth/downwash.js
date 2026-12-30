import {offset,point} from '../magic/coordinates.js';
import {size,surveyHeight} from './range.js';
import {wingPoint} from './steering.js';
import {clamp} from '../world.js';

const {sin,cos,hypot,max,min}=Math;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};

// Sample the load-bearing part of the primary wing. Differentiate only
// its stroke, so diving, rebasing or turning cannot create a false gust.
export function wingLoad(a,survey,yaw,side){
  const k=size(a),flight=a.air,fold=1-flight;
  const bank=-a.turn*.62*flight,pitch=Math.atan2(a.vz||0,170)*flight;
  const wing={clock:a.clock,flight,fold,perched:fold};
  function panel(t){
    wing.clock=t;
    const [x,y,z]=wingPoint(46*side,0,6,side,0,wing);
    const h=y*cos(pitch)+z*sin(pitch);
    return [x*cos(bank)-h*sin(bank),x*sin(bank)+h*cos(bank),z*cos(pitch)-y*sin(pitch)];
  }
  const [x,y,z]=panel(a.clock);
  const rate=(panel(a.clock-.035)[1]-panel(a.clock+.035)[1])/.07;
  const east=k*(x*cos(yaw)+z*sin(yaw)),north=k*(z*cos(yaw)-x*sin(yaw));
  const [u,v]=offset(survey,a);
  const floor=surveyHeight(survey,u+east,v+north);
  const clearance=max(0,a.z+y*k-floor);
  const strength=smooth(rate/70)*(1-smooth((clearance/k-27)/65));
  return {q:point(a,east,north),floor,clearance,strength,
    radius:k*40+clearance*.23,dx:side*cos(yaw)-.22*sin(yaw),dy:-side*sin(yaw)-.22*cos(yaw)};
}

// Two pressure centres per moth, independent of the camera's view frustum.
// Rising air pressure reaches the floor quickly, then dissipates gradually.
export function mothWind(scene){
  const history=new WeakMap(),sources=[];
  function tick(list,observer,dt,view){
    if(!dt)return;
    sources.length=0;
    if(observer.deck||observer.map||observer.range>6500)return;
    for(const {a,s} of list){
      if(a.rabbit||a.dead||a.air<.025)continue;
      const k=size(a);
      if(hypot(...offset(observer,a))>210+130*k||a.z-s.high>118*k)continue;
      let prev=history.get(a);
      if(!prev||a.clock-prev.clock>.35){
        prev={level:[0,0],next:0};
        history.set(a,prev);
      }
      if(prev.clock===a.clock)continue;
      prev.clock=a.clock;
      const yaw=view.pose(a)?.spine.yaw??a.heading;
      let best=0,source,drive;
      for(let i=0;i<2;i++){
        const pulse=wingLoad(a,s,yaw,i?1:-1);
        const target=pulse.strength,prior=prev.level[i];
        const level=prev.level[i]=prior+(target-prior)*(1-Math.exp(-dt*(target>prior?10:4.8)));
        if(level<.003)continue;
        pulse.strength=level;
        sources.push(pulse);
        const score=target/(1+hypot(...offset(observer,pulse.q))/100);
        if(score>best){best=score;source=pulse;drive=target}
      }
      // One spatialized rush per downstroke, not a voice per cell or wing.
      if(source&&source.strength>.11&&a.clock>=prev.next){
        prev.next=a.clock+1.08;
        scene.foley?.('mothWind',Math.sqrt(.3*source.strength+.7*drive),0,
          {...source.q,z:source.floor+min(10,source.clearance*.23)});
      }
    }
  }
  return {tick,sources};
}
