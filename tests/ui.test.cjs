/* Dependency-free regression harness. Exercises the application event handlers and
   DOM state in a minimal browser-like model; visual layout/focus QA is separate. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..','dist');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const id of ['sequence-game','sequence4-game']){const panel=html.split('id="'+id+'"')[1].split('</main>')[0];assert.match(panel,/<summary>Game rules<\/summary>/);assert.doesNotMatch(panel,/weighted|face value|card cost model|gentle/i);}
const code=['miami-ui.js','engine.js','app.js','sequence-policy.js','sequence-engine.js','sequence4-policy.js','sequence4-engine.js','higher-lower-engine.js','higher-lower-app.js','sequence-app.js'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
const C=require(path.join(root,'engine.js'));
function start(saved,storageError=false,legacy,previous,sequenceSaved,modeSaved,sequence4Saved,v3Saved,higherLowerSaved){
  let doc;
  class El {
    constructor(){this.children=[];this.style={};this.value="";this.disabled=false;this.hidden=false;this.checked=false;this.open=false;this.events={};this.dataset={};this.attrs={};this.textContent="";this.className="";this.sub={};this.classList={toggle:(c,yes)=>{const x=new Set(this.className.split(/\s+/));yes?x.add(c):x.delete(c);this.className=[...x].join(' ');}};}
    set value(v){this._value=String(v)} get value(){return this._value}
    appendChild(e){this.children.push(e);return e}
    replaceChildren(...els){this.children=els;this.textContent=""}
    setAttribute(k,v){this.attrs[k]=String(v)}
    focus(){doc.activeElement=this}
    getBoundingClientRect(){return {top:100,bottom:150}}
    scrollIntoView(){}
    addEventListener(name,f){this.events[name]=f}
    click(){if(!this.disabled){this.events.click?.({target:this});this.onclick?.({target:this});}}
    change(){this.events.change?.({target:this})}
    querySelector(sel){return this.sub[sel]||(this.sub[sel]=new El())}
    showModal(){this.open=true}
    close(){this.open=false;this.events.close?.()}
  }
  const els=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(x=>[x[1],new El()]));
  els["rules-update-note"].hidden=true;
  const radios=["112","111","115","125"].map(v=>{const e=new El();e.value=v;return e});
  const storage=new Map(saved===undefined?[]:[['guess-coach-session-v4',typeof saved==='string'?saved:JSON.stringify(saved)]]);
  if(legacy!==undefined)storage.set('guess-coach-session-v1',JSON.stringify(legacy));
  if(previous!==undefined)storage.set('guess-coach-session-v2',JSON.stringify(previous));
  if(v3Saved!==undefined)storage.set('guess-coach-session-v3',JSON.stringify(v3Saved));
  if(sequenceSaved!==undefined)storage.set('wisdom-coach-sequence-v1',JSON.stringify(sequenceSaved));
  if(sequence4Saved!==undefined)storage.set('wisdom-coach-sequence4-v1',JSON.stringify(sequence4Saved));
  if(higherLowerSaved!==undefined)storage.set('wisdom-coach-higher-lower-v1',JSON.stringify(higherLowerSaved));
  if(modeSaved!==undefined)storage.set('wisdom-coach-mode-v1',modeSaved);
  doc={getElementById:id=>els[id],createElement:()=>new El(),activeElement:null,querySelectorAll:()=>radios,querySelector:()=>radios.find(r=>r.checked)};
  const workers=[];let tasks=new Map(),timerId=0;
  class W{constructor(){workers.push(this)} terminate(){this.terminated=true} postMessage(x){this.request=x} reply(x){this.onmessage?.({data:{id:this.request.id,...x}})}}
  const context=vm.createContext({document:doc,window:{innerHeight:900},localStorage:{getItem:k=>{if(storageError)throw Error();return storage.get(k)},setItem:(k,v)=>{if(storageError)throw Error();storage.set(k,v)}},console,performance,Worker:W,setTimeout:f=>{tasks.set(++timerId,f);return timerId},clearTimeout:id=>tasks.delete(id)});
  vm.runInContext(code,context);
  return {els,storage,radios,workers,run:s=>vm.runInContext(s,context),flush:()=>{for(const [id,f]of [...tasks]){tasks.delete(id);f()}},click:id=>els[id].click(),input:v=>{els.guess.value=v;els.guess.events.input()},toggle:v=>{els['track-cards'].checked=v;els['track-cards'].change()},setModel:m=>{els.model.value=m;els.model.change()},saved:()=>JSON.parse(storage.get('guess-coach-session-v4')||'null')};
}

// Independently check every target, guess and previous guess, including ties.
const expected=(t,g,p)=>{
  if(t===g)return 'correct';
  const d=Math.abs(t-g);
  if(!p)return d<=3?'burning':d<=8?'warm':d<=15?'cold':'freezing';
  const diff=d-Math.abs(t-p);
  return diff<0?'warmer':diff>0?'colder':'same';
};
for(let p=0;p<=50;p++)for(const g of C.ALL){
  const outcomes=C.outcomes(C.ALL,g,p);
  for(const t of C.ALL){
    const result=expected(t,g,p);
    assert.equal(C.feedback(t,g,p),result);
    assert.ok(outcomes[result].includes(t));
  }
  assert.equal(Object.values(outcomes).flat().length,50);
}

const a=start(),e=a.els;
const feedback=(a,key)=>a.els['feedback-buttons'].children.find(b=>b.className.endsWith(' '+key));
const record=(a,key)=>{const b=feedback(a,key);assert.ok(b,key);b.click();};
const possible=a=>a.run('state().possible.join(",")');
assert.equal(e.guess.value,"28");
assert.equal(e['card-combo'].children.length,4);
assert.equal(e['actual-composition'].hidden,true);
assert.equal(e['cards-metric'].hidden,true);
assert.equal(e['number-grid'].children.length,50);
assert.deepEqual(e['feedback-buttons'].children.map(b=>b.textContent),['Burning','Warm','Cold','Freezing','Correct']);
const openerTable={
  "111":[[30,10.96],[29,11.16],[28,11.16],[27,11.36],[26,11.4]],
  "112":[[28,16.22],[27,16.38],[26,16.52],[25,16.76],[33,16.84]],
  "115":[[33,23.26],[31,23.32],[28,23.48],[32,23.5],[30,23.58]],
  "125":[[25,29.98],[27,30.08],[29,30.44],[31,30.5],[28,30.5]]
};
for(const model of Object.keys(C.models)){
  const openers=C.quickRank(C.ALL,0,model);
  assert.deepEqual(openers.map(o=>[o.guess,o.expected]),openerTable[model]);
  const entry=start();entry.setModel(model);
  assert.equal(Number(entry.els.guess.value),openerTable[model][0][0]);
  entry.click('reset');assert.equal(Number(entry.els.guess.value),openerTable[model][0][0]);
  const restored=start(entry.saved());assert.equal(Number(restored.els.guess.value),openerTable[model][0][0]);
  assert.deepEqual([openers[0].burning,openers[0].warm,openers[0].cold,openers[0].freezing],[6,10,14,19]);
}
const manual=start();manual.input('29');manual.setModel('115');assert.equal(manual.els.guess.value,'29');
for(const [r,n] of Object.entries({burning:6,warm:10,cold:14,freezing:19})){
  const x=start();record(x,r);
  assert.equal(x.run('state().possible.length'),n);
  assert.equal(x.saved().history[0].guess,28);
  assert.deepEqual(x.els['feedback-buttons'].children.map(b=>b.textContent),['Warmer','Colder','Same','Correct']);
  x.click('undo');assert.equal(x.els.guess.value,'28');assert.equal(x.run('history.length'),0);
}

// Preserve the manual 35-start scenario for actual cards and Same feedback.
a.input('35');a.toggle(true);assert.equal(e['cards-metric'].hidden,false);assert.ok(feedback(a,'burning').disabled);
for(const v of [10,10,8,7])e['card-picker'].children[v-1].click();
assert.equal(feedback(a,'burning').disabled,false);
record(a,'burning');
assert.equal(e['card-count'].textContent,4);assert.equal(e['rare-count'].textContent,'3 Q8+ cards');
assert.equal(possible(a),'32,33,34,36,37,38');
assert.equal(a.saved().history[0].cards.join(','),'10,10,8,7');
const post=a.workers.at(-1), possibilities=C.outcomes(C.ALL,35,0).burning;
const rank=C.rank(possibilities,35,"112",{beam:50,exactBelow:50,ms:7000});
assert.ok(rank&&rank.exact);
post.reply({mode:"Exhaustive informative search",done:true,options:rank.options});
assert.equal(e.guess.value,String(rank.options[0].guess));
a.toggle(false);assert.equal(e['actual-composition'].hidden,true);assert.equal(e['cards-metric'].hidden,true);
a.input('31');record(a,'same');
assert.equal(possible(a),'33');
assert.equal(a.saved().history[1].cards,undefined);
assert.equal(e.guess.value,'33');
// A contradictory result must not change state.
a.input('34');assert.ok(feedback(a,'colder').disabled);record(a,'colder');
assert.equal(a.run('history.length'),2);assert.equal(e.error.hidden,true);assert.equal(possible(a),'33');
a.input('51');assert.ok(feedback(a,'correct').disabled);
a.input('33');record(a,'correct');
assert.equal(a.run('state().won'),true);assert.equal(e.recommendations.children[0].className,'success-box');assert.equal(e.guess.disabled,true);
const loaded=start(a.saved());assert.equal(loaded.run('state().won'),true);
loaded.click('undo');assert.equal(loaded.els.guess.value,'33');assert.equal(possible(loaded),'33');
loaded.setModel('115');assert.equal(loaded.els.guess.value,'33');assert.equal(loaded.saved().model,'115');
loaded.toggle(true);assert.equal(loaded.els['card-count'].textContent,4);assert.match(loaded.els['rare-count'].textContent,/1 round not recorded/);
loaded.click('copy-suggestion');assert.equal(loaded.run('cardSum(actualCards)'),33);
loaded.toggle(false);loaded.click('reset');assert.equal(loaded.run('history.length'),0);
assert.equal(loaded.els.guess.value,'33');assert.equal(loaded.saved().model,'115');assert.equal(loaded.saved().trackCards,false);

// Strict warmer/colder and ties on repeated guesses, including odd midpoints.
const warm=start();warm.input('35');record(warm,'burning');warm.input('31');record(warm,'warmer');assert.equal(possible(warm),'32');
const cold=start();cold.input('35');record(cold,'burning');cold.input('31');record(cold,'colder');assert.equal(possible(cold),'34,36,37,38');
const repeat=start();repeat.input('35');record(repeat,'burning');repeat.input('35');record(repeat,'same');assert.equal(possible(repeat),'32,33,34,36,37,38');
const odd=start();odd.input('35');record(odd,'burning');odd.input('32');assert.ok(feedback(odd,'same').disabled);record(odd,'same');assert.equal(odd.run('history.length'),1);assert.equal(odd.els.error.hidden,true);
const won=start();record(won,'correct');assert.equal(won.run('state().prev'),28);

// Preferences migrate but incompatible prior rounds stay untouched.
const old={history:[{guess:25,result:"high",cards:[10,10,5]}],model:"115"};
const migrated=start(undefined,false,old);
assert.equal(migrated.els['track-cards'].checked,true);
assert.equal(migrated.els['rules-update-note'].hidden,false);
assert.equal(migrated.run('history.length'),0);assert.equal(migrated.saved().model,'115');
assert.deepEqual(JSON.parse(migrated.storage.get('guess-coach-session-v1')),old);
// v2 used different Cold, Freezing, Burning and Warm boundaries.
// Preserve only compatible opening histories; never reinterpret old feedback.
for(const result of ['burning','warm','correct','cold','freezing']){
  const prev={history:[{guess:28,result,cards:[7,7,7,7]}],model:'112',trackCards:true};
  const m=start(undefined,false,undefined,prev);
  const compatible=result==='correct';
  assert.equal(m.run('history.length'),compatible?1:0);
  assert.equal(m.els['rules-update-note'].hidden,compatible);
  assert.equal(m.saved().trackCards,true);
  assert.deepEqual(JSON.parse(m.storage.get('guess-coach-session-v2')),prev);
  assert.deepEqual(m.saved().history,compatible?prev.history:[]);
}
// v3 differs only in Burning/Warm. Keep Cold, Freezing, Correct.
for(const result of ['burning','warm','correct','cold','freezing']){
  const prior={history:[{guess:28,result,cards:[7,7,7,7]}],model:'112',trackCards:true};
  const m=start(undefined,false,undefined,undefined,undefined,undefined,undefined,prior);
  const compatible=['correct','cold','freezing'].includes(result);
  assert.equal(m.run('history.length'),compatible?1:0);
  assert.equal(m.els['rules-update-note'].hidden,compatible);
  assert.equal(m.saved().trackCards,true);
  assert.deepEqual(m.saved().history,compatible?prior.history:[]);
  assert.deepEqual(JSON.parse(m.storage.get('guess-coach-session-v3')),prior);
}
for(const g of [17,28,34]){
  for(const t of C.ALL){
    const d=Math.abs(t-g);
    const band={0:'correct',1:'burning',3:'burning',4:'warm',8:'warm',9:'cold',15:'cold',16:'freezing'}[d];if(band)assert.equal(C.feedback(t,g,0),band);
  }
}
const noStore=start(undefined,true);assert.equal(noStore.els.guess.value,'28');
const b=start();b.toggle(true);
for(let i=0;i<6;i++)b.els['card-picker'].children[0].click();
assert.equal(b.run('actualCards.length'),5);assert.ok(feedback(b,'burning').disabled);
b.els['actual-cards'].children[0].click();assert.equal(b.run('actualCards.length'),4);
b.click('clear-cards');assert.equal(b.run('actualCards.length'),0);
const c=start();c.input('1');record(c,'freezing');const stale=c.workers.at(-1);c.setModel('111');const newGuess=c.els.guess.value;
stale.reply({mode:"Exhaustive informative search",done:true,options:rank.options});
assert.equal(c.els.guess.value,newGuess);assert.equal(c.saved().model,'111');
const d=start();d.els.recommendations.children[0].children[0].children[1].click();
assert.equal(d.els.guess.value,'28');
d.els.increment.click();assert.equal(d.els.guess.value,'29');d.els.decrement.click();assert.equal(d.els.guess.value,'28');
const alt=d.els.recommendations.children[2].children[0];alt.children[2].click();assert.equal(d.els.guess.value,'27');

// Independent reference recursion for informative moves; checks all 3 branches.
function referenceRank(targets,prev,model){
  const costs=C.makeCosts(model),memo=new Map();
  const partition=(s,g,p)=>{const o={warmer:[],colder:[],same:[],correct:[]};for(const t of s)o[expected(t,g,p)].push(t);return o;};
  const legal=(s,g,p)=>g!==p&&Object.values(partition(s,g,p)).every((b,i)=>i===3||b.length<s.length);
  const value=(s,g,p)=>s.length*costs[g].cost+Object.entries(partition(s,g,p)).filter(([r])=>r!=='correct').reduce((v,[,b])=>v+solve(b,g),0);
  function solve(s,p){
    if(!s.length)return 0;
    if(s.length===1)return costs[s[0]].cost;
    const k=p+':'+s.join(',');if(memo.has(k))return memo.get(k);
    const best=Math.min(...C.ALL.filter(g=>legal(s,g,p)).map(g=>value(s,g,p)));
    memo.set(k,best);return best;
  }
  return Object.fromEntries(C.ALL.filter(g=>legal(targets,g,prev)).map(g=>[g,Math.round(value(targets,g,prev)/targets.length*100)/100]));
}
for(const m of Object.keys(C.models)){
  for(const [targets,p] of [[[31,32,33,34,36],35],[[11,13,16,21],17],[[1,20,50],35]]){
    const ref=referenceRank(targets,p,m);
    const result=C.rank(targets,p,m,{beam:50,exactBelow:50,ms:7000});
    assert.ok(result&&result.exact);
    for(const o of result.options){
      const counts=C.outcomes(targets,o.guess,p);
      assert.equal(o.nw,counts.warmer.length);assert.equal(o.nc,counts.colder.length);assert.equal(o.ns,counts.same.length);
      assert.equal(o.expected,ref[o.guess]);
    }
    assert.equal(result.options[0].expected,Math.min(...Object.values(ref)));
  }
}
// Every possible target with all five optimised openers per model. Recompute
// the full cost independently from feedback and the physical cards played.
for(const model of Object.keys(C.models))for(const opener of C.quickRank(C.ALL,0,model)){
  let totalCost=0;
  for(const target of C.ALL){
    const history=[],seen=new Set();
    for(let round=0;round<51;round++){
      const before=C.snapshot(history);if(before.won)break;
      const key=before.prev+":"+before.possible.join(",");
      assert.ok(!seen.has(key),"policy cycle");seen.add(key);
      const move=round?C.quickRank(before.possible,before.prev,model)[0]:opener;
      assert.ok(move);
      if(round&&before.possible.length>1)assert.ok(C.certifiedMove(before.possible,before.prev,model));
      assert.equal(move.cards.reduce((sum,c)=>sum+c,0),move.guess);
      assert.ok(move.cards.length<=5);
      totalCost+=move.cards.reduce((sum,c)=>sum+C.models[model].weights[c<=5?0:c<=7?1:2],0);
      history.push({guess:move.guess,result:expected(target,move.guess,before.prev)});
      const after=C.snapshot(history);
      assert.ok(!after.invalid&&after.possible.includes(target));
    }
    assert.ok(C.snapshot(history).won);
  }
  assert.equal(totalCost/50,opener.expected);
}
// Run the deployed worker itself, including its importScripts and message logic.
const messages=[];
const workerContext=vm.createContext({self:{postMessage:m=>messages.push(m)},performance});
workerContext.importScripts=name=>{
  assert.equal(name.split('?')[0],"engine.js");
  vm.runInContext(fs.readFileSync(path.join(root,'engine.js'),'utf8'),workerContext);
};
vm.runInContext(fs.readFileSync(path.join(root,'worker.js'),'utf8'),workerContext);
workerContext.self.onmessage({data:{id:12,possible:[31,32,33,36,37],prev:35,model:"112"}});
assert.ok(messages.at(-1).done);
assert.equal(messages.at(-1).id,12);
assert.ok(messages.at(-1).options.length);
for(const o of messages.at(-1).options)assert.equal(o.ns,C.outcomes([31,32,33,36,37],o.guess,35).same.length);
console.log("PASS: all 127,500 rule combinations, all opening bands and Correct, warmer/colder/same, repeated guesses, impossible feedback, card tracking, solver comparison to independent recursion, all 1,000 target/model/opener games with independently confirmed costs, real worker messages, model settings, undo/reset and storage migration.");

// Dual-game UI and separate persistence. Both games remain independently playable.
const multi=start(),m=multi.els;
const seqInputs=['seq-card-1','seq-card-2','seq-card-3'];
const seqGuess=x=>seqInputs.map(id=>x.els[id].value);
for(const id of seqInputs){
  const match=html.match(new RegExp('<select id="'+id+'"[^>]*>([\\s\\S]*?)</select>'));
  assert.ok(match,"Position must be a native select: "+id);
  assert.deepEqual([...match[1].matchAll(/<option value="([^"]*)"/g)].map(m=>m[1]),["",...Array.from({length:10},(_,i)=>String(i+1))]);
}

const setSeq=(x,values)=>{seqInputs.forEach((id,i)=>{x.els[id].value=values[i]??'';x.els[id].change();});};
const seqResult=(x,r)=>x.els['seq-feedback-buttons'].children[r].click();
const seqSaved=x=>JSON.parse(x.storage.get('wisdom-coach-sequence-v1'));
assert.equal(m['hot-game'].hidden,false);
assert.equal(m['sequence-game'].hidden,true);
record(multi,'burning');const hotBefore=multi.saved();
multi.click('mode-sequence');
assert.equal(m['hot-game'].hidden,true);assert.equal(m['sequence-game'].hidden,false);
assert.equal(m['hot-toolbar'].hidden,true);assert.equal(m['sequence-toolbar'].hidden,false);
assert.equal(m['mode-sequence'].attrs['aria-pressed'],'true');
assert.deepEqual(seqGuess(multi),['1','1','1']);
assert.deepEqual(m['seq-feedback-buttons'].children.map(b=>b.children[0].textContent),['0 of 3','1 of 3','2 of 3','3 of 3']);
assert.doesNotMatch(m['seq-input-help'].textContent,/trailing/i);
seqResult(multi,0);
assert.deepEqual(seqGuess(multi),['2','2','2']);assert.equal(m['seq-spent'].textContent,3);
assert.match(m['seq-possible-count'].textContent,/729/);
multi.click('mode-hot');assert.deepEqual(multi.saved(),hotBefore);
assert.equal(m['hot-game'].hidden,false);assert.equal(m['sequence-game'].hidden,true);
multi.click('mode-sequence');assert.deepEqual(seqGuess(multi),['2','2','2']);
assert.equal(m['seq-spent'].textContent,3);
setSeq(multi,['7','','']);assert.match(m['seq-input-help'].textContent,/trailing/i);assert.equal(m['seq-feedback-buttons'].children[2].disabled,true);assert.equal(m['seq-feedback-buttons'].children[3].disabled,true);
setSeq(multi,['7','','2']);assert.ok(m['seq-feedback-buttons'].children.every(b=>b.disabled));
setSeq(multi,['11','2','2']);assert.ok(m['seq-feedback-buttons'].children.every(b=>b.disabled));
setSeq(multi,['2','4','2']);seqResult(multi,1);assert.equal(m['seq-spent'].textContent,6);assert.equal(seqSaved(multi).history.length,2);
multi.click('seq-undo');assert.equal(seqSaved(multi).history.length,1);assert.deepEqual(seqGuess(multi),['2','4','2']);
multi.click('seq-reset');assert.equal(seqSaved(multi).history.length,0);
assert.deepEqual(seqGuess(multi),['1','1','1']);assert.deepEqual(multi.saved(),hotBefore);
seqResult(multi,2);assert.deepEqual(seqGuess(multi),['1','','']);assert.equal(m['seq-feedback-buttons'].children[2].disabled,true);
setSeq(multi,['1','1','1']);
assert.deepEqual(m['seq-feedback-buttons'].children.map(b=>b.disabled),[true,true,false,true]);
assert.equal(m['seq-feedback-buttons'].children[3].children[1].textContent,'Not possible');
seqResult(multi,3);assert.equal(m['seq-error'].hidden,true);assert.equal(seqSaved(multi).history.length,1);
assert.equal(m['seq-spent'].textContent,3);
setSeq(multi,['1','10','1']);seqResult(multi,3);
assert.equal(m['seq-spent'].textContent,6);assert.ok(seqInputs.every(id=>m[id].disabled));assert.equal(seqSaved(multi).history.length,2);
const reload=start(hotBefore,false,undefined,undefined,seqSaved(multi),'sequence');
assert.equal(reload.els['sequence-game'].hidden,false);assert.equal(reload.els['seq-spent'].textContent,6);assert.deepEqual(seqGuess(reload),['1','10','1']);
reload.click('seq-undo');assert.equal(reload.els['seq-spent'].textContent,3);assert.deepEqual(seqGuess(reload),['1','10','1']);
setSeq(reload,['3','5','']);const draftSaved=seqSaved(reload);
const reloadDraft=start(hotBefore,false,undefined,undefined,draftSaved,'sequence');assert.deepEqual(seqGuess(reloadDraft),['3','5','']);
reloadDraft.click('seq-clear');assert.deepEqual(seqGuess(reloadDraft),['','','']);assert.ok(reloadDraft.els['seq-feedback-buttons'].children.every(b=>b.disabled));
reloadDraft.els['seq-recommendation'].children.find(e=>e.className.includes('seq-use')).click();
assert.ok(reloadDraft.els['seq-feedback-buttons'].children.some(b=>!b.disabled));
// Reveal a logically deduced solution without requiring confirmation or adding a fictitious round.
const deduced=start(hotBefore);deduced.click('mode-sequence');seqResult(deduced,2);
setSeq(deduced,['2','2','2']);seqResult(deduced,1);
setSeq(deduced,['1','','']);seqResult(deduced,0);
const dd=deduced.els;
assert.deepEqual(seqGuess(deduced),['2','1','1']);
assert.equal(dd['sequence-recommendation-heading'].textContent,'Answer found');
assert.equal(dd['seq-entry-fields'].hidden,true);
assert.equal(dd['seq-feedback-section'].hidden,true);
assert.equal(dd['seq-feedback-buttons'].children.length,0);
assert.equal(dd['seq-spent'].textContent,7);
assert.equal(dd['seq-completion-note'].hidden,false);
assert.match(dd['seq-completion-note'].textContent,/10 cards total/);
assert.equal(seqSaved(deduced).history.length,3);
assert.equal(seqSaved(deduced).history.at(-1).result,0);
assert.deepEqual(dd['seq-recommendation'].children[0].children[0].children.map(e=>e.children[1].textContent),[2,1,1]);
const resumed=start(hotBefore,false,undefined,undefined,{...seqSaved(deduced),draft:['10','10','10']},'sequence');
assert.deepEqual(seqGuess(resumed),['2','1','1']);
assert.equal(resumed.els['seq-feedback-section'].hidden,true);
resumed.click('seq-undo');
assert.equal(resumed.els['seq-feedback-section'].hidden,false);
assert.equal(resumed.els['seq-entry-fields'].hidden,false);
assert.equal(resumed.els['sequence-recommendation-heading'].textContent,'Recommended next guess');
assert.deepEqual(seqGuess(resumed),['1','','']);
assert.equal(resumed.els['seq-completion-note'].hidden,true);
assert.equal(resumed.els['seq-spent'].textContent,6);
resumed.click('seq-reset');
assert.deepEqual(seqGuess(resumed),['1','1','1']);
assert.deepEqual(resumed.saved(),hotBefore);
// Confirm the revised strategy is used by the UI after initial exact-match feedback.
for(const scenario of [
  {responses:[1],guess:['1','2','2']},
  {responses:[0,1],guess:['2','3','3']},
  {responses:[0,0,1],guess:['3','4','']},
]){
  const c=start();c.click('mode-sequence');
  for(const r of scenario.responses)seqResult(c,r);
  assert.deepEqual(seqGuess(c),scenario.guess);
}
// Reported late-game history, including the former 1–8 recommendation.
const closeHistory=[
  ...[1,2,3,4,5].map(n=>({guess:[n,n,n],result:0})),
  {guess:[6,6,6],result:1},{guess:[6],result:1},{guess:[1,7,7],result:0}
];
const closeUI=start(hotBefore,false,undefined,undefined,{history:closeHistory},'sequence');
assert.deepEqual(seqGuess(closeUI),['6','8','8']);
assert.deepEqual(closeUI.els['seq-feedback-buttons'].children.map(b=>b.disabled),[true,false,false,false]);
assert.match(closeUI.els['seq-possible-count'].textContent,/9/);
// A known higher-value position uses a 1 as an informative, low-value placeholder.
const phHistory=[
  ...[1,2,3,4,5,6].map(n=>({guess:[n,n,n],result:0})),
  {guess:[7,7,7],result:2},
  {guess:[7],result:1},
  {guess:[7,7,8],result:1}
];
const ph=start(hotBefore,false,undefined,undefined,{history:phHistory},'sequence');
assert.deepEqual(seqGuess(ph),['1','8','']);
assert.deepEqual(ph.els['seq-feedback-buttons'].children.map(b=>b.disabled),[false,false,true,true]);
assert.equal(ph.els['seq-feedback-buttons'].children[2].children[1].textContent,'Not possible');
const beforeImpossible=ph.els['seq-spent'].textContent;
seqResult(ph,2);
assert.equal(ph.els['seq-spent'].textContent,beforeImpossible);
assert.equal(ph.els['seq-error'].hidden,true);
setSeq(ph,['7','8','']);
assert.deepEqual(ph.els['seq-feedback-buttons'].children.map(b=>b.disabled),[true,false,false,true]);
setSeq(ph,['1','8','']);
assert.deepEqual(ph.els['seq-feedback-buttons'].children.map(b=>b.disabled),[false,false,true,true]);
const phTip=ph.els['seq-recommendation'].children.find(e=>e.className==='seq-placeholder-tip');
assert.ok(phTip);assert.match(phTip.children[1].textContent,/Position 1 is already known to be 7/);
assert.match(phTip.children[1].textContent,/will not count as a match/);
ph.click('seq-clear');assert.deepEqual(seqGuess(ph),['','','']);
setSeq(ph,['1','9','']);assert.ok(ph.els['seq-feedback-buttons'].children[1].disabled===false);
assert.deepEqual(seqSaved(ph).draft,['1','9','']);
const phReload=start(hotBefore,false,undefined,undefined,seqSaved(ph),'sequence');
assert.deepEqual(seqGuess(phReload),['1','9','']);
ph.click('seq-reset');
assert.ok(!ph.els['seq-recommendation'].children.some(e=>e.className==='seq-placeholder-tip'));
assert.deepEqual(seqGuess(ph),['1','1','1']);
const unavailable=start(undefined,true);unavailable.click('mode-sequence');assert.deepEqual(seqGuess(unavailable),['1','1','1']);seqResult(unavailable,0);assert.deepEqual(seqGuess(unavailable),['2','2','2']);
console.log("PASS: mode switching, separate game state and storage, manual ordered and partial guesses, validation, impossible feedback, undo/reset, solved-state resume, manual draft restore, and unavailable storage.");
// Four-card mode: all functionality is independent, including saved games.
const four=start(hotBefore),f=four.els;
const fourIds=[1,2,3,4].map(p=>"seq4-card-"+p);
const fourGuess=x=>fourIds.map(id=>x.els[id].value);
const fourSet=(x,values)=>fourIds.forEach((id,i)=>{x.els[id].value=values[i]??'';x.els[id].change()});
const fourResult=(x,r)=>x.els['seq4-feedback-buttons'].children[r].click();
const fourSaved=x=>JSON.parse(x.storage.get('wisdom-coach-sequence4-v1'));
for(const id of fourIds){
 const match=html.match(new RegExp('<select id="'+id+'"[^>]*>([\\s\\S]*?)</select>'));
 assert.ok(match,id);
 assert.deepEqual([...match[1].matchAll(/<option value="([^"]*)"/g)].map(m=>m[1]),["",...Array.from({length:10},(_,i)=>String(i+1))]);
}
four.click('mode-sequence');seqResult(four,0);const threeBefore=seqSaved(four);
four.click('mode-sequence4');assert.equal(f['sequence4-game'].hidden,false);assert.equal(f['sequence-game'].hidden,true);assert.equal(f['hot-game'].hidden,true);
assert.deepEqual(fourGuess(four),['1','1','1','1']);
assert.deepEqual(f['seq4-feedback-buttons'].children.map(b=>b.children[0].textContent),['0 of 4','1 of 4','2 of 4','3 of 4','4 of 4']);
assert.match(f['seq4-possible-count'].textContent,/10,000 \/ 10,000/);
assert.equal(f['seq4-position-grid'].children.length,4);
assert.doesNotMatch(f['seq4-input-help'].textContent,/trailing/);
f['seq4-candidates-panel'].open=true;f['seq4-candidates-panel'].events.toggle();assert.equal(f['seq4-candidates'].children.length,250);
f['seq4-more-candidates'].click();assert.equal(f['seq4-candidates'].children.length,500);
fourResult(four,0);assert.deepEqual(fourGuess(four),['2','2','2','2']);assert.match(f['seq4-possible-count'].textContent,/6,561/);assert.equal(f['seq4-spent'].textContent,4);
fourSet(four,['2','3','','']);assert.deepEqual(f['seq4-feedback-buttons'].children.map(b=>b.disabled),[false,false,false,true,true]);assert.match(f['seq4-input-help'].textContent,/trailing/);
fourSet(four,['2','','3','']);assert.ok(f['seq4-feedback-buttons'].children.every(b=>b.disabled));
fourSet(four,['1','1','1','1']);assert.deepEqual(f['seq4-feedback-buttons'].children.map(b=>b.disabled),[false,true,true,true,true]);
fourResult(four,4);assert.equal(fourSaved(four).history.length,1);assert.equal(f['seq4-error'].hidden,true);
fourSet(four,['2','3','','']);fourResult(four,1);assert.equal(f['seq4-spent'].textContent,6);
const fourBefore=fourSaved(four);
four.click('mode-hot');assert.deepEqual(four.saved(),hotBefore);
four.click('mode-sequence');assert.deepEqual(seqSaved(four),threeBefore);
four.click('mode-sequence4');assert.deepEqual(fourSaved(four),fourBefore);
four.click('seq4-undo');assert.deepEqual(fourGuess(four),['2','3','','']);assert.equal(f['seq4-spent'].textContent,4);
const fourReload=start(hotBefore,false,undefined,undefined,threeBefore,'sequence4',fourSaved(four));
assert.equal(fourReload.els['sequence4-game'].hidden,false);assert.deepEqual(fourGuess(fourReload),['2','3','','']);
four.click('seq4-reset');assert.deepEqual(fourGuess(four),['1','1','1','1']);assert.deepEqual(seqSaved(four),threeBefore);
fourResult(four,3);fourSet(four,['2','2','2','2']);fourResult(four,1);fourSet(four,['1','','','']);fourResult(four,0);
assert.deepEqual(fourGuess(four),['2','1','1','1']);
assert.equal(f['sequence4-recommendation-heading'].textContent,'Answer found');
assert.equal(f['seq4-feedback-section'].hidden,true);assert.equal(f['seq4-feedback-buttons'].children.length,0);
assert.equal(f['seq4-spent'].textContent,9);assert.match(f['seq4-completion-note'].textContent,/13 cards total/);
assert.equal(fourSaved(four).history.length,3);
four.click('seq4-undo');assert.equal(f['seq4-feedback-section'].hidden,false);assert.deepEqual(fourGuess(four),['1','','','']);
four.click('seq4-reset');fourResult(four,4);assert.equal(f['sequence4-recommendation-heading'].textContent,'Sequence solved');assert.equal(f['seq4-spent'].textContent,4);
assert.equal(f['seq4-completion-note'].hidden,true);assert.deepEqual(seqSaved(four),threeBefore);
// Find a genuine placeholder from the deployed four-card tree and test UI copy.
const Four=require('../dist/sequence4-engine.js');
function findFourPlaceholder(s,h=[]){
 const g=Four.recommend(s).guess,v=Four.candidateValues(s);
 if(g.some((x,p)=>x===1&&v[p].length===1&&v[p][0]!==1))return {history:h,guess:g};
 if(s.length===1)return null;
 const bins=Four.outcomes(s,g);
 for(let r=0;r<4;r++)if(bins[r].length){const found=findFourPlaceholder(bins[r],[...h,{guess:g,result:r}]);if(found)return found;}
 return null;
}
const fourPh=findFourPlaceholder(Four.ALL);assert.ok(fourPh);
const fourPhUI=start(hotBefore,false,undefined,undefined,threeBefore,'sequence4',{history:fourPh.history});
const fourPhHint=fourPhUI.els['seq4-recommendation'].children.find(e=>e.className==='seq-placeholder-tip');
assert.ok(fourPhHint);assert.match(fourPhHint.children[1].textContent,/will not count as a match/);
assert.deepEqual(fourGuess(fourPhUI),Array.from({length:4},(_,i)=>String(fourPh.guess[i]??'')));
console.log("PASS: four-card UI, five feedback outcomes, three independent modes, partial/manual moves, impossible feedback, incremental candidate list, saved game restoration, automatic solution and undo/reset.");
// Higher or Lower: third selector position, exact optimisation, independent
// game state, manual guesses, impossible feedback, undo and solved state.
assert.deepEqual([...html.matchAll(/id="mode-([^"]+)"/g)].map(m=>m[1]),['sequence','sequence4','higher-lower','hot']);
assert.deepEqual([...html.matchAll(/class="game-switch-subtitle">([^<]+)<\/span>/g)].map(m=>m[1]),['Games 1–4','Game 5','Games 6–9','Game 10']);
const hl=start();const h=hl.els;
const hlSave=x=>JSON.parse(x.storage.get('wisdom-coach-higher-lower-v1'));
const hlGuess=(x,g)=>{x.els['hl-guess'].value=g;x.els['hl-guess'].events.input();};
const hlFeedback=(x,key)=>x.els['hl-feedback-buttons'].children.find(b=>b.className.endsWith(' '+key));
const hlRecord=(x,key)=>hlFeedback(x,key).click();
hl.click('mode-sequence');seqResult(hl,0);const hlThree=seqSaved(hl);
hl.click('mode-sequence4');fourResult(hl,0);const hlFour=fourSaved(hl);
hl.click('mode-hot');record(hl,'burning');const hlHot=hl.saved();
hl.click('mode-higher-lower');
assert.equal(h['higher-lower-game'].hidden,false);assert.equal(h['hot-game'].hidden,true);assert.equal(h['sequence-game'].hidden,true);assert.equal(h['sequence4-game'].hidden,true);
assert.equal(h['higher-lower-toolbar'].hidden,false);assert.equal(h['hot-toolbar'].hidden,true);
assert.equal(h['mode-higher-lower'].attrs['aria-pressed'],'true');
assert.equal(h['skip-game'].attrs.href,'#higher-lower-recommendation-heading');
assert.equal(h['hl-guess'].value,'15');assert.deepEqual(h['hl-card-combo'].children.map(c=>c.textContent),[5,5,5]);
assert.equal(h['hl-number-grid'].children.length,30);
assert.deepEqual(h['hl-feedback-buttons'].children.map(b=>b.textContent),['Too High','Too Low','Correct']);
hlRecord(hl,'high');assert.equal(h['hl-guess'].value,'7');assert.equal(h['hl-possible-count'].textContent,'14 / 30');assert.equal(h['hl-spent'].textContent,3);
hlGuess(hl,'30');assert.equal(hlFeedback(hl,'low').disabled,true);assert.equal(hlFeedback(hl,'correct').disabled,true);
const beforeInvalid=hlSave(hl);hlRecord(hl,'low');assert.deepEqual(hlSave(hl),beforeInvalid);
hlGuess(hl,'31');assert.ok(h['hl-feedback-buttons'].children.every(b=>b.disabled));
hlGuess(hl,'6');assert.deepEqual(h['hl-card-combo'].children.map(c=>c.textContent),[6]);
hlRecord(hl,'low');assert.equal(h['hl-possible-count'].textContent,'8 / 30');assert.equal(h['hl-spent'].textContent,4);
hl.click('hl-undo');assert.equal(h['hl-guess'].value,'6');assert.equal(h['hl-spent'].textContent,3);assert.equal(h['hl-possible-count'].textContent,'14 / 30');
hl.click('mode-hot');assert.deepEqual(hl.saved(),hlHot);
hl.click('mode-sequence');assert.deepEqual(seqSaved(hl),hlThree);
hl.click('mode-sequence4');assert.deepEqual(fourSaved(hl),hlFour);
hl.click('mode-higher-lower');assert.equal(h['hl-guess'].value,'6');
let restoredHL=start(hlHot,false,undefined,undefined,hlThree,'higher-lower',hlFour,undefined,hlSave(hl));
assert.equal(restoredHL.els['higher-lower-game'].hidden,false);assert.equal(restoredHL.els['hl-guess'].value,'6');
restoredHL.click('hl-reset');assert.equal(restoredHL.els['hl-guess'].value,'15');
hlRecord(restoredHL,'low');assert.equal(restoredHL.els['hl-guess'].value,'23');
restoredHL.click('hl-reset');hlGuess(restoredHL,'2');hlRecord(restoredHL,'high');
assert.equal(restoredHL.els['higher-lower-recommendation-heading'].textContent,'Answer found');
assert.equal(restoredHL.els['hl-feedback-section'].hidden,true);
assert.equal(restoredHL.els['hl-entry-fields'].hidden,true);
assert.equal(restoredHL.els['hl-guess'].value,'1');assert.equal(restoredHL.els['hl-spent'].textContent,1);
assert.match(restoredHL.els['hl-completion-note'].textContent,/2 cards total/);
assert.equal(hlSave(restoredHL).history.length,1);
restoredHL.click('hl-undo');assert.equal(restoredHL.els['hl-feedback-section'].hidden,false);assert.equal(restoredHL.els['hl-guess'].value,'2');
restoredHL.click('hl-reset');hlRecord(restoredHL,'correct');
assert.equal(restoredHL.els['higher-lower-recommendation-heading'].textContent,'Game complete');
assert.equal(restoredHL.els['hl-spent'].textContent,3);
assert.equal(restoredHL.els['hl-completion-note'].hidden,true);
const noLocalHL=start(undefined,true);noLocalHL.click('mode-higher-lower');hlRecord(noLocalHL,'low');assert.equal(noLocalHL.els['hl-guess'].value,'23');
console.log("PASS: Higher or Lower selector, editable guesses, exact recommendations, invalid feedback disabled, undo/reset, automatic answer, independent persistence and storage failure.");
// New presentation components must reflect real values, not placeholders.
const ui=start();const u=ui.els;
assert.equal(u['hot-status-round'].textContent,'1');
assert.equal(u['hot-status-remaining'].textContent,'50');
assert.equal(u['hot-status-finish'].textContent,'16.22');
assert.equal(u['hot-status-spent'].textContent,'Not tracked');
assert.match(u['hot-guess-status'].textContent,/recommendation is ready/);
let primary=u.recommendations.children[0].children[0].children[1];
assert.equal(primary.disabled,true);
ui.input('29');assert.match(u['hot-guess-status'].textContent,/Custom guess/);assert.equal(primary.disabled,false);primary.click();
assert.equal(u.guess.value,'28');assert.equal(primary.disabled,true);
record(ui,'burning');assert.equal(u['hot-status-round'].textContent,'2');assert.equal(u['hot-status-guesses'].textContent,'1');assert.equal(u['hot-status-remaining'].textContent,'6');
assert.equal(u.history.children[0].children[1].children[0].children.at(-1).textContent,'6');
ui.click('mode-sequence');assert.equal(u['seq-status-remaining'].textContent,'1,000');
setSeq(ui,['3','','']);assert.match(u['seq-guess-status'].textContent,/Custom guess/);
u['seq-recommendation'].children.find(e=>e.className.includes('seq-use')).click();
assert.match(u['seq-guess-status'].textContent,/recommendation is ready/);seqResult(ui,0);
assert.equal(u['seq-status-spent'].textContent,'3');assert.equal(u['seq-status-remaining'].textContent,'729');
assert.equal(u['seq-history'].children[0].children[1].children[0].children.at(-1).textContent,'729');
ui.click('mode-sequence4');assert.equal(u['seq4-status-remaining'].textContent,'10,000');
ui.click('mode-higher-lower');assert.equal(u['hl-status-finish'].textContent,'4.13');
hlRecord(ui,'low');assert.equal(u['hl-status-guesses'].textContent,'1');assert.equal(u['hl-status-spent'].textContent,'3');assert.equal(u['hl-status-remaining'].textContent,'15');
console.log("PASS: redesign metrics, live recommendation-ready/custom states, history remaining counts and four-mode switching.");
require('./higher-lower.test.cjs');
require('./sequence.test.cjs');
require('./sequence4.test.cjs');
