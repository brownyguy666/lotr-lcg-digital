
'use strict';
const C=data.cards, scenarios=Object.keys(data.meta.encounter_decks);
const decks=['Leadership','Tactics','Spirit','Lore','Leadership & Spirit','Lore & Tactics'],
starterDecks=data.meta.starter_decks||[],
trios=[[0,1,2],[3,4,5],[6,7,8],[9,10,11],[0,1,6],[11,9,4]],
plans=[{72:3,13:2,12:3,17:2,16:2,15:3,14:2,58:2,59:2,57:3,26:2,24:3,25:3,64:3,67:2,65:2,60:2,20:3,19:3,71:3},
{72:3,31:3,29:3,27:3,28:3,30:3,43:3,42:3,38:3,39:3,46:3,48:3,49:3,32:2,33:3,56:3,53:3}],
phases=['Bekal','Persiapan','Misi','Perjalanan','Pertemuan','Pertempuran','Pemulihan'],
types={Hero:'Pahlawan',Ally:'Sekutu',Attachment:'Perlengkapan',Enemy:'Musuh',Location:'Lokasi',Event:'Peristiwa',Quest:'Misi','Player Side Quest':'Misi Sampingan','Encounter Side Quest':'Misi Sampingan',Treachery:'Muslihat',Objective:'Objektif','Objective-Ally':'Sekutu',Campaign:'Kampanye'},
START_QUEST=[118,122,125,139,142,377,378,380,382,385,388,391,393,395];
function packEnabled(pack){return !pack||typeof ExpansionPack==='undefined'||ExpansionPack.isEnabled(pack)}
function allHeroIds(){return C.flatMap((c,i)=>c.type==='Hero'&&packEnabled(c.pack)?[i]:[])}
function campaignHeroIds(camp,forSc=null){
 if(camp&&!camp.mode)return C.slice(0,12).map((_,i)=>i);
 let ids=allHeroIds();
 if(camp?.mode==='angmar9'&&!camp.amarthiulUnlocked&&(forSc??camp.nextSc??0)<12)ids=ids.filter(i=>i!==302);
 return ids
}
function enabledStarterDecks(){return starterDecks.filter(d=>packEnabled(d.id))}
function deckList(d){
 if(d>=6&&starterDecks[d-6])return [...starterDecks[d-6].list];
 return C.flatMap((c,i)=>Array(d<4?i===72?2:c.category==='player'&&!c.pack&&c.sphere===decks[d]?3:0:plans[d-4][i]||0).fill(i))
}

// Hero IDs index Core + enabled Starter Decks. The game stores the exact deck before shuffling.
const groupIds=ids=>[...new Set(ids.map(i=>decks.indexOf(C[i].sphere)))].sort((a,b)=>a-b);
function validateHeroes(ids){
 if(!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3||ids.some(i=>!Number.isInteger(i)||C[i]?.type!=='Hero')||new Set(ids.map(i=>C[i].name)).size!==3)throw Error('Pilih tiga pahlawan berbeda.');
}
function presetFor(ids){
 let p=trios.findIndex(t=>t.every(h=>ids.includes(h))&&ids.length===3);
 if(p>=0)return p;
 let s=starterDecks.findIndex(d=>d.heroes.every(h=>ids.includes(h))&&ids.length===3);
 return s>=0?6+s:-1
}
const heroSet=cfg=>cfg.camp?.heroes||cfg.party||trios[cfg.d];
function listFor(cfg){return cfg.list||deckList(cfg.d)}
const availableCards=C.flatMap((c,i)=>c.category==='player'&&c.type!=='Hero'&&!c.encounter?[i]:[]);
function enabledPlayerCards(){return availableCards.filter(i=>packEnabled(C[i].pack))}
const directMatch=(ids,i)=>C[i].sphere==='Neutral'||ids.some(h=>C[h].sphere===C[i].sphere)||(C[i].type==='Ally'&&ids.includes(245));
function deckStatus(ids,list){
 validateHeroes(ids);
 if(!Array.isArray(list)||list.length>availableCards.length*3)throw Error('Daftar kartu tidak valid.');
 const counts=new Map(),outside=new Set();
 for(let i of list){
 if(!Number.isInteger(i)||C[i]?.category!=='player'||C[i]?.type==='Hero'||C[i]?.encounter)throw Error('Hanya kartu pemain yang dapat masuk ke dek.');
 let c=C[i],n=(counts.get(c.name)||0)+1;
 if(n>Math.min(3,c.copies))throw Error('Maksimal '+Math.min(3,c.copies)+' salinan '+c.name+'.');
 counts.set(c.name,n);
 if(!directMatch(ids,i))outside.add(i);
 }
 let p=presetFor(ids),starter=p>=0&&p<4&&list.length===47&&String([...list].sort())===String(deckList(p).sort()),
  expStarter=p>=6&&list.length===50&&String([...list].sort())===String(deckList(p).sort()),
  ready=starter||list.length>=50;
 return {ready,starter:starter||expStarter,outside:[...outside],message:expStarter?'Dek Starter '+starterDecks[p-6].name+' · siap':starter?'Dek pemula asli · siap':ready?'Siap dimainkan':'Kurang '+(50-list.length)+' kartu'}
}

function deckTitle(cfg){
 if(cfg.build==='custom')return 'Dek sendiri · '+cfg.list.length+' kartu';
 if(!cfg.party)return decks[cfg.d]||(starterDecks[cfg.d-6]?.name||'Dek');
 let p=presetFor(heroSet(cfg));
 if(p>=6)return starterDecks[p-6].name+' · Starter';
 let groups=groupIds(heroSet(cfg));
 return groups.length===1?decks[groups[0]]+' · Pemula':cfg.build==='preset'?(decks[cfg.d]||starterDecks[cfg.d-6]?.name):'Otomatis · '+groups.length+' bidang'
}
function verifyDeck(ids,list){
 validateHeroes(ids);
 let groups=groupIds(ids),allowed=groups.map(x=>decks[x]),counts={},coreOnly=ids.every(i=>i<12);
 if(groups.length===1&&coreOnly){
 let base=deckList(groups[0]);
 if(String([...list].sort())!==String(base.sort()))throw Error('Susunan dek pemula tidak sesuai.');
 }else if(list.length!==50)throw Error('Dek harus memuat 50 kartu.');
 for(let id of list){
 let c=C[id];
 if(!Number.isInteger(id)||c?.category!=='player'||c?.type==='Hero'||!(allowed.includes(c.sphere)||c.sphere==='Neutral'||(c.type==='Ally'&&ids.includes(245))))throw Error('Kartu tidak cocok dengan bidang hero.');
 counts[c.name]=(counts[c.name]||0)+1;
 if(counts[c.name]>Math.min(c.copies,3))throw Error('Terlalu banyak salinan '+c.name);
 }
}
function buildDeck(ids,sc=0,style='auto'){
 validateHeroes(ids);
 let groups=groupIds(ids),preset=presetFor(ids),coreOnly=ids.every(i=>i<12);
 if(preset>=6&&(style==='preset'||style==='auto'))return [...starterDecks[preset-6].list];
 if(groups.length===1&&coreOnly)return deckList(groups[0]);
 if(style==='preset'&&preset>=0)return deckList(preset);
 // 47 cards split by resource production plus three neutral copies of Gandalf.
 let result=[72,72,72],mix=groups.map(g=>ids.filter(i=>C[i].sphere===decks[g]).length);
 let quotas=mix.map(n=>Math.floor(47*n/3));
 const leverage=g=>ids.reduce((v,h)=>v+(C[h].sphere===decks[g]?C[h].threat_cost:0),0);
 let rank=groups.map((g,j)=>j).sort((a,b)=>mix[b]-mix[a]||leverage(groups[b])-leverage(groups[a]));
 for(let i=0,missing=47-quotas.reduce((a,b)=>a+b,0);i<missing;i++)quotas[rank[i]]++;
 let hasDwarf=ids.some(h=>C[h].traits.includes('Dwarf')),
  hasSilvan=ids.some(h=>C[h].traits.includes('Silvan')||C[h].traits.includes('Noldor')),
  hasGondor=ids.some(h=>C[h].traits.includes('Gondor')),
  hasRohan=ids.some(h=>C[h].traits.includes('Rohan'));
 const priority={
  12:9,13:10,14:3,15:12,16:6,17:6,18:0,19:15,20:9,21:8,22:5,23:6,24:14,25:8,26:4,
  27:7,28:9,29:8,30:8,31:9,32:9,33:9,34:2,35:6,36:8,37:6,38:6,39:7,40:1,41:1,
  42:10,43:12,44:8,45:3,46:9,47:4,48:15,49:8,51:7,52:2,53:10,54:5,55:7,56:6,
  57:8,58:10,59:11,60:11,61:8,62:10,63:1,64:14,65:6,66:5,67:8,68:1,69:8,70:5,71:14
 };
 let bump=(id,n)=>{if(priority[id]!=null)priority[id]+=n};
 if(ids.includes(0)){bump(20,9);bump(19,2)}
 if(ids.includes(1))bump(20,3);
 if(ids.includes(2))bump(19,2);
 if(ids.includes(3)){bump(54,12);bump(49,3)}
 if(hasDwarf)bump(55,7);
 if(ids.includes(4)){bump(53,7);bump(47,4)}
 if(ids.includes(5))bump(53,3);
 if(ids.includes(6)){bump(65,4);bump(67,4)}
 if(ids.includes(7))bump(71,4);
 if(ids.includes(8))bump(71,4);
 if(ids.includes(9)){bump(33,6);bump(29,-3)}
 if(ids.includes(10))bump(35,-3);
 if(ids.includes(11)){bump(31,-3);bump(33,4)}
 if(sc===0){bump(39,3);bump(59,4);bump(61,3);bump(17,2)}
 if(sc===1){bump(32,10);bump(60,5);bump(48,6);bump(38,4)}
 if(sc===2){bump(30,2);bump(64,4);bump(62,6);bump(36,4);bump(46,4);bump(21,3)}
 if(sc===3){bump(39,4);bump(59,4);bump(32,5);bump(64,4);bump(48,4);bump(17,3)}
 if(sc===4){bump(36,4);bump(27,4);bump(48,6);bump(60,4);bump(64,4);bump(17,4)}
 if(ids.reduce((n,i)=>n+C[i].willpower,0)<5)for(let i of [13,20,33,69,59,39,38])bump(i,4);
 const expCards=coreOnly?[]:enabledPlayerCards().filter(i=>i>=190);
 for(let j=0;j<groups.length;j++){
 let g=groups[j],quota=quotas[j],supply=mix[j];
 let pool=[];
 for(let i=12;i<72;i++){
 let c=C[i];if(c.sphere!==decks[g]||i===50||i===18&&!hasDwarf||i===47&&!ids.includes(4))continue;
 let value=priority[i]-Math.max(0,(c.cost==='X'?2:c.cost)-supply)*1.6;
 for(let k=0;k<3;k++)pool.push({id:i,type:c.type,value:value+(i===54&&k===0&&ids.includes(3)?6:0)-k*1.45-(k===2&&c.unique?3:0)});
 }
 for(let i of expCards){
 let c=C[i];if(c.sphere!==decks[g])continue;
 if(i===231&&!ids.includes(219)||i===244&&!ids.includes(245))continue;
 let v=8;
 if(hasDwarf&&(c.traits.includes('Dwarf')||c.pack==='mec103'))v+=6;
 if(hasSilvan&&(c.traits.includes('Silvan')||c.pack==='mec104'))v+=6;
 if(hasGondor&&(c.traits.includes('Gondor')||c.pack==='mec105'))v+=6;
 if(hasRohan&&(c.traits.includes('Rohan')||c.pack==='mec106'))v+=6;
 v-=Math.max(0,(c.cost==='X'?2:c.cost||0)-supply)*1.5;
 let lim=Math.min(3,c.copies);
 for(let k=0;k<lim;k++)pool.push({id:i,type:c.type,value:v-k*1.5-(k===2&&c.unique?3:0)});
 }
 pool.sort((a,b)=>b.value-a.value||a.id-b.id);
 let all=pool.filter(x=>x.type==='Ally'),others=pool.filter(x=>x.type!=='Ally');
 const desired=Math.round(quota*(style==='allies'?.61:.44));
 const n=Math.min(all.length,desired);
 let chosen=all.slice(0,n).concat(others.slice(0,quota-n));
 result.push(...chosen.map(x=>x.id))
 }
 verifyDeck(ids,result);
 return result.sort((a,b)=>a-b)
}
function setupRoster(config){
 if(config.build==='custom'){
 let ids=heroSet(config),status=deckStatus(ids,config.list),p=presetFor(ids);
 if(!status.ready)throw Error(status.message);
 return {...config,d:p>=0?p:groupIds(ids)[0],party:[...ids],list:[...config.list]}
 }
 const ids=heroSet(config);validateHeroes(ids);
 if(config.party){
 let style=config.build||'auto',p=presetFor(ids);
 if(style==='preset'&&p<0)style='auto';
 config={...config,d:p>=0?p:groupIds(ids)[0],party:[...ids],build:style,list:buildDeck(ids,config.sc,style)};
 verifyDeck(ids,config.list)
 }
 return config
}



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
stageNum=()=>S?(C[S.q]?.stage_num||{118:1,119:2,120:3,121:3,122:1,123:2,124:3,125:1,126:2,127:3,139:1,140:2,141:3,142:1,143:2,144:3,145:4}[S.q]||1):1,
questCardsInPlay=()=>1+(S?.stage?S.stage.filter(isSideQuest).length:0),
sorceryCount=()=>!S?0:board().concat(gear()).filter(x=>trait(x,'Sorcery')||[552,553,554].includes(x.i)||x.asSorcery).length+(S.questGear?.length||0),
isNight=()=>!!S?.isNight,
clueCount=()=>S?gear().filter(a=>a.clue).length:0,
activeBattle=()=>!!(S?.currentQuest?S.currentQuest.battle:C[S?.q]?.battle)||S?.loc?.i===519,
trait=(c,t)=>(c.traits||[]).includes(t)||(t==='Gondor'&&has(c,19))||(t==='Rohan'&&c.i===276&&!!S?.team?.some(by(274)))||((t==='Noldor'||t==='Silvan')&&has(c,371)),
threatOf=p=>S?.players?(S.players[p]?.threat||0):(S?.threat||0),
engagedCount=p=>!S?0:S.players?S.fight.filter(e=>e.ctrl===p).length:S.fight.length,
isSideQuest=c=>c&&(c.type==='Player Side Quest'||c.type==='Encounter Side Quest'),
canHaveRestricted=c=>![326,327,359].includes(c.i),
match=(c,s,payCard=null)=>s==='Neutral'||c.sphere===s||(s==='Spirit'&&c.i===0&&has(c,20))||(s==='Lore'&&has(c,182))||(s==='Tactics'&&has(c,183))||(s==='Spirit'&&has(c,184))||(s==='Leadership'&&has(c,185))||(s==='Lore'&&has(c,231))||(s==='Spirit'&&has(c,244))||(s==='Tactics'&&c.i===302&&engagedCount(c.ctrl)>=1)||(c.b?.sphere===s)||(c.i===245&&payCard?.type==='Ally'&&['Spirit','Leadership','Tactics'].includes(s))||(payCard?.i===294&&trait(c,'Rohan')&&s==='Spirit'),
sources=c=>heroes().filter(h=>match(h,c.sphere,c)),money=c=>sum(sources(c),h=>h.r),
count=(c,i)=>c.a.filter(by(i)).length,canEnter=c=>!c.unique||![...board(),...gear()].some(k=>k.name===c.name),
restricted=c=>[20,53,54,55,56,115,116,117,167].includes(c.i)||!!c.restricted,
ranged=k=>[4,16,44,131,323,329].includes(k.i)||!!k.ranged,
sentinel=k=>[0,43,305,311,323,327].includes(k.i)||!!k.sentinel||!!k.b?.sentinel||(k.i===279&&!!S&&heroes().some(h=>trait(h,'Gondor'))),
objective=c=>c.i>=115&&c.i<=117, permanent=c=>[133,137,182,183,184,185].includes(c.i)||!!c.permanent,
isTrap=c=>c.i===269||c.i===270,
noAttach=c=>[109,157,165,168].includes(c.i)||!!c.no_attach||!!c.immune_player,
isIndestructible=c=>!!(c.indestructible&&!((c.i===515||c.i===407)&&S?.q===394&&S.progress>=15)),
immuneDamage=c=>(c.i===165&&!(S.q===145&&S.progress>=8))||(c.i===460&&!(S.q===384&&S.progress>=5))||((c.i===515||c.i===407)&&S.q===393)||(c.type==='Enemy'&&S.stage.includes(c)&&S.stage.some(by(409))),
cancelBlocked=()=>S.loc?.i===148||(S.sc===8&&isNight()),
skipEngagementChecks=()=>S.q===123||S.q===377||(S.sc===8&&!isNight())||!!S.loc?.safe,
encCost=(e,p=null)=>S.q===143?0:Math.max(0,(e.engagement_cost||0)+(S.stage.some(by(515))&&e.i!==515?10:0)-(S.stage.some(by(407))&&e.i!==407?10:0)-(e.i===463?(S.players&&p!=null?S.team.filter(x=>x.ctrl===p&&x.d>0).length:S.team.filter(x=>x.d>0).length):0)+(S.roundEngDelta||0)),
noStageProg=l=>(S.stage.includes(l)&&(l.i===166||l.i===175))||(l.i===528&&enemies().some(by(527))),
webCount=h=>count(h,79)+count(h,156),
cardCostVal=c=>typeof c?.cost==='number'?c.cost:0,
caveTorch=()=>gear().find(by(167))||null,
dainReady=()=>!!S?.team?.some(h=>h.i===190&&!h.t),
boromirActive=()=>!!S?.team?.some(h=>h.i===246&&h.r>0),
visionaryActive=()=>!!S&&gear().some(a=>a.i===261&&(board().find(h=>h.a.includes(a))?.r||0)>0),
noExhaustQuest=(c,p=null)=>(c.i===249&&threatOf(p??c.ctrl)>=40)||(c.i===303&&engagedCount(p??c.ctrl)>=1)||!!c.noExhaustQuest||(c.type==='Ally'&&c.enteredRound===S?.round&&!!S?.team?.some(h=>h.i===219&&(S.players?h.ctrl===(p??c.ctrl):true)))||(c.type==='Hero'&&!!S?.loc&&has(S.loc,273)),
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
 let disc=S?.players?(S.players[p]?.silvanDisc||0):(S?.silvanDisc||0);
 if(c.type==='Ally'&&trait(c,'Silvan')&&disc)base=Math.max(1,base-disc);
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
troopAura=c=>S&&c.type==='Enemy'&&c.i!==157&&trait(c,'Goblin')&&S.fight.includes(c)&&S.fight.some(g=>g.i===157&&(S.players?g.ctrl===c.ctrl:true))?1:0,
spiderBonus=c=>S&&c.i===146&&S.fight.includes(c)?(S.players?S.team.filter(h=>h.ctrl===c.ctrl&&h.t).length:tired().length):0,
orcAmbushBonus=c=>S&&c.type==='Enemy'&&trait(c,'Orc')&&S.stage.some(by(438))&&!S.loc?.safe?1:0,
broochBonus=c=>S&&c.type==='Ally'&&heroes().some(h=>has(h,561)&&(S.players?h.ctrl===c.ctrl:true)&&(h.traits||[]).some(tr=>trait(c,tr)))?1:0,
hp=c=>(c.hit_points||0)+count(c,54)*4+count(c,546)*2+count(c,551)+count(c,564)*2+count(c,575)*2,life=c=>hp(c)-c.d,
wp=c=>{
 if(has(c,537))return 0;
 let base=c.i===398?questCardsInPlay():(c.willpower||0),
  mod=2*count(c,20)+count(c,69)-count(c,34)+count(c,289)+count(c,540)+count(c,547)+count(c,551)+count(c,570)+count(c,405)-2*count(c,552)+broochBonus(c)+(S?.q===382&&!isNight()&&c.type==='Hero'?1:0)-(S?.q===379&&c.d>0?1:0)-(S?.q===390&&c.d>0&&!S?.loc?.safe?2:0)-(S?.currentQuest?.i===514&&c.type==='Ally'?2:0)+(trait(c,'Dwarf')&&dainReady()?1:0)+(trait(c,'Gondor')&&visionaryActive()?1:0)+(c.i===278&&c.q?2:0)+(c.i===309&&S?.loc&&sharesVictoryTrait(S.loc,'Location')?2:0)+(c.i===312&&S?heroes().filter(h=>(S.players?h.ctrl===c.ctrl:true)&&h.r>0).length:0)+(c.i===313&&threatOf(c.ctrl)>=40?1:0)+(c.i===345?engagedCount(c.ctrl):0)+(has(c,348)&&engagedCount(c.ctrl)>=1?1:0)+(c.i===355&&c.q&&S?.currentQuest?2:0)+(c.roundW||0)+(c.b.w||0)+(c.support||0);
 let val=Math.max(0,base+mod);
 if(has(c,348)&&engagedCount(c.ctrl)>=1)val=Math.max(base+1,val);
 return val
},
atk=(c,e)=>Math.max(0,(c.i===398?questCardsInPlay():c.i===475?(S?board().filter(x=>(x.captured?.length||0)>0).length+((S.questCaptured?.length||0)>0?1:0):0):c.attack==='X'?stageNum():(c.attack||0))+(c.i===3?c.d:0)+(c.i===81?2*c.r:0)+count(c,55)*(trait(c,'Dwarf')?2:1)+(e&&trait(e,'Orc')?count(c,53):0)+(c.i===8&&e&&S?.stage?.includes(e)?1:0)+(trait(c,'Dwarf')&&dainReady()?1:0)+(c.type==='Ally'&&trait(c,'Gondor')&&boromirActive()?1:0)+(c.i===249&&threatOf(c.ctrl)>=40?2:0)+(c.i===267&&S?.stage?S.stage.filter(x=>x.type==='Enemy').length:0)+count(c,241)*(e&&(S?.stage?.includes(e)||(S?.players&&e.ctrl!==c.ctrl))?2:1)+count(c,260)*(threatOf(c.ctrl)>=40?2:1)+count(c,287)*(c.i===274?2:1)+(has(c,290)?c.a.filter(restricted).length:0)+count(c,298)*(e&&S?.stage?.includes(e)?2:1)+(c.i===313&&threatOf(c.ctrl)>=40?1:0)+count(c,317)+(c.i===329?engagedCount(c.ctrl):0)+count(c,548)+2*count(c,575)-2*count(c,553)+(count(c,569)?(e&&trait(e,'Undead')?2:1):0)+(e&&trait(e,'Undead')?count(c,404):0)+(e&&sharesVictoryTrait(e,'Enemy')?count(c,565):0)+orcAmbushBonus(c)+(c.i===465&&isNight()?2:0)+(c.type==='Enemy'&&trait(c,'Orc')&&S?.loc?.i===472?2:0)+(c.i===488&&S?.fight?.includes(c)?(S.players?S.team.filter(x=>x.ctrl===c.ctrl&&x.d>0).length:S.team.filter(x=>x.d>0).length):0)+(c.i===491&&c.d>=3?2:0)+(c.i===527?sorceryCount():0)+(c.i===408&&S?.stage?S.stage.filter(by(534)).length:0)+troopAura(c)+spiderBonus(c)+(c.roundX||0)+(c.b.x||0)+(c.rush||0)+(c.support||0)),
def=c=>Math.max(0,(c.i===166?risk(c):c.i===398?questCardsInPlay():c.defense==='X'?stageNum():(c.defense||0))+count(c,258)*(trait(c,'Gondor')?2:1)+(c.type==='Enemy'&&S?.fight?.includes(c)&&S?.team?.some(h=>h.i===304&&(S.players?h.ctrl===c.ctrl:true))?-1:0)+(c.i===309&&S?.attacking&&sharesVictoryTrait(S.attacking,'Enemy')?2:0)+(c.i===311?engagedCount(c.ctrl):0)+(c.i===313&&threatOf(c.ctrl)>=40?1:0)+count(c,549)-2*count(c,554)+(count(c,571)?(S?.attacking&&trait(S.attacking,'Undead')?2:1):0)+(S?.attacking&&trait(S.attacking,'Undead')?count(c,406):0)+(S?.attacking&&sharesVictoryTrait(S.attacking,'Enemy')?count(c,565):0)+orcAmbushBonus(c)+(c.i===491&&c.d>=3?2:0)+(c.i===408&&S?.stage?S.stage.filter(by(534)).length:0)-(S?.furiousDefDrop&&S?.team?.includes(c)?2:0)+troopAura(c)+(c.roundF||0)+(c.b.f||0)+(c.support||0)),
risk=c=>c.b.zero?0:Math.max(0,(c.i===149&&S?.stage?S.stage.filter(x=>x.type==='Location').length:c.i===440?questCardsInPlay():c.i===478?(c.captured?.length||0):c.threat==='X'?stageNum():(c.threat||0))+(c.type==='Location'&&trait(c,'Dark')&&S?.stage?S.stage.filter(by(172)).length:0)+((c.i===419||c.i===430)?(c.r||0):0)+(c.i===439&&S?.currentQuest?2:0)+orcAmbushBonus(c)+(c.i===468&&isNight()?2:0)+(c.type==='Location'&&S?.currentQuest?.i===513?1:0)+(c.i===516?(c.sh?.length||0):0)+(c.i===535?enemies().filter(by(408)).length:0)-count(c,70)-count(c,269)*2-count(c,334)+(c.b.r||0)),
danger=()=>sum(S.stage,risk)+S.bonus,will=()=>activeBattle()?sum(questers(),h=>atk(h)):sum(questers(),wp),
victory=()=>sum(S.victory,c=>c.victory_points||0),
score=()=>S.threat+sum(S.dead,c=>c.threat_cost)+sum(heroes(),c=>c.d)+10*(S.round-1)-victory(),
goal=()=>S.q===143?4*enemies().length:(S.q===144||[378,385,386,391,396,397].includes(S.q))?999:S.q===392?Math.max(5,30-5*clueCount()):(C[S.q].quest_points||0)+(S?.questExtraQP||0)+(S?.stage?.some(by(507))?2:0),held=()=>gear().filter(objective).length;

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
 if(byEffect&&(S?.stage?.some(by(447))||has(c,554)))return;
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
 if(c.i===196&&canEnter(c)&&(yield* yes(c.name,'Ered Luin Miner terbuang dari dek! Masukkan langsung ke permainan?','Masukkan'))){yield* enter(c,S.bin);return}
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
 if(n===0)return;
 let pool=sources(c).filter(h=>h.r).sort((a,b)=>Number(b.i===0)-Number(a.i===0));
 if(c.i===50){pool.forEach(h=>change(h,-1));return}
 let left=n,plan=pool.map(()=>0);
 for(let i=pool.length-1;i>=0;i--){plan[i]=Math.min(left,pool[i].r);left-=plan[i]}
 if(pool.length>1&&money(c)>n){
 let o=yield* ask('Bayar '+n+' bekal',c.name+' · '+c.sphere+(pool.some(by(0))?'. Bekal Aragorn dipakai terakhir.':'. Pilih sumber pembayaran.'),[opt('Bayar otomatis',0),opt('Atur sendiri',1)],'pay',{pool,plan});
 if(o){plan.fill(0);for(let j=0;j<n;j++){
 let a=pool.filter((h,i)=>h.r>plan[i]);let h=a.length===1?a[0]:yield* pick('Pilih sumber bekal','Sisa biaya '+(n-j)+' untuk '+c.name+'.',a,false,h=>'Tersedia '+(h.r-plan[pool.indexOf(h)]));plan[pool.indexOf(h)]++}}
 }
 pool.forEach((h,i)=>{if(plan[i])change(h,-plan[i])})
}
function* response(i,desc){
 let c=S.hand.find(by(i));if(!c||!sources(c).length||money(c)<c.cost)return false;
 if(!(yield* yes(c.name,desc,'Gunakan · '+c.cost)))return false;
 yield* pay(c);applyEffect(i,()=>{pull(S.hand,c);S.bin.push(c);note('Respons '+c.name);fx('play',c)},'Respons',desc);return true
}
function clean(c){Object.assign(c,{t:false,d:0,p:0,q:false,r:0,rush:0,b:{},temp:false,musterTemp:false,lothTemp:false,noExhaustQuest:false,roundW:0,roundX:0,roundF:0,support:0,boost:false,sh:[],eng:false,done:false,hit:false,used:false,guard:null})}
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
 if(c.a.filter(restricted).length>2)yield* detach(yield* pick('Batas perlengkapan','Pilih satu kartu Restricted untuk dilepas. Maksimal dua per karakter.',c.a.filter(restricted)))
}
function* leave(c,how='dead'){
 if(!S.team.includes(c))return;
 let hero=c.type==='Hero',dead=how==='dead',troll=dead&&S.trollHit===c,wasEnc=!!c.encounter;
 note(c.name+(dead?' gugur.':' meninggalkan permainan.'));
 if((c.i===398||c.i===399)&&!c.underRescue)finish(false,c.name+' meninggalkan permainan.');
 if(c.i===131&&S.sc<2)finish(false,'Mendor meninggalkan permainan.');
 if(c.i===131&&S.sc>=3)S.mendorRemoved=true;
 if(dead)for(const a of gear().filter(by(137)))applyEffect(137,()=>threat(1));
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
 let active=S.loc===c,hadMathom=c.type==='Location'&&c.a.filter(by(286)).length,hadProv=c.type==='Location'&&c.a.some(by(316)),hadVigil=c.type==='Enemy'&&c.a.some(by(334)),origThreat=c.threat||0,capCards=c.captured?.splice(0)||[];clearShadows(c);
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
function* damage(c,n){
 if(!c||n<=0||!board().includes(c)&&!(c.i===92&&c===S.attacking))return false;
 if(c.type==='Hero'&&S.team.includes(c)){
  let dori=S.team.find(x=>x.i===194&&!x.t);
  if(dori&&(yield* yes('Dori',c.name+' akan menerima '+n+' luka. Lelahkan Dori untuk menanggung semua luka tersebut?','Alihkan ke Dori'))){
   dori.t=true;note('Dori menanggung '+n+' luka menggantikan '+c.name+'!');return yield* damage(dori,n)
  }
 }
 if(S.team.includes(c)){
  for(let rs of c.a.filter(a=>a.i===547&&!a.campUsed))if(n>0&&(yield* yes(rs.name,'Gunakan Resolute (1×/game) untuk membatalkan hingga 2 luka pada '+c.name+'?'))){rs.campUsed=true;n=Math.max(0,n-2)}
  for(let rh of c.a.filter(a=>a.i===333&&!a.t))if(n>0&&(yield* yes(rh.name,'Lelahkan Raven-winged Helm untuk mencegah 1 luka pada '+c.name+'?'))){rh.t=true;n--}
  if(c.q)for(let wc of c.a.filter(a=>a.i===362&&!a.t))if(n>0&&(yield* yes(wc.name,'Lelahkan Weather-stained Cloak untuk membatalkan 1 luka pada '+c.name+'?'))){wc.t=true;n--}
  for(let hg of [...S.team.filter(x=>x.i===330&&!x.t)])if(n>0){
   let valOpt=S.threat>=40?[opt('Valour: Buang & batalkan hingga 5 luka',5)]:[];
   let ch=yield* ask(hg.name,c.name+' menerima '+n+' luka. Gunakan Honour Guard?',[opt('Lelahkan · Batalkan 1 luka',1),...valOpt,opt('Lewati',0)]);
   if(ch===1){hg.t=true;n=Math.max(0,n-1)}else if(ch===5){hg.t=true;yield* leave(hg,'discard');n=Math.max(0,n-5)}
  }
  if(n<=0)return false
 }
 if(c.type==='Location'){
 if(c.i!==166)return false;
 c.d+=n;traceChanges();fx('hurt',c,n);note(c.name+' menerima '+n+' luka (total '+c.d+').');return false
 }
 if(c.i===527&&sorceryCount()>0){
  let rm=removeOneSorcery();
  note('Daechanar membatalkan '+n+' luka dengan mengorbankan sihir '+(rm?.name||'Sorcery')+'!');return false
 }
 if(immuneDamage(c)){note(c.name+' kebal terhadap luka saat ini.');return false}
 if(c.b.noCombatDmg&&S.inCombatAttack){explain(c.name,'Bayangan',['Lightless Passage membatalkan semua luka tempur pada '+c.name+'.'],C[171].shadow_summary,171);note('Luka tempur ke '+c.name+' dibatalkan oleh Lightless Passage.');return false}
 if(S.attacking?.i===473&&c.type==='Ally'&&S.team.includes(c)){
  pull(S.team,c);clean(c);(S.attacking.captured??=[]).push(c);note('Cruel Torturer menawan '+c.name+' di bawah kartunya!');return false
 }
 c.d+=n;traceChanges();if(c.i===3&&life(c)>0)explain('Gimli','Berkelanjutan',['Serangan '+(atk(c)-n)+' → '+atk(c)+' karena '+n+' luka baru.'],C[3].effect_summary,3);fx('hurt',c,n);note(c.name+' menerima '+n+' luka.');
 if(S.attacking&&S.team.includes(c)){
  let pti=S.stage.find(by(541));
  if(pti){pti.d=(pti.d||0)+1;if(pti.d>=10)finish(false,'Protect the Innocent menerima 10 luka!');}
  let arv=S.stage.find(by(542));
  if(arv&&(arv.d||0)>0&&life(c)>0){arv.d--;c.d++;note('Arnor Ravaged memindahkan 1 luka ke '+c.name+'!')}
 }
 if(life(c)<=0){
 if(S.team.includes(c))yield* leave(c);
 else if(isIndestructible(c)){c.d=hp(c);note(c.name+' mencapai 0 sisa nyawa (Indestructible · tetap di meja).');yield* check();return false}
 else {
  note(c.name+' dikalahkan.');
  let wasEnemy=c.type==='Enemy';
  yield* removeField(c);
  if(c.i===75&&S.q===120)finish(true,'Ungoliant’s Spawn telah dikalahkan.');
  if(c.i===460&&S.q===384)finish(true,'Pack Leader dikalahkan! Kawanan Warg tercerai-berai dari Eriador!');
  if((c.i===515||c.i===407)&&S.q===394)finish(true,'Thaurdir dihancurkan di depan gerbang Carn Dûm!');
  if(c.i===527&&S.q===396){
   S.q=397;S.progress=0;fx('quest',null,0);note('Daechanar tumbang! Melaju ke Tahap 3 · Daechanar’s Fall!');
   if(!locations().length){let l=S.enc.concat(S.ed).find(x=>x.type==='Location');if(l){pull(S.enc,l);pull(S.ed,l);S.stage.push(l)}}
   return true
  }
  if(wasEnemy){
   let ho=S.stage.find(by(400));
   if(ho){
    ho.r=(ho.r||0)+1;note('Hunting the Orcs · Token '+ho.r+'/4.');
    if(ho.r>=4&&S.q===378){
     pull(S.stage,ho);let sv=card(401);sv.r=ho.r;S.stage.push(sv);
     S.enc.push(...(S.orcDeck?.splice(0)||[]),...S.ed.splice(0));shuffle(S.enc);
     for(let aid of [438,418]){let ac=takeAside(aid);S.stage.push(ac);if(aid===438){let oe=S.enc.find(x=>x.type==='Enemy'&&trait(x,'Orc'));if(oe){pull(S.enc,oe);yield* engage(oe)}}}
     S.q=379;S.progress=0;fx('quest',null,0);note('Savage Counter-attack! Melaju ke Tahap 2 · Cornered Animals!');
    }
   }
   for(let qs of [...S.stage.filter(by(512))]){qs.p+=2;if(qs.p>=qs.quest_points)yield* defeatSideQuest(qs)}
  }
  yield* check()
 }
 return true}
 if(c.i===2&&((yield* yes(c.name,'Glóin selamat dari '+n+' luka. Ambil '+n+' bekal dari responsnya?','Ambil bekal')))){applyEffect(2,()=>change(c,n));note('Glóin mendapat '+n+' bekal dari luka.')}
 if(trait(c,'Ent')&&S.team.includes(c)&&(yield* response(335,'Boomed and Trumpeted: siapkan '+c.name+' dan beri +3 Serangan sampai akhir fase?'))){untap(c);modify(c,'x',3,335)}
 return false
}
function* defeatSideQuest(sq){
 pull(S.stage,sq);for(let o of S.stage)if(o.guard===sq)o.guard=null;S.currentQuest=null;
 if(sq.captured?.length)rescueCapturedSolo(sq.captured);
 let hadLD=sq.a.some(by(361));for(let a of [...sq.a])yield* detach(a);
 if([512,513,514].includes(sq.i)){
  let clueId={512:404,513:405,514:406}[sq.i],cl=card(clueId);
  S.stage.push(cl);note('Petunjuk ditemukan! '+sq.name+' berbalik menjadi objektif Clue '+cl.name+'!');
  if(S.q===391&&!S.stage.some(x=>[512,513,514].includes(x.i)))yield* advanceRhudaurSolo();
  return
 }
 S.victory.push(sq);note('Misi sampingan '+sq.name+' selesai! (+'+(sq.victory_points||0)+' Victory)');
 if(hadLD){
  let ch=yield* ask('The Long Defeat','Misi selesai! Pilih manfaat:',[opt('Tarik 2 kartu',1),opt('Pulihkan hingga 5 luka',2)]);
  if(ch===1)draw(2);else{let left=5;while(left>0&&hurt().length){let h=yield* pick('The Long Defeat','Pulihkan sisa '+left+' luka.',hurt(),true);if(!h)break;let k=Math.min(left,h.d);heal(h,k);left-=k}}
 }
 switch(sq.i){
 case 325:{let top10=S.deck.slice(0,10).filter(x=>x.type==='Ally'&&canEnter(x));if(top10.length){let al=yield* pick(sq.name,'Masukkan 1 sekutu gratis dari 10 kartu teratas.',top10,true);if(al)yield* enter(al,S.deck)}shuffle(S.deck);break}
 case 340:{let nu=S.fight.filter(x=>!x.unique);if(nu.length){let e=yield* pick(sq.name,'Buang 1 musuh non-unik yang terlibat.',nu,true);if(e)yield* removeField(e)}break}
 case 354:threat(-5);break;
 case 369:{let top=S.enc.splice(0,5);let cand=top.filter(x=>!objective(x)&&!x.victory_points);if(cand.length){let pickC=yield* pick(sq.name,'Masukkan 1 kartu non-objektif (0 VP) ke Victory Display.',cand,true);if(pickC){pull(top,pickC);S.victory.push(pickC);note(pickC.name+' dipindahkan ke Victory Display!')}}S.enc.unshift(...top);break}
 case 376:{if(S.deck.length){let ch=yield* pick(sq.name,'Cari 1 kartu dari dekmu ke tangan.',S.deck.filter((x,idx)=>S.deck.findIndex(by(x.i))===idx),true);if(ch){S.hand.push(pull(S.deck,ch));fx('draw',ch)}shuffle(S.deck)}break}
 case 416:if(S.capturedIarion){let ia=S.capturedIarion;S.capturedIarion=null;ia.underRescue=false;ia.t=true;S.team.push(ia);note('Iârion berhasil diselamatkan!')}break;
 case 443:if(sq.stashedHand?.length){S.hand.push(...sq.stashedHand.splice(0));note('Lost in the Wilderness selesai · Kartu tanganmu kembali!')}break;
 case 447:if(heroes().some(h=>h.d>0)){let h=yield* pick(sq.name,'Pulihkan hingga 3 luka dari 1 pahlawan.',heroes().filter(x=>x.d>0),true);if(h)heal(h,3)}break;
 case 451:threat(-3);break;
 case 459:{let top5=S.bin.splice(-5);S.deck.push(...top5);shuffle(S.deck);break}
 case 497:{let e=S.stage.find(x=>x.type==='Enemy');if(e){pull(S.stage,e);S.enc.push(e);shuffle(S.enc)}break}
 case 498:heroes().forEach(h=>heal(h,1));break;
 case 499:{let tr=S.enc.concat(S.ed).find(x=>x.type==='Enemy'&&trait(x,'Troll'));if(tr){pull(S.enc,tr);pull(S.ed,tr);yield* engage(tr)}break}
 case 526:yield* progress(10);break;
 case 544:{
  let pool=[545,546,547,548,549].filter(id=>!gear().some(by(id)));
  if(pool.length){let b=yield* pick('Mysterious Omens','Pilih 1 Boon Permanen untuk dipasang pada pahlawanmu.',pool.map(card));if(b){let h=yield* pick(b.name,'Pilih pahlawan.',heroes());if(h){yield* attach(h,b);if(b.i===545)change(h,2,true)}}}
  break}
 case 557:S.fendDefeated=true;note('Fend Off Despair selesai! Ancaman awal kampanye berkurang 2 permanen.');break;
 case 559:{
  let pool=[560,561,562,563,564,565].filter(id=>!(S.gainedBoons||[]).includes(id));
  if(pool.length){let b=yield* pick('Loot the Dungeons','Pilih 1 Boon harta/sekutu untuk ditambahkan ke tangan & kampanye.',pool.map(card));if(b){S.hand.push(b);(S.gainedBoons??=[]).push(b.i)}}
  break}
 }
 if(S.q===388)yield* progress(sq.quest_points||0);
}
function* advanceRhudaurSolo(){
 for(let sq of [...S.stage.filter(x=>[512,513,514].includes(x.i))])pull(S.stage,sq);
 S.q=392;S.progress=0;fx('quest',null,0);note('Tahap baru · Thaurdir’s Pursuit!');
 let th=takeAside(501);S.stage.push(th);
 let ud=S.enc.concat(S.ed).find(x=>x.type==='Enemy'&&trait(x,'Undead'));
 if(ud){pull(S.enc,ud);pull(S.ed,ud);S.stage.push(ud);shuffle(S.enc)}
}
function* splash(list,n){for(let c of list)yield* damage(c,n)}
function* progress(n,l=null){
 if(n<=0)return;
 if(l&&noStageProg(l)){note('Kemajuan tidak dapat ditaruh pada '+l.name+' di area ancaman.');return}
 if(l||S.loc){
 let c=l||S.loc,k=Math.min(n,(c.quest_points+(S.stage.includes(c)&&S.stage.some(by(507))?2:0))-c.p);c.p+=k;n-=k;fx('gold',c,k);note(c.name+' +'+k+' kemajuan.');
 if(c.p>=(c.quest_points+(S.stage.includes(c)&&S.stage.some(by(507))?2:0))){note(c.name+' selesai dijelajahi.');yield* removeField(c)}
 if(l)return
 }
 if(n&&S.q===397){
  let stLocs=S.stage.filter(x=>x.type==='Location');
  while(n>0&&stLocs.length){
   let tl=stLocs[0],rem=tl.quest_points-tl.p,k=Math.min(n,rem);
   tl.p+=k;n-=k;if(tl.p>=tl.quest_points){yield* removeField(tl);stLocs=S.stage.filter(x=>x.type==='Location')}
  }
  if(!locations().length)finish(true,'Seluruh lokasi runtuh dilewati! Kalian berhasil lolos dari Carn Dûm!');
  return
 }
 if(n&&(S.noQuestProg||(S.sc===8&&isNight()))){note((S.sc===8&&isNight()?'Nightfall':'Lost in the Dark')+' menghalangi kemajuan misi pada fase ini.');return}
 if(n&&enemies().some(by(517)))n=Math.max(0,n-1);
 if(n&&S.stage.some(by(504))&&!S.forbiddenUsed){
  let fd=S.stage.find(by(504)),take=Math.min(2,n,fd.quest_points-fd.p);
  S.forbiddenUsed=true;n-=take;if(take>0)yield* progress(take,fd);if(!n)return
 }
 if(n&&(S.stage.some(by(173))||S.stage.some(by(415))||S.stage.some(by(466)))){
  let lim=S.stage.some(by(415))?3:S.stage.some(by(173))?4:5;
  let cap=Math.max(0,lim-(S.qProgRound||0));
  if(n>cap)n=cap;
 }
 if(n&&S.currentQuest){
  let sq=S.currentQuest;
  if(sq.i===541){sq.d=Math.max(0,(sq.d||0)-n);S.qProgRound=(S.qProgRound||0)+n;note('Protect the Innocent memulihkan '+n+' luka (sisa '+sq.d+').');return}
  if(sq.i===526&&n>0){S.furiousDefDrop=true;if(S.stage.some(by(515)))flipThaurdirBoard()}
  let sqGoal=(sq.quest_points||0)+(S.stage.some(by(507))?2:0);
  let k=Math.min(n,sqGoal-sq.p);sq.p+=k;S.qProgRound=(S.qProgRound||0)+k;fx('progress',sq,k);note(sq.name+' +'+k+' kemajuan ('+sq.p+'/'+sqGoal+').');
  if(sq.p>=sqGoal)yield* defeatSideQuest(sq);
  return
 }
 if(n&&S.q===386){
  let cnt=Math.min(n,S.questCaptured?.length||0);
  if(cnt>0){let picked=S.questCaptured.splice(0,cnt);rescueCapturedSolo(picked)}
  if(!(S.questCaptured?.length))yield* check();
  return
 }
 if(n&&![120,124,144,378,385,391,396].includes(S.q)){
 S.progress+=n;S.qProgRound=(S.qProgRound||0)+n;fx('progress',null,n);note(C[S.q].name+' +'+n+' kemajuan.');
 if(S.q===126&&S.prison&&(yield* yes('Bebaskan tawanan',S.prison.name+' akan menerima 1 luka. Nazgûl akan muncul.','Bebaskan'))){
 let h=S.prison;pushCause(126,'Penyelamatan');S.prison=null;S.team.push(h);yield* damage(h,1);popCause();applyEffect(109,()=>S.stage.push(card(109)));note('Nazgûl memasuki area ancaman.')}
 yield* check()
 }}
function* check(...v){let [c,k,j]=v;return yield* caused('Tahap misi',do_check(...v),'Misi','Jika syarat tahap terpenuhi, lanjutkan ke tahap baru. Kelebihan kemajuan tidak ikut pindah.')}
function* do_check(){
 let q=S.q;
 if(S.setting)return;
 if(q===386){
  if((S.questCaptured?.length||0)>0)return;
  S.q=387;S.progress=0;fx('quest',null,0);note('Tahap baru · Flight from Mount Gram!');
  for(let id of [472,471])S.stage.push(takeAside(id));
  C.forEach((c,i)=>{if(c.category==='encounter'&&c.encounter_set==='Angmar Orcs')for(let m=0;m<(S.easy?c.easy:c.copies);m++)S.enc.push(card(i))});
  shuffle(S.enc);yield* reveal();return
 }
 if(S.progress<goal()||q===120||q===144||[378,385,391,396,397].includes(q)||q===124&&enemies().length||q===122&&enemies().some(by(93))||q===121&&enemies().some(by(75))||q===125&&!held()||q===126&&(held()<3||S.prison)||q===127&&enemies().some(by(109))||q===140&&!S.victory.some(by(152))||q===141&&enemies().some(by(157))||q===145&&enemies().some(by(165))||q===377&&(enemies().some(by(409))||!S.team.some(by(398)))||q===379&&locations().some(by(418))||q===381&&enemies().some(e=>e.i===425&&life(e)>0)||q===384&&enemies().some(by(460))||q===387&&locations().some(by(472))||q===392&&enemies().some(e=>e.i===501&&life(e)>0)||q===394&&enemies().some(e=>e.i===515||e.i===407))return;
 note(C[q].name+' selesai.');
 if([121,124,127,141,145,377,379,381,384,387,390,392].includes(q))finish(true,'Kalian menuntaskan '+scenarios[S.sc]+'!');
 let m=S.team.find(by(131));if(m?.t&&(yield* yes('Mendor','Tahap misi selesai. Siapkan Mendor dan tarik 1 kartu?')))applyEffect(131,()=>{untap(m);draw(1)})
 S.q=q===119?(rand()<.5?120:121):q+1;S.progress=0;S.questExtraQP=0;note('Tahap baru · '+C[S.q].name);fx('quest',null,0);
 if(S.q===381){
  let th=takeAside(425);S.stage.push(th);
  if(S.campaign){let tb=[552,553,554][Math.floor(rand()*3)];th.a.push(card(tb));S.thaurdirBurden=tb;note('Beban '+C[tb].name+' melekat pada Thaurdir!')}
  yield* reveal();
 }
 if(S.q===383){
  S.enc.push(...S.ed.splice(0));shuffle(S.enc);
  let w=S.enc.find(x=>x.type==='Enemy'&&trait(x,'Warg'));if(w){pull(S.enc,w);S.stage.push(w)}
 }
 if(S.q===384){
  if(!S.isNight){S.isNight=true;let db=S.stage.find(by(402));if(db)S.stage[S.stage.indexOf(db)]=card(403)}
  S.stage.push(takeAside(460));
 }
 if(S.q===389||S.q===390){
  S.enc.push(...S.ed.splice(0));shuffle(S.enc);
  let sq=S.enc.find(x=>x.type==='Encounter Side Quest');if(sq){pull(S.enc,sq);yield* revealed(sq,null)}
 }
 if(S.q===394){
  let shCnt=sum(enemies(),e=>e.sh.length);if(shCnt)threat(shCnt);
  if(S.stage.some(by(515)))flipThaurdirBoard();
 }
 if(S.q===396){
  S.questGear=[];S.stage.push(takeAside(527));
  if(S.loc)S.stage.push(S.loc);S.loc=takeAside(528);
  reanimateCardSolo(S.deck.shift());
 }
 if(S.q===120){
 let a=S.enc.concat(S.ed).filter(c=>trait(c,'Spider')).sort((a,b)=>Number(b.i===75)-Number(a.i===75)||b.i-a.i);
 let c=yield* pick('Pilih laba-laba','Cari di dek atau tumpukan buangan. Kalahkan Ungoliant’s Spawn untuk menang.',a.filter((c,i)=>a.findIndex(by(c.i))===i));
 if(c){pull(S.enc,c);pull(S.ed,c);S.stage.push(c);shuffle(S.enc);note(c.name+' masuk area ancaman.')}
 }
 if(S.q===124){S.setting=true;yield* reveal();yield* reveal();S.setting=false;yield* check()}
 if(S.q===140){
 let loc=yield* searchEnc(x=>x.type==='Location'&&trait(x,'Forest'),'Mirkwood Forest','Pilih 1 lokasi Forest untuk ditambahkan ke area ancaman.',true);
 if(loc){S.stage.push(loc);fx('reveal',loc);note(loc.name+' masuk area ancaman.')}
 }
 if(S.q===141){
 let boss=takeAside(157);S.stage.push(boss);fx('reveal',boss);note('Goblin Troop memasuki area ancaman!')
 }
 if(S.q===143){
 let boss=takeAside(165);S.stage.push(boss);fx('reveal',boss);note('Goblin Chieftain memasuki area ancaman!');
 let foe=yield* searchEnc(x=>x.type==='Enemy','Surprise Attack','Cari 1 musuh dari dek pertemuan ke area ancaman.',false);
 if(foe){S.stage.push(foe);fx('reveal',foe);note(foe.name+' masuk area ancaman.')}
 }
 if(S.q===144){
 let boss=enemies().find(by(165));
 if(boss){clearShadows(boss);pull(S.stage,boss);pull(S.fight,boss);clean(boss);S.aside.push(boss);note('Goblin Chieftain mundur dan disisihkan sementara.')}
 let pillar=takeAside(166);S.stage.push(pillar);fx('reveal',pillar);note('Cracked Pillar memasuki area ancaman!')
 }
}
function* exhaust(n,why){
 while(n--&&ready().length){let c=yield* pick(why,'Pilih karakter untuk dilelahkan'+(n?' (tersisa '+(n+1)+')':'')+'.',ready());c.t=true;note(c.name+' lelah.')}
}
function* engage(...v){let [c,k,j]=v;return yield* caused(c.i,do_engage(...v),'Pertemuan','Musuh keluar dari area ancaman dan menghadapi pemain. '+c.effect_summary)}
function* do_engage(e,optionalEng=false){
 pull(S.stage,e);S.fight.push(e);e.eng=true;S.engagedThisRound=true;note(e.name+' menghadapimu.');fx('hurt',e,0);
 for(let m of heroes().filter(x=>x.i===248&&!x.b.mablung)){m.b.mablung=true;change(m,1,true);note('Mablung (Respons) · +1 bekal!')}
 if(optionalEng)for(let h of heroes())for(let cg of h.a.filter(a=>a.i===257&&!a.t))if(yield* yes(cg.name,'Lelahkan Captain of Gondor agar '+h.name+' mendapat +1 Serangan & +1 Pertahanan sampai akhir ronde?')){cg.t=true;h.roundX=(h.roundX||0)+1;h.roundF=(h.roundF||0)+1}
 if(S.team.some(x=>x.unique&&trait(x,'Ranger'))&&S.team.some(x=>x.unique&&trait(x,'Warrior'))&&(yield* response(271,'Coney in a Trap: '+e.name+' tidak bisa menyerang sampai akhir ronde?'))){e.noAttackRound=true;note(e.name+' terperangkap Coney in a Trap!')}
 if(ready().some(x=>trait(x,'Scout')||trait(x,'Ranger'))&&locations().length&&(yield* response(364,'Expert Trackers: lelahkan Scout/Ranger untuk +'+(e.threat||0)+' kemajuan lokasi?'))){
  let sc=yield* pick('Expert Trackers','Pilih Scout/Ranger.',ready().filter(x=>trait(x,'Scout')||trait(x,'Ranger')));
  let lc=yield* pick('Expert Trackers','Pilih lokasi.',locations());
  if(sc&&lc){sc.t=true;yield* progress(e.threat||0,lc)}
 }
 if(heroes().some(h=>trait(h,'Dúnedain'))&&S.hand.some(x=>x.i===370&&canEnter(x))&&sum(heroes(),h=>h.r)>=1){
  let rc=S.hand.find(x=>x.i===370&&canEnter(x));
  if(rc&&(yield* yes(rc.name,'Bayar 1 bekal untuk memasukkan Ranger of Cardolan dari tangan (kocok ke dek akhir ronde)?','Masukkan (1 bekal)'))){
   yield* pay(rc,1);yield* enter(rc,S.hand);rc.cardolanTemp=true
  }
 }
 if(e.i===87)applyEffect(87,()=>e.rush=(e.rush||0)+1,'Wajib','Mendekat membuat serangannya naik 1 hingga akhir ronde.');
 if(e.i===74)yield* damage(yield* pick(e.name,'Satu pahlawan harus menerima 5 luka.',heroes()),5);
 if(e.i===135)yield* exhaust(2,e.name);
 if(e.i===147)yield* exhaust(1,e.name);
 if(e.i===161&&S.enc.length){
 let top=S.enc.shift();
 if(top.type==='Enemy'&&trait(top,'Goblin')){note('Wild Wargs (Wajib) · '+top.name+' langsung menghadapimu!');yield* engage(top)}
 else{S.ed.push(top);note('Wild Wargs (Wajib) · Buang '+top.name+' (bukan Goblin).')}
 }
 if(e.i===179){
 let sn=yield* searchEnc(x=>x.i===158,'Stalking Goblin','Goblin Sniper ditambahkan ke area ancaman.',true);
 if(sn){S.stage.push(sn);fx('reveal',sn);note('Stalking Goblin memanggil '+sn.name+' ke area ancaman!')}
 }
 for(let ec of S.team.filter(x=>x.i===573&&x.t))untap(ec);
 if(e.i===417&&!S.setting){deal(e);yield* enemyAttack(e);clearShadows(e)}
 if(e.i===426){let costSum=0;for(let m=0;m<2&&S.deck.length;m++){let mc=S.deck.shift();costSum+=cardCostVal(mc);yield* millCard(mc)}if(costSum&&S.team.length)yield* damage(heroes()[0]||S.team[0],costSum)}
 if(e.i===452){let ud=S.ed.findLast(x=>x.type==='Enemy'&&trait(x,'Undead'));if(ud){pull(S.ed,ud);yield* engage(ud)}}
 if(e.i===460){let wCnt=S.fight.filter(x=>trait(x,'Warg')).length;if(wCnt)yield* exhaust(wCnt,e.name)}
 if(e.i===464&&S.team.length){let t=yield* pick(e.name,'Berikan '+(isNight()?2:1)+' luka pada 1 karakter.',S.team);if(t)yield* damage(t,isNight()?2:1)}
 if(e.i===489){let cand=[...S.team].slice(0,3);for(let ch of cand)yield* damage(ch,1)}
 if(e.i===503){S.progress=Math.max(0,S.progress-2);for(let sq of S.stage.filter(isSideQuest))sq.p=Math.max(0,sq.p-2)}
}
function orc(){

 if(S.deck.length){let g=card(138);g.backing=S.deck.shift();S.fight.push(g);g.eng=true;note('Orc Guard menghadangmu.')}}
function recycle(){if(!S.enc.length&&S.phase===2&&S.ed.length){S.enc=shuffle(S.ed.splice(0));note('Dek pertemuan dikocok kembali.')}}
function* reveal(obj=null){
 recycle();let c=S.enc.shift();if(!c)return;
 return yield* caused(c.i,revealed(c,obj),'Saat dibuka')
}
function* revealed(c,obj){
 let i=c.i;note('Terungkap · '+c.name);fx('reveal',c);
 if(i===323){
  note('Ranger of the North (Encounter · Surge) bergabung!');
  if(canEnter(c))S.team.push(c);
  let opts=[...(enemies().length?[opt('Beri 2 luka ke musuh',1)]:[]),...(locations().length?[opt('Beri 2 kemajuan ke lokasi',2)]:[])];
  if(opts.length){let ch=opts.length===1?opts[0].v:yield* ask(c.name,'Pilih efek Ranger of the North:',opts);
   if(ch===1){let e=yield* pick(c.name,'Beri 2 luka ke musuh.',enemies());if(e)yield* damage(e,2)}
   else{let l=yield* pick(c.name,'Beri 2 kemajuan ke lokasi.',locations());if(l)yield* progress(2,l)}
  }
  yield* reveal(obj);recycle();return
 }
 if(objective(c)||c.safe){S.stage.push(c);if(obj)yield* reveal(obj);yield* reveal(c);return}
 if(!cancelBlocked()&&S.victory.some(v=>v.name===c.name)&&(yield* response(368,'The Door is Closed!: batalkan & buang '+c.name+' karena sudah ada di Victory Display?'))){S.ed.push(c);note('The Door is Closed! membatalkan '+c.name+'!');recycle();return}
 if(c.type==='Enemy'&&!cancelBlocked()&&heroes().some(h=>!h.t&&(trait(h,'Dúnedain')||trait(h,'Ranger')))&&(yield* response(367,'Quick Ears: lelahkan pahlawan Dúnedain/Ranger untuk mengocok kembali '+c.name+' dan buka kartu pengganti?'))){
  let h=yield* pick('Quick Ears','Pilih pahlawan.',heroes().filter(x=>!x.t&&(trait(x,'Dúnedain')||trait(x,'Ranger'))));
  if(h){h.t=true;S.enc.push(c);shuffle(S.enc);yield* reveal(obj);recycle();return}
 }
 let treach=c.type==='Treachery',surge=!!c.surge||[92,104,113,136,159,180,181].includes(i);
 if(treach&&trait(c,'Weather')&&S.q===378&&!S.weatherSurgedRound){S.weatherSurgedRound=true;surge=true}
 if(c.type==='Enemy'&&trait(c,'Undead')&&S.loc?.i===431&&!S.undeadSurgedRound){S.undeadSurgedRound=true;surge=true}
 if(i===440&&questCardsInPlay()===1)surge=true;
 if(i===502&&(S.currentQuest?S.currentQuest.p:S.progress)>=1)surge=true;
 if(!treach){
  c.time=c.time_x||0;
  if(S.sc===9&&c.capture_x)captureCardsTo(c,c.capture_x);
  S.stage.push(c);if(obj)obj.guard=c;
  if(c.type==='Encounter Side Quest'){
   for(let ia of S.team.filter(x=>x.i===398&&x.t))untap(ia);
   if(i===416){let ia=S.team.find(by(398));if(ia){ia.underRescue=true;pull(S.team,ia);S.capturedIarion=ia;note('Rescue Iârion! Iârion ditawan di bawah misi sampingan ini (Waktu 4)!')}}
   if(i===438){let oe=S.enc.concat(S.ed).find(x=>x.type==='Enemy'&&trait(x,'Orc'));if(oe){pull(S.enc,oe);pull(S.ed,oe);shuffle(S.enc);yield* engage(oe)}}
   if(i===443&&S.hand.length){c.stashedHand=S.hand.splice(0);note('Lost in the Wilderness menyembunyikan kartu tanganmu sampai misi ini selesai!')}
  }
  if(i===493&&!obj){let sf=S.enc.concat(S.ed).find(x=>x.safe);if(sf){pull(S.enc,sf);pull(S.ed,sf);shuffle(S.enc);sf.guard=c;S.stage.push(sf)}}
  if(i===435){if(allies().filter(x=>x.type==='Ally').length&&(yield* yes(c.name,'Buang 1 sekutu agar tidak membuka kartu pertemuan tambahan?','Buang sekutu'))){let al=yield* pick(c.name,'Pilih sekutu.',allies().filter(x=>x.type==='Ally'));if(al)yield* leave(al,'discard')}else surge=true}
  if(i===453){for(let cd of [...S.ed.filter(by(453))]){pull(S.ed,cd);S.stage.push(cd)}}
  if(i===461)enemies().filter(x=>trait(x,'Warg')).forEach(w=>modify(w,'r',1,461));
  if(c.type==='Enemy'&&trait(c,'Orc')&&S.loc?.i===418&&!S.setting){deal(c);yield* enemyAttack(c);clearShadows(c)}
  if(c.type==='Enemy'&&trait(c,'Undead')&&S.currentQuest?.i===512&&!S.setting){S.bonus+=(c.threat||0);yield* engage(c)}
 if(c.type==='Enemy'&&!noAttach(c)){let trap=S.stage.find(isTrap);if(trap){pull(S.stage,trap);c.a.push(trap);note(trap.name+' menjerat '+c.name+'!')}}
 if(c.type==='Enemy'&&trait(c,'Goblin')){let tunnels=S.stage.filter(by(170)).length;if(tunnels&&S.progress>0){S.progress=Math.max(0,S.progress-tunnels);note('Goblin Tunnels mengurangi '+tunnels+' kemajuan misi.')}}
 if(c.type==='Enemy'){let merry=ready().find(by(307));if(merry&&(c.threat||0)>0&&(yield* yes(merry.name,'Lelahkan Merry untuk menurunkan ancaman sebesar '+(c.threat||0)+'?'))){merry.t=true;threat(-(c.threat||0))}}
 if(c.type==='Enemy'&&questers().some(by(5))&&(yield* caused(5,damage(c,1))))return}
 if(S.phase===2)for(let h of heroes())for(let wf of h.a.filter(a=>a.i===233&&!a.t&&a.b.named===c.type)){wf.t=true;untap(h);note('Wingfoot menebak tepat ('+types[c.type]+') · '+h.name+' siap kembali!')}
 let doomedAmt=c.doomed||([110,113,163,180].includes(i)?1:0)+(i===502&&(S.currentQuest?S.currentQuest.p:S.progress)===0?2:0)+(trait(c,'Weather')&&S.loc?.i===493?1:0);
 if(doomedAmt)applyEffect(i,()=>threat(doomedAmt),'Doomed','Doomed '+doomedAmt+' menaikkan ancaman pemain.');
 if(treach&&trait(c,'Weather'))for(let wh of S.stage.filter(by(419)))wh.r=(wh.r||0)+1;
 let cancel=false;
 if(treach&&S.loc?.safe){cancel=true;note('Lokasi Safe mengabaikan efek Saat dibuka dari '+c.name+'!')}
 if(!cancel&&!cancelBlocked()&&i!==162&&i!==413&&(treach||[73,75,80,89,160].includes(i))){
  let pend=gear().find(by(540));
  if(pend&&(yield* yes(pend.name,'Masukkan Iârion’s Pendant ke Victory Display untuk membatalkan efek '+c.name+'?'))){let host=board().find(x=>x.a.includes(pend));if(host)pull(host.a,pend);S.victory.push(pend);cancel=true}
  if(!cancel)cancel=yield* response(64,'Batalkan efek '+c.name+'. '+c.effect_summary);
  let el=ready().find(by(7));
  if(treach&&!cancel&&el&&(yield* yes('Eleanor',c.name+' · '+c.effect_summary+' Batalkan dan buka pengganti?','Batalkan efek'))){
   applyEffect(7,()=>el.t=true);if(locations().some(by(448)))threat(2);S.ed.push(c);explain('Eleanor','Respons',[c.name+' dibatalkan dan diganti.'],C[7].effect_summary,7);yield* reveal(obj);if(surge){explain(c.name,'Surge',['Buka satu kartu pertemuan tambahan.'],'Surge tetap berlaku meski teks Saat dibuka dibatalkan.',i);yield* reveal()}recycle();return}
  if(cancel&&treach&&locations().some(by(448)))threat(2);
 }
 if(cancel)explain('A Test of Will','Respons',['Efek saat '+c.name+' dibuka dibatalkan. Kata kunci tetap berlaku.'],C[64].effect_summary,64);
 let keep=false;
 if(!cancel)switch(i){
 case 73:yield* exhaust(1,c.name);break;
 case 75:questers().forEach(k=>modify(k,'w',-1,75));break;
 case 78:{let events=S.hand.filter(k=>k.type==='Event');for(let k of events)S.bin.push(pull(S.hand,k));if(events.length)note('Peristiwa dibuang · '+events.map(x=>x.name).join(', '));break}
 case 79:case 156:yield* attach(yield* pick(c.name,'Pilih pahlawan yang harus membayar 2 bekal untuk pulih saat pemulihan.',heroes()),c);keep=true;break;
 case 80:yield* damage(yield* pick(c.name,'Pilih peserta misi yang menerima 2 luka.',questers()),2);break;
 case 83:case 154:{let a=S.stage.filter(x=>!objective(x)&&x.i!==167);if(!S.stage.length)surge=true;else a.forEach(x=>modify(x,'r',1,i));break}
 case 84:yield* splash(tired(),1);break;
 case 89:{let k=yield* pick(c.name,'Keluarkan satu karakter dari misi. Ia tetap lelah.',questers());if(k)k.q=false;break}
 case 97:S.progress=Math.max(0,S.progress-4);break;
 case 101:yield* reveal();break;
 case 105:if(S.threat>=35)yield* splash([...S.team],1);break;
 case 106:threat(S.team.length-questers().length);break;
 case 107:{S.stage.filter(x=>x.type==='Location').forEach(x=>modify(x,'r',1,107));if(S.stage.some(x=>x.type==='Location')&&S.threat>=35&&S.hand.length)S.bin.push(pull(S.hand,yield* pick(c.name,'Buang satu kartu tangan.',S.hand)));break}
 case 111:S.bonus++;break;
 case 112:S.iron.push(c);keep=true;explain(c.name,'Saat dibuka',['Seluruh tarikan berikutnya akan dibatalkan, walau mencakup beberapa kartu.'],c.effect_summary,i);break;
 case 136:{let a=heroes().filter(h=>h.d===Math.max(...heroes().map(k=>k.d)));let canExhaust=hurt().length>0&&hurt().every(k=>!k.t);let h=yield* ask(c.name,canExhaust?'Pilih dampak racun.':'Tidak bisa melelahkan seluruh karakter terluka. Pilih pahlawan dengan luka terbanyak.',[...(canExhaust?[opt('Lelahkan semua yang terluka',null)]:[]),...pickCards(a,()=>'+2 luka')]);if(h)yield* damage(h,2);else S.team.filter(k=>k.d).forEach(k=>k.t=true);break}
 case 155:{if(S.fight.length){let e=S.fight.length===1?S.fight[0]:yield* pick(c.name,'Kembalikan 1 musuh yang terlibat ke area ancaman.',S.fight);pull(S.fight,e);e.eng=false;S.stage.push(e);note(e.name+' kembali ke area ancaman.')}else{surge=true;threat(1)}break}
 case 160:{if(S.deck.length){let top=S.deck.shift();S.bin.push(top);let v=cardCostVal(top);if(v)modify(c,'r',v,160);note(c.name+' membuang '+top.name+' (biaya '+v+') · Ancaman +'+v+'.')}break}
 case 162:{let g=yield* searchEnc(x=>x.type==='Enemy'&&trait(x,'Goblin'),c.name,'Pilih 1 musuh Goblin dari dek/buangan pertemuan untuk langsung dihadapi.',true);if(g)yield* engage(g);break}
 case 163:{let qs=questers();if(qs.length){let ch=yield* ask(c.name,'Pilih dampak Eyes in the Dark.',[opt('Ancaman +'+qs.length,null),...pickCards(qs,()=>'Buang peserta misi')]);if(ch)yield* leave(ch,'discard');else threat(qs.length)}break}
 case 164:{let k=yield* pick(c.name,'Berikan 2 luka pada 1 karaktermu.',S.team);if(k)yield* damage(k,2);break}
 case 176:{let pool=ready().length?ready():S.team;let k=yield* pick(c.name,'Lelahkan 1 karakter lalu buang kartu teratas dekmu. Jika biaya ≥ sisa nyawa, buang karakter itu.',pool);if(k){k.t=true;if(S.deck.length){let top=S.deck.shift();S.bin.push(top);let cv=cardCostVal(top);note(c.name+' membuang '+top.name+' (biaya '+cv+') melawan '+life(k)+' sisa nyawa.');if(cv>=life(k))yield* leave(k,'discard')}}break}
 case 177:{let ct=caveTorch();if(ct&&!ct.t&&(yield* yes(c.name,'Lelahkan Cave Torch agar masih bisa menaruh kemajuan misi fase ini?','Lelahkan Cave Torch'))){yield* exhaustCaveTorch(ct)}else{S.noQuestProg=true;note('Kemajuan tidak dapat ditaruh pada misi aktif sampai akhir fase.')}break}
 case 178:{let h=yield* pick(c.name,'Pasang Watchful Eyes pada salah satu pahlawanmu.',heroes());if(h){yield* attach(h,c);keep=true}break}
 case 180:{if(yield* yes(c.name,'Tambahkan 1 bekal ke semua pahlawanmu dengan menaikkan ancaman +5?','+1 Bekal & +5 Ancaman')){heroes().forEach(h=>change(h,1));threat(5)}break}
 case 181:{let maxT=Math.max(...heroes().map(h=>h.threat_cost));let hs=heroes().filter(h=>h.threat_cost===maxT);let h=hs.length===1?hs[0]:yield* pick(c.name,'Pasang Guilty Conscience pada pahlawan dengan ancaman awal tertinggi.',hs);if(h){yield* attach(h,c);keep=true}break}
 // MEC108 Treacheries
 case 413:{if(will()>danger()&&S.stage.some(x=>x.type==='Enemy')){for(let e of [...S.stage.filter(x=>x.type==='Enemy')]){deal(e);yield* enemyAttack(e);clearShadows(e)}}else{let ow=yield* searchEnc(by(409),c.name,'Orc War Party ditambahkan ke area ancaman.',true);if(ow)S.stage.push(ow)}break}
 case 414:{if(S.fight.length){let e=S.fight.length===1?S.fight[0]:yield* pick(c.name,'Kembalikan 1 musuh ke area ancaman.',S.fight);pull(S.fight,e);e.eng=false;S.stage.push(e)}else{surge=true;threat(1)}break}
 case 423:{let x=questCardsInPlay();for(let m=0;m<x&&S.team.length;m++){let t=yield* pick(c.name,'Berikan 1 luka ('+(m+1)+'/'+x+').',S.team);if(t)yield* damage(t,1)}hurt().forEach(h=>h.t=true);break}
 case 433:{let qs=questers();if(qs.length&&(yield* ask(c.name,'Pilih dampak Unnatural Fog:',[opt('Buang '+qs.length+' kartu teratas dek',1),opt('Keluarkan semua peserta dari misi',2)]))===1){for(let m=0;m<qs.length&&S.deck.length;m++)yield* millCard(S.deck.shift())}else qs.forEach(h=>h.q=false);break}
 case 441:{let sq=S.enc.concat(S.ed).find(x=>x.type==='Encounter Side Quest');if(sq){pull(S.enc,sq);pull(S.ed,sq);shuffle(S.enc);yield* revealed(sq,null)}break}
 case 442:{let x=questCardsInPlay();for(let m=0;m<x;m++)yield* reveal();break}
 case 444:{for(let q of [...questers()])yield* damage(q,1);break}
 case 445:questers().filter(x=>x.d>0).forEach(x=>x.q=false);break;
 case 446:{if(heroes().length){let h=yield* pick(c.name,'Berikan 1 luka pada 1 pahlawan.',heroes());if(h)yield* damage(h,1)}(S.questGear??=[]).push(c);keep=true;break}
 case 450:if(S.loc)threat(risk(S.loc));break;
 case 454:{let uds=enemies().filter(x=>trait(x,'Undead'));if(uds.length)uds.forEach(u=>{u.roundX=(u.roundX||0)+1;u.roundF=(u.roundF||0)+1;modify(u,'r',1,454)});else surge=true;break}
 case 456:{let typesSet=new Set();for(let m=0;m<3&&S.deck.length;m++){let mc=S.deck.shift();typesSet.add(mc.type);yield* millCard(mc)}S.bonus+=2*typesSet.size;break}
 case 457:{for(let al of [...allies().filter(x=>x.type==='Ally'&&S.bin.some(b=>b.name===x.name))])yield* leave(al,'discard');break}
 case 458:(S.questGear??=[]).push(c);keep=true;break;
 case 469:{if(isNight())threat(4);else yield* flipDayNightSolo();break}
 case 470:{let realAl=allies().filter(x=>x.type==='Ally');if(realAl.length&&(yield* yes(c.name,'Buang sekutu berbiaya tertinggi alih-alih mencari Warg?','Buang sekutu'))){realAl.sort((a,b)=>cardCostVal(b)-cardCostVal(a));yield* leave(realAl[0],'discard')}else{let w=yield* searchEnc(x=>x.type==='Enemy'&&trait(x,'Warg'),c.name,'Cari 1 musuh Warg ke area ancaman.',true);if(w)S.stage.push(w)}break}
 case 479:{S.roundEngDelta=(S.roundEngDelta||0)-10;enemies().forEach(e=>e.roundX=(e.roundX||0)+1);if(!enemies().length){let e=yield* searchEnc(x=>x.type==='Enemy',c.name,'Cari 1 musuh ke area ancaman.',true);if(e)S.stage.push(e)}break}
 case 480:{if(tired().some(x=>x.q)&&(yield* yes(c.name,'Keluarkan semua karakter lelah dari misi agar tidak menerima 1 luka?','Keluarkan dari misi')))tired().forEach(x=>x.q=false);else yield* splash([...tired()],1);break}
 case 481:{let realAl=allies().filter(x=>x.type==='Ally'),encH=field().sort((a,b)=>risk(b)-risk(a))[0];if(realAl.length&&encH){let al=yield* pick(c.name,'Pilih sekutu yang ditawan di bawah '+encH.name+'.',realAl);if(al){pull(S.team,al);clean(al);(encH.captured??=[]).push(al)}}break}
 case 482:{if(S.captured?.length){let tc=S.captured.shift();S.bin.push(tc);threat(cardCostVal(tc))}else threat(2);break}
 case 495:{let hi=S.stage.filter(x=>x.type==='Enemy'&&encCost(x)>S.threat);if(hi.length&&(yield* yes(c.name,'Hadapi musuh di area ancaman dengan 2 bayangan?','Hadapi'))){let e=hi[0];yield* engage(e);deal(e);deal(e)}else{let tg=yield* searchEnc(x=>x.type==='Enemy'&&(trait(x,'Troll')||trait(x,'Giant')),c.name,'Cari musuh Troll/Giant ke area ancaman.',true);if(tg)S.stage.push(tg)}break}
 case 496:{let h=(heroes().filter(x=>x.t)[0]||heroes()[0]);if(h){yield* attach(h,c);keep=true}break}
 case 508:{let sqs=S.stage.filter(isSideQuest);if(sqs.length)S.currentQuest=sqs[0];break}
 case 509:{yield* splash([...tired()],1);if(S.threat>=35)for(let a of [...gear().filter(x=>x.t&&!permanent(x))])yield* detach(a);break}
 case 510:{let top3=S.enc.splice(0,3),x=sum(top3,k=>k.threat||0);S.ed.push(...top3);if(S.progress>=x&&(yield* yes(c.name,'Kurangi '+x+' kemajuan misi agar tidak menerima '+x+' luka?','Kurangi kemajuan')))S.progress-=x;else if(x&&S.team.length)yield* damage(heroes()[0]||S.team[0],x);break}
 case 511:{yield* exhaust(1,c.name);S.questExtraQP=(S.questExtraQP||0)+6;(S.questGear??=[]).push(c);keep=true;break}
 case 523:{if(S.hand.length){let rc=S.hand.splice(Math.floor(rand()*S.hand.length),1)[0];S.bin.push(rc);for(let cp of [...S.deck.filter(x=>x.name===rc.name)])S.bin.push(pull(S.deck,cp));shuffle(S.deck)}break}
 case 524:{let mx=S.bin.length?Math.max(0,...S.bin.map(cardCostVal)):0;if(mx&&questers().length)yield* damage(questers()[0],mx);break}
 case 525:{let nowT=flipThaurdirBoard();if(nowT?.i===515)surge=true;else if(nowT?.i===407&&!S.setting){deal(nowT);yield* enemyAttack(nowT);clearShadows(nowT)}break}
 case 536:{let realAl=allies().filter(x=>x.type==='Ally');if(realAl.length){realAl.sort((a,b)=>cardCostVal(b)-cardCostVal(a));let al=realAl[0];pull(S.team,al);clean(al);reanimateCardSolo(al)}break}
 case 537:{let hs=heroes().filter(h=>!has(h,537));if(hs.length){yield* attach(hs[0],c);keep=true}break}
 case 538:{(S.questGear??=[]).push(c);keep=true;let cnt=(S.questGear||[]).filter(by(538)).length;for(let m=0;m<cnt&&S.deck.length;m++)reanimateCardSolo(S.deck.shift());break}
 case 567:{if(heroes().some(h=>!h.t)&&(yield* yes(c.name,'Lelahkan 1 pahlawan agar tidak menaikkan ancaman +3?','Lelahkan pahlawan'))){let h=yield* pick(c.name,'Pilih pahlawan.',heroes().filter(x=>!x.t));if(h)h.t=true}else threat(3);break}
 }
 if(!cancel&&treach&&trait(c,'Sorcery')){
  for(let tb of gear().filter(x=>[552,553,554].includes(x.i))){
   let host=board().find(h=>h.a.includes(tb));
   if(host&&host.type==='Enemy'&&heroes().length){pull(host.a,tb);heroes()[0].a.push(tb);note(tb.name+' berpindah mengutuk '+heroes()[0].name+'!')}
  }
  let th=enemies().find(x=>[425,501,515,407].includes(x.i));
  if(th&&!S.setting){
   if(th.i===515)enemies().forEach(e=>deal(e));
   else{if(th.i===501||th.i===407)th.d=Math.max(0,th.d-3);deal(th);yield* enemyAttack(th);clearShadows(th)}
  }
 }
 if(treach&&!keep)S.ed.push(c);
 if(surge){explain(c.name,'Surge',['Buka satu kartu pertemuan tambahan.'],'Surge tetap berlaku meski teks Saat dibuka dibatalkan.',i);yield* reveal()}
 recycle()
}


function* enter(...v){let [c,k,j]=v;return yield* caused(c.i,do_enter(...v),'Masuk',undefined)}
function* do_enter(c,from,temp=false,playedFromHand=false){
 pull(from,c);S.team.push(c);c.temp=temp;c.enteredRound=S.round;if([326,327,359].includes(c.i))c.t=true;note(c.name+' bergabung'+(temp?' sampai akhir fase':'')+'.');fx('play',c);
 if(c.type==='Ally'&&trait(c,'Silvan')&&S.team.some(by(218))){c.roundW=(c.roundW||0)+1;c.roundX=(c.roundX||0)+1;c.roundF=(c.roundF||0)+1;note('Celeborn memberi '+c.name+' +1/+1/+1 sampai akhir ronde!')}
 if(playedFromHand&&trait(c,'Dwarf')){
  if(S.team.some(by(211))){threat(-1);note('Nori (Respons) · Ancaman −1!')}
  for(let ld of gear().filter(a=>a.i===203&&!a.t))if(S.deck.length&&S.loc?.i!==86&&(yield* yes(ld.name,'Lelahkan Legacy of Durin untuk menarik 1 kartu?'))){ld.t=true;draw(1)}
 }
 let k;
 switch(c.i){
 case 14:k=yield* pick(c.name,'Tarik satu musuh ke hadapanmu.',S.stage.filter(x=>x.type==='Enemy'),true);if(k)yield* engage(k);break;
 case 15:k=yield* pick(c.name,'Tambahkan 1 kemajuan pada lokasi pilihan.',locations(),true);if(k)yield* caused(15,progress(1,k));break;
 case 17:{let orcs=enemies().filter(x=>trait(x,'Orc'));if(orcs.length&&(yield* yes(c.name,'Berikan 1 luka kepada tiap musuh Orc?')))yield* caused(17,splash(orcs,1));break}
 case 28:if(from===S.hand&&!temp){k=S.bin.findLast(x=>x.type==='Attachment');if(k&&(yield* yes(c.name,'Ambil kembali '+k.name+' dari tumpukan buangan.')))S.hand.push(pull(S.bin,k))}break;
 case 30:k=yield* pick(c.name,'Lepas satu Condition.',gear().filter(a=>!permanent(a)&&([79,156,178,181].includes(a.i)||trait(a,'Condition'))).concat(S.iron),true);if(k)yield* detach(k);break;
 case 72:k=yield* ask('Gandalf','Pilih satu efek saat Gandalf masuk permainan.',[opt('Tarik 3 kartu',1),opt('Turunkan ancaman 5',2),...pickCards(enemies(),e=>'4 luka · tersisa '+life(e)+' nyawa'),opt('Lewati',null)]);
 if(k===1)applyEffect(72,()=>draw(3),'Respons');else if(k===2)applyEffect(72,()=>threat(-5),'Respons');else if(k)yield* caused(72,damage(k,4),'Respons');break;
 case 197:{
  for(let m=0;m<3&&S.deck.length;m++)yield* millCard(S.deck.shift());
  if(S.bin.length){k=yield* pick(c.name,'Pilih 1 kartu dari buangan untuk dikocok kembali ke dek.',S.bin,true);if(k){S.deck.push(pull(S.bin,k));shuffle(S.deck)}}
  break}
 case 198:if(playedFromHand&&S.team.filter(x=>trait(x,'Dwarf')).length>=5){k=yield* pick(c.name,'Tambahkan 2 bekal ke 1 pahlawan.',heroes(),true);if(k)change(k,2,true)}break;
 case 212:case 213:if(playedFromHand&&S.phase===1){let bro=S.deck.find(by(c.i===212?213:212));if(bro&&canEnter(bro)&&(yield* yes(c.name,'Cari '+bro.name+' dari dek dan langsung masukkan ke permainan?'))){shuffle(S.deck);yield* enter(bro,S.deck)}}break;
 case 222:if(S.deck.length){let top5=S.deck.slice(0,5).filter(x=>x.type==='Event');if(top5.length){k=yield* pick(c.name,'Ambil 1 Peristiwa dari 5 kartu teratas dek ke tangan.',top5,true);if(k){S.hand.push(pull(S.deck,k));fx('draw',k)}}shuffle(S.deck)}break;
 case 223:if(yield* yes(c.name,'Turunkan ancamanmu sebesar 1?'))threat(-1);break;
 case 224:if(heroes().some(h=>h.t)){k=yield* pick(c.name,'Siapkan 1 pahlawan.',heroes().filter(h=>h.t),true);if(k)untap(k)}break;
 case 226:{k=yield* pick(c.name,'Pilih 1 pahlawan yang tidak lelah saat ikut misi ronde ini.',heroes(),true);if(k){k.noExhaustQuest=true;note(k.name+' tidak akan lelah saat ikut misi ronde ini.')}break}
 case 227:{let sils=S.bin.filter(x=>x.type==='Ally'&&trait(x,'Silvan'));if(sils.length){k=yield* pick(c.name,'Kembalikan 1 sekutu Silvan dari buangan ke tangan.',sils,true);if(k)S.hand.push(pull(S.bin,k))}break}
 case 239:{let st=S.stage.filter(x=>x.type==='Enemy');if(st.length){k=yield* pick(c.name,'Berikan 1 luka pada musuh yang tidak terlibat denganmu.',st,true);if(k)yield* damage(k,1)}break}
 case 240:if(playedFromHand&&S.fight.length){let rCnt=S.team.filter(ranged).length;k=yield* pick(c.name,'Berikan '+rCnt+' luka (jumlah Ranged) pada musuh yang terlibat.',S.fight,true);if(k)yield* damage(k,rCnt)}break;
 case 250:if(S.deck.length){let top5=S.deck.slice(0,5).filter(x=>x.type==='Ally'&&trait(x,'Gondor'));if(S.threat>=40){for(let g of top5){S.hand.push(pull(S.deck,g));fx('draw',g)}if(top5.length)note(c.name+' (Valour) mengambil '+top5.length+' sekutu Gondor!')}else if(top5.length){k=yield* pick(c.name,'Ambil 1 sekutu Gondor dari 5 kartu teratas ke tangan.',top5,true);if(k){S.hand.push(pull(S.deck,k));fx('draw',k)}}shuffle(S.deck)}break;
 case 253:if(heroes().length>=2&&heroes().some(h=>h.r>0)){let src=yield* pick(c.name,'Pindahkan 1 bekal dari pahlawan ini...',heroes().filter(h=>h.r>0),true);if(src){let dst=yield* pick(c.name,'...ke pahlawan tujuan.',heroes().filter(h=>h!==src));if(dst){change(src,-1);change(dst,1,true)}}}break;
 case 255:{let hs=heroes().filter(h=>trait(h,'Gondor')||trait(h,'Noble'));if(hs.length){k=yield* pick(c.name,'Tambahkan 1 bekal ke pahlawan Gondor atau Noble.',hs,true);if(k)change(k,1,true)}break}
 case 281:if(playedFromHand&&S.loc&&S.stage.some(x=>x.type==='Location')){k=yield* pick(c.name,'Tukar lokasi aktif ('+S.loc.name+') dengan lokasi di area ancaman?',S.stage.filter(x=>x.type==='Location'),true);if(k){let old=S.loc;S.loc=pull(S.stage,k);S.stage.push(old);cue('travel',S.loc);note('West Road Traveller menukar lokasi aktif menjadi '+S.loc.name+'!')}}break;
 case 283:if(S.deck.length){let top10=S.deck.slice(0,10).filter(x=>x.type==='Attachment'&&trait(x,'Mount'));if(top10.length){k=yield* pick(c.name,'Ambil 1 perlengkapan Mount dari 10 kartu teratas dek ke tangan.',top10,true);if(k){S.hand.push(pull(S.deck,k));fx('draw',k)}}shuffle(S.deck)}break
 // MEC107 enter-play triggers
 case 314:if(S.deck.length){let top5=S.deck.slice(0,5).filter(x=>trait(x,'Signal'));if(top5.length){k=yield* pick(c.name,'Ambil 1 kartu Signal dari 5 kartu teratas dek.',top5,true);if(k){S.hand.push(pull(S.deck,k));fx('draw',k)}}shuffle(S.deck)}break;
 case 328:{let top5=S.enc.slice(0,5).filter(x=>x.type==='Enemy'&&!x.unique);if(top5.length){k=yield* pick(c.name,'Pilih musuh non-unik dari 5 teratas pertemuan untuk langsung dihadapi.',top5);if(k){pull(S.enc,k);yield* engage(k)}}else{note(c.name+' · Tidak ada musuh non-unik → Dúnedain Hunter dibuang.');yield* leave(c,'discard')}shuffle(S.enc);break}
 case 343:if(S.bin.length){let top=S.bin.pop();S.deck.push(top);shuffle(S.deck);note('Galadhrim Weaver mengocok '+top.name+' kembali ke dek.')}break;
 case 344:if(S.hand.length<3)draw(3-S.hand.length);break;
 case 356:heroes().forEach(h=>heal(h,1));break;
 case 358:if(S.fight.length)draw(S.fight.length);break
 }}
const able=c=>!c.t&&!has(c,115)&&![195,219,343].includes(c.i)&&!(S?.attacking?.i===492&&c.d>0),
canPlayAlly=()=>![125,126].includes(S.q)||!S.allyPlayed,
canHitStage=(h,e)=>h.i===8||has(e,270)||(S.forthEorlingas&&h.type==='Hero'&&trait(h,'Rohan'))||(S.q===394&&(e.i===515||e.i===407)),
strikeTargets=()=>S.fight.filter(()=>S.team.some(able)).concat(S.stage.filter(c=>(c.type==='Enemy'&&S.team.some(h=>able(h)&&canHitStage(h,c)))||(c.i===166&&S.team.some(able)))),
blockable=()=>S.fight.filter(e=>!e.done&&!e.b.feint&&!e.noAttackRound&&!has(e,32)&&!S.spears),
hurt=()=>S.team.filter(k=>k.d>0),handAllies=()=>S.hand.filter(k=>k.type==='Ally'&&canEnter(k)),
payable=c=>sources(c).length&&money(c)>=effectiveCost(c);
function targets(c){
 switch(c.i){
 case 32:return S.fight.filter(x=>!noAttach(x));
 case 35:case 46:return S.team;
 case 70:case 273:case 286:return locations();
 case 21:return allies().filter(k=>k.t);
 case 22:return heroes().filter(k=>!k.t&&heroes().some(h=>h.t));
 case 24:return handAllies();
 case 36:return hurt();
 case 38:return S.stage.filter(k=>k.type==='Enemy'&&!k.b.zero);
 case 39:return S.stage.filter(k=>k.type==='Location'&&!k.b.zero);
 case 47:return ready().filter(ranged);
 case 48:return blockable();
 case 49:return strikeTargets();
 case 65:return S.bin.filter(k=>k.type==='Ally'&&k.sphere!=='Neutral'&&canEnter(k)&&k.cost<=money(c));
 case 66:return S.fight;
 case 67:return S.bin.filter(k=>k.sphere==='Spirit');
 case 68:return S.dead;
 // MEC103-106 attachment & event targets
 case 201:return heroes().filter(h=>match(h,'Lore'));
 case 202:case 203:case 204:return heroes().filter(h=>trait(h,'Dwarf'));
 case 210:return heroes().filter(h=>trait(h,'Dwarf'));
 case 216:return S.team.filter(h=>trait(h,'Dwarf')&&!has(h,216));
 case 217:return heroes().filter(h=>!has(h,217));
 case 231:return heroes().filter(by(219));
 case 233:return heroes().filter(h=>trait(h,'Ranger'));
 case 235:return S.team;
 case 236:return blockable();
 case 238:return allies().filter(h=>trait(h,'Silvan'));
 case 241:return S.team.filter(h=>trait(h,'Silvan')&&ranged(h));
 case 242:return S.stage.filter(x=>x.type==='Enemy');
 case 243:return allies().filter(h=>trait(h,'Silvan'));
 case 244:return heroes().filter(by(245));
 case 257:return heroes().filter(h=>trait(h,'Warrior'));
 case 258:return heroes().filter(h=>!has(h,258));
 case 259:return heroes().filter(h=>trait(h,'Noble'));
 case 260:return heroes().filter(h=>trait(h,'Noble')&&!has(h,260));
 case 261:case 289:return heroes().filter(h=>trait(h,'Gondor'));
 case 262:return S.team.filter(h=>trait(h,'Gondor'));
 case 269:case 270:return null;
 case 272:return heroes();
 case 287:case 300:return heroes().filter(h=>match(h,'Tactics')||trait(h,'Rohan'));
 case 288:return heroes().filter(h=>trait(h,'Rohan'));
 case 290:return S.team.filter(h=>match(h,'Tactics')&&!has(h,290));
 case 298:return S.team.filter(h=>trait(h,'Rohan'));
 case 299:return heroes().filter(h=>trait(h,'Gondor')||trait(h,'Rohan'));
 // MEC107 attachment & event targets
 case 315:return heroes().filter(h=>trait(h,'Dúnedain'));
 case 316:return locations().filter(l=>!has(l,316));
 case 317:return heroes().filter(h=>trait(h,'Dúnedain')||trait(h,'Gondor'));
 case 332:return heroes().filter(h=>trait(h,'Noldor')||trait(h,'Silvan'));
 case 333:return heroes().filter(h=>sentinel(h)&&!has(h,333));
 case 334:return enemies().filter(e=>!noAttach(e)&&!has(e,334));
 case 336:return S.threat>=40?null:S.team.filter(h=>sentinel(h)&&h.t);
 case 338:return S.threat>=40?null:heroes();
 case 339:return S.stage.filter(x=>x.type==='Enemy');
 case 346:return heroes().filter(h=>trait(h,'Hobbit'));
 case 347:return heroes().filter(h=>match(h,'Spirit'));
 case 348:return heroes().filter(h=>(trait(h,'Dúnedain')||trait(h,'Noldor'))&&!has(h,348));
 case 349:return heroes().filter(h=>match(h,'Spirit')||trait(h,'Noldor'));
 case 351:return S.team.filter(h=>trait(h,'Noldor')||trait(h,'Silvan'));
 case 353:return S.team.filter(h=>!h.t&&(trait(h,'Noldor')||trait(h,'Dúnedain')));
 case 360:return S.team.filter(h=>trait(h,'Dúnedain')||trait(h,'Healer'));
 case 361:return S.stage.filter(x=>isSideQuest(x)&&!has(x,361));
 case 362:return S.team.filter(h=>trait(h,'Ranger')&&!has(h,362));
 case 371:return S.team;
 case 372:return null;
 case 373:return allies().filter(x=>x.unique);
 case 556:return S.team.filter(x=>x.unique);
 case 575:return S.team.filter(canHaveRestricted);
 default:return c.type==='Attachment'?heroes().filter(h=>!restricted(c)||canHaveRestricted(h)):null
 }}
function reason(c){
 let i=c.i;
 if([25,51,61,62,64,265,271,293,295,321,335,364,365,366,367,368].includes(i))return 'Kartu respons. Kamu akan ditawari saat pemicunya terjadi.';
 if([350,352].includes(i))return 'Hanya bisa dimainkan dari tumpukan buangan (via Kemampuan).';
 if(c.type!=='Event'&&S.phase!==1)return 'Turunkan saat fase Persiapan.';
 if(isSideQuest(c)&&S.stage.some(by(i)))return 'Misi sampingan ini sudah ada di area ancaman.';
 if(i===37&&S.loc?.i===86)return 'Enchanted Stream menutup tarikan kartu.';
 if(!canEnter(c))return 'Kartu unik ini sudah ada di meja.';
 if(c.type==='Ally'&&!canPlayAlly())return 'Batas satu sekutu per ronde.';
 if([38,39].includes(i)&&S.phase!==2||[48,236,292,339].includes(i)&&S.phase!==5||[237,294,319,322].includes(i)&&S.phase!==1)return 'Tunggu fase '+phases[[48,236,292,339].includes(i)?5:[237,294,319,322].includes(i)?1:2]+'.';
 if(i===322&&(!heroes().some(h=>trait(h,'Dúnedain'))||!(S.encounterSetAside||[]).length))return 'Butuh pahlawan Dúnedain & Ranger of the North cadangan.';
 if(i===324&&sources(c).filter(h=>h.r>0).length<3)return 'Butuh bekal dari 3 pahlawan berbeda.';
 if(i===318&&!S.fight.length)return 'Butuh minimal 1 musuh yang terlibat.';
 if(i===320&&!S.deck.some(isSideQuest))return 'Tidak ada Side Quest di dek.';
 if(i===363&&(!S.loc||S.loc.unique||!ready().some(h=>trait(h,'Ranger')||trait(h,'Scout'))))return 'Butuh lokasi aktif non-unik & Ranger/Scout siap.';
 if(i===372&&S.favorValar)return 'Favor of the Valar sudah terpasang (maks 1/pemain).';
 if(i===353&&(!S.team.some(h=>trait(h,'Noldor'))||!S.team.some(h=>trait(h,'Dúnedain'))))return 'Butuh karakter Noldor dan Dúnedain.';
 if(i===230&&!heroes().some(h=>trait(h,'Noldor')||trait(h,'Silvan')))return 'Butuh pahlawan Noldor atau Silvan.';
 if(i===235&&!S.team.some(h=>h.unique&&trait(h,'Noldor')))return 'Butuh karakter unik Noldor.';
 if(i===238&&S.treePeopleUsed)return 'The Tree People hanya 1× per fase.';
 if(i===206&&allies().filter(x=>!x.t).length<2)return 'Butuh minimal 2 sekutu siap.';
 if(i===209&&!heroes().some(h=>!h.t&&trait(h,'Dwarf')))return 'Butuh minimal 1 pahlawan Dwarf siap.';
 if(i===236&&!allies().some(h=>trait(h,'Silvan')))return 'Butuh sekutu Silvan untuk dikembalikan ke tangan.';
 if(i===237&&!allies().some(h=>trait(h,'Silvan')))return 'Belum ada sekutu Silvan di meja.';
 if(i===242&&!ready().some(ranged))return 'Butuh karakter Ranged yang siap.';
 if(i===243&&!S.fight.length)return 'Belum ada musuh yang terlibat.';
 if(i===263&&S.threat<40)return 'Ancaman harus ≥ 40.';
 if(i===291&&!S.team.some(h=>trait(h,'Rohan')))return 'Belum ada karakter Rohan.';
 if(i===301&&!S.team.some(h=>trait(h,'Rohan')&&h.a.some(a=>trait(a,'Mount'))))return 'Belum ada karakter Rohan bermount.';
 let need=i===207?1:i===215&&S.deck.length>=2?Math.max(0,effectiveCost(c)-2):effectiveCost(c);
 if(!sources(c).length)return 'Tidak ada pahlawan '+c.sphere+'.';
 if(money(c)<(c.cost==='X'?1:need))return 'Bekal kurang. Tersedia '+money(c)+' dari '+need+' yang dibutuhkan.';
 if(i===50&&sources(c).filter(k=>k.r).length!==3)return 'Butuh bekal dari tiga pahlawan.';
 if(i===132&&(S.support||!S.team.some(by(131)))||i===26&&!tired().length||i===47&&!S.fight.length||i===50&&!blockable().length||i===41&&!heroes().some(k=>k.d)||i===40&&!S.deck.length||i===63&&!S.bin.length||targets(c)?.length===0)return 'Belum ada sasaran yang sesuai.';
 return ''
}
function* use(...v){let [c,k,j]=v;return yield* caused(c.i,do_use(...v),'Mainkan',undefined)}
function* do_use(c){
 let i=c.i,options=targets(c),n=i===207?1:effectiveCost(c),k;
 if(options){
 k=yield* pick(c.name,i===24?'Pilih sekutu. Ia kembali ke tangan pada akhir fase.':i===22?'Lelahkan pahlawan ini untuk menyiapkan yang lain.':i===49?'Pilih musuh yang akan diserang.':'Pilih sasaran yang berpendar.',options,true,x=>i===65?x.cost+' bekal':i===20&&x.i===0?'Juga mendapat ikon Spirit':'');
 if(!k)return;
 if(i===65)n=k.cost;
 if(c.type==='Attachment')n=effectiveCost(c,null,k);
 }
 if(i===215&&S.deck.length>=2&&(money(c)<n||(yield* yes(c.name,'Buang 2 kartu teratas dek untuk mengurangi biaya Erebor Guard sebesar 2?','Buang 2 (−2 biaya)')))){
  n=Math.max(0,n-2);for(let m=0;m<2&&S.deck.length;m++)yield* millCard(S.deck.shift())
 }
 if(i===40)n=yield* ask(c.name,'Berapa kartu teratas yang ingin dilihat?',Array.from({length:Math.min(money(c),S.deck.length)},(_,i)=>opt((i+1)+' bekal',i+1)))
 if(money(c)<n)return;
 yield* pay(c,n);note(c.name+' dimainkan · '+n+' bekal.');
 if(S.loc?.i===522&&n>0)threat(n);
 if(c.type==='Event'){
  if(S.stage.some(by(557)))threat(1);
  for(let ww of [...S.stage.filter(by(518))]){deal(ww);if(ww.sh.length>=3){yield* engage(ww);yield* enemyAttack(ww);clearShadows(ww)}}
 }
 if(c.type==='Ally'&&trait(c,'Silvan')&&S.silvanDisc)S.silvanDisc=0;
 if(c.type==='Ally'&&trait(c,'Dúnedain')&&S.dunedainDisc)S.dunedainDisc=0;
 if(c.type==='Event'&&c.valour&&S.valourDisc)S.valourDisc=0;
 if(c.type==='Ally'){S.allyPlayed=true;yield* enter(c,S.hand,false,true);return}
 pull(S.hand,c);fx('play',c);
 if(isSideQuest(c)){c.p=0;S.stage.push(c);note('Misi sampingan '+c.name+' memasuki area ancaman!');return}
 if(i===372){S.favorValar=c;note('Favor of the Valar terpasang pada pemutar ancaman!');return}
 if(isTrap(c)){S.stage.push(c);note(c.name+' dipasang di area ancaman menunggu musuh!');return}
 if(c.type==='Attachment'){yield* attach(k,c);if(i===570)heal(k,99);if(i===569){let st=S.enc.slice(0,5).find(x=>trait(x,'Sorcery'));if(st){pull(S.enc,st);S.victory.push(st)}shuffle(S.enc)}if(i===571){let ue=enemies().find(x=>!x.unique&&trait(x,'Undead')&&life(x)<=2);if(ue)yield* removeField(ue)}return}
 switch(i){
 case 21:untap(k);break;
 case 22:k.t=true;untap(yield* pick(c.name,'Siapkan satu pahlawan lain.',heroes().filter(x=>x!==k&&x.t)));break;
 case 23:for(let h of S.team){modify(h,'x',1,23);if(trait(h,'Gondor'))modify(h,'f',1,23)}break;
 case 24:yield* enter(k,S.hand,true);break;
 case 26:tired().forEach(untap);break;
 case 36:heal(k,99);break;
 case 37:draw(3);break;
 case 38:case 39:k.b.zero=true;break;
 case 40:{let a=S.deck.splice(0,n);let z=yield* pick(c.name,'Pilih satu untuk tanganmu.',a);S.hand.push(pull(a,z));fx('draw',z);let order=[];
 while(a.length>1)order.push(pull(a,yield* pick(c.name,'Susun kembali dari atas ke bawah.',a)));S.deck.unshift(...order,...a);break}
 case 41:heroes().forEach(x=>heal(x,99));break;
 case 46:modify(k,'x',1,46);modify(k,'f',1,46);break;
 case 47:k.t=true;yield* splash([...S.fight],1);break;
 case 48:k.b.feint=true;break;
 case 49:{let h=yield* pick(c.name,'Serang dengan satu karakter.',S.team.filter(x=>able(x)&&(S.fight.includes(k)||canHitStage(x,k))));yield* attack(k,[h]);break}
 case 50:S.spears=true;break;
 case 52:S.together=true;explain(c.name,'Aksi',['Beberapa karakter boleh membela bersama hingga akhir fase.'],c.effect_summary,i);break;
 case 60:threat(yield* ask(c.name,'Pilih satu efek. Dalam mode solo, keduanya hanya memengaruhimu.',[opt('Turun 6 · satu pemain',-6),opt('Turun 2 · semua pemain',-2)]));break;
 case 63:{let count=S.bin.length;S.deck.push(...S.bin.splice(0));shuffle(S.deck);explain(c.name,'Aksi',[count+' kartu dikocok ke dek. Will of the West keluar dari permainan.'],c.effect_summary,i);return}
 case 65:yield* enter(k,S.bin);break;
 case 66:if(k.i===138){yield* removeField(k);yield* check()}else{pull(S.fight,k);k.eng=false;S.stage.push(k);explain(c.name,'Aksi',[k.name+' kembali ke area ancaman.'+(S.attacking===k?' Serangan yang sudah dimulai tetap berlangsung.':'')],c.effect_summary,i)}break;
 case 67:S.hand.push(pull(S.bin,k));break;
 case 68:S.team.push(pull(S.dead,k));break;
 case 132:S.support=true;S.team.find(by(131)).support=2;break;
 case 186:{
 let opts=[...(S.phase===2?[opt('Turunkan ancaman 3 & buka 1 pertemuan (singkirkan)',1)]:[]),opt('Tarik 1 kartu',2)];
 let ch=opts.length===1?2:yield* ask(c.name,'Pilih efek No Time to Waste!.',opts);
 if(ch===1){S.removedNoTime=true;threat(-3);yield* reveal();note(c.name+' disingkirkan dari permainan dan kumpulan kampanye.');return}
 draw(1);break}
 case 187:{
 let opts=[...(S.deck.length?[opt('Lihat 4 teratas, ambil 1 & susun sisanya (singkirkan)',1)]:[]),opt('Tarik 1 kartu',2)];
 let ch=opts.length===1?2:yield* ask(c.name,'Pilih efek Ranger Sense.',opts);
 if(ch===1){S.removedRanger=true;let top=S.deck.splice(0,4);let z=yield* pick(c.name,'Ambil 1 kartu ke tangan.',top);S.hand.push(pull(top,z));fx('draw',z);let ord=[];while(top.length>1)ord.push(pull(top,yield* pick(c.name,'Susun kembali dari atas ke bawah.',top)));S.deck.unshift(...ord,...top);note(c.name+' disingkirkan dari permainan dan kumpulan kampanye.');return}
 draw(1);break}
 // MEC103-106 Events
 case 206:{
  let a1=yield* pick(c.name,'Pilih sekutu ke-1 yang dilelahkan.',allies().filter(x=>!x.t));if(!a1)break;a1.t=true;
  let a2=yield* pick(c.name,'Pilih sekutu ke-2 yang dilelahkan.',allies().filter(x=>!x.t));if(!a2)break;a2.t=true;
  let budget=cardCostVal(a1)+cardCostVal(a2);shuffle(S.deck);let milled=[];
  for(let m=0;m<5&&S.deck.length;m++){let x=S.deck.shift();milled.push(x);yield* millCard(x)}
  let picked=0,spent=0;
  while(picked<2){
   let cand=milled.filter(x=>x.type==='Ally'&&S.bin.includes(x)&&canEnter(x)&&cardCostVal(x)+spent<=budget);
   if(!cand.length)break;
   let al=yield* pick(c.name,'Masukkan sekutu gratis (sisa anggaran biaya '+(budget-spent)+').',cand,true);
   if(!al)break;spent+=cardCostVal(al);picked++;yield* enter(al,S.bin)
  }
  break}
 case 207:draw(1);break;
 case 208:S.team.filter(x=>trait(x,'Dwarf')&&x.t).forEach(untap);note('Lure of Moria menyiapkan semua karakter Dwarf!');break;
 case 209:{
  let dw=heroes().filter(h=>!h.t&&trait(h,'Dwarf')),cnt=0;
  while(dw.length){
   let h=yield* pick(c.name,'Lelahkan pahlawan Dwarf ('+cnt+' sudah lelah).',dw,cnt>0);
   if(!h)break;h.t=true;pull(dw,h);cnt++
  }
  if(cnt){let dst=yield* pick(c.name,'Tambahkan '+cnt+' bekal ke pahlawan pilihan.',heroes());if(dst)change(dst,cnt,true)}
  draw(1);break}
 case 210:k.roundW=(k.roundW||0)+2;k.roundX=(k.roundX||0)+2;k.roundF=(k.roundF||0)+2;note(k.name+' mendapat +2/+2/+2 sampai akhir ronde!');break;
 case 234:{draw(2);if(S.hand.length){let d=yield* pick(c.name,'Buang 1 kartu dari tangan.',S.hand);if(d)S.bin.push(pull(S.hand,d))}break}
 case 235:modify(k,'w',1,235);threat(-3);break;
 case 236:{let sil=yield* pick(c.name,'Kembalikan 1 sekutu Silvan ke tangan.',allies().filter(h=>trait(h,'Silvan')));if(sil){yield* leave(sil,'return');k.b.feint=true}break}
 case 237:{
  let sils=[...allies().filter(h=>trait(h,'Silvan'))];
  for(let s of sils)yield* leave(s,'return');
  for(let s of sils)if(S.hand.includes(s)&&canEnter(s))yield* enter(s,S.hand,false,true);
  break}
 case 238:{
  S.treePeopleUsed=true;yield* leave(k,'return');
  if(S.deck.length){let top5=S.deck.slice(0,5).filter(x=>x.type==='Ally'&&trait(x,'Silvan')&&canEnter(x));if(top5.length){let al=yield* pick(c.name,'Masukkan 1 sekutu Silvan dari 5 kartu teratas dek.',top5,true);if(al)yield* enter(al,S.deck)}shuffle(S.deck)}
  break}
 case 242:{let r=yield* pick(c.name,'Pilih karakter Ranged yang menyerang '+k.name+' (+1 Serangan).',ready().filter(ranged));if(r){modify(r,'x',1,242);yield* attack(k,[r])}break}
 case 243:{yield* leave(k,'return');yield* splash([...S.fight],1);break}
 case 262:{untap(k);modify(k,'f',1,262);break}
 case 263:if(S.threat>=40)tired().forEach(untap);break;
 case 264:{let diff=40-S.threat;S.threat=40;note('Pillars of the Kings mengatur ancaman ke 40.');if(diff>0)draw(diff>=10?4:1);break}
 case 272:{
  let pool=allHeroIds().filter(id=>C[id].threat_cost<=k.threat_cost&&!S.team.some(x=>x.name===C[id].name)&&!S.dead.some(x=>x.name===C[id].name));
  if(pool.length){
   let nh=yield* pick(c.name,'Pilih pahlawan pengganti dari koleksi (ancaman ≤ '+k.threat_cost+').',pool.map(card));
   if(nh){let gearCopy=[...k.a];k.a=[];pull(S.team,k);S.team.push(nh);for(let a of gearCopy)nh.a.push(a);note('Helm of Secrecy menukar '+k.name+' menjadi '+nh.name+'!')}
  }
  break}
 case 291:S.team.filter(h=>trait(h,'Rohan')).forEach(h=>modify(h,'w',2,291));break;
 case 292:S.forthEorlingas=true;note('Forth Eorlingas! Pahlawan Rohan dapat menyerang musuh di area ancaman fase ini.');break;
 case 294:{
  let top10=S.deck.slice(0,10).filter(x=>x.type==='Ally'&&trait(x,'Rohan'));
  let brought=[];
  while(brought.length<4){
   let legal=top10.filter(x=>S.deck.includes(x)&&canEnter(x));if(!legal.length)break;
   let al=yield* pick(c.name,'Masukkan sekutu Rohan ('+brought.length+'/4). Dibuang akhir ronde.',legal,true);
   if(!al)break;yield* enter(al,S.deck);al.musterTemp=true;brought.push(al)
  }
  shuffle(S.deck);break}
 case 301:S.team.filter(h=>trait(h,'Rohan')&&h.a.some(a=>trait(a,'Mount'))).forEach(h=>modify(h,'x',3,301));break;
 // MEC107 Events
 case 318:{let x=S.fight.length,cand=S.team.filter(h=>trait(h,'Dúnedain')&&h.t);while(x-->0&&cand.length){let h=yield* pick(c.name,'Siapkan karakter Dúnedain ('+(x+1)+' tersisa).',cand,true);if(!h)break;pull(cand,h);untap(h)}break}
 case 319:{let ch=S.threat>=40?yield* ask(c.name,'Pilih efek Doom Hangs Still:',[opt('Gagal misi tidak naikkan ancaman ronde ini',1),opt('Valour: +2 ancaman & lewati fase Misi ronde ini',2)]):1;if(ch===2){threat(2);S.skipQuestRound=true;note('Doom Hangs Still (Valour) melewati fase Misi ronde ini!')}else{S.noQuestThreat=true;note('Doom Hangs Still mencegah kenaikan ancaman dari gagal misi ronde ini.')}break}
 case 320:{let sqs=S.deck.filter(isSideQuest);if(sqs.length){let s=yield* pick(c.name,'Cari 1 Side Quest dari dek ke tangan.',sqs);if(s){S.hand.push(pull(S.deck,s));fx('draw',s)}}shuffle(S.deck);break}
 case 322:{let rn=S.encounterSetAside?.pop();if(rn){S.enc.push(rn);shuffle(S.enc);note('Ranger Summons mengocok Ranger of the North ke dek pertemuan dan disingkirkan dari permainan!')}return}
 case 324:{for(let m=0;m<2;m++){let al=yield* pick(c.name,'Masukkan sekutu dari tangan gratis ('+(m+1)+'/2, kembali akhir fase).',handAllies(),true);if(!al)break;yield* enter(al,S.hand,true)}break}
 case 336:{if(S.threat>=40)S.team.filter(sentinel).forEach(untap);else if(k)untap(k);break}
 case 337:{let ch=S.threat>=40?yield* ask(c.name,'Pilih efek Horn’s Cry:',[opt('Semua musuh −1 Serangan',1),opt('Valour: Semua musuh terlibat −3 Serangan',2)]):1;if(ch===2)S.fight.forEach(e=>modify(e,'x',-3,337));else enemies().forEach(e=>modify(e,'x',-1,337));break}
 case 338:{let ch=S.threat>=40?yield* ask(c.name,'Pilih efek Hour of Wrath:',[opt('1 pahlawan tidak lelah saat bertarung',1),opt('Valour: Semua pahlawanmu tidak lelah saat bertarung',2)]):1;if(ch===2)heroes().forEach(h=>h.b.noExhaustCombat=true);else if(k)k.b.noExhaustCombat=true;break}
 case 339:{yield* engage(k);if(k.sh.length){let sh=k.sh.pop();S.ed.push(sh);note('Tireless Hunters membuang bayangan '+sh.name+'!')}break}
 case 351:modify(k,'x',wp(k),351);break;
 case 353:{let otherTrait=trait(k,'Noldor')?'Dúnedain':'Noldor',pool=S.team.filter(h=>h!==k&&trait(h,otherTrait));let dst=yield* pick(c.name,'Siapkan karakter '+otherTrait+' & tambah +'+(k.willpower||0)+' semua stat.',pool,true);if(dst){k.t=true;untap(dst);let b=k.willpower||0;modify(dst,'w',b,353);modify(dst,'x',b,353);modify(dst,'f',b,353)}break}
 case 363:{let r=yield* pick(c.name,'Lelahkan Ranger atau Scout.',ready().filter(h=>trait(h,'Ranger')||trait(h,'Scout')));if(r){r.t=true;let old=S.loc;S.loc=null;S.ed.push(old);let nl=yield* searchEnc(x=>x.type==='Location'&&!x.unique,c.name,'Pilih lokasi non-unik baru sebagai lokasi aktif.',true);if(nl){S.loc=nl;cue('travel',nl);note('Distant Stars mengganti lokasi aktif menjadi '+nl.name+'!')}}break}
 case 374:{let ch=S.threat>=40?yield* ask(c.name,'Pilih efek Hope Rekindled:',[opt('Event Valour berikutnya fase ini −2 biaya',1),opt('Valour: Cari 1 event Valour dari 10 teratas dek',2)]):1;if(ch===2){let top10=S.deck.slice(0,10).filter(x=>x.type==='Event'&&x.valour);if(top10.length){let ev=yield* pick(c.name,'Ambil 1 event Valour.',top10,true);if(ev){S.hand.push(pull(S.deck,ev));fx('draw',ev)}}shuffle(S.deck)}else S.valourDisc=(S.valourDisc||0)+2;break}
 case 375:{S.victory.push(c);let ch=yield* ask(c.name,'Keen as Lances masuk Victory Display! Pilih:',[opt('+2 bekal ke 1 pahlawan',1),opt('Tarik 3 kartu',2),opt('Turunkan ancaman 4',3)]);if(ch===1){let h=yield* pick(c.name,'Pilih pahlawan.',heroes());if(h)change(h,2,true)}else if(ch===2)draw(3);else threat(-4);return}
 case 556:{yield* attach(k,c);S.team.filter(x=>has(x,556)).forEach(untap);return}
 case 574:{for(let m=0;m<2&&S.bin.length;m++){let r=yield* pick(c.name,'Kembalikan kartu dari buangan ke tangan ('+(m+1)+'/2).',S.bin,true);if(r)S.hand.push(pull(S.bin,r))}S.deck.push(...S.bin.splice(0));shuffle(S.deck);return}
 }
 S.bin.push(c)
}
function abilities(){
 let list=[];
 for(let h of S.team){
 let ok=false;
 switch(h.i){
 case 6:ok=!h.used&&S.hand.length;break;
 case 9:case 29:ok=!h.t&&S.enc.length;break;
 case 10:ok=!h.used&&h.r&&hurt().length;break;
 case 11:ok=!h.t&&!h.used&&S.deck.length&&S.loc?.i!==86;break;
 case 13:ok=!h.t;break;
 case 27:ok=!h.t&&heroes().some(c=>c.d);break;
 case 31:ok=!h.t&&S.deck.length&&S.loc?.i!==86;break;
 case 45:ok=!h.used;break;
 // MEC103-106 character abilities
 case 192:ok=!h.used&&heroes().some(x=>x!==h&&x.r>0);break;
 case 193:ok=!h.t&&S.stage.some(x=>x.type==='Location');break;
 case 195:ok=!h.t&&heroes().some(x=>match(x,'Lore')&&x.r>0)&&S.team.some(x=>x.t&&trait(x,'Dwarf'));break;
 case 214:ok=!h.t&&S.deck.length>=2;break;
 case 219:ok=!h.t&&!h.used;break;
 case 220:ok=S.phase===5&&!h.t&&!h.used&&!S.engagedThisRound&&S.stage.some(x=>x.type==='Enemy');break;
 case 254:ok=!h.t&&heroes().length>=2&&heroes().some(x=>x.r>0);break;
 case 282:ok=heroes().some(x=>x.t);break;
 case 285:ok=S.stage.some(x=>x.type==='Enemy');break;
 case 297:ok=!h.t&&locations().some(l=>!noStageProg(l));break;
 // MEC107 character abilities
 case 306:ok=!h.used&&S.hand.length&&S.team.some(x=>trait(x,'Noldor')||x.name==='Aragorn');break;
 case 331:ok=!h.b.sentryUsed&&S.deck.length>=2;break
 }
 if(ok)list.push(h);
 for(let c of h.a){
 if(!c.t&&(c.i===19||c.i===35&&h.d||c.i===71&&h.t||c.i===33&&S.hand.length&&(c.b.times||0)<3))list.push(c);
 if(c.i===167&&!c.t&&locations().some(l=>trait(l,'Dark')&&!noStageProg(l)))list.push(c);
 if(c.i===181&&h.r>=2)list.push(c);
 if(c.i===182&&!c.campUsed&&S.hand.length>=3&&heroes().some(x=>x.d))list.push(c);
 if(c.i===183&&!c.campUsed&&S.fight.length)list.push(c);
 if(c.i===184&&!c.campUsed&&!h.t&&locations().some(l=>!noStageProg(l)))list.push(c);
 if(c.i===185&&!c.campUsed&&h.r>=1&&heroes().some(x=>x.t))list.push(c);
 // MEC103-106 attachment abilities
 if(c.i===200&&h.t)list.push(c);
 if(c.i===201&&!h.t&&hurt().length)list.push(c);
 if(c.i===202&&!c.t&&S.deck.length)list.push(c);
 if(c.i===204&&!c.t)list.push(c);
 if(c.i===205&&S.phase===3&&S.stage.some(x=>x.type==='Location'))list.push(c);
 if(c.i===217&&!c.t)list.push(c);
 if(c.i===230&&(h.t||h.d))list.push(c);
 if(c.i===231&&!c.t&&!h.t&&S.phase===2&&S.team.length>1)list.push(c);
 if(c.i===232&&!c.t)list.push(c);
 if(c.i===244&&!c.t&&!h.t&&S.deck.length)list.push(c);
 // MEC107 attachment abilities
 if(c.i===315&&!c.t&&S.phase===1&&S.fight.length)list.push(c);
 if(c.i===332&&S.hand.length&&(c.b.spear||0)<3)list.push(c);
 if(c.i===346&&!c.t&&!h.t&&!h.q&&S.phase===2)list.push(c);
 if(c.i===360&&!h.t&&(hurt().length||gear().some(a=>!permanent(a)&&trait(a,'Condition'))))list.push(c);
 if(c.i===545&&!c.campUsed)list.push(c);
 if(c.i===546&&!c.campUsed&&h.t)list.push(c);
 if(c.i===548&&!c.campUsed&&h.d>0&&S.fight.length)list.push(c);
 if(c.i===549&&!c.campUsed&&S.phase===1&&S.bin.some(x=>x.type==='Attachment'))list.push(c);
 if(c.i===551&&!c.campUsed&&h.t)list.push(c);
 }
 }
 // MEC107 hand/discard special actions: Elven Jeweler (342), Elven-light (350), Lords of the Eldar (352), Rallying Cry Valour (321)
 if(S.phase===1&&canPlayAlly())for(let ej of S.hand.filter(x=>x.i===342&&S.hand.length>=3))list.push(ej);
 for(let el of S.bin.filter(x=>x.i===350&&payable(x)))list.push(el);
 for(let le of S.bin.filter(x=>x.i===352&&payable(x)))list.push(le);
 if(S.threat>=40)for(let rc of S.hand.filter(x=>x.i===321&&payable(x)))list.push(rc);
 if(S.phase===2)for(let l of S.stage.filter(by(151)))list.push(l);
 for(let dt of S.stage.filter(x=>x.i===514&&(S.decipherRound||0)<3&&sum(heroes(),h=>h.r)>=1))list.push(dt);
 for(let cl of S.stage.filter(x=>x.clue&&ready().some(h=>h.type==='Hero'||h.i===399)))list.push(cl);
 return list.concat(S.stage.filter(c=>(objective(c)&&!c.guard)||c.i===167))
}
function* ability(...v){let [c,k,j]=v;return yield* caused(c.i,do_ability(...v),'Aksi',undefined)}
function* do_ability(c){
 let h=S.team.find(k=>k.a.includes(c))||c,k;
 if(![6,33,115,116,117,151,167,181,182,183,184,185].includes(c.i)){note('Kemampuan · '+c.name);fx('ready',h)}
 switch(c.i){
 case 6:case 33:{
 let stat=c.i===6?'w':yield* ask(c.name,'Bonus hingga akhir fase.',[opt('+1 tekad','w'),opt('+1 pertahanan','f')]);
 let a=yield* pick(c.name,'Pilih kartu dari tangan yang akan dibuang untuk biaya kemampuan ini.',S.hand,true);if(!a)return;note('Kemampuan · '+c.name+' · Buang '+a.name);fx('ready',h);yield* discardFromHand(a);if(c.i===6)c.used=true;c.b.times=(c.b.times||0)+1;modify(h,stat,1,c.i);explain(c.name,'Aksi',['Membuang '+a.name+' dari tangan · '+(stat==='w'?'Tekad':'Pertahanan')+' +1 sampai akhir fase.'],c.effect_summary,c.i);break}
 case 9:case 29:c.t=true;k=S.enc[0];if(yield* ask(c.name,'Kartu teratas · '+k.name+'. '+k.effect_summary,[opt('Biarkan di atas',false,k),...(c.i===9?[opt('Pindahkan ke bawah',true)]:[])]))S.enc.push(S.enc.shift());break;
 case 10:k=yield* pick(c.name,'Sembuhkan 1 luka dengan 1 bekal.',hurt());change(c,-1);c.used=true;heal(k,1);break;
 case 11:case 31:c.t=true;c.used=true;draw(c.i===11?2:1);break;
 case 13:c.t=true;S.team.forEach(x=>modify(x,'w',1,13));break;
 case 19:c.t=true;change(h,2,true);break;
 case 27:k=yield* pick(c.name,'Sembuhkan hingga 2 luka pahlawan.',heroes().filter(x=>x.d));c.t=true;yield* chooseAmount(k,2);break;
 case 35:c.t=true;heal(h,2);break;
 case 45:c.used=true;c.boost=true;modify(c,'x',5,45);break;
 case 71:c.t=true;untap(h);break;
 // MEC103-106 abilities
 case 192:{let src=yield* pick(c.name,'Pilih pahlawan yang memindahkan 1 bekal ke Bifur.',heroes().filter(x=>x!==c&&x.r>0),true);if(!src)return;change(src,-1);change(c,1,true);c.used=true;break}
 case 193:{k=yield* pick(c.name,'Pilih lokasi (−1 ancaman, atau 0 jika Underground).',S.stage.filter(x=>x.type==='Location'),true);if(!k)return;c.t=true;if(trait(k,'Underground'))k.b.zero=true;else modify(k,'r',-1,193);break}
 case 195:{let payH=yield* pick(c.name,'Bayar 1 bekal Lore dari pahlawan ini.',heroes().filter(x=>match(x,'Lore')&&x.r>0),true);if(!payH)return;k=yield* pick(c.name,'Siapkan 1 karakter Dwarf.',S.team.filter(x=>x.t&&trait(x,'Dwarf')),true);if(!k)return;c.t=true;change(payH,-1);untap(k);break}
 case 200:{yield* detach(c);untap(h);break}
 case 201:{k=yield* pick(c.name,'Pulihkan semua luka pada 1 karakter.',hurt(),true);if(!k)return;h.t=true;yield* detach(c);heal(k,99);break}
 case 202:{c.t=true;let top=S.deck.splice(0,2);if(top.length===1){S.hand.push(top[0]);fx('draw',top[0])}else if(top.length===2){let keep=yield* pick(c.name,'Pilih 1 kartu ke tangan (sisanya dibuang).',top);S.hand.push(pull(top,keep));fx('draw',keep);yield* millCard(top[0])}break}
 case 204:{let sp=yield* ask(c.name,'Pilih ikon bidang tambahan untuk '+h.name+' sampai akhir fase.',['Leadership','Tactics','Spirit','Lore'].map(s=>opt(s,s)));c.t=true;h.b.sphere=sp;note(h.name+' mendapat ikon '+sp+' sampai akhir fase.');break}
 case 205:{k=yield* pick(c.name,'Jadikan 1 lokasi di area ancaman sebagai lokasi aktif.',S.stage.filter(x=>x.type==='Location'),true);if(!k)return;yield* detach(c);if(S.loc)S.stage.push(S.loc);S.loc=pull(S.stage,k);cue('travel',S.loc);note('Thrór’s Map menuju langsung ke '+S.loc.name+'!');break}
 case 214:{let num=yield* ask(c.name,'Sebutkan angka biaya kartu (0–5).',[0,1,2,3,4,5].map(v=>opt('Biaya '+v,v)));c.t=true;let hits=0;for(let m=0;m<2&&S.deck.length;m++){let top=S.deck.shift();if(cardCostVal(top)===num)hits++;yield* millCard(top)}if(hits){let dst=yield* pick(c.name,'Cocok '+hits+'×! Tambahkan '+hits+' bekal ke pahlawan.',heroes());if(dst)change(dst,hits,true)}break}
 case 217:{let ch=yield* ask(c.name,'Lelahkan Magic Ring & +1 ancaman untuk memilih:',[opt('+1 bekal untuk '+h.name,1),opt('Siapkan '+h.name,2),opt('Pulihkan 1 luka '+h.name,3)]);c.t=true;threat(1);if(ch===1)change(h,1,true);else if(ch===2)untap(h);else heal(h,1);break}
 case 219:{c.t=true;c.used=true;threat(-1);draw(1);break}
 case 220:{k=yield* pick(c.name,'Haldir menyerang musuh di area ancaman.',S.stage.filter(x=>x.type==='Enemy'),true);if(!k)return;c.used=true;yield* attack(k,[c]);break}
 case 230:{yield* detach(c);untap(h);heal(h,3);break}
 case 231:{k=yield* pick(c.name,'Tambahkan Tekad Galadriel (+'+wp(h)+') ke karakter lain sampai akhir fase.',S.team.filter(x=>x!==h),true);if(!k)return;c.t=true;h.t=true;modify(k,'w',wp(h),231);break}
 case 232:{c.t=true;S.silvanDisc=(S.silvanDisc||0)+1;note('O Lórien! mengurangi biaya sekutu Silvan berikutnya sebesar 1.');break}
 case 244:{c.t=true;h.t=true;let top=S.deck.shift();if(top){note('Vilya membuka · '+top.name);if(top.type==='Ally'&&canEnter(top)){yield* enter(top,S.hand.concat([top]))}else if(top.type==='Attachment'&&targets(top)?.length){let t=yield* pick(top.name,'Pasang '+top.name+' gratis via Vilya.',targets(top),true);if(t)yield* attach(t,top);else S.deck.push(top)}else if(top.type==='Event'&&![25,51,61,62,64,265,271,293,295].includes(top.i)){S.hand.push(top);let oldCost=top.cost;top.cost=0;if(!reason(top))yield* use(top);else{pull(S.hand,top);S.deck.push(top)}top.cost=oldCost}else S.deck.push(top)}break}
 case 254:{let src=yield* pick(c.name,'Pindahkan 1 bekal dari pahlawan ini...',heroes().filter(x=>x.r>0),true);if(!src)return;let dst=yield* pick(c.name,'...ke pahlawan tujuan.',heroes().filter(x=>x!==src));if(!dst)return;c.t=true;change(src,-1);change(dst,1,true);break}
 case 282:{k=yield* pick(c.name,'Buang '+c.name+' untuk menyiapkan 1 pahlawan.',heroes().filter(x=>x.t),true);if(!k)return;yield* leave(c,'discard');untap(k);break}
 case 285:{k=yield* pick(c.name,'Buang '+c.name+' untuk menghadapi 1 musuh di area ancaman.',S.stage.filter(x=>x.type==='Enemy'),true);if(!k)return;yield* leave(c,'discard');yield* engage(k);break}
 case 297:{k=yield* pick(c.name,'Lelahkan & buang '+c.name+' untuk +2 kemajuan di lokasi.',locations().filter(l=>!noStageProg(l)),true);if(!k)return;c.t=true;yield* leave(c,'discard');yield* progress(2,k);break}
 // MEC107 abilities
 case 306:{let a=yield* pick(c.name,'Buang 1 kartu tangan untuk +1 bekal ke Noldor atau Aragorn.',S.hand,true);if(!a)return;let dst=yield* pick(c.name,'Pilih penerima +1 bekal.',heroes().filter(x=>trait(x,'Noldor')||x.name==='Aragorn'));if(!dst)return;c.used=true;yield* discardFromHand(a);change(dst,1,true);break}
 case 315:{c.t=true;S.dunedainDisc=(S.dunedainDisc||0)+S.fight.length;note('Heir of Valandil mengurangi biaya sekutu Dúnedain berikutnya sebesar '+S.fight.length+'.');break}
 case 321:{yield* pay(c,effectiveCost(c));pull(S.hand,c);S.bin.push(c);S.rallyValour=true;note('Rallying Cry (Valour) · Semua sekutu yang meninggalkan meja fase ini kembali ke tangan!');break}
 case 331:{c.b.sentryUsed=true;for(let m=0;m<2&&S.deck.length;m++)yield* millCard(S.deck.shift());c.b.sentinel=true;modify(c,'f',1,331);break}
 case 332:{let a=yield* pick(c.name,'Buang 1 kartu tangan untuk +1 Serangan pada '+h.name+'.',S.hand,true);if(!a)return;c.b.spear=(c.b.spear||0)+1;yield* discardFromHand(a);modify(h,'x',1,332);break}
 case 342:{let othersH=S.hand.filter(x=>x!==c);let d1=yield* pick(c.name,'Buang kartu ke-1 untuk memasukkan Elven Jeweler gratis.',othersH,true);if(!d1)return;let d2=yield* pick(c.name,'Buang kartu ke-2.',othersH.filter(x=>x!==d1),true);if(!d2)return;yield* discardFromHand(d1);yield* discardFromHand(d2);S.allyPlayed=true;yield* enter(c,S.hand,false,true);break}
 case 346:{c.t=true;h.t=true;h.q=true;note('Hobbit Pony mengikutkan '+h.name+' ke misi!');break}
 case 350:{yield* pay(c,effectiveCost(c));S.hand.push(pull(S.bin,c));draw(1);note('Elven-light kembali ke tangan dari buangan & menarik 1 kartu!');break}
 case 352:{yield* pay(c,effectiveCost(c));S.deck.push(pull(S.bin,c));S.team.filter(x=>trait(x,'Noldor')).forEach(x=>{x.roundW=(x.roundW||0)+1;x.roundX=(x.roundX||0)+1;x.roundF=(x.roundF||0)+1});note('Lords of the Eldar! Semua Noldor +1/+1/+1 sampai akhir ronde!');break}
 case 360:{k=yield* pick(c.name,'Pulihkan semua luka & lepas 1 Condition pada karakter ini.',S.team,true);if(!k)return;h.t=true;yield* detach(c);heal(k,99);let cond=k.a.find(a=>!permanent(a)&&trait(a,'Condition'));if(cond)yield* detach(cond);break}
 case 151:{
 let sp=yield* searchEnc(x=>x.type==='Enemy'&&trait(x,'Spider'),c.name,'Cari 1 musuh Spider untuk langsung dihadapi demi membuang Spider Den.',true);
 if(sp){yield* engage(sp);pull(S.stage,c);S.ed.push(c);note('Spider Den dibuang.')}
 break}
 case 167:{
 if(S.stage.includes(c)){k=yield* pick(c.name,'Pasang Cave Torch pada salah satu pahlawanmu.',heroes(),true);if(!k)return;pull(S.stage,c);yield* attach(k,c);return}
 k=yield* pick(c.name,'Pilih lokasi Dark untuk menerima 3 kemajuan (lalu buang kartu teratas dek pertemuan).',locations().filter(l=>trait(l,'Dark')&&!noStageProg(l)),true);
 if(!k)return;
 yield* exhaustCaveTorch(c);
 yield* progress(3,k);
 break}
 case 181:{change(h,-2);yield* detach(c);note('Guilty Conscience dibuang dengan 2 bekal.');break}
 case 182:{
 for(let j=0;j<3;j++){let a=yield* pick(c.name,'Buang 3 kartu tangan ('+(j+1)+'/3).',S.hand);if(a)S.bin.push(pull(S.hand,a))}
 k=yield* pick(c.name,'Pulihkan semua luka pada 1 pahlawan.',heroes().filter(x=>x.d));
 if(k)heal(k,99);c.campUsed=true;note(c.name+' digunakan (1×/kampanye).');break}
 case 183:{
 k=yield* pick(c.name,'Pilih musuh terlibat yang menerima 3 luka (pahlawan menerima 1 luka).',S.fight,true);
 if(!k)return;c.campUsed=true;yield* damage(h,1);yield* damage(k,3);note(c.name+' digunakan (1×/kampanye).');break}
 case 184:{
 k=yield* pick(c.name,'Lelahkan '+h.name+' untuk menaruh 3 kemajuan pada 1 lokasi.',locations().filter(l=>!noStageProg(l)),true);
 if(!k)return;h.t=true;c.campUsed=true;yield* progress(3,k);note(c.name+' digunakan (1×/kampanye).');break}
 case 185:{
 k=yield* pick(c.name,'Bayar 1 bekal '+h.name+' untuk menyiapkan 1 pahlawan.',heroes().filter(x=>x.t),true);
 if(!k)return;change(h,-1);untap(k);c.campUsed=true;note(c.name+' digunakan (1×/kampanye).');break}
 case 545:c.campUsed=true;modify(h,'w',2,545);modify(h,'x',2,545);modify(h,'f',2,545);break;
 case 546:case 551:c.campUsed=true;untap(h);break;
 case 548:{k=yield* pick(c.name,'Pilih musuh terlibat untuk menerima '+h.d+' luka dari '+h.name+'.',S.fight,true);if(!k)return;let dm=h.d;h.d=0;c.campUsed=true;yield* damage(k,dm);break}
 case 549:{let at=yield* pick(c.name,'Mainkan 1 perlengkapan dari buangan pada '+h.name+'.',S.bin.filter(x=>x.type==='Attachment'),true);if(!at)return;c.campUsed=true;pull(S.bin,at);yield* attach(h,at);break}
 case 514:{let ph=heroes().find(x=>x.r>0);if(!ph)return;change(ph,-1);S.decipherRound=(S.decipherRound||0)+1;c.p++;if(c.p>=c.quest_points)yield* defeatSideQuest(c);break}
 case 404:case 405:case 406:{k=yield* pick(c.name,'Lelahkan Pahlawan atau Amarthiúl untuk mengklaim Clue '+c.name+'.',ready().filter(x=>x.type==='Hero'||x.i===399),true);if(!k)return;k.t=true;pull(S.stage,c);yield* attach(k,c);yield* check();break}
 default:
 k=yield* pick(c.name,'Klaim dengan menaikkan ancaman 2. Pilih pembawa.',heroes(),true);if(!k)return;
 note('Klaim · '+c.name);threat(2);pull(S.stage,c);yield* attach(k,c);
 if(S.mendor&&!S.mendorOffered){S.mendorOffered=true;if(yield* yes('Bebaskan Mendor','Objektif pertama diambil. Kembalikan Mendor dengan 1 luka? Kesempatan ini hanya muncul sekali.','Bebaskan')){pushCause(130,'Respons');S.team.push(S.mendor);yield* damage(S.mendor,1);S.mendor=null;popCause()}}
 yield* check()
 }}
function* windowActions(title,desc,next,force=false,valid=()=>true){
 while(valid()){
 let cards=S.hand.filter(c=>!reason(c)),ab=abilities();
 if(!force&&!cards.length&&!ab.length)return;
 let c=yield* ask(title,typeof desc==='function'?desc():desc,[opt(next,null),...pickCards(cards),...pickCards(ab)],'window',{cards,ab});
 if(!c)return;
 if(cards.includes(c))yield* use(c);else yield* ability(c)
 }}
function* phase(p){
 for(let c of [...S.team])if(c.temp||c.boost||c.lothTemp){
 let shuffleBack=c.boost||c.lothTemp;
 if(c.temp&&c.boost)shuffleBack=yield* ask('Beorn dan Sneak Attack','Kedua efek jatuh pada akhir fase. Pilih mana yang berlaku lebih dulu.',[opt('Kembali ke tangan',false),opt('Kocok ke dek',true)]);
 yield* caused(c.lothTemp?276:shuffleBack?45:24,leave(c,shuffleBack?'shuffle':'return'),'Akhir fase')
 }
 pushCause('Akhir fase '+phases[S.phase],'Durasi','Bonus dan pengurangan yang hanya berlaku selama fase ini berakhir.');
 for(let c of board().concat(gear()))c.b={};
 S.bonus=0;S.together=false;S.spears=false;S.noQuestProg=false;S.silvanDisc=0;S.dunedainDisc=0;S.valourDisc=0;S.treePeopleUsed=false;S.forthEorlingas=false;S.rallyValour=false;S.currentQuest=null;popCause();S.phase=p;note('Fase '+phases[p]);
}
function* quest(...v){let [c,k,j]=v;return yield* caused('Peserta misi',do_quest(...v),'Misi','Peserta lelah saat berangkat dan tetap menyumbang tekad kecuali dikeluarkan dari misi.')}
function* do_quest(){
 if(S.skipQuestRound){note('Fase Misi dilewati oleh Doom Hangs Still (Valour).');return}
 if(S.campaign&&S.sc===10){
  S.campTimeRes=(S.campTimeRes||0)+1;
  if(S.campTimeRes>=3){S.campTimeRes=0;let lt=card(567);(S.revealedLosingTime??=[]).push(567);yield* revealed(lt,null)}
 }
 if(S.stage.some(by(411))&&S.fight.length){let e=S.fight[0];pull(S.fight,e);e.eng=false;S.stage.push(e);note('Borders of Bree-land mengembalikan '+e.name+' ke area ancaman.')}
 if(S.q===388&&!S.stage.some(x=>x.type==='Encounter Side Quest')){
  let sq=S.enc.concat(S.ed).find(x=>x.type==='Encounter Side Quest');if(sq){pull(S.enc,sq);pull(S.ed,sq);shuffle(S.enc);yield* revealed(sq,null)}
 }
 let sqs=S.loc?.safe?[]:S.stage.filter(isSideQuest);
 if(sqs.length){
  let opts=S.q===391?sqs.map(s=>opt(s.name+' · '+s.p+'/'+s.quest_points,s,s)):[opt('Misi Utama · '+C[S.q].name+(activeBattle()?' (Battle · Serang)':''),null),...sqs.map(s=>opt(s.name+(s.battle?' (Battle · Serang)':'')+' · '+(s.i===541?(s.d||0)+' luka':s.p+'/'+s.quest_points),s,s))];
  let ch=opts.length===1?opts[0].v:yield* ask('Pilih misi aktif','Ada Misi Sampingan di area ancaman. Pilih target kemajuan fase ini:',opts);
  S.currentQuest=ch||null;
  if(S.currentQuest?.i===544&&S.hand.length){let d=S.hand.splice(Math.floor(rand()*S.hand.length),1)[0];S.bin.push(d);note('Mysterious Omens membuang acak '+d.name+'!')}
  if(S.currentQuest)note('Misi aktif fase ini: '+S.currentQuest.name+(activeBattle()?' (Battle: pakai Serangan!)':'')+'.')
 }
 let extraWeatherReveal=0;
 if(S.q===379){
  let sv=S.stage.find(by(401));
  if(sv&&(sv.r||0)>1&&(yield* yes('Cornered Animals','Buang 1 token dari Savage Counter-attack ('+sv.r+' tersisa) agar tidak membuka 1 kartu pertemuan tambahan?','Buang 1 token')))sv.r--;
  else extraWeatherReveal=1;
 }
 if(S.q===127)applyEffect(127,orc,"Wajib","Awal fase misi memunculkan Orc Guard dari atas dek pemain.");recycle();
 let skipReveal=0;
 if(S.enc.length&&(yield* response(295,'Wait no Longer: cari 1 musuh dari 5 kartu teratas dek pertemuan untuk dihadapi langsung dan kurangi 1 kartu yang dibuka fase ini?'))){
  let foes5=S.enc.slice(0,5).filter(x=>x.type==='Enemy');
  if(foes5.length){let f=yield* pick('Wait no Longer','Pilih 1 musuh untuk langsung dihadapi.',foes5);if(f){pull(S.enc,f);yield* engage(f);skipReveal++}}
  shuffle(S.enc)
 }
 if(S.cfg.detail||S.team.some(by(13))||S.hand.some(c=>[24,65,68,26,21,22,49,186,235,291].includes(c.i)&&!reason(c))||S.stage.some(by(151)))yield* windowActions('Awal misi','Kamu dapat memakai aksi sebelum memilih peserta.','Pilih peserta');
 let sel=[];
 while(true){
 let k=yield* ask('Pilih peserta misi','Klik karakter siap. Sisakan pembela untuk menghadapi musuh.',[opt('Kirim ke misi',null),...pickCards(ready().filter(x=>x.i!==219))],'select',{sel,job:'quest'});
 if(!k)break;
 if(!pull(sel,k))sel.push(k)
 }
 for(let h of sel){if(!noExhaustQuest(h))h.t=true;h.q=true}
 note('Peserta misi · '+(sel.map(c=>c.name).join(', ')||'tidak ada'));

 let replies=[];
 for(let h of sel){
 if(h.i===1)replies.push({id:1,text:'Beri 1 bekal kepada pahlawan peserta misi.',run:function*(){
 let target=yield* pick('Théodred','Beri 1 bekal kepada pahlawan peserta misi. Aragorn bisa memakainya untuk siap lagi.',sel.filter(x=>x.type==='Hero'&&S.team.includes(x)),true);
 if(target)change(target,1,true)
 }});
 if(h.i===0)replies.push(optional(0,'Bayar 1 bekal Aragorn agar siap lagi tanpa meninggalkan misi.',function*(){change(h,-1);untap(h)},{when:()=>h.t&&h.r>0,button:'Siapkan Aragorn'}));
 if(h.i===58)replies.push(optional(58,'Tambahkan 1 kemajuan di lokasi aktif.',function*(){yield* progress(1,S.loc)},{when:()=>!!S.loc}));
 if(h.i===59)replies.push(optional(59,'Tambahkan 1 kemajuan di setiap lokasi di area ancaman.',function*(){for(let l of S.stage.filter(k=>k.type==='Location'))yield* progress(1,l)},{when:()=>S.stage.some(k=>k.type==='Location')}));
 if(h.i===199&&S.enc.length)replies.push(optional(199,'Intip kartu teratas dek pertemuan: jika Lokasi +1 kemajuan, jika bukan −1 Tekad.',function*(){let top=S.enc[0];if(top.type==='Location'){note('Longbeard Elder melihat '+top.name+' (Lokasi) → +1 kemajuan!');yield* progress(1)}else{modify(h,'w',-1,199);note('Longbeard Elder melihat '+top.name+' → −1 Tekad.')}}));
 if(h.i===268&&enemies().some(e=>e.a.some(isTrap)))replies.push(optional(268,'Tambah Tekad sesuai ancaman musuh yang terjerat Trap.',function*(){let tr=yield* pick(h.name,'Pilih musuh yang terpasang Trap.',enemies().filter(e=>e.a.some(isTrap)),true);if(tr)modify(h,'w',tr.threat||0,268)}));
 if(h.i===276)replies.push(optional(276,'Masukkan 1 sekutu sesifat dari tangan dalam kondisi lelah & ikut misi (dikocok ke dek akhir fase).',function*(){let al=yield* pick(h.name,'Pilih sekutu sesifat dengan Lothíriel.',S.hand.filter(x=>x.type==='Ally'&&canEnter(x)&&(x.traits||[]).some(tr=>trait(h,tr))),true);if(al){yield* enter(al,S.hand);al.t=true;al.q=true;al.lothTemp=true}},{when:()=>S.hand.some(x=>x.type==='Ally'&&canEnter(x)&&(x.traits||[]).some(tr=>trait(h,tr)))}));
 for(let wf of h.a.filter(a=>a.i===233&&!a.t))replies.push(optional(233,'Tebak tipe kartu pertemuan (Musuh/Lokasi/Muslihat) agar '+h.name+' siap jika terungkap.',function*(){wf.b.named=yield* ask('Wingfoot','Tebak tipe kartu pertemuan:',[opt('Musuh','Enemy'),opt('Lokasi','Location'),opt('Muslihat','Treachery')])}));
 for(let sm of h.a.filter(by(299)))replies.push(optional(299,'Bayar 1 bekal '+h.name+' agar siap kembali (Steed of the Mark).',function*(){change(h,-1);untap(h)},{when:()=>h.t&&h.r>0}));
 for(let si of h.a.filter(by(349)))replies.push(optional(349,'Buang 1 kartu tangan untuk +2 kemajuan di lokasi aktif (Steed of Imladris).',function*(){let d=yield* pick(si.name,'Buang 1 kartu tangan.',S.hand,true);if(d){yield* discardFromHand(d);yield* progress(2,S.loc)}},{when:()=>!!S.loc&&S.hand.length>0}));
 }
 yield* ordered('Respons peserta misi',replies);
 if(S.cfg.detail||abilities().some(c=>[9,29,151,231].includes(c.i)))yield* windowActions('Sebelum membuka kartu','Gunakan aksi yang tersedia sebelum kartu pertemuan dibuka.','Buka pertemuan');
 let n=Math.max(0,(S.q===124?0:(S.q===123||S.q===144||(S.q===389&&!S.loc?.safe))?2:1)+extraWeatherReveal-skipReveal);
 for(let i=0;i<n;i++)yield* reveal();
 if(S.currentQuest?.i===415)yield* reveal();
 if(locations().some(by(528))){
  if(S.deck.length&&(yield* yes('Altar of Midwinter','Bangkitkan kartu teratas dekmu sebagai Reanimated Dead agar tidak membuka 1 kartu pertemuan tambahan?','Reanimate 1 kartu')))reanimateCardSolo(S.deck.shift());
  else yield* reveal();
 }
 yield* windowActions('Hasil misi',()=>will()+' tekad melawan '+danger()+' ancaman. '+(will()>danger()?'Maju '+(will()-danger())+' langkah.':will()===danger()?'Seimbang.':'Ancaman naik '+(danger()-will())+'.'),'Selesaikan misi',true);
 let diff=will()-danger();note('Misi · '+will()+' tekad − '+danger()+' ancaman = '+diff);
 if(diff>0){
  yield* caused('Hasil misi',progress(diff),'Misi',will()+' tekad − '+danger()+' ancaman. Kemajuan mengisi lokasi aktif lebih dulu.');
  // Quest-success responses: Hirgon (275), Westfold Lancer (284), The Red Arrow (289)
  let hirgon=questers().find(by(275));
  if(hirgon){
   let tAllies=S.hand.filter(x=>x.type==='Ally'&&x.sphere==='Tactics'&&canEnter(x)&&money(x)>=Math.max(1,effectiveCost(x)-1));
   if(tAllies.length&&(yield* yes('Hirgon','Mainkan 1 sekutu Tactics dari tangan dengan biaya −1 (min. 1)?'))){
    let al=yield* pick('Hirgon','Pilih sekutu Tactics.',tAllies,true);
    if(al){yield* pay(al,Math.max(1,effectiveCost(al)-1));yield* enter(al,S.hand,false,true);if(yield* yes('Hirgon','Naikkan ancaman +1 agar '+al.name+' mendapat +1 Serangan & +1 Pertahanan sampai akhir ronde?')){threat(1);al.roundX=(al.roundX||0)+1;al.roundF=(al.roundF||0)+1}}
   }
  }
  for(let wl of [...questers().filter(by(284))]){
   let nu=S.stage.filter(x=>x.type==='Enemy'&&!x.unique);
   if(nu.length&&(yield* yes(wl.name,'Buang Westfold Lancer untuk memberi 2 luka pada musuh non-unik di area ancaman?'))){let e=yield* pick(wl.name,'Pilih sasaran.',nu);yield* leave(wl,'discard');if(e)yield* damage(e,2)}
  }
  for(let h of questers())for(let ra of [...h.a.filter(by(289))])if(S.threat>=40&&S.deck.length&&(yield* yes(ra.name,'Valour: Masukkan The Red Arrow ke tumpukan kemenangan untuk mencari 1 sekutu dari 5 teratas dek ke meja?'))){
   pull(h.a,ra);S.victory.push(ra);let top5=S.deck.slice(0,5).filter(x=>x.type==='Ally'&&canEnter(x));
   if(top5.length){let al=yield* pick(ra.name,'Masukkan 1 sekutu gratis.',top5,true);if(al)yield* enter(al,S.deck)}shuffle(S.deck)
  }
 }
 if(diff<0){if(!S.noQuestThreat)applyEffect('Misi gagal',()=>threat(-diff),'Misi',danger()+' ancaman − '+will()+' tekad. Selisih menaikkan ancaman pemain.');else note('Doom Hangs Still mencegah kenaikan ancaman dari gagal misi!');for(let j of S.stage.filter(by(108))){let o=yield* pick(j.name,'Kocok kembali satu objektif ke dek pertemuan.',S.stage.filter(objective));if(o)applyEffect(108,()=>{o.guard=null;S.enc.push(pull(S.stage,o));shuffle(S.enc)})}}
 for(let ed of [...questers().filter(by(278))])yield* leave(ed,'discard');
 if(S.stage.some(by(497))&&(S.currentQuest?.i!==497||diff<=0))S.roundEngDelta=(S.roundEngDelta||0)-20;
 if(S.loc?.safe){let sf=S.loc;S.loc=null;clean(sf);S.victory.push(sf);note(sf.name+' (Safe) memberikan perlindungan dan berpindah ke Victory Display!')}
 if(S.q===397){if(locations().length)yield* splash([...S.team],1);else finish(true,'Seluruh lokasi runtuh dilewati! Kalian berhasil lolos dari Carn Dûm!')}
 S.team.forEach(h=>h.q=false);S.currentQuest=null
}
function* travel(...v){let [c,k,j]=v;return yield* caused('Perjalanan',do_travel(...v),'Fase','Lokasi aktif berhenti menyumbang ancaman di area. Kemajuan misi akan mengisinya lebih dulu.')}
function* do_travel(){
 if(S.loc)return;
 let a=locations().filter(l=>!l.guard&&!(l.i===472&&(S.q!==387||S.progress<16))&&(l.i!==76||heroes().some(k=>!k.t))&&(l.i!==85||S.hand.length>=2)&&(!([77,152,153,174,412].includes(l.i))||S.enc.length)&&(l.i!==149||S.hand.length>=1)&&(l.i!==166||l.d>=4)&&(l.i!==171||(caveTorch()&&!caveTorch().t)));
 let required=a.filter(by(99));let l=(required.length>1?yield* pick('The East Bight','Perjalanan wajib. Pilih salah satu lokasi ini.',required):required[0])|| (yield* pick('Pilih lokasi','Lokasi aktif berhenti menyumbang ancaman. Selesaikan lokasinya sebelum maju di misi.',a,true,c=>(c.safe?'Safe · ':'')+(c.quest_points-c.p)+' langkah'));
 if(!l)return;
 if(l.i===76){let h=yield* pick(l.name,'Lelahkan satu pahlawan.',heroes().filter(c=>!c.t));applyEffect(76,()=>h.t=true,'Biaya perjalanan')}
 if(l.i===85)applyEffect(85,()=>{for(let i=0;i<2;i++)S.bin.push(S.hand.splice(Math.floor(rand()*S.hand.length),1)[0]);note(l.name+' · Buang '+S.bin.slice(-2).map(x=>x.name).join(' dan '))},'Biaya perjalanan');
 if(l.i===149)applyEffect(149,()=>{let d=S.hand.splice(Math.floor(rand()*S.hand.length),1)[0];S.bin.push(d);note(l.name+' · Buang acak '+d.name)},'Biaya perjalanan');
 if([77,152,174,412].includes(l.i)){explain(l.name,'Biaya perjalanan',['Buka kartu pertemuan sebelum menjadikan lokasi ini aktif.'],l.effect_summary,l.i);yield* reveal()}
 if(l.i===153){let top=S.enc.shift();if(top){if(top.type==='Enemy'){S.stage.push(top);fx('reveal',top);note(l.name+' · '+top.name+' adalah musuh → masuk area ancaman.')}else{S.ed.push(top);note(l.name+' · Buang '+top.name+'.')}}}
 if(l.i===166){l.d=Math.max(0,l.d-4);note(l.name+' · Lepas 4 luka untuk menuju lokasi ini.')}
 if(l.i===171){yield* exhaustCaveTorch(caveTorch())}
 if(l.i===410&&S.stage.some(x=>x.type==='Enemy')){let e=yield* pick(l.name,'Pilih 1 musuh di area ancaman untuk dihadapi.',S.stage.filter(x=>x.type==='Enemy'));if(e)yield* engage(e)}
 if(l.i===421){let m=S.stage.find(x=>x.i===400||x.i===401);if(m&&m.r>0)m.r--}
 if(l.i===422){let oe=yield* searchEnc(x=>x.type==='Enemy'&&trait(x,'Orc'),l.name,'Cari 1 musuh Orc untuk langsung dihadapi.',true);if(oe)yield* engage(oe)}
 if(l.i===428&&S.deck.length)yield* millCard(S.deck.shift());
 if([429,506].includes(l.i)){let ue=S.ed.findLast(x=>x.type==='Enemy'&&(l.i===429||trait(x,'Undead')));if(ue){pull(S.ed,ue);S.stage.push(ue)}}
 if(l.i===466&&S.stage.some(x=>x.type==='Enemy'&&trait(x,'Warg'))){let w=S.stage.find(x=>x.type==='Enemy'&&trait(x,'Warg'));yield* engage(w);deal(w)}
 if(l.i===467){let w=yield* searchEnc(x=>x.type==='Enemy'&&trait(x,'Warg'),l.name,'Cari 1 musuh Warg untuk langsung dihadapi.',true);if(w)yield* engage(w)}
 if(l.i===477)threat(3);
 if(l.i===494)yield* splash([...tired()],1);
 if(l.i===521)enemies().forEach(e=>deal(e));
 if(l.i===533)enemies().filter(e=>trait(e,'Undead')).forEach(e=>deal(e));
 S.loc=pull(S.stage,l);cue('travel',l);note((required.length?'Perjalanan wajib · ':'Berjalan ke ')+l.name+'.');if(required.length)explain(l.name,'Wajib',['Karena belum ada lokasi aktif, The East Bight otomatis menjadi lokasi aktif.'],l.effect_summary,l.i);fx('ready',l);
 if(l.i===472&&S.threat<35)threat(35-S.threat);
 if(l.safe){
  for(let e of [...S.fight]){pull(S.fight,e);e.eng=false;S.stage.push(e)}
  for(let nr of [...gear().filter(by(496))])yield* detach(nr);
  if(l.i===484)draw(3);
  if(l.i===485)S.team.forEach(h=>heal(h,1));
  if(l.i===486&&S.bin.length){let r=yield* pick(l.name,'Kembalikan 1 kartu dari buangan ke tangan.',S.bin,true);if(r)S.hand.push(pull(S.bin,r))}
  if(l.i===487)heroes().forEach(h=>change(h,1,true));
 }
 if(l.i===114)applyEffect(114,orc,'Wajib','Perjalanan ke Tower Gate mengubah kartu teratas dek pemain menjadi Orc Guard 1/1/1.');
 if(l.i===90){let c=yield* pick(l.name,'Siapkan satu karakter yang lelah.',tired(),true);if(c)applyEffect(l.i,()=>untap(c))}
 if([91,150].includes(l.i)&&(yield* yes(l.name,'Tarik dua kartu.','Tarik kartu')))applyEffect(l.i,()=>draw(2));
 if(l.i===153&&S.deck.length&&(yield* yes(l.name,'Buang kartu teratas dekmu; jika sekutu, langsung masukkan ke permainan?'))){
 let top=S.deck.shift();
 if(top.type==='Ally'&&canEnter(top)){S.hand.push(top);yield* enter(top,S.hand)}
 else{S.bin.push(top);note(l.name+' · Buang '+top.name+' (bukan sekutu).')}
 }
 if(l.i===98)yield* caused(98,progress(1,l));
 while(S.loc&&ready().some(h=>match(h,'Spirit'))&&(yield* response(61,'Lelahkan karakter Spirit untuk 2 kemajuan.'))){(yield* pick('Strength of Will','Pilih karakter.',ready().filter(h=>match(h,'Spirit')))).t=true;yield* caused(61,progress(2,l))}
 for(let cb of [...S.hand.filter(by(341))])if(canEnter(cb)&&(yield* yes(cb.name,'Perjalanan selesai! Masukkan Curious Brandybuck dari tangan gratis?')))yield* enter(cb,S.hand);
}
const orderEnemy=(a,b)=>encCost(b)-encCost(a);
function* encounter(){
 let optMax=heroes().some(by(303))?2:1;
 for(let ePick=0;ePick<optMax;ePick++){
  let a=S.stage.filter(c=>c.type==='Enemy'&&!c.no_opt_engage&&![515,407].includes(c.i)).sort(orderEnemy);
  if(!a.length)break;
  let k=yield* pick(ePick?'Hadapi musuh tambahan (Halbarad)':'Hadapi musuh',skipEngagementChecks()?'Hanya pertemuan sukarela saat ini.':S.q===143?'Tahap Surprise Attack: ambang pertemuan semua musuh adalah 0!':'Pilih satu musuh secara sukarela. Musuh dengan ambang ≤ '+S.threat+' tetap mendekat otomatis.',a.filter(e=>(e.i!==94&&e.i!==158)||a.length===1),true,e=>encCost(e)<=S.threat&&!skipEngagementChecks()&&!has(e,269)?'Otomatis':'Sukarela');
  if(!k)break;
  yield* engage(k,true);
 }
 if(S.cfg.detail)yield* windowActions('Periksa ambang','Kamu masih bisa mengubah ancaman sebelum musuh mendekat.','Periksa musuh');
 if(!skipEngagementChecks())while(true){
 let legal=S.stage.filter(c=>c.type==='Enemy'&&!has(c,269)&&![515,407].includes(c.i)&&encCost(c)<=S.threat).sort(orderEnemy);
 if(!legal.length)break;
 let tied=legal.filter(e=>encCost(e)===encCost(legal[0]));
 let e=tied.length===1?tied[0]:yield* pick('Ambang sama','Tentukan musuh yang mendekat dahulu.',tied);
 yield* engage(e)
 }
}


function deal(e){if(S.enc.length){let s=S.enc.shift();e.sh.push(s);return s}}
function* attack(...v){let [c,k,j]=v;return yield* caused('Serangan ke '+c.name,do_attack(...v),'Serangan','Penyerang dilelahkan. Pertahanan dikurangi satu kali dari total serangan.')}
function* do_attack(e,list){
 let names=list.map(h=>h.name).join(' + '),knights=[];
 for(let h of list){if(!noExhaustCombat(h))h.t=true;fx('strike',h,0,e)}
 for(let h of list)if(h.i===280&&(yield* yes(h.name,'Riddermark Knight mendapat +2 Serangan dan dibuang setelah serangan ini?'))){modify(h,'x',2,280);knights.push(h)}
 for(let h of list)if(h.i===326&&(yield* yes(h.name,'Beri 1 luka pada Beechbone untuk memberi luka sebesar total lukanya ke '+e.name+'?'))){yield* damage(h,1);if(S.team.includes(h)&&h.d>0){if(yield* damage(e,h.d))return}}
 traceChanges();
 for(let h of list)for(let a of h.a.filter(c=>c.i===133&&!c.t)){
 if(yield* yes('Valor','Sembuhkan 1 luka '+h.name+' dan beri 1 luka pada '+e.name+'.')){
 pushCause(133);a.t=true;heal(h,1);let killed=yield* damage(e,1);popCause();if(killed)return
 }}
 let valid=()=>board().includes(e)&&list.some(h=>S.team.includes(h));
 if(S.cfg.detail)yield* windowActions('Sesudah deklarasi',names+' menyerang '+e.name+'. Aksi sekarang bisa menambah kekuatan.','Hitung serangan',false,valid);
 if(!valid())return;
 let attackers=list.filter(h=>S.team.includes(h)),power=sum(attackers,h=>atk(h,e));
 let effDef=attackers.length===1&&attackers[0].i===225?0:def(e);
 for(let h of attackers)if(atk(h,e)!==atk(h)){
 let id=h.i===8&&S.stage.includes(e)?8:53;
 explain(C[id].name,'Berkelanjutan',[h.name+' · Serangan '+atk(h)+' → '+atk(h,e)+' melawan '+e.name],(h.i===8&&S.stage.includes(e)?'Dúnhere menyerang sendiri ke area ancaman. ':'')+(has(h,53)&&trait(e,'Orc')?'Blade of Gondolin memberi +1 per pedang melawan Orc.':''),id);
 }
 if(S.cfg.detail)yield* windowActions('Kekuatan ditetapkan',power+' serangan sudah dihitung. Bonus berikutnya tidak mengubah total ini.','Terapkan serangan',false,valid);
 if(!valid())return;
 let n=Math.max(0,power-effDef),excess=Math.max(0,n-life(e)),line=names+' · '+power+' serang − '+effDef+' bertahan = '+n+' luka.';
 note(line);explain('Serangan ke '+e.name,'Serangan',[line],'Jumlahkan kekuatan semua penyerang. Kurangi pertahanan musuh sekali.');
 clash(attackers,e,power,effDef);
 S.inCombatAttack=true;let killed=yield* damage(e,n);S.inCombatAttack=false;
 if(attackers.length===1&&excess>0&&e.type==='Enemy'){
  let ff=attackers[0].a.find(a=>a.i===287&&!a.t);
  let otherFoes=S.fight.filter(x=>x!==e&&!x.unique);
  if(ff&&otherFoes.length&&(yield* yes(ff.name,'Lelahkan Firefoot untuk meneruskan '+excess+' kelebihan luka ke musuh non-unik lain?'))){
   let t=yield* pick(ff.name,'Pilih musuh sasaran kelebihan luka.',otherFoes);if(t){ff.t=true;yield* damage(t,excess)}
  }
 }
 if(killed){
 let replies=[];
 for(let h of attackers){
 if(h.i===4)replies.push(optional(4,'Legolas ikut mengalahkan '+e.name+'. Tambah 2 kemajuan.',function*(){yield* progress(2)}));
 for(let a of h.a.filter(by(53)))replies.push(optional(53,h.name+' menumpas '+e.name+'. Tambah 1 kemajuan.',function*(){yield* progress(1)},{label:a.name+' · '+h.name}));
 for(let a of h.a.filter(x=>x.i===300&&!x.t))replies.push(optional(300,'Lelahkan Rohan Warhorse untuk menyiapkan '+h.name+'.',function*(){a.t=true;untap(h)}));
 if(h.i===304&&S.stage.some(x=>x.type==='Enemy'))replies.push(optional(304,'Aragorn (Tactics): tarik 1 musuh lain di area ancaman untuk langsung dihadapi.',function*(){let f=yield* pick('Aragorn','Pilih musuh.',S.stage.filter(x=>x.type==='Enemy'),true);if(f)yield* engage(f)}));
 if((e.hit_points||0)>=5)for(let sn of h.a.filter(x=>x.i===317&&!x.t))replies.push(optional(317,'Lelahkan Sword of Númenor untuk +1 bekal pada '+h.name+'.',function*(){sn.t=true;change(h,1,true)}));
 }
 yield* ordered('Kemajuan setelah serangan',replies);
 for(let h of attackers.filter(x=>x.type==='Hero'&&x.a.some(a=>trait(a,'Weapon')&&!a.t))){
  if(S.deck.length&&S.loc?.i!==86&&(yield* response(265,'Foe-hammer: lelahkan Weapon pada '+h.name+' untuk menarik 3 kartu?'))){
   let w=yield* pick('Foe-hammer','Pilih Weapon yang dilelahkan.',h.a.filter(a=>trait(a,'Weapon')&&!a.t));if(w){w.t=true;draw(3)}break
  }
 }
 }
 for(let kn of knights)if(S.team.includes(kn))yield* leave(kn,'discard');
 if(S.cfg.detail)yield* windowActions('Sesudah menyerang','Gunakan aksi sebelum serangan berakhir.','Akhiri serangan')
}

function* shadow(...v){let [c,k,j]=v;return yield* caused(j.i,do_shadow(...v),'Bayangan',j.shadow_summary)}
function* do_shadow(e,defs,s){
 let un=!defs.some(h=>S.team.includes(h)),a,k;
 note('Bayangan · '+s.name+' · '+(s.shadow_summary||'tanpa efek'));fx('shadow',s);
 if(!s.shadow_summary){explain(s.name,'Bayangan',['Tidak ada efek bayangan untuk '+e.name+'.']);return}
 if(!cancelBlocked()&&(yield* response(62,'Batalkan bayangan '+s.name+' · '+s.shadow_summary))){explain('Hasty Stroke','Respons',['Bayangan '+s.name+' dibatalkan.'],C[62].effect_summary,62);return}
 let oldExtra=S.extra;
 explain(s.name,'Bayangan',[e.name+' · '+s.shadow_summary],un?'Tanpa pembela.':'Serangan dihadapi pembela.',s.i);
 switch(s.i){
 case 73:yield* exhaust(un?2:1,s.name);break;
 case 74:yield* splash([...S.team],un?2:1);break;
 case 75:threat(un?8:4);break;
 case 80:S.extra+=un?3:1;break;
 case 83:case 87:case 110:case 154:{
 a=((s.i===83||s.i===154)&&!un?defs.flatMap(h=>h.a):gear().filter(x=>![79,156,167,178,181].includes(x.i))).filter(x=>!permanent(x));
 if(un&&s.i!==87){for(let x of a)yield* detach(x)}
 else if(a.length)yield* detach(yield* pick(s.name,'Pilih satu perlengkapan yang dilepas.',a,false,x=>board().find(h=>h.a.includes(x))?.name));break}
 case 88:S.extra++;if(un)threat(3);break;
 case 92:{pull(e.sh,s);S.wolves.push(s);break}
 case 96:S.extra+=un?2:1;break;
 case 97:S.ignore=true;break;
 case 100:S.progress=Math.max(0,S.progress-(un?3:1));break;
 case 101:yield* supportShadow(e,deal(e));break;
 case 104:S.extra+=S.threat>=35?2:1;break;
 case 106:k=yield* pick(s.name,'Kembalikan sekutu lelah ke tangan.',allies().filter(h=>h.t));if(k)yield* leave(k,'return');else threat(3);break;
 case 111:threat(S.fight.length);break;
 case 112:pull(e.sh,s);S.iron.push(s);explain(s.name,'Bayangan',['Tarikan berikutnya dibatalkan seluruhnya.'],s.effect_summary,112);break;
 case 135:pull(e.sh,s);yield* engage(s);break;
 case 136:hurt().forEach(h=>h.t=true);break;
 case 146:{let ch=yield* pick(s.name,'Lelahkan 1 karakter'+(un?' dan berikan 2 luka padanya':'')+'.',ready().length?ready():S.team);if(ch){ch.t=true;if(un)yield* damage(ch,2)}break}
 case 147:{let ch=yield* pick(s.name,'Berikan 1 luka pada 1 karakter yang lelah.',tired());if(ch)yield* damage(ch,1);break}
 case 155:S.extra++;S.returnAfter=true;break;
 case 157:S.extra+=2;break;
 case 159:S.extraAttacks.push(e);break;
 case 162:S.extra+=S.fight.filter(x=>trait(x,'Goblin')).length;break;
 case 163:if(un&&allies().length){let al=yield* pick(s.name,'Serangan tanpa pembela: buang 1 sekutu.',allies());if(al)yield* leave(al,'discard')}break;
 case 164:{let ch=yield* pick(s.name,'Berikan 1 luka pada 1 karakter.',S.team);if(ch)yield* damage(ch,1);break}
 case 169:S.returnOnKill=true;break;
 case 170:S.extra+=trait(e,'Goblin')?3:1;break;
 case 171:e.b.noCombatDmg=true;break;
 case 173:S.threatPerDmg=true;break;
 case 177:{let liveD=defs.filter(h=>S.team.includes(h));if(liveD.length){let ch=liveD.length===1?liveD[0]:yield* pick(s.name,'Berikan 1 luka pada karakter pembela.',liveD);if(ch)yield* damage(ch,1)}break}
 case 179:{pull(e.sh,s);S.stage.push(s);fx('reveal',s);note('Bayangan · Stalking Goblin ditambahkan ke area ancaman!');break}
 case 517:{pull(e.sh,s);S.stage.push(s);fx('reveal',s);break}
 case 567:S.extra+=3;break;
 default:
  if(s.i>=409){
   let shTxt=s.shadow_summary||'';
   if(/\+3 Attack|\+3 \[Attack\]/i.test(shTxt)&&un)S.extra+=3;
   else if(/\+2 Attack|\+2 \[Attack\]/i.test(shTxt))S.extra+=2;
   else if(/\+\d+ Attack|\+X Attack/i.test(shTxt))S.extra+=1;
   else if(/Exhaust a character/i.test(shTxt))yield* exhaust(1,s.name);
   else if(/Deal 1 damage/i.test(shTxt)&&defs.length)yield* damage(defs[0],1);
   else if(/Raise.*threat by (\d+)/i.test(shTxt))threat(Number(RegExp.$1)||2);
  }
 }
 if(oldExtra!==S.extra)explain(s.name,'Bayangan',[e.name+' · Serangan '+(atk(e)+oldExtra)+' → '+(atk(e)+S.extra)],s.shadow_summary,s.i);
 if(e.i===109)yield* caused(109,leave(yield* pick(e.name,'Buang satu karakter sesudah efek bayangan.',S.team),'discard'))
}
function* enemyAttack(...v){let [c,k,j]=v;return yield* caused(c.i,do_enemyAttack(...v),'Serangan','Luka sama dengan serangan setelah efek bayangan dikurangi pertahanan pembela.')}
function* do_enemyAttack(e,wolf=false){
 S.attacking=e;S.extra=0;S.ignore=false;S.returnAfter=false;S.returnOnKill=false;S.threatPerDmg=false;e.done=true;
 if(e.i===169&&caveTorch()&&!caveTorch().t&&(yield* yes(e.name,'Lelahkan Cave Torch untuk membatalkan serangan Cavern Warg dan mengembalikannya ke area ancaman?','Batalkan serangan'))){
 yield* exhaustCaveTorch(caveTorch());pull(S.fight,e);e.eng=false;S.stage.push(e);note('Serangan Cavern Warg dibatalkan dan ia kembali ke area ancaman.');return
 }
 if(e.i===82||wolf){let extraCard=deal(e);if(extraCard){
 explain(e.name,'Wajib',[wolf?'Wolf Rider mendapat bayangannya sendiri.':'Musuh mendapat satu kartu bayangan tambahan.'],wolf?C[92].shadow_summary:e.effect_summary,e.i);
 yield* supportShadow(e,extraCard)}}if(e.i===95)applyEffect(95,()=>threat(1));
 let valid=()=>wolf?!S.ed.includes(e):board().includes(e);
 if(S.cfg.detail)yield* windowActions('Sebelum membela',e.name+' sudah menyerang. Kamu masih bisa menyiapkan pembela.','Pilih pembela',false,valid);
 if(!valid())return;
 let defs=[];
 while(S.team.some(h=>able(h)&&!defs.includes(h))){
 let h=yield* ask('Bertahan',e.name+' menyerang dengan kekuatan '+atk(e)+'. Bayangan bisa mengubah hasil.',[...pickCards(S.team.filter(able).filter(h=>!defs.includes(h)),h=>def(h)+' pertahanan'),opt(defs.length?'Cukup':'Tanpa pembela',null)],'target',{enemy:e,sel:defs});
 if(!h)break;defs.push(h);if(!noExhaustCombat(h))h.t=true;if(!S.together||wolf)break
 }
 if(defs.length)cue("guard",defs[0]);
 for(let dHero of defs.filter(x=>x.type==='Hero'))for(let doriH of heroes().filter(x=>x.i===305&&x!==dHero&&!x.t))if(yield* yes(doriH.name,'Lelahkan Dori untuk menambahkan +'+def(doriH)+' Pertahanan ke '+dHero.name+' pada serangan ini?')){doriH.t=true;modify(dHero,'f',def(doriH),305)}
 for(let dw of defs.filter(x=>x.i===327))if(yield* yes(dw.name,'Beri 1 luka pada Derndingle Warrior untuk +3 Pertahanan pada serangan ini?')){yield* damage(dw,1);if(S.team.includes(dw))modify(dw,'f',3,327)}
 let defenders=defs.filter(by(43)).map(h=>optional(43,'Beri 1 luka pada '+e.name+' sebelum bayangan.',function*(){yield* damage(e,1)},{when:valid}));
 if(defs.length)for(const c of S.hand.filter(by(51)))defenders.push(optional(51,'Bayar 2 bekal Tactics untuk memberi 2 luka pada '+e.name+'.',function*(){
 yield* pay(c);pull(S.hand,c);S.bin.push(c);fx('play',c);note('Respons · '+c.name);yield* damage(e,2)
 },{when:()=>valid()&&S.hand.includes(c)&&payable(c)}));
 yield* ordered('Respons pembela',defenders);
 if(!valid())return;
 if(S.cfg.detail){yield* windowActions('Sebelum bayangan','Pakai aksi sebelum membuka kartu bayangan.','Buka bayangan',false,valid);if(!valid())return}
 let seen=new Set();
 while(e.sh.some(s=>!seen.has(s))){
 let s=e.sh.find(k=>!seen.has(k));seen.add(s);yield* shadow(e,defs,s)
 }
 let noShadow=e.sh.some(s=>!s.shadow_summary);
 let live=()=>defs.filter(h=>S.team.includes(h)),amount=()=>Math.max(0,atk(e)+S.extra-(S.ignore?0:sum(live(),def)));

 let shNote=e.sh.length?' Bayangan terbuka: '+e.sh.map(s=>s.name+(s.shadow_summary?'':' (tanpa efek bayangan)')).join(', ')+'.':'';
 let desc=()=>e.name+' · '+(atk(e)+S.extra)+' serang − '+(S.ignore?0:sum(live(),def))+' bertahan = '+amount()+' luka. '+(!live().length?'Satu pahlawan menanggung semuanya.':'')+shNote;
 yield* windowActions('Serangan musuh',desc,'Terapkan luka',true,valid);
 if(!valid())return;
 let n=amount(),d=live().length===1?live()[0]:n?yield* pick('Penerima luka',n+' luka dari '+e.name+'.',live().length?live():heroes(),false,h=>life(h)+' nyawa'):null;
 explain(e.name,'Serangan',[desc()],S.ignore?'Efek Despair mengabaikan pertahanan.':live().length?'Pertahanan mengurangi serangan, paling rendah sampai nol.':'Tanpa pembela, satu pahlawan menerima semua luka.',e.i);
 clash([e],d||live()[0],atk(e)+S.extra,S.ignore?0:sum(live(),def),live());
 let killedChar=false;
 if(d){fx('strike',e,0,d);let excess=Math.max(0,n-life(d));if(e.i===93)S.trollHit=d;killedChar=yield* damage(d,n);S.trollHit=null;if(e.i===93&&excess)applyEffect(93,()=>threat(excess),'Wajib','Luka melebihi sisa nyawa. Selisihnya menaikkan ancaman.');if(e.i===168&&excess){S.progress=Math.max(0,S.progress-excess);note('Great Cave-troll mengurangi '+excess+' kemajuan misi dari kelebihan luka!')}if(S.threatPerDmg&&n>0)threat(n)}
 note(e.name+' menyerang · '+n+' luka.');
 if(killedChar){
  let sv=S.stage.find(by(401));
  if(sv){sv.r=Math.max(0,(sv.r||0)-1);if(sv.r<=0)finish(false,'Token Savage Counter-attack habis! Para penyintas gugur.')}
  if(e.i===425&&S.q===381){
   if(S.deck.length>=3&&(yield* yes('Thaurdir','Buang 3 kartu teratas dek agar Thaurdir tidak kembali ke area ancaman?','Buang 3 kartu'))){for(let m=0;m<3&&S.deck.length;m++)yield* millCard(S.deck.shift())}
   else if(S.fight.includes(e)){pull(S.fight,e);e.eng=false;S.stage.push(e)}
  }
  if(e.i===529&&d){let re=reanimateCardSolo(d);if(re)deal(re)}
 }
 if(S.loc?.i===521&&e.d>0)e.d=Math.max(0,e.d-1);
 if(S.cfg.detail)yield* windowActions('Sesudah luka','Selesaikan aksi sebelum serangan berakhir.','Akhiri serangan',false,valid);
 if(!valid())return;
 if(e.i===81)applyEffect(81,()=>e.r++);
 if((e.i===96&&noShadow||S.returnAfter||(S.returnOnKill&&killedChar))&&S.fight.includes(e))applyEffect(e.i,()=>{pull(S.fight,e);e.eng=false;S.stage.push(e)});
 if(e.i===100)applyEffect(100,()=>S.progress=Math.max(0,S.progress-1));
 for(let f of live().filter(x=>x.i===296&&!x.b.fastred))if(S.fight.includes(e)&&(yield* yes('Fastred','Kembalikan '+e.name+' ke area ancaman untuk menurunkan ancamanmu sebesar 2?'))){f.b.fastred=true;pull(S.fight,e);e.eng=false;S.stage.push(e);threat(-2)}
 if(e.i===165&&S.fight.includes(e)){
 let x=stageNum();
 let dropProg=S.progress>=x&&(yield* ask(e.name,'Setelah menyerang, kurangi '+x+' kemajuan misi atau kembalikan Goblin Chieftain ke area ancaman?',[opt('Kurangi '+x+' kemajuan misi',true),opt('Kembalikan ke area ancaman',false)]));
 if(dropProg){S.progress=Math.max(0,S.progress-x);note(e.name+' mengurangi '+x+' kemajuan misi.')}
 else{pull(S.fight,e);e.eng=false;S.stage.push(e);note(e.name+' kembali ke area ancaman.')}
 }
 if(wolf)clearShadows(e)
}
function* playerStrikePhase(){
 let legal=()=>strikeTargets().filter(e=>!e.hit);
 while(true){
 if(enemies().length||S.stage.some(by(166)))yield* windowActions('Serangan balasan','Siapkan penyerang atau perkuat seranganmu.',legal().length?'Pilih sasaran':'Lanjutkan');
 if(!legal().length)break;
 let e=yield* pick('Pilih musuh','Tiap musuh'+(S.stage.some(by(166))?' (atau Cracked Pillar)':'')+' boleh diserang satu kali. Gabungkan beberapa penyerang.',legal(),true,x=>x.i===166?'Luka '+x.d+'/4 · '+def(x)+' pertahanan':life(x)+' nyawa · '+def(x)+' pertahanan');
 if(!e)break;
 let sel=[];
 while(true){
 let a=S.team.filter(h=>able(h)&&(S.fight.includes(e)||e.i===166||canHitStage(h,e)));
 let k=yield* ask('Pilih penyerang','Serang '+e.name+'. Pilih satu karakter atau lebih.',[opt(sel.length?'Serang':'Kembali',null),...pickCards(a)],'select',{job:'attack',enemy:e,sel});
 if(!k)break;if(!pull(sel,k))sel.push(k)
 }
 if(sel.length){e.hit=true;yield* attack(e,sel)}
 }
}
function* combat(){
 let oathFirst=false;
 if(S.team.some(x=>x.unique&&trait(x,'Rohan'))&&S.team.some(x=>x.unique&&trait(x,'Gondor'))&&(yield* response(293,'Oath of Eorl: serang musuh lebih dulu sebelum musuh menyerang fase ini?'))){oathFirst=true;note('Oath of Eorl! Pemain menyerang lebih dulu fase ini.')}
 if(oathFirst)yield* playerStrikePhase();
 for(let e of [...S.fight].sort(orderEnemy))yield* supportShadow(e,deal(e));
 let riders=[];S.extraAttacks=[];
 if(blockable().length||S.cfg.detail)yield* windowActions('Awal pertempuran','Gunakan aksi sebelum musuh menyerang.','Siap bertahan');
 while(blockable().length||S.wolves.length||S.extraAttacks.length){
 let a=blockable(),extra=!!S.extraAttacks.length,wolf=!extra&&!!S.wolves.length;
 let e=extra?S.extraAttacks.shift():wolf?S.wolves.shift():a.length===1?a[0]:yield* pick('Urutan serangan','Pilih musuh yang menyerang lebih dulu.',a);
 if(extra){if(!S.fight.includes(e)||has(e,32))continue;clearShadows(e);yield* supportShadow(e,deal(e));note('Goblin Runners memicu serangan tambahan dari '+e.name+'!')}
 yield* enemyAttack(e,wolf);S.attacking=null;if(wolf&&!S.ed.includes(e))riders.push(e)
 }
 if(!oathFirst)yield* playerStrikePhase();
 if(S.q===394){for(let th of [...S.stage.filter(x=>x.i===515||x.i===407)]){deal(th);yield* enemyAttack(th);clearShadows(th)}}
 if(S.q!==393)for(let e of enemies())clearShadows(e);
 else{let th=S.stage.find(by(515));if(th&&th.sh.length>=3)flipThaurdirBoard()}
 for(let e of S.stage.filter(c=>c.i===94||c.i===158))yield* caused(e.i,damage(yield* pick(e.name,'Pilih karakter untuk menerima 1 luka.',S.team),1));
 for(let h of heroes())if(h.t&&has(h,178)){note('Watchful Eyes (Wajib) · '+h.name+' lelah di akhir pertempuran → buka 1 kartu pertemuan!');yield* reveal()}
 for(let e of riders){clean(e);S.enc.unshift(e);note('Wolf Rider kembali ke atas dek pertemuan setelah pertempuran.')}
}
function* flipDayNightSolo(){
 S.isNight=!S.isNight;
 let cur=S.stage.find(x=>x.i===402||x.i===403);
 if(cur)S.stage[S.stage.indexOf(cur)]=card(S.isNight?403:402);
 note(S.isNight?'Malam tiba (Nightfall)!':'Fajar menyingsing (Daybreak)!');
 if(!S.isNight){
  for(let e of [...S.fight]){pull(S.fight,e);e.eng=false;S.stage.push(e)}
  if(S.q===383)draw(1);
  if(S.q===384)S.progress=0;
 }else{
  if(S.q===382)threat(1);
  if(S.q===383){let al=allies().find(x=>x.type==='Ally');if(al)yield* leave(al,'discard')}
  for(let bw of [...S.stage.filter(by(462))]){yield* engage(bw);deal(bw);yield* enemyAttack(bw);clearShadows(bw)}
  yield* reveal();
 }
}
function* refresh(...v){let [c,k,j]=v;return yield* caused('Pemulihan',do_refresh(...v),'Fase','Kartu yang lelah disiapkan kembali. Luka tidak pulih otomatis.')}
function* do_refresh(){
 let trackers=S.team.filter(by(229)).length;
 for(let h of S.team){
 if(has(h,496))continue;
 let n=webCount(h)*2;if(h.t&&n){
 if(h.r<n||!(yield* yes('Caught in a Web','Bayar '+n+' bekal dari '+h.name+' agar siap kembali.','Bayar'))){explain(C[79].name,'Berkelanjutan',[h.name+' tetap lelah. Biaya '+n+' bekal tidak dibayar.'],C[79].effect_summary,79);continue}
 applyEffect(79,()=>change(h,-n),'Biaya')}
 let wasTired=h.t;
 h.t=false;
 if(wasTired&&trackers&&trait(h,'Silvan')&&h.d>0)heal(h,trackers);
 }
 gear().forEach(a=>a.t=false);
 let refRaise=(S.campaign&&S.sc===9)?Math.max(1,(stageNum()-1)+S.victory.filter(isSideQuest).length):1;
 applyEffect('Pemulihan',()=>threat(refRaise),'Fase','Ancaman pemain naik '+refRaise+' pada fase pemulihan.');if(S.loc?.i===103)applyEffect(103,()=>threat(1));
 if(S.q===377){let stFoes=S.stage.filter(x=>x.type==='Enemy').length;if(stFoes)threat(stFoes)}
 if(S.stage.some(by(451)))threat(2);
 if(S.loc?.i===420&&S.team.length)yield* damage(heroes()[0]||S.team[0],1);
 if((S.q===380)&&S.deck.length)yield* millCard(S.deck.shift());
 if(S.stage.some(by(434))){let uCnt=S.fight.filter(x=>trait(x,'Undead')).length;for(let m=0;m<uCnt&&S.deck.length;m++)yield* millCard(S.deck.shift())}
 if(S.stage.some(by(455))){let top3=S.enc.splice(0,3);S.ed.push(...top3);let ud=S.ed.findLast(x=>x.type==='Enemy'&&trait(x,'Undead'));if(ud){pull(S.ed,ud);S.stage.push(ud)}}
 if(locations().some(by(533))&&S.deck.length){let tc=S.deck.shift();if(tc.type==='Ally')reanimateCardSolo(tc);else S.bin.push(tc)}
 for(let tc of [...field().filter(x=>(x.time||0)>0)]){
  tc.time--;
  if(tc.time===0){
   if(tc.i===416)finish(false,'Waktu Rescue Iârion habis! Iârion gagal diselamatkan.');
   if(tc.i===424){if(heroes().length)yield* damage(heroes()[0],4);tc.time=4}
   if(tc.i===428){for(let m=0;m<5&&S.deck.length;m++)yield* millCard(S.deck.shift());tc.time=1}
   if(tc.i===483){let chars=(tc.captured||[]).filter(x=>x.type==='Hero'||x.type==='Ally').length;tc.captured=[];pull(S.stage,tc);if(chars)threat(3*chars)}
  }
 }
 if(S.q===391&&(S.questTime||0)>0){S.questTime--;if(S.questTime===0)yield* advanceRhudaurSolo()}
 if(S.sc===8)yield* flipDayNightSolo();
 if(S.q===393&&S.stage.some(by(407)))flipThaurdirBoard();
 if(S.q===394&&S.stage.some(by(515)))flipThaurdirBoard();
 if(S.cfg.detail||S.hand.some(c=>c.i===24&&!reason(c))||abilities().some(c=>[19,35,9,11,29,31,27,10,167,181,202,219,244].includes(c.i)))yield* windowActions('Akhir ronde','Kartu kembali siap. Kamu masih bisa memakai aksi.','Ronde berikut');
 for(let h of [...S.team]){
 if(h.temp||h.boost){
 let mix=h.boost;if(h.temp&&mix)mix=yield* ask('Beorn dan Sneak Attack','Pilih efek akhir fase yang berlaku lebih dulu.',[opt('Kembali ke tangan',false),opt('Kocok ke dek',true)]);
 yield* caused(mix?45:24,leave(h,mix?'shuffle':'return'),'Akhir fase');continue
 }
 if(h.i===72||h.musterTemp)yield* caused(h.musterTemp?294:72,leave(h,'discard'),'Akhir ronde',h.musterTemp?'Sekutu dari The Muster of Rohan dibuang pada akhir ronde.':'Gandalf meninggalkan permainan pada akhir ronde.');
 if(h.cardolanTemp)yield* caused(370,leave(h,'shuffle'),'Akhir ronde','Ranger of Cardolan dikocok kembali ke dek pada akhir ronde.');
 if(has(h,116))applyEffect(116,()=>threat(2));
 if(has(h,117))yield* caused(117,damage(h,1));
 if(has(h,181))applyEffect(181,()=>threat(2))
 }
 if(heroes().some(by(308))&&S.hand.length){note('Erestor (Wajib) · Membuang seluruh '+S.hand.length+' kartu tangan pada akhir ronde.');while(S.hand.length)S.bin.push(S.hand.pop())}
 pushCause('Akhir ronde','Durasi','Bonus ronde seperti Forest Spider dan Mendor’s Support berakhir.');for(let c of board().concat(gear()))Object.assign(c,{used:false,done:false,hit:false,rush:0,support:0,roundW:0,roundX:0,roundF:0,noExhaustQuest:false,noAttackRound:false});
 popCause();cue('refresh');S.round++;S.allyPlayed=false;S.support=false;S.qProgRound=0;S.engagedThisRound=false;S.noQuestThreat=false;S.skipQuestRound=false;S.roundEngDelta=0;S.furiousDefDrop=false;S.forbiddenUsed=false;S.decipherRound=0;S.weatherSurgedRound=false;S.undeadSurgedRound=false
}
function init(cfg){
 let {d,sc,easy,camp,seed}=cfg;
 S={cfg,seed,uid:0,d,sc,easy,round:1,phase:0,team:[],dead:[],stage:[],fight:[],hand:[],log:[],fx:[],enc:[],bin:[],ed:[],victory:[],iron:[],wolves:[],aside:[],extraAttacks:[],encounterSetAside:[],orcDeck:[],captured:[],questCaptured:[],questGear:[],currentQuest:null,favorValar:null,q:START_QUEST[sc],bonus:0,progress:0,qProgRound:0,noQuestProg:false,setting:true,campaign:!!camp};
 S.team=heroSet(cfg).map(card);S.threat=Math.max(0,sum(S.team,h=>h.threat_cost)+(camp?.penalty||0)-(camp?.threatReduction||0));
 if(easy)S.team.forEach(c=>c.r++);
 S.deck=listFor(cfg).map(card);
 if(S.deck.some(by(322)))S.encounterSetAside=[card(323),card(323),card(323)];
 if(camp&&camp.include!==false&&((sc>0&&sc<=2)||camp.support))S.deck.push(card(132));
 for(let bid of (camp?.boons||[]))if(bid===187||bid>=540)S.deck.push(card(bid));
 shuffle(S.deck);draw(6);
 C.forEach((c,i)=>{if(c.category==='encounter'&&!c.setup_only&&data.meta.encounter_decks[scenarios[sc]].sets.includes(c.encounter_set)){
 let copies=easy?c.easy:c.copies;
 for(let j=0;j<copies;j++)S.enc.push(card(i))
 }});
 if(camp?.burden)S.enc.push(card(camp.burden));
 if(camp?.burdens?.length)for(let b of camp.burdens)S.enc.push(card(b));
 if(!sc){for(let i of [87,90])S.stage.push(pull(S.enc,S.enc.find(by(i))))}
 if(sc===2)S.enc=S.enc.filter(c=>c.i!==109&&!objective(c));
 if(sc===3){
 let eaves=S.enc.find(by(148));if(eaves)S.stage.push(pull(S.enc,eaves));
 let troop=S.enc.find(by(157));if(troop)S.aside.push(pull(S.enc,troop));
 }
 if(sc===4){
 for(let id of [165,166,167]){let x=S.enc.find(by(id));if(x)S.aside.push(pull(S.enc,x))}
 }
 if(sc===5){
  S.team.push(card(398));
  let ow=S.enc.find(by(409));if(ow)S.stage.push(pull(S.enc,ow));
  let loc=S.enc.find(x=>x.type==='Location');if(loc)S.stage.push(pull(S.enc,loc));
 }
 if(sc===6){
  for(let id of [438,418]){let x=S.enc.find(by(id));if(x)S.aside.push(pull(S.enc,x))}
  for(let x of [...S.enc])if([417,422,435,436,437].includes(x.i))S.orcDeck.push(pull(S.enc,x));
  shuffle(S.orcDeck);S.stage.push(card(400));
  if(S.orcDeck.length)S.stage.push(S.orcDeck.shift());
  let loc=S.enc.find(x=>x.type==='Location');if(loc)S.stage.push(pull(S.enc,loc));
 }
 if(sc===7){
  S.team.push(card(398));
  let th=S.enc.find(by(425));if(th)S.aside.push(pull(S.enc,th));
  let fs=S.enc.find(by(430));if(fs)S.stage.push(pull(S.enc,fs));
 }
 if(sc===8){
  S.team.push(card(399));S.isNight=false;S.stage.push(card(402));
  let pl=S.enc.find(by(460));if(pl)S.aside.push(pull(S.enc,pl));
  let sh=S.enc.find(by(440));if(sh)S.loc=pull(S.enc,sh);
 }
 if(sc===9){
  for(let id of [471,472]){let x=S.enc.find(by(id));if(x)S.aside.push(pull(S.enc,x))}
 }
 if(sc===10){
  S.team.push(card(399));
  let sqs=[497,498,499].map(id=>pull(S.enc,S.enc.find(by(id)))).filter(Boolean);
  let sfs=[484,485,486,487].map(id=>pull(S.enc,S.enc.find(by(id)))).filter(Boolean);
  shuffle(sqs);shuffle(sfs);
  let sq0=sqs.shift(),sf0=sfs.shift();
  if(sf0&&sq0){sf0.guard=sq0;S.stage.push(sq0,sf0)}
  let st=S.enc.find(by(488));if(st)S.stage.push(pull(S.enc,st));
  S.enc.push(...sqs,...sfs);
 }
 if(sc===11){
  S.team.push(card(399));S.questTime=5;
  let gh=S.enc.find(by(500));if(gh)S.loc=pull(S.enc,gh);
  let th=S.enc.find(by(501));if(th)S.aside.push(pull(S.enc,th));
  for(let id of [512,513,514]){let sq=S.enc.find(by(id));if(sq)S.stage.push(pull(S.enc,sq))}
  let ac=S.enc.find(by(449));if(ac)S.stage.push(pull(S.enc,ac));
 }
 if(sc===12){
  let th=S.enc.find(by(515));if(th)S.stage.push(pull(S.enc,th));
  let cg=S.enc.find(by(516));if(cg)S.stage.push(pull(S.enc,cg));
  let ab=S.enc.find(by(519));if(ab)S.loc=pull(S.enc,ab);
 }
 if(sc===13){
  for(let id of [527,528]){let x=S.enc.find(by(id));if(x)S.aside.push(pull(S.enc,x))}
 }
 shuffle(S.enc);
}
function* setup(...v){let [c,k,j]=v;return yield* caused('Persiapan skenario',do_setup(...v),'Aturan',undefined)}
function* do_setup(){
 let camp=S.cfg.camp;
 if(yield* ask('Tangan awal','Simpan enam kartu ini atau tukar semuanya satu kali sebelum memulai.',[opt('Mulai bermain',false),opt('Tukar semua kartu',true)],'start')){
 S.deck.push(...S.hand.splice(0));shuffle(S.deck);draw(6);
 yield* ask('Tangan baru','Enam kartu pengganti sudah siap. Setiap pahlawan akan mendapat 1 bekal dan kamu menarik 1 kartu.',[opt('Mulai bermain',false)],'start')}
 if(camp){
 if(S.sc<2)S.team.push(card(131));
 else if(S.sc===2){
 for(let [i,h] of camp.items||[]){let x=heroes().find(by(h));if(x)x.a.push(card(i))}
 yield* attach(yield* pick('Appointed by Fate','Pilih penerima tambahan 1 bekal per ronde.',heroes()),card(134));S.team.push(card(131))
 }else{
 if((camp.reward||camp.legacy)&&!camp.mendorLost&&!S.team.some(by(131))){S.team.push(card(131));note('Mendor mendampingi rombongan dari kumpulan kampanye!')}
 for(let [i,h] of camp.items||[]){let x=heroes().find(by(h));if(x){let a=card(i);if(camp.usedBoons?.includes(i))a.campUsed=true;x.a.push(a)}}
 if(S.sc===3){
 let boonIds=[182,183,184,185].filter(id=>!gear().some(by(id)));
 if(boonIds.length){
 let bCard=yield* pick('Adaptation Boon','Kampanye The Oath: pilih 1 kartu Adaptation untuk dipasang permanen pada pahlawan.',boonIds.map(card));
 if(bCard){let h=yield* pick('Pasang '+bCard.name,'Pilih pahlawan yang menerima '+bCard.name+'.',heroes());if(h)yield* attach(h,bCard)}
 }
 if(!S.enc.some(by(179))){S.enc.push(card(179));shuffle(S.enc);note('Beban kampanye Stalking Goblin dikocok ke dek pertemuan.')}
 }
 if(S.sc===4){
 S.hand.push(card(186));note('Bantuan kampanye No Time to Waste! ditambahkan ke tangan awal.');
 if(!S.enc.some(by(180))){S.enc.push(card(180));shuffle(S.enc);note('Beban kampanye Shiny Distraction dikocok ke dek pertemuan.')}
 }
 }
 }
 if(S.sc===1){
 yield* reveal();
 if(!enemies().some(by(93))){let c=S.enc.find(by(93));if(c){S.stage.push(pull(S.enc,c));shuffle(S.enc)}}
 }
 if(S.sc===2){
 for(let i of [115,116,117]){let o=card(i);S.stage.push(o);yield* reveal(o)}
 let a=heroes();S.prison=pull(S.team,a.find(by(camp?.prison))||a[Math.floor(rand()*a.length)]);note(S.prison.name+' ditawan.')
 if(camp){let m=S.team.find(by(131));if(m){S.mendor=pull(S.team,m);note('Mendor juga ditawan. Ambil objektif pertama untuk membebaskannya.')}note('Kartu yang melekat pada '+S.prison.name+' tidak aktif selama ia ditawan.')}
 }
 if(S.sc===4){
 let ct=takeAside(167);
 let h=yield* pick('Cave Torch','Pasang Cave Torch (Restricted) pada salah satu pahlawanmu.',heroes());
 if(h)yield* attach(h,ct);
 let loc=yield* searchEnc(x=>x.type==='Location','The Dark of Nibin-Dûm','Pilih 1 lokasi dari dek pertemuan untuk diletakkan di area ancaman.',false);
 if(loc){S.stage.push(loc);fx('reveal',loc);note(loc.name+' diletakkan di area ancaman.')}
 }
 if(S.sc>=5&&camp){
  if([5,7].includes(S.sc)){let ia=S.team.find(by(398));if(ia)ia.a.push(card(540))}
  if([5,6,7].includes(S.sc)){
   let pti=card(541);pti.d=camp.innocentDmg||0;S.stage.push(pti);
   if(S.sc===5&&(yield* yes('Protect the Innocent','Taruh 4 luka pada Protect the Innocent untuk +1 bekal awal ke tiap pahlawan?','+1 Bekal semua pahlawan'))){pti.d+=4;heroes().forEach(h=>change(h,1,true))}
  }
  if(S.sc>=8&&(camp.innocentDmg||0)>0){let arv=card(542);arv.d=camp.innocentDmg;S.stage.push(arv)}
  if(S.sc===6){S.enc.push(card(544));shuffle(S.enc)}
  if([8,10,11].includes(S.sc)&&camp.amarthiulCourage){let am=S.team.find(by(399));if(am)am.a.push(card(551))}
  if(S.sc===8){S.hand.push(card(556));S.enc.push(card(557));shuffle(S.enc)}
  if(S.sc===12){
   let pool=[573,574,575,576].filter(id=>!(camp.boons||[]).includes(id));
   if(pool.length){let b=yield* pick('Bantuan Rivendell','Pilih 1 Boon dari Elrond untuk tangan awalmu.',pool.map(card));if(b){S.hand.push(b);(S.gainedBoons??=[]).push(b.i)}}
  }
  if(S.sc===13){
   for(let [hid,dmg] of (camp.carnDumInjuries||[])){let h=heroes().find(by(hid));if(h&&dmg>0)h.d=Math.min(hp(h)-1,dmg)}
   let bInDeck=S.deck.find(x=>x.category==='boon');if(bInDeck)S.hand.push(pull(S.deck,bInDeck));
  }
 }
 if(S.sc===7){
  let bs=S.enc.find(by(427));if(bs){pull(S.enc,bs);yield* engage(bs)}
  yield* reveal();
 }
 if(S.sc===8)yield* reveal();
 if(S.sc===9){
  S.deck.push(...S.hand.splice(0));
  let keepH=yield* pick('Escape from Mount Gram','Pilih 1 pahlawan awal yang sudah bebas. Pahlawan lain & dekmu masuk ke Tumpukan Tawanan!',heroes());
  let others=heroes().filter(h=>h!==keepH);
  S.setAsidePermBoons=[];
  for(let oh of others){
   for(let a of oh.a.splice(0))if(permanent(a))S.setAsidePermBoons.push([a.i,oh.i]);
   pull(S.team,oh);
  }
  S.threat=Math.max(0,(keepH?.threat_cost||9)+(camp?.penalty||0)-(camp?.threatReduction||0));
  S.captured=shuffle([...others,...S.deck.splice(0)]);
  S.q=386;S.progress=0;
  for(let k=0;k<7&&S.captured.length;k++)S.questCaptured.push(S.captured.shift());
  let pc=S.enc.find(by(476));
  if(pc){pull(S.enc,pc);captureCardsTo(pc,3);S.stage.push(pc)}
  if(camp){let ltd=card(559);ltd.quest_points=8;ltd.captured=S.captured.splice(-5);S.stage.push(ltd)}
  note('Gornákh’s Dungeons! Majukan misi atau jelajahi Prison Cell untuk membebaskan pahlawan & kartumu!')
 }
 if(S.sc===13){yield* reveal();reanimateCardSolo(S.deck.shift())}
 S.setting=false;note(scenarios[S.sc]+' · '+deckTitle(S.cfg))
}
function* game(cfg){
 init(cfg);
 if(cfg.explain){Object.assign(S,{tracing:true,traces:[],batch:0,causes:[]});traceChanges()}
 try{
 if(S.threat>=50)threat(0);
 yield* setup();
 for(;;){
 yield* phase(0);applyEffect('Bekal ronde '+S.round,()=>{for(let h of heroes())if(!has(h,496))change(h,1+(h.i===302&&S.fight.length>=2?1:0));draw(1+(S.team.some(by(191))&&S.team.filter(x=>trait(x,'Dwarf')).length>=5?1:0)+(heroes().some(by(308))?3:0))},'Fase','Setiap pahlawan aktif mendapat 1 bekal. Pemain menarik 1 kartu.');
 for(let h of heroes())if(has(h,134))applyEffect(134,()=>change(h,1));
 if(cfg.detail)yield* windowActions('Akhir fase bekal','Gunakan aksi sebelum fase Persiapan.','Ke persiapan');
 yield* phase(1);
 yield* windowActions('Persiapan',()=>S.hand.some(c=>!reason(c))?'Pilih kartu berpendar untuk dimainkan. Bekal yang tersisa bisa disimpan.':'Tidak ada kartu tangan yang bisa dimainkan. Periksa kemampuan atau lanjut ke misi.','Lanjut ke misi',true);
 yield* phase(2);yield* quest();
 if(cfg.detail)yield* windowActions('Akhir misi','Pakai aksi sebelum melanjutkan perjalanan.','Lanjutkan');yield* phase(3);yield* travel();if(cfg.detail)yield* windowActions('Usai perjalanan','Pakai aksi sebelum pertemuan.','Lanjutkan');
 yield* phase(4);yield* encounter();if(cfg.detail)yield* windowActions('Akhir pertemuan','Gunakan aksi sebelum bayangan dibagikan.','Ke pertempuran');
 yield* phase(5);yield* combat();
 yield* phase(6);yield* refresh()
 }
 }catch(err){if(!S.end||err!==S.end)throw err}
}



// Kampanye normal. State of a won scenario is immutable during preparation.
function chronicleId(){return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9)}
function freshCamp(ids,id,legacy=false,mode='core',rangerLegacy=false){
 validateHeroes(ids);
 return {id,heroes:[...ids],fallen:[],penalty:0,items:[],log:[],legacy,...(rangerLegacy?{rangerLegacy:true}:{}),support:legacy,burden:null,burdens:[],boons:rangerLegacy?[187]:[],usedBoons:[],prison:null,mode}
}
function conclude(state=S){
 if(!state.cfg.camp||!state.end?.win)throw Error('Selesaikan skenario ini dahulu.');
 const cfg=state.cfg,sc=state.sc,base=heroSet(cfg),dead=state.dead.map(c=>c.i),live=state.team.filter(c=>c.type==='Hero');
 let camp={...freshCamp(base,cfg.camp.id,cfg.camp.legacy,cfg.camp.mode||'core'),...cfg.camp};
 const startSc=camp.mode==='angmar9'?5:camp.mode==='mini'?3:0,lastSc=camp.mode==='angmar9'?13:(camp.mode==='mirkwood5'||camp.mode==='mini')?4:2;
 if((camp.log||[]).length!==sc-startSc)throw Error('Urutan bab tidak sesuai dengan jurnal.');
 camp.nextSc=sc+1;
 camp.fallen=[...new Set([...camp.fallen,...dead])];
 const liveIds=new Set(live.map(h=>h.i));
 const keptRetired=(camp.items||[]).filter(([,id])=>!camp.fallen.includes(id)&&!liveIds.has(id));
 const liveItems=live.flatMap(h=>h.a.filter(permanent).map(a=>[a.i,h.i]));
 camp.items=sc>=1?[...keptRetired,...liveItems]:(camp.items||[]).filter(([,id])=>!camp.fallen.includes(id));
 camp.burdens=[...(camp.burdens||[])];
 camp.boons=[...(camp.boons||[])];
 for(let gb of (state.gainedBoons||[]))if(!camp.boons.includes(gb))camp.boons.push(gb);
 if(state.removedRanger)camp.boons=camp.boons.filter(id=>id!==187);
 camp.usedBoons=[...new Set([...(camp.usedBoons||[]),...live.flatMap(h=>h.a.filter(a=>a.campUsed).map(a=>a.i))])];
 let gained=[...(state.gainedBoons||[])];
 if(sc===0){
 camp.burden=state.q===121?135:136;camp.support=true;
 gained=[132,camp.burden]
 }else if(sc===1){
 const wounded=live.filter(h=>h.d===Math.max(...live.map(c=>c.d)));
 const next=(Math.imul(1664525,state.seed)+1013904223)>>>0;
 camp.prison=wounded[Math.floor(next/4294967296*wounded.length)].i;
 camp.tied=wounded.length>1;gained=liveItems.map(x=>x[0])
 }else if(sc===2){
 camp.reward=state.team.some(by(131));
 if(camp.reward)gained.push(131);
 if(lastSc===2)camp.completed=true;
 }else if(sc===3){
 gained=liveItems.map(x=>x[0]).filter(id=>id>=182&&id<=185);
 if(!camp.burdens.includes(179)){camp.burdens.push(179);gained.push(179)}
 if(state.round>=6&&!camp.burdens.includes(181)){camp.burdens.push(181);gained.push(181)}
 if(state.mendorRemoved||((camp.reward||camp.legacy)&&!camp.mendorLost&&!state.team.some(by(131))))camp.mendorLost=true;
 }else if(sc===4){
 camp.completed=true;
 if(!camp.burdens.includes(180))camp.burdens.push(180);
 if(!state.removedNoTime&&!camp.boons.includes(186))camp.boons.push(186);
 if(state.threat<40&&!camp.boons.includes(187)){camp.boons.push(187);camp.rangerReward=true;gained.push(187)}
 if(state.mendorRemoved||((camp.reward||camp.legacy)&&!camp.mendorLost&&!state.team.some(by(131))))camp.mendorLost=true;
 }else if(sc===5||sc===6){
  let pti=state.stage.find(by(541));if(pti)camp.innocentDmg=pti.d||0;
  for(let [bid] of liveItems)if(bid>=545&&bid<=549&&!gained.includes(bid))gained.push(bid);
 }else if(sc===7){
  let pti=state.stage.find(by(541));if(pti)camp.innocentDmg=pti.d||0;
  if(state.thaurdirBurden&&!camp.burdens.includes(state.thaurdirBurden)){camp.burdens.push(state.thaurdirBurden);gained.push(state.thaurdirBurden)}
  if(!S.victory.some(by(540))&&!camp.boons.includes(540)){camp.boons.push(540);gained.push(540)}
  else{camp.amarthiulCourage=true;gained.push(551)}
 }else if(sc===8){
  if(!camp.boons.includes(556)){camp.boons.push(556);gained.push(556)}
  if(state.fendDefeated)camp.threatReduction=(camp.threatReduction||0)+2;
  else if(!camp.burdens.includes(557))camp.burdens.push(557);
 }else if(sc===10){
  for(let lt of (state.revealedLosingTime||[])){camp.burdens.push(lt);gained.push(lt)}
 }else if(sc===11){
  for(let [clId,bkId] of [[404,569],[405,570],[406,571]])if(gear().some(by(clId))&&!camp.boons.includes(bkId)){camp.boons.push(bkId);gained.push(bkId)}
  camp.amarthiulUnlocked=true;
 }else if(sc===12){
  camp.amarthiulUnlocked=true;
  camp.carnDumInjuries=live.map(h=>[h.i,h.d]);
 }else if(sc===13){
  camp.completed=true;
 }
 let points=state.threat+sum(state.dead,c=>c.threat_cost)+sum(live,h=>h.d)+10*(state.round-1)-sum(state.victory,c=>c.victory_points||0);
 const chapter={sc,round:state.round,threat:state.threat,points,dead,gained,heroes:[...base],penalty:camp.penalty,stage:state.q,injuries:live.map(h=>[h.i,h.d]),cards:listFor(cfg).length,attempt:cfg.attempt||1};
 camp.log=[...camp.log,chapter];
 let ids=base.map(i=>dead.includes(i)?null:i),fallback=[],heroPool=campaignHeroIds(camp);
 for(let j=0;j<3;j++)if(ids[j]===null&&sc<lastSc&&!heroPool.some(i=>!camp.fallen.includes(i)&&!ids.includes(i)&&!base.includes(i))){
 let id=base[j];ids[j]=id;camp.fallen=camp.fallen.filter(i=>i!==id);fallback.push(id)
 }
 return {camp,ids,fallback,sc:sc+1,base:[...base],list:[...listFor(cfg)],name:cfg.customName||'Dek rombongan',easy:cfg.easy,detail:!!cfg.detail}
}
function extendCampaignTo5(r){
 if(!r||!r.camp||r.sc!==3||r.camp.mode==='mirkwood5')return r;
 r.camp={...r.camp,mode:'mirkwood5',burdens:[...(r.camp.burdens||[])],boons:[...(r.camp.boons||[])],usedBoons:[...(r.camp.usedBoons||[])]};
 delete r.camp.completed;
 let heroPool=campaignHeroIds(r.camp);
 r.ids=r.base.map((id,j)=>r.ids[j]==null||r.camp.fallen.includes(id)?null:id);
 r.fallback=r.fallback||[];
 for(let j=0;j<3;j++)if(r.ids[j]===null&&!heroPool.some(i=>!r.camp.fallen.includes(i)&&!r.ids.includes(i)&&!r.base.includes(i))){
  let id=r.base[j];r.ids[j]=id;r.camp.fallen=r.camp.fallen.filter(i=>i!==id);r.fallback.push(id)
 }
 return r
}
function eligible(r,j){
 const hero=r.base[j],dead=r.camp.fallen.includes(hero),freeSwap=r.camp.mode==='angmar9'&&(r.sc===8||r.sc===12);
 const swapped=r.ids.some((h,k)=>k!==j&&!r.camp.fallen.includes(r.base[k])&&h!==r.base[k]);
 if(!dead&&!freeSwap&&(swapped||r.fallback.includes(hero)))return [];
 return campaignHeroIds(r.camp,r.sc).filter(i=>!r.camp.fallen.includes(i)&&!r.ids.includes(i)&&(freeSwap||!r.base.includes(i)||i===hero))
}
function chooseMember(r,j,i){
 if(!eligible(r,j).includes(i))throw Error('Pahlawan ini tidak tersedia untuk posisi tersebut.');
 r.ids[j]=i
}
function penaltyFor(r){
 if(r.camp.mode==='angmar9'&&(r.sc===8||r.sc===12)){
  const forcedDeadSwaps=r.ids.filter((id,j)=>id!==null&&id!==r.base[j]&&r.camp.fallen.includes(r.base[j])).length;
  return r.camp.penalty+forcedDeadSwaps+r.fallback.length
 }
 return r.camp.penalty+r.ids.filter((id,j)=>id!==null&&id!==r.base[j]).length+r.fallback.length
}
function nextConfig(r,seedValue){
 const startSc=r.camp.mode==='angmar9'?5:r.camp.mode==='mini'?3:0,lastSc=r.camp.mode==='angmar9'?13:(r.camp.mode==='mirkwood5'||r.camp.mode==='mini')?4:2;
 const freeSwap=r.camp.mode==='angmar9'&&(r.sc===8||r.sc===12);
 if(r.sc<=startSc||r.sc>lastSc||r.camp.log.length!==r.sc-startSc)throw Error('Bab tujuan tidak valid.');
 validateHeroes(r.ids);
 if(r.ids.some(id=>r.camp.fallen.includes(id)))throw Error('Pahlawan gugur tidak boleh kembali.');
 const voluntary=r.ids.filter((i,j)=>i!==r.base[j]&&!r.camp.fallen.includes(r.base[j]));
 if(!freeSwap&&(voluntary.length>1||r.ids.some((id,j)=>id!==r.base[j]&&r.base.includes(id))))throw Error('Hanya satu pahlawan yang boleh diganti secara sukarela.');
 const camp={...r.camp,heroes:[...r.ids],penalty:penaltyFor(r)};
 // If the recorded prisoner retired, keep the original log and use the normal random draw.
 return setupRoster({party:[...r.ids],camp,sc:r.sc,build:'custom',list:[...r.list],customName:r.name,easy:r.easy,detail:r.detail,attempt:1,seed:seedValue})
}


// Two to four seats share the encounter board. owner is immutable, ctrl follows control.
const coop=(()=>{
const seat=p=>S.players[p],live=p=>seat(p)&&!seat(p).out,order=(from=S.first)=>S.players.map((_,j)=>(from+j)%S.players.length).filter(live),
 next=p=>order(p+1)[0],others=p=>order().filter(j=>j!==p),
 label=p=>'Pemain '+(p+1),mine=(p,list=S.team)=>list.filter(c=>c.ctrl===p),
 ownH=p=>mine(p,heroes()),foes=p=>mine(p,S.fight),free=p=>mine(p,ready()),who=c=>c.ctrl==null?'':label(c.ctrl),
 piece=(i,p)=>Object.assign(card(i),{owner:p,ctrl:p}),toss=c=>{clean(c);c.ctrl=c.owner;if(c.owner!=null)seat(c.owner).bin.push(c);else S.ed.push(c)},
 tell=(s,i)=>{S.log.push({msg:s,i,r:S.round,p:S.phase});if(S.log.length>500)S.log.shift()},
 choose=(text,v,c,sub)=>({label:text,v,c,sub}),skip=(t='Lewati')=>choose(t,null),
 options=(a,f)=>a.map(c=>choose(c.name,c,c,f?f(c):[who(c),c.hit_points?life(c)+' nyawa':'',c.type==='Hero'?c.r+' bekal':''].filter(Boolean).join(' · '))),
 blocked=c=>!!c.t||has(c,115)||[195,219,343].includes(c.i),active=()=>S.team.concat(field()),unique=c=>!c.unique||!active().concat(gear()).some(k=>k.name===c.name),
 encounter=i=>C[i]?.category==='encounter',stock=(p,c)=>ownH(p).filter(h=>match(h,c.sphere,c)),funds=(p,c)=>sum(stock(p,c),h=>h.r),
 canPay=(p,c)=>stock(p,c).length&&funds(p,c)>=(c.cost==='X'?1:c.i===207?1:c.i===215&&seat(p).deck.length>=2?Math.max(0,effectiveCost(c,p)-2):effectiveCost(c,p)),
 giveRes2=(h,n)=>{h.r+=n;if(n>0&&h.type==='Hero'&&h.t){let hm=h.a.find(a=>a.i===259&&!a.t);if(hm){hm.t=true;h.t=false;tell('Heir of Mardil menyiapkan '+h.name+'!',259)}}},
 win=(ok,msg)=>{S.end={win:ok,msg};throw S.end};
function* ask(p,title,desc,opts,extra={}){
 if(!opts.length||!live(p))return null;
 let k=yield {p,title,desc,opts,...extra};
 if(!Number.isInteger(k)||!opts[k])throw Error('Pilihan tidak valid · '+title);
 return opts[k].v
}
function* pick(p,title,desc,a,pass=false,f){
 if(!a.length)return null;
 return yield* ask(p,title,desc,[...options(a,f),...(pass?[skip()]:[])],{mode:'target'})
}
function* yn(p,t,d,yes='Gunakan'){return yield* ask(p,t,d,[choose(yes,true),skip()])}
function* player(p,c,allowed=order()){
 if(allowed.length===1)return allowed[0];
 return yield* ask(p,c.name,'Pilih pemain yang menerima efek.',allowed.map(j=>choose(label(j),j,null,seat(j).threat+' ancaman · '+seat(j).hand.length+' kartu tangan')))
}
function init2(config){
 const n=config.seats.length;
 if(n<2||n>4||!Number.isInteger(config.first)||!config.seats[config.first]||new Set(config.seats.flatMap(x=>x.ids)).size!==3*n)throw Error('Setiap pemain perlu tiga pahlawan berbeda.');
 const {sc,first,easy,camp,seed}=config;
 S={cfg:config,sc,seed,first,uid:0,easy,round:1,phase:0,setting:true,team:[],fight:[],stage:[],enc:[],ed:[],victory:[],aside:[],orcDeck:[],questCaptured:[],questGear:[],players:[],log:[],bonus:0,currentQuest:null,q:START_QUEST[sc],progress:0,qProgRound:0,noQuestProg:false,campaign:!!camp};
 config.seats.forEach(({ids,list,support},p)=>{
 if(!deckStatus(ids,list).ready)throw Error('Dek '+label(p)+' belum siap.');
 let a=ids.map(i=>piece(i,p));for(let h of a)h.r=+easy;S.team.push(...a);
 const deck=list.map(i=>piece(i,p));if(camp?.support&&support!==false)deck.push(piece(132,p));
 for(let bid of (camp?.boons||[]))if(bid===187||bid>=540)deck.push(piece(bid,p));
 const encounterSetAside=deck.some(by(322))?[piece(323,p),piece(323,p),piece(323,p)]:[];
 shuffle(deck);S.players.push({deck,hand:deck.splice(0,6),dead:[],bin:[],iron:[],captured:[],encounterSetAside,favorValar:null,threat:Math.max(0,sum(a,c=>c.threat_cost)+(camp?.penalty||0)+(camp?.personal?.[p]||0)-(camp?.threatReduction||0))})
 });
 C.forEach((c,i)=>{
 if(c.category!=='encounter'||c.setup_only||!data.meta.encounter_decks[scenarios[sc]].sets.includes(c.encounter_set)||sc===2&&(i===109||(i>=115&&i<=117)))return;
 for(let j=0;j<(easy?c.easy:c.copies);j++)S.enc.push(card(i))
 });
 if(camp?.burden)S.enc.push(card(camp.burden));
 if(camp?.burdens?.length)for(let b of camp.burdens)S.enc.push(card(b));
 if(sc===3){
 let eaves=S.enc.find(by(148));if(eaves)S.stage.push(pull(S.enc,eaves));
 let troop=S.enc.find(by(157));if(troop)S.aside.push(pull(S.enc,troop));
 }
 if(sc===4){
 for(let id of [165,166,167]){let x=S.enc.find(by(id));if(x)S.aside.push(pull(S.enc,x))}
 }
 if(sc===5){
  S.team.push(piece(398,first));
  let ow=S.enc.find(by(409));if(ow)S.stage.push(pull(S.enc,ow));
  for(let k=0;k<n;k++){let loc=S.enc.find(x=>x.type==='Location'&&!S.stage.some(y=>y.i===x.i));if(loc)S.stage.push(pull(S.enc,loc))}
 }
 if(sc===6){
  for(let id of [438,418]){let x=S.enc.find(by(id));if(x)S.aside.push(pull(S.enc,x))}
  for(let x of [...S.enc])if([417,422,435,436,437].includes(x.i))S.orcDeck.push(pull(S.enc,x));
  shuffle(S.orcDeck);S.stage.push(card(400));
  for(let k=0;k<n&&S.orcDeck.length;k++)S.stage.push(S.orcDeck.shift());
  for(let k=0;k<n;k++){let loc=S.enc.find(x=>x.type==='Location');if(loc)S.stage.push(pull(S.enc,loc))}
 }
 if(sc===7){
  S.team.push(piece(398,first));
  let th=S.enc.find(by(425));if(th)S.aside.push(pull(S.enc,th));
  let fs=S.enc.find(by(430));if(fs)S.stage.push(pull(S.enc,fs));
 }
 if(sc===8){
  S.team.push(piece(399,first));S.isNight=false;S.stage.push(card(402));
  let pl=S.enc.find(by(460));if(pl)S.aside.push(pull(S.enc,pl));
  let sh=S.enc.find(by(440));if(sh)S.loc=pull(S.enc,sh);
 }
 if(sc===9){
  for(let id of [471,472]){let x=S.enc.find(by(id));if(x)S.aside.push(pull(S.enc,x))}
 }
 if(sc===10){
  S.team.push(piece(399,first));
  let sqs=[497,498,499].map(id=>pull(S.enc,S.enc.find(by(id)))).filter(Boolean);
  let sfs=[484,485,486,487].map(id=>pull(S.enc,S.enc.find(by(id)))).filter(Boolean);
  shuffle(sqs);shuffle(sfs);
  let sq0=sqs.shift(),sf0=sfs.shift();
  if(sf0&&sq0){sf0.guard=sq0;S.stage.push(sq0,sf0)}
  for(let k=0;k<n;k++){let st=S.enc.find(by(488));if(st)S.stage.push(pull(S.enc,st))}
  S.enc.push(...sqs,...sfs);
 }
 if(sc===11){
  S.team.push(piece(399,first));S.questTime=5;
  let gh=S.enc.find(by(500));if(gh)S.loc=pull(S.enc,gh);
  let th=S.enc.find(by(501));if(th)S.aside.push(pull(S.enc,th));
  for(let id of [512,513,514]){let sq=S.enc.find(by(id));if(sq)S.stage.push(pull(S.enc,sq))}
  for(let k=0;k<(n>=3?2:1);k++){let ac=S.enc.find(by(449));if(ac)S.stage.push(pull(S.enc,ac))}
 }
 if(sc===12){
  let th=S.enc.find(by(515));if(th)S.stage.push(pull(S.enc,th));
  for(let k=0;k<n;k++){let cg=S.enc.find(by(516));if(cg)S.stage.push(pull(S.enc,cg))}
  let ab=S.enc.find(by(519));if(ab)S.loc=pull(S.enc,ab);
 }
 if(sc===13){
  for(let id of [527,528]){let x=S.enc.find(by(id));if(x)S.aside.push(pull(S.enc,x))}
 }
 shuffle(S.enc)
}
function reanimate2(p,srcCard){
 if(!srcCard||!live(p))return null;
 let r=card(408);r.backing=srcCard;r.ctrl=p;S.fight.push(r);
 tell('Reanimated Dead (2/2/2/2) bangkit menghadapi '+label(p)+'!',408);return r
}
function rescueCaptured2(list,freePlay=false){
 if(!list?.length)return;
 let any=false;
 while(list.length){
  let x=list.shift(),p=x.owner??S.first;clean(x);any=true;
  if(!live(p))continue;
  x.ctrl=p;
  if(x.type==='Hero'){
   S.team.push(x);tell('Pahlawan '+x.name+' dibebaskan untuk '+label(p)+'!');
   for(let [bid,hid] of (S.setAsidePermBoons||[]))if(hid===x.i)x.a.push(card(bid));
  }else if(freePlay&&x.type==='Ally'&&unique(x)){
   S.team.push(x);tell(x.name+' langsung bergabung dengan '+label(p)+'!');
  }else{
   seat(p).hand.push(x);tell(x.name+' kembali ke tangan '+label(p)+'!');
  }
 }
 if(any){
  let g=S.stage.find(by(471));
  if(g){let hi=order().sort((a,b)=>seat(b).threat-seat(a).threat)[0];pull(S.stage,g);S.fight.push(g);g.ctrl=hi;tell('Jailor Gornákh langsung menghadapi '+label(hi)+'!',471)}
 }
}
function draw2(p,n){
 let s=seat(p);if(!live(p))return;
 if(S.loc?.i===86)return tell('Enchanted Stream menghalangi tarikan '+label(p)+'.',86);
 if(s.iron.length){toss(s.iron.pop());return tell('Iron Shackles membatalkan tarikan '+label(p)+'.',112)}
 let a=s.deck.splice(0,n);s.hand.push(...a);if(a.length)cue('draw',null,a.length);tell(label(p)+' menarik '+a.length+' kartu.')
}
function changeFirst(n){
 S.first=n;
 for(let id of [131,398]){let m=S.team.find(by(id));if(m){m.ctrl=n;for(let a of m.a)a.ctrl=n}}
}
function eliminate(p){
 if(!live(p))return;let s=seat(p);s.out=true;tell(label(p)+' tereliminasi. Musuh kembali ke area ancaman.');
 s.threat=50;
 if(!order().length)win(false,'Semua pemain tereliminasi.');
 if(S.first===p)changeFirst(next(p));
 if(S.prison?.ctrl===p){let h=S.prison;S.prison=null;for(let a of h.a.splice(0))drop(a);s.dead.push(h);S.lostPrisoner=true;tell('Tawanan ikut tereliminasi. Syarat tahap kedua tak bisa dipenuhi. Gunakan Menu untuk mengulang skenario.')}
 for(let e of foes(p)){pull(S.fight,e);clearShadows(e);e.ctrl=null;if(e.i===138)toss(e.backing);else S.stage.push(e)}
 for(let h of mine(p)){for(let a of h.a.splice(0))drop(a);pull(S.team,h);if(h.type==='Hero')s.dead.push(h);else toss(h)}
 for(let h of active())for(let a of h.a.filter(c=>c.ctrl===p)){pull(h.a,a);drop(a)}
 for(let a of s.iron.splice(0))toss(a);for(let a of s.hand.splice(0))toss(a);for(let a of s.deck.splice(0))toss(a)
}
function threat2(p,n,why){
 if(!live(p)||!n)return;
 if(n<0&&S.stage?.some(by(412)))return tell('Outlying Homestead mencegah penurunan ancaman.',412);
 const s=seat(p),old=s.threat;s.threat=Math.max(0,s.threat+n);
 tell(why+' · '+label(p)+' · Ancaman '+old+' → '+s.threat);
 if(n<0)for(let h of ownH(p))if(has(h,564)&&h.d>0)heal2(h,1);
 if(s.threat>=50){
  if(s.favorValar){toss(s.favorValar);s.favorValar=null;s.threat=45;tell('Favor of the Valar mencegah eliminasi '+label(p)+'! Ancaman ke 45.',372);return}
  eliminate(p)
 }
}
function* discardFromHand2(p,c){
 let s=seat(p);if(!c||!s.hand.includes(c))return;
 toss(pull(s.hand,c));
 let harp=mine(p,gear()).find(a=>a.i===347&&!a.t);
 if(harp&&s.bin.includes(c)&&(yield* yn(p,harp.name,'Lelahkan Silver Harp untuk mengembalikan '+c.name+' ke tangan?','Kembalikan'))){
  harp.t=true;s.hand.push(pull(s.bin,c));tell('Silver Harp mengembalikan '+c.name+' ke tangan '+label(p)+'!',347)
 }
 let galdor=mine(p).find(x=>x.i===357&&!x.used);
 if(galdor&&s.deck.length&&S.loc?.i!==86){galdor.used=true;draw2(p,1)}
}
function heal2(c,n,byEffect=true){
 if(byEffect&&(S?.stage?.some(by(447))||has(c,554)))return;
 let v=Math.min(n,c.d);c.d-=v;if(v){cue('heal',c,v);tell(c.name+' pulih '+v+' luka.');
 if(byEffect&&c.d>0&&S.team.some(by(245))){c.d--;cue('heal',c,1);tell('Elrond · '+c.name+' pulih +1 luka tambahan!',245)}}
}
function* millCard2(p,c){
 if(!c)return;
 let s=seat(p);toss(c);tell(label(p)+' membuang dari dek · '+c.name+'.');
 if(p===S.first)for(let fs of S.stage.filter(by(430)))fs.r=(fs.r||0)+1;
 if(S.sc===7&&!s.deck.length)eliminate(p);
 if(c.i===196&&unique(c)&&(yield* yn(p,c.name,'Ered Luin Miner terbuang dari dek! Masukkan langsung ke permainan?','Masukkan'))){yield* enter2(p,pull(s.bin,c),'mill');return}
 if(c.i===207&&ownH(p).length&&(yield* yn(p,c.name,'Hidden Cache terbuang! Tambah 2 bekal ke 1 pahlawanmu?','+2 Bekal'))){
  let h=ownH(p).length===1?ownH(p)[0]:yield* pick(p,c.name,'Pilih pahlawanmu penerima +2 bekal.',ownH(p));if(h)giveRes2(h,2)
 }
 let pipe=mine(p,gear()).find(a=>a.i===216&&!a.t);
 if(pipe&&s.bin.includes(c)&&(yield* yn(p,pipe.name,'Lelahkan Dwarf Pipe untuk menaruh '+c.name+' di bawah dek?'))){pipe.t=true;s.deck.push(pull(s.bin,c))}
}
function drop(a){
 if(objective(a)||a.i===167){a.ctrl=null;S.stage.push(a)}
 else if(!permanent(a))toss(a)
}
function* detach2(a){
 for(let s of S.players)if(pull(s.iron,a)){toss(a);return}
 let h=active().find(c=>c.a.includes(a));if(!h||permanent(a))return;
 pull(h.a,a);tell(a.name+' dilepas dari '+h.name+'.',a.i);drop(a);
 if(S.team.includes(h)&&life(h)<=0)yield* leave2(h,'dead')
}
function* attach2(h,a){
 if(!h||!active().includes(h))return;
 if(a.i===373)h.type='Hero';
 h.a.push(a);if(S.team.includes(h))a.ctrl=h.ctrl;
 tell(a.name+' terpasang pada '+h.name+'.',a.i);
 if(h.a.filter(restricted).length>2)yield* detach2(yield* pick(h.ctrl,'Batas Restricted','Maksimal dua. Pilih yang dilepas.',h.a.filter(restricted)))
}
function* pay2(p,c,n=c.cost){
 if(!n)return;
 let pool=stock(p,c).filter(h=>h.r);
 if(c.i===50){for(let h of pool)h.r--;return}
 if(pool.length>1&&sum(pool,h=>h.r)>n){
 let h=yield* ask(p,'Bayar '+n+' bekal',c.name+' · Pilih sumber atau gunakan pembayaran otomatis.',[choose('Bayar otomatis',null),...options(pool),choose('Atur tiap bekal','manual')]);
 if(h==='manual'){while(n-->0){let a=pool.filter(x=>x.r),x=a.length===1?a[0]:yield* pick(p,'Pilih sumber bekal',c.name+' · Sisa '+(n+1)+' bekal.',a);x.r--}return}
 if(h){pool=[h,...pool.filter(x=>x!==h)]}
 }
 for(let h of pool){let k=Math.min(n,h.r);h.r-=k;n-=k;if(!n)break}
 if(n)throw Error('Bekal tidak mencukupi')
}
function* response2(i,msg,allowed=order()){
 for(let p of allowed){
 let c=seat(p).hand.find(by(i));if(!live(p)||!c||!canPay(p,c))continue;
 if(yield* yn(p,c.name,msg+' · Bayar '+c.cost+' bekal?')){
 yield* pay2(p,c);toss(pull(seat(p).hand,c));tell(label(p)+' memainkan '+c.name+'.',i);return true
 }
 }return false
}
function* leave2(c,why='dead',troll=false){
 if(!S.team.includes(c))return;
 let p=c.ctrl,s=seat(p),hero=c.type==='Hero',dead=why==='dead',scar=mine(p,gear()).filter(by(137)).length,wasEnc=!!c.encounter;
 tell(c.name+(dead?' gugur.':' meninggalkan permainan.'));
 if((c.i===398||c.i===399)&&!c.underRescue)win(false,c.name+' meninggalkan permainan.');
 if(c.i===131&&S.sc<2)win(false,'Mendor meninggalkan permainan.');
 if(c.i===131&&S.sc>=3)S.mendorRemoved=true;
 let toHand=!hero&&!wasEnc&&(why==='hand'||S.rallyValour||(why!=='shuffle'&&(yield* response2(321,'Rallying Cry: kembalikan '+c.name+' ke tangan pemiliknya?'))));
 for(let a of c.a.splice(0)){if(a.i===373)c.type='Ally';drop(a)}pull(S.team,c);clean(c);c.ctrl=c.owner;
 if(wasEnc){tell(c.name+' (Encounter) disingkirkan dari permainan.',c.i)}
 else if(hero){s.dead.push(c);if(!ownH(p).length)eliminate(p)}
 else if(c.i!==131){
 if(toHand)seat(c.owner).hand.push(c);
 else if(why==='shuffle'){let d=seat(c.owner).deck;d.push(c);shuffle(d)}
 else toss(c)
 }
 if(!hero&&why==='discard'&&trait(c,'Rohan'))for(let eo of S.team.filter(x=>x.i===310&&x.t))eo.t=false;
 if(dead&&scar)threat2(p,scar,'Scarred');
 if(dead&&troll&&S.sc===1&&S.campaign&&!S.scar){S.scar=true;
 for(let j of order())yield* attach2(yield* pick(j,'Scarred','Hill Troll menghancurkan karakter. Pilih pahlawan pemakai Scarred (Permanen · Wajib: setiap kali karaktermu hancur, ancamanmu naik 1).',ownH(j)),card(137))}
 if(dead)for(let h of heroes())for(let a of h.a.filter(by(56)))if(yield* yn(h.ctrl,a.name,'Tambahkan 1 bekal kepada '+h.name+'?')){giveRes2(h,1);tell(h.name+' mendapat 1 bekal.',56)}
 if(hero&&trait(c,'Dwarf')&&live(p)){
 let b=s.hand.find(by(18));if(b&&unique(b)&&(yield* yn(p,b.name,'Masukkan Brok tanpa membayar?')))yield* enter2(p,pull(s.hand,b))
 }
 // MEC103-106 Leave-play triggers
 if(c.i===256&&heroes().some(h=>trait(h,'Gondor'))){let h=yield* pick(p,c.name,'Tambah 1 bekal ke pahlawan Gondor.',heroes().filter(x=>trait(x,'Gondor')),true);if(h)giveRes2(h,1)}
 if(c.i===277){S.team.filter(x=>trait(x,'Rohan')&&x.t).forEach(x=>x.t=false);tell('Éomund · Semua karakter Rohan siap kembali!',277)}
 if(!hero&&trait(c,'Silvan'))for(let d of mine(p).filter(x=>x.i===221&&x.t))d.t=false;
 for(let im of heroes().filter(x=>x.i===247&&x.t&&!x.used)){im.used=true;im.t=false;tell('Prince Imrahil siap kembali!',247)}
 for(let eo of heroes().filter(x=>x.i===274&&!x.used)){eo.used=true;eo.roundX=(eo.roundX||0)+2;tell('Éomer mendapat +2 Serangan sampai akhir ronde!',274)}
 for(let h of heroes())for(let hm of h.a.filter(a=>a.i===288&&!a.t))if((c.traits||[]).some(tr=>trait(h,tr))&&(yield* yn(h.ctrl,hm.name,'Lelahkan Horn of the Mark untuk menarik 1 kartu?'))){hm.t=true;draw2(h.ctrl,1)}
 if(c.i!==228)for(let ref of [...S.team.filter(by(228))])yield* leave2(ref,'discard');
 if(!hero&&live(p)&&S.loc?.i!==86)while(s.deck.length&&(yield* response2(25,label(p)+' menarik 2 kartu.')))draw2(p,2)
}
function* exhaustCaveTorch2(ct){
 if(!ct||ct.t)return;
 ct.t=true;tell('Cave Torch dilelahkan.',167);
 refill();let top=S.enc.shift();
 if(top){
 if(top.type==='Enemy'){S.stage.push(top);cue('reveal',top);tell('Cave Torch (Wajib) · '+top.name+' adalah musuh → masuk area ancaman!',top.i)}
 else{S.ed.push(top);tell('Cave Torch (Wajib) · Buang '+top.name+' dari dek pertemuan.')}
 }
}
function* searchEnc2(p,pred,title,desc,withDiscard=true){
 let pool=S.enc.concat(withDiscard?S.ed:[]).filter(pred);
 let uniq=pool.filter((x,idx)=>pool.findIndex(by(x.i))===idx);
 if(!uniq.length)return null;
 let c=uniq.length===1?uniq[0]:yield* pick(p,title,desc,uniq);
 if(!c)return null;
 pull(S.enc,c);pull(S.ed,c);shuffle(S.enc);return c
}
function* remove2(c){
 let activeLoc=S.loc===c,hadMathom=c.type==='Location'&&c.a.filter(by(286)).length,hadProv=c.type==='Location'&&c.a.some(by(316)),hadVigil=c.type==='Enemy'&&c.a.some(by(334)),origThreat=c.threat||0,capCards=c.captured?.splice(0)||[];
 clearShadows(c);for(let a of [...c.a])yield* detach2(a);
 if(activeLoc){cue('explore',c);S.loc=null}pull(S.stage,c);pull(S.fight,c);
 for(let o of S.stage)if(o.guard===c)o.guard=null;
 let backing=c.backing;
 c.ctrl=null;clean(c);
 if(capCards.length)rescueCaptured2(capCards,c.i===474);
 if(c.type==='Location'&&activeLoc){
  if(c.i===421&&S.team.some(x=>x.d>0)){let h=yield* pick(S.first,c.name,'Pulihkan semua luka dari 1 karakter.',S.team.filter(x=>x.d>0),true);if(h)heal2(h,h.d)}
  if(c.i===422){let ho=S.stage.find(by(400));if(ho)ho.r=(ho.r||0)+1}
  if(c.i===429)for(let q of order()){let sq=seat(q);let top5=sq.bin.splice(-5);sq.deck.push(...top5);shuffle(sq.deck)}
  if(c.i===449)for(let q of order())threat2(q,2,c.name);
  if(c.i===500)for(let q of order()){let top5=S.enc.splice(0,5),ud=top5.filter(x=>x.type==='Enemy'&&trait(x,'Undead'));S.ed.push(...top5);if(ud.length){pull(S.ed,ud[0]);S.stage.push(ud[0])}}
  if(c.i===532&&seat(S.first).hand.length){let sh=seat(S.first).hand,rc=sh.splice(Math.floor(rand()*sh.length),1)[0],re=reanimate2(S.first,rc);if(re)re.sh.push(c)}
  for(let sd of [...S.stage.filter(by(513))]){sd.p+=2;if(sd.p>=sd.quest_points)yield* defeatSideQuest2(sd)}
  if(S.q===378&&S.orcDeck?.length){let cnt=order().length>=3?2:1;for(let k=0;k<cnt&&S.orcDeck.length;k++)yield* revealCard2(S.orcDeck.shift(),null)}
  if(S.q===387&&c.i===472)yield* advance();
 }
 if(c.type==='Location'&&!activeLoc&&c.i===504)for(let q of order())threat2(q,2,c.name);
 let sentVictory=false;
 if(c.victory_points){S.victory.push(c);sentVictory=true}
 else if(c.type==='Location'&&!c.unique&&S.victory.filter(by(365)).length<3&&(yield* response2(365,'Leave No Trace: masukkan '+c.name+' ke Victory Display?'))){
  S.victory.push(c);sentVictory=true;tell('Leave No Trace memindahkan '+c.name+' ke Victory Display!',365)
 }else if(c.type==='Enemy'&&!c.unique&&S.victory.filter(by(366)).length<3&&(yield* response2(366,'None Return: masukkan '+c.name+' ke Victory Display?'))){
  S.victory.push(c);sentVictory=true;tell('None Return memindahkan '+c.name+' ke Victory Display!',366)
 }
 if(!sentVictory){
 if(c.i===138||c.i===408){if(backing)toss(backing)}
 else if(c.i===531&&S.team.length){let t=heroes()[0]||S.team[0];c.asSorcery=true;t.a.push(c)}
 else if(c.i===102)S.enc.unshift(c);
 else if(c.i===104){S.enc.push(c);shuffle(S.enc)}
 else if(c.i!==532)S.ed.push(c);
 }
 if(hadProv){ownH(S.first).forEach(h=>giveRes2(h,1));tell('Ranger Provisions · Pahlawan pemain pertama mendapat +1 bekal!',316)}
 if(hadVigil&&origThreat)for(let q of order())threat2(q,-origThreat,'Secret Vigil');
 if(activeLoc)for(let cb of [...S.team.filter(by(341))]){pull(S.team,cb);clean(cb);seat(cb.owner).deck.push(cb);tell('Curious Brandybuck kembali ke bawah dek.',341)}
 if(hadMathom)for(let m=0;m<hadMathom;m++)if(seat(S.first).deck.length&&(yield* yn(S.first,'Ancient Mathom','Lokasi selesai dijelajahi. Pemain pertama tarik 3 kartu?')))draw2(S.first,3);
 if(c.i===77)for(let j of order()){let s=seat(j);if(s.deck.length&&(yield* yn(j,c.name,'Cari satu dari lima kartu teratas?'))){
 let k=yield* pick(j,c.name,'Ambil 1 kartu. Dek akan dikocok.',s.deck.slice(0,5));s.hand.push(pull(s.deck,k));shuffle(s.deck)}}
 if(c.i===93&&S.campaign&&S.sc===1)for(let j of order()){
 if(gear().filter(by(133)).length>=C[133].copies)break;
 let h=yield* pick(j,'Valor','Pilih pahlawan yang menerima Valor.',ownH(j).filter(x=>!has(x,133)),true);if(h)yield* attach2(h,card(133))}
 if(c.i===152&&(yield* yn(S.first,c.name,'Goblin Trail selesai dijelajahi. Tambah 6 kemajuan misi?','+6 Kemajuan')))yield* progress2(6);
 if(c.i===166&&S.q===144){
 S.q=145;S.progress=0;cue('quest',C[145]);tell('Cracked Pillar selesai dijelajahi! Melaju ke Tahap 4A · Oathkeepers.',145);
 let boss=takeAside(165);S.stage.push(boss);cue('reveal',boss);tell('Goblin Chieftain kembali muncul di area ancaman!',165)
 }
 if(c.i===172&&S.enc.length){
 let top3=S.enc.splice(0,3);
 let pickOne=top3.length===1?top3[0]:yield* pick(S.first,c.name,'Pilih 1 kartu pertemuan untuk dibuka ke area ancaman (sisanya ke bawah dek).',top3);
 if(pickOne){pull(top3,pickOne);S.enc.push(...top3);yield* revealCard2(pickOne,null)}
 }
 if(c.i===174&&seat(S.first).deck.length&&(yield* yn(S.first,c.name,'Cari 1 sekutu dari 5 kartu teratas dekmu untuk langsung masuk permainan?'))){
 let s=seat(S.first),a5=s.deck.slice(0,5).filter(x=>x.type==='Ally'&&unique(x));
 if(a5.length){let a=yield* pick(S.first,c.name,'Pilih 1 sekutu untuk langsung masuk permainan.',a5,true);if(a)yield* enter2(S.first,pull(s.deck,a))}
 shuffle(s.deck)
 }
 if(c.i===175&&S.enc.length){
 let top=S.enc.shift();
 if(top.type==='Location'){if(S.loc)S.stage.push(S.loc);S.loc=top;cue('travel',top);tell(c.name+' · '+top.name+' langsung menjadi lokasi aktif!',top.i)}
 else{S.ed.push(top);tell(c.name+' · Buang '+top.name+' (bukan lokasi).')}
 }
}
function* hurt2(c,n,troll=false){
 if(!c||n<=0||!active().includes(c)&&c!==S.wolf)return false;
 if(c.type==='Hero'&&S.team.includes(c)){
  let dori=S.team.find(x=>x.i===194&&!x.t);
  if(dori&&(yield* yn(dori.ctrl,'Dori',c.name+' akan menerima '+n+' luka. Lelahkan Dori untuk menanggungnya?','Alihkan'))){
   dori.t=true;tell('Dori menanggung '+n+' luka menggantikan '+c.name+'!',194);return yield* hurt2(dori,n,troll)
  }
 }
 if(S.team.includes(c)){
  for(let rh of c.a.filter(a=>a.i===333&&!a.t))if(n>0&&(yield* yn(c.ctrl,rh.name,'Lelahkan Raven-winged Helm untuk mencegah 1 luka pada '+c.name+'?'))){rh.t=true;n--}
  if(c.q)for(let wc of c.a.filter(a=>a.i===362&&!a.t))if(n>0&&(yield* yn(c.ctrl,wc.name,'Lelahkan Weather-stained Cloak untuk membatalkan 1 luka pada '+c.name+'?'))){wc.t=true;n--}
  for(let hg of [...S.team.filter(x=>x.i===330&&!x.t)])if(n>0){
   let valOpt=seat(hg.ctrl).threat>=40?[choose('Valour: Buang & batalkan 5 luka',5)]:[];
   let ch=yield* ask(hg.ctrl,hg.name,c.name+' menerima '+n+' luka. Gunakan Honour Guard?',[choose('Lelahkan · Batalkan 1 luka',1),...valOpt,skip()]);
   if(ch===1){hg.t=true;n=Math.max(0,n-1)}else if(ch===5){hg.t=true;yield* leave2(hg,'discard');n=Math.max(0,n-5)}
  }
  if(n<=0)return false
 }
 if(c.type==='Location'){
 if(c.i!==166)return false;
 c.d+=n;cue('hurt',c,n);tell(c.name+' menerima '+n+' luka (total '+c.d+').',166);return false
 }
 if(c.i===527&&sorceryCount()>0){let rm=removeOneSorcery();tell('Daechanar membatalkan '+n+' luka dengan mengorbankan '+(rm?.name||'Sorcery')+'!',527);return false}
 if(immuneDamage(c)){tell(c.name+' kebal terhadap luka saat ini.',c.i);return false}
 if(c.b.noCombatDmg&&S.inCombatAttack){tell('Lightless Passage membatalkan luka tempur ke '+c.name+'.',171);return false}
 c.d+=n;cue('hurt',c,n);tell(c.name+' menerima '+n+' luka · '+Math.max(0,life(c))+' nyawa tersisa.');
 if(S.team.includes(c)){
  let pti=S.stage.find(by(541));
  if(pti){pti.d=(pti.d||0)+1;if(pti.d>=(order().length>=3?20:10))win(false,'Protect the Innocent mencapai batas luka!')}
 }
 if(life(c)<=0){
 if(S.team.includes(c))yield* leave2(c,'dead',troll);
 else if(c===S.wolf){clearShadows(c);c.ctrl=null;clean(c);S.ed.push(c);S.wolf=null}
 else if(isIndestructible(c)){c.d=hp(c);tell(c.name+' mencapai 0 sisa nyawa (Indestructible).',c.i);yield* advance();return false}
 else{
  let wasEnemy=c.type==='Enemy';
  yield* remove2(c);
  if(c.i===75&&S.q===120)win(true,'Ungoliant’s Spawn dikalahkan.');
  if(c.i===460&&S.q===384)win(true,'Pack Leader dikalahkan! Kalian menang!');
  if((c.i===515||c.i===407)&&S.q===394)win(true,'Thaurdir dihancurkan di gerbang Carn Dûm!');
  if(c.i===527&&S.q===396){
   S.q=397;S.progress=0;cue('quest',C[397]);tell('Daechanar tumbang! Melaju ke Daechanar’s Fall!',397);
   while(S.stage.filter(x=>x.type==='Location').length<order().length){let l=S.enc.concat(S.ed).find(x=>x.type==='Location');if(!l)break;pull(S.enc,l);pull(S.ed,l);S.stage.push(l)}
   return true
  }
  if(wasEnemy){
   let ho=S.stage.find(by(400));
   if(ho){
    ho.r=(ho.r||0)+1;
    if(ho.r>=3+order().length&&S.q===378){
     pull(S.stage,ho);let sv=card(401);sv.r=ho.r;S.stage.push(sv);
     S.enc.push(...(S.orcDeck?.splice(0)||[]),...S.ed.splice(0));shuffle(S.enc);
     for(let aid of [438,418])S.stage.push(takeAside(aid));
     S.q=379;S.progress=0;cue('quest',C[379]);tell('Savage Counter-attack! Tahap 2 · Cornered Animals!',379)
    }
   }
   for(let qs of [...S.stage.filter(by(512))]){qs.p+=2;if(qs.p>=qs.quest_points)yield* defeatSideQuest2(qs)}
  }
  yield* advance()
 }
 return true
 }
 if(c.i===2&&(yield* yn(c.ctrl,'Glóin','Tambahkan '+n+' bekal karena luka yang diterima?'))){c.r+=n;tell('Glóin mendapat '+n+' bekal.',2)}
 if(trait(c,'Ent')&&S.team.includes(c)&&(yield* response2(335,'Boomed and Trumpeted: siapkan '+c.name+' & +3 Serangan fase ini?'))){c.t=false;modify(c,'x',3,335)}
 return false
}
function* splash2(a,n=1){for(let c of [...a])yield* hurt2(c,n)}
function* exhaust2(p,n,t){
 while(n--&&free(p).length){let c=yield* pick(p,t,'Pilih karakter yang dilelahkan.',free(p));if(c)c.t=true}
}
function* engage2(e,p,optionalEng=false){
 if(!live(p))return;
 pull(S.stage,e);pull(S.fight,e);S.fight.push(e);e.ctrl=p;seat(p).engagedThisRound=true;cue('engage',e);tell(e.name+' menghadapi '+label(p)+'.',e.i);
 for(let m of ownH(p).filter(x=>x.i===248&&!x.b.mablung)){m.b.mablung=true;giveRes2(m,1);tell('Mablung · +1 bekal!',248)}
 if(optionalEng)for(let h of ownH(p))for(let cg of h.a.filter(a=>a.i===257&&!a.t))if(yield* yn(p,cg.name,'Lelahkan Captain of Gondor (+1/+1 sampai akhir ronde)?')){cg.t=true;h.roundX=(h.roundX||0)+1;h.roundF=(h.roundF||0)+1}
 if(mine(p).some(x=>x.unique&&trait(x,'Ranger'))&&mine(p).some(x=>x.unique&&trait(x,'Warrior'))&&(yield* response2(271,'Coney in a Trap: '+e.name+' tidak bisa menyerang sampai akhir ronde?',[p]))){e.noAttackRound=true}
 if(free(p).some(x=>trait(x,'Scout')||trait(x,'Ranger'))&&locations().length&&(yield* response2(364,'Expert Trackers: lelahkan Scout/Ranger untuk +'+(e.threat||0)+' kemajuan lokasi?',[p]))){
  let sc=yield* pick(p,'Expert Trackers','Pilih Scout/Ranger.',free(p).filter(x=>trait(x,'Scout')||trait(x,'Ranger')));
  let lc=yield* pick(p,'Expert Trackers','Pilih lokasi.',locations());
  if(sc&&lc){sc.t=true;yield* progress2(e.threat||0,lc)}
 }
 if(ownH(p).some(h=>trait(h,'Dúnedain'))&&seat(p).hand.some(x=>x.i===370&&unique(x))&&sum(ownH(p),h=>h.r)>=1){
  let rc=seat(p).hand.find(x=>x.i===370&&unique(x));
  if(rc&&(yield* yn(p,rc.name,'Bayar 1 bekal untuk memasukkan Ranger of Cardolan (kocok ke dek akhir ronde)?','Masukkan (1)'))){
   yield* pay2(p,rc,1);yield* enter2(p,pull(seat(p).hand,rc),'cardolan');rc.cardolanTemp=true
  }
 }
 if(e.i===87){e.rush=(e.rush||0)+1;tell('Forest Spider mendapat +1 serangan hingga akhir ronde.',87)}
 if(e.i===74)yield* hurt2(yield* pick(p,e.name,'Berikan 5 luka pada 1 pahlawan.',ownH(p)),5);
 if(e.i===135)yield* exhaust2(p,2,e.name);
 if(e.i===147)yield* exhaust2(p,1,e.name);
 if(e.i===161&&S.enc.length){
 let top=S.enc.shift();
 if(top.type==='Enemy'&&trait(top,'Goblin')){tell('Wild Wargs (Wajib) · '+top.name+' langsung menghadapi '+label(p)+'!',top.i);yield* engage2(top,p)}
 else{S.ed.push(top);tell('Wild Wargs (Wajib) · Buang '+top.name+'.')}
 }
 if(e.i===179){
 let sn=yield* searchEnc2(p,x=>x.i===158,'Stalking Goblin','Goblin Sniper ditambahkan ke area ancaman.',true);
 if(sn){S.stage.push(sn);cue('reveal',sn);tell('Stalking Goblin memanggil '+sn.name+' ke area ancaman!',158)}
 }
 let am=S.team.find(by(399));
 if(am&&am.ctrl!==p&&(yield* yn(am.ctrl,'Amarthiúl','Serahkan kendali Amarthiúl kepada '+label(p)+' yang baru menghadapi '+e.name+'?','Serahkan'))){am.ctrl=p;for(let a of am.a)a.ctrl=p}
 for(let ec of mine(p).filter(x=>x.i===573&&x.t))ec.t=false;
 if(e.i===426){let s=seat(p),cs=0;for(let m=0;m<2&&s.deck.length;m++){let mc=s.deck.shift();cs+=cardCostVal(mc);yield* millCard2(p,mc)}if(cs&&mine(p).length)yield* hurt2(ownH(p)[0]||mine(p)[0],cs)}
 if(e.i===452){let ud=S.ed.findLast(x=>x.type==='Enemy'&&trait(x,'Undead'));if(ud){pull(S.ed,ud);yield* engage2(ud,p)}}
 if(e.i===460){let wCnt=foes(p).filter(x=>trait(x,'Warg')).length;if(wCnt)yield* exhaust2(p,wCnt,e.name)}
 if(e.i===464&&mine(p).length){let t=yield* pick(p,e.name,'Berikan '+(isNight()?2:1)+' luka pada karaktermu.',mine(p));if(t)yield* hurt2(t,isNight()?2:1)}
 if(e.i===489){for(let ch of mine(p).slice(0,3))yield* hurt2(ch,1)}
 if(e.i===503){S.progress=Math.max(0,S.progress-2);for(let sq of S.stage.filter(isSideQuest))sq.p=Math.max(0,sq.p-2)}
}
function orc2(p){let b=seat(p).deck.shift();if(b){let e=card(138);e.backing=b;e.ctrl=p;S.fight.push(e);tell('Orc Guard menghadapi '+label(p)+'.')}}
function* defeatSideQuest2(sq){
 pull(S.stage,sq);for(let o of S.stage)if(o.guard===sq)o.guard=null;S.currentQuest=null;
 if(sq.captured?.length)rescueCaptured2(sq.captured);
 let hadLD=sq.a.some(by(361));for(let a of [...sq.a])yield* detach2(a);
 if([512,513,514].includes(sq.i)){
  let cl=card({512:404,513:405,514:406}[sq.i]);S.stage.push(cl);tell('Clue '+cl.name+' terbuka!',cl.i);
  if(S.q===391&&!S.stage.some(x=>[512,513,514].includes(x.i)))yield* advanceRhudaur2();
  return
 }
 S.victory.push(sq);tell('Misi sampingan '+sq.name+' selesai! (+'+(sq.victory_points||0)+' Victory)',sq.i);
 if(hadLD)for(let q of order()){
  let ch=yield* ask(q,'The Long Defeat','Misi selesai! Pilih manfaat:',[choose('Tarik 2 kartu',1),choose('Pulihkan hingga 5 luka',2)]);
  if(ch===1)draw2(q,2);else{let left=5;while(left>0&&mine(q).some(x=>x.d>0)){let h=yield* pick(q,'The Long Defeat','Pulihkan sisa '+left+' luka.',mine(q).filter(x=>x.d>0),true);if(!h)break;let k=Math.min(left,h.d);heal2(h,k);left-=k}}
 }
 switch(sq.i){
 case 325:for(let q of order()){let sqS=seat(q),top10=sqS.deck.slice(0,10).filter(x=>x.type==='Ally'&&unique(x));if(top10.length){let al=yield* pick(q,sq.name,'Masukkan 1 sekutu gratis dari 10 teratas.',top10,true);if(al)yield* enter2(q,pull(sqS.deck,al),'search')}shuffle(sqS.deck)}break;
 case 340:for(let q of order()){let nu=foes(q).filter(x=>!x.unique);if(nu.length){let e=yield* pick(q,sq.name,'Buang 1 musuh non-unik terlibat.',nu,true);if(e)yield* remove2(e)}}break;
 case 354:for(let q of order())threat2(q,-5,sq.name);break;
 case 369:{let top=S.enc.splice(0,order().length+4),cand=top.filter(x=>!objective(x)&&!x.victory_points);if(cand.length){let pickC=yield* pick(S.first,sq.name,'Masukkan 1 kartu non-objektif (0 VP) ke Victory Display.',cand,true);if(pickC){pull(top,pickC);S.victory.push(pickC)}}S.enc.unshift(...top);break}
 case 376:for(let q of order()){let sqS=seat(q);if(sqS.deck.length){let ch=yield* pick(q,sq.name,'Cari 1 kartu dari dekmu ke tangan.',sqS.deck.filter((x,idx)=>sqS.deck.findIndex(by(x.i))===idx),true);if(ch)sqS.hand.push(pull(sqS.deck,ch));shuffle(sqS.deck)}}break;
 case 416:if(S.capturedIarion){let ia=S.capturedIarion;S.capturedIarion=null;ia.underRescue=false;ia.ctrl=S.first;ia.t=true;S.team.push(ia)}break;
 case 443:if(sq.stashedHands)for(let [q,cards] of sq.stashedHands)if(live(q))seat(q).hand.push(...cards);break;
 case 447:for(let q of order())if(ownH(q).some(h=>h.d>0)){let h=yield* pick(q,sq.name,'Pulihkan hingga 3 luka pahlawanmu.',ownH(q).filter(x=>x.d>0),true);if(h)heal2(h,3)}break;
 case 451:for(let q of order())threat2(q,-3,sq.name);break;
 case 459:for(let q of order()){let sqS=seat(q);sqS.deck.push(...sqS.bin.splice(-5));shuffle(sqS.deck)}break;
 case 497:{let e=S.stage.find(x=>x.type==='Enemy');if(e){pull(S.stage,e);S.enc.push(e);shuffle(S.enc)}break}
 case 498:heroes().forEach(h=>heal2(h,1));break;
 case 499:{let tr=S.enc.concat(S.ed).find(x=>x.type==='Enemy'&&trait(x,'Troll'));if(tr){pull(S.enc,tr);pull(S.ed,tr);let hi=order().sort((a,b)=>seat(b).threat-seat(a).threat)[0];yield* engage2(tr,hi)}break}
 case 526:yield* progress2(10);break;
 case 544:{let pool=[545,546,547,548,549].filter(id=>!gear().some(by(id)));for(let q of order()){if(!pool.length)break;let b=yield* pick(q,'Mysterious Omens','Pilih 1 Boon Permanen.',pool.map(card));if(b){pull(pool,b.i);let h=yield* pick(q,b.name,'Pilih pahlawanmu.',ownH(q));if(h){yield* attach2(h,b);if(b.i===545)giveRes2(h,2)}}}break}
 case 557:S.fendDefeated=true;break;
 case 559:{let pool=[560,561,562,563,564,565].filter(id=>!(S.gainedBoons||[]).includes(id));for(let q of order()){if(!pool.length)break;let b=yield* pick(q,'Loot the Dungeons','Pilih 1 Boon.',pool.map(id=>piece(id,q)));if(b){pull(pool,b.i);seat(q).hand.push(b);(S.gainedBoons??=[]).push(b.i)}}break}
 }
 if(S.q===388)yield* progress2(sq.quest_points||0);
}
function* advanceRhudaur2(){
 for(let sq of [...S.stage.filter(x=>[512,513,514].includes(x.i))])pull(S.stage,sq);
 S.q=392;S.progress=0;cue('quest',C[392]);tell('Tahap baru · Thaurdir’s Pursuit!',392);
 S.stage.push(takeAside(501));
 for(let q of order()){let ud=S.enc.concat(S.ed).find(x=>x.type==='Enemy'&&trait(x,'Undead'));if(ud){pull(S.enc,ud);pull(S.ed,ud);S.stage.push(ud)}}
 shuffle(S.enc)
}
function* progress2(n,l){
 if(n<=0)return;
 if(l&&noStageProg(l))return tell('Kemajuan tidak dapat ditaruh pada '+l.name+' di area ancaman.');
 let loc=l||S.loc;
 if(loc){let lGoal=loc.quest_points+(S.stage.includes(loc)&&S.stage.some(by(507))?2:0),v=Math.min(n,lGoal-loc.p);loc.p+=v;n-=v;tell(loc.name+' · +'+v+' kemajuan.');
 if(loc.p>=lGoal)yield* remove2(loc);if(l)return}
 if(n&&S.q===397){
  let stLocs=S.stage.filter(x=>x.type==='Location');
  while(n>0&&stLocs.length){let tl=stLocs[0],k=Math.min(n,tl.quest_points-tl.p);tl.p+=k;n-=k;if(tl.p>=tl.quest_points){yield* remove2(tl);stLocs=S.stage.filter(x=>x.type==='Location')}}
  if(!locations().length)win(true,'Kalian berhasil lolos dari Carn Dûm!');
  return
 }
 if(n&&(S.noQuestProg||(S.sc===8&&isNight())))return tell('Kemajuan misi terhalang pada fase ini.');
 if(n&&enemies().some(by(517)))n=Math.max(0,n-1);
 if(n&&S.stage.some(by(504))&&!S.forbiddenUsed){let fd=S.stage.find(by(504)),tk=Math.min(2,n,fd.quest_points-fd.p);S.forbiddenUsed=true;n-=tk;if(tk>0)yield* progress2(tk,fd);if(!n)return}
 if(n&&(S.stage.some(by(173))||S.stage.some(by(415))||S.stage.some(by(466)))){
  let lim=S.stage.some(by(415))?3:S.stage.some(by(173))?4:5,cap=Math.max(0,lim-(S.qProgRound||0));
  if(n>cap)n=cap;
 }
 if(n&&S.currentQuest){
  let sq=S.currentQuest;
  if(sq.i===541){sq.d=Math.max(0,(sq.d||0)-n);S.qProgRound=(S.qProgRound||0)+n;return}
  if(sq.i===526&&n>0){S.furiousDefDrop=true;if(S.stage.some(by(515)))flipThaurdirBoard()}
  let sqGoal=(sq.quest_points||0)+(S.stage.some(by(507))?2:0),k=Math.min(n,sqGoal-sq.p);sq.p+=k;S.qProgRound=(S.qProgRound||0)+k;cue('progress',sq,k);tell(sq.name+' · +'+k+' kemajuan ('+sq.p+'/'+sqGoal+').',sq.i);
  if(sq.p>=sqGoal)yield* defeatSideQuest2(sq);
  return
 }
 if(n&&S.q===386){
  let cnt=Math.min(n,S.questCaptured?.length||0);
  if(cnt>0)rescueCaptured2(S.questCaptured.splice(0,cnt));
  if(!(S.questCaptured?.length))yield* advance();
  return
 }
 if(n&&![120,124,144,378,385,391,396].includes(S.q)){
 S.progress+=n;S.qProgRound=(S.qProgRound||0)+n;cue('progress',null,n);tell(C[S.q].name+' · +'+n+' kemajuan.');

 if(S.q===126&&S.prison&&(yield* yn(S.first,'Bebaskan tawanan',S.prison.name+' menerima 1 luka. Nazgûl akan datang.','Bebaskan'))){
 let h=S.prison;S.prison=null;S.team.push(h);yield* hurt2(h,1);S.stage.push(card(109));tell('Tawanan bebas. Nazgûl muncul.',109)}
 yield* advance()
 }
}
function* advance(){
 let q=S.q;
 if(S.setting)return;
 if(q===386){
  if((S.questCaptured?.length||0)>0)return;
  S.q=387;S.progress=0;cue('quest',C[387]);tell('Tahap baru · Flight from Mount Gram!',387);
  for(let id of [472,471])S.stage.push(takeAside(id));
  C.forEach((c,i)=>{if(c.category==='encounter'&&c.encounter_set==='Angmar Orcs')for(let m=0;m<(S.easy?c.easy:c.copies);m++)S.enc.push(card(i))});
  shuffle(S.enc);for(let p of order())yield* reveal2();return
 }
 if(S.progress<goal()||q===120||q===144||[378,385,391,396,397].includes(q)||q===124&&enemies().length||q===122&&enemies().some(by(93))||q===121&&enemies().some(by(75))||q===125&&!held()||q===126&&(held()<3||S.prison||S.lostPrisoner)||q===127&&enemies().some(by(109))||q===140&&!S.victory.some(by(152))||q===141&&enemies().some(by(157))||q===145&&enemies().some(by(165))||q===377&&(enemies().some(by(409))||!S.team.some(by(398)))||q===379&&locations().some(by(418))||q===381&&enemies().some(e=>e.i===425&&life(e)>0)||q===384&&enemies().some(by(460))||q===387&&locations().some(by(472))||q===392&&enemies().some(e=>e.i===501&&life(e)>0)||q===394&&enemies().some(e=>e.i===515||e.i===407))return;
 if([121,124,127,141,145,377,379,381,384,387,390,392].includes(q))win(true,'Kalian menuntaskan '+scenarios[S.sc]+'!');
 let m=S.team.find(by(131));
 if(m?.t&&(yield* yn(m.ctrl,m.name,'Siapkan Mendor agar tiap pemain menarik 1 kartu?'))){m.t=false;for(let p of order())draw2(p,1)}
 S.q=q===119?(rand()<.5?120:121):q+1;S.progress=0;S.questExtraQP=0;cue('quest',C[S.q]);tell('Tahap baru · '+C[S.q].name,S.q);
 if(S.q===381){let th=takeAside(425);S.stage.push(th);if(S.campaign){let tb=[552,553,554][Math.floor(rand()*3)];th.a.push(card(tb));S.thaurdirBurden=tb}for(let p of order())yield* reveal2()}
 if(S.q===383){S.enc.push(...S.ed.splice(0));shuffle(S.enc);for(let p of order()){let w=S.enc.find(x=>x.type==='Enemy'&&trait(x,'Warg'));if(w){pull(S.enc,w);S.stage.push(w)}}}
 if(S.q===384){if(!S.isNight){S.isNight=true;let db=S.stage.find(by(402));if(db)S.stage[S.stage.indexOf(db)]=card(403)}S.stage.push(takeAside(460))}
 if(S.q===389||S.q===390){S.enc.push(...S.ed.splice(0));shuffle(S.enc);let sq=S.enc.find(x=>x.type==='Encounter Side Quest');if(sq){pull(S.enc,sq);yield* revealCard2(sq,null)}}
 if(S.q===394){let shCnt=sum(enemies(),e=>e.sh.length);if(shCnt)for(let p of order())threat2(p,shCnt,'Midwinter’s Crux');if(S.stage.some(by(515)))flipThaurdirBoard()}
 if(S.q===396){S.questGear=[];S.stage.push(takeAside(527));if(S.loc)S.stage.push(S.loc);S.loc=takeAside(528);for(let p of order())reanimate2(p,seat(p).deck.shift())}
 if(S.q===120)for(let p of order()){
 let a=[...S.enc,...S.ed].filter(c=>trait(c,'Spider')).sort((a,b)=>Number(b.i===75)-Number(a.i===75));
 let e=yield* pick(p,'Pilih laba-laba','Pilih dari dek atau buangan pertemuan. Kalahkan Ungoliant’s Spawn untuk menang.',a.filter((c,j)=>a.findIndex(by(c.i))===j));
 if(e){pull(S.enc,e);pull(S.ed,e);S.stage.push(e);shuffle(S.enc)}
 }
 if(S.q===124){S.setting=true;let n=order().length*2;tell('Penyergapan · Buka '+n+' kartu, dua per pemain.',124);while(n--)yield* reveal2();S.setting=false;yield* advance()}
 if(S.q===140)for(let p of order()){
 let loc=yield* searchEnc2(p,x=>x.type==='Location'&&trait(x,'Forest'),'Mirkwood Forest','Cari 1 lokasi Forest ke area ancaman.',true);
 if(loc){S.stage.push(loc);cue('reveal',loc);tell(loc.name+' masuk area ancaman.',loc.i)}
 }
 if(S.q===141){
 let boss=takeAside(157);S.stage.push(boss);cue('reveal',boss);tell('Goblin Troop memasuki area ancaman!',157);
 for(let p of others(S.first)){
 let g=yield* searchEnc2(p,x=>x.type==='Enemy'&&trait(x,'Goblin'),'The Rearguard','Cari 1 musuh Goblin ke area ancaman.',true);
 if(g){S.stage.push(g);cue('reveal',g);tell(g.name+' masuk area ancaman.',g.i)}
 }
 }
 if(S.q===143){
 let boss=takeAside(165);S.stage.push(boss);cue('reveal',boss);tell('Goblin Chieftain memasuki area ancaman!',165);
 let chosenIds=[];
 for(let p of order()){
 let foe=yield* searchEnc2(p,x=>x.type==='Enemy'&&!chosenIds.includes(x.i),'Surprise Attack','Cari 1 musuh berbeda dari dek pertemuan ke area ancaman.',false);
 if(foe){chosenIds.push(foe.i);S.stage.push(foe);cue('reveal',foe);tell(foe.name+' masuk area ancaman.',foe.i)}
 }
 }
 if(S.q===144){
 let boss=enemies().find(by(165));
 if(boss){clearShadows(boss);pull(S.stage,boss);pull(S.fight,boss);boss.ctrl=null;clean(boss);S.aside.push(boss);tell('Goblin Chieftain mundur dan disisihkan sementara.',165)}
 let pillar=takeAside(166);S.stage.push(pillar);cue('reveal',pillar);tell('Cracked Pillar memasuki area ancaman!',166)
 }
}


function refill(){if(!S.enc.length&&S.phase===2&&S.ed.length)S.enc=shuffle(S.ed.splice(0))}
function* reveal2(o){
 refill();let c=S.enc.shift();if(!c)return;
 yield* revealCard2(c,o)
}
function* revealCard2(c,o){
 let i=c.i,t=c.name,treach=c.type==='Treachery',surge=!!c.surge||[92,104,113,136,159,180,181].includes(i),keep=false;
 cue('reveal',c);tell('Terungkap · '+t,i);
 if(i===323){
  let dst=yield* player(S.first,c);
  if(unique(c)){c.ctrl=dst;c.owner=dst;S.team.push(c)}
  let opts=[...(enemies().length?[choose('Beri 2 luka ke musuh',1)]:[]),...(locations().length?[choose('Beri 2 kemajuan ke lokasi',2)]:[])];
  if(opts.length){let ch=opts.length===1?opts[0].v:yield* ask(dst,t,'Pilih efek Ranger of the North:',opts);
   if(ch===1){let e=yield* pick(dst,t,'Beri 2 luka ke musuh.',enemies());if(e)yield* hurt2(e,2)}
   else{let l=yield* pick(dst,t,'Beri 2 kemajuan ke lokasi.',locations());if(l)yield* progress2(2,l)}
  }
  yield* reveal2(o);refill();return
 }
 if(objective(c)||c.safe){S.stage.push(c);if(o)yield* reveal2(o);yield* reveal2(c);return}
 if(!cancelBlocked()&&S.victory.some(v=>v.name===c.name)&&(yield* response2(368,'The Door is Closed!: batalkan & buang '+c.name+'?'))){S.ed.push(c);refill();return}
 if(c.type==='Enemy'&&!cancelBlocked()&&heroes().some(h=>!h.t&&(trait(h,'Dúnedain')||trait(h,'Ranger')))&&(yield* response2(367,'Quick Ears: batalkan & kocok kembali '+c.name+' lalu buka pengganti?'))){
  let h=yield* pick(S.first,'Quick Ears','Pilih pahlawan Dúnedain/Ranger.',heroes().filter(x=>!x.t&&(trait(x,'Dúnedain')||trait(x,'Ranger'))));
  if(h){h.t=true;S.enc.push(c);shuffle(S.enc);yield* reveal2(o);refill();return}
 }
 if(treach&&trait(c,'Weather')&&S.q===378&&!S.weatherSurgedRound){S.weatherSurgedRound=true;surge=true}
 if(c.type==='Enemy'&&trait(c,'Undead')&&S.loc?.i===431&&!S.undeadSurgedRound){S.undeadSurgedRound=true;surge=true}
 if(i===440&&questCardsInPlay()===1)surge=true;
 if(!treach){
  c.time=c.time_x||0;
  if(S.sc===9&&c.capture_x)captureCardsTo(c,c.capture_x);
  S.stage.push(c);if(o)o.guard=c;
  if(c.type==='Encounter Side Quest'){
   for(let ia of S.team.filter(x=>x.i===398&&x.t))ia.t=false;
   if(i===416){let ia=S.team.find(by(398));if(ia){ia.underRescue=true;pull(S.team,ia);S.capturedIarion=ia}}
   if(i===438)for(let q of order()){let oe=S.enc.concat(S.ed).find(x=>x.type==='Enemy'&&trait(x,'Orc'));if(oe){pull(S.enc,oe);pull(S.ed,oe);yield* engage2(oe,q)}}
   if(i===443){c.stashedHands=order().map(q=>[q,seat(q).hand.splice(0)])}
  }
  if(i===493&&!o){let sf=S.enc.concat(S.ed).find(x=>x.safe);if(sf){pull(S.enc,sf);pull(S.ed,sf);sf.guard=c;S.stage.push(sf)}}
  if(i===453)for(let cd of [...S.ed.filter(by(453))]){pull(S.ed,cd);S.stage.push(cd)}
  if(i===461)enemies().filter(x=>trait(x,'Warg')).forEach(w=>modify(w,'r',1,461));
  if(c.type==='Enemy'&&!noAttach(c)){let trap=S.stage.find(isTrap);if(trap){pull(S.stage,trap);c.a.push(trap);tell(trap.name+' menjerat '+c.name+'!',trap.i)}}
  if(c.type==='Enemy'&&trait(c,'Goblin')){let tunnels=S.stage.filter(by(170)).length;if(tunnels&&S.progress>0){S.progress=Math.max(0,S.progress-tunnels);tell('Goblin Tunnels mengurangi '+tunnels+' kemajuan misi.',170)}}
  if(c.type==='Enemy'){let merry=ready().find(by(307));if(merry&&(c.threat||0)>0&&(yield* yn(merry.ctrl,merry.name,'Lelahkan Merry untuk −'+(c.threat||0)+' ancaman?'))){merry.t=true;threat2(merry.ctrl,-(c.threat||0),'Merry')}}
  if(c.type==='Enemy'&&questers().some(by(5))&&(yield* hurt2(c,1)))return}
 if(S.phase===2)for(let h of heroes())for(let wf of h.a.filter(a=>a.i===233&&!a.t&&a.b.named===c.type)){wf.t=true;h.t=false;tell('Wingfoot menebak tepat · '+h.name+' siap kembali!',233)}
 let doomedAmt=c.doomed||([110,113,163,180].includes(i)?1:0)+(i===502&&(S.currentQuest?S.currentQuest.p:S.progress)===0?2:0)+(trait(c,'Weather')&&S.loc?.i===493?1:0);
 if(doomedAmt)for(let p of order())threat2(p,doomedAmt,t);
 if(treach&&trait(c,'Weather'))for(let wh of S.stage.filter(by(419)))wh.r=(wh.r||0)+1;
 if(treach||[73,75,78,79,80,83,84,89,97,101,105,106,107,111,112,136,154,155,156,160,162,163,164,176,177,178,180,181].includes(i)){
 let canceled=!!(treach&&S.loc?.safe);
 if(!canceled&&!cancelBlocked()&&i!==162&&i!==413)for(let q of order()){
 let el=treach?mine(q,ready()).find(by(7)):null,tw=seat(q).hand.find(by(64)),canTw=tw&&canPay(q,tw);
 if(el&&canTw){
 let pickCancel=yield* ask(q,'Batalkan '+t,c.effect_summary,[choose('A Test of Will · 1 bekal','tw',tw),choose('Eleanor · Buka pengganti','el',el),skip()]);
 if(pickCancel==='tw'){yield* pay2(q,tw);toss(pull(seat(q).hand,tw));tell(label(q)+' memainkan '+tw.name+'.',64);canceled=true;break}
 if(pickCancel==='el'){el.t=true;if(locations().some(by(448)))for(let r of order())threat2(r,2,'Ruins of Arnor');S.ed.push(c);yield* reveal2(o);if(surge)yield* reveal2();refill();return}
 }else if(el&&(yield* yn(q,'Eleanor','Lelahkan Eleanor untuk membatalkan '+t+' dan membuka kartu pengganti?'))){el.t=true;if(locations().some(by(448)))for(let r of order())threat2(r,2,'Ruins of Arnor');S.ed.push(c);yield* reveal2(o);if(surge)yield* reveal2();refill();return}
 else if(canTw&&(yield* yn(q,tw.name,'Batalkan efek Saat dibuka dari '+t+'? · Bayar '+tw.cost+' bekal?'))){yield* pay2(q,tw);toss(pull(seat(q).hand,tw));tell(label(q)+' memainkan '+tw.name+'.',64);canceled=true;break}
 }
 if(canceled&&treach&&!S.loc?.safe&&locations().some(by(448)))for(let r of order())threat2(r,2,'Ruins of Arnor');
 if(!canceled){
 const first=S.first,ps=order();
 switch(i){
 case 73:for(let p of ps)yield* exhaust2(p,1,t);break;
 case 75:questers().forEach(h=>modify(h,'w',-1,i));tell('Ungoliant’s Spawn menurunkan tekad setiap peserta misi sebesar 1.',75);break;
 case 78:for(let p of ps){let s=seat(p);for(let x of s.hand.filter(x=>x.type==='Event'))toss(pull(s.hand,x))}break;
 case 79:case 156:{let p=yield* player(first,c,ps.filter(p=>seat(p).threat===Math.max(...ps.map(q=>seat(q).threat)))),h=yield* pick(p,t,'Pasang pada pahlawanmu. Ancamanmu tertinggi.',ownH(p));if(h){yield* attach2(h,c);keep=true}break}
 case 80:yield* hurt2(yield* pick(first,t,'Pilih peserta misi yang menerima 2 luka.',questers()),2);break;
 case 83:case 154:if(!S.stage.length)surge=true;else for(let e of S.stage.filter(e=>!objective(e)&&e.i!==167))modify(e,'r',1,i);break;
 case 84:yield* splash2(tired());break;
 case 89:for(let p of ps){let h=yield* pick(p,t,'Keluarkan satu peserta dari misi.',questers());if(h)h.q=false}break;
 case 97:S.progress=Math.max(0,S.progress-4);break;
 case 101:for(let p of ps)yield* reveal2();break;
 case 105:yield* splash2(S.team.filter(h=>seat(h.ctrl).threat>=35));break;
 case 106:for(let p of ps)threat2(p,mine(p).filter(h=>!h.q).length,t);break;
 case 107:{let ls=S.stage.filter(x=>x.type==='Location');ls.forEach(l=>modify(l,'r',1,i));if(ls.length)for(let p of ps){let s=seat(p);if(s.threat>=35&&s.hand.length)toss(pull(s.hand,yield* pick(p,t,'Buang satu kartu.',s.hand)))}break}
 case 111:S.bonus+=ps.length;break;
 case 112:seat(first).iron.push(c);keep=true;break;
 case 136:for(let p of ps.filter(live)){let a=ownH(p),hits=mine(p).filter(h=>h.d),can=hits.length&&hits.every(h=>!h.t);
 let targets=a.length?a.filter(x=>x.d===Math.max(...a.map(v=>v.d))):[];
 let h=yield* ask(p,t,'Pilih dampak racun.',[...(can?[skip('Lelahkan semua yang terluka')]:[]),...options(targets,()=>'+2 luka')]);
 if(h)yield* hurt2(h,2);else if(can)hits.forEach(h=>h.t=true)}break;
 case 155:{let returned=false;for(let p of ps.filter(live)){let fs=foes(p);if(fs.length){let e=fs.length===1?fs[0]:yield* pick(p,t,'Kembalikan 1 musuh yang terlibat ke area ancaman.',fs);pull(S.fight,e);e.ctrl=null;S.stage.push(e);returned=true}}if(!returned){surge=true;for(let p of ps)threat2(p,1,t)}break}
 case 160:{let total=0;for(let p of ps.filter(live)){let top=seat(p).deck.shift();if(top){toss(top);total+=cardCostVal(top)}}if(total)modify(c,'r',total,160);tell(t+' · Ancaman +'+total+' dari kartu teratas dek.',160);break}
 case 162:for(let p of ps.filter(live)){let g=yield* searchEnc2(p,x=>x.type==='Enemy'&&trait(x,'Goblin'),t,'Pilih 1 musuh Goblin untuk langsung dihadapi.',true);if(g)yield* engage2(g,p)}break;
 case 163:for(let p of ps.filter(live)){let qs=mine(p,questers());if(qs.length){let ch=yield* ask(p,t,'Pilih dampak Eyes in the Dark.',[choose('Ancaman +'+qs.length,null),...options(qs,()=>'Buang peserta misi')]);if(ch)yield* leave2(ch,'discard');else threat2(p,qs.length,t)}}break;
 case 164:for(let p of ps.filter(live)){let k=yield* pick(p,t,'Berikan 2 luka pada 1 karaktermu.',mine(p));if(k)yield* hurt2(k,2)}break;
 case 176:for(let p of ps.filter(live)){let pool=free(p).length?free(p):mine(p);let k=yield* pick(p,t,'Lelahkan 1 karakter lalu buang kartu teratas dekmu.',pool);if(k){k.t=true;let top=seat(p).deck.shift();if(top){toss(top);if(cardCostVal(top)>=life(k))yield* leave2(k,'discard')}}}break;
 case 177:{let ct=caveTorch();if(ct&&!ct.t&&(yield* yn(ct.ctrl,t,'Lelahkan Cave Torch agar masih bisa menaruh kemajuan misi fase ini?','Lelahkan Cave Torch'))){yield* exhaustCaveTorch2(ct)}else{S.noQuestProg=true;tell('Lost in the Dark mencegah kemajuan misi sampai akhir fase.',177)}break}
 case 178:{let h=yield* pick(first,t,'Pasang Watchful Eyes pada salah satu pahlawanmu.',ownH(first));if(h){yield* attach2(h,c);keep=true}break}
 case 180:for(let p of ps.filter(live))if(yield* yn(p,t,'Tambah 1 bekal ke semua pahlawanmu dengan +5 ancaman?','+1 Bekal & +5 Ancaman')){ownH(p).forEach(h=>h.r++);threat2(p,5,t)}break;
 case 181:{let hs=heroes(),maxT=Math.max(...hs.map(h=>h.threat_cost)),top=hs.filter(h=>h.threat_cost===maxT);let h=top.length===1?top[0]:yield* pick(first,t,'Pasang Guilty Conscience pada pahlawan dengan ancaman awal tertinggi.',top);if(h){yield* attach2(h,c);keep=true}break}
 // MEC108 Treacheries (Co-op)
 case 413:{if(will()>danger()&&S.stage.some(x=>x.type==='Enemy')){for(let e of [...S.stage.filter(x=>x.type==='Enemy')]){deal(e);yield* defend(first,e,false,true);clearShadows(e)}}else{let ow=yield* searchEnc2(first,by(409),t,'Orc War Party ditambahkan ke area ancaman.',true);if(ow)S.stage.push(ow)}break}
 case 414:{let ret=false;for(let p of ps)if(foes(p).length){let e=foes(p)[0];pull(S.fight,e);e.ctrl=null;S.stage.push(e);ret=true}if(!ret){surge=true;for(let p of ps)threat2(p,1,t)}break}
 case 423:{let x=questCardsInPlay();for(let p of ps)for(let m=0;m<x&&mine(p).length;m++)yield* hurt2(ownH(p)[0]||mine(p)[0],1);S.team.filter(h=>h.d>0).forEach(h=>h.t=true);break}
 case 433:for(let p of ps){let qs=mine(p,questers());if(qs.length&&(yield* yn(p,t,'Buang '+qs.length+' kartu teratas dek agar peserta tetap di misi?','Buang dek'))){for(let m=0;m<qs.length&&seat(p).deck.length;m++)yield* millCard2(p,seat(p).deck.shift())}else qs.forEach(h=>h.q=false)}break;
 case 441:{let sq=S.enc.concat(S.ed).find(x=>x.type==='Encounter Side Quest');if(sq){pull(S.enc,sq);pull(S.ed,sq);yield* revealCard2(sq,null)}break}
 case 442:{let x=questCardsInPlay();for(let m=0;m<x;m++)yield* reveal2();break}
 case 444:yield* splash2([...questers()],1);break;
 case 445:questers().filter(x=>x.d>0).forEach(x=>x.q=false);break;
 case 446:{for(let p of ps)if(ownH(p).length)yield* hurt2(ownH(p)[0],1);(S.questGear??=[]).push(c);keep=true;break}
 case 450:if(S.loc)for(let p of ps)threat2(p,risk(S.loc),t);break;
 case 454:{let uds=enemies().filter(x=>trait(x,'Undead'));if(uds.length)uds.forEach(u=>{u.roundX=(u.roundX||0)+1;u.roundF=(u.roundF||0)+1;modify(u,'r',1,454)});else surge=true;break}
 case 456:{let ts=new Set();for(let p of ps)for(let m=0;m<3&&seat(p).deck.length;m++){let mc=seat(p).deck.shift();ts.add(mc.type);yield* millCard2(p,mc)}S.bonus+=2*ts.size;break}
 case 457:for(let p of ps)for(let al of [...mine(p,allies()).filter(x=>x.type==='Ally'&&seat(p).bin.some(b=>b.name===x.name))])yield* leave2(al,'discard');break;
 case 458:(S.questGear??=[]).push(c);keep=true;break;
 case 469:{if(isNight())for(let p of ps)threat2(p,4,t);else yield* flipDayNight2();break}
 case 479:{S.roundEngDelta=(S.roundEngDelta||0)-10;enemies().forEach(e=>e.roundX=(e.roundX||0)+1);break}
 case 480:yield* splash2([...tired()],1);break;
 case 482:for(let p of ps){let cp=seat(p).captured;if(cp?.length){let tc=cp.shift();toss(tc);threat2(p,cardCostVal(tc),t)}else threat2(p,2,t)}break;
 case 496:{let h=heroes().find(x=>x.t)||heroes()[0];if(h){yield* attach2(h,c);keep=true}break}
 case 509:yield* splash2([...tired()],1);break;
 case 511:{for(let p of ps)yield* exhaust2(p,1,t);S.questExtraQP=(S.questExtraQP||0)+6;(S.questGear??=[]).push(c);keep=true;break}
 case 525:{let nowT=flipThaurdirBoard();if(nowT?.i===515)surge=true;else if(nowT?.i===407&&!S.setting){deal(nowT);yield* defend(first,nowT,false,true);clearShadows(nowT)}break}
 case 537:{let hi=ps.sort((a,b)=>seat(b).threat-seat(a).threat)[0],h=ownH(hi).find(x=>!has(x,537));if(h){yield* attach2(h,c);keep=true}break}
 case 538:{(S.questGear??=[]).push(c);keep=true;let cnt=(S.questGear||[]).filter(by(538)).length;for(let m=0;m<cnt&&seat(first).deck.length;m++)reanimate2(first,seat(first).deck.shift());break}
 case 567:for(let p of ps)if(ownH(p).some(h=>!h.t)&&(yield* yn(p,t,'Lelahkan 1 pahlawanmu agar tidak +3 ancaman?'))){let h=yield* pick(p,t,'Pilih pahlawan.',ownH(p).filter(x=>!x.t));if(h)h.t=true}else threat2(p,3,t);break;
 }
 if(treach&&trait(c,'Sorcery')){
  let th=enemies().find(x=>[425,501,515,407].includes(x.i));
  if(th&&!S.setting){
   if(th.i===515)enemies().forEach(e=>deal(e));
   else{if(th.i===501||th.i===407)th.d=Math.max(0,th.d-3);deal(th);yield* defend(first,th,false,true);clearShadows(th)}
  }
 }
 }else tell('Efek Saat dibuka dari '+t+' dibatalkan.',64)
 }
 if(treach&&!keep)S.ed.push(c);
 if(surge){tell(t+' · Surge membuka kartu tambahan.',i);yield* reveal2()}refill()
}
function* enter2(p,c,mode='play'){
 c.ctrl=p;c.temp=mode==='sneak';c.enteredRound=S.round;if([326,327,359].includes(c.i))c.t=true;S.team.push(c);tell(c.name+' bergabung dengan '+label(p)+'.',c.i);
 if(c.type==='Ally'&&trait(c,'Silvan')&&S.team.some(by(218))){c.roundW=(c.roundW||0)+1;c.roundX=(c.roundX||0)+1;c.roundF=(c.roundF||0)+1;tell('Celeborn memberi '+c.name+' +1/+1/+1 sampai akhir ronde!',218)}
 if(mode==='play'&&trait(c,'Dwarf')){
  if(mine(p).some(by(211)))threat2(p,-1,'Nori');
  for(let ld of mine(p,gear()).filter(a=>a.i===203&&!a.t))if(seat(p).deck.length&&S.loc?.i!==86&&(yield* yn(p,ld.name,'Lelahkan Legacy of Durin untuk menarik 1 kartu?'))){ld.t=true;draw2(p,1)}
 }
 let k,t=c.name,s=seat(p);
 switch(c.i){
 case 14:k=yield* pick(p,t,'Hadapi satu musuh.',enemies().filter(e=>e.ctrl!==p),true);if(k)yield* engage2(k,p);break;
 case 15:k=yield* pick(p,t,'Tambahkan 1 kemajuan.',locations(),true);if(k)yield* progress2(1,k);break;
 case 17:if(enemies().some(e=>trait(e,'Orc'))&&(yield* yn(p,t,'Lukai setiap Orc?')))yield* splash2(enemies().filter(e=>trait(e,'Orc')));break;
 case 28:if(mode==='play'){k=yield* pick(p,t,'Kembalikan perlengkapan teratas ke tangan pemiliknya.',order().map(q=>seat(q).bin.findLast(x=>x.type==='Attachment')).filter(Boolean),true);if(k){let r=seat(k.owner);r.hand.push(pull(r.bin,k))}}break;
 case 30:k=yield* pick(p,t,'Buang satu Condition.',gear().filter(x=>!permanent(x)&&([79,156,178,181].includes(x.i)||trait(x,'Condition'))).concat(...order().map(j=>seat(j).iron)),true);if(k)yield* detach2(k);break;
 case 72:k=yield* ask(p,t,'Pilih satu manfaat.',[choose('Tarik 3 kartu','draw'),choose('Turunkan ancaman 5','reduce'),...options(enemies(),()=>'+4 luka'),skip()]);
 if(k==='draw')draw2(p,3);else if(k==='reduce')threat2(p,-5,t);else if(k)yield* hurt2(k,4);break;
 case 197:{for(let m=0;m<3&&s.deck.length;m++)yield* millCard2(p,s.deck.shift());if(s.bin.length){k=yield* pick(p,t,'Kocok 1 kartu dari buangan ke dek.',s.bin,true);if(k){s.deck.push(pull(s.bin,k));shuffle(s.deck)}}break}
 case 198:if(mode==='play'&&mine(p).filter(x=>trait(x,'Dwarf')).length>=5){k=yield* pick(p,t,'Tambahkan 2 bekal ke 1 pahlawan.',heroes(),true);if(k)giveRes2(k,2)}break;
 case 212:case 213:if(mode==='play'&&S.phase===1){let bro=s.deck.find(by(c.i===212?213:212));if(bro&&unique(bro)&&(yield* yn(p,t,'Cari '+bro.name+' dari dek ke meja?'))){shuffle(s.deck);yield* enter2(p,pull(s.deck,bro),'search')}}break;
 case 222:if(s.deck.length){let top5=s.deck.slice(0,5).filter(x=>x.type==='Event');if(top5.length){k=yield* pick(p,t,'Ambil 1 Peristiwa dari 5 teratas.',top5,true);if(k)s.hand.push(pull(s.deck,k))}shuffle(s.deck)}break;
 case 223:{let j=yield* player(p,c);threat2(j,-1,t);break}
 case 224:if(heroes().some(h=>h.t)){k=yield* pick(p,t,'Siapkan 1 pahlawan.',heroes().filter(h=>h.t),true);if(k)k.t=false}break;
 case 226:{k=yield* pick(p,t,'Pilih 1 pahlawan yang tidak lelah saat ikut misi ronde ini.',heroes(),true);if(k)k.noExhaustQuest=true;break}
 case 227:{let sils=s.bin.filter(x=>x.type==='Ally'&&trait(x,'Silvan'));if(sils.length){k=yield* pick(p,t,'Kembalikan 1 sekutu Silvan dari buangan.',sils,true);if(k)s.hand.push(pull(s.bin,k))}break}
 case 239:{let st=enemies().filter(e=>e.ctrl!==p);if(st.length){k=yield* pick(p,t,'Berikan 1 luka pada musuh yang tidak terlibat denganmu.',st,true);if(k)yield* hurt2(k,1)}break}
 case 240:if(mode==='play'&&S.fight.length){let rCnt=mine(p).filter(ranged).length;k=yield* pick(p,t,'Berikan '+rCnt+' luka pada musuh terlibat.',S.fight,true);if(k)yield* hurt2(k,rCnt)}break;
 case 250:if(s.deck.length){let top5=s.deck.slice(0,5).filter(x=>x.type==='Ally'&&trait(x,'Gondor'));if(s.threat>=40){for(let g of top5)s.hand.push(pull(s.deck,g))}else if(top5.length){k=yield* pick(p,t,'Ambil 1 sekutu Gondor dari 5 teratas.',top5,true);if(k)s.hand.push(pull(s.deck,k))}shuffle(s.deck)}break;
 case 253:if(ownH(p).length>=2&&ownH(p).some(h=>h.r>0)){let src=yield* pick(p,t,'Pindahkan 1 bekal dari...',ownH(p).filter(h=>h.r>0),true);if(src){let dst=yield* pick(p,t,'...ke pahlawan tujuan.',heroes().filter(h=>h!==src));if(dst){src.r--;giveRes2(dst,1)}}}break;
 case 255:{let hs=heroes().filter(h=>trait(h,'Gondor')||trait(h,'Noble'));if(hs.length){k=yield* pick(p,t,'Tambahkan 1 bekal ke pahlawan Gondor/Noble.',hs,true);if(k)giveRes2(k,1)}break}
 case 281:if(mode==='play'&&S.loc&&S.stage.some(x=>x.type==='Location')){k=yield* pick(p,t,'Tukar lokasi aktif dengan lokasi di area ancaman?',S.stage.filter(x=>x.type==='Location'),true);if(k){let old=S.loc;S.loc=pull(S.stage,k);S.stage.push(old);cue('travel',S.loc)}}break;
 case 283:if(s.deck.length){let top10=s.deck.slice(0,10).filter(x=>x.type==='Attachment'&&trait(x,'Mount'));if(top10.length){k=yield* pick(p,t,'Ambil 1 Mount dari 10 teratas.',top10,true);if(k)s.hand.push(pull(s.deck,k))}shuffle(s.deck)}break;
 // MEC107 enter-play triggers
 case 314:if(s.deck.length){let top5=s.deck.slice(0,5).filter(x=>trait(x,'Signal'));if(top5.length){k=yield* pick(p,t,'Ambil 1 Signal dari 5 teratas.',top5,true);if(k)s.hand.push(pull(s.deck,k))}shuffle(s.deck)}break;
 case 328:{let top5=S.enc.slice(0,5).filter(x=>x.type==='Enemy'&&!x.unique);if(top5.length){k=yield* pick(p,t,'Pilih musuh non-unik untuk langsung dihadapi.',top5);if(k){pull(S.enc,k);yield* engage2(k,p)}}else yield* leave2(c,'discard');shuffle(S.enc);break}
 case 343:if(s.bin.length){let top=s.bin.pop();s.deck.push(top);shuffle(s.deck)}break;
 case 344:if(s.hand.length<3)draw2(p,3-s.hand.length);break;
 case 356:{let j=yield* player(p,c);ownH(j).forEach(h=>heal2(h,1));break}
 case 358:if(foes(p).length)draw2(p,foes(p).length);break
 }
}
const canHitStage2=(p,h,e)=>h.i===8||has(e,270)||(seat(p).forthEorlingas&&h.type==='Hero'&&trait(h,'Rohan'))||(S.q===394&&(e.i===515||e.i===407)),
 fighters=(p,e)=>mine(p).filter(h=>!blocked(h)&&(e.i===166?p===S.first||ranged(h):S.stage.includes(e)?canHitStage2(p,h,e):e.ctrl===p||ranged(h))),
 legalTargets=p=>enemies().concat(p===S.first?S.stage.filter(by(166)):[]).filter(e=>fighters(p,e).length),allBins=()=>order().flatMap(j=>seat(j).bin);
function targets2(p,c){
 switch(c.i){
 case 32:return S.fight.filter(x=>!noAttach(x));
 case 35:case 46:return S.team;
 case 70:case 273:case 286:return locations();
 case 21:return allies().filter(x=>x.t);
 case 22:return ownH(p).filter(h=>!h.t&&heroes().some(k=>k.t));
 case 24:return seat(p).hand.filter(x=>x.type==='Ally'&&unique(x));
 case 36:return S.team.filter(x=>x.d);
 case 38:case 39:return S.stage.filter(x=>x.type===(c.i===38?'Enemy':'Location')&&!x.b.zero);
 case 47:return free(p).filter(ranged);
 case 48:case 236:return S.fight.filter(e=>!e.done&&!e.noAttackRound&&!has(e,32)&&e.b.feint!==e.ctrl);
 case 49:return legalTargets(p);
 case 65:return allBins().filter(k=>k.type==='Ally'&&k.sphere!=='Neutral'&&unique(k)&&k.cost<=funds(p,c));
 case 66:return S.fight;
 case 67:return seat(p).bin.filter(x=>x.sphere==='Spirit');
 case 68:return order().flatMap(q=>seat(q).dead);
 // MEC103-106 targets
 case 201:return heroes().filter(h=>match(h,'Lore'));
 case 202:case 203:case 204:case 210:return heroes().filter(h=>trait(h,'Dwarf'));
 case 216:return S.team.filter(h=>trait(h,'Dwarf')&&!has(h,216));
 case 217:return heroes().filter(h=>!has(h,217));
 case 231:return heroes().filter(by(219));
 case 233:return heroes().filter(h=>trait(h,'Ranger'));
 case 235:return S.team;
 case 238:case 243:return mine(p,allies()).filter(h=>trait(h,'Silvan'));
 case 241:return S.team.filter(h=>trait(h,'Silvan')&&ranged(h));
 case 242:return S.stage.filter(x=>x.type==='Enemy');
 case 244:return heroes().filter(by(245));
 case 257:return heroes().filter(h=>trait(h,'Warrior'));
 case 258:return heroes().filter(h=>!has(h,258));
 case 259:return heroes().filter(h=>trait(h,'Noble'));
 case 260:return heroes().filter(h=>trait(h,'Noble')&&!has(h,260));
 case 261:case 289:return heroes().filter(h=>trait(h,'Gondor'));
 case 262:return S.team.filter(h=>trait(h,'Gondor'));
 case 269:case 270:return null;
 case 272:return ownH(p);
 case 287:case 300:return heroes().filter(h=>match(h,'Tactics')||trait(h,'Rohan'));
 case 288:return heroes().filter(h=>trait(h,'Rohan'));
 case 290:return S.team.filter(h=>match(h,'Tactics')&&!has(h,290));
 case 298:return S.team.filter(h=>trait(h,'Rohan'));
 case 299:return heroes().filter(h=>trait(h,'Gondor')||trait(h,'Rohan'));
 // MEC107 targets
 case 315:return heroes().filter(h=>trait(h,'Dúnedain'));
 case 316:return locations().filter(l=>!has(l,316));
 case 317:return heroes().filter(h=>trait(h,'Dúnedain')||trait(h,'Gondor'));
 case 332:return heroes().filter(h=>trait(h,'Noldor')||trait(h,'Silvan'));
 case 333:return heroes().filter(h=>sentinel(h)&&!has(h,333));
 case 334:return enemies().filter(e=>!noAttach(e)&&!has(e,334));
 case 336:return seat(p).threat>=40?null:S.team.filter(h=>sentinel(h)&&h.t);
 case 338:return seat(p).threat>=40?null:heroes();
 case 339:return enemies().filter(e=>e.ctrl!==p);
 case 346:return heroes().filter(h=>trait(h,'Hobbit'));
 case 347:return heroes().filter(h=>match(h,'Spirit'));
 case 348:return heroes().filter(h=>(trait(h,'Dúnedain')||trait(h,'Noldor'))&&!has(h,348));
 case 349:return heroes().filter(h=>match(h,'Spirit')||trait(h,'Noldor'));
 case 351:return S.team.filter(h=>trait(h,'Noldor')||trait(h,'Silvan'));
 case 353:return S.team.filter(h=>!h.t&&(trait(h,'Noldor')||trait(h,'Dúnedain')));
 case 360:return S.team.filter(h=>trait(h,'Dúnedain')||trait(h,'Healer'));
 case 361:return S.stage.filter(x=>isSideQuest(x)&&!has(x,361));
 case 362:return S.team.filter(h=>trait(h,'Ranger')&&!has(h,362));
 case 371:return S.team;
 case 372:return null;
 case 373:return mine(p,allies()).filter(x=>x.unique);
 default:return c.type==='Attachment'?heroes().filter(h=>!restricted(c)||canHaveRestricted(h)):null
 }
}
const canFoeAttack=q=>foes(q).some(e=>!e.done&&!e.noAttackRound&&!has(e,32)&&e.b.feint!==q);
function reason2(p,c,planning){
 let i=c.i,s=seat(p);
 if([25,51,61,62,64,265,271,293,295,321,335,364,365,366,367,368].includes(i))return 'Ditawarkan saat pemicunya terjadi.';
 if([350,352].includes(i))return 'Hanya bisa dimainkan dari tumpukan buangan.';
 if(c.type!=='Event'&&!planning)return 'Hanya saat giliran persiapanmu.';
 if(isSideQuest(c)&&S.stage.some(by(i)))return 'Misi sampingan ini sudah ada di area ancaman.';
 if(!unique(c))return 'Kartu unik ini sudah ada di meja.';
 if(c.type==='Ally'&&[125,126].includes(S.q)&&S.allyPlayed)return 'Kelompok sudah memainkan satu sekutu ronde ini.';
 if([38,39].includes(i)&&S.phase!==2||[48,236,292,339].includes(i)&&S.phase!==5||[237,294,319,322].includes(i)&&!planning)return 'Tunggu fase '+phases[[48,236,292,339].includes(i)?5:[237,294,319,322].includes(i)?1:2]+'.';
 if(i===322&&(!ownH(p).some(h=>trait(h,'Dúnedain'))||!(s.encounterSetAside||[]).length))return 'Butuh pahlawan Dúnedain & Ranger of the North cadangan.';
 if(i===324&&stock(p,c).filter(h=>h.r>0).length<3)return 'Butuh bekal dari 3 pahlawan berbeda.';
 if(i===318&&!foes(p).length)return 'Butuh minimal 1 musuh terlibat.';
 if(i===320&&!s.deck.some(isSideQuest))return 'Tidak ada Side Quest di dek.';
 if(i===363&&(!S.loc||S.loc.unique||!free(p).some(h=>trait(h,'Ranger')||trait(h,'Scout'))))return 'Butuh lokasi aktif non-unik & Ranger/Scout siap.';
 if(i===372&&s.favorValar)return 'Favor of the Valar sudah terpasang.';
 if(i===353&&(!S.team.some(h=>trait(h,'Noldor'))||!S.team.some(h=>trait(h,'Dúnedain'))))return 'Butuh Noldor dan Dúnedain.';
 if(i===230&&!ownH(p).some(h=>trait(h,'Noldor')||trait(h,'Silvan')))return 'Butuh pahlawan Noldor atau Silvan.';
 if(i===235&&!mine(p).some(h=>h.unique&&trait(h,'Noldor')))return 'Butuh karakter unik Noldor.';
 if(i===238&&s.treePeopleUsed)return 'Hanya 1× per fase.';
 if(i===206&&mine(p,allies()).filter(x=>!x.t).length<2)return 'Butuh 2 sekutu siap.';
 if(i===209&&!ownH(p).some(h=>!h.t&&trait(h,'Dwarf')))return 'Butuh pahlawan Dwarf siap.';
 if(i===236&&!mine(p,allies()).some(h=>trait(h,'Silvan')))return 'Butuh sekutu Silvan.';
 if(i===237&&!mine(p,allies()).some(h=>trait(h,'Silvan')))return 'Belum ada sekutu Silvan.';
 if(i===242&&!free(p).some(ranged))return 'Butuh karakter Ranged siap.';
 if(i===243&&!S.fight.length)return 'Belum ada musuh terlibat.';
 if(i===263&&!order().some(q=>seat(q).threat>=40))return 'Belum ada pemain dengan ancaman ≥ 40.';
 if(i===291&&!S.team.some(h=>trait(h,'Rohan')))return 'Belum ada karakter Rohan.';
 if(i===301&&!S.team.some(h=>trait(h,'Rohan')&&h.a.some(a=>trait(a,'Mount'))))return 'Belum ada Rohan bermount.';
 if(!stock(p,c).length)return 'Tidak ada ikon bekal '+c.sphere+'.';
 if(!canPay(p,c))return 'Bekal sesuai bidang belum cukup.';
 if(i===50&&stock(p,c).filter(h=>h.r).length!==3)return 'Perlu bekal dari tiga pahlawan.';
 if(i===132&&(S.support||!S.team.some(by(131)))||i===26&&!tired().length||i===47&&!S.fight.length||i===50&&!order().some(canFoeAttack)||i===41&&!heroes().some(k=>k.d)||i===40&&!order().some(q=>seat(q).deck.length)||i===63&&!allBins().length||i===37&&S.loc?.i===86||targets2(p,c)?.length===0)return 'Belum ada sasaran yang sesuai.';
 return ''
}
function* use2(p,c){
 let s=seat(p),i=c.i,t=c.name,n=i===207?1:effectiveCost(c,p),a=targets2(p,c),k,j,h;
 if(a){k=yield* pick(p,t,i===22?'Pilih pahlawanmu untuk dilelahkan.':i===49?'Pilih musuh sasaran.':'Pilih sasaran yang berpendar.',a,true);
 if(!k)return;if(i===65)n=k.cost;if(c.type==='Attachment')n=effectiveCost(c,p,k)}
 if(i===215&&s.deck.length>=2&&(funds(p,c)<n||(yield* yn(p,t,'Buang 2 kartu teratas dek untuk mengurangi biaya sebesar 2?','Buang 2 (−2)')))){
  n=Math.max(0,n-2);for(let m=0;m<2&&s.deck.length;m++)yield* millCard2(p,s.deck.shift())
 }
 if([37,40,41,47,50,52,63,243].includes(i)){
 j=yield* player(p,c,order().filter(q=>i===40?seat(q).deck.length:i===41?ownH(q).some(x=>x.d):i===47||i===243?foes(q).length:i===50?canFoeAttack(q):i===63?seat(q).bin.length:true))
 }
 if(i===40)n=yield* ask(p,t,'Berapa kartu yang ingin dilihat?',Array.from({length:Math.min(funds(p,c),seat(j).deck.length)},(_,r)=>choose((r+1)+' bekal',r+1)));
 if(i===49){h=yield* pick(p,t,'Pilih penyerang.',fighters(p,k),true);if(!h)return}
 if(funds(p,c)<n)return;
 yield* pay2(p,c,n);pull(s.hand,c);cue('play',c);tell(label(p)+' memainkan '+t+' · '+n+' bekal.',i);
 if(c.type==='Ally'&&trait(c,'Silvan')&&s.silvanDisc)s.silvanDisc=0;
 if(c.type==='Ally'&&trait(c,'Dúnedain')&&s.dunedainDisc)s.dunedainDisc=0;
 if(c.type==='Event'&&c.valour&&s.valourDisc)s.valourDisc=0;
 if(c.type==='Ally'){S.allyPlayed=true;yield* enter2(p,c,'play');return}
 if(isSideQuest(c)){c.p=0;S.stage.push(c);tell('Misi sampingan '+t+' memasuki area ancaman!',i);return}
 if(i===372){s.favorValar=c;tell('Favor of the Valar terpasang untuk '+label(p)+'!',372);return}
 if(isTrap(c)){S.stage.push(c);tell(t+' dipasang di area ancaman.',i);return}
 if(c.type==='Attachment'){yield* attach2(k,c);return}
 switch(i){
 case 21:k.t=false;break;
 case 22:k.t=true;(yield* pick(p,t,'Siapkan pahlawan lain.',heroes().filter(x=>x.t&&x!==k))).t=false;break;
 case 23:tell('For Gondor! · Seluruh tim +1 serangan. Gondor juga +1 pertahanan.',23);for(let x of S.team){modify(x,'x',1,i);if(trait(x,'Gondor'))modify(x,'f',1,i)}break;
 case 24:yield* enter2(p,pull(s.hand,k),'sneak');break;
 case 26:S.team.forEach(x=>x.t=false);break;
 case 36:heal2(k,k.d);break;
 case 37:draw2(j,3);break;
 case 38:case 39:k.b.zero=true;break;
 case 40:{let r=seat(j),top=r.deck.splice(0,n),x=yield* pick(p,t,'Masukkan satu kartu ke tangan '+label(j)+'.',top);r.hand.push(pull(top,x));let seq=[];
 while(top.length>1)seq.push(pull(top,yield* pick(p,t,'Pilih urutan dari paling atas.',top)));r.deck.unshift(...seq,...top);break}
 case 41:ownH(j).forEach(x=>heal2(x,x.d));break;
 case 46:tell(k.name+' mendapat +1 serangan dan +1 pertahanan hingga akhir fase.',46);modify(k,'x',1,i);modify(k,'f',1,i);break;
 case 47:k.t=true;yield* splash2(foes(j));break;
 case 48:k.b.feint=k.ctrl;break;
 case 49:yield* attack2(k,[h]);break;
 case 50:for(let x of foes(j))if(!x.done)x.b.feint=j;break;
 case 52:seat(j).together=true;break;
 case 60:{let q=yield* ask(p,t,'Pilih penurunan ancaman.',[...order().map(j=>choose(label(j)+' −6',j)),choose('Semua pemain −2',-1)]);if(q===-1)for(let j of order())threat2(j,-2,t);else threat2(q,-6,t);break}
 case 63:{let r=seat(j);r.deck.push(...r.bin.splice(0));shuffle(r.deck);return}
 case 65:yield* enter2(p,pull(seat(k.owner).bin,k),'return');break;
 case 66:if(k.i===138){yield* remove2(k);yield* advance()}else{pull(S.fight,k);k.ctrl=null;S.stage.push(k)}break;
 case 67:s.hand.push(pull(s.bin,k));break;
 case 68:S.team.push(pull(seat(k.owner).dead,k));break;
 case 132:S.support=true;S.team.find(by(131)).support=2;break;
 case 186:{
 let opts=[...(S.phase===2?[choose('Semua ancaman −3 & buka 1 pertemuan (singkirkan)',1)]:[]),choose('Tarik 1 kartu',2)];
 let ch=opts.length===1?2:yield* ask(p,t,'Pilih efek No Time to Waste!.',opts);
 if(ch===1){S.removedNoTime=true;for(let q of order())threat2(q,-3,t);yield* reveal2();return}
 draw2(p,1);break}
 case 187:{
 let opts=[...(s.deck.length?[choose('Lihat 4 teratas, ambil 1 & susun sisanya (singkirkan)',1)]:[]),choose('Tarik 1 kartu',2)];
 let ch=opts.length===1?2:yield* ask(p,t,'Pilih efek Ranger Sense.',opts);
 if(ch===1){S.removedRanger=true;let top=s.deck.splice(0,4),z=yield* pick(p,t,'Ambil 1 kartu ke tangan.',top);s.hand.push(pull(top,z));let seq=[];while(top.length>1)seq.push(pull(top,yield* pick(p,t,'Susun kembali dari atas ke bawah.',top)));s.deck.unshift(...seq,...top);return}
 draw2(p,1);break}
 // MEC103-106 Events
 case 206:{
  let a1=yield* pick(p,t,'Pilih sekutu ke-1 yang dilelahkan.',mine(p,allies()).filter(x=>!x.t));if(!a1)break;a1.t=true;
  let a2=yield* pick(p,t,'Pilih sekutu ke-2 yang dilelahkan.',mine(p,allies()).filter(x=>!x.t));if(!a2)break;a2.t=true;
  let budget=cardCostVal(a1)+cardCostVal(a2);shuffle(s.deck);let milled=[];
  for(let m=0;m<5&&s.deck.length;m++){let x=s.deck.shift();milled.push(x);yield* millCard2(p,x)}
  let picked=0,spent=0;
  while(picked<2){
   let cand=milled.filter(x=>x.type==='Ally'&&s.bin.includes(x)&&unique(x)&&cardCostVal(x)+spent<=budget);if(!cand.length)break;
   let al=yield* pick(p,t,'Masukkan sekutu gratis (sisa biaya '+(budget-spent)+').',cand,true);if(!al)break;
   spent+=cardCostVal(al);picked++;yield* enter2(p,pull(s.bin,al),'tale')
  }break}
 case 207:draw2(p,1);break;
 case 208:S.team.filter(x=>trait(x,'Dwarf')&&x.t).forEach(x=>x.t=false);break;
 case 209:{
  let dw=ownH(p).filter(h=>!h.t&&trait(h,'Dwarf')),cnt=0;
  while(dw.length){let dh=yield* pick(p,t,'Lelahkan pahlawan Dwarf ('+cnt+').',dw,cnt>0);if(!dh)break;dh.t=true;pull(dw,dh);cnt++}
  if(cnt){let dst=yield* pick(p,t,'Tambahkan '+cnt+' bekal ke pahlawan.',heroes());if(dst)giveRes2(dst,cnt)}
  draw2(p,1);break}
 case 210:k.roundW=(k.roundW||0)+2;k.roundX=(k.roundX||0)+2;k.roundF=(k.roundF||0)+2;break;
 case 234:{draw2(p,2);if(s.hand.length){let d=yield* pick(p,t,'Buang 1 kartu tangan.',s.hand);if(d)toss(pull(s.hand,d))}break}
 case 235:modify(k,'w',1,235);threat2(p,-3,t);break;
 case 236:{let sil=yield* pick(p,t,'Kembalikan 1 sekutu Silvan ke tangan.',mine(p,allies()).filter(h=>trait(h,'Silvan')));if(sil){yield* leave2(sil,'hand');k.b.feint=k.ctrl}break}
 case 237:{let sils=[...mine(p,allies()).filter(h=>trait(h,'Silvan'))];for(let x of sils)yield* leave2(x,'hand');for(let x of sils)if(s.hand.includes(x)&&unique(x))yield* enter2(p,pull(s.hand,x),'play');break}
 case 238:{s.treePeopleUsed=true;yield* leave2(k,'hand');if(s.deck.length){let top5=s.deck.slice(0,5).filter(x=>x.type==='Ally'&&trait(x,'Silvan')&&unique(x));if(top5.length){let al=yield* pick(p,t,'Masukkan 1 sekutu Silvan dari 5 teratas.',top5,true);if(al)yield* enter2(p,pull(s.deck,al),'search')}shuffle(s.deck)}break}
 case 242:{let r=yield* pick(p,t,'Pilih Ranged menyerang '+k.name+' (+1 Serangan).',free(p).filter(ranged));if(r){modify(r,'x',1,242);yield* attack2(k,[r])}break}
 case 243:{yield* leave2(k,'hand');yield* splash2(foes(j));break}
 case 262:{k.t=false;modify(k,'f',1,262);break}
 case 263:for(let q of order())if(seat(q).threat>=40)mine(q).forEach(x=>x.t=false);break;
 case 264:{let diff=40-s.threat;s.threat=40;if(diff>0)draw2(p,diff>=10?4:1);break}
 case 272:{
  let pool=allHeroIds().filter(id=>C[id].threat_cost<=k.threat_cost&&!S.team.some(x=>x.name===C[id].name)&&!S.players.some(pl=>pl.dead.some(x=>x.name===C[id].name)));
  if(pool.length){let nh=yield* pick(p,t,'Pilih pahlawan pengganti.',pool.map(id=>piece(id,p)));if(nh){let gc=[...k.a];k.a=[];pull(S.team,k);S.team.push(nh);for(let ga of gc)nh.a.push(ga)}}break}
 case 291:S.team.filter(h=>trait(h,'Rohan')).forEach(h=>modify(h,'w',2,291));break;
 case 292:s.forthEorlingas=true;break;
 case 294:{
  let top10=s.deck.slice(0,10).filter(x=>x.type==='Ally'&&trait(x,'Rohan')),brought=[];
  while(brought.length<4){let leg=top10.filter(x=>s.deck.includes(x)&&unique(x));if(!leg.length)break;let al=yield* pick(p,t,'Masukkan sekutu Rohan ('+brought.length+'/4).',leg,true);if(!al)break;yield* enter2(p,pull(s.deck,al),'search');al.musterTemp=true;brought.push(al)}
  shuffle(s.deck);break}
 case 301:S.team.filter(h=>trait(h,'Rohan')&&h.a.some(a=>trait(a,'Mount'))).forEach(h=>modify(h,'x',3,301));break;
 // MEC107 Events
 case 318:{let x=foes(p).length,cand=mine(p).filter(h=>trait(h,'Dúnedain')&&h.t);while(x-->0&&cand.length){let dh=yield* pick(p,t,'Siapkan karakter Dúnedain.',cand,true);if(!dh)break;pull(cand,dh);dh.t=false}break}
 case 319:{let ch=s.threat>=40?yield* ask(p,t,'Pilih efek Doom Hangs Still:',[choose('Gagal misi tidak naikkan ancaman',1),choose('Valour: Semua +2 ancaman & lewati fase Misi',2)]):1;if(ch===2){for(let q of order())threat2(q,2,t);S.skipQuestRound=true}else S.noQuestThreat=true;break}
 case 320:{let sqs=s.deck.filter(isSideQuest);if(sqs.length){let sq=yield* pick(p,t,'Cari 1 Side Quest dari dek.',sqs);if(sq)s.hand.push(pull(s.deck,sq))}shuffle(s.deck);break}
 case 322:{let rn=s.encounterSetAside?.pop();if(rn){S.enc.push(rn);shuffle(S.enc);tell('Ranger Summons mengocok Ranger of the North ke dek pertemuan!',322)}return}
 case 324:{for(let m=0;m<2;m++){let al=yield* pick(p,t,'Masukkan sekutu dari tangan ('+(m+1)+'/2).',s.hand.filter(x=>x.type==='Ally'&&unique(x)),true);if(!al)break;let dst=yield* player(p,c);yield* enter2(dst,pull(s.hand,al),'sneak')}break}
 case 336:{if(s.threat>=40)S.team.filter(sentinel).forEach(x=>x.t=false);else if(k)k.t=false;break}
 case 337:{let ch=s.threat>=40?yield* ask(p,t,'Pilih efek Horn’s Cry:',[choose('Semua musuh −1 Serangan',1),choose('Valour: Musuh terlibat 1 pemain −3 Serangan',2)]):1;if(ch===2){let q=yield* player(p,c);foes(q).forEach(e=>modify(e,'x',-3,337))}else enemies().forEach(e=>modify(e,'x',-1,337));break}
 case 338:{let ch=s.threat>=40?yield* ask(p,t,'Pilih efek Hour of Wrath:',[choose('1 pahlawan tidak lelah saat bertarung',1),choose('Valour: Semua pahlawan 1 pemain tidak lelah',2)]):1;if(ch===2){let q=yield* player(p,c);ownH(q).forEach(x=>x.b.noExhaustCombat=true)}else if(k)k.b.noExhaustCombat=true;break}
 case 339:{yield* engage2(k,p);if(k.sh.length)S.ed.push(k.sh.pop());break}
 case 351:modify(k,'x',wp(k),351);break;
 case 353:{let otherTrait=trait(k,'Noldor')?'Dúnedain':'Noldor',pool=S.team.filter(h=>h!==k&&trait(h,otherTrait));let dst=yield* pick(p,t,'Siapkan '+otherTrait+' & tambah stat.',pool,true);if(dst){k.t=true;dst.t=false;let b=k.willpower||0;modify(dst,'w',b,353);modify(dst,'x',b,353);modify(dst,'f',b,353)}break}
 case 363:{let r=yield* pick(p,t,'Lelahkan Ranger/Scout.',free(p).filter(h=>trait(h,'Ranger')||trait(h,'Scout')));if(r){r.t=true;let old=S.loc;S.loc=null;S.ed.push(old);let nl=yield* searchEnc2(p,x=>x.type==='Location'&&!x.unique,t,'Pilih lokasi non-unik baru.',true);if(nl){S.loc=nl;cue('travel',nl)}}break}
 case 374:{let ch=s.threat>=40?yield* ask(p,t,'Pilih efek Hope Rekindled:',[choose('Event Valour berikutnya −2 biaya',1),choose('Valour: Cari 1 event Valour dari 10 teratas',2)]):1;if(ch===2){let top10=s.deck.slice(0,10).filter(x=>x.type==='Event'&&x.valour);if(top10.length){let ev=yield* pick(p,t,'Ambil 1 event Valour.',top10,true);if(ev)s.hand.push(pull(s.deck,ev))}shuffle(s.deck)}else s.valourDisc=(s.valourDisc||0)+2;break}
 case 375:{S.victory.push(c);let ch=yield* ask(p,t,'Keen as Lances masuk Victory Display! Pilih:',[choose('+2 bekal ke 1 pahlawan',1),choose('Tarik 3 kartu',2),choose('Turunkan ancaman 4',3)]);if(ch===1){let h=yield* pick(p,t,'Pilih pahlawan.',ownH(p));if(h)giveRes2(h,2)}else if(ch===2)draw2(p,3);else threat2(p,-4,t);return}
 }
 toss(c)
}
function abilities2(p){
 let list=[],s=seat(p);
 for(let h of S.team){
 if(h.i===6&&!s.eowyn&&s.hand.length)list.push(h);
 if(h.i===192&&!h.used&&ownH(p).some(x=>x!==h&&x.r>0))list.push(h);
 if(h.ctrl!==p)continue;
 if(([9,29].includes(h.i)&&!h.t&&S.enc.length)||h.i===10&&!h.used&&h.r&&S.team.some(x=>x.d)||[11,31].includes(h.i)&&!h.t&&!h.used&&S.loc?.i!==86&&order().some(j=>seat(j).deck.length)||h.i===13&&!h.t||h.i===27&&!h.t&&heroes().some(x=>x.d)||h.i===45&&!h.used||h.i===57&&!h.used&&others(p).length&&s.threat>=3||h.i===193&&!h.t&&S.stage.some(x=>x.type==='Location')||h.i===195&&!h.t&&ownH(p).some(x=>match(x,'Lore')&&x.r>0)&&S.team.some(x=>x.t&&trait(x,'Dwarf'))||h.i===214&&!h.t&&s.deck.length>=2||h.i===219&&!h.t&&!h.used||h.i===220&&S.phase===5&&!h.t&&!h.used&&!s.engagedThisRound&&enemies().some(e=>e.ctrl!==p)||h.i===254&&!h.t&&ownH(p).some(x=>x.r>0)&&heroes().length>=2||h.i===282&&heroes().some(x=>x.t)||h.i===285&&enemies().some(e=>e.ctrl!==p)||h.i===297&&!h.t&&locations().some(l=>!noStageProg(l))||h.i===306&&!h.used&&s.hand.length&&heroes().some(x=>trait(x,'Noldor')||x.name==='Aragorn')||h.i===331&&!h.b.sentryUsed&&s.deck.length>=2)list.push(h);
 for(let a of h.a){
 if(!a.t&&(a.i===19||a.i===35&&h.d||a.i===71&&h.t||a.i===33&&s.hand.length&&(a.b.times||0)<3))list.push(a);
 if(a.i===167&&!a.t&&locations().some(l=>trait(l,'Dark')&&!noStageProg(l)))list.push(a);
 if(a.i===181&&h.r>=2)list.push(a);
 if(a.i===182&&!a.campUsed&&s.hand.length>=3&&heroes().some(x=>x.d))list.push(a);
 if(a.i===183&&!a.campUsed&&S.fight.length)list.push(a);
 if(a.i===184&&!a.campUsed&&!h.t&&locations().some(l=>!noStageProg(l)))list.push(a);
 if(a.i===185&&!a.campUsed&&h.r>=1&&heroes().some(x=>x.t))list.push(a);
 // MEC103-106 attachment abilities
 if(a.i===200&&h.t)list.push(a);
 if(a.i===201&&!h.t&&S.team.some(x=>x.d))list.push(a);
 if(a.i===202&&!a.t&&s.deck.length)list.push(a);
 if(a.i===204&&!a.t)list.push(a);
 if(a.i===205&&S.phase===3&&S.stage.some(x=>x.type==='Location'))list.push(a);
 if(a.i===217&&!a.t)list.push(a);
 if(a.i===230&&(h.t||h.d))list.push(a);
 if(a.i===231&&!a.t&&!h.t&&S.phase===2&&S.team.length>1)list.push(a);
 if(a.i===232&&!a.t)list.push(a);
 if(a.i===244&&!a.t&&!h.t&&s.deck.length)list.push(a);
 // MEC107 attachment abilities
 if(a.i===315&&!a.t&&S.phase===1&&foes(p).length)list.push(a);
 if(a.i===332&&s.hand.length&&(a.b.spear||0)<3)list.push(a);
 if(a.i===346&&!a.t&&!h.t&&!h.q&&S.phase===2)list.push(a);
 if(a.i===360&&!h.t&&(S.team.some(x=>x.d)||gear().some(x=>!permanent(x)&&trait(x,'Condition'))))list.push(a);
 }
 }
 if(S.phase===1&&!([125,126].includes(S.q)&&S.allyPlayed))for(let ej of s.hand.filter(x=>x.i===342&&s.hand.length>=3))list.push(ej);
 for(let el of s.bin.filter(x=>x.i===350&&canPay(p,x)))list.push(el);
 for(let le of s.bin.filter(x=>x.i===352&&canPay(p,x)))list.push(le);
 if(s.threat>=40)for(let rc of s.hand.filter(x=>x.i===321&&canPay(p,x)))list.push(rc);
 if(S.phase===2)for(let l of S.stage.filter(by(151)))list.push(l);
 for(let dt of S.stage.filter(x=>x.i===514&&(S.decipherRound||0)<3&&sum(ownH(p),h=>h.r)>=1))list.push(dt);
 for(let cl of S.stage.filter(x=>x.clue&&free(p).some(h=>h.type==='Hero'||h.i===399)))list.push(cl);
 return list.concat(S.stage.filter(x=>(objective(x)&&!x.guard)||x.i===167))
}
function* ability2(p,c){
 let i=c.i,s=seat(p),h=S.team.find(x=>x.a.includes(c))||c,k,j,t=c.name;
 switch(i){
 case 6:case 33:{
 let v=i===6?'w':yield* ask(p,t,'Pilih bonus sampai akhir fase.',[choose('+1 tekad','w'),choose('+1 pertahanan','f')]);
 let a=yield* pick(p,t,'Buang 1 kartu tangan.',s.hand,true);if(!a)return;yield* discardFromHand2(p,a);if(i===6){s.eowyn=true;tell(label(p)+' memberi Éowyn +1 tekad hingga akhir fase.',6)}else c.b.times=(c.b.times||0)+1;modify(h,v,1,i);break}
 case 9:case 29:c.t=true;k=S.enc[0];if(yield* ask(p,t,'Kartu teratas · '+k.name+' · '+k.effect_summary,[choose('Biarkan di atas',false),...(i===9?[choose('Pindahkan ke bawah',true)]:[])]))S.enc.push(S.enc.shift());break;
 case 10:k=yield* pick(p,t,'Sembuhkan 1 luka dengan 1 bekal.',S.team.filter(x=>x.d));c.r--;c.used=true;heal2(k,1);break;
 case 11:case 31:c.t=true;c.used=i===11;j=yield* player(p,c,order().filter(x=>seat(x).deck.length));draw2(j,i===11?2:1);break;
 case 13:c.t=true;j=yield* player(p,c);mine(j).forEach(x=>modify(x,'w',1,i));tell(label(j)+' · Semua karakter mendapat +1 tekad sampai akhir fase.',13);break;
 case 19:c.t=true;giveRes2(h,2);tell(h.name+' · Bekal '+(h.r-2)+' → '+h.r,19);break;
 case 27:k=yield* pick(p,t,'Sembuhkan hingga 2 luka.',heroes().filter(x=>x.d));c.t=true;heal2(k,k.d>=2?(yield* ask(p,t,'Pilih jumlah luka.',[choose('2 luka',2),choose('1 luka',1)])):1);break;
 case 35:c.t=true;heal2(h,2);break;
 case 45:c.used=true;c.boost=true;modify(c,'x',5,i);break;
 case 57:j=yield* player(p,c,others(p));c.used=true;c.ctrl=j;for(let a of c.a)a.ctrl=j;
 tell(label(j)+' mengambil kendali atas '+c.name+'.',i);threat2(p,-3,t);threat2(j,3,t);break;
 case 71:c.t=true;h.t=false;break;
 // MEC103-106 abilities
 case 192:{let src=yield* pick(p,t,'Pilih pahlawanmu untuk memindahkan 1 bekal ke Bifur.',ownH(p).filter(x=>x!==c&&x.r>0),true);if(!src)return;src.r--;giveRes2(c,1);c.used=true;break}
 case 193:{k=yield* pick(p,t,'Pilih lokasi (−1 ancaman, 0 jika Underground).',S.stage.filter(x=>x.type==='Location'),true);if(!k)return;c.t=true;if(trait(k,'Underground'))k.b.zero=true;else modify(k,'r',-1,193);break}
 case 195:{let payH=yield* pick(p,t,'Bayar 1 bekal Lore.',ownH(p).filter(x=>match(x,'Lore')&&x.r>0),true);if(!payH)return;k=yield* pick(p,t,'Siapkan 1 karakter Dwarf.',S.team.filter(x=>x.t&&trait(x,'Dwarf')),true);if(!k)return;c.t=true;payH.r--;k.t=false;break}
 case 200:{yield* detach2(c);h.t=false;break}
 case 201:{k=yield* pick(p,t,'Pulihkan semua luka.',S.team.filter(x=>x.d),true);if(!k)return;h.t=true;yield* detach2(c);heal2(k,k.d);break}
 case 202:{c.t=true;let top=s.deck.splice(0,2);if(top.length===1)s.hand.push(top[0]);else if(top.length===2){let keep=yield* pick(p,t,'Ambil 1 ke tangan (sisanya dibuang).',top);s.hand.push(pull(top,keep));yield* millCard2(p,top[0])}break}
 case 204:{let sp=yield* ask(p,t,'Pilih ikon bidang untuk '+h.name+'.',['Leadership','Tactics','Spirit','Lore'].map(x=>choose(x,x)));c.t=true;h.b.sphere=sp;break}
 case 205:{k=yield* pick(p,t,'Jadikan lokasi aktif.',S.stage.filter(x=>x.type==='Location'),true);if(!k)return;yield* detach2(c);if(S.loc)S.stage.push(S.loc);S.loc=pull(S.stage,k);cue('travel',S.loc);break}
 case 214:{let num=yield* ask(p,t,'Sebutkan angka biaya (0–5).',[0,1,2,3,4,5].map(v=>choose('Biaya '+v,v)));c.t=true;let hits=0;for(let m=0;m<2&&s.deck.length;m++){let top=s.deck.shift();if(cardCostVal(top)===num)hits++;yield* millCard2(p,top)}if(hits){let dst=yield* pick(p,t,'Cocok '+hits+'×! Tambah '+hits+' bekal.',ownH(p));if(dst)giveRes2(dst,hits)}break}
 case 217:{let ch=yield* ask(p,t,'Lelahkan Magic Ring & +1 ancaman:',[choose('+1 bekal',1),choose('Siapkan',2),choose('Pulih 1 luka',3)]);c.t=true;threat2(p,1,t);if(ch===1)giveRes2(h,1);else if(ch===2)h.t=false;else heal2(h,1);break}
 case 219:{j=yield* player(p,c);c.t=true;c.used=true;threat2(j,-1,t);draw2(j,1);break}
 case 220:{k=yield* pick(p,t,'Haldir menyerang musuh yang tidak terlibat denganmu.',enemies().filter(e=>e.ctrl!==p),true);if(!k)return;c.used=true;yield* attack2(k,[c]);break}
 case 230:{yield* detach2(c);h.t=false;heal2(h,3);break}
 case 231:{k=yield* pick(p,t,'Tambah Tekad Galadriel (+'+wp(h)+') ke karakter lain.',S.team.filter(x=>x!==h),true);if(!k)return;c.t=true;h.t=true;modify(k,'w',wp(h),231);break}
 case 232:{c.t=true;s.silvanDisc=(s.silvanDisc||0)+1;break}
 case 244:{c.t=true;h.t=true;let top=s.deck.shift();if(top){if(top.type==='Ally'&&unique(top))yield* enter2(p,top,'vilya');else if(top.type==='Attachment'&&targets2(p,top)?.length){let tg=yield* pick(p,top.name,'Pasang gratis via Vilya.',targets2(p,top),true);if(tg)yield* attach2(tg,top);else s.deck.push(top)}else s.deck.push(top)}break}
 case 254:{let src=yield* pick(p,t,'Pindahkan 1 bekal dari...',ownH(p).filter(x=>x.r>0),true);if(!src)return;let dst=yield* pick(p,t,'...ke pahlawan tujuan.',heroes().filter(x=>x!==src));if(!dst)return;c.t=true;src.r--;giveRes2(dst,1);break}
 case 282:{k=yield* pick(p,t,'Buang untuk menyiapkan 1 pahlawan.',heroes().filter(x=>x.t),true);if(!k)return;yield* leave2(c,'discard');k.t=false;break}
 case 285:{k=yield* pick(p,t,'Buang untuk menghadapi 1 musuh.',enemies().filter(e=>e.ctrl!==p),true);if(!k)return;yield* leave2(c,'discard');yield* engage2(k,p);break}
 case 297:{k=yield* pick(p,t,'Lelahkan & buang untuk +2 kemajuan lokasi.',locations().filter(l=>!noStageProg(l)),true);if(!k)return;c.t=true;yield* leave2(c,'discard');yield* progress2(2,k);break}
 // MEC107 abilities
 case 306:{let a=yield* pick(p,t,'Buang 1 kartu tangan untuk +1 bekal ke Noldor atau Aragorn.',s.hand,true);if(!a)return;let dst=yield* pick(p,t,'Pilih penerima +1 bekal.',heroes().filter(x=>trait(x,'Noldor')||x.name==='Aragorn'));if(!dst)return;c.used=true;yield* discardFromHand2(p,a);giveRes2(dst,1);break}
 case 315:{c.t=true;s.dunedainDisc=(s.dunedainDisc||0)+foes(p).length;break}
 case 321:{yield* pay2(p,c,effectiveCost(c,p));toss(pull(s.hand,c));S.rallyValour=true;break}
 case 331:{c.b.sentryUsed=true;for(let m=0;m<2&&s.deck.length;m++)yield* millCard2(p,s.deck.shift());c.b.sentinel=true;modify(c,'f',1,331);break}
 case 332:{let a=yield* pick(p,t,'Buang 1 kartu tangan untuk +1 Serangan.',s.hand,true);if(!a)return;c.b.spear=(c.b.spear||0)+1;yield* discardFromHand2(p,a);modify(h,'x',1,332);break}
 case 342:{let oh=s.hand.filter(x=>x!==c);let d1=yield* pick(p,t,'Buang kartu ke-1.',oh,true);if(!d1)return;let d2=yield* pick(p,t,'Buang kartu ke-2.',oh.filter(x=>x!==d1),true);if(!d2)return;yield* discardFromHand2(p,d1);yield* discardFromHand2(p,d2);S.allyPlayed=true;yield* enter2(p,pull(s.hand,c),'play');break}
 case 346:{c.t=true;h.t=true;h.q=true;break}
 case 350:{yield* pay2(p,c,effectiveCost(c,p));s.hand.push(pull(s.bin,c));draw2(p,1);break}
 case 352:{yield* pay2(p,c,effectiveCost(c,p));s.deck.push(pull(s.bin,c));S.team.filter(x=>trait(x,'Noldor')).forEach(x=>{x.roundW=(x.roundW||0)+1;x.roundX=(x.roundX||0)+1;x.roundF=(x.roundF||0)+1});break}
 case 360:{k=yield* pick(p,t,'Pulihkan semua luka & lepas 1 Condition.',S.team,true);if(!k)return;h.t=true;yield* detach2(c);heal2(k,k.d);let cond=k.a.find(a=>!permanent(a)&&trait(a,'Condition'));if(cond)yield* detach2(cond);break}
 case 151:{
 let sp=yield* searchEnc2(p,x=>x.type==='Enemy'&&trait(x,'Spider'),t,'Cari 1 musuh Spider untuk langsung dihadapi demi membuang Spider Den.',true);
 if(sp){yield* engage2(sp,p);pull(S.stage,c);S.ed.push(c);tell('Spider Den dibuang.',151)}
 break}
 case 167:{
 if(S.stage.includes(c)){k=yield* pick(p,t,'Pasang Cave Torch pada salah satu pahlawanmu.',ownH(p),true);if(!k)return;pull(S.stage,c);yield* attach2(k,c);return}
 k=yield* pick(p,t,'Pilih lokasi Dark untuk menerima 3 kemajuan.',locations().filter(l=>trait(l,'Dark')&&!noStageProg(l)),true);
 if(!k)return;
 yield* exhaustCaveTorch2(c);
 yield* progress2(3,k);
 break}
 case 181:{h.r-=2;yield* detach2(c);tell('Guilty Conscience dibuang dengan 2 bekal.',181);break}
 case 182:{
 for(let r=0;r<3;r++){let a=yield* pick(p,t,'Buang 3 kartu tangan ('+(r+1)+'/3).',s.hand);if(a)toss(pull(s.hand,a))}
 k=yield* pick(p,t,'Pulihkan semua luka pada 1 pahlawan.',heroes().filter(x=>x.d));
 if(k)heal2(k,k.d);c.campUsed=true;break}
 case 183:{
 k=yield* pick(p,t,'Pilih musuh terlibat yang menerima 3 luka (pahlawan menerima 1 luka).',S.fight,true);
 if(!k)return;c.campUsed=true;yield* hurt2(h,1);yield* hurt2(k,3);break}
 case 184:{
 k=yield* pick(p,t,'Lelahkan '+h.name+' untuk menaruh 3 kemajuan pada 1 lokasi.',locations().filter(l=>!noStageProg(l)),true);
 if(!k)return;h.t=true;c.campUsed=true;yield* progress2(3,k);break}
 case 185:{
 k=yield* pick(p,t,'Bayar 1 bekal '+h.name+' untuk menyiapkan 1 pahlawan.',heroes().filter(x=>x.t),true);
 if(!k)return;h.r--;k.t=false;c.campUsed=true;break}
 case 514:{let ph=ownH(p).find(x=>x.r>0);if(!ph)return;ph.r--;S.decipherRound=(S.decipherRound||0)+1;c.p++;if(c.p>=c.quest_points)yield* defeatSideQuest2(c);break}
 case 404:case 405:case 406:{k=yield* pick(p,t,'Lelahkan Pahlawan atau Amarthiúl untuk mengklaim Clue '+c.name+'.',free(p).filter(x=>x.type==='Hero'||x.i===399),true);if(!k)return;k.t=true;pull(S.stage,c);yield* attach2(k,c);yield* advance();break}
 default:k=yield* pick(p,t,'Naikkan ancaman 2 dan pilih pembawa.',ownH(p),true);if(!k)return;threat2(p,2,t);if(!live(p))return;pull(S.stage,c);yield* attach2(k,c);
 if(S.mendor&&!S.offered){S.offered=true;if(yield* yn(S.first,'Bebaskan Mendor','Objektif pertama diklaim. Bebaskan Mendor dengan 1 luka?')){S.mendor.ctrl=S.first;S.team.push(S.mendor);let m=S.mendor;S.mendor=null;yield* hurt2(m,1)}}
 yield* advance()
 }
 cue('ability',c);tell(label(p)+' menggunakan '+t+'.',i)
}
function* actions(title,desc,pass='Lanjutkan',planning=null,force=false){
 // Appendix I: everyone has a turn. Only the active planner may play non-events.
 const compactPlan=planning!=null&&!S.cfg.detail;
 let passes=0,p=compactPlan?planning:S.first;
 while(passes<order().length){
 if(planning!=null&&!live(planning))return;
 if(!live(p))p=next(p);
 let plan=planning===p,cards=seat(p).hand.filter(c=>!reason2(p,c,plan)),ab=abilities2(p),a=[...cards,...ab];
 let note=typeof desc==='function'?desc():desc;
 if(planning!=null&&!plan)note=label(planning)+' sedang menyusun pasukan. Kamu boleh memakai aksi atau lewat.';
 let x=((force&&(planning==null||plan))||a.length)?yield* ask(p,title,note,[skip(plan||planning==null?pass:'Lewati aksi'),...options(a,c=>cards.includes(c)?'Mainkan · '+c.cost+' bekal':'Gunakan · '+who(c))],{mode:'action',plan}):null;
 if(x){
 if(cards.includes(x))yield* use2(p,x);else yield* ability2(p,x);
 passes=0;
 }else{if(compactPlan)return;passes++}
 if(!compactPlan)p=next(p);
 }
}


function* phase2(n){
 for(let h of [...S.team])if(h.temp||h.boost||h.lothTemp){
 let mix=h.boost||h.lothTemp;if(h.temp&&h.boost)mix=yield* yn(h.ctrl,'Beorn dan Sneak Attack','Kocok Beorn ke dek? Lewati untuk kembali ke tangan.');
 yield* leave2(h,mix?'shuffle':'hand')
 }
 active().concat(gear()).forEach(c=>c.b={});S.players.forEach(s=>{s.together=false;s.silvanDisc=0;s.dunedainDisc=0;s.valourDisc=0;s.treePeopleUsed=false;s.forthEorlingas=false});
 S.bonus=0;S.noQuestProg=false;S.rallyValour=false;S.currentQuest=null;S.phase=n;tell('Ronde '+S.round+' · '+phases[n]);
}
function* selectMany(p,t,a,verb,detail,enemy){
 let sel=[];
 for(;;){
 let k=yield* ask(p,t,detail(sel),[skip(verb+(sel.length?' · '+sel.length:'')),...options(a,h=>sel.includes(h)?'Batal pilih':enemy||S.currentQuest?.battle?atk(h,enemy)+' serangan':wp(h)+' tekad')],{mode:'select',sel:[...sel],enemy});
 if(!k)return sel;
 if(!pull(sel,k))sel.push(k)
 }
}
function* quest2(){
 if(S.skipQuestRound){tell('Fase Misi dilewati oleh Doom Hangs Still (Valour).',319);return}
 if(S.q===388&&!S.stage.some(x=>x.type==='Encounter Side Quest')){let sq=S.enc.concat(S.ed).find(x=>x.type==='Encounter Side Quest');if(sq){pull(S.enc,sq);pull(S.ed,sq);yield* revealCard2(sq,null)}}
 let sqs=S.loc?.safe?[]:S.stage.filter(isSideQuest);
 if(sqs.length){
  let opts=S.q===391?sqs.map(s=>choose(s.name+' · '+s.p+'/'+s.quest_points,s,s)):[choose('Misi Utama · '+C[S.q].name+(activeBattle()?' (Battle)':''),null),...sqs.map(s=>choose(s.name+(s.battle?' (Battle)':'')+' · '+(s.i===541?(s.d||0)+' luka':s.p+'/'+s.quest_points),s,s))];
  let ch=opts.length===1?opts[0].v:yield* ask(S.first,'Pilih misi aktif','Ada Misi Sampingan di area ancaman. Pilih target kemajuan fase ini:',opts);
  S.currentQuest=ch||null
 }
 if(S.q===127)for(let p of order())orc2(p);refill();
 let skipReveal=0;
 for(let p of order())if(S.enc.length&&(yield* response2(295,'Wait no Longer: cari 1 musuh dari 5 kartu teratas dek pertemuan untuk dihadapi langsung (-1 buka kartu)?',[p]))){
  let foes5=S.enc.slice(0,5).filter(x=>x.type==='Enemy');
  if(foes5.length){let f=yield* pick(p,'Wait no Longer','Pilih 1 musuh.',foes5);if(f){pull(S.enc,f);yield* engage2(f,p);skipReveal++}}
  shuffle(S.enc)
 }
 if(S.cfg.detail)yield* actions('Awal misi','Gunakan aksi sebelum memilih peserta.');
 for(let p of order()){
 if(!live(p))continue;
 let groups=[],a=free(p).filter(x=>x.i!==219),sel=a.length?yield* selectMany(p,'Pilih peserta misi',a,'Kirim ke misi',x=>'Tekad tim '+(will()+sum(x,wp))+' · Ancaman area '+danger()+'. Sisakan pembela.'):[];groups.push(...sel);
 for(let h of sel){if(!noExhaustQuest(h,p))h.t=true;h.q=true}
 tell(label(p)+' mengirim '+(sel.map(x=>x.name).join(', ')||'0 karakter')+'.')
 for(let h of groups.filter(by(1))){let k=yield* pick(h.ctrl,h.name,'Berikan 1 bekal kepada satu pahlawan peserta.',questers().filter(x=>x.type==='Hero'),true);if(k){giveRes2(k,1);tell(k.name+' menerima 1 bekal dari Théodred.',1)}}
 for(let h of groups){
 if(h.i===0&&h.t&&h.r&&(yield* yn(h.ctrl,h.name,'Bayar 1 bekal agar Aragorn siap kembali?'))){h.t=false;h.r--;tell('Aragorn siap dan tetap ikut misi.',0)}
 if(h.i===58&&S.loc&&(yield* yn(h.ctrl,h.name,'Tambah 1 kemajuan di lokasi aktif?')))yield* progress2(1,S.loc);
 if(h.i===59&&S.stage.some(l=>l.type==='Location')&&(yield* yn(h.ctrl,h.name,'Tambah 1 kemajuan pada setiap lokasi di area?')))for(let l of S.stage.filter(x=>x.type==='Location'))yield* progress2(1,l);
 if(h.i===199&&S.enc.length&&(yield* yn(h.ctrl,h.name,'Intip kartu teratas dek pertemuan?'))){if(S.enc[0].type==='Location')yield* progress2(1);else modify(h,'w',-1,199)}
 if(h.i===268&&enemies().some(e=>e.a.some(isTrap))){let tr=yield* pick(h.ctrl,h.name,'Pilih musuh terjerat Trap.',enemies().filter(e=>e.a.some(isTrap)),true);if(tr)modify(h,'w',tr.threat||0,268)}
 if(h.i===276){let cand=seat(p).hand.filter(x=>x.type==='Ally'&&unique(x)&&(x.traits||[]).some(tr=>trait(h,tr)));if(cand.length){let al=yield* pick(p,h.name,'Masukkan sekutu sesifat ikut misi (kocok ke dek akhir fase).',cand,true);if(al){yield* enter2(p,pull(seat(p).hand,al),'loth');al.t=true;al.q=true;al.lothTemp=true}}}
 for(let wf of h.a.filter(x=>x.i===233&&!x.t))wf.b.named=yield* ask(h.ctrl,'Wingfoot','Tebak tipe kartu pertemuan:',[choose('Musuh','Enemy'),choose('Lokasi','Location'),choose('Muslihat','Treachery')]);
 for(let sm of h.a.filter(by(299)))if(h.t&&h.r&&(yield* yn(h.ctrl,sm.name,'Bayar 1 bekal agar '+h.name+' siap kembali?'))){h.r--;h.t=false}
 for(let si of h.a.filter(by(349)))if(S.loc&&seat(h.ctrl).hand.length&&(yield* yn(h.ctrl,si.name,'Buang 1 kartu tangan untuk +2 kemajuan di lokasi aktif?'))){let d=yield* pick(h.ctrl,si.name,'Buang 1 kartu tangan.',seat(h.ctrl).hand,true);if(d){yield* discardFromHand2(h.ctrl,d);yield* progress2(2,S.loc)}}
 }
 }
 if(S.cfg.detail)yield* actions('Sebelum membuka pertemuan','Kalian dapat memakai aksi misi.');
 let n=Math.max(0,(S.q===124?0:order().length+Number(S.q===123||S.q===144||(S.q===389&&!S.loc?.safe)))-skipReveal);
 tell('Buka '+n+' kartu pertemuan untuk '+order().length+' pemain.',S.q);while(n--)yield* reveal2();
 if(S.currentQuest?.i===415)yield* reveal2();
 yield* actions('Hasil misi',()=>will()+' tekad bersama − '+danger()+' ancaman = '+(will()-danger())+'. Gunakan aksi atau lewatkan.','Setujui hasil',null,true);
 let d=will()-danger();tell('Misi · '+will()+' tekad − '+danger()+' ancaman = '+d+'.');
 if(d>0){
  yield* progress2(d);
  for(let hg of questers().filter(by(275))){
   let p=hg.ctrl,tAll=seat(p).hand.filter(x=>x.type==='Ally'&&x.sphere==='Tactics'&&unique(x)&&funds(p,x)>=Math.max(1,effectiveCost(x,p)-1));
   if(tAll.length&&(yield* yn(p,'Hirgon','Mainkan 1 sekutu Tactics dengan biaya −1 (min. 1)?'))){
    let al=yield* pick(p,'Hirgon','Pilih sekutu Tactics.',tAll,true);
    if(al){yield* pay2(p,al,Math.max(1,effectiveCost(al,p)-1));yield* enter2(p,pull(seat(p).hand,al),'play');if(yield* yn(p,'Hirgon','+1 ancaman agar '+al.name+' mendapat +1/+1 sampai akhir ronde?')){threat2(p,1,'Hirgon');al.roundX=(al.roundX||0)+1;al.roundF=(al.roundF||0)+1}}
   }
  }
  for(let wl of [...questers().filter(by(284))]){
   let nu=S.stage.filter(x=>x.type==='Enemy'&&!x.unique);
   if(nu.length&&(yield* yn(wl.ctrl,wl.name,'Buang Westfold Lancer untuk memberi 2 luka ke musuh non-unik di area ancaman?'))){let e=yield* pick(wl.ctrl,wl.name,'Pilih sasaran.',nu);yield* leave2(wl,'discard');if(e)yield* hurt2(e,2)}
  }
  for(let h of questers())for(let ra of [...h.a.filter(by(289))])if(seat(h.ctrl).threat>=40&&seat(h.ctrl).deck.length&&(yield* yn(h.ctrl,ra.name,'Valour: Masukkan The Red Arrow ke tumpukan kemenangan untuk mencari 1 sekutu dari 5 teratas?'))){
   pull(h.a,ra);S.victory.push(ra);let s=seat(h.ctrl),top5=s.deck.slice(0,5).filter(x=>x.type==='Ally'&&unique(x));
   if(top5.length){let al=yield* pick(h.ctrl,ra.name,'Masukkan 1 sekutu gratis.',top5,true);if(al)yield* enter2(h.ctrl,pull(s.deck,al),'search')}shuffle(s.deck)
  }
 }
 if(d<0){
 if(!S.noQuestThreat)for(let p of order())threat2(p,-d,'Misi gagal');
 for(let e of S.stage.filter(by(108))){let c=yield* pick(S.first,e.name,'Kocok satu objektif yang belum diklaim.',S.stage.filter(objective));if(c){pull(S.stage,c);c.guard=null;S.enc.push(c);shuffle(S.enc)}}
 }
 for(let ed of [...questers().filter(by(278))])yield* leave2(ed,'discard');
 if(S.loc?.safe){let sf=S.loc;S.loc=null;clean(sf);S.victory.push(sf);tell(sf.name+' (Safe) berpindah ke Victory Display!',sf.i)}
 if(S.q===397){if(locations().length)yield* splash2([...S.team],1);else win(true,'Kalian berhasil lolos dari Carn Dûm!')}
 S.currentQuest=null
}
function* travel2(){
 if(!S.loc){
 let p=S.first,s=seat(p),ls=locations().filter(l=>!l.guard&&!(l.i===472&&(S.q!==387||S.progress<16))&&(l.i!==76||order().every(j=>ownH(j).some(h=>!h.t)))&&(l.i!==85||s.hand.length>=2)&&(!([77,152,153,174,412].includes(l.i))||S.enc.length)&&(l.i!==149||order().every(j=>seat(j).hand.length>=1))&&(l.i!==166||l.d>=4)&&(l.i!==171||(caveTorch()&&!caveTorch().t)));
 let must=ls.filter(by(99)),l=yield* pick(p,'Pilih lokasi',must.length?'The East Bight wajib dikunjungi.':'Pemain pertama memilih tujuan bersama.',must.length?must:ls,!must.length,c=>(c.safe?'Safe · ':'')+risk(c)+' ancaman · '+(c.quest_points-c.p)+' kemajuan tersisa');
 if(l){
 if(l.i===76)for(let j of order())(yield* pick(j,l.name,'Lelahkan satu pahlawanmu.',ownH(j).filter(h=>!h.t))).t=true;
 if(l.i===85)for(let k=0;k<2;k++)toss(s.hand.splice(Math.floor(rand()*s.hand.length),1)[0]);
 if(l.i===149)for(let j of order()){let sj=seat(j);toss(sj.hand.splice(Math.floor(rand()*sj.hand.length),1)[0])}
 if([77,152,174,412].includes(l.i))yield* reveal2();
 if(l.i===153){let top=S.enc.shift();if(top){if(top.type==='Enemy'){S.stage.push(top);cue('reveal',top);tell(l.name+' · '+top.name+' masuk area ancaman!',top.i)}else{S.ed.push(top)}}}
 if(l.i===166){l.d=Math.max(0,l.d-4);tell(l.name+' · Lepas 4 luka untuk menuju lokasi ini.',166)}
 if(l.i===171)yield* exhaustCaveTorch2(caveTorch());
 if(l.i===428)for(let j of order())if(seat(j).deck.length)yield* millCard2(j,seat(j).deck.shift());
 if(l.i===477)for(let j of order())threat2(j,3,l.name);
 if(l.i===494)yield* splash2([...tired()],1);
 S.loc=pull(S.stage,l);cue('travel',l);tell('Lokasi aktif · '+l.name,l.i);
 if(l.i===472)for(let j of order())if(seat(j).threat<35)threat2(j,35-seat(j).threat,l.name);
 if(l.safe){
  for(let e of [...S.fight]){pull(S.fight,e);e.ctrl=null;S.stage.push(e)}
  for(let nr of [...gear().filter(by(496))])yield* detach2(nr);
  if(l.i===484)for(let j of order())draw2(j,3);
  if(l.i===485)S.team.forEach(h=>heal2(h,1));
  if(l.i===486)for(let j of order()){let bj=seat(j).bin;if(bj.length){let r=yield* pick(j,l.name,'Kembalikan 1 kartu dari buangan ke tangan.',bj,true);if(r)seat(j).hand.push(pull(bj,r))}}
  if(l.i===487)for(let h of heroes())giveRes2(h,1);
 }
 if(l.i===114)for(let j of order())orc2(j);
 if(l.i===98)yield* progress2(1,l);
 if(l.i===90){let h=yield* pick(p,l.name,'Siapkan 1 karaktermu.',mine(p,tired()),true);if(h)h.t=false}
 if([91,150].includes(l.i)&&(yield* yn(p,l.name,'Tarik dua kartu untuk pemain pertama?')))draw2(p,2);
 if(l.i===153&&s.deck.length&&(yield* yn(p,l.name,'Buang kartu teratas dekmu; jika sekutu, masukkan ke permainan?'))){
 let top=s.deck.shift();if(top.type==='Ally'&&unique(top))yield* enter2(p,top);else toss(top)
 }
 for(let j of order()){
 let a=()=>free(j).filter(h=>match(h,'Spirit'));
 while(S.loc&&a().length&&(yield* response2(61,'Tambahkan 2 kemajuan dengan melelahkan karakter Spirit.',[j]))){(yield* pick(j,C[61].name,'Lelahkan karakter Spirit.',a())).t=true;yield* progress2(2,l)}
 for(let cb of [...seat(j).hand.filter(by(341))])if(unique(cb)&&(yield* yn(j,cb.name,'Perjalanan selesai! Masukkan Curious Brandybuck dari tangan gratis?'))){let dst=yield* player(j,cb);yield* enter2(dst,pull(seat(j).hand,cb),'travel')}
 }
 }
 }
 if(S.cfg.detail)yield* actions('Sesudah perjalanan','Gunakan aksi sebelum pertemuan.')
}
function* encounter2(){
 const waiting=()=>S.stage.filter(e=>e.type==='Enemy'&&![515,407].includes(e.i));
 for(let p of order()){
 let optMax=ownH(p).some(by(303))?2:1;
 for(let ep=0;ep<optMax;ep++){
  let a=waiting().filter(x=>!x.no_opt_engage);if(!a.length)break;
  let e=yield* pick(p,ep?'Hadapi musuh tambahan (Halbarad)':'Hadapi musuh','Boleh menarik satu musuh tanpa melihat ancaman.',a.filter(x=>(x.i!==94&&x.i!==158)||a.length===1),true,x=>'Ambang '+encCost(x,p)+' · '+atk(x)+' serang');
  if(!e)break;
  yield* engage2(e,p,true)
 }
 }
 if(S.cfg.detail)yield* actions('Periksa ambang','Gunakan aksi sebelum musuh mendekat.');
 if(!skipEngagementChecks()){
 let again=true;while(again){again=false;
 for(let p of order()){
 if(!live(p))continue;
 let a=waiting().filter(e=>!has(e,269)&&encCost(e,p)<=seat(p).threat).sort((x,y)=>encCost(y,p)-encCost(x,p));
 if(!a.length)continue;
 let ties=a.filter(e=>encCost(e,p)===encCost(a[0],p));
 let e=ties.length>1?yield* pick(S.first,'Ambang sama','Pemain pertama memilih musuh yang menghadapi '+label(p)+'.',ties):a[0];
 yield* engage2(e,p);again=true
 }}
 }
 if(S.cfg.detail)yield* actions('Sesudah pertemuan','Gunakan aksi sebelum pembagian bayangan.')
}
function* attack2(e,list){
 let knights=[];
 for(let h of list)if(!noExhaustCombat(h))h.t=true;
 for(let h of list)if(h.i===280&&(yield* yn(h.ctrl,h.name,'Riddermark Knight mendapat +2 Serangan lalu dibuang setelah serangan ini?'))){modify(h,'x',2,280);knights.push(h)}
 for(let h of list)if(h.i===326&&(yield* yn(h.ctrl,h.name,'Beri 1 luka pada Beechbone untuk memberi luka sebesar total lukanya ke '+e.name+'?'))){yield* hurt2(h,1);if(S.team.includes(h)&&h.d>0){if(yield* hurt2(e,h.d))return}}
 for(let h of list)for(let a of h.a.filter(x=>x.i===133&&!x.t)){
 if(yield* yn(h.ctrl,'Valor','Sembuhkan 1 luka pada '+h.name+' dan berikan 1 luka kepada '+e.name+'?')){
 a.t=true;heal2(h,1);if(yield* hurt2(e,1))return
 }}
 if(S.cfg.detail)yield* actions('Penyerang dipilih','Kalian dapat memperkuat serangan.');
 if(!enemies().includes(e)&&!(e.i===166&&S.stage.includes(e)))return;
 let attackers=list.filter(h=>S.team.includes(h)),power=sum(attackers,h=>atk(h,e)),effDef=attackers.length===1&&attackers[0].i===225?0:def(e);
 if(S.cfg.detail)yield* actions('Kekuatan serangan',power+' serangan telah dihitung. Gunakan aksi sebelum luka.');
 if(!enemies().includes(e)&&!(e.i===166&&S.stage.includes(e)))return;
 let n=Math.max(0,power-effDef),excess=Math.max(0,n-life(e));
 tell(attackers.map(c=>c.name).join(' + ')+' → '+e.name+' · '+power+' serangan − '+effDef+' pertahanan = '+n+' luka.',e.i);
 clash(attackers,e,power,effDef);
 S.inCombatAttack=true;let killed=yield* hurt2(e,n);S.inCombatAttack=false;
 if(attackers.length===1&&excess>0&&e.type==='Enemy'){
  let h0=attackers[0],ff=h0.a.find(a=>a.i===287&&!a.t),othersF=foes(h0.ctrl).filter(x=>x!==e&&!x.unique);
  if(ff&&othersF.length&&(yield* yn(h0.ctrl,ff.name,'Lelahkan Firefoot untuk meneruskan '+excess+' luka ke musuh non-unik lain?'))){let t=yield* pick(h0.ctrl,ff.name,'Pilih sasaran.',othersF);if(t){ff.t=true;yield* hurt2(t,excess)}}
 }
 if(killed){
  for(let h of attackers.filter(h=>S.team.includes(h))){
   if(h.i===4&&(yield* yn(h.ctrl,h.name,'Tambah 2 kemajuan setelah mengalahkan musuh?')))yield* progress2(2);
   for(let a of h.a.filter(by(53)))if(yield* yn(h.ctrl,a.name,'Tambah 1 kemajuan setelah mengalahkan musuh?'))yield* progress2(1);
   for(let a of h.a.filter(x=>x.i===300&&!x.t))if(yield* yn(h.ctrl,a.name,'Lelahkan Rohan Warhorse untuk menyiapkan '+h.name+'?')){a.t=true;h.t=false}
 if(h.i===304&&enemies().some(x=>x.ctrl!==h.ctrl)&&(yield* yn(h.ctrl,h.name,'Tarik 1 musuh yang belum terlibat denganmu?'))){let f=yield* pick(h.ctrl,h.name,'Pilih musuh.',enemies().filter(x=>x.ctrl!==h.ctrl),true);if(f)yield* engage2(f,h.ctrl)}
 if((e.hit_points||0)>=5)for(let sn of h.a.filter(x=>x.i===317&&!x.t))if(yield* yn(h.ctrl,sn.name,'Lelahkan Sword of Númenor untuk +1 bekal?')){sn.t=true;giveRes2(h,1)}
  }
  for(let h of attackers.filter(x=>x.type==='Hero'&&x.a.some(a=>trait(a,'Weapon')&&!a.t))){
   if(seat(h.ctrl).deck.length&&S.loc?.i!==86&&(yield* response2(265,'Foe-hammer: lelahkan Weapon pada '+h.name+' untuk menarik 3 kartu?',[h.ctrl]))){
    let w=yield* pick(h.ctrl,'Foe-hammer','Pilih Weapon.',h.a.filter(a=>trait(a,'Weapon')&&!a.t));if(w){w.t=true;draw2(h.ctrl,3)}break
   }
  }
 }
 for(let kn of knights)if(S.team.includes(kn))yield* leave2(kn,'discard');
 if(S.cfg.detail)yield* actions('Sesudah serangan','Gunakan aksi setelah menghitung luka.');
}
function* attackTurn(p){
 while(live(p)){
 let a=legalTargets(p).filter(e=>!(e.hitBy||[]).includes(p));
 let e=yield* pick(p,'Pilih musuh','Satu serangan biasa per pemain per musuh. Ranged dapat menyerang musuh rekan.',a,true,x=>x.i===166?'Cracked Pillar · Luka '+x.d+'/4 · '+def(x)+' pertahanan':(who(x)||'Area ancaman')+' · '+def(x)+' pertahanan · '+life(x)+' nyawa');if(!e)return;
 let list=yield* selectMany(p,'Pilih penyerang',fighters(p,e),'Konfirmasi',s=>e.name+' · '+sum(s,h=>atk(h,e))+' serangan melawan '+def(e)+' pertahanan. Tanpa pilihan untuk kembali.',e);
 if(!list.length)continue;
 if(S.fight.includes(e)||e.i===166)for(let j of others(p)){
 let b=free(j).filter(h=>ranged(h)&&!blocked(h));
 if(b.length)list.push(...yield* selectMany(j,'Bantu dengan Ranged',b,'Konfirmasi bantuan',s=>label(p)+' menyerang '+e.name+' · '+sum([...list,...s],h=>atk(h,e))+' serangan bersama. Kosongkan untuk lewat.',e))
 }
 (e.hitBy??=[]).push(p);yield* attack2(e,list)
 }
}
function* shadow2(p,e,defs,s,ctx){
 let i=s.i,t=s.name,u=!defs.some(h=>S.team.includes(h)),a,k;
 cue('shadow',s);tell('Bayangan '+e.name+' · '+t+' · '+(s.shadow_summary||'Tanpa efek.'),i);
 if(!s.shadow_summary)return;
 if(!cancelBlocked()&&(yield* response2(62,'Batalkan bayangan '+t+'?')))return;
 switch(i){
 case 73:yield* exhaust2(p,u?2:1,t);break;
 case 74:yield* splash2(mine(p),u?2:1);break;
 case 75:threat2(p,u?8:4,t);break;
 case 80:ctx.extra+=u?3:1;break;
 case 83:case 87:case 110:case 154:
 a=((i===83||i===154)&&!u?defs.flatMap(h=>h.a):mine(p,gear()).filter(x=>![79,156,167,178,181].includes(x.i))).filter(x=>!permanent(x));
 if(u&&i!==87){for(let x of a)yield* detach2(x)}
 else if(a.length)yield* detach2(yield* pick(p,t,'Pilih perlengkapan yang dibuang.',a));break;
 case 88:ctx.extra++;if(u)threat2(p,3,t);break;
 case 92:pull(e.sh,s);ctx.wolves.push(s);break;
 case 96:ctx.extra+=u?2:1;break;
 case 97:ctx.ignore=true;break;
 case 100:S.progress=Math.max(0,S.progress-(u?3:1));break;
 case 101:for(let j of order())yield* deal2(e,p);break;
 case 104:ctx.extra+=seat(p).threat>=35?2:1;break;
 case 106:k=yield* pick(p,t,'Kembalikan satu sekutu lelah ke tangan pemiliknya.',mine(p,allies()).filter(h=>h.t));if(k)yield* leave2(k,'hand');else threat2(p,3,t);break;
 case 111:threat2(p,foes(p).length,t);break;
 case 112:pull(e.sh,s);seat(S.first).iron.push(s);break;
 case 135:pull(e.sh,s);yield* engage2(s,p);break;
 case 136:mine(p).filter(h=>h.d).forEach(h=>h.t=true);break;
 case 146:{let pool=free(p).length?free(p):mine(p),ch=yield* pick(p,t,'Lelahkan 1 karakter'+(u?' dan beri 2 luka':'')+'.',pool);if(ch){ch.t=true;if(u)yield* hurt2(ch,2)}break}
 case 147:{let ch=yield* pick(p,t,'Berikan 1 luka pada karakter lelahmu.',mine(p,tired()));if(ch)yield* hurt2(ch,1);break}
 case 155:ctx.extra++;ctx.returnAfter=true;break;
 case 157:ctx.extra+=2;break;
 case 159:ctx.extraAttack=true;break;
 case 162:ctx.extra+=foes(p).filter(x=>trait(x,'Goblin')).length;break;
 case 163:if(u&&mine(p,allies()).length){let al=yield* pick(p,t,'Tanpa pembela: buang 1 sekutumu.',mine(p,allies()));if(al)yield* leave2(al,'discard')}break;
 case 164:{let ch=yield* pick(p,t,'Berikan 1 luka pada 1 karaktermu.',mine(p));if(ch)yield* hurt2(ch,1);break}
 case 169:ctx.returnOnKill=true;break;
 case 170:ctx.extra+=trait(e,'Goblin')?3:1;break;
 case 171:e.b.noCombatDmg=true;break;
 case 173:ctx.threatPerDmg=true;break;
 case 177:{let liveD=defs.filter(h=>S.team.includes(h));if(liveD.length){let ch=liveD.length===1?liveD[0]:yield* pick(p,t,'Berikan 1 luka pada pembela.',liveD);if(ch)yield* hurt2(ch,1)}break}
 case 179:{pull(e.sh,s);S.stage.push(s);cue('reveal',s);tell('Bayangan · Stalking Goblin masuk area ancaman!',179);break}
 }
 if(e.i===109&&live(p))yield* leave2(yield* pick(p,e.name,'Buang 1 karakter yang kamu kendalikan.',mine(p)),'discard')
}
function* deal2(e,p){
 let s=deal(e);if(!s)return;
 for(let a of mine(p,gear()).filter(a=>a.i===34&&!a.t)){
 if(yield* yn(p,a.name,'Lelahkan untuk melihat bayangan '+e.name+'?')){
 a.t=true;yield* ask(p,s.name,s.shadow_summary||'Tidak ada efek bayangan.',[skip('Selesai')]);break
 }}
}
function* defend(p,e,wolf=false,stageAtk=false){
 if(!live(p)||(wolf?S.wolf!==e:(!stageAtk&&!foes(p).includes(e)))||has(e,32)||e.b.feint===p)return;
 if(e.i===169&&caveTorch()&&!caveTorch().t&&(yield* yn(caveTorch().ctrl,e.name,'Lelahkan Cave Torch untuk membatalkan serangan Cavern Warg dan mengembalikannya ke area ancaman?','Batalkan serangan'))){
 yield* exhaustCaveTorch2(caveTorch());pull(S.fight,e);e.ctrl=null;S.stage.push(e);tell('Serangan Cavern Warg dibatalkan oleh Cave Torch.',169);return
 }
 let ctx={extra:0,wolves:[],returnAfter:false,returnOnKill:false,threatPerDmg:false,extraAttack:false},defs=[],valid=()=>live(p)&&(wolf?S.wolf===e:active().includes(e))&&!has(e,32);
 if(e.i===82)yield* deal2(e,p);
 if(e.i===95)threat2(p,1,e.name);
 if(S.cfg.detail&&valid())yield* actions('Musuh menyerang',e.name+' menyerang '+label(p)+'. Gunakan aksi sebelum memilih pembela.');
 if(!valid())return;
 let a=mine(p).filter(h=>!blocked(h));
 if(a.length&&seat(p).together&&!wolf)defs=yield* selectMany(p,'Bertahan bersama',a,'Konfirmasi',ls=>e.name+' · '+atk(e)+' serangan melawan '+sum(ls,def)+' pertahanan.');
 else if(a.length){
 let h=yield* pick(p,'Bertahan',e.name+' · '+atk(e)+' serangan. Lewati untuk meminta Sentinel jika tersedia.',a,true,h=>def(h)+' pertahanan · '+life(h)+' nyawa');if(h)defs.push(h)
 }
 if(!defs.length)for(let j of others(p)){
 let h=yield* pick(j,'Bantu dengan Sentinel',e.name+' menyerang '+label(p)+'. Pilih pembela atau teruskan.',free(j).filter(h=>sentinel(h)&&!blocked(h)),true,x=>def(x)+' pertahanan · '+life(x)+' nyawa');if(h){defs.push(h);break}
 }
 for(let h of defs)if(!noExhaustCombat(h))h.t=true;
 if(defs.length)cue('guard',defs[0]);
 for(let dHero of defs.filter(x=>x.type==='Hero'))for(let doriH of heroes().filter(x=>x.i===305&&x!==dHero&&!x.t))if(yield* yn(doriH.ctrl,doriH.name,'Lelahkan Dori untuk +'+def(doriH)+' Pertahanan ke '+dHero.name+'?')){doriH.t=true;modify(dHero,'f',def(doriH),305)}
 for(let dw of defs.filter(x=>x.i===327))if(yield* yn(dw.ctrl,dw.name,'Beri 1 luka pada Derndingle Warrior untuk +3 Pertahanan?')){yield* hurt2(dw,1);if(S.team.includes(dw))modify(dw,'f',3,327)}
 for(let h of defs){
 tell(h.name+' membela '+label(p)+' dari '+e.name+'.');
 if(h.i===43&&(yield* yn(h.ctrl,h.name,'Berikan 1 luka pada penyerang?'))&&(yield* hurt2(e,1)))return;
 while(valid()&&(yield* response2(51,'Berikan 2 luka pada '+e.name+'?')))if(yield* hurt2(e,2))return
 }
 if(S.cfg.detail)yield* actions('Sebelum bayangan','Gunakan aksi untuk membantu pembela.');
 let seen=new Set();
 while(valid()&&e.sh.some(x=>!seen.has(x))){let s=e.sh.find(x=>!seen.has(x));seen.add(s);yield* shadow2(p,e,defs,s,ctx)}
 let noEffect=e.sh.some(x=>!x.shadow_summary);
 if(!valid())return;
 let guards=()=>defs.filter(h=>S.team.includes(h)),power=()=>atk(e)+ctx.extra,armor=()=>ctx.ignore?0:sum(guards(),def),hits=()=>Math.max(0,power()-armor());
 if(S.cfg.detail)yield* actions('Serangan musuh',()=>e.name+' · '+power()+' − '+armor()+' = '+hits()+' luka.');
 if(!valid())return;
 let n=hits(),g=guards();tell(e.name+' · '+power()+' serangan − '+armor()+' pertahanan = '+n+' luka.',e.i);
 let h=!n?null:g.length===1?g[0]:yield* pick(p,'Penerima luka',e.name+' · '+n+' luka. '+(!g.length?'Tanpa pembela, semua luka harus diterima satu pahlawan.':''),g.length?g:ownH(p));
 clash([e],h||g[0],power(),armor(),g);
 let killedChar=false;
 if(h){let excess=n-life(h);killedChar=yield* hurt2(h,n,e.i===93);if(e.i===93&&excess>0)threat2(p,excess,e.name);if(e.i===168&&excess>0){S.progress=Math.max(0,S.progress-excess);tell('Great Cave-troll mengurangi '+excess+' kemajuan misi dari kelebihan luka!',168)}if(ctx.threatPerDmg&&n>0)threat2(p,n,'Collapsed Mine')}
 if(S.cfg.detail)yield* actions('Sesudah luka','Gunakan aksi sebelum serangan musuh berakhir.');
 if(valid()){
 if(e.i===81)e.r++;
 if((e.i===96&&noEffect||ctx.returnAfter||(ctx.returnOnKill&&killedChar))&&S.fight.includes(e)){pull(S.fight,e);e.ctrl=null;S.stage.push(e)}
 if(e.i===100)S.progress=Math.max(0,S.progress-1);
 for(let f of g.filter(x=>x.i===296&&!x.b.fastred))if(S.fight.includes(e)&&(yield* yn(f.ctrl,'Fastred','Kembalikan '+e.name+' ke area ancaman untuk menurunkan ancaman 2?'))){f.b.fastred=true;pull(S.fight,e);e.ctrl=null;S.stage.push(e);threat2(f.ctrl,-2,'Fastred')}
 if(e.i===165&&S.fight.includes(e)){
 let x=stageNum();
 let dropProg=S.progress>=x&&(yield* ask(p,e.name,'Kurangi '+x+' kemajuan misi atau kembalikan Goblin Chieftain ke area ancaman?',[choose('Kurangi '+x+' kemajuan',true),choose('Kembalikan ke area ancaman',false)]));
 if(dropProg){S.progress=Math.max(0,S.progress-x);tell(e.name+' mengurangi '+x+' kemajuan misi.',165)}
 else{pull(S.fight,e);e.ctrl=null;S.stage.push(e);tell(e.name+' kembali ke area ancaman.',165)}
 }
 }
 if(ctx.extraAttack&&live(p)&&foes(p).includes(e)&&!has(e,32)){
 clearShadows(e);yield* deal2(e,p);tell('Goblin Runners memicu serangan tambahan dari '+e.name+'!',159);yield* defend(p,e)
 }
 for(let w of ctx.wolves){
 if(live(p)){let prev=S.wolf;S.wolf=w;w.ctrl=p;yield* deal2(w,p);yield* defend(p,w,true);clearShadows(w);w.ctrl=null;S.wolf=prev}
 if(!S.ed.includes(w)){if(S.inCombat)(S.riders??=[]).push(w);else{clean(w);S.enc.unshift(w)}}
 }
}
function* combat2(){
 S.inCombat=true;S.riders=[];
 try{
 let oathPlayers=[];
 for(let p of order())if(mine(p).some(x=>x.unique&&trait(x,'Rohan'))&&mine(p).some(x=>x.unique&&trait(x,'Gondor'))&&(yield* response2(293,'Oath of Eorl: serang musuh lebih dulu sebelum musuh menyerang?',[p]))){oathPlayers.push(p);yield* attackTurn(p)}
 for(let p of order())for(let e of foes(p).sort((a,b)=>encCost(b)-encCost(a)))yield* deal2(e,p);
 yield* actions('Sebelum serangan','Gunakan aksi pertempuran, misalnya Feint untuk melindungi rekan.');
 for(let p of order())while(live(p)){
 let a=foes(p).filter(e=>!e.done&&!e.noAttackRound&&!has(e,32)&&e.b.feint!==p);if(!a.length)break;
 let e=a.length===1?a[0]:yield* pick(p,'Urutan serangan','Pilih penyerang berikutnya.',a);
 e.done=true;yield* defend(p,e)
 }
 yield* actions('Serangan balasan','Siapkan penyerang atau kuatkan rekan sebelum menyerang.');
 for(let p of order())if(live(p)&&!oathPlayers.includes(p))yield* attackTurn(p);
 if(S.q===394)for(let th of [...S.stage.filter(x=>x.i===515||x.i===407)])for(let p of order()){deal(th);yield* defend(p,th,false,true);clearShadows(th)}
 for(let e of S.stage.filter(x=>x.i===94||x.i===158))for(let p of order())yield* hurt2(yield* pick(p,e.name,'Berikan 1 luka pada karaktermu.',mine(p)),1);
 for(let h of heroes())if(h.t&&has(h,178)){tell('Watchful Eyes (Wajib) · '+h.name+' lelah di akhir pertempuran → buka 1 pertemuan!',178);yield* reveal2()}
 if(S.q!==393)for(let e of enemies())clearShadows(e);
 else{let th=S.stage.find(by(515));if(th&&th.sh.length>=3)flipThaurdirBoard()}
 for(let w of S.riders.splice(0))if(!S.ed.includes(w)){clean(w);S.enc.unshift(w);tell('Wolf Rider kembali ke atas dek pertemuan setelah pertempuran.',92)}
 }finally{delete S.inCombat;delete S.riders}
}


function* flipDayNight2(){
 S.isNight=!S.isNight;
 let cur=S.stage.find(x=>x.i===402||x.i===403);
 if(cur)S.stage[S.stage.indexOf(cur)]=card(S.isNight?403:402);
 tell(S.isNight?'Malam tiba (Nightfall)!':'Fajar menyingsing (Daybreak)!');
 if(!S.isNight){
  for(let e of [...S.fight]){pull(S.fight,e);e.ctrl=null;S.stage.push(e)}
  if(S.q===383)for(let p of order())draw2(p,1);
  if(S.q===384)S.progress=0;
 }else{
  if(S.q===382)for(let p of order())threat2(p,1,'Across the Wastes');
  if(S.q===383){let cnt=order().length>=3?2:1;for(let m=0;m<cnt;m++){let al=allies().find(x=>x.type==='Ally');if(al)yield* leave2(al,'discard')}}
  yield* reveal2();
 }
}
function* refresh2(){
 let trackers=S.team.filter(by(229)).length;
 for(let h of [...S.team])if(h.t){
 if(has(h,496))continue;
 let n=webCount(h)*2;
 if(n&&(h.r<n||!(yield* yn(h.ctrl,'Caught in a Web','Bayar '+n+' bekal '+h.name+' agar siap kembali?','Bayar'))))continue;
 h.r-=n;h.t=false;
 if(h.i===359){let ent=S.team.find(x=>trait(x,'Ent')&&x.d>0);if(ent)heal2(ent,1)}
 if(trackers&&trait(h,'Silvan')&&h.d>0)heal2(h,trackers)
 }
 gear().forEach(a=>a.t=false);
 for(let p of order()){threat2(p,1,'Pemulihan');if(S.loc?.i===103)threat2(p,1,'Gladden Fields');if(S.q===377)threat2(p,S.stage.filter(x=>x.type==='Enemy').length,'Stop the War Party');if(S.stage.some(by(451)))threat2(p,2,'Search the Ruins');if(S.q===380&&seat(p).deck.length)yield* millCard2(p,seat(p).deck.shift())}
 for(let tc of [...field().filter(x=>(x.time||0)>0)]){
  tc.time--;
  if(tc.time===0){
   if(tc.i===416)win(false,'Waktu Rescue Iârion habis! Iârion gagal diselamatkan.');
   if(tc.i===424){for(let p of order())if(ownH(p).length)yield* hurt2(ownH(p)[0],4);tc.time=4}
   if(tc.i===428){for(let p of order())for(let m=0;m<5&&seat(p).deck.length;m++)yield* millCard2(p,seat(p).deck.shift());tc.time=1}
   if(tc.i===483){tc.captured=[];pull(S.stage,tc)}
  }
 }
 if(S.q===391&&(S.questTime||0)>0){S.questTime--;if(S.questTime===0)yield* advanceRhudaur2()}
 if(S.sc===8)yield* flipDayNight2();
 if(S.q===393&&S.stage.some(by(407)))flipThaurdirBoard();
 if(S.q===394&&S.stage.some(by(515)))flipThaurdirBoard();
 S.roundEngDelta=0;S.furiousDefDrop=false;S.forbiddenUsed=false;S.decipherRound=0;S.weatherSurgedRound=false;S.undeadSurgedRound=false;
 changeFirst(next(S.first));tell(label(S.first)+' menjadi pemain pertama.');
 if(S.cfg.detail)yield* actions('Pemulihan','Gunakan aksi sebelum ronde selesai.');
 for(let h of [...S.team]){
 if(h.i===72||h.musterTemp)yield* leave2(h,'discard');
 if(h.cardolanTemp)yield* leave2(h,'shuffle');
 if(has(h,116))threat2(h.ctrl,2,'Dungeon Torch');
 if(has(h,117))yield* hurt2(h,1);
 if(has(h,181))threat2(h.ctrl,2,'Guilty Conscience')
 }
 for(let p of order())if(ownH(p).some(by(308))){let sp=seat(p);while(sp.hand.length)toss(sp.hand.pop())}
 for(let c of [...active(),...gear()])Object.assign(c,{used:false,done:false,rush:0,support:0,roundW:0,roundX:0,roundF:0,noExhaustQuest:false,noAttackRound:false,hitBy:[]});
 S.players.forEach(s=>{s.eowyn=false;s.engagedThisRound=false});S.allyPlayed=false;S.support=false;S.qProgRound=0;S.noQuestThreat=false;S.skipQuestRound=false;
 cue('refresh');
 if(S.cfg.lesson8&&S.round===1)yield* ask(S.first,"Ronde pertama selesai","Semua karakter siap kembali. Ancaman tiap pemain naik 1 dan bendera berpindah ke Pemain 2.",[skip("Lanjut bermain bebas")],{mode:"graduated"});
 S.round++
}
function* opening(config){
 for(let p of order()){
 let s=seat(p);
 if(yield* ask(p,'Tangan awal','Periksa enam kartu. Kamu boleh menukar semuanya sekali.',[skip('Simpan tangan'),choose('Tukar semua kartu',true)],{mode:'hand'})){
 s.deck.push(...s.hand.splice(0));shuffle(s.deck);s.hand=s.deck.splice(0,6);
 yield* ask(p,'Tangan pengganti','Enam kartu ini wajib disimpan.',[skip('Siap bermain')],{mode:'hand'})
 }}
 const {camp,sc}=config;
 if(!sc){for(let i of [87,90])S.stage.push(pull(S.enc,S.enc.find(by(i))));shuffle(S.enc)}
 if(camp){
 if(sc<=2||((camp.reward||camp.legacy)&&!camp.mendorLost)){let m=piece(131,S.first);S.team.push(m)}
 for(let [i,id] of camp.items||[]){let h=heroes().find(by(id));if(h){let a=card(i);if(camp.usedBoons?.includes(i))a.campUsed=true;yield* attach2(h,a)}}
 if(sc===2)yield* attach2(yield* pick(S.first,'Appointed by Fate','Pilih satu pahlawan untuk menerima bekal tambahan.',heroes()),card(134));
 if(sc===3){
 let pool=[182,183,184,185].filter(id=>!gear().some(by(id)));
 for(let p of order()){
 if(!pool.length)break;
 let bCard=yield* pick(p,'Adaptation Boon','Kampanye The Oath: pilih 1 Adaptation Boon permanen.',pool.map(card));
 if(bCard){pull(pool,bCard.i);let h=yield* pick(p,'Pasang '+bCard.name,'Pilih pahlawanmu penerima '+bCard.name+'.',ownH(p));if(h)yield* attach2(h,bCard)}
 }
 if(!S.enc.some(by(179))){S.enc.push(card(179));shuffle(S.enc);tell('Beban Stalking Goblin dikocok ke dek pertemuan.',179)}
 }
 if(sc===4){
 for(let p of order())seat(p).hand.push(piece(186,p));
 if(!S.enc.some(by(180))){S.enc.push(card(180));shuffle(S.enc);tell('Beban Shiny Distraction dikocok ke dek pertemuan.',180)}
 }
 }
 if(sc===1){
 for(let p of order())if(live(p))yield* reveal2();
 if(!enemies().some(by(93))){let c=S.enc.find(by(93));if(c){S.stage.push(pull(S.enc,c));shuffle(S.enc)}}
 }
 if(sc===2){
 for(let i of [115,116,117]){let o=card(i);S.stage.push(o);yield* reveal2(o)}
 let a=heroes();if(!a.length)win(false,'Tidak ada pahlawan yang tersisa.');S.prison=pull(S.team,a.find(by(camp?.prison))||a[Math.floor(rand()*a.length)]);tell(S.prison.name+' menjadi tawanan.',125);
 if(camp&&S.team.some(by(131)))S.mendor=pull(S.team,S.team.find(by(131)))
 }
 if(sc===4){
 let ct=takeAside(167);
 let h=yield* pick(S.first,'Cave Torch','Pasang Cave Torch (Restricted) pada salah satu pahlawan pemain pertama.',ownH(S.first));
 if(h)yield* attach2(h,ct);
 let chosenIds=[];
 for(let p of order()){
 let loc=yield* searchEnc2(p,x=>x.type==='Location'&&!chosenIds.includes(x.i),'The Dark of Nibin-Dûm','Pilih 1 lokasi berbeda dari dek pertemuan ke area ancaman.',false);
 if(loc){chosenIds.push(loc.i);S.stage.push(loc);cue('reveal',loc);tell(loc.name+' diletakkan di area ancaman.',loc.i)}
 }
 }
 if(sc>=5&&camp){
  if([5,7].includes(sc)){let ia=S.team.find(by(398));if(ia)ia.a.push(card(540))}
  if([5,6,7].includes(sc)){let pti=card(541);pti.d=camp.innocentDmg||0;S.stage.push(pti)}
  if(sc>=8&&(camp.innocentDmg||0)>0){let arv=card(542);arv.d=camp.innocentDmg;S.stage.push(arv)}
  if(sc===6){S.enc.push(card(544));shuffle(S.enc)}
  if([8,10,11].includes(sc)&&camp.amarthiulCourage){let am=S.team.find(by(399));if(am)am.a.push(card(551))}
  if(sc===8){for(let p of order())seat(p).hand.push(piece(556,p));S.enc.push(card(557));shuffle(S.enc)}
  if(sc===12){let pool=[573,574,575,576].filter(id=>!(camp.boons||[]).includes(id));for(let p of order()){if(!pool.length)break;let b=yield* pick(p,'Bantuan Rivendell','Pilih 1 Boon dari Elrond.',pool.map(id=>piece(id,p)));if(b){pull(pool,b.i);seat(p).hand.push(b);(S.gainedBoons??=[]).push(b.i)}}}
  if(sc===13)for(let [hid,dmg] of (camp.carnDumInjuries||[])){let h=heroes().find(by(hid));if(h&&dmg>0)h.d=Math.min(hp(h)-1,dmg)}
 }
 if(sc===7){for(let p of order()){let bs=S.enc.find(by(427));if(bs){pull(S.enc,bs);yield* engage2(bs,p)}yield* reveal2()}}
 if(sc===8)for(let p of order())yield* reveal2();
 if(sc===9){
  S.setAsidePermBoons=[];
  for(let p of order()){
   let s=seat(p);s.deck.push(...s.hand.splice(0));
   let keepH=yield* pick(p,'Escape from Mount Gram','Pilih 1 pahlawan awal yang sudah bebas. Pahlawan lain & dekmu masuk ke Tumpukan Tawanan!',ownH(p));
   let ohs=ownH(p).filter(h=>h!==keepH);
   for(let oh of ohs){for(let a of oh.a.splice(0))if(permanent(a))S.setAsidePermBoons.push([a.i,oh.i]);pull(S.team,oh)}
   s.threat=Math.max(0,(keepH?.threat_cost||9)+(camp?.penalty||0)+(camp?.personal?.[p]||0)-(camp?.threatReduction||0));
   s.captured=shuffle([...ohs,...s.deck.splice(0)]);
   for(let k=0;k<7&&s.captured.length;k++)S.questCaptured.push(s.captured.shift());
   let pc=S.enc.find(by(476));if(pc){pull(S.enc,pc);captureCardsTo(pc,3,p);S.stage.push(pc)}
  }
  S.q=386;S.progress=0;
  if(camp){let ltd=card(559);ltd.quest_points=4+4*order().length;for(let p of order())captureCardsTo(ltd,5,p);S.stage.push(ltd)}
 }
 if(sc===13)for(let p of order()){yield* reveal2();reanimate2(p,seat(p).deck.shift())}
 S.setting=false
}
function* game2(config){
 init2(config);
 try{
 yield* opening(config);
 for(;;){
 yield* phase2(0);
 for(let p of order())for(let h of ownH(p))if(!has(h,496))h.r+=1+count(h,134)+(h.i===302&&foes(p).length>=2?1:0);
 for(let p of order())draw2(p,1+(mine(p).some(by(191))&&mine(p).filter(x=>trait(x,'Dwarf')).length>=5?1:0)+(ownH(p).some(by(308))?3:0))
 if(S.cfg.detail)yield* actions('Bekal','Setiap pahlawan aktif mendapat bekal. Gunakan aksi sebelum persiapan.');
 yield* phase2(1);
 for(let p of order())if(live(p))yield* actions('Persiapan','Mainkan kartu berpendar atau gunakan kemampuan. Bekal tersisa dibawa ke ronde berikutnya.','Selesai persiapan',p,true);

 yield* phase2(2);yield* quest2();
 if(S.cfg.detail)yield* actions('Akhir misi','Semua pemain boleh menggunakan aksi sebelum perjalanan.');
 S.team.forEach(h=>h.q=false);yield* phase2(3);yield* travel2();
 yield* phase2(4);yield* encounter2();
 yield* phase2(5);yield* combat2();
 yield* phase2(6);yield* refresh2()
 }
 }catch(e){if(!S.end||e!==S.end)throw e}
}
function summary(){
 if(!S.end?.win||!S.cfg.camp)throw Error('Kampanye belum menang.');
 let c=structuredClone(S.cfg.camp),dead=S.players.flatMap(x=>x.dead.map(h=>h.i));
 c.log.push({sc:S.sc,round:S.round,dead,stage:S.q,threat:S.players.map(x=>x.threat),penalty:c.penalty,heroes:S.cfg.seats.map(x=>x.ids),points:S.players.reduce((n,s)=>n+s.threat+sum(s.dead,h=>h.threat_cost),0)+sum(heroes(),h=>h.d)+10*(S.round-1)-victory()});
 c.fallen.push(...dead);
 const liveIds=new Set(heroes().map(h=>h.i));
 const keptRetired=(c.items||[]).filter(([,i])=>!c.fallen.includes(i)&&!liveIds.has(i));
 const liveItems=heroes().flatMap(h=>h.a.filter(permanent).map(a=>[a.i,h.i]));
 c.items=S.sc>=1?[...keptRetired,...liveItems]:(c.items||[]).filter(([,i])=>!dead.includes(i));
 c.burdens=[...(c.burdens||[])];c.boons=[...(c.boons||[])];
 if(S.removedRanger)c.boons=c.boons.filter(id=>id!==187);
 c.usedBoons=[...new Set([...(c.usedBoons||[]),...heroes().flatMap(h=>h.a.filter(a=>a.campUsed).map(a=>a.i))])];
 if(!S.sc){c.support=true;c.burden=S.q===121?135:136}
 if(S.sc===1){
 let a=heroes().filter(h=>h.d===Math.max(...heroes().map(x=>x.d)));
 c.prison=a[Math.floor(((Math.imul(1664525,S.seed)+1013904223)>>>0)/4294967296*a.length)].i
 }
 if(S.sc===2)c.reward=S.team.some(by(131));
 if(S.sc===3){
 if(!c.burdens.includes(179))c.burdens.push(179);
 if(S.round>=6&&!c.burdens.includes(181))c.burdens.push(181);
 if(S.mendorRemoved||((c.reward||c.legacy)&&!c.mendorLost&&!S.team.some(by(131))))c.mendorLost=true
 }
 if(S.sc===4){
 c.completed=true;
 if(!c.burdens.includes(180))c.burdens.push(180);
 if(!S.removedNoTime&&!c.boons.includes(186))c.boons.push(186);
 if(Math.max(...S.players.map(s=>s.threat))<40&&!c.boons.includes(187)){c.boons.push(187);c.rangerReward=true}
 if(S.mendorRemoved||((c.reward||c.legacy)&&!c.mendorLost&&!S.team.some(by(131))))c.mendorLost=true
 }
 c.nextSc=S.sc+1;
 for(let gb of (S.gainedBoons||[]))if(!c.boons.includes(gb))c.boons.push(gb);
 if(S.sc===5||S.sc===6){let pti=S.stage.find(by(541));if(pti)c.innocentDmg=pti.d||0}
 if(S.sc===7){let pti=S.stage.find(by(541));if(pti)c.innocentDmg=pti.d||0;if(S.thaurdirBurden&&!c.burdens.includes(S.thaurdirBurden))c.burdens.push(S.thaurdirBurden);if(!S.victory.some(by(540))&&!c.boons.includes(540))c.boons.push(540);else c.amarthiulCourage=true}
 if(S.sc===8){if(!c.boons.includes(556))c.boons.push(556);if(S.fendDefeated)c.threatReduction=(c.threatReduction||0)+2;else if(!c.burdens.includes(557))c.burdens.push(557)}
 if(S.sc===11){for(let [clId,bkId] of [[404,569],[405,570],[406,571]])if(gear().some(by(clId))&&!c.boons.includes(bkId))c.boons.push(bkId);c.amarthiulUnlocked=true}
 if(S.sc===12){c.amarthiulUnlocked=true;c.carnDumInjuries=heroes().map(h=>[h.i,h.d])}
 if(S.sc===13)c.completed=true;
 return c
}
return {game:game2,seat,mine,ownH,foes,reason:reason2,order,label,summary,live,targets:targets2,
 test:{init2,opening,enter2,leave2,use2,ability2,attack2,attackTurn,defend,shadow2,encounter2,reveal2,travel2,advance,phase2,quest2,combat2,refresh2,threat2,abilities2,engage2,piece,attach2,draw2,actions,progress2,hurt2}}
})();
