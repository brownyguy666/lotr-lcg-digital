const fs=require('fs'),assert=require('node:assert/strict'),{loadDataset,loadRoutes,readBundleHtml}=require('../harness.cjs'),data=loadDataset(),routes=loadRoutes(process.argv[2]||3);
let mem=new Map,localStorage={getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k),key:i=>[...mem.keys()][i],get length(){return mem.size}};
let stub=()=>({value:'',style:{setProperty(){}},setAttribute(){},classList:{add(){},remove(){},toggle(){}},addEventListener(){},close(){this.open=false},showModal(){this.open=true},toDataURL(){return ''},querySelectorAll(){return []},querySelector(){return stub()}});
let nodes={},document={body:stub(),documentElement:stub(),querySelector:k=>nodes[k]??=stub(),createElement:stub,querySelectorAll(){return []},addEventListener(){}},window={scrollTo(){},addEventListener(){}},addEventListener=()=>{};
let file=readBundleHtml('1.0'),script=file.split('<script>')[1].split('</script>')[0];
new Function('assert','routes','localStorage','document','window',script.replace("landscape($('#world'))","void 0").replace("landscape(mini,true)","void 0")+`
function go(a){action('co-'+a);assert(!modal.open||!modal.innerHTML.includes('Periksa permainan'),modal.innerHTML)}
assert(app.innerHTML.includes('Mulai Permainan'));action('v8-play');action('v8-party-3');let n=0,w=0;
assert.equal(lobby.seats.length,3);go('size-2');assert.equal(lobby.seats.length,4);
go('focus-3');go('first-3');assert.equal(lobby.first,3);
go('pick-3-0-0');assert.equal(lobby.seats[3].ids[0],0);assert.equal(lobby.seats[0].ids[0],2);
assert(lobbyValid());go('start');assert.equal(P.p,3);go('open');assert(cache.has(coop.seat(3).hand[0].u));
go('do-0');assert.equal(P.p,0);assert.equal(seenBy,null);assert.equal(cache.size,0);
go('home');go('size-0');assert.equal(lobby.seats.length,2);go('size-1');assert(lobbyValid());
localStorage.removeItem(duoKey+coConfig.id);localStorage.removeItem(marker);

for(let [sc,r] of routes.entries()){
 let config=sc?{...coConfig,seed:r.config.seed}:{...r.config,seats:r.config.seats.map(x=>({...x,name:'Uji',support:true}))};
 startDuo(config);
 for(let k of r.seq){
 if(n%31===12){
 let before=JSON.stringify([S,P]);duoLoad(duoList()[0]);assert.equal(JSON.stringify([S,P]),before);assert.equal(seenBy,null)
 }
 if(seenBy===null){
 assert(!app.innerHTML.includes('data-u='));assert(!modal.innerHTML);assert(!tip.innerHTML);assert.equal(cache.size,0);go('open');w++
 }
 let p=P.p;assert.equal(seenBy,p);for(let c of coop.seat(p).hand)assert(cache.has(c.u));
 for(let c of S.players.filter((s,j)=>p!==j).flatMap(s=>s.hand))assert(!cache.has(c.u));
 go('do-'+k);n++
 }
 assert(S.end?.win);go('journal');assert(modal.innerHTML.includes('Jurnal kampanye'));go('close');
 if(sc<2){
 go('next');assert.equal(lobby.sc,sc+1);let saved=duoList()[0];assert(saved.prep);duoLoad(saved);assert.equal(lobby.sc,sc+1);
 if(sc===0){
 go('edit-0');action('db-minus72');action('db-use');assert(!lobbyValid());assert.equal(lobby.seats[1].list.length,50);
 duoLoad(saved);assert(lobbyValid());if(lobby.seats.length<4){go('pick-0-0-2');assert.equal(penalty2(),1);assert.equal(legalHero(0,1,8),false);
 go('pick-0-0-0');assert.equal(penalty2(),0)}else{lobby.camp.fallen=[2];lobby.seats[3].ids[0]=null;renderLobby();assert(lobbyValid());assert.equal(lobby.camp.personal[3],1);assert.equal(penalty2(),0);assert.equal(lobby.camp.fallen.length,0);duoLoad(saved)}
 }
 go('start');assert.equal(S.sc,sc+1);assert.equal(duoList().length,1)
 }else assert(app.innerHTML.includes('Kampanye selesai'))
}
assert.equal(routes.length,3); console.log({steps:n,closedHands:w,wins:routes.length,reward:duoList()[0].reward});
go('home');go('scenario-3');go('start');assert.equal(S.players[0].deck.length,duoList().some(f=>f.reward)?45:44);
`)(assert,routes,localStorage,document,window)
