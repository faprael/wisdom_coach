const assert=require("node:assert/strict"), C=require("../dist/sequence-engine.js");
const weighted=g=>g.reduce((n,v)=>n+4+Math.floor((v-1)/2),0);
const target=t=>[Math.floor(t/100)+1,Math.floor(t/10)%10+1,t%10+1];
const score=(t,g)=>g.reduce((s,v,i)=>s+(target(t)[i]===v?1:0),0);
assert.equal(C.ALL.length,1000);assert.equal(C.GUESSES.length,1110);
for(const g of C.GUESSES){
  const bins=C.outcomes(C.ALL,g);
  assert.equal(bins.flat().length,1000);
  for(let t=0;t<1000;t++)assert.equal(C.feedback(t,g),score(t,g));
  bins.forEach((b,i)=>b.forEach(t=>assert.equal(score(t,g),i)));
}
const opener=C.recommend(C.ALL);
assert.deepEqual(opener.guess,[1,1,1]);assert.deepEqual(opener.counts,[729,243,27,1]);
let weightedTotal=0,cards=0,face=0,rare=0,rounds=0,maxCards=0,maxRounds=0;
for(const t of C.ALL){
  let candidates=C.ALL,spent=0,n=0;
  for(;;){
    const move=C.recommend(candidates);
    assert.ok(C.validGuess(move.guess));
    weightedTotal+=weighted(move.guess);spent+=move.guess.length;face+=move.guess.reduce((a,b)=>a+b,0);rare+=move.guess.filter(v=>v>=8).length;n++;
    const r=score(t,move.guess);
    if(r===3){assert.deepEqual(move.guess,target(t));break;}
    const next=candidates.filter(x=>score(x,move.guess)===r);
    assert.ok(next.includes(t)&&next.length<candidates.length);
    candidates=next;
    assert.ok(n<100);
  }
  cards+=spent;rounds+=n;maxCards=Math.max(maxCards,spent);maxRounds=Math.max(maxRounds,n);
}
assert.ok(weightedTotal<=129133,"Must not regress from the previously benchmarked Gentle model");
assert.deepEqual([weightedTotal,cards,face,rare,rounds,maxCards,maxRounds],[opener.weighted,opener.total,opener.faceValue,opener.highCards,opener.rounds,opener.maxCards,opener.maxRounds]);
// Independently compare exact endgames to direct recursion over all legal moves.
function ref(s,memo=new Map()){
 if(!s.length)return [0,0,0,0,0];
 if(s.length===1)return [weighted(target(s[0])),3,target(s[0]).reduce((a,b)=>a+b,0),target(s[0]).filter(v=>v>=8).length,1];
 const key=s.join(",");if(memo.has(key))return memo.get(key);
 let best=[Infinity,Infinity,Infinity,Infinity,Infinity];
 const less=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]<b[i];return false;};
 for(const g of C.GUESSES){
  const b=[[],[],[],[]];for(const t of s)b[score(t,g)].push(t);
  if(b.slice(0,3).some(x=>x.length===s.length))continue;
  const n=s.length,now=[weighted(g)*n,g.length*n,g.reduce((a,b)=>a+b,0)*n,g.filter(v=>v>=8).length*n,n];
  for(const x of b.slice(0,3)){const c=ref(x,memo);for(let i=0;i<5;i++)now[i]+=c[i];}
  if(less(now,best))best=now;
 }
 memo.set(key,best);return best;
}
for(const s of [[0,11,356,999],[113,117,123,127,224],[2,176,376,572,762,872],[712,717,732,799]]){
  const r=C.recommend(s);assert.deepEqual([r.weighted,r.total,r.faceValue,r.highCards,r.rounds],ref(s));
}
// Every possible target after arbitrary (off-policy) opening guesses. Cache
// recommendations in the test only, to avoid recalculating shared branches.
const memo=new Map(),lookup=s=>{
 const k=s.join(",");if(!memo.has(k))memo.set(k,C.recommend(s));return memo.get(k);
};
for(const first of [[10],[7,4],[10,1,10]])for(const t of C.ALL){
 let possible=C.ALL.filter(x=>score(x,first)===score(t,first));
 if(score(t,first)===3)continue;
 let n=1;
 while(true){
  const move=lookup(possible);assert.ok(C.validGuess(move.guess));
  const r=score(t,move.guess);if(r===3){assert.deepEqual(move.guess,target(t));break;}
  const next=possible.filter(x=>score(x,move.guess)===r);
  assert.ok(next.includes(t)&&next.length<possible.length);possible=next;assert.ok(++n<100);
 }
}
assert.equal(C.snapshot([{guess:[1,2],result:3}]).invalid,true);
assert.equal(C.snapshot([{guess:[1,1,1],result:0},{guess:[1,1,1],result:3}]).invalid,true);
assert.equal(C.snapshot([{guess:[1,1,1],result:3},{guess:[2],result:0}]).invalid,true);
assert.equal(C.snapshot([{guess:[1,1,1],result:3}]).won,true);
console.log("PASS: 1,110,000 sequence feedback combinations, all 1,000 validated Gentle strategy playthroughs, exact weighted endgames, 3,000 manual-opening playthroughs and invalid histories.",{weightedTotal,cards,face,rare,rounds,maxCards,maxRounds});
