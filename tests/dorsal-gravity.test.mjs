import test from 'node:test';
import assert from 'node:assert/strict';
import {passenger,deckImmersion,strideOnDeck} from '../web/leviatham/footing.js';
import {locomotion} from '../web/mage/motion.js';

test('the classic bridge stays anchored through a deep dive and emersion',()=>{
 const q=passenger(),b=locomotion();
 const bridge={sample:()=>({height:q.y,ceiling:Infinity})};
 for(const altitude of [6800,-2500,-54,6800]){
   deckImmersion(q,b,0,altitude,1/60);
   strideOnDeck(bridge,q,b,{strength:0,direction:0},1/60);
   assert.equal(b.swimming,altitude<0);
   assert.equal(q.y,1150);
   assert.ok(Number.isFinite(b.depth));
 }
});
