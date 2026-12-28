/*! Adapted from three-particle-fire (geometry.js and material.js)
 * Copyright (c) Yomotsu. MIT license.
 * https://github.com/yomotsu/three-particle-fire/tree/2e3b72ad8731877a8a7456140ddf067edb604db3
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
// Port the disc emitter and quartic sprite envelope to ENU. Replace the
// prescribed vertical path by mixing, burning, buoyancy and wind drag.
export function ignite(random,center,radius){
  const fraction=Math.sqrt(random()),angle=random()*2*Math.PI;
  const x=fraction*Math.cos(angle),y=fraction*Math.sin(angle);
  return {x:center.x+radius*x,y:center.y+radius*y,
    z:center.z+radius*(random()-.45)*(2-fraction),
    u:x*1.5,v:y*1.5,w:1.5-fraction,
    fuel:.3+.7*random(),heat:.65+.35*random(),age:0,
    life:.55+.52*random(),r:radius*(.35+.44*random()),kind:'flame'};
}
export function burn(p,dt,wind,humid){
  const mixed=Math.min(1,.56+.055*wind);
  const reaction=Math.min(p.fuel,dt*(1.6+mixed)*p.heat*mixed);
  p.fuel-=reaction;
  p.heat=Math.max(0,Math.min(1.25,p.heat+reaction*1.8-dt*(1.4+.75*humid+.04*wind)));
  p.w+=dt*10*p.heat;
  if(p.heat<.29){
    p.kind='smoke';p.life=p.age+.7;p.r*=1.3;
  }
}
export function flameAlpha(age){
  const t=.38+.62*Math.min(1,age);
  return Math.min(4*Math.sin(Math.PI*t**4),1)*(1-t);
}
