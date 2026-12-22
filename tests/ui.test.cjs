/* Dependency-free regression harness. Exercises the application event handlers and
   DOM state in a minimal browser-like model; visual layout/focus QA is separate. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..','dist');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const code=fs.readFileSync(path.join(root,'engine.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'app.js'),'utf8');
const C=require(path.join(root,'engine.js'));
function start(saved,storageError=false){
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
  const radios=["112","111","115","125"].map(v=>{const e=new El();e.value=v;return e});
  const storage=new Map(saved===undefined?[]:[['guess-coach-session-v1',typeof saved==='string'?saved:JSON.stringify(saved)]]);
  doc={getElementById:id=>els[id],createElement:()=>new El(),activeElement:null,querySelectorAll:()=>radios,querySelector:()=>radios.find(r=>r.checked)};
  const workers=[];let tasks=new Map(),timerId=0;
  class W{constructor(){workers.push(this)} terminate(){this.terminated=true} postMessage(x){this.request=x} reply(x){this.onmessage?.({data:{id:this.request.id,...x}})}}
  const context=vm.createContext({document:doc,window:{innerHeight:900},localStorage:{getItem:k=>{if(storageError)throw Error();return storage.get(k)},setItem:(k,v)=>{if(storageError)throw Error();storage.set(k,v)}},console,performance,Worker:W,setTimeout:f=>{tasks.set(++timerId,f);return timerId},clearTimeout:id=>tasks.delete(id)});
  vm.runInContext(code,context);
  return {els,storage,radios,workers,run:s=>vm.runInContext(s,context),flush:()=>{for(const [id,f]of [...tasks]){tasks.delete(id);f()}},click:id=>els[id].click(),input:v=>{els.guess.value=v;els.guess.events.input()},toggle:v=>{els['track-cards'].checked=v;els['track-cards'].change()},setModel:m=>{els.model.value=m;els.model.change()},saved:()=>JSON.parse(storage.get('guess-coach-session-v1')||'null')};
}
const a=start(),e=a.els;
const feedback=(x,i)=>x.els['feedback-buttons'].children[i];
assert.equal(e.guess.value,"35");
for(const model of Object.keys(C.models)){
  const openers=C.quickRank(C.ALL,0,model);
  assert.deepEqual(openers.map(o=>o.guess),[35,25,20]);
}
// Preserve the original 25-start regression scenario as a manual guess.
a.input("25");
assert.equal(e['card-combo'].children.length,4);
assert.equal(e['actual-composition'].hidden,true);
assert.equal(e['cards-metric'].hidden,true);
assert.equal(e['number-grid'].children.length,50);
assert.equal(feedback(a,0).textContent,'Too high');
a.toggle(true);
assert.equal(e['cards-metric'].hidden,false);
assert.ok(feedback(a,0).disabled);
for(const v of [10,10,5])e['card-picker'].children[v-1].click();
assert.equal(feedback(a,0).disabled,false);
feedback(a,0).click();
assert.equal(a.run('history.length'),1);
assert.equal(e['card-count'].textContent,3);
assert.equal(e['rare-count'].textContent,'2 Q8+ cards');
assert.equal(a.run('state().possible.length'),24);
assert.equal(a.saved().history[0].cards.join(','),'10,10,5');
assert.equal(feedback(a,0).textContent,'Warmer');
const post=a.workers.at(-1);
const rank=C.rank(C.ALL.slice(0,24),25,"112",{beam:50,exactBelow:50,ms:7000});
assert.equal(rank.options[0].guess,7);
post.reply({mode:"Exhaustive informative search",done:true,options:rank.options});
assert.equal(e.guess.value,"7");
a.toggle(false);
assert.equal(e['actual-composition'].hidden,true);
assert.equal(e['cards-metric'].hidden,true);
feedback(a,0).click();
assert.equal(a.saved().history[1].cards,undefined);
assert.equal(a.run('state().possible.join(",")'),'1,2,3,4,5,6,8,9,10,11,12,13,14,15');
a.input('13');feedback(a,0).click();
assert.equal(a.run('state().possible.join(",")'),'11,12,14,15');
a.input('14');feedback(a,1).click();
assert.equal(a.run('state().possible.join(",")'),'11,12');
a.input('12');feedback(a,1).click();
assert.equal(a.run('history.length'),4);assert.equal(e.error.hidden,false);
assert.equal(e.guess.value,"12");
a.input('51');assert.ok(feedback(a,2).disabled);
a.input('12');feedback(a,2).click();
assert.equal(a.run('state().won'),true);
assert.equal(e.recommendations.children[0].className,'success-box');
assert.equal(e.guess.disabled,true);
const loaded=start(a.saved());
assert.equal(loaded.run('state().won'),true);loaded.click('undo');
assert.equal(loaded.els.guess.value,"12");
assert.equal(loaded.run('state().possible.join(",")'),'11,12');
loaded.setModel('115');
assert.equal(loaded.els.guess.value,"12");
assert.equal(loaded.saved().model,'115');
loaded.toggle(true);
assert.equal(loaded.els['card-count'].textContent,3);
assert.match(loaded.els['rare-count'].textContent,/3 rounds not recorded/);
loaded.click('copy-suggestion');
assert.equal(loaded.run('cardSum(actualCards)'),12);
loaded.toggle(false);loaded.click('reset');
assert.equal(loaded.run('history.length'),0);
assert.equal(loaded.els.guess.value,'35');
assert.equal(loaded.saved().model,'115');
assert.equal(loaded.saved().trackCards,false);
const legacy=start({history:[{guess:25,result:"high",cards:[10,10,5]}],model:"112"});
assert.equal(legacy.els['track-cards'].checked,true);
const noStore=start(undefined,true);assert.equal(noStore.els.guess.value,'35');
const b=start();b.toggle(true);
for(let i=0;i<6;i++)b.els['card-picker'].children[0].click();
assert.equal(b.run('actualCards.length'),5);
assert.equal(feedback(b,0).disabled,true);
b.els['actual-cards'].children[0].click();
assert.equal(b.run('actualCards.length'),4);
b.click('clear-cards');assert.equal(b.run('actualCards.length'),0);
const c=start();feedback(c,0).click();
const stale=c.workers.at(-1);c.setModel('111');const newGuess=c.els.guess.value;
stale.reply({mode:"Exhaustive informative search",done:true,options:rank.options});
assert.equal(c.els.guess.value,newGuess);
assert.equal(c.saved().model,'111');
const d=start();d.els.recommendations.children[0].children[0].children[1].click();
assert.equal(d.els.guess.value,'35');
d.els.increment.click();assert.equal(d.els.guess.value,'36');d.els.decrement.click();assert.equal(d.els.guess.value,'35');
const alt=d.els.recommendations.children[2].children[0];
alt.children[2].click();assert.equal(d.els.guess.value,String(alt.children[0].textContent));
// Check each initial response with 35 as the actual default guess.
const high=start();feedback(high,0).click();
assert.equal(high.saved().history[0].guess,35);
assert.equal(high.run('state().possible.length'),34);
const low=start();feedback(low,1).click();
assert.equal(low.saved().history[0].guess,35);
assert.equal(low.run('state().possible.length'),15);
const won=start();feedback(won,2).click();
assert.equal(won.run('state().won'),true);
assert.equal(won.run('state().prev'),35);
won.click('reset');assert.equal(won.els.guess.value,'35');
console.log("PASS: 35 opener, initial feedback and reset, all feedback types, exact-search worker response, actual card tracking, five-card limit, contradictory feedback, invalid guesses, completion, undo, model changes, session restore, reset, stale worker response, recommended and alternative move selection.");
