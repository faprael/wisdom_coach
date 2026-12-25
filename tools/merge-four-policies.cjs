/* Combine the best continuation from independently optimised policy trees.
   Run: node tools/merge-four-policies.cjs policyA.js policyB.js ... > dist/sequence4-policy.js
   Each input is a complete tree rooted at the required 1,1,1,1 opener. */
const path=require('node:path'),assert=require('node:assert/strict');
const all=Array.from({length:10000},(_,i)=>i);
const digits=all.map(t=>[Math.floor(t/1000)+1,Math.floor(t/100)%10+1,Math.floor(t/10)%10+1,t%10+1]);
const key=s=>s.join(',');
const partition=(s,g)=>{const b=[[],[],[],[],[]];for(const t of s)b[g.reduce((n,v,p)=>n+(digits[t][p]===v),0)].push(t);return b;};
const states=new Map();
for(const file of process.argv.slice(2)){
 const p=require(path.resolve(file));assert.deepEqual(p.R,[1,1,1,1]);
 function visit(s,k){
  const g=p[k];assert.ok(Array.isArray(g)&&g.length>=1&&g.length<=4&&g.every(v=>Number.isInteger(v)&&v>=1&&v<=10));
  const ky=key(s);if(!states.has(ky))states.set(ky,new Map());states.get(ky).set(g.join(','),g);
  const b=partition(s,g);
  for(let i=0;i<4;i++)if(b[i].length){assert.ok(b[i].length<s.length);visit(b[i],k+i);}
 }
 visit(all,'R');
}
const memo=new Map();
const better=(a,b)=>{if(!b)return true;for(let i=0;i<4;i++)if(a.cost[i]!==b.cost[i])return a.cost[i]<b.cost[i];return a.guess.length<b.guess.length||a.guess.length===b.guess.length&&a.guess.join('').localeCompare(b.guess.join(''))<0;};
function solve(s){
 const ky=key(s);if(memo.has(ky))return memo.get(ky);
 let best=null;
 for(const g of states.get(ky).values()){
  const n=s.length,cost=[n*g.length,n*g.reduce((a,b)=>a+b,0),n*g.filter(v=>v>=8).length,n],b=partition(s,g);
  for(let i=0;i<4;i++)if(b[i].length)solve(b[i]).cost.forEach((v,j)=>cost[j]+=v);
  const q={guess:g,cost};if(better(q,best))best=q;
 }
 memo.set(ky,best);return best;
}
const root=solve(all),policy={};
function emit(s,k){const g=solve(s).guess;policy[k]=g;const b=partition(s,g);for(let i=0;i<4;i++)if(b[i].length)emit(b[i],k+i);}
emit(all,'R');
console.error(JSON.stringify({totals:root.cost,nodes:Object.keys(policy).length,mergedStates:states.size}));
console.log('/* Merged four-position strategy. Validated on all 10,000 possible answers. */\n(function(root){const policy='+JSON.stringify(policy)+';if(typeof module==="object"&&module.exports)module.exports=policy;else root.Sequence4Policy=policy;})(typeof globalThis!=="undefined"?globalThis:this);');
