"use strict";
(() => {
  const dom=id=>document.getElementById(id), MODE="wisdom-coach-mode-v1";
  function createSequenceGame(coach,size,STORE){
  const $=id=>dom(size===4?id.replace(/^seq-/,"seq4-").replace(/^sequence-/,"sequence4-"):id);
  const ids=Array.from({length:size},(_,p)=>"seq-card-"+(p+1));
  const inputs=ids.map($);
  let history=[],draft=null,ready=false,state=coach.snapshot([]),recommendation=null,recommendationButton=null;
  const resolved=()=>state.won||state.possible.length===1;
  const fmt=coach.format,plural=(n,s)=>n+" "+s+(n===1?"":s==="guess"?"es":"s");
  const append=(parent,tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;parent.appendChild(el);return el;};
  function setError(message){$("seq-error").textContent=message;$("seq-error").hidden=!message;}
  function readDraft(){return inputs.map(el=>String(el.value));}
  function save(){try{localStorage.setItem(STORE,JSON.stringify({history,draft:readDraft()}));}catch(_){}}
  function restore(){
    try{
      const raw=JSON.parse(localStorage.getItem(STORE)||"null");
      if(raw&&Array.isArray(raw.history)&&!coach.snapshot(raw.history).invalid){
        history=raw.history.map(r=>({guess:r.guess.slice(),result:r.result}));
        if(Array.isArray(raw.draft)&&raw.draft.length===size&&raw.draft.every(v=>typeof v==="string"&&/^(?:[1-9]|10)?$/.test(v)))draft=raw.draft.slice();
      }
    }catch(_){}
  }
  function guessFromInputs(){
    const values=readDraft(),g=[];let blank=false;
    for(const raw of values){
      if(!raw.trim()){blank=true;continue;}
      const value=Number(raw);
      if(blank||!Number.isInteger(value)||value<1||value>10)return null;
      g.push(value);
    }
    return coach.validGuess(g)?g:null;
  }
  function setGuess(g){inputs.forEach((el,i)=>{el.value=i<g.length?String(g[i]):"";});setError("");renderEntry();}
  const prefix=size===4?"seq4":"seq";
  function syncGuess(){
    const g=guessFromInputs(),rec=recommendation?.guess;
    MiamiUI.guessStatus(prefix,recommendationButton,rec?!!g&&rec.length===g.length&&g.every((v,i)=>v===rec[i]):null,resolved());
  }
  function updateStatus(){
    const value=recommendation?.total;
    MiamiUI.status(prefix,{round:state.won?"Complete":resolved()?"Answer found":history.length+1,guesses:history.length,spent:state.cards,remaining:state.possible.length,
      finish:state.won?"0":resolved()?size:Number.isFinite(value)?(value/state.possible.length).toFixed(2):"—",
      finishNote:state.won?"":resolved()?"Final submission":recommendation?.method==="Adaptive estimate"?"Estimated":""});
  }
  function renderEntry(){
    const done=resolved();
    for(const el of inputs){el.disabled=done;}
    $("seq-entry-fields").hidden=done;
    $("seq-feedback-section").hidden=done;
    $("seq-clear").disabled=done||!readDraft().some(x=>x!=="");
    const buttons=$("seq-feedback-buttons");buttons.replaceChildren();
    const note=$("seq-completion-note");
    note.hidden=!done||state.won;
    note.textContent=note.hidden?"":"Including the final "+size+" cards: "+(state.cards+size)+" cards total.";
    syncGuess();if(done)return;
    const g=guessFromInputs(),bins=g?coach.outcomes(state.possible,g):null;
    for(let i=0;i<=size;i++){
      const b=append(buttons,"button","feedback-btn seq-match-"+i+(i===size?" correct":""));
      b.type="button";
      const impossible=!!g&&bins[i].length===0;
      b.disabled=!g||i>g.length||impossible;
      b.setAttribute("aria-label",i+" of "+size+" correct positions"+(impossible?", not possible":i===size?", solved":""));
      append(b,"strong","",i+" of "+size);
      if(g)append(b,"small","",impossible?"Not possible":plural(bins[i].length,"answer"));
      b.addEventListener("click",()=>record(i));
    }
    $("seq-input-help").textContent=g?plural(g.length,"card")+" in this guess."+(g.length<size?" Leave trailing positions blank for shorter guesses.":""):"Select one to "+size+" cards from 1 to 10, with no gaps.";
  }
  function showCards(parent,g){
    const group=append(parent,"div","seq-rec-cards");
    for(let p=0;p<size;p++){
      const col=append(group,"div","seq-rec-slot");
      append(col,"span","seq-slot-label",p+1);
      append(col,"div","seq-rec-card"+(p>=g.length?" blank":""),p<g.length?g[p]:"–");
    }
  }
  // A real placeholder is a submitted 1 that is guaranteed not to match.
  // Do not describe a known correct 1 (or an unresolved 1) as a placeholder.
  function renderPlaceholderHint(parent,g){
    const values=coach.candidateValues(state.possible);
    const placeholders=g.map((v,p)=>v===1&&values[p].length===1&&values[p][0]!==1?{p,value:values[p][0]}:null).filter(Boolean);
    if(!placeholders.length)return;
    const note=append(parent,"p","seq-placeholder-tip");
    append(note,"strong","",placeholders.length===1?"Placeholder 1: ":"Placeholder 1s: ");
    const known=placeholders.map(({p,value},i)=>(i===0?"Position ":"position ")+(p+1)+" is already known to be "+value).join("; ");
    const later=placeholders.every(({p})=>p<g.length-1);
    append(note,"span","",known+". "+(placeholders.length===1
      ? "Play the 1 as a low-value placeholder"+(later?" to reach the later cards":"")+". It will not count as a match."
      : "Play the 1s as low-value placeholders"+(later?" to reach the later cards":"")+". They will not count as matches."));
  }
  function renderRecommendation(){
    const el=$("seq-recommendation");el.replaceChildren();recommendationButton=null;
    $("sequence-recommendation-heading").textContent=state.won?"Sequence solved":resolved()?"Answer found":"Recommended next guess";
    if(resolved()){
      const box=append(el,"div","seq-win");
      showCards(box,coach.digits(state.possible[0]));
      append(box,"p","",state.won?"The winning sequence.":"Play this sequence in the game. No further feedback is needed.");
      const b=append(box,"button","use-button","Play again");b.type="button";b.addEventListener("click",reset);
      return;
    }
    if(!recommendation){append(el,"p","empty","No matching sequence. Undo or start a new game.");return;}
    const g=recommendation.guess;
    showCards(el,g);
    const meta=append(el,"div","seq-rec-meta");
    append(meta,"span","seq-rec-cost",plural(g.length,"card")+" · "+(g.length===size?"Full guess":"Partial guess"));
    if(Number.isFinite(recommendation.total))append(meta,"span","muted",(recommendation.total/state.possible.length).toFixed(2)+(recommendation.method==="Adaptive estimate"?" est. avg. cards to finish":" avg. cards to finish"));
    renderPlaceholderHint(el,g);
    const b=append(el,"button","use-button seq-use","Use recommended guess");recommendationButton=b;
    b.type="button";b.addEventListener("click",()=>{setGuess(g);save();inputs[0].focus({preventScroll:true});});
    syncGuess();
    if(g.length<size)append(el,"p","helper seq-rec-hint","This guess tests only the first "+g.length+" "+(g.length===1?"position":"positions")+".");
  }
  function renderCandidates(){
    const target=$("seq-candidates");target.replaceChildren();
    if(!$("seq-candidates-panel").open)return;
    let shown=0;
    const batch=size===4?250:state.possible.length;
    function loadBatch(){
      const end=Math.min(state.possible.length,shown+batch);
      for(;shown<end;shown++)append(target,"span","seq-candidate",fmt(coach.digits(state.possible[shown])));
      if(size===4){
        const more=$("seq-more-candidates");more.hidden=shown>=state.possible.length;
        more.textContent="Show more ("+shown.toLocaleString("en-GB")+" of "+state.possible.length.toLocaleString("en-GB")+")";
        more.onclick=loadBatch;
      }
    }
    loadBatch();
  }
  function renderBoard(){
    $("seq-possible-count").textContent=state.possible.length.toLocaleString("en-GB")+" / "+coach.ALL.length.toLocaleString("en-GB");
    $("seq-progress").style.width=state.possible.length/coach.ALL.length*100+"%";
    const grid=$("seq-position-grid"),values=coach.candidateValues(state.possible);grid.replaceChildren();
    for(let p=0;p<size;p++){
      const line=append(grid,"div","seq-position-row");
      append(line,"span","seq-position-label","Pos. "+(p+1));
      const cells=append(line,"div","number-grid");
      for(let i=1;i<=10;i++){
        const possible=values[p].includes(i);
        const c=append(cells,"span","cell"+(!possible?" eliminated":values[p].length===1?" found":""),i);
        c.setAttribute("aria-label","Position "+(p+1)+", number "+i+(possible?", possible":", eliminated")+(possible&&values[p].length===1?", confirmed":""));
      }
    }
    renderCandidates();
  }
  function renderHistory(){
    const el=$("seq-history");el.replaceChildren();
    $("seq-history-count").textContent=plural(history.length,"guess");
    if(!history.length){append(el,"p","empty","Your recorded guesses will appear here.");return;}
    const table=append(el,"table","history-table"),head=append(table,"thead"),tr=append(head,"tr");
    for(const h of ["Round","Guess","Matches","Cards","Left"]){const th=append(tr,"th","",h);th.setAttribute("scope","col");}
    const body=append(table,"tbody");
    let possible=coach.ALL.slice();
    history.forEach((r,i)=>{
      possible=coach.outcomes(possible,r.guess)[r.result];
      const row=append(body,"tr");append(row,"td","",i+1);append(row,"td","guess-history seq-history-guess",fmt(r.guess));
      append(row,"td",r.result===size?"seq-success-label":"",r.result+" of "+size+(r.result===size?" · Solved":""));append(row,"td","",r.guess.length);append(row,"td","history-remaining",possible.length.toLocaleString("en-GB"));
    });
  }
  function refresh(auto=true){
    state=coach.snapshot(history);recommendation=resolved()?null:coach.recommend(state.possible);
    $("seq-entry-heading").textContent=state.won?"Game complete":resolved()?"Game progress":"Round "+(history.length+1)+" · Log a guess";
    $("seq-spent").textContent=state.cards;$("seq-round-count").textContent=plural(history.length,"guess");
    $("seq-undo").disabled=!history.length;
    if(auto||resolved())setGuess(resolved()?coach.digits(state.possible[0]):recommendation?recommendation.guess:[]);
    renderRecommendation();renderBoard();renderHistory();renderEntry();updateStatus();
  }
  function record(result){
    if(resolved())return;
    const g=guessFromInputs();
    if(!g){setError("Select one to "+size+" cards, using whole numbers 1 to 10 and no gaps.");return;}
    if(result>g.length){setError("The match count cannot exceed the number of cards submitted.");return;}
    const next=coach.outcomes(state.possible,g)[result];
    if(!next||!next.length){setError("That feedback conflicts with previous rounds. Check your guess and reported matches, or undo the last guess.");return;}
    history.push({guess:g.slice(),result});setError("");refresh();save();
  }
  function reset(){history=[];draft=null;setError("");refresh();save();}
  function undo(){
    if(!history.length)return;
    const last=history.pop();refresh(false);setGuess(last.guess);save();
  }
  for(const el of inputs)el.addEventListener("change",()=>{setError("");renderEntry();save();});
  $("seq-clear").addEventListener("click",()=>{setGuess([]);save();inputs[0].focus();});
  $("seq-reset").addEventListener("click",reset);
  $("seq-undo").addEventListener("click",undo);
  $("seq-candidates-panel").addEventListener("toggle",renderCandidates);
  function initialize(){
    if(ready)return;
    ready=true;restore();refresh(draft===null);
    if(draft&&!resolved()){inputs.forEach((el,i)=>{el.value=draft[i];});renderEntry();}
  }
  return {initialize};
  }
  const modes={
    hot:null,
    sequence:createSequenceGame(SequenceCoach,3,"wisdom-coach-sequence-v1"),
    sequence4:createSequenceGame(Sequence4Coach,4,"wisdom-coach-sequence4-v1"),
    "higher-lower":HigherLowerGame
  };
  function selectMode(mode){
    if(!Object.prototype.hasOwnProperty.call(modes,mode))mode="hot";
    for(const key of Object.keys(modes)){
      const active=mode===key;
      dom(key+"-game").hidden=!active;
      dom(key+"-toolbar").hidden=!active;
      dom("mode-"+key).setAttribute("aria-pressed",String(active));
    }
    dom("brand-subtitle").textContent=mode==="sequence4"?"Sequence · four positions":mode==="sequence"?"Sequence · three positions":mode==="higher-lower"?"Higher or Lower · 1–30":"Burning to freezing · 1–50";
    dom("skip-game").setAttribute("href",mode==="hot"?"#recommendation-heading":"#"+mode+"-recommendation-heading");
    modes[mode]?.initialize();
    try{localStorage.setItem(MODE,mode);}catch(_){}
  }
  for(const mode of Object.keys(modes))dom("mode-"+mode).addEventListener("click",()=>selectMode(mode));
  let initial="hot";try{const saved=localStorage.getItem(MODE);if(Object.prototype.hasOwnProperty.call(modes,saved))initial=saved;}catch(_){}
  selectMode(initial);
})();
