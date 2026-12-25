"use strict";
const assert=require('node:assert/strict');
const C=require('../dist/higher-lower-engine.js');
// Independent reference: for each interval, enumerate every possible next
// guess and compare the minimum number of guesses, then minimum card spend.
const memo=new Map();
function ref(lo,hi){
  if(lo>hi)return [0,0];
  const key=lo+":"+hi;if(memo.has(key))return memo.get(key);
  let best=[Infinity,Infinity],n=hi-lo+1;
  for(let g=lo;g<=hi;g++){
    const a=ref(lo,g-1),b=ref(g+1,hi);
    const v=[n+a[0]+b[0],n*Math.ceil(g/7)+a[1]+b[1]];
    if(v[0]<best[0]||v[0]===best[0]&&v[1]<best[1])best=v;
  }
  memo.set(key,best);return best;
}
for(let lo=1;lo<=30;lo++)for(let hi=lo;hi<=30;hi++){
  const rec=C.recommend(lo,hi);assert.deepEqual([rec.rounds,rec.totalCards],ref(lo,hi));
  assert.ok(rec.guess>=lo&&rec.guess<=hi);
  assert.equal(rec.maxRounds,Math.ceil(Math.log2(hi-lo+2)));
}
for(let g=1;g<=30;g++){
  const cards=C.cards(g);assert.ok(cards.every(v=>Number.isInteger(v)&&v>=1&&v<=7));
  assert.equal(cards.length,Math.ceil(g/7));assert.ok(cards.length<=5);assert.equal(cards.reduce((sum,v)=>sum+v,0),g);
}
assert.deepEqual(C.cards(15),[5,5,5]);assert.deepEqual(C.cards(30),[6,6,6,6,6]);
assert.deepEqual(C.cards(0),[]);assert.deepEqual(C.cards(31),[]);
for(const t of C.ALL)for(const g of C.ALL)assert.equal(C.feedback(t,g),g>t?'high':g<t?'low':'correct');
let rounds=0,totalCards=0,maxRounds=0,maxCards=0;
for(const target of C.ALL){
  let history=[],spend=0,n=0,state=C.snapshot(history);
  while(!state.won&&state.possible.length>1){
    const {guess}=C.recommend(state.lo,state.hi);n++;spend+=C.cardCount(guess);
    history.push({guess,result:C.feedback(target,guess)});state=C.snapshot(history);
    assert.ok(!state.invalid&&state.possible.includes(target));
    assert.ok(n<=5);
  }
  // A deduced singleton still has to be played in the game.
  if(!state.won){assert.deepEqual(state.possible,[target]);n++;spend+=C.cardCount(target);}
  assert.ok(n<=5);rounds+=n;totalCards+=spend;maxRounds=Math.max(maxRounds,n);maxCards=Math.max(maxCards,spend);
}
assert.deepEqual({rounds,totalCards,maxRounds,maxCards},{rounds:124,totalCards:336,maxRounds:5,maxCards:21});
assert.equal(C.recommend(1,30).guess,15);
assert.equal(C.recommend(1,14).guess,7);
assert.equal(C.recommend(16,30).guess,23);
assert.ok(C.snapshot([{guess:1,result:'high'}]).invalid);
assert.ok(C.snapshot([{guess:30,result:'low'}]).invalid);
assert.ok(C.snapshot([{guess:15,result:'high'},{guess:20,result:'correct'}]).invalid);
assert.deepEqual(C.snapshot([{guess:15,result:'high'},{guess:20,result:'high'}]).possible,C.ALL.slice(0,14)); // non-informative manual guess permitted
assert.ok(C.snapshot([{guess:15,result:'other'}]).invalid);
assert.ok(C.snapshot([{guess:15,result:'correct'},{guess:15,result:'correct'}]).invalid);
console.log("PASS: 465 exact intervals, 900 feedback combinations, all 30 target playthroughs, 124 total guesses, 336 cards, no cards above Q7, and max five guesses.");
