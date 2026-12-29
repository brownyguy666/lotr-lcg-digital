// @lotr/engine/runtime/shared-rules — Headless Board State, Seeded PRNG, Stat Formulas & Shared Helpers

// Shared headless campaign progression rules (single source of truth for 1–4 seats & UI views)
const campStartSc=c=>c?.mode==='fellowship6'?14:c?.mode==='angmar9'?5:c?.mode==='mini'?3:0;
const campLastSc=c=>c?.mode==='fellowship6'?19:c?.mode==='angmar9'?13:(c?.mode==='mirkwood5'||c?.mode==='mini')?4:2;
const campRuleId=k=>k<=2?128+k:k===3?188:k===4?189:k<=13?([539,543,550,555,558,566,568,572,577][k-5]||539):([604,625,644,663,688,713][k-14]||604);
const isAngmarFreeSwap=(c,sc)=>(c?.mode==='angmar9'&&(sc===8||sc===12))||(c?.mode==='fellowship6'&&sc===17);

let S;
// A renderer can subscribe for the duration of one user decision. Never store
// transient effects in S, or consume any of the seeded card shuffle sequence.
let sceneListener=null;
function cue(kind,c,amount=0){
 if(sceneListener)sceneListener({kind,card:publicFace(c),amount})
}
function publicFace(c){
 if(!c)return null;
 return {i:c.i??C.indexOf(c),u:c.u,name:c.name,type:c.type,seat:c.ctrl,hp:c.hit_points?(c.a?life(c):c.hit_points):null}
}
function clash(attackers,target,power,armor,guards=[]){
 if(!sceneListener||!target)return;
 const offense=target.type==='Enemy';
 sceneListener({kind:offense?'strike':'defend',sources:attackers.map(publicFace),guards:guards.map(publicFace),
 card:publicFace(target),power,armor,amount:Math.max(0,power-armor),bow:offense&&attackers.some(ranged)})
}

// Snapshots cover public values only. The action history replays the same explanations on load.
const triggerType=i=>[0,1,2,4,7,14,15,17,18,25,28,30,34,43,51,53,56,58,59,61,62,64,72,77,90,91,131,133,150,152,153,169,174].includes(i)?'Respons':
 [5,3,8,32,86,94,103,115,134,146,148,149,157,158,165,166,168,172,173,175,182,183,184,185].includes(i)?'Berkelanjutan':
 [74,81,82,87,95,96,98,100,104,108,109,114,116,117,135,137,147,161,167,170,178,179,181].includes(i)?'Wajib':
 [73,75,78,79,80,83,84,89,97,101,105,106,107,111,112,136,154,155,156,160,162,163,164,176,177,180].includes(i)?'Saat dibuka':
 [12,16,42,44].includes(i)?'Karakter':C[i]?.type==='Attachment'?'Perlengkapan':(i>=73&&i<=130||i>=139&&i<=181)?'Aturan':'Aksi';
function viewStats(c){
 let z={};
 if(S.team.includes(c)||c.type==='Enemy'){
 if(S.team.includes(c)){z['Tekad']=wp(c);if(c.type==='Hero')z['Bekal']=c.r}
 z.Serangan=atk(c);z.Pertahanan=def(c);z.Nyawa=Math.max(0,life(c));
 if(c.type!=='Enemy'){z.Kondisi=c.t?'lelah':'siap';z.Misi=c.q?'ikut':'tidak ikut'}
 if(c.i===81)z.Token=c.r;
 }
 if(c.type==='Location'){z.Kemajuan=c.p;if(c.i===166)z.Luka=c.d}
 if(c.type==='Enemy'||c.type==='Location')z['Ancaman area']=S.stage.includes(c)?risk(c):0;
 if(c.type==='Enemy')z.Serang=c.b.feint||S.spears&&S.fight.includes(c)||has(c,32)?'dicegah':'normal';
 if(objective(c))z.Penjaga=c.guard?.name||'bebas';
 if(c.type==='Hero'){
 let extra=[];for(let sp of ['Leadership','Tactics','Spirit','Lore'])if(sp!==c.sphere&&match(c,sp))extra.push(sp);
 z.Bidang=extra.length?c.sphere+' + '+extra.join(' + '):c.sphere;
 z.Gondor=trait(c,'Gondor')?'ya':'tidak';z.Tempur=has(c,115)?'dilarang':'boleh'
 }
 return z
}
function publicState(){
 let out=new Map();
 function record(uid,name,zone,values){out.set(uid,{name,zone,values})}
 record('player','Pemain','',{Ancaman:S.threat,'Kartu tangan':S.hand.length,'Poin kemenangan':victory(),'Ancaman tambahan':S.bonus});
 record('quest',C[S.q].name,'',{Tahap:S.q,Kemajuan:S.progress});
 for(const c of board()){
 record(c.u,c.name,S.team.includes(c)?'persekutuan':S.fight.includes(c)?'terlibat':S.loc===c?'lokasi aktif':'area ancaman',viewStats(c));
 for(let a of c.a)record(a.u,a.name,c.name,{Kondisi:a.t?'lelah':'siap'})
 }
 return out
}
function explain(title,kind,lines,why='',id=null){
 if(!S.tracing||!lines.length)return;
 S.traces.push({title,kind,lines,why,id,r:S.round,p:S.phase,batch:S.batch});
}
function traceChanges(){
 if(!S.tracing)return;
 let a=S.previous,b=publicState();S.previous=b;if(!a)return;
 let info=S.causes.at(-1)||['Alur permainan','Aturan'],lines=[];
 for(let [u,x] of b){
 let y=a.get(u);
 if(!y){let attached=!['persekutuan','terlibat','lokasi aktif','area ancaman'].includes(x.zone);lines.push(x.name+(attached?' dipasang pada ':' masuk · ')+x.zone+(x.zone==='area ancaman'&&x.values['Ancaman area']!=null?' · ancaman +'+x.values['Ancaman area']:''));continue}
 if(x.zone!==y.zone)lines.push(x.name+' · '+y.zone+' → '+x.zone);
 if(u==='quest'&&x.name!==y.name){lines.push(y.name+' → '+x.name);continue}
 let changes=[];
 for(let [k,v] of Object.entries(x.values)){
 let last=y.values[k];if(last===v||last==null)continue;
 changes.push(k+' '+last+' → '+v)
 }
 if(changes.length)lines.push(x.name+' · '+changes.join(' · '))
 }
 for(let [u,y] of a)if(!b.has(u)){
 let target=S.hand.some(c=>c.u===u)?'kembali ke tangan':S.victory.some(c=>c.u===u)?'masuk tumpukan kemenangan':S.prison?.u===u?'ditawan':S.dead.some(c=>c.u===u)?'gugur':'keluar dari meja';
 lines.push(y.name+' '+target)
 }
 if(lines.length)explain(info[0],info[1],lines,info[2],info[3])
}
function cause(title,kind,why){
 if(typeof title==='number')return [C[title].name,kind||triggerType(title),why||C[title].effect_summary,title];
 return [title,kind||'Aturan',why||'']
}
function pushCause(...args){if(S.tracing){traceChanges();S.causes.push(cause(...args))}}
function popCause(){if(S.tracing){traceChanges();S.causes.pop()}}
function* caused(source,operation,kind,why){
 pushCause(source,kind,why);
 try{return yield* operation}finally{popCause()}
}
function applyEffect(source,operation,kind,why){
 pushCause(source,kind,why);try{return operation()}finally{popCause()}
}
function* ordered(title,tasks){
 let left=tasks.filter(Boolean);
 while(left.some(t=>!t.when||t.when())){
 let valid=left.filter(t=>!t.when||t.when());
 let task=valid.length===1?valid[0]:yield* ask(title,'Pilih respons yang diselesaikan lebih dulu. Kamu boleh melewati sisanya.',[...valid.map(t=>opt(t.label||C[t.id].name,t,null,t.text)),opt('Lewati semua',null)]);
 if(!task)return;
 pull(left,task);
 let accepted=valid.length>1;
 if(!accepted&&task.confirm)accepted=yield* yes(C[task.id].name,task.text,task.button||'Gunakan');
 if(accepted||!task.confirm)yield* caused(task.id,task.run(),'Respons',task.text)
 }
}
function optional(id,text,run,extra={}){return {id,text,confirm:true,run,...extra}}
function* chooseAmount(c,n){
 if(c.d>1&&n>1)n=yield* ask('Daughter of the Nimrodel','Berapa luka '+c.name+' yang ingin dipulihkan?',[opt('2 luka',2),opt('1 luka',1)]);
 heal(c,n)
}
function* supportShadow(e,s){
 if(!s)return;
 for(let a of gear().filter(x=>x.i===34&&!x.t)){
 if(yield* yes(a.name,'Intip bayangan baru milik '+e.name+' tanpa membukanya?','Intip')){
 applyEffect(34,()=>a.t=true);yield* ask(s.name,s.shadow_summary||'Kartu bayangan '+s.name+' tidak memiliki efek bayangan.',[opt('Lanjut',true)]);break
 }
 }
}


function rand(){S.seed=(Math.imul(1664525,S.seed)+1013904223)>>>0;return S.seed/4294967296}
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function card(i){return {...C[i],i,u:++S.uid,r:0,d:0,p:0,a:[],t:false,b:{},sh:[],time:C[i]?.time_x||0,captured:[]}}
function pull(a,c){let i=a.indexOf(c);if(i>=0)return a.splice(i,1)[0]}
const sum=(a,f)=>a.reduce((n,c)=>n+f(c),0),by=i=>c=>c.i===i,
heroes=()=>S.team.filter(c=>c.type==='Hero'), allies=()=>S.team.filter(c=>c.type!=='Hero'),
ready=()=>S.team.filter(c=>!c.t), tired=()=>S.team.filter(c=>c.t),questers=()=>S.team.filter(c=>c.q),
field=()=>[...S.stage,...S.fight,...(S.loc?[S.loc]:[])],
enemies=()=>field().filter(c=>c.type==='Enemy'),locations=()=>field().filter(c=>c.type==='Location'),
board=()=>S?S.team.concat(field()):[],gear=()=>board().flatMap(c=>c.a),has=(c,i)=>c.a.some(by(i)),
stageNum=()=>S?(C[S.q]?.stage_num||{118:1,119:2,120:3,121:3,122:1,123:2,124:3,125:1,126:2,127:3,139:1,140:2,141:3,142:1,143:2,144:3,145:4,605:1,606:2,607:3,626:1,627:2,628:3,645:1,646:2,664:1,665:2,666:3,667:4,689:1,690:2,691:3,714:1,715:2,716:3,717:3,718:3,719:3,720:4}[S.q]||1):1,
playerCount=()=>S?.players?Math.max(1,S.players.filter(pl=>!pl.out).length):1,
isSaga=(sc=S?.sc)=>sc>=14&&sc<=19,
ringBearer=()=>S?.team?.find(h=>h.ringBearer||(h.traits||[]).includes('Ring-bearer')||h.i===578||h.i===579)||null,
oneRing=()=>S?gear().find(by(743))||null:null,
ringExhausted=()=>!!oneRing()?.t,
hobbitHeroCount=(p=null)=>!S?0:heroes().filter(h=>(S.players&&p!=null?h.ctrl===p:true)&&trait(h,'Hobbit')).length,
gandalfTopCard=(p=null)=>{
 if(!S||S.setting)return null;
 let deck=S.players?(p!=null?S.players[p]?.deck:null):S.deck;
 if(!deck?.length)return null;
 let g=heroes().find(h=>h.i===584&&(S.players?h.ctrl===p:true));
 return g&&!g.b?.gandalfTopUsed?deck[0]:null
},
toughnessOf=c=>(!c||c.lostKeywords)?0:(c.toughness||0),
archeryOf=c=>{
 if(!c||c.lostKeywords)return 0;
 if(c.i===731)return S?.stage?.includes(c)?2:0;
 if(c.archery==='X')return playerCount();
 return typeof c.archery==='number'?c.archery:0
},
totalArchery=()=>!S?0:sum(field(),archeryOf)+(S.roundArcheryBonus||0),
questCardsInPlay=()=>1+(S?.stage?S.stage.filter(isSideQuest).length:0),
sorceryCount=()=>!S?0:board().concat(gear()).filter(x=>trait(x,'Sorcery')||[552,553,554].includes(x.i)||x.asSorcery).length+(S.questGear?.length||0),
isNight=()=>!!S?.isNight,
clueCount=()=>S?gear().filter(a=>a.clue).length:0,
activeBattle=()=>!!(S?.currentQuest?S.currentQuest.battle:C[S?.q]?.battle)||S?.loc?.i===519,
trait=(c,t)=>(c.traits||[]).includes(t)||(t==='Gondor'&&(has(c,19)||has(c,768)))||(t==='Outlands'&&has(c,824))||(t==='Rohan'&&c.i===276&&!!S?.team?.some(by(274)))||((t==='Noldor'||t==='Silvan')&&has(c,371))||(t==='Ranger'&&has(c,640))||(t==='Healer'&&has(c,641))||(t==='Warrior'&&has(c,642))||(t==='Noble'&&has(c,643)),
binOf=(p=null)=>!S?[]:S.players?(S.players[p??S.first]?.bin||[]):(S.bin||[]),
topDiscardType=(p=null)=>binOf(p).at(-1)?.type||null,
discardCount=(id,p=null)=>binOf(p).filter(by(id)).length,
ctrlHeroCount=(p=null)=>!S?0:heroes().filter(h=>S.players&&p!=null?h.ctrl===p:true).length,
ctrlCharCount=(p=null)=>!S?0:S.team.filter(h=>S.players&&p!=null?h.ctrl===p:true).length,
outlandsFourSpheres=(p=null)=>{
 if(!S)return false;
 let sph=new Set();
 for(let al of allies())if((S.players&&p!=null?al.ctrl===p:true)&&al.type==='Ally'&&trait(al,'Outlands'))for(let s of ['Leadership','Tactics','Spirit','Lore'])if(al.sphere===s)sph.add(s);
 return sph.size>=4
},
threatOf=p=>{
 let raw=S?.players?(S.players[p]?.threat||0):(S?.threat||0);
 let v20=S?.players?(S.players[p]?.b?.vanish20||S.players[p]?.vanish20):S?.vanish20;
 return v20&&raw>20?20:raw
},
engagedCount=p=>!S?0:S.players?S.fight.filter(e=>e.ctrl===p).length:S.fight.length,
isSideQuest=c=>c&&(c.type==='Player Side Quest'||c.type==='Encounter Side Quest'),
canHaveRestricted=c=>![326,327,359,585].includes(c.i),
match=(c,s,payCard=null)=>!(c.i===755&&payCard?.type==='Ally')&&(s==='Neutral'||c.sphere===s||(c.i===584&&payCard&&payCard===gandalfTopCard(c.ctrl)&&['Leadership','Tactics','Spirit','Lore'].includes(s))||(s==='Spirit'&&c.i===0&&has(c,20))||(s==='Leadership'&&has(c,823))||(s==='Lore'&&has(c,182))||(s==='Tactics'&&has(c,183))||(s==='Spirit'&&has(c,184))||(s==='Leadership'&&has(c,185))||(s==='Lore'&&has(c,231))||(s==='Spirit'&&has(c,244))||(s==='Tactics'&&c.i===302&&engagedCount(c.ctrl)>=1)||(c.b?.sphere===s)||(c.i===245&&payCard?.type==='Ally'&&['Spirit','Leadership','Tactics'].includes(s))||(payCard?.i===294&&trait(c,'Rohan')&&s==='Spirit')),
sources=c=>heroes().filter(h=>match(h,c.sphere,c)),money=c=>sum(sources(c),h=>h.r),
singleHeroPool=(c,p=null)=>{let need=effectiveCost(c,p);return (S?.players&&p!=null?heroes().filter(h=>h.ctrl===p&&match(h,c.sphere,c)):sources(c)).filter(h=>h.r>=need)},
sphereHeroes=(sp,p=null)=>heroes().filter(h=>(p!=null&&S?.players?h.ctrl===p:true)&&h.r>0&&match(h,sp)),
canSpendSphere=(sp,n=1,p=null)=>sum(sphereHeroes(sp,p),h=>h.r)>=n,
spendSphere=(sp,n=1,p=null)=>{let left=n;for(let h of sphereHeroes(sp,p)){let k=Math.min(left,h.r);if(k){if(S?.players)h.r-=k;else change(h,-k);left-=k}if(!left)break}},
count=(c,i)=>c.a.filter(by(i)).length,canEnter=c=>!c.unique||![...board(),...gear()].some(k=>(k.source?.name||k.name)===(c.source?.name||c.name)),
restricted=c=>[20,53,54,55,56,115,116,117,167,590,599,683,685,686,766,784,800,815].includes(c.i)||!!c.restricted,
restrictedSlots=c=>sum(c.a,a=>a.i===784?2:restricted(a)?1:0),
ranged=k=>[4,16,44,131,323,329,758,759,778].includes(k.i)||!!k.ranged||(k.i===780&&topDiscardType(k.ctrl)==='Ally'),
sentinel=k=>[0,43,305,311,323,327,763,777].includes(k.i)||!!k.sentinel||!!k.b?.sentinel||(k.i===765&&topDiscardType(k.ctrl)==='Attachment')||(k.i===279&&!!S&&heroes().some(h=>trait(h,'Gondor'))),
objective=c=>c.i>=115&&c.i<=117, permanent=c=>[133,137,182,183,184,185,621,640,641,642,643,647,721,743].includes(c.i)||!!c.permanent,
isTrap=c=>c.i===269||c.i===270||c.i===812,
noAttach=c=>[109,157,165,168,585,669,694,695,722].includes(c.i)||!!c.no_attach||!!c.immune_player,
isIndestructible=c=>!!(!c.lostKeywords&&c.indestructible&&!((c.i===515||c.i===407)&&S?.q===394&&S.progress>=15)),
immuneDamage=c=>(c.i===794&&c.q&&topDiscardType(c.ctrl)==='Event')||(c.i===165&&!(S.q===145&&S.progress>=8))||(c.i===460&&!(S.q===384&&S.progress>=5))||((c.i===515||c.i===407)&&S.q===393)||(c.type==='Enemy'&&S.stage.includes(c)&&S.stage.some(by(409)))||(c.type==='Enemy'&&S.loc?.i===632)||(has(c,746)&&!S.inCombatAttack),
cancelBlocked=()=>S.loc?.i===148||(S.sc===8&&isNight()),
skipEngagementChecks=()=>S.q===123||S.q===377||S.q===714||(S.sc===8&&!isNight())||!!S.loc?.safe||S.loc?.i===632,
encCost=(e,p=null)=>(S.q===143||(S.q===715&&S.zeroEngRound))?0:Math.max(0,(e.engagement_cost||0)+(S.team?sum(heroes().filter(by(583)),h=>hobbitHeroCount(h.ctrl)):0)+(S.stage.some(by(515))&&e.i!==515?10:0)-(S.stage.some(by(407))&&e.i!==407?10:0)-(e.i===463?(S.players&&p!=null?S.team.filter(x=>x.ctrl===p&&x.d>0).length:S.team.filter(x=>x.d>0).length):0)-(e.i===634&&ringExhausted()?10:0)-(e.i===744&&ringExhausted()?30:0)-10*count(e,750)-(e.i===670&&S.stage?5*S.stage.filter(x=>x.type==='Enemy'&&x!==e).length:0)+(S.loc?.i===676&&S.stage?.includes(e)?5:0)+(e.wargEngDelta||0)+(S.roundEngDelta||0)),
isHigherEng=(e,p=null)=>!!e&&e.type==='Enemy'&&encCost(e,p)>threatOf(p),
locGoal=l=>(l.quest_points||0)+count(l,597)+(S?.stage?.includes(l)&&l.i===748?4:0)+(S?.stage?.includes(l)&&S?.stage?.some(by(507))?2:0),
noStageProg=l=>(S.stage.includes(l)&&(l.i===166||l.i===175))||(l.i===528&&enemies().some(by(527)))||(l.i===674&&!!S.capturedRingBearer),
webCount=h=>count(h,79)+count(h,156),
cardCostVal=c=>typeof c?.cost==='number'?c.cost:0,
caveTorch=()=>gear().find(by(167))||null,
dainReady=()=>!!S?.team?.some(h=>h.i===190&&!h.t),
boromirActive=()=>!!S?.team?.some(h=>h.i===246&&h.r>0),
visionaryActive=()=>!!S&&gear().some(a=>a.i===261&&(board().find(h=>h.a.includes(a))?.r||0)>0),
noExhaustQuest=(c,p=null)=>c.i===809||(has(c,825)&&ctrlHeroCount(p??c.ctrl)<=2)||(c.i===249&&threatOf(p??c.ctrl)>=40)||(c.i===303&&engagedCount(p??c.ctrl)>=1)||!!c.noExhaustQuest||(c.type==='Ally'&&c.enteredRound===S?.round&&!!S?.team?.some(h=>h.i===219&&(S.players?h.ctrl===(p??c.ctrl):true)))||(c.type==='Hero'&&!!S?.loc&&has(S.loc,273)),
noExhaustCombat=c=>!!c.b?.noExhaustCombat||(c.type==='Hero'&&!!S?.loc&&has(S.loc,273)),
sharesVictoryTrait=(target,type)=>!!S?.victory?.some(v=>v.type===type&&(v.traits||[]).some(tr=>trait(target,tr))),
effectiveCost=(c,p=null,target=null)=>{
 let base=(c.cost==='X'?0:(c.cost||0))+(S?.stage?.some(by(499))&&!S?.loc?.safe?1:0);
 if(S?.questGear?.some(by(458))){
  let bin=S.players&&p!=null?(S.players[p]?.bin||[]):(S.bin||[]);
  if(bin.some(x=>x.name===c.name))base+=1;
 }
 if(c.i===251)base=Math.max(0,5-(S?allies().filter(x=>trait(x,'Gondor')).length:0));
 if(c.i===264&&threatOf(p)<40)base=Math.max(0,base-4);
 if(c.i===279&&S&&heroes().some(h=>trait(h,'Rohan')))base=Math.max(0,base-1);
 if(c.i===375&&S)base=Math.max(0,base-S.victory.filter(v=>!v.victory_points).length);
 if(c.i===585&&S?.team?.some(x=>(S.players&&p!=null?x.ctrl===p:true)&&(x.i===580||x.name==='Sam Gamgee')))base=Math.max(0,base-2);
 if(c.i===598&&S)base=Math.max(0,base-heroes().filter(h=>(S.players&&p!=null?h.ctrl===p:true)&&(trait(h,'Hobbit')||trait(h,'Ranger'))).length);
 if(c.i===795&&S?.team?.some(x=>(S.players&&p!=null?x.ctrl===p:true)&&(x.i===578||x.i===579||(x.source?.name||x.name)==='Frodo Baggins')))base=Math.max(0,base-2);
 let disc=S?.players?(S.players[p]?.silvanDisc||0):(S?.silvanDisc||0);
 if(c.type==='Ally'&&trait(c,'Silvan')&&disc)base=Math.max(1,base-disc);
 let nolDisc=S?.players?(S.players[p]?.noldorDisc||0):(S?.noldorDisc||0);
 if(c.type==='Ally'&&trait(c,'Noldor')&&nolDisc)base=Math.max(1,base-nolDisc);
 let tacDisc=S?.players?(S.players[p]?.tacticsDisc||0):(S?.tacticsDisc||0);
 if(c.sphere==='Tactics'&&tacDisc)base=Math.max(0,base-tacDisc);
 let dunDisc=S?.players?(S.players[p]?.dunedainDisc||0):(S?.dunedainDisc||0);
 if(c.type==='Ally'&&trait(c,'Dúnedain')&&dunDisc)base=Math.max(0,base-dunDisc);
 let valDisc=S?.players?(S.players[p]?.valourDisc||0):(S?.valourDisc||0);
 if(c.type==='Event'&&c.valour&&valDisc)base=Math.max(0,base-valDisc);
 if(c.type==='Attachment'&&(trait(c,'Weapon')||trait(c,'Armor'))){
  let hasBere=target?target.i===266:(S?.players?S.team.some(h=>h.i===266&&h.ctrl===p):!!S?.team?.some(by(266)));
  if(hasBere)base=Math.max(0,base-2);
 }
 return base
},
elfhelmBonus=(c,sp)=>S&&c.type==='Hero'&&S.team?.some(by(754))&&match(c,sp)&&c.a.some(a=>trait(a,'Mount'))?1:0,
troopAura=c=>S&&c.type==='Enemy'&&c.i!==157&&trait(c,'Goblin')&&S.fight.includes(c)&&S.fight.some(g=>g.i===157&&(S.players?g.ctrl===c.ctrl:true))?1:0,
spiderBonus=c=>S&&c.i===146&&S.fight.includes(c)?(S.players?S.team.filter(h=>h.ctrl===c.ctrl&&h.t).length:tired().length):0,
orcAmbushBonus=c=>S&&c.type==='Enemy'&&trait(c,'Orc')&&S.stage.some(by(438))&&!S.loc?.safe?1:0,
broochBonus=c=>S&&c.type==='Ally'&&heroes().some(h=>has(h,561)&&(S.players?h.ctrl===c.ctrl:true)&&(h.traits||[]).some(tr=>trait(c,tr)))?1:0,
hp=c=>(c.hit_points||0)+count(c,54)*4+count(c,546)*2+count(c,551)+count(c,564)*2+count(c,575)*2+count(c,641)*2+count(c,684)+2*count(c,784)+2*count(c,785)+(S&&trait(c,'Hobbit')&&(c.type==='Hero'||c.type==='Ally')&&S.team?.some(by(585))?1:0),life=c=>hp(c)-c.d,
wp=c=>{
 if(has(c,537)||has(c,639)||c.zeroStatsRound||c.lustZeroW)return 0;
 let base=c.i===398?questCardsInPlay():(c.willpower||0),
  mod=2*count(c,20)+count(c,69)-count(c,34)+count(c,289)+count(c,540)+count(c,547)+count(c,551)+count(c,570)+count(c,405)+count(c,643)+count(c,683)+count(c,686)+count(c,800)+elfhelmBonus(c,'Spirit')+(c.i===794&&topDiscardType(c.ctrl)==='Event'?1:0)+(has(c,825)&&ctrlCharCount(c.ctrl)<=5?2:0)-2*count(c,552)+broochBonus(c)+(c.type==='Hero'&&S&&gear().some(by(602))?1:0)+(c.type==='Hero'&&S?.loc?.i===650?1:0)-(S?.team?.includes(c)&&S?.fight?.some(e=>e.i===634&&(S.players?e.ctrl===c.ctrl:true))?1:0)+(S?.q===382&&!isNight()&&c.type==='Hero'?1:0)-(S?.q===379&&c.d>0?1:0)-(S?.q===390&&c.d>0&&!S?.loc?.safe?2:0)-(S?.currentQuest?.i===514&&c.type==='Ally'?2:0)+(trait(c,'Dwarf')&&dainReady()?1:0)+(trait(c,'Gondor')&&visionaryActive()?1:0)+(c.i===278&&c.q?2:0)+(c.i===309&&S?.loc&&sharesVictoryTrait(S.loc,'Location')?2:0)+(c.i===312&&S?heroes().filter(h=>(S.players?h.ctrl===c.ctrl:true)&&h.r>0).length:0)+(c.i===313&&threatOf(c.ctrl)>=40?1:0)+(c.i===345?engagedCount(c.ctrl):0)+(has(c,348)&&engagedCount(c.ctrl)>=1?1:0)+(c.i===355&&c.q&&S?.currentQuest?2:0)+(c.roundW||0)+(c.b.w||0)+(c.support||0);
 let val=Math.max(0,base+mod);
 if(has(c,348)&&engagedCount(c.ctrl)>=1)val=Math.max(base+1,val);
 return val
},
atk=(c,e)=>{
 if(S?.team?.includes(c)&&(has(c,639)||c.zeroStatsRound))return 0;
 return Math.max(0,(c.i===398?questCardsInPlay():c.i===475?(S?board().filter(x=>(x.captured?.length||0)>0).length+((S.questCaptured?.length||0)>0?1:0):0):c.attack==='X'?stageNum():(c.attack||0))+(c.i===3?c.d:0)+(c.i===81?2*c.r:0)+(c.i===581?hobbitHeroCount(c.ctrl):0)+count(c,590)*(e&&isHigherEng(e,c.ctrl)?2:1)+count(c,642)+count(c,683)+2*count(c,685)+count(c,686)+count(c,746)+elfhelmBonus(c,'Tactics')+(c.i===780&&topDiscardType(c.ctrl)==='Ally'?2:0)+(c.i===782?discardCount(782,c.ctrl):0)+count(c,784)-2*count(c,812)+count(c,815)*(e&&e.a?.length>0?2:1)+(c.type==='Hero'&&S?.loc?.i===650?1:0)+(c.type==='Enemy'&&trait(c,'Spy')&&S?.stage?S.stage.filter(by(631)).length:0)-(c.type==='Enemy'&&S?.loc?.i===704?1:0)+(c.i===724&&e&&((e.hit_points||0)<=2)?2:0)+count(c,55)*(trait(c,'Dwarf')?2:1)+(e&&trait(e,'Orc')?count(c,53):0)+(c.i===8&&e&&S?.stage?.includes(e)?1:0)+(trait(c,'Dwarf')&&dainReady()?1:0)+(c.type==='Ally'&&trait(c,'Gondor')&&boromirActive()?1:0)+(c.i===249&&threatOf(c.ctrl)>=40?2:0)+(c.i===267&&S?.stage?S.stage.filter(x=>x.type==='Enemy').length:0)+count(c,241)*(e&&(S?.stage?.includes(e)||(S?.players&&e.ctrl!==c.ctrl))?2:1)+count(c,260)*(threatOf(c.ctrl)>=40?2:1)+count(c,287)*(c.i===274?2:1)+(has(c,290)?restrictedSlots(c):0)+count(c,298)*(e&&S?.stage?.includes(e)?2:1)+(c.i===313&&threatOf(c.ctrl)>=40?1:0)+count(c,317)+(c.i===329?engagedCount(c.ctrl):0)+count(c,548)+2*count(c,575)-2*count(c,553)+(count(c,569)?(e&&trait(e,'Undead')?2:1):0)+(e&&trait(e,'Undead')?count(c,404):0)+(e&&sharesVictoryTrait(e,'Enemy')?count(c,565):0)+orcAmbushBonus(c)+(c.i===465&&isNight()?2:0)+(c.type==='Enemy'&&trait(c,'Orc')&&S?.loc?.i===472?2:0)+(c.i===488&&S?.fight?.includes(c)?(S.players?S.team.filter(x=>x.ctrl===c.ctrl&&x.d>0).length:S.team.filter(x=>x.d>0).length):0)+(c.i===491&&c.d>=3?2:0)+(c.i===527?sorceryCount():0)+(c.i===408&&S?.stage?S.stage.filter(by(534)).length:0)+troopAura(c)+spiderBonus(c)+(c.roundX||0)+(c.b.x||0)+(c.rush||0)+(c.support||0))
},
def=c=>{
 if(S?.team?.includes(c)&&(has(c,639)||c.zeroStatsRound))return 0;
 return Math.max(0,(c.i===166?risk(c):c.i===398?questCardsInPlay():c.defense==='X'?stageNum():(c.defense||0))+(count(c,587)&&S?.attacking&&isHigherEng(S.attacking,c.ctrl)?2*count(c,587):0)+(c.i===588&&S?.attacking&&isHigherEng(S.attacking,c.ctrl)?2:0)+count(c,640)+count(c,683)+count(c,684)+count(c,686)+elfhelmBonus(c,'Leadership')+(c.i===765&&topDiscardType(c.ctrl)==='Attachment'?2:0)+(c.i===782?discardCount(782,c.ctrl):0)+count(c,784)-2*count(c,812)+(c.type==='Hero'&&S?.loc?.i===650?1:0)+(c.type==='Enemy'&&S?.q===714?2:0)+count(c,258)*(trait(c,'Gondor')?2:1)+(c.type==='Enemy'&&S?.fight?.includes(c)&&S?.team?.some(h=>h.i===304&&(S.players?h.ctrl===c.ctrl:true))?-1:0)+(c.i===309&&S?.attacking&&sharesVictoryTrait(S.attacking,'Enemy')?2:0)+(c.i===311?engagedCount(c.ctrl):0)+(c.i===313&&threatOf(c.ctrl)>=40?1:0)+count(c,549)-2*count(c,554)+(count(c,571)?(S?.attacking&&trait(S.attacking,'Undead')?2:1):0)+(S?.attacking&&trait(S.attacking,'Undead')?count(c,406):0)+(S?.attacking&&sharesVictoryTrait(S.attacking,'Enemy')?count(c,565):0)+orcAmbushBonus(c)+(c.i===491&&c.d>=3?2:0)+(c.i===408&&S?.stage?S.stage.filter(by(534)).length:0)-(S?.furiousDefDrop&&S?.team?.includes(c)?2:0)+troopAura(c)+(c.roundF||0)+(c.b.f||0)+(c.support||0))
},
risk=c=>c.b.zero?0:Math.max(0,(c.i===149&&S?.stage?S.stage.filter(x=>x.type==='Location').length:c.i===440?questCardsInPlay():c.i===478?(c.captured?.length||0):[648,698,723,728].includes(c.i)?playerCount():c.threat==='X'?stageNum():(c.threat||0))+(c.i===702&&S?locations().filter(by(702)).length:0)+(c.type==='Enemy'&&trait(c,'Spy')&&S?.stage?S.stage.filter(by(631)).length:0)-(c.type==='Enemy'&&S?.victory?.some(by(630))?1:0)-(c.type==='Enemy'&&S?.loc?.i===675?1:0)+(c.type==='Location'&&trait(c,'Dark')&&S?.stage?S.stage.filter(by(172)).length:0)+((c.i===419||c.i===430)?(c.r||0):0)+(c.i===439&&S?.currentQuest?2:0)+orcAmbushBonus(c)+(c.i===468&&isNight()?2:0)+(c.type==='Location'&&S?.currentQuest?.i===513?1:0)+(c.i===516?(c.sh?.length||0):0)+(c.i===535?enemies().filter(by(408)).length:0)-count(c,70)-count(c,269)*2-count(c,334)+(c.b.r||0)),
danger=()=>sum(S.stage,risk)+S.bonus,will=()=>activeBattle()?sum(questers(),h=>atk(h)):sum(questers(),h=>h.b?.grappleQuest?atk(h):wp(h)),
victory=()=>sum(S.victory,c=>c.victory_points||0),
score=()=>S.threat+sum(S.dead,c=>c.threat_cost)+sum(heroes(),c=>c.d)+10*(S.round-1)-victory(),
goal=()=>S.q===143?4*enemies().length:(S.q===144||[378,385,386,391,396,397,607,628,664,667,715,716,717,718,719].includes(S.q))?999:S.q===392?Math.max(5,30-5*clueCount()):S.q===646?15+(enemies().some(e=>trait(e,'Nazgûl'))?15:0):(C[S.q].quest_points||0)+(S?.questExtraQP||0)+(S?.stage?.some(by(507))?2:0),held=()=>gear().filter(objective).length;

function removeOneSorcery(){
 if(S.questGear?.length){let s=S.questGear.pop();return s}
 for(let h of board()){let a=h.a.find(x=>trait(x,'Sorcery')||[552,553,554].includes(x.i)||x.asSorcery);if(a){pull(h.a,a);return a}}
 return null
}
function captureCardsTo(dest,n,p=null){
 dest.captured??=[];
 for(let k=0;k<n;k++){
  let src=S.players?(p!=null?S.players[p]?.captured:S.players.find(pl=>pl.captured?.length)?.captured):S.captured;
  if(!src||!src.length)break;
  dest.captured.push(src.shift());
 }
}
function reanimateCardSolo(srcCard){
 if(!srcCard)return null;
 let r=card(408);r.backing=srcCard;r.eng=true;S.fight.push(r);
 note('Reanimated Dead (2/2/2/2) bangkit menghadapimu!');return r
}
function rescueCapturedSolo(list,freePlay=false){
 if(!list?.length)return;
 let rescuedAny=false;
 while(list.length){
  let x=list.shift();clean(x);rescuedAny=true;
  if(x.type==='Hero'){
   S.team.push(x);note('Pahlawan '+x.name+' berhasil dibebaskan dari penjara Mount Gram!');
   for(let [bid,hid] of (S.setAsidePermBoons||[]))if(hid===x.i)x.a.push(card(bid));
  }else if(freePlay&&(x.type==='Ally')&&canEnter(x)){
   S.team.push(x);note(x.name+' dibebaskan dan langsung bergabung!');
  }else{
   S.hand.push(x);note(x.name+' berhasil diselamatkan ke tanganmu!');
  }
 }
 if(rescuedAny){
  let g=S.stage.find(by(471));
  if(g){pull(S.stage,g);S.fight.push(g);g.eng=true;note('Jailor Gornákh menyadari pelarian dan langsung menghadapimu!')}
 }
}
function flipThaurdirBoard(){
 let cap=S.stage.find(by(515)),champ=S.stage.find(by(407));
 if(cap){
  let ch=card(407);ch.d=cap.d;ch.sh=[...cap.sh];ch.a=[...cap.a];
  S.stage[S.stage.indexOf(cap)]=ch;
  ch.d=Math.max(0,ch.d-3);
  return ch
 }
 if(champ){
  let cp=card(515);cp.d=champ.d;cp.sh=[...champ.sh];cp.a=[...champ.a];
  S.stage[S.stage.indexOf(champ)]=cp;
  for(let e of enemies())deal(e);
  return cp
 }
 return null
}
function modify(c,key,n,i){
 c.b[key]=(c.b[key]||0)+n;let sources=c.b.sources??={},group=sources[key]??={};group[C[i].name]=(group[C[i].name]||0)+n
}
function note(msg){S.log.push({msg,r:S.round,p:S.phase})}
function fx(kind,c,n,target){
 if(kind==='draw')cue('draw');else if(['play','heal','shadow','progress','reveal'].includes(kind))cue(kind,c,n);
 else if(kind==='hurt')cue(n?'hurt':'engage',c,n);
 else if(kind==='quest')cue('quest',C[S.q]);
 S.fx.push({kind,u:c?.u,c,n,target:target?.u})}
function finish(win,msg){traceChanges();S.end={win,msg};note(msg);throw S.end}
function threat(n){
 if(n<0&&S.stage?.some(by(412))){note('Outlying Homestead mencegah penurunan ancaman!');return}
 S.threat=Math.max(0,S.threat+n);
 if(n){note('Ancaman '+(n>0?'+':'')+n+' → '+S.threat);fx('threat',null,n);
  if(n>0)for(let sam of S.team.filter(by(795)))sam.threatRaisedRound=true;
  if(n<0)for(let h of heroes())if(has(h,564)&&h.d>0)heal(h,1)
 }
 if(S.threat>=50){
  if(S.favorValar){S.bin.push(S.favorValar);S.favorValar=null;S.threat=45;note('Favor of the Valar mencegah kekalahan! Ancaman diatur ke 45.');return}
  finish(false,'Ancaman mencapai 50.')
 }
}
function change(c,n,fromEffect=false){
 c.r+=n;fx('gold',c,n);
 if(fromEffect&&n>0&&c.type==='Hero'&&c.t){
  let hm=c.a.find(a=>a.i===259&&!a.t);
  if(hm){hm.t=true;untap(c);note('Heir of Mardil menyiapkan '+c.name+' setelah menerima bekal!')}
 }
}
function untap(c){
 let was=c.t;c.t=false;fx('ready',c);
 if(was&&c.i===359){let ent=S.team.find(x=>trait(x,'Ent')&&x.d>0);if(ent)heal(ent,1)}
}
function* discardFromHand(c){
 if(!c||!S.hand.includes(c))return;
 S.bin.push(pull(S.hand,c));
 let harp=gear().find(a=>a.i===347&&!a.t);
 if(harp&&S.bin.includes(c)&&(yield* yes(harp.name,'Lelahkan Silver Harp untuk mengembalikan '+c.name+' ke tangan?','Kembalikan'))){
  harp.t=true;S.hand.push(pull(S.bin,c));note('Silver Harp mengembalikan '+c.name+' ke tangan!')
 }
 let galdor=S.team.find(x=>x.i===357&&!x.used);
 if(galdor&&S.deck.length&&S.loc?.i!==86){galdor.used=true;draw(1);note('Galdor of the Havens (Respons) · Tarik 1 kartu!')}
}
function heal(c,n,byEffect=true){
 if(has(c,647)||(byEffect&&(S?.stage?.some(by(447))||has(c,554))))return;
 let k=Math.min(n,c.d);
 if(k){
  c.d-=k;traceChanges();if(c.i===3)explain('Gimli','Berkelanjutan',['Serangan '+(atk(c)+k)+' → '+atk(c)+' setelah '+k+' luka pulih.'],C[3].effect_summary,3);fx('heal',c,k);note(c.name+' pulih '+k+' nyawa.');
  if(byEffect&&c.d>0&&S.team.some(by(245))){c.d--;fx('heal',c,1);note('Elrond (Respons) · '+c.name+' pulih +1 nyawa tambahan!')}
 }
}
function* millCard(c){
 if(!c)return;
 S.bin.push(c);note('Membuang dari dek · '+c.name+'.');
 for(let fs of S.stage.filter(by(430)))fs.r=(fs.r||0)+1;
 if((S.sc===7)&&!S.deck.length)finish(false,'Dek pemain habis di Deadmen’s Dike.');
 if((c.i===196||c.i===821)&&canEnter(c)&&(yield* yes(c.name,'Ered Luin Miner terbuang dari dek! Masukkan langsung ke permainan?','Masukkan'))){yield* enter(c,S.bin);return}
 if(c.i===207&&heroes().length&&(yield* yes(c.name,'Hidden Cache terbuang dari dek! Tambahkan 2 bekal ke 1 pahlawan?','+2 Bekal'))){
  let h=heroes().length===1?heroes()[0]:yield* pick(c.name,'Pilih pahlawan penerima +2 bekal.',heroes());
  if(h)change(h,2,true);
 }
 let pipe=gear().find(a=>a.i===216&&!a.t);
 if(pipe&&S.bin.includes(c)&&(yield* yes(pipe.name,'Lelahkan Dwarf Pipe untuk menaruh '+c.name+' ke bawah dek?','Taruh ke bawah'))){
  pipe.t=true;S.deck.push(pull(S.bin,c));note('Dwarf Pipe menaruh '+c.name+' ke bawah dek.')
 }
}
function draw(n){
 if(S.loc?.i===86){explain(C[86].name,'Berkelanjutan',['Tarikan '+n+' kartu diblokir.'],C[86].effect_summary,86);note('Enchanted Stream menghalangi penarikan kartu.');return}
 if(S.iron.length&&n>0){S.ed.push(S.iron.pop());explain(C[112].name,'Wajib',['Tarikan '+n+' kartu dibatalkan. Belenggu dibuang.'],C[112].effect_summary,112);note('Iron Shackles membatalkan tarikan '+n+' kartu.');return}
 while(n--&&S.deck.length){
 let c=S.deck.shift();S.hand.push(c);fx('draw',c);note('Menarik '+c.name+'.')
 }}
function opt(label,v,c,sub){return {label,v,c,sub}}
function pickCards(list,sub){return list.map(c=>opt(c.name,c,c,sub?.(c)))}
function* ask(title,desc,opts,mode='list',extra={}){
 if(!opts.length)return null;
 traceChanges();
 const k=yield {title,desc,opts,mode,...extra};
 if(S.tracing)S.batch++;
 if(!opts[k])throw Error('Pilihan tidak tersedia di '+title+' #'+k);
 return opts[k].v
}
function mendorRisk(c,text){
 return c?.i===131&&S?.sc<2&&/kembali|buang|lepas|korban|meninggal/i.test(text||'')?'⚠ PERINGATAN: Mengeluarkan Mendor = Kampanye KALAH!':''
}
function* pick(title,desc,list,skip=false,sub){
 if(!list.length)return null;
 const info=c=>{let w=mendorRisk(c,title+' '+desc),s=sub?.(c)||'';return w?(s?w+' · '+s:w):s};
 return yield* ask(title,desc,[...pickCards(list,info),...(skip?[opt('Lewati',null)]:[])],'target')
}
function* yes(title,desc,btn='Gunakan'){return yield* ask(title,desc,[opt(btn,true),opt('Lewati',false)])}
function* pay(...v){let [c,k,j]=v;return yield* caused(c.i,do_pay(...v),'Biaya','Bayar '+(k??c.cost)+' bekal dari pahlawan yang memiliki ikon sesuai.')}
function* do_pay(c,n=c.cost){
 S.lastSinglePayer=null;
 if(n===0)return;
 if(c.i===764){
  let sp=singleHeroPool(c);
  let h=sp.length===1?sp[0]:yield* pick(c.name,'Knight of the White Tower wajib dibayar penuh dari satu pahlawan.',sp);
  if(h){change(h,-n);S.lastSinglePayer=h}
  return
 }
 let pool=sources(c).filter(h=>h.r).sort((a,b)=>Number(b.i===0)-Number(a.i===0));
 if(c.i===50){pool.forEach(h=>change(h,-1));return}
 let left=n,plan=pool.map(()=>0);
 for(let i=pool.length-1;i>=0;i--){plan[i]=Math.min(left,pool[i].r);left-=plan[i]}
 if(pool.length>1&&money(c)>n){
 let o=yield* ask('Bayar '+n+' bekal',c.name+' · '+c.sphere+(pool.some(by(0))?'. Bekal Aragorn dipakai terakhir.':'. Pilih sumber pembayaran.'),[opt('Bayar otomatis',0),opt('Atur sendiri',1)],'pay',{pool,plan});
 if(o){plan.fill(0);for(let j=0;j<n;j++){
 let a=pool.filter((h,i)=>h.r>plan[i]);let h=a.length===1?a[0]:yield* pick('Pilih sumber bekal','Sisa biaya '+(n-j)+' untuk '+c.name+'.',a,false,h=>'Tersedia '+(h.r-plan[pool.indexOf(h)]));plan[pool.indexOf(h)]++}}
 }
 let payers=[];
 pool.forEach((h,i)=>{if(plan[i]){change(h,-plan[i]);payers.push(h)}});
 if(payers.length===1)S.lastSinglePayer=payers[0];
}
function* response(i,desc){
 let c=S.hand.find(by(i));if(!c||!sources(c).length||money(c)<c.cost)return false;
 if(!(yield* yes(c.name,desc,'Gunakan · '+c.cost)))return false;
 yield* pay(c);applyEffect(i,()=>{pull(S.hand,c);S.bin.push(c);note('Respons '+c.name);fx('play',c)},'Respons',desc);return true
}
function clean(c){Object.assign(c,{t:false,d:0,p:0,q:false,r:0,rush:0,b:{},temp:false,musterTemp:false,lothTemp:false,noExhaustQuest:false,roundW:0,roundX:0,roundF:0,support:0,boost:false,sh:[],eng:false,done:false,hit:false,used:false,guard:null,zeroStatsRound:false,lustZeroW:false,wargEngDelta:0})}
function* detach(...v){let [c,k,j]=v;return yield* caused(c.i,do_detach(...v),'Dilepas','Bonus dan batasan perlengkapan ini berakhir.')}
function* do_detach(a){
 if(permanent(a))return;
 if(S.iron.includes(a)){S.ed.push(pull(S.iron,a));note(a.name+' dilepas dari dek.');return}
 let parent=board().find(c=>c.a.includes(a));if(!parent)return;
 pull(parent.a,a);clean(a);note(a.name+' dilepas dari '+parent.name+'.');
 if(objective(a)||a.i===167)S.stage.push(a);else if([79,156,178,181].includes(a.i))S.ed.push(a);else if(!permanent(a))S.bin.push(a);
 if(life(parent)<=0&&S.team.includes(parent))yield* leave(parent)
}
function* attach(...v){let [c,k,j]=v;return yield* caused(k.i,do_attach(...v),'Terpasang',undefined)}
function* do_attach(c,a){
 if(a.i===373)c.type='Hero';
 c.a.push(a);note(c.name+' mendapat '+a.name+'.');fx('ready',c);
 while(restrictedSlots(c)>2)yield* detach(yield* pick('Batas perlengkapan','Pilih satu kartu Restricted untuk dilepas. Maksimal dua slot Restricted per karakter.',c.a.filter(restricted)));
 if(a.i===767&&c.type==='Hero'&&c.d>0)heal(c,1);
 if(c.type==='Hero'&&trait(a,'Signal')){
  for(let rm of gear().filter(x=>x.i===771&&!x.t))if(yield* yes(rm.name,'Lelahkan Rune-master untuk menambahkan 1 bekal ke '+c.name+'?')){rm.t=true;change(c,1,true)}
 }
}
function* leave(c,how='dead'){
 if(!S.team.includes(c))return;
 let hero=c.type==='Hero',dead=how==='dead',troll=dead&&S.trollHit===c,wasEnc=!!c.encounter;
 note(c.name+(dead?' gugur.':' meninggalkan permainan.'));
 if((c.ringBearer||has(c,743))&&!S.ringSetAside)finish(false,'Pembawa Cincin meninggalkan permainan! The One Ring jatuh ke tangan Musuh.');
 if((c.i===398||c.i===399)&&!c.underRescue)finish(false,c.name+' meninggalkan permainan.');
 if(c.i===131&&S.sc<2)finish(false,'Mendor meninggalkan permainan.');
 if(c.i===131&&S.sc>=3)S.mendorRemoved=true;
 if(dead){
  for(const a of gear().filter(by(137)))applyEffect(137,()=>threat(1));
  for(const a of [...gear().filter(by(602))])yield* detach(a);
  for(const a of [...gear().filter(by(742))])threat(2);
  let obg=S.stage.find(by(711));if(obg&&heroes().filter(x=>x!==c).length){pull(S.stage,obg);yield* attach(heroes().find(x=>x!==c),obg)}
  for(let h of heroes().filter(x=>x!==c&&has(x,711))){h.t=true;h.noReadyRound=true}
 }
 let toHand=!hero&&!wasEnc&&(how==='return'||S.rallyValour||(how!=='shuffle'&&(yield* response(321,'Rallying Cry: kembalikan '+c.name+' ke tangan alih-alih ke tumpukan buangan?'))));
 while(c.a.length){let a=c.a.pop();if(a.i===373)c.type='Ally';clean(a);if(objective(a)||a.i===167)S.stage.push(a);else if([79,156,178,181].includes(a.i))S.ed.push(a);else if(!permanent(a))S.bin.push(a)}
 pull(S.team,c);clean(c);
 if(wasEnc){note(c.name+' (Encounter) disingkirkan dari permainan.')}
 else if(hero){S.dead.push(c);if(!heroes().length)finish(false,'Tidak ada pahlawan yang tersisa.')}
 else if(c.i!==131){
 if(toHand)S.hand.push(c);else if(how==='shuffle'){S.deck.push(c);shuffle(S.deck)}else S.bin.push(c)}
 if(!hero&&how==='discard'&&trait(c,'Rohan'))for(let eo of S.team.filter(x=>x.i===310&&x.t)){untap(eo);note('Éothain siap kembali!')}

 if(troll&&S.sc===1&&S.campaign&&!S.scar){S.scar=true;yield* attach(yield* pick('Scarred','Hill Troll menghancurkan karakter. Pilih pahlawan penanggung beban Scarred (Permanen · Wajib: setiap kali karaktermu hancur, ancamanmu naik 1).',heroes()),card(137))}
 if(dead)for(let h of heroes())if(has(h,56)&&(yield* yes('Horn of Gondor',c.name+' gugur. Tambahkan 1 bekal untuk '+h.name+'?')))applyEffect(56,()=>change(h,1,true));
 if(hero&&trait(c,'Dwarf')){
 let k=S.hand.find(by(18));if(k&&canEnter(k)&&(yield* yes(k.name,'Pahlawan Dwarf gugur. Turunkan Brok tanpa biaya.')))yield* enter(k,S.hand)
 }
 // MEC103-106 Leave-play triggers
 if(c.i===256&&heroes().some(h=>trait(h,'Gondor'))){let h=yield* pick(c.name,'Tambahkan 1 bekal ke pahlawan Gondor.',heroes().filter(x=>trait(x,'Gondor')),true);if(h)change(h,1,true)}
 if(c.i===277){S.team.filter(x=>trait(x,'Rohan')&&x.t).forEach(untap);note('Éomund (Respons) · Semua karakter Rohan siap kembali!')}
 if(!hero&&trait(c,'Silvan'))for(let d of S.team.filter(x=>x.i===221&&x.t)){untap(d);note('Defender of the Naith siap kembali!')}
 for(let im of S.team.filter(x=>x.i===247&&x.t&&!x.used)){im.used=true;untap(im);note('Prince Imrahil siap kembali!')}
 for(let eo of S.team.filter(x=>x.i===274&&!x.used)){eo.used=true;eo.roundX=(eo.roundX||0)+2;note('Éomer mendapat +2 Serangan sampai akhir ronde!')}
 for(let h of heroes())for(let hm of h.a.filter(a=>a.i===288&&!a.t))if((c.traits||[]).some(tr=>trait(h,tr))&&(yield* yes(hm.name,'Lelahkan Horn of the Mark untuk menarik 1 kartu?'))){hm.t=true;draw(1)}
 if(c.i!==228)for(let ref of [...S.team.filter(by(228))])yield* leave(ref,'discard');
 while(!hero&&S.loc?.i!==86&&S.deck.length&&(yield* response(25,c.name+' pergi. Tarik dua kartu.')))applyEffect(25,()=>draw(2))
}
function clearShadows(c){S.ed.push(...c.sh);c.sh=[]}
function takeAside(id){let c=(S.aside||[]).find(by(id));if(c)return pull(S.aside,c);return card(id)}
function asideAll(ids){
 for(let id of ids){
  let found=false;
  while(S.enc.some(by(id))){S.aside.push(pull(S.enc,S.enc.find(by(id))));found=true}
  if(!found&&!S.aside.some(by(id)))S.aside.push(card(id));
 }
}
function exhaustOneRingSolo(){
 let r=oneRing();if(!r||r.t)return false;
 r.t=true;note('The One Ring dilelahkan.');
 for(let h of heroes().filter(x=>has(x,687))){threat(1);h.lustZeroW=true;note('Lust for the Ring! Ancaman +1 dan Tekad '+h.name+' menjadi 0 ronde ini.')}
 return true
}
function reduceRingLifeSolo(n,why='Luka Morgul'){
 if(typeof S.ringLife!=='number'||n<=0)return;
 S.ringLife=Math.max(0,S.ringLife-n);
 note(why+' · Nyawa Pembawa Cincin −'+n+' → '+S.ringLife+'/15.');
 if(S.ringLife<=0)finish(false,'Nyawa Pembawa Cincin mencapai 0!')
}
function* exhaustCaveTorch(ct){
 if(!ct||ct.t)return;
 ct.t=true;note('Cave Torch dilelahkan.');fx('ready',ct);
 recycle();let top=S.enc.shift();
 if(top){
 if(top.type==='Enemy'){S.stage.push(top);fx('reveal',top);note('Cave Torch (Wajib) · '+top.name+' adalah musuh → masuk area ancaman!')}
 else{S.ed.push(top);note('Cave Torch (Wajib) · Buang '+top.name+' dari dek pertemuan.')}
 }
}
function* searchEnc(pred,title,desc,withDiscard=true){
 let pool=S.enc.concat(withDiscard?S.ed:[]).filter(pred);
 let uniq=pool.filter((x,idx)=>pool.findIndex(by(x.i))===idx);
 if(!uniq.length)return null;
 let c=uniq.length===1?uniq[0]:yield* pick(title,desc,uniq);
 if(!c)return null;
 pull(S.enc,c);pull(S.ed,c);shuffle(S.enc);return c
}
function* removeField(c){
 let active=S.loc===c,hadMathom=c.type==='Location'&&c.a.filter(by(286)).length,hadProv=c.type==='Location'&&c.a.some(by(316)),hadElfStone=c.type==='Location'&&c.a.some(by(597)),hadVigil=c.type==='Enemy'&&c.a.some(by(334)),origThreat=c.threat||0,origLocDmg=c.d||0,underFoes=c.underEnemies?.splice(0)||[],capCards=c.captured?.splice(0)||[];clearShadows(c);
 for(let a of [...c.a])yield* detach(a);
 if(active){cue('explore',c);S.loc=null}pull(S.stage,c);pull(S.fight,c);for(let o of S.stage)if(o.guard===c)o.guard=null;
 let backing=c.backing;clean(c);
 if(capCards.length)rescueCapturedSolo(capCards,c.i===474);
 if(c.type==='Location'&&active){
  if(c.i===421&&hurt().length){let h=yield* pick(c.name,'Pulihkan semua luka dari 1 karakter.',hurt(),true);if(h)heal(h,99)}
  if(c.i===422){let ho=S.stage.find(by(400));if(ho)ho.r=(ho.r||0)+1}
  if(c.i===429&&S.bin.length){let top5=S.bin.splice(-5);S.deck.push(...top5);shuffle(S.deck);note('Norbury Tombs mengocok '+top5.length+' kartu buangan kembali ke dek.')}
  if(c.i===449)threat(2);
  if(c.i===500){let top5=S.enc.splice(0,5),ud=top5.filter(x=>x.type==='Enemy'&&trait(x,'Undead'));S.ed.push(...top5);if(ud.length){let u=ud[0];pull(S.ed,u);S.stage.push(u);note('The Great Hall memunculkan '+u.name+'!')}}
  if(c.i===532&&S.hand.length){let rc=S.hand.splice(Math.floor(rand()*S.hand.length),1)[0],re=reanimateCardSolo(rc);if(re)re.sh.push(c)}
  for(let sd of [...S.stage.filter(by(513))]){sd.p+=2;if(sd.p>=sd.quest_points)yield* defeatSideQuest(sd)}
  if(S.q===378&&S.orcDeck?.length){let oc=S.orcDeck.shift();yield* revealed(oc,null)}
  if(S.q===387&&c.i===472)yield* check();
  // MEC109 Location explored responses & forced triggers
  if(c.i===608){let hc=hobbitHeroCount();if(hc)draw(hc)}
  if(c.i===612)finish(true,'Bucklebury Ferry berhasil diseberangi! Kalian lolos dari kejaran Black Riders!');
  if(c.i===649){for(let fe of [...S.fight])yield* removeField(fe);note('Banjir Sungai Bruinen menyapu seluruh musuh yang terlibat!')}
  if(c.i===673&&origLocDmg>0){for(let m=0;m<origLocDmg&&S.team.length;m++){let t=yield* pick(c.name,'Sebarkan luka salju Caradhras ('+(m+1)+'/'+origLocDmg+').',S.team);if(t)yield* damage(t,1)}}
  if(c.i===674)finish(true,'Gerbang Durin terbuka! Rombongan memasuki tambang Moria!');
  if(c.i===675&&origLocDmg>0)yield* exhaust(origLocDmg,c.name);
  if(c.i===676&&origLocDmg>0)threat(origLocDmg);
  if(c.i===677&&origLocDmg>0){for(let m=0;m<origLocDmg&&S.hand.length;m++)S.bin.push(S.hand.splice(Math.floor(rand()*S.hand.length),1)[0])}
  if(c.i===678&&origLocDmg>0){for(let m=0;m<origLocDmg;m++){let al=allies().find(x=>x.type==='Ally');if(al)yield* leave(al,'discard')}}
  if(c.i===699){
   let balrog=enemies().find(by(693)),sacPool=heroes().filter(h=>!h.ringBearer&&!has(h,743));
   if(balrog&&sacPool.length&&(yield* yes('The Great Bridge','Korbankan 1 Pahlawan untuk melukai The Balrog sebesar ancaman awalnya dan menghapus Indestructible?','Korbankan Pahlawan'))){
    let sh=yield* pick('You Cannot Pass!','Pilih Pahlawan yang menahan The Balrog di jembatan Khazad-dûm.',sacPool);
    if(sh){let dmg=sh.threat_cost||10;yield* leave(sh,'dead');balrog.lostKeywords=true;note('The Balrog kehilangan Indestructible!');yield* damage(balrog,dmg)}
   }
  }
  if(c.i===703&&S.enc.length){let top=S.enc.shift();if(top.type==='Location')S.stage.push(top);else S.ed.push(top)}
  if(c.i===727){
   let bPool=[...S.stage,...S.enc,...S.ed].filter(x=>x.category==='burden');
   if(bPool.length){let rm=bPool[0];pull(S.stage,rm);pull(S.enc,rm);pull(S.ed,rm);(S.removedBurdens??=[]).push(rm.i);shuffle(S.enc);note('Seat of Seeing menyingkirkan beban '+rm.name+'!')}
  }
  if(c.i===729)yield* splash([...tired()],1);
 }
 if(underFoes.length)for(let uf of underFoes)S.stage.push(uf);
 if(c.i===629){
  let found=0;
  while(found<1&&S.enc.length){let tc=S.enc.shift();if(tc.type==='Enemy'){found++;yield* engage(tc)}else S.ed.push(tc)}
 }
 if(c.type==='Location'&&!active&&c.i===504)threat(2);
 let sentVictory=false;
 if(c.victory_points){S.victory.push(c);sentVictory=true}
 else if(c.type==='Location'&&!c.unique&&S.victory.filter(by(365)).length<3&&(yield* response(365,'Leave No Trace: masukkan '+c.name+' ke Victory Display?'))){
  let lnt=S.bin.pop();if(lnt?.i===365)S.victory.push(lnt);S.victory.push(c);sentVictory=true;note('Leave No Trace memindahkan '+c.name+' ke Victory Display!')
 }else if(c.type==='Enemy'&&!c.unique&&S.victory.filter(by(366)).length<3&&(yield* response(366,'None Return: masukkan '+c.name+' ke Victory Display?'))){
  let nr=S.bin.pop();if(nr?.i===366)S.victory.push(nr);S.victory.push(c);sentVictory=true;note('None Return memindahkan '+c.name+' ke Victory Display!')
 }
 if(!sentVictory){
 if(c.i===138||c.i===408){if(backing)(backing.i===112?S.ed:S.bin).push(backing)}
 else if(c.i===531&&S.team.length){let t=heroes()[0]||S.team[0];c.asSorcery=true;t.a.push(c);note('Wraith of Carn Dûm melekat sebagai kutukan Sorcery pada '+t.name+'!')}
 else if(c.i===102)S.enc.unshift(c);
 else if(c.i===104){S.enc.push(c);shuffle(S.enc)}
 else if(c.i!==532)S.ed.push(c);
 }
 if(hadProv){heroes().forEach(h=>change(h,1,true));note('Ranger Provisions · Semua pahlawan mendapat +1 bekal!')}
 if(hadElfStone&&active&&handAllies().length){let al=yield* pick('Elf-stone','Lokasi dijelajahi! Masukkan 1 sekutu dari tangan ke permainan gratis.',handAllies(),true);if(al)yield* enter(al,S.hand)}
 if(hadVigil&&origThreat){threat(-origThreat);note('Secret Vigil menurunkan ancaman sebesar '+origThreat+'!')}
 if(active)for(let cb of [...S.team.filter(by(341))]){pull(S.team,cb);clean(cb);S.deck.push(cb);note('Curious Brandybuck kembali ke bawah dek!')}
 if(hadMathom&&S.deck.length){for(let m=0;m<hadMathom;m++)if(yield* yes('Ancient Mathom','Lokasi selesai dijelajahi. Tarik 3 kartu?','Tarik 3 kartu'))draw(3)}
 if(c.i===77&&S.deck.length&&(yield* yes(c.name,'Lihat lima kartu teratas, ambil satu, lalu kocok dek?'))){
 let a=yield* pick(c.name,'Ambil satu kartu dari lima teratas. Dek akan dikocok.',S.deck.slice(0,5),false,k=>types[k.type]+' · '+k.cost+' bekal');
 if(a)applyEffect(77,()=>{pull(S.deck,a);S.hand.push(a);fx('draw',a)});shuffle(S.deck)
 }
 if(c.i===93&&S.sc===1&&S.campaign){let h=yield* pick('Valor','Hill Troll dikalahkan. Pilih pahlawan yang menerima Valor.',heroes().filter(x=>!has(x,133)),true);if(h)yield* attach(h,card(133))}
 if(c.i===152&&(yield* yes(c.name,'Goblin Trail selesai dijelajahi. Tambahkan 6 kemajuan pada misi aktif?','+6 Kemajuan')))yield* caused(152,progress(6));
 if(c.i===166&&S.q===144){
 note('Cracked Pillar selesai dijelajahi! Melaju ke Tahap 4A · Oathkeepers.');
 S.q=145;S.progress=0;fx('quest',null,0);
 let boss=takeAside(165);S.stage.push(boss);fx('reveal',boss);note('Goblin Chieftain kembali muncul di area ancaman!')
 }
 if(c.i===172&&S.enc.length){
 let top3=S.enc.splice(0,3);
 let pickOne=top3.length===1?top3[0]:yield* pick(c.name,'Pilih 1 kartu pertemuan untuk dibuka ke area ancaman (sisanya ke bawah dek).',top3);
 if(pickOne){pull(top3,pickOne);S.enc.push(...top3);yield* caused(172,revealed(pickOne,null),'Wajib')}
 }
 if(c.i===174&&S.deck.length&&(yield* yes(c.name,'Cari 1 sekutu dari 5 kartu teratas dekmu untuk langsung masuk permainan?'))){
 let allies5=S.deck.slice(0,5).filter(x=>x.type==='Ally'&&canEnter(x));
 if(allies5.length){let a=yield* pick(c.name,'Pilih 1 sekutu untuk langsung masuk permainan.',allies5,true);if(a)yield* enter(a,S.deck)}
 else note(c.name+' · Tidak ada sekutu yang bisa masuk dari 5 kartu teratas.');
 shuffle(S.deck)
 }
 if(c.i===175&&S.enc.length){
 let top=S.enc.shift();
 if(top.type==='Location'){if(S.loc)S.stage.push(S.loc);S.loc=top;cue('travel',top);note(c.name+' (Wajib) · '+top.name+' langsung menjadi lokasi aktif!')}
 else{S.ed.push(top);note(c.name+' (Wajib) · Buang '+top.name+' (bukan lokasi).')}
 }
}
