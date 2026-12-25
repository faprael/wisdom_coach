"use strict";
const HigherLowerGame=(()=>{
  const C=HigherLowerCoach,$=id=>document.getElementById("hl-"+id);
  const STORE="wisdom-coach-higher-lower-v1",labels={high:"Too High",low:"Too Low",correct:"Correct"};
  let ready=false,history=[],state=C.snapshot([]),draft=null,recommendationButton=null;
  const plural=(n,s)=>n+" "+s+(n===1?"":s==="guess"?"es":"s");
  const resolved=()=>state.possible.length===1;
  const append=(parent,tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;parent.appendChild(el);return el;};
  function setError(message){$("error").textContent=message;$("error").hidden=!message;}
  function getGuess(){const raw=String($("guess").value).trim();return raw?Number(raw):NaN;}
  function save(){try{localStorage.setItem(STORE,JSON.stringify({history,draft:String($("guess").value)}));}catch(_){}}
  function restore(){
    try{
      const raw=JSON.parse(localStorage.getItem(STORE)||"null");
      if(raw&&Array.isArray(raw.history)&&!C.snapshot(raw.history).invalid){
        history=raw.history.map(({guess,result})=>({guess,result}));
        if(typeof raw.draft==="string"&&(raw.draft===""||C.validGuess(Number(raw.draft))))draft=raw.draft;
      }
    }catch(_){}
  }
  function showCards(el,g){el.replaceChildren();for(const v of C.cards(g))append(el,"div","num-card",v);}
  function setGuess(g){$("guess").value=String(g);setError("");renderEntry();}
  function syncGuess(){
    MiamiUI.guessStatus("hl",recommendationButton,getGuess()===C.recommend(state.lo,state.hi)?.guess,resolved());
  }
  function updateStatus(){
    const rec=C.recommend(state.lo,state.hi);
    MiamiUI.status("hl",{round:state.won?"Complete":resolved()?"Answer found":history.length+1,guesses:history.length,spent:state.spent,remaining:state.possible.length,
      finish:state.won?"0":(rec.rounds/state.possible.length).toFixed(2),finishNote:resolved()&&!state.won?"Final submission":""});
  }
  function renderEntry(){
    const done=resolved(),g=getGuess(),valid=C.validGuess(g);
    $("entry-fields").hidden=done;$("feedback-section").hidden=done;
    $("guess").disabled=done;
    $("increment").disabled=done||!valid||g===C.MAX;
    $("decrement").disabled=done||!valid||g===C.MIN;
    $("card-combo").replaceChildren();
    const buttons=$("feedback-buttons");buttons.replaceChildren();
    syncGuess();if(done)return;
    if(valid){showCards($("card-combo"),g);$("composition-details").textContent=plural(C.cardCount(g),"card");}
    else{$("composition-details").textContent="Enter a whole number from 1 to 30.";}
    const bins=C.outcomes(state.possible,g);
    for(const r of ["high","low","correct"]){
      const b=append(buttons,"button","feedback-btn "+r,labels[r]);b.type="button";
      b.disabled=!valid||!bins[r].length;
      b.setAttribute("aria-label",r==="high"?"My guess is too high":r==="low"?"My guess is too low":"My guess is correct");
      if(valid)append(b,"small","",bins[r].length?plural(bins[r].length,"answer"):"Not possible");
      b.addEventListener("click",()=>record(r));
    }
  }
  function renderRecommendation(){
    const parent=$("recommendation");parent.replaceChildren();recommendationButton=null;
    const heading=document.getElementById("higher-lower-recommendation-heading");
    const rec=C.recommend(state.lo,state.hi),g=rec.guess,done=resolved();
    heading.textContent=state.won?"Game complete":done?"Answer found":"Recommended next guess";
    const top=append(parent,"div","best-top"),group=append(top,"div","best-number");
    append(group,"strong","",g);append(group,"span","rec-tag",done?"Winning number":"Optimal next move");
    if(!done){const b=append(top,"button","use-button","Use recommended guess");recommendationButton=b;b.type="button";b.addEventListener("click",()=>{setGuess(g);save();$("guess").focus({preventScroll:true});});}
    syncGuess();const box=append(parent,"div","hl-recommended-cards");
    append(box,"span","field-label",state.won?"Winning cards":"Suggested cards");
    showCards(append(box,"div","card-combo"),g);
    const meta=append(parent,"div","best-details");
    const a=append(meta,"div");append(a,"span","","Cards for this guess");append(a,"strong","",C.cardCount(g));
    if(!done){const b=append(meta,"div");append(b,"span","","Average guesses to win");append(b,"strong","",(rec.rounds/state.possible.length).toFixed(2));}
    else{
      const b=append(meta,"div");append(b,"span","","Total minimum cards");append(b,"strong","",state.spent+(state.won?0:C.cardCount(g)));
      append(parent,"p","helper hl-complete-help",state.won?"The winning number has been confirmed.":"Play this number in the game. No further feedback is needed.");
      const resetButton=append(parent,"button","use-button hl-play-again","Play again");resetButton.type="button";resetButton.addEventListener("click",reset);
    }
  }
  function renderBoard(){
    $("possible-count").textContent=state.possible.length+" / "+C.MAX;
    $("progress").style.width=state.possible.length/C.MAX*100+"%";
    const grid=$("number-grid");grid.replaceChildren();
    for(const n of C.ALL){
      const possible=n>=state.lo&&n<=state.hi;
      const el=append(grid,"div","cell"+(!possible?" eliminated":"")+(n===state.last?" previous":"")+(resolved()&&possible?" found":""),n);
      el.setAttribute("aria-label",n+(possible?", possible":", eliminated")+(n===state.last?", last guess":"")+(resolved()&&possible?", answer":""));
    }
  }
  function renderHistory(){
    const parent=$("history");parent.replaceChildren();$("history-count").textContent=plural(history.length,"guess");
    if(!history.length){append(parent,"p","empty","Your recorded guesses will appear here.");return;}
    const table=append(parent,"table","history-table"),tr=append(append(table,"thead"),"tr");
    for(const label of ["Round","Guess","Feedback","Cards","Left"]){const th=append(tr,"th","",label);th.setAttribute("scope","col");}
    const body=append(table,"tbody");
    let possible=C.ALL.slice();
    history.forEach(({guess,result},i)=>{
      possible=C.outcomes(possible,guess)[result];
      const row=append(body,"tr");
      append(row,"td","",i+1);append(row,"td","guess-history",guess);
      append(append(row,"td"),"span","feedback-tag "+result,labels[result]);
      append(row,"td","",C.cardCount(guess));append(row,"td","history-remaining",possible.length);
    });
  }
  function refresh(auto=true){
    state=C.snapshot(history);const done=resolved(),rec=C.recommend(state.lo,state.hi);
    $("entry-heading").textContent=state.won?"Game complete":done?"Game progress":"Round "+(history.length+1)+" · Log a guess";
    $("undo").disabled=!history.length;
    $("spent").textContent=state.spent;$("round-count").textContent=plural(history.length,"guess");
    $("completion-note").hidden=!done||state.won;
    $("completion-note").textContent=done&&!state.won?"Including the winning submission: "+plural(state.spent+C.cardCount(rec.guess),"card")+" total.":"";
    if(auto||done)setGuess(rec.guess);
    renderRecommendation();renderBoard();renderHistory();renderEntry();updateStatus();
  }
  function record(result){
    if(resolved())return;
    const g=getGuess();
    if(!C.validGuess(g)){setError("Enter a whole number from 1 to 30.");return;}
    if(!C.outcomes(state.possible,g)[result]?.length){setError("That feedback conflicts with previous guesses. Check the result or undo the last guess.");return;}
    history.push({guess:g,result});setError("");refresh();save();
  }
  function reset(){history=[];draft=null;setError("");refresh();save();}
  function undo(){if(!history.length)return;const last=history.pop();refresh(false);setGuess(last.guess);save();}
  function step(delta){const next=getGuess()+delta;if(C.validGuess(next)){setGuess(next);save();}}
  function initialize(){
    if(ready)return;ready=true;restore();
    $("guess").addEventListener("input",()=>{setError("");renderEntry();save();});
    $("increment").addEventListener("click",()=>step(1));$("decrement").addEventListener("click",()=>step(-1));
    $("undo").addEventListener("click",undo);$("reset").addEventListener("click",reset);
    refresh();
    if(draft!==null&&!resolved()){setGuess(draft);}
  }
  return {initialize};
})();
