"use strict";
/* Four-position exact-match sequence game. Policy and UI are independent
 * of the existing three-position game. */
(function(root,factory){
  if(typeof module==="object"&&module.exports)module.exports=factory(require("./sequence4-policy.js"));
  else root.Sequence4Coach=factory(root.Sequence4Policy);
})(typeof globalThis!=="undefined"?globalThis:this,function(policy){
  const N=10000,K=4,ALL=Array.from({length:N},(_,i)=>i);
  const targetDigits=ALL.map(t=>[Math.floor(t/1000)+1,Math.floor(t/100)%10+1,Math.floor(t/10)%10+1,t%10+1]);
  const digits=t=>targetDigits[t].slice();
  const format=g=>g.join(" – ");
  const validGuess=g=>Array.isArray(g)&&g.length>=1&&g.length<=K&&g.every(v=>Number.isInteger(v)&&v>=1&&v<=10);
  const encode=g=>g.reduce((c,v,p)=>c|(v<<(4*p)),0);
  const packed=targetDigits.map(encode);
  const zeroPacked=targetDigits.map(a=>encode(a.map(v=>v-1)));
  const GUESSES=[],lengthCost=[],faceCost=[],highCost=[],weightedCost=[],encoded=[],zeroEncoded=[];
  for(let k=1;k<=4;k++)for(let a=0;a<10**k;a++){
    const g=Array.from({length:k},(_,p)=>Math.floor(a/10**(k-p-1))%10+1);
    GUESSES.push(g);lengthCost.push(k);faceCost.push(g.reduce((v,x)=>v+x,0));highCost.push(g.filter(v=>v>=8).length);weightedCost.push(g.reduce((n,v)=>n+4+Math.floor((v-1)/2),0));encoded.push(encode(g));zeroEncoded.push(encode(g.map(v=>v-1)));
  }
  const offset=[0,0,10,110,1110];
  const gid=g=>offset[g.length]+g.reduce((v,x)=>v*10+x-1,0);
  const score=(t,c)=>{let x=packed[t]^c;return Number((x&15)===0)+Number((x&240)===0)+Number((x&3840)===0)+Number((x&61440)===0);};
  const feedback=(t,g)=>score(t,encode(g));
  function outcomes(s,g){const bins=[[],[],[],[],[]],c=encode(g);for(const t of s)bins[score(t,c)].push(t);return bins;}
  function byId(s,g){const bins=[[],[],[],[],[]],c=encoded[g];for(const t of s)bins[score(t,c)].push(t);return bins;}
  function snapshot(history){
    let s=ALL.slice(),cards=0,won=false;
    for(const r of history){
      if(won||!r||!validGuess(r.guess)||!Number.isInteger(r.result)||r.result<0||r.result>r.guess.length)return {possible:[],won:false,cards,invalid:true};
      s=outcomes(s,r.guess)[r.result];if(!s.length)return {possible:[],won:false,cards,invalid:true};
      cards+=r.guess.length;won=r.result===K;
    }
    return {possible:s,won,cards,invalid:false};
  }
  const key=s=>s.join(",");
  const cost=(g,n)=>({weighted:weightedCost[g]*n,total:lengthCost[g]*n,faceValue:faceCost[g]*n,highCards:highCost[g]*n,rounds:n,g});
  const empty=()=>({weighted:0,total:0,faceValue:0,highCards:0,rounds:0,g:-1});
  function add(a,b){a.weighted+=b.weighted;a.total+=b.total;a.faceValue+=b.faceValue;a.highCards+=b.highCards;a.rounds+=b.rounds;return a;}
  const compare=(a,b)=>a.weighted-b.weighted||a.total-b.total||a.faceValue-b.faceValue||a.highCards-b.highCards||a.rounds-b.rounds||a.g-b.g;
  // Use the same bounded practical preference as the three-card solver.
  const TOLERANCE_BPS=100;
  const practicalCompare=(a,b)=>a.total-b.total||a.rounds-b.rounds||a.weighted-b.weighted||a.faceValue-b.faceValue||a.highCards-b.highCards||a.g-b.g;
  const within=(a,b)=>10000*a.weighted<=(10000+TOLERANCE_BPS)*b.weighted;
  function choosePractical(options,strict){
    if(!strict)strict=options.reduce((a,b)=>!a||compare(b,a)<0?b:a,null);
    return options.reduce((best,q)=>within(q,strict)&&(!best||practicalCompare(q,best)<0)?q:best,null);
  }
  const actionCompare=(a,b)=>weightedCost[a]-weightedCost[b]||lengthCost[a]-lengthCost[b]||faceCost[a]-faceCost[b]||highCost[a]-highCost[b]||a-b;
  function candidateValues(s){const masks=[0,0,0,0];for(const t of s)for(let p=0;p<K;p++)masks[p]|=1<<(targetDigits[t][p]-1);return masks.map(m=>Array.from({length:10},(_,i)=>i+1).filter(v=>m&(1<<(v-1))));}
  function actions(s){const values=candidateValues(s).map(v=>{const absent=Array.from({length:10},(_,i)=>i+1).find(x=>!v.includes(x));return absent===undefined?v:[...v,absent];});const result=[];function visit(g){if(g.length)result.push(gid(g));if(g.length<K)for(const v of values[g.length])visit([...g,v]);}visit([]);return result;}
  let policyIndex;
  function getPolicy(){
    if(policyIndex)return policyIndex;
    const index=new Map();
    function visit(s,path){
      const g=policy?.[path];if(!validGuess(g)||!s.length)throw Error("Invalid four-card policy");
      const id=gid(g),bins=byId(s,id),q=cost(id,s.length);
      let maxCards=g.length,maxRounds=1;
      for(let r=0;r<K;r++)if(bins[r].length){
        if(bins[r].length>=s.length)throw Error("Non-progressing four-card policy");
        const child=visit(bins[r],path+r);add(q,child);maxCards=Math.max(maxCards,g.length+child.maxCards);maxRounds=Math.max(maxRounds,1+child.maxRounds);
      }
      const move={...q,guess:g.slice(),maxCards,maxRounds,method:"Validated strategy"};
      index.set(key(s),move);return move;
    }
    if(policy)visit(ALL,"R");
    policyIndex=index;return index;
  }
  const exactCache=new Map(),rolloutCache=new Map();
  function exactSmall(s){
    const n=s.length;if(n===1)return {...cost(1110+s[0],1),guess:digits(s[0]),method:"Exact endgame"};
    const ky=key(s),cached=exactCache.get(ky);if(cached)return cached;
    const parts=[],shortest=new Map();
    for(const g of actions(s).sort(actionCompare)){
      const b=[0,0,0,0,0];for(let i=0;i<n;i++)b[score(s[i],encoded[g])]|=1<<i;
      const canon=b.slice(0,4).sort((a,b)=>a-b).join(",")+";"+b[4];
      if((shortest.get(canon)??Infinity)>lengthCost[g]){shortest.set(canon,lengthCost[g]);parts.push({g,b});}
    }
    const dp=new Array(1<<n),finalSum=new Uint16Array(1<<n);
    for(let mask=1;mask<(1<<n);mask++){const bit=mask&-mask;finalSum[mask]=finalSum[mask^bit]+weightedCost[1110+s[31-Math.clz32(bit)]];}
    dp[0]={strict:empty(),practical:empty()};
    function pc(x){let k=0;while(x){x&=x-1;k++;}return k;}
    function solve(mask){
      if(dp[mask])return dp[mask];const z=pc(mask);
      if(z===1){const q=cost(1110+s[31-Math.clz32(mask)],1);return dp[mask]={strict:q,practical:q};}
      let strict={weighted:Infinity,total:Infinity,faceValue:Infinity,highCards:Infinity,rounds:Infinity,g:-1};
      const options=[];
      for(const {g,b} of parts){
        if(b.slice(0,4).some(x=>(x&mask)===mask))continue;
        const q=cost(g,z),p=cost(g,z);
        if(10000*(q.weighted+finalSum[mask]-finalSum[b[4]&mask])>(10000+TOLERANCE_BPS)*strict.weighted)continue;
        for(let r=0;r<4;r++){const sub=b[r]&mask;if(sub){const child=solve(sub);add(q,child.strict);add(p,child.practical);}}
        if(compare(q,strict)<0)strict=q;
        if(within(p,strict))options.push(p);
      }
      const practical=choosePractical(options,strict);
      if(!practical)throw Error("No admissible four-card continuation");
      return dp[mask]={strict,practical};
    }
    const result=solve((1<<n)-1).practical,move={...result,guess:GUESSES[result.g].slice(),method:"Practical endgame"};
    if(exactCache.size>=1024)exactCache.clear();exactCache.set(ky,move);return move;
  }
  // Compute all feedback histogram sizes by subset-match marginals, using
  // binomial inversion. This avoids a 111 million-cell feedback matrix and
  // keeps off-policy recommendations fast even for large candidate sets.
  const masks=Array.from({length:16},(_,m)=>{let x=0;for(let p=0;p<4;p++)if(m&(1<<p))x|=15<<(4*p);return x;});
  const bits=Array.from({length:16},(_,m)=>m.toString(2).replace(/0/g,"").length);
  const activeMasks=Array.from({length:5},(_,k)=>Array.from({length:(1<<k)-1},(_,i)=>i+1));
  const logs=Array.from({length:N+1},(_,i)=>i?Math.log2(i):0);
  const quarter=weightedCost.map(w=>Math.pow(w/4,.25)),half=weightedCost.map(w=>Math.sqrt(w/4));
  function rank(s){
    const n=s.length,counts=masks.map(m=>new Uint16Array(m+1));
    for(const t of s){const x=zeroPacked[t];for(let m=1;m<=15;m++)counts[m][x&masks[m]]++;}
    let best=[-1,-1,-1,-1,-1,-1,-1],val=best.slice(),perLength=Array.from({length:5},()=>[-1,-1,-1]),perVal=Array.from({length:5},()=>[-1,-1,-1]);
    for(const g of actions(s)){
      const k=lengthCost[g],x=zeroEncoded[g],m=[0,0,0,0,0];
      for(const a of activeMasks[k])m[bits[a]]+=counts[a][x&masks[a]];
      const d=m[4],c=m[3]-4*d,b=m[2]-3*c-6*d,a=m[1]-2*b-3*c-4*d,z=n-a-b-c-d;
      const bins=[z,a,b,c,d],mx=Math.max(z,a,b,c);if(mx===n)continue;
      const gi=1-(z*z+a*a+b*b+c*c)/(n*n),en=logs[n]-bins.reduce((q,v)=>q+v*logs[v],0)/n,mg=1-mx/n;
      const price=weightedCost[g]/4;
      const scores=[gi/quarter[g],gi/half[g],gi/price,en/quarter[g],en/half[g],en/price,mg/quarter[g]];
      for(let i=0;i<scores.length;i++)if(scores[i]>val[i]+1e-12||Math.abs(scores[i]-val[i])<=1e-12&&(best[i]<0||actionCompare(g,best[i])<0)){best[i]=g;val[i]=scores[i];}
      [gi,en,mg].forEach((v,i)=>{if(v>perVal[k][i]+1e-12||Math.abs(v-perVal[k][i])<=1e-12&&(perLength[k][i]<0||actionCompare(g,perLength[k][i])<0)){perLength[k][i]=g;perVal[k][i]=v;}});
    }
    return [...new Set([...best,...perLength.flat()].filter(g=>g>=0))];
  }
  function evaluate(s,g,fn){const q=cost(g,s.length),bins=byId(s,g);for(let r=0;r<K;r++)if(bins[r].length)add(q,fn(bins[r]));return q;}
  function continuation(s){
    const ky=key(s),known=getPolicy().get(ky);if(known)return known;
    if(s.length<=10)return exactSmall(s);
    const old=rolloutCache.get(ky);if(old)return old;
    const q=evaluate(s,rank(s)[0],continuation);
    if(rolloutCache.size>=4096)rolloutCache.clear();rolloutCache.set(ky,q);return q;
  }
  function recommend(possible){
    if(!possible.length)return null;const s=possible.slice().sort((a,b)=>a-b);
    let move=getPolicy().get(key(s));
    if(!move){
      if(s.length<=12)move=exactSmall(s);
      else{
        const candidates=rank(s);
        if(s.length<=80){
          const best=choosePractical(candidates.map(g=>evaluate(s,g,continuation)));
          move={...best,guess:GUESSES[best.g].slice(),method:"Adaptive estimate"};
        }else{
          // A full adaptive rollout from a large manually altered state
          // would block the browser. Use the benchmarked weighted Gini strategy,
          // without displaying an unsupported expected-cost estimate.
          const g=candidates[0];move={guess:GUESSES[g].slice(),method:"Adaptive search"};
        }
      }
    }
    return {...move,guess:move.guess.slice(),counts:outcomes(s,move.guess).map(x=>x.length)};
  }
  return {ALL,GUESSES,digits,validGuess,format,feedback,outcomes,snapshot,recommend,candidateValues};
});
