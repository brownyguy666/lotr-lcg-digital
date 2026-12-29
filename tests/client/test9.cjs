const fs=require('node:fs'),assert=require('node:assert/strict');
const src=require('../harness.cjs').readBundleHtml('1.0').split('<script>')[1].split('</script>')[0]
 .replace("landscape($('#world'))","void 0").replace('landscape(mini,true)','void 0');
const store=new Map(),localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k),key:i=>[...store.keys()][i],get length(){return store.size}};
function reload(test){
 const node=()=>({style:{setProperty(){}},classList:{remove(){},add(){},toggle(){}},close(){this.open=false},showModal(){this.open=true},querySelector(){return null},querySelectorAll(){return []},setAttribute(){},addEventListener(){},toDataURL(){return ''}});
 const nodes={},document={body:node(),documentElement:node(),createElement:node,querySelector:k=>nodes[k]??=node(),querySelectorAll:()=>[],addEventListener(){}};
 return new Function('assert','localStorage','document','window',src+'\n'+test)(assert,localStorage,document,{scrollTo(){},addEventListener(){}})
}
// A v0.8.1 save does not include an outcome. Resolve a real lethal attack, then reopen the log.
const legacy={cfg:{d:0,sc:0,easy:true,seed:60,explain:true},hist:Array(45).fill(0),round:3,time:1};
store.set('lotr-solo-v08',JSON.stringify(legacy));
reload(`
action('v8-files');action('v8-load-0');
assert.equal(heroes().length,1);assert(!S.end);
action('o0');
assert.equal(S.end.win,false);assert.equal(heroes().length,0);assert.equal(S.threat,48);
assert(modal.open);assert.match(modal.innerHTML,/Kalah · Permainan berakhir/);
assert.match(modal.innerHTML,/Tidak ada pahlawan yang tersisa/);
action('log');assert.match(modal.innerHTML,/Kembali ke hasil permainan/);
action('close');assert.match(app.innerHTML,/Kamu kalah/);
action('end');assert(modal.open);assert.match(modal.innerHTML,/Main lagi/);
`);
store.set('lotr-solo-v08',JSON.stringify({...legacy,hist:Array(46).fill(0)}));
reload(`
action('v8-files');action('v8-load-0');
assert(modal.open);assert.match(modal.innerHTML,/Kalah/);assert.equal(S.end.win,false);
action('undo');assert(!S.end);assert.equal(heroes().length,1);
action('o0');assert.equal(S.end.win,false);action('v8-home');
const before=localStorage.getItem(saveKey);
action('v8-practice');for(let i=0;i<12;i++)action('doLesson');
assert.equal(localStorage.getItem(saveKey),before);assert.equal(hist.length,12);
`);
reload(`
action('v8-files');assert.match(modal.innerHTML,/Latihan/);
action('v8-load-'+saveRows.findIndex(practiceFile));assert.equal(hist.length,12);
while(hist.length<25)action('doLesson');
assert.deepEqual([S.round,S.threat,S.progress,S.loc.i,...heroes().map(h=>h.r)],[2,30,2,90,1,1,3]);
assert.equal(heroes()[2].d,2);assert.equal(read8(saveKey).win,false);
action('v8-home');action('v8-lesson-3');action('co-open');action('co-do-0');
assert.equal(read8(practiceKey+3).hist.length,1);assert.equal(duoList().length,0);
action('v8-home');action('v8-files');assert.equal(saveRows.length,3);
action('v8-load-'+saveRows.findIndex(f=>f.config));assert.equal(seenBy,null);
assert.equal(cache.size,0);assert.equal(coHist.length,1);
`);
// Malformed moves must never replace the save they came from.
const invalid=JSON.stringify({...legacy,hist:[9999]});store.set('lotr-solo-v08',invalid);
reload(`
action('v8-files');action('v8-load-'+saveRows.findIndex(f=>f.cfg&&!practiceFile(f)));
assert.match(modal.innerHTML,/Sesi tidak bisa dimuat/);
`);assert.equal(store.get('lotr-solo-v08'),invalid);
reload(`
clear8();start({d:0,sc:0,easy:true,seed:60});
// Rebuild the final damage sequence from the round 6 report without importing a user's save.
S.round=6;S.phase=5;S.threat=39;S.setting=false;
const aragorn=heroes()[0];for(const h of heroes().slice(1))leave(h).next();
damage(aragorn,3).next();assert(!S.end);assert.equal(life(aragorn),2);
try{damage(aragorn,2).next()}catch(err){assert.equal(err,S.end)}
P=null;paint(true);
assert.equal(S.team.length,0);assert.equal(S.end.win,false);assert(modal.open);
assert.match(modal.innerHTML,/Ronde 6 · Ancaman 39/);assert.match(modal.innerHTML,/Tidak ada pahlawan/);
assert.match(app.innerHTML,/Kamu kalah/);assert.match(S.log.at(-2).msg,/Aragorn gugur/);
start({d:0,sc:0,easy:true,seed:60});S.team.push(card(15));
try{for(const h of heroes())leave(h).next()}catch(err){assert.equal(err,S.end)}
assert(S.team.some(by(15)));assert.equal(S.end.win,false);
P=null;paint(false);assert.match(modal.innerHTML,/Kalah/);
start({d:0,sc:0,easy:true,seed:60});try{threat(50)}catch(err){assert.equal(err,S.end)}
P=null;paint(false);assert.match(modal.innerHTML,/Ancaman mencapai 50/);
start({d:0,sc:0,easy:true,seed:60});try{finish(true,'Uji kemenangan')}catch(err){assert.equal(err,S.end)}
P=null;paint(false);assert.match(modal.innerHTML,/Menang/);
for(let i=0;i<138;i++){let c=rawHero(i);assert(!inspect(c,details(c,true)).includes('NaN'),c.name)}
`);
reload(`
action('v8-lesson-3');coop.test.threat2(0,50,'uji');assert(coop.seat(0).out);assert(!S.end);
coop.test.threat2(1,50,'uji');assert(!S.end);
try{coop.test.threat2(2,50,'uji')}catch(err){assert.equal(err,S.end)}
showDuo();assert.match(app.innerHTML,/Kalah/);assert.match(app.innerHTML,/Semua pemain tereliminasi/);assert.equal(cache.size,0);
`);
console.log('Lulus · hasil solo, muat ulang v0.8.1, latihan terpisah, privasi, 138 detail kartu');
