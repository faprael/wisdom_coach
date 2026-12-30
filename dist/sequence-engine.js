"use strict";
/* Exact positional-match game. Targets are canonical numbers 0–999; display
 * values are 1–10. A short guess tests the leftmost positions only. */
(function(root,factory){
  if(typeof module==="object"&&module.exports)module.exports=factory(require("./sequence-policy.js"));
  else root.SequenceCoach=factory(root.SequencePolicy);
})(typeof globalThis!=="undefined"?globalThis:this,function(policy){
  const ALL=Array.from({length:1000},(_,i)=>i);
  function digits(t){return [Math.floor(t/100)+1,Math.floor(t/10)%10+1,t%10+1];}
  const targetDigits=ALL.map(digits);
  function validGuess(g){return Array.isArray(g)&&g.length>=1&&g.length<=3&&g.every(v=>Number.isInteger(v)&&v>=1&&v<=10);}
  function format(g){return g.join(" – ");}
  const GUESSES=[];
  for(let k=1;k<=3;k++)for(let a=1;a<=10;a++)
    for(let b=1;b<=(k>=2?10:1);b++)
      for(let c=1;c<=(k===3?10:1);c++)GUESSES.push(k===1?[a]:k===2?[a,b]:[a,b,c]);
  const guessId=g=>g.length===1?g[0]-1:g.length===2?10+(g[0]-1)*10+g[1]-1:110+(g[0]-1)*100+(g[1]-1)*10+g[2]-1;
  const face=g=>g.reduce((n,v)=>n+v,0);
  const high=g=>g.reduce((n,v)=>n+(v>=8?1:0),0);
  // Gentle model in integer quarter-cost units: cards 1–2 cost 4,
  // 3–4 cost 5, 5–6 cost 6, 7–8 cost 7, 9–10 cost 8.
  const weight=g=>g.reduce((n,v)=>n+4+Math.floor((v-1)/2),0);
  const faceCosts=GUESSES.map(face),highCosts=GUESSES.map(high),weightedCosts=GUESSES.map(weight);
  // Gentle remains the cost anchor. Among complete estimated continuations
  // within 1% of the lowest weighted cost, prefer fewer physical cards,
  // then fewer guesses; break ties by weight, face value and Q8+ usage.
  // Keep the tolerance internal; displayed totals remain real card counts.
  function compare(a,b){
    return a.weighted-b.weighted||a.total-b.total||a.faceValue-b.faceValue||a.highCards-b.highCards||a.rounds-b.rounds||a.g-b.g;
  }
  const TOLERANCE_BPS=100;
  const practicalCompare=(a,b)=>a.total-b.total||a.rounds-b.rounds||a.weighted-b.weighted||a.faceValue-b.faceValue||a.highCards-b.highCards||a.g-b.g;
  const within=(a,b)=>10000*a.weighted<=(10000+TOLERANCE_BPS)*b.weighted;
  function choosePractical(options,strict){
    if(!strict)strict=options.reduce((a,b)=>!a||compare(b,a)<0?b:a,null);
    return options.reduce((best,q)=>within(q,strict)&&(!best||practicalCompare(q,best)<0)?q:best,null);
  }
  const actionOrder=GUESSES.map((_,i)=>i).sort((a,b)=>
    weightedCosts[a]-weightedCosts[b]||GUESSES[a].length-GUESSES[b].length||faceCosts[a]-faceCosts[b]||highCosts[a]-highCosts[b]||a-b);
  function cost(g,n){return {weighted:weightedCosts[g]*n,total:GUESSES[g].length*n,faceValue:faceCosts[g]*n,highCards:highCosts[g]*n,rounds:n,g};}
  function add(a,b){a.weighted+=b.weighted;a.total+=b.total;a.faceValue+=b.faceValue;a.highCards+=b.highCards;a.rounds+=b.rounds;return a;}
  const emptyCost=()=>({weighted:0,total:0,faceValue:0,highCards:0,rounds:0,g:-1});
  let feedbackMatrix;
  function feedback(t,g){return g.reduce((s,v,i)=>s+(targetDigits[t][i]===v?1:0),0);}
  function getMatrix(){
    if(feedbackMatrix)return feedbackMatrix;
    feedbackMatrix=new Uint8Array(GUESSES.length*1000);
    for(let i=0;i<GUESSES.length;i++){
      const g=GUESSES[i];
      for(let t=0;t<1000;t++)feedbackMatrix[i*1000+t]=feedback(t,g);
    }
    return feedbackMatrix;
  }
  function outcomes(possible,guess){
    const bins=[[],[],[],[]],m=getMatrix(),offset=guessId(guess)*1000;
    for(const t of possible)bins[m[offset+t]].push(t);
    return bins;
  }
  function snapshot(history){
    let possible=ALL.slice(),won=false,cards=0;
    for(const row of history){
      if(won||!row||!validGuess(row.guess)||!Number.isInteger(row.result)||row.result<0||row.result>row.guess.length)return {possible:[],won:false,cards,invalid:true};
      possible=outcomes(possible,row.guess)[row.result];
      if(!possible.length)return {possible:[],won:false,cards,invalid:true};
      cards+=row.guess.length;won=row.result===3;
    }
    return {possible,won,cards,invalid:false};
  }
  const stateKey=s=>s.join(",");
  let policyStates;
  // Index by the candidate set, rather than only the sequence of feedback.
  // This also reuses the validated policy after manual moves reaching a known state.
  function getPolicy(){
    if(policyStates)return policyStates;
    policyStates=new Map();
    if(!policy)return policyStates;
    function visit(s,path){
      const guess=policy[path];
      if(!validGuess(guess)||!s.length)return null;
      const b=outcomes(s,guess);
      const totals=cost(guessId(guess),s.length);let maxCards=guess.length,maxRounds=1;
      for(let i=0;i<3;i++)if(b[i].length){
        if(b[i].length===s.length)return null;
        const child=visit(b[i],path+i);if(!child)return null;
        add(totals,child);
        maxCards=Math.max(maxCards,guess.length+child.maxCards);
        maxRounds=Math.max(maxRounds,1+child.maxRounds);
      }
      const value={guess:guess.slice(),...totals,maxCards,maxRounds,method:"Validated strategy"};
      policyStates.set(stateKey(s),value);return value;
    }
    visit(ALL,"R");return policyStates;
  }
  // Exact strict-weight anchor plus a recursively validated practical policy.
  // Retain the weight/card Pareto frontier of equivalent partitions.
  const exactCache=new Map();
  function exactSmall(s){
    const key=stateKey(s),prior=exactCache.get(key);if(prior)return prior;
    const n=s.length,m=getMatrix(),full=(1<<n)-1;
    if(n===1)return {...cost(110+s[0],1),guess:digits(s[0]),method:"Exact endgame"};
    const parts=[],shortest=new Map();
    for(const g of actionOrder){
      const b=[0,0,0,0];for(let i=0;i<n;i++)b[m[g*1000+s[i]]]|=1<<i;
      const partition=b.slice(0,3).sort((a,b)=>a-b).join(",")+";"+b[3];
      const len=GUESSES[g].length;
      if((shortest.get(partition)??Infinity)>len){shortest.set(partition,len);parts.push({g,b});}
    }
    const dp=new Array(1<<n),finalSum=new Uint16Array(1<<n);
    for(let mask=1;mask<=full;mask++){const bit=mask&-mask;finalSum[mask]=finalSum[mask^bit]+weightedCosts[110+s[31-Math.clz32(bit)]];}
    dp[0]={strict:emptyCost(),practical:emptyCost()};
    function pc(x){let k=0;while(x){x&=x-1;k++;}return k;}
    function solve(mask){
      if(dp[mask])return dp[mask];
      const size=pc(mask);
      if(size===1){const q=cost(110+s[31-Math.clz32(mask)],1);return dp[mask]={strict:q,practical:q};}
      let strict={weighted:Infinity,total:Infinity,faceValue:Infinity,highCards:Infinity,rounds:Infinity,g:-1};
      const options=[];
      for(const {g,b} of parts){
        const a=b[0]&mask,c=b[1]&mask,d=b[2]&mask;
        if(a===mask||c===mask||d===mask)continue;
        const next=cost(g,size),practical=cost(g,size);
        if(10000*(next.weighted+finalSum[mask]-finalSum[b[3]&mask])>(10000+TOLERANCE_BPS)*strict.weighted)continue;
        for(const sub of [a,c,d])if(sub){const child=solve(sub);add(next,child.strict);add(practical,child.practical);}
        if(compare(next,strict)<0)strict=next;
        if(within(practical,strict))options.push(practical);
      }
      const practical=choosePractical(options,strict);
      if(!practical)throw Error("No admissible sequence continuation");
      return dp[mask]={strict,practical};
    }
    const result=solve(full).practical;
    const move={...result,guess:GUESSES[result.g].slice(),method:"Practical endgame"};
    if(exactCache.size>=512)exactCache.clear();exactCache.set(key,move);
    return move;
  }
  const logs=Array.from({length:1001},(_,i)=>i?Math.log2(i):0);
  const priceQuarter=weightedCosts.map(w=>Math.pow(w/4,.25)),priceHalf=weightedCosts.map(w=>Math.sqrt(w/4));
  // Candidate ranks for off-policy guesses. A cheaper weighted submission
  // wins an information-score tie, because actionOrder is cost sorted.
  function rankQuick(s,all=false){
    const n=s.length,m=getMatrix(),count=all?(n<=120?7:3):1;
    const scores=new Array(count).fill(-Infinity),best=new Array(count).fill(-1);
    for(const g of actionOrder){
      let a=0,b=0,c=0,d=0;const off=g*1000;
      for(const t of s){switch(m[off+t]){case 0:a++;break;case 1:b++;break;case 2:c++;break;default:d++;}}
      if(Math.max(a,b,c)===n)continue;
      const gain=1-(a*a+b*b+c*c)/(n*n);
      const values=[gain/priceQuarter[g]];
      if(all){
        const entropy=(n*logs[n]-a*logs[a]-b*logs[b]-c*logs[c]-d*logs[d])/n;
        const maxGain=1-Math.max(a,b,c)/n;
        values.push(entropy/priceHalf[g],maxGain/priceQuarter[g]);
        if(count===7)values.push(gain/priceHalf[g],gain/(weightedCosts[g]/4),entropy/priceQuarter[g],entropy/(weightedCosts[g]/4));
      }
      for(let i=0;i<count;i++)if(values[i]>scores[i]+1e-12){scores[i]=values[i];best[i]=g;}
    }
    return [...new Set(best.filter(g=>g>=0))];
  }
  const rolloutCache=new Map();
  function evaluate(s,g,continuation){
    const result=cost(g,s.length),b=outcomes(s,GUESSES[g]);
    for(let i=0;i<3;i++)if(b[i].length)add(result,continuation(b[i]));
    return result;
  }
  // Simulate a feasible continuation on each feedback branch rather than
  // judging alternatives on immediate information gain alone. The known
  // policy and exact short endgames take precedence over heuristic moves.
  function continuation(s){
    if(!s.length)return emptyCost();
    const key=stateKey(s),known=getPolicy().get(key);
    if(known)return known;
    if(s.length<=10)return exactSmall(s);
    const prev=rolloutCache.get(key);if(prev)return prev;
    const g=rankQuick(s)[0];
    if(g===undefined)return exactSmall(s); // only a determined answer can reach this
    const outcome=evaluate(s,g,continuation);
    if(rolloutCache.size>=4096)rolloutCache.clear();rolloutCache.set(key,outcome);
    return outcome;
  }
  function quick(s){
    if(s.length===1)return {...cost(110+s[0],1),guess:digits(s[0]),method:"Answer determined"};
    const ranked=rankQuick(s,true),options=ranked.map(g=>evaluate(s,g,continuation));
    const best=options.length?choosePractical(options):null;
    if(!best)return {guess:digits(s[0]),method:"Candidate guess"};
    return {...best,guess:GUESSES[best.g].slice(),method:"Adaptive estimate"};
  }
  function recommend(possible){
    if(!possible.length)return null;
    const s=possible.slice().sort((a,b)=>a-b);
    const known=getPolicy().get(stateKey(s));
    const move=known||(s.length<=12?exactSmall(s):quick(s));
    return {...move,guess:move.guess.slice(),counts:outcomes(s,move.guess).map(x=>x.length)};
  }
  function candidateValues(s){return [0,1,2].map(p=>Array.from(new Set(s.map(t=>targetDigits[t][p]))).sort((a,b)=>a-b));}
  return {ALL,GUESSES,digits,validGuess,format,feedback,outcomes,snapshot,recommend,candidateValues};
});
