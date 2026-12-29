const fs=require('node:fs'),assert=require('node:assert/strict'),routes=require('../../scripts/route.cjs');
const source=require('../harness.cjs').readBundleHtml('1.0').split('<script>')[1].split('</script>')[0];
const stub=()=>({toDataURL(){return ''},style:{setProperty(){}},addEventListener(){},setAttribute(){},remove(){},classList:{add(){},remove(){},toggle(){}}});
const document={addEventListener(){},querySelector:stub,createElement:stub,body:stub(),documentElement:stub()};
const window={addEventListener(){}};
new Function('localStorage','document','window','routes','assert','matchMedia',source.replace("landscape($('#world'))","void 0").replace("landscape(mini,true)","void 0").replace(/main8\(\)\s*$/,'')+`
let shown;
document.body.append=layer=>shown=layer;
prefs.sfx=false;
for(const {config,steps} of Object.values(routes)){
 const it=coop.game(config);
 it.next();
 let seen=[];
 for(const {k} of steps){
  let captured=[];
  resolveWithScenes(()=>{
   const listener=sceneListener;
   sceneListener=e=>{captured.push(e);listener(e)};
   it.next(k)
  });
  seen.push(...captured);
  assert.equal(sceneListener,null);
  for(const e of captured.filter(e=>e.kind==='draw'))assert.equal(e.card,null);
  if(captured.some(e=>e.kind==='defend')){
   assert.match(shown.innerHTML,/Bertahan/);assert.match(shown.innerHTML,/Aragorn/);
   assert.match(shown.innerHTML,/1 luka/);assert.equal(lastScenes.length,1)
  }
  if(captured.some(e=>e.kind==='strike')){
   assert.match(shown.innerHTML,/Gimli \\+ Legolas/);assert.match(shown.innerHTML,/Musuh kalah/);
   const before=JSON.stringify(S);replayScene();assert.equal(JSON.stringify(S),before)
  }
  clearScene()
 }
 for(const kind of ['travel','explore','refresh','guard','shadow','engage','hurt','draw','ability','progress','reveal','play'])assert(seen.some(e=>e.kind===kind),kind);
 const d=seen.find(e=>e.kind==='defend'),a=seen.find(e=>e.kind==='strike');
 assert.deepEqual([d.power,d.armor,d.amount,d.card.hp],[3,2,1,5]);
 assert.deepEqual([a.bow,a.power,a.armor,a.amount,a.card.hp],[true,5,1,4,4]);
 assert.equal(S.fight.length,0);
 forgetScenes();assert.equal(lastScenes.length,0)
}
init({d:1,sc:0,easy:true,seed:123});
const target=card(87);S.fight.push(target);
resolveWithScenes(()=>attack(target,[S.team[0]]).next());
assert.equal(lastScenes[0].kind,'strike');assert.equal(target.d,1);
resolveWithScenes(()=>damage(S.team[0],2).next());
assert.match(shown.innerHTML,/Gimli −2 HP/);
prefs.motion=false;
resolveWithScenes(()=>heal(S.team[0],3));
assert.match(shown.innerHTML,/Gimli \\+2 HP/);assert.match(shown.className,/fxStill/);
resolveWithScenes(()=>clash([target],S.team[0],1,2,[S.team[0]]));
assert.match(shown.innerHTML,/0 luka/);assert.doesNotMatch(shown.className,/fxWound/);
assert.equal(sceneBus,null);forgetScenes();
console.log('Lulus · adegan solo, latihan 2–4 pemain, privasi, putar ulang, tanpa gerak dan suara')
`)({getItem:()=>null},document,window,routes,assert,()=>({matches:false}));
