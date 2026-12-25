"use strict";
const $=id=>document.getElementById(id);
const STORE="guess-coach-session-v4";
const PREVIOUS_STORE="guess-coach-session-v3";
const EARLIER_STORE="guess-coach-session-v2";
const OLD_STORE="guess-coach-session-v1";
let recommendationButton=null;
let history=[],actualCards=[],trackCards=false,model="112",worker=null,request=0,options=[],autoFill=true,searching=false;
const labels={burning:"Burning",warm:"Warm",cold:"Cold",freezing:"Freezing",warmer:"Warmer",colder:"Colder",same:"Same",correct:"Correct"};
function loadSession(){
  try{
    const saved=JSON.parse(localStorage.getItem(STORE)||"null");
    // The Burning/Warm boundary changed from v3. Preserve compatible
    // histories and preferences without reinterpreting old feedback.
    const previous=saved?null:JSON.parse(localStorage.getItem(PREVIOUS_STORE)||"null");
    const earlier=saved||previous?null:JSON.parse(localStorage.getItem(EARLIER_STORE)||"null");
    const x=saved||previous||earlier||JSON.parse(localStorage.getItem(OLD_STORE)||"null");
    if(!x)return;
    if(Coach.models[x.model])model=x.model;
    const opening=x.history?.[0]?.result;
    const compatible=!!(saved||!x.history?.length||previous&&["cold","freezing","correct"].includes(opening)||earlier&&opening==="correct");
    if(compatible&&Array.isArray(x.history)&&!Coach.snapshot(x.history).invalid)history=x.history.map(r=>({guess:r.guess,result:r.result,...(validCards(r.cards,r.guess)?{cards:r.cards}: {})}));
    trackCards=typeof x.trackCards==="boolean"?x.trackCards:Array.isArray(x.history)&&x.history.some(r=>validCards(r.cards,r.guess));
    if(!saved){
      if(Array.isArray(x.history)&&x.history.length&&!history.length) $("rules-update-note").hidden=false;
      saveSession();
    }
  }catch(_){}
}
function saveSession(){try{localStorage.setItem(STORE,JSON.stringify({history,model,trackCards}));}catch(_){}}
function state(){return Coach.snapshot(history);}
function currentGuess(){const raw=$("guess").value;return raw.trim()===""?NaN:Number(raw);}
function cardSum(cards){return cards.reduce((sum,v)=>sum+v,0);}
function validCards(cards,g){return Array.isArray(cards)&&cards.length>=1&&cards.length<=5&&cards.every(v=>Number.isInteger(v)&&v>=1&&v<=10)&&cardSum(cards)===g;}
function cardClass(v){return "num-card"+(v>=8?" rare":v>=6&&Coach.models[model].weights[0]!==Coach.models[model].weights[1]?" medium":"");}
function cardCost(cards){return cards.reduce((sum,v)=>sum+Coach.models[model].weights[v<=5?0:v<=7?1:2],0);}
function plural(n,w){return n+" "+(n===1?w:w==="guess"?"guesses":w+"s");}
function setError(s){$("error").textContent=s;$("error").hidden=!s;}
function setGuess(g,manual=true){$("guess").value=Number.isInteger(g)?g:"";if(manual)autoFill=false;setError("");renderEntry();}
function append(parent,tag,className,txt){
  const el=document.createElement(tag);if(className)el.className=className;if(txt!==undefined)el.textContent=txt;parent.appendChild(el);return el;
}
function updateMiamiStatus(){
  const s=state(),valid=history.filter(r=>validCards(r.cards,r.guess)),spent=valid.reduce((n,r)=>n+r.cards.length,0);
  const expected=options[0]?.expected;
  MiamiUI.status("hot",{round:s.won?"Complete":history.length+1,guesses:history.length,spent:trackCards?spent:"Not tracked",remaining:s.possible.length,
    finish:s.won?"0":expected!=null?expected.toFixed(2):"—",spentNote:trackCards&&history.length>valid.length?plural(history.length-valid.length,"round")+" unrecorded":"",
    finishNote:s.won?"":expected!=null?"Weighted estimate":searching?"Calculating":"Not available"});
}
function syncHotGuess(){
  MiamiUI.guessStatus("hot",recommendationButton,options.length?currentGuess()===options[0].guess:null,state().won);
}
function renderState(){
  const {possible,prev,won}=state();
  $("model").value=model;
  $("entry-heading").textContent=won?"Target found: "+prev:"Round "+(history.length+1)+" · Log a guess";
  $("track-cards").checked=trackCards;
  $("cards-metric").hidden=!trackCards;
  $("metrics").classList.toggle("tracking-off",!trackCards);
  $("actual-composition").hidden=!trackCards;
  $("possible-count").innerHTML=possible.length+'<span class="metric-unit"> / 50</span>';
  $("progress").style.width=(possible.length/50*100)+"%";
  $("guess-count").textContent=history.length;
  $("last-guess").textContent=history.length?"Last guess: "+prev:"No guesses yet";
  let n=0,h=0,missing=0;for(const item of history){if(validCards(item.cards,item.guess)){n+=item.cards.length;h+=item.cards.filter(v=>v>=8).length;}else missing++;}
  $("card-count").textContent=n;$("rare-count").textContent=plural(h,"Q8+ card")+(missing?" · "+plural(missing,"round")+" not recorded":"");
  $("undo").disabled=!history.length;
  $("history-count").textContent=plural(history.length,"guess");
  const grid=$("number-grid");grid.replaceChildren();
  for(const x of Coach.ALL){
    const el=append(grid,"div","cell"+(!possible.includes(x)?" eliminated":"")+(x===prev?" previous":"")+(won&&x===prev?" found":""),x);
    el.setAttribute("aria-label",x+(possible.includes(x)?", possible":", eliminated")+(x===prev?", last guess":"")+(won&&x===prev?", confirmed answer":""));
  }
  renderEntry();renderHistory();updateMiamiStatus();
}
function renderEntry(){
  const {possible,prev,won}=state(),g=currentGuess(),valid=Coach.validGuess(g);
  $("guess").disabled=won;$("increment").disabled=won||!valid||g===50;$("decrement").disabled=won||!valid||g===1;
  const combo=$("card-combo");combo.replaceChildren();
  if(valid){
    const c=Coach.makeCosts(model)[g];
    for(const v of c.cards)append(combo,"div",cardClass(v),v);
    $("composition-details").textContent=plural(c.count,"card")+" · "+plural(c.rare,"Q8+ card")+" · Cost: "+c.cost;
  }else{append(combo,"span","muted","Enter 1–50");$("composition-details").textContent="";}
  if(trackCards)renderActualCards(g,won);
  const ready=valid&&(!trackCards||validCards(actualCards,g));
  const o=valid?Coach.outcomes(possible,g,prev):null;
  const btns=$("feedback-buttons");btns.replaceChildren();
  btns.classList.toggle("opening",!prev);
  for(const r of Coach.feedbackKeys(prev)){
    const b=append(btns,"button","feedback-btn "+r,labels[r]);
    b.type="button";b.disabled=!ready||won||!!o&&!o[r].length;
    if(o)append(b,"small","",o[r].length?plural(o[r].length,"target"):"Not possible");
    b.setAttribute("aria-label",labels[r]+(o?(o[r].length?", "+plural(o[r].length,"target"):", not possible"):""));
    b.addEventListener("click",()=>record(r));
  }
  $("feedback-help").textContent=won?"":prev?"Compared with "+prev+": closer = warmer, further = colder, equal distance = same.":"Distance from the answer: Burning 1–3 · Warm 4–8 · Cold 9–15 · Freezing 16+.";
  $("feedback-help").hidden=won;syncHotGuess();
}
function renderActualCards(g,won){
  const selected=$("actual-cards");selected.replaceChildren();
  const sum=cardSum(actualCards),match=validCards(actualCards,g);
  for(const [i,v] of actualCards.entries()){
    const b=append(selected,"button",cardClass(v)+" actual-card",v);
    b.type="button";b.disabled=won;b.setAttribute("aria-label","Remove card "+v+" at position "+(i+1));
    b.addEventListener("click",()=>{actualCards.splice(i,1);autoFill=false;setError("");renderEntry();});
  }
  if(!actualCards.length)append(selected,"span","muted",won?"Cards not recorded":"No cards selected");
  for(const b of $("card-picker").children)b.disabled=won||actualCards.length===5;
  $("copy-suggestion").disabled=won||!Coach.validGuess(g);
  $("clear-cards").disabled=won||!actualCards.length;
  const status=$("actual-total");
  status.classList.toggle("matched",match);
  status.textContent=plural(actualCards.length,"card")+" selected · Total "+sum+
    (match?" · Matches guess":won?"":Coach.validGuess(g)?" · "+(actualCards.length?"Must equal "+g:"Select cards totaling "+g):" · Enter a guess");
}
function record(result){
  const s=state(),g=currentGuess();
  if(s.won)return;
  if(!Coach.validGuess(g)){setError("Enter a whole number from 1 to 50.");return;}
  if(trackCards&&!validCards(actualCards,g)){setError("Select 1–5 cards that add up to your guess.");return;}
  const o=Coach.outcomes(s.possible,g,s.prev);
  if(!o[result]||!o[result].length){setError("That feedback conflicts with previous rounds. Check the guess and result, or undo the last round.");return;}
  history.push({guess:g,result,...(trackCards?{cards:actualCards.slice()}: {})});
  if(result!=="correct"||!trackCards)actualCards=[];
  setError("");autoFill=true;saveSession();$("guess").value=result==="correct"?g:"";renderState();refresh();
}
function renderHistory(){
  const target=$("history");target.replaceChildren();
  if(!history.length){append(target,"div","empty","Your recorded guesses will appear here.");return;}
  const table=append(target,"table","history-table");
  const head=append(table,"thead"),tr=append(head,"tr");
  ["Round","Guess","Feedback",...(trackCards?["Cards played"]:[]),"Left"].forEach(x=>append(tr,"th","",x));
  const body=append(table,"tbody");
  let possible=Coach.ALL.slice(),previous=0;
  history.forEach((r,i)=>{
    possible=Coach.outcomes(possible,r.guess,previous)[r.result];previous=r.guess;
    const row=append(body,"tr");append(row,"td","",i+1);append(row,"td","guess-history",r.guess);
    const f=append(row,"td");append(f,"span","feedback-tag "+r.result,labels[r.result]);
    if(trackCards){
      const cards=append(row,"td","history-cards");
      if(validCards(r.cards,r.guess)){
        append(cards,"strong","",r.cards.join(" + "));
        append(cards,"small","muted",plural(r.cards.length,"card"));
      }else{append(cards,"span","muted","Not recorded");}
    }
    append(row,"td","history-remaining",possible.length.toLocaleString("en-GB"));
  });
}
function useGuess(g){setGuess(g,true);$("guess").focus({preventScroll:true});}
function renderRecommendations(method,done){
  const target=$("recommendations"),s=state();target.replaceChildren();recommendationButton=null;updateMiamiStatus();syncHotGuess();
  const status=$("search-status");status.classList.toggle("loading",!done);
  status.hidden=done;status.textContent=done?"":"Calculating…";
  if(s.won){
    status.hidden=true;
    const box=append(target,"div","success-box");append(box,"span","","Target confirmed");append(box,"strong","",s.prev);append(box,"p","","Found in "+plural(history.length,"guess")+".");
    const btn=append(box,"button","use-button","Play again");btn.addEventListener("click",reset);
    return;
  }
  if(!options.length){append(target,"div","empty","Calculating potential next guesses…");return;}
  const best=options[0],card=append(target,"div","best"),top=append(card,"div","best-top"),group=append(top,"div","best-number");
  append(group,"strong","",best.guess);
  const info=append(group,"div");append(info,"div","rec-tag",s.prev?best.win?"Recommended guess":"Recommended probe":"Recommended opener");
  if(s.prev&&!best.win)append(info,"p","","Information only");
  const b=append(top,"button","use-button","Use recommended guess");recommendationButton=b;b.addEventListener("click",()=>useGuess(best.guess));syncHotGuess();
  const deck=append(card,"div","hot-rec-deck");append(deck,"span","field-label","Cards to play");const cards=append(deck,"div","card-combo");for(const v of best.cards)append(cards,"div",cardClass(v),v);
  const details=append(card,"div","best-details");
  const d1=append(details,"div");append(d1,"span","","Cards for this guess");append(d1,"strong","",best.count+" · "+plural(best.rare,"Q8+ card"));
  const d2=append(details,"div");append(d2,"span","",best.expected!=null?"Expected cost to win":"Cost of this guess");append(d2,"strong","",best.expected!=null?best.expected.toFixed(2):best.cost);
  const outcomes=append(card,"div","outcome-summary");
  if(!s.prev){
    for(const key of ["burning","warm","cold","freezing"])append(outcomes,"span","outcome-chip "+key,best[key]+" "+key);
  }else{
    append(outcomes,"span","outcome-chip warm",best.nw+" warmer");
    append(outcomes,"span","outcome-chip cold",best.nc+" colder");
    append(outcomes,"span","outcome-chip same",best.ns+" same");
  }
  append(outcomes,"span","outcome-chip correct",(best.win?1:0)+" correct");
  if(options.length>1){
    const a=append(target,"div","alt-title");append(a,"span","","Other potential guesses");
    const list=append(target,"div","option-list");
    for(const o of options.slice(1,5)){
      const row=append(list,"div","option-row");append(row,"div","option-number",o.guess);
      const label=append(row,"div","option-info");
      append(label,"strong","",o.expected!=null?"Cost to win: "+o.expected.toFixed(2):o.count+" cards · Cost: "+o.cost);
      append(label,"span","",s.prev?o.nw+" W / "+o.nc+" C / "+o.ns+" S · "+(o.win?"Possible target":"Probe"):(o.burning+" B / "+o.warm+" W / "+o.cold+" C / "+o.freezing+" F"));
      const btn=append(row,"button","option-action","Use");btn.setAttribute("aria-label","Use guess "+o.guess);btn.addEventListener("click",()=>useGuess(o.guess));
    }
  }
}
function refresh(){
  if(worker){worker.terminate();worker=null;}
  const s=state(),id=++request;
  if(s.won){options=[];renderRecommendations("Game complete",true);return;}
  options=Coach.quickRank(s.possible,s.prev,model);
  if(autoFill&&options.length)setGuess(options[0].guess,false);
  if(!s.prev||s.possible.length<=1||Coach.certifiedMove(s.possible,s.prev,model)){searching=false;renderRecommendations(s.prev?(s.possible.length<=1?"Target determined":"Optimised continuation"):"Opening strategy",true);return;}
  searching=true;renderRecommendations("Quick information ranking",false);
  try{
    worker=new Worker("worker.js?v=burn3-1");
    worker.onmessage=e=>{
      const data=e.data;if(data.id!==request)return;
      options=data.options||options;
      if(autoFill&&options.length)setGuess(options[0].guess,false);
      renderRecommendations(data.mode,data.done);searching=!data.done;
      if(data.done&&worker){worker.terminate();worker=null;}
    };
    worker.onerror=()=>{if(id!==request)return;searching=false;renderRecommendations("Quick information ranking",true);if(worker){worker.terminate();worker=null;}};
    worker.postMessage({id,possible:s.possible,prev:s.prev,model});
  }catch(_){searching=false;renderRecommendations("Quick information ranking",true);}
}
function reset(){
  $("rules-update-note").hidden=true;
  history=[];actualCards=[];autoFill=true;setError("");$("guess").value=Coach.defaultOpener(model);saveSession();renderState();refresh();
}
$("guess").addEventListener("input",()=>{autoFill=false;setError("");renderEntry();});
$("increment").addEventListener("click",()=>{const g=currentGuess();if(Coach.validGuess(g)&&g<50)setGuess(g+1,true);});
$("decrement").addEventListener("click",()=>{const g=currentGuess();if(Coach.validGuess(g)&&g>1)setGuess(g-1,true);});
$("undo").addEventListener("click",()=>{if(!history.length)return;const r=history.pop();actualCards=validCards(r.cards,r.guess)?r.cards.slice():[];autoFill=false;setError("");$("guess").value=r.guess;saveSession();renderState();refresh();});
$("reset").addEventListener("click",reset);
$("model").addEventListener("change",()=>{model=$("model").value;saveSession();renderState();refresh();});
$("track-cards").addEventListener("change",()=>{trackCards=$("track-cards").checked;setError("");saveSession();renderState();});
for(let v=1;v<=10;v++){
  const b=append($("card-picker"),"button","pick-card"+(v>=8?" rare":""),v);
  b.type="button";b.setAttribute("aria-label","Add card "+v);
  b.addEventListener("click",()=>{if(!trackCards||actualCards.length>=5||state().won)return;actualCards.push(v);autoFill=false;setError("");renderEntry();});
}
$("copy-suggestion").addEventListener("click",()=>{const g=currentGuess();if(!trackCards||!Coach.validGuess(g)||state().won)return;actualCards=Coach.makeCosts(model)[g].cards.slice();autoFill=false;setError("");renderEntry();});
$("clear-cards").addEventListener("click",()=>{actualCards=[];autoFill=false;setError("");renderEntry();});
loadSession();$("guess").value=state().won?state().prev:Coach.defaultOpener(model);
if(state().won){const r=history[history.length-1];actualCards=validCards(r.cards,r.guess)?r.cards.slice():[];}
renderState();refresh();
