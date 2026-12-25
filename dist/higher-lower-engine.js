"use strict";
/* Exact interval optimisation, with a unit cost for each submitted guess.
   Among strategies with identical total guess counts, minimise total cards. */
const HigherLowerCoach=(()=>{
  const MIN=1,MAX=30,CARD_MAX=7;
  const ALL=Array.from({length:MAX},(_,i)=>i+MIN);
  const validGuess=g=>Number.isInteger(g)&&g>=MIN&&g<=MAX;
  const cardCount=g=>Math.ceil(g/CARD_MAX);
  function cards(g){
    if(!validGuess(g))return [];
    const n=cardCount(g),base=Math.floor(g/n),remainder=g%n;
    // Distribute the sum evenly: minimum count, smallest maximum card value.
    return Array.from({length:n},(_,i)=>base+(i>=n-remainder?1:0));
  }
  const EMPTY=Object.freeze({rounds:0,totalCards:0,maxRounds:0,maxCards:0});
  const table=Array.from({length:MAX+2},()=>Array(MAX+2));
  const compare=(a,b)=>a.rounds-b.rounds||a.totalCards-b.totalCards||
    a.maxRounds-b.maxRounds||a.maxCards-b.maxCards||a.guess-b.guess;
  function solve(lo,hi){return lo>hi?EMPTY:table[lo][hi];}
  function rank(lo,hi){
    if(!validGuess(lo)||!validGuess(hi)||lo>hi)return [];
    const n=hi-lo+1,options=[];
    for(let g=lo;g<=hi;g++){
      const lower=solve(lo,g-1),upper=solve(g+1,hi),cost=cardCount(g);
      options.push({guess:g,rounds:n+lower.rounds+upper.rounds,
        totalCards:n*cost+lower.totalCards+upper.totalCards,
        maxRounds:1+Math.max(lower.maxRounds,upper.maxRounds),
        maxCards:cost+Math.max(lower.maxCards,upper.maxCards)});
    }
    return options.sort(compare);
  }
  for(let size=1;size<=MAX;size++)for(let lo=MIN;lo+size-1<=MAX;lo++){
    const hi=lo+size-1;table[lo][hi]=Object.freeze(rank(lo,hi)[0]);
  }
  const feedback=(target,guess)=>guess===target?"correct":guess>target?"high":"low";
  const outcomes=(possible,g)=>{
    const bins={high:[],low:[],correct:[]};
    if(validGuess(g))for(const t of possible)bins[feedback(t,g)].push(t);
    return bins;
  };
  function snapshot(history){
    let lo=MIN,hi=MAX,won=false,spent=0,last=null;
    const invalid=()=>({lo,hi,possible:[],won:false,spent,last,invalid:true});
    if(!Array.isArray(history))return invalid();
    for(const row of history){
      if(!row||won||lo===hi||!validGuess(row.guess))return invalid();
      const {guess:g,result}=row;
      if(result==="high")hi=Math.min(hi,g-1);
      else if(result==="low")lo=Math.max(lo,g+1);
      else if(result==="correct"&&g>=lo&&g<=hi){lo=hi=g;won=true;}
      else return invalid();
      if(lo>hi)return invalid();
      spent+=cardCount(g);last=g;
    }
    return {lo,hi,possible:ALL.slice(lo-1,hi),won,spent,last,invalid:false};
  }
  function recommend(lo,hi){return validGuess(lo)&&validGuess(hi)&&lo<=hi?table[lo][hi]:null;}
  return {MIN,MAX,CARD_MAX,ALL,validGuess,cardCount,cards,feedback,outcomes,snapshot,recommend,rank};
})();
if(typeof module!=="undefined")module.exports=HigherLowerCoach;
