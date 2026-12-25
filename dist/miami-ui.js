"use strict";
// Presentation helpers only: no game rules, storage or recommendation logic.
const MiamiUI=(()=>{
  const d=id=>document.getElementById(id);
  const fmt=value=>typeof value==="number"?value.toLocaleString("en-GB"):String(value);
  function status(prefix,{round,guesses,spent,remaining,finish,spentNote="",finishNote=""}){
    for(const [key,value] of Object.entries({round,guesses,spent,remaining,finish}))d(prefix+"-status-"+key).textContent=fmt(value??"—");
    for(const [key,value] of [["spent",spentNote],["finish",finishNote]]){
      const el=d(prefix+"-status-"+key+"-note");el.textContent=value;el.hidden=!value;
    }
  }
  function guessStatus(prefix,button,match,done=false){
    const el=d(prefix+"-guess-status");
    el.hidden=done||match==null;
    el.textContent=el.hidden?"":match?"✓ Coach’s recommendation is ready":"Custom guess — feedback will use your entry";
    el.classList.toggle("custom",!match);
    if(button){
      button.textContent=match?"✓ Guess ready":"Use recommended guess";
      button.disabled=!!match;
      button.classList.toggle("is-ready",!!match);
    }
  }
  return {status,guessStatus};
})();
