const assert=require('node:assert/strict'),C=require('../dist/sequence4-engine.js'),P=require('../dist/sequence4-policy.js');
const weighted=g=>g.reduce((n,v)=>n+4+Math.floor((v-1)/2),0);
const digits=t=>[Math.floor(t/1000)+1,Math.floor(t/100)%10+1,Math.floor(t/10)%10+1,t%10+1];
const gt=C.ALL.map(digits),score=(t,g)=>g.reduce((n,v,p)=>n+(gt[t][p]===v),0);
assert.equal(C.ALL.length,10000);assert.equal(C.GUESSES.length,11110);
const opener=C.recommend(C.ALL);
assert.deepEqual(opener.guess,[1,1,1,1]);assert.deepEqual(opener.counts,[6561,2916,486,36,1]);
// Independent exhaustive correctness of all 111,100,000 legal guess/target
// pairs, including shorter submissions and repeated values.
for(const g of C.GUESSES){
 const b=C.outcomes(C.ALL,g);let seen=0;
 for(let r=0;r<=4;r++)for(const t of b[r]){assert.equal(score(t,g),r);seen++;}
 assert.equal(seen,10000);
}
// Enumerate the full deployed strategy tree once, checking every target's
// actual cost and the independent scoring function at every round.
let weightedTotal=0,spent=0,face=0,high=0,rounds=0,maxSpent=0,maxRounds=0,solved=0,ph;
const unique=new Set();
function visit(s,path,cards,value,rare,moves,h,weight=0){
 const r=C.recommend(s),g=r.guess;
 assert.deepEqual(g,P[path]);assert.ok(C.validGuess(g));
 weight+=weighted(g);cards+=g.length;value+=g.reduce((a,b)=>a+b,0);rare+=g.filter(v=>v>=8).length;moves++;
 const values=C.candidateValues(s);
 if(!ph&&g.some((v,p)=>v===1&&values[p].length===1&&values[p][0]!==1))ph={history:h.slice(),guess:g,values};
 const bins=Array.from({length:5},()=>[]);
 for(const t of s)bins[score(t,g)].push(t);
 assert.deepEqual(r.counts,bins.map(x=>x.length));
 for(const t of bins[4]){
   assert.deepEqual(g,gt[t]);assert.ok(!unique.has(t));unique.add(t);
   solved++;weightedTotal+=weight;spent+=cards;face+=value;high+=rare;rounds+=moves;maxSpent=Math.max(maxSpent,cards);maxRounds=Math.max(maxRounds,moves);
 }
 for(let i=0;i<4;i++)if(bins[i].length){assert.ok(bins[i].length<s.length);visit(bins[i],path+i,cards,value,rare,moves,[...h,{guess:g,result:i}],weight);}
}
visit(C.ALL,'R',0,0,0,0,[]);
assert.equal(solved,10000);assert.equal(unique.size,10000);
assert.ok(100*weightedTotal<=101*1903675,"Full policy must stay within 1% of previous Gentle cost");
assert.ok(spent<372424&&rounds<118586,"Practical policy must reduce both cards and guesses");
assert.deepEqual([weightedTotal,spent,face,high,rounds,maxSpent,maxRounds],[opener.weighted,opener.total,opener.faceValue,opener.highCards,opener.rounds,opener.maxCards,opener.maxRounds]);
assert.ok(ph,"Policy should include a genuine placeholder");
assert.deepEqual(C.recommend(C.snapshot(ph.history).possible).guess,ph.guess);
console.log("Four-card full policy totals:",{weightedTotal,spent,face,high,rounds,maxSpent,maxRounds,nodes:Object.keys(P).length});
// Independent small-state comparison over all legal next moves, including
// the new tolerance and strict fallback rather than strict-cost ties alone.
const strictLess=(a,b)=>{for(let i=0;i<5;i++)if(a[i]!==b[i])return a[i]<b[i];return false;};
const practicalLess=(a,b)=>{for(const i of [1,4,0,2,3])if(a[i]!==b[i])return a[i]<b[i];return false;};
function ref(s,memo=new Map()){
 if(!s.length)return {strict:[0,0,0,0,0],practical:[0,0,0,0,0]};
 if(s.length===1){const g=digits(s[0]),a=[weighted(g),4,g.reduce((a,b)=>a+b,0),g.filter(v=>v>=8).length,1];return {strict:a,practical:a};}
 const key=s.join(",");if(memo.has(key))return memo.get(key);
 let strict=[Infinity,Infinity,Infinity,Infinity,Infinity];const options=[];
 for(const g of C.GUESSES){
  const bins=Array.from({length:5},()=>[]);for(const t of s)bins[score(t,g)].push(t);
  if(bins.slice(0,4).some(x=>x.length===s.length))continue;
  const n=s.length,a=[weighted(g)*n,g.length*n,g.reduce((a,b)=>a+b,0)*n,g.filter(v=>v>=8).length*n,n],p=a.slice();
  for(const x of bins.slice(0,4))if(x.length){const child=ref(x,memo);for(let i=0;i<5;i++){a[i]+=child.strict[i];p[i]+=child.practical[i];}}
  if(strictLess(a,strict))strict=a;options.push(p);
 }
 let practical=[Infinity,Infinity,Infinity,Infinity,Infinity];
 for(const p of options)if(100*p[0]<=101*strict[0]&&practicalLess(p,practical))practical=p;
 const result={strict,practical};memo.set(key,result);return result;
}
for(const s of [[0,1,2,3],[113,117,123,127],[1200,1201,1291,7120],[11,1234,7654,9999],[6777,6778,6779,6787,6788,6789,6797,6798,6799]]){
 const m=C.recommend(s),r=ref(s);
 assert.deepEqual([m.weighted,m.total,m.faceValue,m.highCards,m.rounds],r.practical);
 assert.ok(100*m.weighted<=101*r.strict[0]);
}
// Manual deviations, including large states with partial first guesses.
const memo=new Map();
for(const first of [[1],[7,4],[10,2,1],[9,9,8,10]]){
 for(let i=0;i<12;i++){
 const t=(i*887+first.length*149)%10000;
 let s=C.outcomes(C.ALL,first)[score(t,first)],n=0;
 while(s.length>1){const k=s.join(',');let r=memo.get(k);if(!r){r=C.recommend(s);memo.set(k,r);}
 assert.ok(C.validGuess(r.guess));const f=score(t,r.guess),next=C.outcomes(s,r.guess)[f];assert.ok(next.includes(t)&&next.length<s.length);s=next;assert.ok(++n<100);}
 assert.equal(s[0],t);
 }
}
assert.ok(C.snapshot([{guess:[1,1,1],result:4}]).invalid);
assert.ok(C.snapshot([{guess:[1,1,1,1],result:4},{guess:[1],result:1}]).invalid);
console.log("PASS: 111,100,000 feedback combinations, every one of 10,000 winning sequences, independent tolerant endgames, manual deviations, placeholders and invalid histories.");
