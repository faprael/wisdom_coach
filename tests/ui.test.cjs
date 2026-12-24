/* Dependency-free regression harness. Exercises the application event handlers and
   DOM state in a minimal browser-like model; visual layout/focus QA is separate. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..','dist');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const code=fs.readFileSync(path.join(root,'engine.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'app.js'),'utf8');
const C=require(path.join(root,'engine.js'));
function start(saved,storageError=false,legacy,previous){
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
    click(){if(!this.disabled)this.events.click?.({target:this})}
    change(){this.events.change?.({target:this})}
    querySelector(sel){return this.sub[sel]||(this.sub[sel]=new El())}
    showModal(){this.open=true}
    close(){this.open=false;this.events.close?.()}
  }
  const els=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(x=>[x[1],new El()]));
  els["rules-update-note"].hidden=true;
  const radios=["112","111","115","125"].map(v=>{const e=new El();e.value=v;return e});
  const storage=new Map(saved===undefined?[]:[['guess-coach-session-v3',typeof saved==='string'?saved:JSON.stringify(saved)]]);
  if(legacy!==undefined)storage.set('guess-coach-session-v1',JSON.stringify(legacy));
  if(previous!==undefined)storage.set('guess-coach-session-v2',JSON.stringify(previous));
  doc={getElementById:id=>els[id],createElement:()=>new El(),activeElement:null,querySelectorAll:()=>radios,querySelector:()=>radios.find(r=>r.checked)};
  const workers=[];let tasks=new Map(),timerId=0;
  class W{constructor(){workers.push(this)} terminate(){this.terminated=true} postMessage(x){this.request=x} reply(x){this.onmessage?.({data:{id:this.request.id,...x}})}}
  const context=vm.createContext({document:doc,window:{innerHeight:900},localStorage:{getItem:k=>{if(storageError)throw Error();return storage.get(k)},setItem:(k,v)=>{if(storageError)throw Error();storage.set(k,v)}},console,performance,Worker:W,setTimeout:f=>{tasks.set(++timerId,f);return timerId},clearTimeout:id=>tasks.delete(id)});
  vm.runInContext(code,context);
  return {els,storage,radios,workers,run:s=>vm.runInContext(s,context),flush:()=>{for(const [id,f]of [...tasks]){tasks.delete(id);f()}},click:id=>els[id].click(),input:v=>{els.guess.value=v;els.guess.events.input()},toggle:v=>{els['track-cards'].checked=v;els['track-cards'].change()},setModel:m=>{els.model.value=m;els.model.change()},saved:()=>JSON.parse(storage.get('guess-coach-session-v3')||'null')};
}

// Independently check every target, guess and previous guess, including ties.
const expected=(t,g,p)=>{
  if(t===g)return 'correct';
  const d=Math.abs(t-g);
  if(!p)return d<=4?'burning':d<=8?'warm':d<=15?'cold':'freezing';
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
  "111":[[30,10.98],[28,11.16],[29,11.2],[27,11.34],[20,11.44]],
  "112":[[28,16.24],[27,16.46],[26,16.58],[25,16.74],[31,16.8]],
  "115":[[33,23.2],[31,23.26],[32,23.3],[30,23.42],[28,23.5]],
  "125":[[25,29.98],[27,30.1],[29,30.32],[31,30.52],[28,30.56]]
};
for(const model of Object.keys(C.models)){
  const openers=C.quickRank(C.ALL,0,model);
  assert.deepEqual(openers.map(o=>[o.guess,o.expected]),openerTable[model]);
  const entry=start();entry.setModel(model);
  assert.equal(Number(entry.els.guess.value),openerTable[model][0][0]);
  entry.click('reset');assert.equal(Number(entry.els.guess.value),openerTable[model][0][0]);
  const restored=start(entry.saved());assert.equal(Number(restored.els.guess.value),openerTable[model][0][0]);
  assert.deepEqual([openers[0].burning,openers[0].warm,openers[0].cold,openers[0].freezing],[8,8,14,19]);
}
const manual=start();manual.input('29');manual.setModel('115');assert.equal(manual.els.guess.value,'29');
for(const [r,n] of Object.entries({burning:8,warm:8,cold:14,freezing:19})){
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
assert.equal(possible(a),'31,32,33,34,36,37,38,39');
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
a.input('34');record(a,'colder');
assert.equal(a.run('history.length'),2);assert.equal(e.error.hidden,false);assert.equal(possible(a),'33');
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
const cold=start();cold.input('35');record(cold,'burning');cold.input('31');record(cold,'colder');assert.equal(possible(cold),'34,36,37,38,39');
const repeat=start();repeat.input('35');record(repeat,'burning');repeat.input('35');record(repeat,'same');assert.equal(possible(repeat),'31,32,33,34,36,37,38,39');
const odd=start();odd.input('35');record(odd,'burning');odd.input('32');record(odd,'same');assert.equal(odd.run('history.length'),1);assert.equal(odd.els.error.hidden,false);
const won=start();record(won,'correct');assert.equal(won.run('state().prev'),28);

// Preferences migrate but incompatible prior rounds stay untouched.
const old={history:[{guess:25,result:"high",cards:[10,10,5]}],model:"115"};
const migrated=start(undefined,false,old);
assert.equal(migrated.els['track-cards'].checked,true);
assert.equal(migrated.els['rules-update-note'].hidden,false);
assert.equal(migrated.run('history.length'),0);assert.equal(migrated.saved().model,'115');
assert.deepEqual(JSON.parse(migrated.storage.get('guess-coach-session-v1')),old);
// v2 used Cold 9–14 and Freezing 15+. Preserve only compatible
// opening histories; never reinterpret an old boundary result.
for(const result of ['burning','warm','correct','cold','freezing']){
  const prev={history:[{guess:28,result,cards:[7,7,7,7]}],model:'112',trackCards:true};
  const m=start(undefined,false,undefined,prev);
  const compatible=['burning','warm','correct'].includes(result);
  assert.equal(m.run('history.length'),compatible?1:0);
  assert.equal(m.els['rules-update-note'].hidden,compatible);
  assert.equal(m.saved().trackCards,true);
  assert.deepEqual(JSON.parse(m.storage.get('guess-coach-session-v2')),prev);
  assert.deepEqual(m.saved().history,compatible?prev.history:[]);
}
for(const g of [17,28,34]){
  for(const t of C.ALL){
    const d=Math.abs(t-g);
    if(d===15||d===16)assert.equal(C.feedback(t,g,0),d===15?'cold':'freezing');
  }
}
const noStore=start(undefined,true);assert.equal(noStore.els.guess.value,'28');
const b=start();b.toggle(true);
for(let i=0;i<6;i++)b.els['card-picker'].children[0].click();
assert.equal(b.run('actualCards.length'),5);assert.ok(feedback(b,'burning').disabled);
b.els['actual-cards'].children[0].click();assert.equal(b.run('actualCards.length'),4);
b.click('clear-cards');assert.equal(b.run('actualCards.length'),0);
const c=start();record(c,'freezing');const stale=c.workers.at(-1);c.setModel('111');const newGuess=c.els.guess.value;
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
// Exercise the full game with the quick recommendation policy for every
// target and model, starting at the optimal opener for each model.
for(const model of Object.keys(C.models))for(const target of C.ALL){
  const history=[];
  for(let round=0;round<51;round++){
    const before=C.snapshot(history);if(before.won)break;
    const move=C.quickRank(before.possible,before.prev,model)[0];
    assert.ok(move);
    history.push({guess:move.guess,result:expected(target,move.guess,before.prev)});
    const after=C.snapshot(history);
    assert.ok(!after.invalid&&after.possible.includes(target));
    assert.ok(after.won||after.possible.length<before.possible.length);
  }
  assert.ok(C.snapshot(history).won);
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
console.log("PASS: all 127,500 rule combinations, all opening bands and Correct, warmer/colder/same, repeated guesses, impossible feedback, card tracking, solver comparison to independent recursion, all 200 target/model games, real worker messages, model settings, undo/reset and storage migration.");
