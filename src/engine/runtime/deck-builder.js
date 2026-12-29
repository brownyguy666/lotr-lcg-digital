// @lotr/engine/runtime/deck-builder — Headless Deck Validation, Starter Presets & Auto-Deck Builder

'use strict';
const C=data.cards, scenarios=Object.keys(data.meta.encounter_decks);
const decks=['Leadership','Tactics','Spirit','Lore','Leadership & Spirit','Lore & Tactics'],
starterDecks=data.meta.starter_decks||[],
trios=[[0,1,2],[3,4,5],[6,7,8],[9,10,11],[0,1,6],[11,9,4]],
plans=[{72:3,13:2,12:3,17:2,16:2,15:3,14:2,58:2,59:2,57:3,26:2,24:3,25:3,64:3,67:2,65:2,60:2,20:3,19:3,71:3},
{72:3,31:3,29:3,27:3,28:3,30:3,43:3,42:3,38:3,39:3,46:3,48:3,49:3,32:2,33:3,56:3,53:3}],
phases=['Bekal','Persiapan','Misi','Perjalanan','Pertemuan','Pertempuran','Pemulihan'],
types={Hero:'Pahlawan',Ally:'Sekutu',Attachment:'Perlengkapan',Enemy:'Musuh',Location:'Lokasi',Event:'Peristiwa',Quest:'Misi','Player Side Quest':'Misi Sampingan','Encounter Side Quest':'Misi Sampingan',Treachery:'Muslihat',Objective:'Objektif','Objective-Ally':'Sekutu',Campaign:'Kampanye'},
START_QUEST=[118,122,125,139,142,377,378,380,382,385,388,391,393,395,605,626,645,664,689,714];
function packEnabled(pack){return !pack||typeof ExpansionPack==='undefined'||ExpansionPack.isEnabled(pack)}
function allHeroIds(){return C.flatMap((c,i)=>c.type==='Hero'&&c.sphere!=='Fellowship'&&packEnabled(c.pack)?[i]:[])}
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
const groupIds=ids=>[...new Set(ids.map(i=>decks.indexOf(C[i].sphere)).filter(g=>g>=0))].sort((a,b)=>a-b);
function validateHeroes(ids){
 if(!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3||ids.some(i=>!Number.isInteger(i)||C[i]?.type!=='Hero'||C[i]?.sphere==='Fellowship')||new Set(ids.map(i=>C[i].source?.name||C[i].name)).size!==3)throw Error('Pilih tiga pahlawan berbeda.');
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
const directMatch=(ids,i)=>C[i].sphere==='Neutral'||(C[i].sphere==='Fellowship'&&packEnabled('mec109'))||ids.some(h=>C[h].sphere===C[i].sphere)||(C[i].type==='Ally'&&ids.includes(245))||ids.includes(584);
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
  expStarter=p>=6&&list.length===deckList(p).length&&String([...list].sort())===String(deckList(p).sort()),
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
 }else if(list.length<50)throw Error('Dek harus memuat minimal 50 kartu.');
 for(let id of list){
 let c=C[id];
 if(!Number.isInteger(id)||c?.category!=='player'||c?.type==='Hero'||!(allowed.includes(c.sphere)||c.sphere==='Neutral'||(c.sphere==='Fellowship'&&packEnabled('mec109'))||(c.type==='Ally'&&ids.includes(245))||ids.includes(584)))throw Error('Kartu tidak cocok dengan bidang hero.');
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
 // 47 cards split by resource production plus three neutral cards (Gandalf Ally or Istari gear if Gandalf Hero is in party).
 let result=ids.includes(584)&&packEnabled('mec109')?[599,599,600]:[72,72,72],mix=groups.map(g=>ids.filter(i=>C[i].sphere===decks[g]).length);
 let mixTotal=Math.max(1,mix.reduce((a,b)=>a+b,0)),quotas=mix.map(n=>Math.floor(47*n/mixTotal));
 const leverage=g=>ids.reduce((v,h)=>v+(C[h].sphere===decks[g]?C[h].threat_cost:0),0);
 let rank=groups.map((g,j)=>j).sort((a,b)=>mix[b]-mix[a]||leverage(groups[b])-leverage(groups[a]));
 for(let i=0,missing=47-quotas.reduce((a,b)=>a+b,0);i<missing;i++)quotas[rank[i%rank.length]]++;
 let hasDwarf=ids.some(h=>C[h].traits.includes('Dwarf')),
  hasSilvan=ids.some(h=>C[h].traits.includes('Silvan')||C[h].traits.includes('Noldor')),
  hasNoldor=ids.some(h=>C[h].traits.includes('Noldor')),
  hasGondor=ids.some(h=>C[h].traits.includes('Gondor')),
  hasRohan=ids.some(h=>C[h].traits.includes('Rohan')),
  hasHobbit=ids.some(h=>C[h].traits.includes('Hobbit')),
  hasScout=ids.some(h=>C[h].traits.includes('Scout')||C[h].traits.includes('Dale'));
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
 if(i===231&&!ids.includes(219)||i===244&&!ids.includes(245)||i===824&&!ids.includes(247)&&!ids.includes(756)||i===826||i===827)continue;
 let v=8;
 if(hasDwarf&&(c.traits.includes('Dwarf')||c.pack==='mec103'))v+=6;
 if(hasSilvan&&(c.traits.includes('Silvan')||c.pack==='mec104'))v+=6;
 if(hasNoldor&&(c.traits.includes('Noldor')||[765,780,782,789,791,794,799,807,809].includes(i)))v+=6;
 if(hasGondor&&(c.traits.includes('Gondor')||c.pack==='mec105'||[764,768,770,779,781,792,806,808].includes(i)))v+=6;
 if(hasRohan&&(c.traits.includes('Rohan')||c.pack==='mec106'||c.traits.includes('Mount')))v+=6;
 if(hasHobbit&&(c.traits.includes('Hobbit')||c.traits.includes('Pipe')||c.pack==='mec109'))v+=7;
 if(hasScout&&(c.traits.includes('Scout')||[769,793,804,810,813,814].includes(i)))v+=5;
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
 return {...config,d:p>=0?p:(groupIds(ids)[0]??0),party:[...ids],list:[...config.list]}
 }
 const ids=heroSet(config);validateHeroes(ids);
 if(config.party){
 let style=config.build||'auto',p=presetFor(ids);
 if(style==='preset'&&p<0)style='auto';
 config={...config,d:p>=0?p:(groupIds(ids)[0]??0),party:[...ids],build:style,list:buildDeck(ids,config.sc,style)};
 verifyDeck(ids,config.list)
 }
 return config
}

