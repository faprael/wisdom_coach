/* Merge complete sequence strategies by the Gentle objective.
 * Usage: node tools/merge-gentle-policies.cjs 3|4 policyA.js policyB.json ... > policy.js
 * Uses integer quarter-cost units and validates every branch. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const k=Number(process.argv[2]);assert.ok(k===3||k===4);
const all=Array.from({length:10**k},(_,i)=>i);
const digits=all.map(t=>Array.from({length:k},(_,p)=>Math.floor(t/10**(k-p-1))%10+1));
const key=s=>s.join(',');
function partition(s,g){const b=Array.from({length:k+1},()=>[]);for(const t of s)b[g.reduce((n,v,p)=>n+(digits[t][p]===v),0)].push(t);return b;}
const weight=g=>g.reduce((n,v)=>n+4+Math.floor((v-1)/2),0);
const stateActions=new Map();
for(const input of process.argv.slice(3)){
 const file=path.resolve(input);const tree=file.endsWith('.json')?JSON.parse(fs.readFileSync(file,'utf8')):require(file);
 assert.deepEqual(tree.R,Array(k).fill(1));
 function visit(s,p){const g=tree[p];assert.ok(Array.isArray(g)&&g.length>=1&&g.length<=k&&g.every(v=>Number.isInteger(v)&&v>=1&&v<=10),p);const ky=key(s);if(!stateActions.has(ky))stateActions.set(ky,new Map());stateActions.get(ky).set(g.join(','),g);const b=partition(s,g);for(let r=0;r<k;r++)if(b[r].length){assert.ok(b[r].length<s.length,p);visit(b[r],p+r);}}visit(all,'R');
}
function numerical(a,b){if(a.length!==b.length)return a.length-b.length;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;}
const better=(a,b)=>{if(!b)return true;for(let i=0;i<5;i++)if(a.cost[i]!==b.cost[i])return a.cost[i]<b.cost[i];return numerical(a.guess,b.guess)<0;};
const memo=new Map();
function solve(s){const ky=key(s);if(memo.has(ky))return memo.get(ky);let best=null;for(const g of stateActions.get(ky).values()){const n=s.length,cost=[weight(g)*n,g.length*n,g.reduce((a,v)=>a+v,0)*n,g.filter(v=>v>=8).length*n,n],b=partition(s,g);for(let r=0;r<k;r++)if(b[r].length)solve(b[r]).cost.forEach((v,i)=>cost[i]+=v);const q={guess:g,cost};if(better(q,best))best=q;}memo.set(ky,best);return best;}
const root=solve(all),policy={};
let maxCards=0,maxRounds=0,solved=0;const seen=new Set();
function emit(s,p,cards,rounds){const g=solve(s).guess;policy[p]=g;cards+=g.length;rounds++;const b=partition(s,g);for(const t of b[k]){assert.deepEqual(g,digits[t]);assert.ok(!seen.has(t));seen.add(t);solved++;maxCards=Math.max(maxCards,cards);maxRounds=Math.max(maxRounds,rounds);}for(let r=0;r<k;r++)if(b[r].length)emit(b[r],p+r,cards,rounds);}
emit(all,'R',0,0);assert.equal(solved,all.length);
console.error(JSON.stringify({totals:root.cost,nodes:Object.keys(policy).length,mergedStates:stateActions.size,maxCards,maxRounds,solved}));
const globalName=k===3?'SequencePolicy':'Sequence4Policy';
console.log('/* Internally optimised Gentle policy; every target validated. */\n(function(root){const policy='+JSON.stringify(policy)+';if(typeof module==="object"&&module.exports)module.exports=policy;else root.'+globalName+'=policy;})(typeof globalThis!=="undefined"?globalThis:this);');
