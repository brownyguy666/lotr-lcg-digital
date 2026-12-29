const fs=require('fs'),assert=require('node:assert/strict'),{loadDataset,loadRoutes,readBundleHtml}=require('../harness.cjs'),data=loadDataset(),routes=loadRoutes(process.argv[2]||3);
let mem=new Map,localStorage={getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k),key:i=>[...mem.keys()][i],get length(){return mem.size}};
let stub=()=>({value:'',style:{setProperty(){}},setAttribute(){},classList:{add(){},remove(){},toggle(){}},addEventListener(){},close(){this.open=false},showModal(){this.open=true},toDataURL(){return ''},querySelectorAll(){return []},querySelector(){return stub()}});
let nodes={},document={body:stub(),documentElement:stub(),querySelector:k=>nodes[k]??=stub(),createElement:stub,querySelectorAll(){return []},addEventListener(){}},window={scrollTo(){},addEventListener(){}},addEventListener=()=>{};
let file=readBundleHtml('1.0'),script=file.split('<script>')[1].split('</script>')[0];
new Function('assert','routes','localStorage','document','window',script.replace("landscape($('#world'))","void 0").replace("landscape(mini,true)","void 0")+`
function go(a){action('co-'+a);assert(!modal.open||!modal.innerHTML.includes('Periksa permainan'),modal.innerHTML)}
assert(app.innerHTML.includes('Mulai Permainan'));action('v8-play');action('v8-party-3');action('v8-home');action('v8-prefs');action('v8-set-contrast');assert(prefs.contrast);action('v8-reset');assert(!prefs.contrast);
action('v8-party-1');assert(app.innerHTML.includes('Aragorn'));action('bio0');assert(modal.innerHTML.includes('artNo0'));action('close');action('v8-home');
for(let n of [2,3,4]){
 action('v8-train');action('v8-lesson-'+n);let step=0,passes=0;
 while(P.mode!=='graduated'&&step<60){
 if(seenBy===null){assert(!app.innerHTML.includes('data-u='));assert.equal(cache.size,0);go('open');passes++}
 let a=nextLesson();assert(a);assert(app.innerHTML.includes('Ikuti ·'));assert(P.opts[a.k]);
 let p=P.p;for(let c of S.players.filter((s,j)=>p!==j).flatMap(s=>s.hand))assert(!cache.has(c.u));
 if(step===7){
 let prev=JSON.stringify([P,S.players.map(s=>s.hand)]);action('v8-snapshot');assert(saveRows[0].copy);action('v8-home');action('v8-files');action('v8-load-0');assert.equal(prev,JSON.stringify([P,S.players.map(s=>s.hand)]));assert.equal(seenBy,null);go('open')
 }
 if(step===8){go('card-'+coop.ownH(0)[0].u);if(modal.open)go('close')}
 go('do-'+a.k);step++;
 }
 if(seenBy===null)go('open');
 assert(app.innerHTML.includes('Bendera beralih'));assert.equal(S.first,1);assert.equal(S.progress,n===4?3:1);assert.equal(S.fight.length,0);assert.equal(S.team.find(by(0)).d,1);
 go('do-0');assert.equal(S.round,2);assert(!nextLesson());action('v8-home');
 console.log({n,step,passes})
}
action('v8-exit');action('v8-leave');assert(app.innerHTML.includes('Sampai jumpa'));action('v8-home');
`)(assert,routes,localStorage,document,window)
