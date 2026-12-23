"use strict";
/* Pure game logic, shared by the interface, worker and tests. */
const Coach = (() => {
  const ALL = Array.from({length:50}, (_,i) => i+1);
  const BIT = [0n, ...ALL.map(n => 1n << BigInt(n-1))];
  const FULL = (1n<<50n)-1n;
  const K=1e9, R=20000;
  const prefix = Array.from({length:51}, (_,i) => (1n<<BigInt(i))-1n);
  const warmerMask = Array.from({length:51},(_,p)=>Array.from({length:51},(_,g)=>{
    if (!p || !g || p===g) return 0n;
    return g>p ? (FULL ^ prefix[Math.floor((p+g)/2)]) : prefix[Math.ceil((p+g)/2)-1];
  }));
  // Equal-distance targets lie exactly at the midpoint, if it is an integer.
  const sameMask = Array.from({length:51},(_,p)=>Array.from({length:51},(_,g)=>{
    if(!p||!g)return 0n;
    if(p===g)return FULL;
    return (p+g)%2===0 ? BIT[(p+g)/2] : 0n;
  }));
  const openingResults=["burning","warm","cold","freezing","correct"];
  const laterResults=["warmer","colder","same","correct"];
  function feedbackKeys(p){return p?laterResults:openingResults;}
  function pop32(x) {x=x-((x>>>1)&0x55555555);x=(x&0x33333333)+((x>>>2)&0x33333333);return (((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24;}
  function count(s){return pop32(Number(s&0xffffffffn))+pop32(Number(s>>32n));}
  function mask(values){return values.reduce((s,n)=>s|BIT[n],0n);}
  function values(s){return ALL.filter(n=>(s&BIT[n])!==0n);}
  function feedback(t,g,p) {
    if(t===g)return "correct";
    const d=Math.abs(t-g);
    if(!p)return d<=4?"burning":d<=8?"warm":d<=14?"cold":"freezing";
    const previous=Math.abs(t-p);
    return d<previous?"warmer":d>previous?"colder":"same";
  }
  function outcomes(possible,g,p) {
    const o=Object.fromEntries(feedbackKeys(p).map(r=>[r,[]]));
    for(const t of possible)o[feedback(t,g,p)].push(t);
    return o;
  }
  const models={
    "112":{label:"1:1:2",weights:[1,1,2]},
    "111":{label:"1:1:1",weights:[1,1,1]},
    "115":{label:"1:1:5",weights:[1,1,5]},
    "125":{label:"1:2:5",weights:[1,2,5]}
  };
  // Tie-break equal expected costs by Q8+ usage, then by number of guesses.
  const optimalOpeners={
    "111":[[30,551],[29,561],[28,562],[27,571],[20,577]],
    "112":[[28,812],[27,828],[31,832],[26,832],[32,835]],
    "115":[[34,1133],[35,1145],[32,1146],[33,1149],[31,1153]],
    "125":[[31,1509],[29,1516],[27,1521],[25,1523],[28,1536]]
  };
  function defaultOpener(model){return optimalOpeners[model][0][0];}
  const comboCache=new Map();
  function makeCosts(model){
    if(comboCache.has(model))return comboCache.get(model);
    const weights=models[model].weights, out=Array(51).fill(null);
    function rec(a,sum,start){
      if(a.length){
        let low=0,mid=0,rare=0;
        for(const n of a){if(n<=5)low++;else if(n<=7)mid++;else rare++;}
        const c=low*weights[0]+mid*weights[1]+rare*weights[2];
        const o=out[sum];
        if(!o || c<o.cost || c===o.cost&&(rare<o.rare||rare===o.rare&&(a.length<o.count||a.length===o.count&&mid<o.mid)))
          out[sum]={cards:a.slice(),count:a.length,rare,mid,low,cost:c,enc:c*K+rare*R+1};
      }
      if(a.length===5)return;
      for(let i=start;i<=10;i++){if(sum+i<=50)rec([...a,i],sum+i,i);}
    }
    rec([],0,1);
    comboCache.set(model,out);
    return out;
  }
  function split(s,p,g){
    const correct=(s&BIT[g])!==0n;
    const rem=s&~BIT[g],w=rem&warmerMask[p][g],e=rem&sameMask[p][g],c=rem^w^e;
    return {w,c,e,correct,nw:count(w),nc:count(c),ns:count(e)};
  }
  function validGuess(g){return Number.isInteger(g)&&g>=1&&g<=50;}
  function snapshot(history){
    let possible=ALL.slice(),prev=0,won=false;
    for(const {guess,result} of history){
      if(!validGuess(guess)||won)return {possible:[],prev,won:false,invalid:true};
      const o=outcomes(possible,guess,prev);
      if(!o[result]||!o[result].length)return {possible:[],prev,won:false,invalid:true};
      possible=o[result];prev=guess;won=result==="correct";
    }
    return {possible,prev,won,invalid:false};
  }
  function option(s,g,p,costs) {
    const {nw,nc,ns,correct}=split(s,p,g),n=count(s);
    const x=costs[g];
    return {guess:g,win:correct,nw,nc,ns,n,expectedLeft:(nw*nw+nc*nc+ns*ns)/n,cost:x.cost,count:x.count,rare:x.rare,cards:x.cards};
  }
  function candidateMoves(s,p,costs,sumMemo) {
    const n=count(s), o=[], tot=sumCosts(s,costs,sumMemo);
    for(let g=1;g<=50;g++){
      if(g===p)continue;
      const v=split(s,p,g);
      if(v.w===s||v.c===s||v.e===s)continue;
      const score=n*costs[g].cost+tot-(v.correct?costs[g].cost:0)+3*(v.nw*Math.log2(Math.max(1,v.nw))+v.nc*Math.log2(Math.max(1,v.nc))+v.ns*Math.log2(Math.max(1,v.ns)));
      o.push({g,score,...v});
    }
    return o.sort((a,b)=>a.score-b.score||costs[a.g].rare-costs[b.g].rare||b.g-a.g);
  }
  function sumCosts(s,costs,memo) {
    if(memo.has(s))return memo.get(s);
    let x=0;
    for(let t=1;t<=50;t++)if(s&BIT[t])x+=costs[t].cost;
    memo.set(s,x);return x;
  }
  function quickRank(possible,p,model){
    const s=mask(possible),costs=makeCosts(model);
    // Offline exhaustive dynamic programming over all 50 openers and each
    // possible target. Values are total weighted costs summed across 50 targets.
    if(!p)return optimalOpeners[model].map(([g,total])=>{
      const o=outcomes(possible,g,0);
      return {guess:g,cost:costs[g].cost,count:costs[g].count,rare:costs[g].rare,cards:costs[g].cards,win:o.correct.length>0,initial:true,n:possible.length,burning:o.burning.length,warm:o.warm.length,cold:o.cold.length,freezing:o.freezing.length,expected:possible.length===50?total/50:null};
    });
    if(possible.length===1){
      const g=possible[0]; return [{...option(s,g,p,costs),expected:costs[g].cost}];
    }
    return candidateMoves(s,p,costs,new Map()).slice(0,8).map(({g})=>({...option(s,g,p,costs),expected:null}));
  }
  function rank(possible,p,model,{beam=8,exactBelow=7,maxDepth=Infinity,ms=1600}={}){
    if(!p||possible.length<=1)return {options:quickRank(possible,p,model),exact:(!p&&possible.length===50)||possible.length<=1,approximate:false,states:0};
    const root=mask(possible), costs=makeCosts(model), N=possible.length, sumMemo=new Map();
    const end=performance.now()+ms;
    const mem=Array.from({length:51},()=>new Map()); let states=0,approximate=false,limited=false;
    function check(){if((++states&127)===0&&performance.now()>end)throw new Error("deadline");}
    function estimate(s){
      const n=count(s);
      return (sumCosts(s,costs,sumMemo)+2.3*n*Math.log2(Math.max(1,n)))*K;
    }
    function solve(s,p,depth){
      if(!s)return 0;
      check();
      const n=count(s);
      if(n===1){const g=values(s)[0];return costs[g].enc;}
      if(depth>=maxDepth&&n>exactBelow){approximate=true;return estimate(s);}
      const key=Number.isFinite(maxDepth)?s*64n+BigInt(Math.min(depth,63)):s;
      const m=mem[p];if(m.has(key))return m.get(key);
      const opts=candidateMoves(s,p,costs,sumMemo);
      let best=Infinity;
      const limit=n<=exactBelow?opts.length:Math.min(beam,opts.length);
      if(limit<opts.length)limited=true;
      for(let i=0;i<limit;i++){
        const {g,w,c,e}=opts[i];
        const immediate=n*costs[g].enc;
        if(immediate>=best)continue;
        const wVal=solve(w,g,depth+1);
        if(immediate+wVal>=best)continue;
        const cVal=solve(c,g,depth+1);
        if(immediate+wVal+cVal>=best)continue;
        const v=immediate+wVal+cVal+solve(e,g,depth+1);
        if(v<best)best=v;
      }
      m.set(key,best);return best;
    }
    const opts=candidateMoves(root,p,costs,sumMemo), result=[];
    try{
      for(const {g,w,c,e} of opts){
        const value=N*costs[g].enc+solve(w,g,1)+solve(c,g,1)+solve(e,g,1);
        result.push({...option(root,g,p,costs),_v:value,expected:Math.round((approximate?value/K:Math.floor(value/K))/N*100)/100});
      }
    }catch(e){if(e.message==="deadline")return null;throw e;}
    result.sort((a,b)=>a._v-b._v||b.guess-a.guess);
    result.forEach(x=>{delete x._v;});
    return {options:result.slice(0,8),exact:!limited&&!approximate,approximate,states};
  }
  return {ALL,models,defaultOpener,makeCosts,feedback,feedbackKeys,outcomes,snapshot,validGuess,quickRank,rank};
})();
if(typeof module!=="undefined")module.exports=Coach;
