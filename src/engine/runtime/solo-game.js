// @lotr/engine/runtime/solo-game — Headless 1-Seat Rules Generator & Campaign Carryover
function* damage(c,n){
 if(!c||n<=0||!board().includes(c)&&!(c.i===92&&c===S.attacking))return false;
 if(c.type==='Enemy'&&toughnessOf(c)>0){
  n=Math.max(0,n-toughnessOf(c));
  if(n<=0){note(c.name+' menahan semua luka berkat Toughness '+toughnessOf(c)+'.');return false}
 }
 if(has(c,647)&&S.team.includes(c)){reduceRingLifeSolo(n,'An Evil Wound');return false}
 if(c.type==='Hero'&&S.team.includes(c)){
  let dori=S.team.find(x=>x.i===194&&!x.t);
  if(dori&&(yield* yes('Dori',c.name+' akan menerima '+n+' luka. Lelahkan Dori untuk menanggung semua luka tersebut?','Alihkan ke Dori'))){
   dori.t=true;note('Dori menanggung '+n+' luka menggantikan '+c.name+'!');return yield* damage(dori,n)
  }
 }
 if(S.team.includes(c)){
  for(let vgHost of S.team.filter(x=>x!==c&&has(x,785)&&life(x)>1))if(n>0&&(yield* yes('Vigilant Guard','Alihkan 1 luka dari '+c.name+' ke '+vgHost.name+'?','Alihkan 1 luka'))){n--;yield* damage(vgHost,1)}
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
 if(c.i===668&&c.d>=6&&S.capturedRingBearer){
  let rb=S.capturedRingBearer;S.capturedRingBearer=null;S.ringSetAside=false;rb.t=true;rb.d=1;S.team.push(rb);
  note('Tentakel Watcher in the Water tertebas! '+rb.name+' berhasil diselamatkan!')
 }
 if(c.type==='Hero'&&S.team.includes(c)&&life(c)>0){
  let gw=S.stage.find(by(712));if(gw){pull(S.stage,gw);yield* attach(c,gw)}
 }
 if(c.i===588&&S.team.includes(c)&&life(c)>0&&c.t){untap(c);note('Boromir (Respons) · Siap kembali setelah menerima luka!')}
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
   if(S.q===690){S.moriaKills=(S.moriaKills||0)+1;note('Drums in the Deep · Musuh dikalahkan: '+S.moriaKills+'/3.')}
   if(S.q===628&&!enemies().some(x=>trait(x,'Nazgûl')))finish(true,'Seluruh Nazgûl dipukul mundur dari Weathertop!');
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
 let c=l||S.loc;
 if(noStageProg(c)){note('Kemajuan belum dapat ditaruh pada '+c.name+'.');if(l)return}
 else{
  let goalL=locGoal(c),sdCap=has(c,680)?Math.max(0,3-(c.locProgRound||0)):999,k=Math.min(n,goalL-c.p,sdCap);
  if(k>0){
   c.p+=k;c.locProgRound=(c.locProgRound||0)+k;n-=k;fx('gold',c,k);note(c.name+' +'+k+' kemajuan.');
   if(c.i===651)reduceRingLifeSolo(1,'Ettenmoors');
   if(c.p>=goalL){note(c.name+' selesai dijelajahi.');yield* removeField(c)}
  }else if(has(c,680))n=0;
  if(l)return
 }
 }
 if(n&&!l&&S.stage.some(by(701))){
  while(n>0&&S.stage.some(by(701))){
   let mm=S.stage.find(by(701)),rem=locGoal(mm)-mm.p,tk=Math.min(n,rem);
   mm.p+=tk;n-=tk;note(mm.name+' +'+tk+' kemajuan (wajib sebelum misi).');
   if(mm.p>=locGoal(mm))yield* removeField(mm);
  }
  if(!n)return
 }
 if(n&&S.q>=716&&S.q<=719&&!gear().some(by(721))){
  for(let m=0;m<n;m++){
   if(!S.enc.length){
    if(S.aside.some(by(721))||S.ed.some(by(721))){
     let fc=S.aside.find(by(721))?takeAside(721):pull(S.ed,S.ed.find(by(721)));
     yield* triggerFrodosChoiceSolo(fc);return
    }
    break;
   }
   let dc=S.enc.shift();
   if(dc.i===721){yield* triggerFrodosChoiceSolo(dc);return}
   S.ed.push(dc);
  }
  if(!S.enc.length&&(S.aside.some(by(721))||S.ed.some(by(721)))){
   let fc=S.aside.find(by(721))?takeAside(721):pull(S.ed,S.ed.find(by(721)));
   yield* triggerFrodosChoiceSolo(fc);
  }
  return
 }
 if(n&&S.q===691){
  let cap=Math.max(0,5-(S.qProgRound||0));
  if(n>cap)n=cap;
  if(!n)return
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
 if(n&&![120,124,144,378,385,391,396,607,628,664,667,715,716,717,718,719].includes(S.q)){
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
 if(S.q===628&&!enemies().some(x=>trait(x,'Nazgûl')))finish(true,'Seluruh Nazgûl dipukul mundur dari Weathertop!');
 if(S.progress<goal()||q===120||q===144||[378,385,391,396,397,607,628,664,667,715,716,717,718,719].includes(q)||q===124&&enemies().length||q===122&&enemies().some(by(93))||q===121&&enemies().some(by(75))||q===125&&!held()||q===126&&(held()<3||S.prison)||q===127&&enemies().some(by(109))||q===140&&!S.victory.some(by(152))||q===141&&enemies().some(by(157))||q===145&&enemies().some(by(165))||q===377&&(enemies().some(by(409))||!S.team.some(by(398)))||q===379&&locations().some(by(418))||q===381&&enemies().some(e=>e.i===425&&life(e)>0)||q===384&&enemies().some(by(460))||q===387&&locations().some(by(472))||q===392&&enemies().some(e=>e.i===501&&life(e)>0)||q===394&&enemies().some(e=>e.i===515||e.i===407)||q===605&&!S.victory.some(by(608))||q===626&&locations().some(by(629))||q===627&&locations().some(by(632))||q===645&&!S.victory.some(by(648))||q===690&&(locations().some(by(700))||(S.moriaKills||0)<3)||q===691&&locations().some(by(699))||q===714&&locations().some(by(728))||q===720&&locations().some(by(726)))return;
 note(C[q].name+' selesai.');
 if([121,124,127,141,145,377,379,381,384,387,390,392,646,691,720].includes(q))finish(true,'Kalian menuntaskan '+scenarios[S.sc]+'!');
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
 // MEC109 Quest Stage Transitions
 if(S.q===606){
  let br=S.enc.concat(S.ed).find(by(616));if(br){pull(S.enc,br);pull(S.ed,br);shuffle(S.enc);S.stage.push(br);note('Black Rider mengejar di A Shortcut to Mushrooms!')}
 }
 if(S.q===607){
  S.stage.push(takeAside(612));
  let br=S.enc.concat(S.ed).find(by(616));if(br){pull(S.enc,br);pull(S.ed,br);shuffle(S.enc);S.stage.push(br)}
  note('Bucklebury Ferry terlihat di seberang sungai! Seberangi feri untuk menang!')
 }
 if(S.q===627){
  S.stage.push(takeAside(632));S.progress+=1;note('Midgewater masuk area ancaman! +1 kemajuan awal.')
 }
 if(S.q===628){
  S.stage.push(takeAside(630),takeAside(744));
  for(let nz of [...S.enc.filter(x=>x.type==='Enemy'&&trait(x,'Nazgûl')),...S.ed.filter(x=>x.type==='Enemy'&&trait(x,'Nazgûl'))]){pull(S.enc,nz);pull(S.ed,nz);S.stage.push(nz)}
  if(!enemies().some(x=>trait(x,'Nazgûl')&&x.i!==744)&&S.aside.some(by(745)))S.stage.push(takeAside(745));
  shuffle(S.enc);note('Serangan di Weathertop! The Witch-king dan para Nazgûl mengepung bukit!')
 }
 if(S.q===646){
  S.stage.push(takeAside(649),takeAside(744));note('Ford of Bruinen & The Witch-king memasuki area ancaman!')
 }
 if(S.q===665){
  if(S.loc)S.stage.push(S.loc);S.loc=takeAside(673);
  while(danger()<2&&S.enc.length)yield* reveal();
 }
 if(S.q===666){
  let gwc=S.enc.concat(S.ed).find(by(669))||S.enc.concat(S.ed).find(x=>x.type==='Enemy');
  if(gwc){pull(S.enc,gwc);pull(S.ed,gwc);shuffle(S.enc);S.stage.push(gwc)}
 }
 if(S.q===667){
  if(S.loc)S.stage.push(S.loc);S.loc=takeAside(674);
  S.stage.push(takeAside(668));
  let rb=ringBearer();
  if(rb){S.ringSetAside=true;S.capturedRingBearer=pull(S.team,rb);rb.d=0;rb.q=false;note('Watcher in the Water menyergap '+rb.name+'! Beri 6 luka pada Watcher untuk membebaskannya!')}
 }
 if(S.q===690){S.moriaKills=0;S.stage.push(takeAside(700))}
 if(S.q===691){
  S.stage.push(takeAside(699));yield* reveal();yield* tickDoomMoriaSolo(1);
 }
 if(S.q===715){
  let rb=ringBearer();
  if(rb){S.ringSetAside=true;S.setAsideRingBearer=pull(S.team,rb);rb.q=false;note(rb.name+' memisahkan diri dari rombongan di Amon Hen!')}
  S.zeroEngRound=true;S.skipTravelRound=true;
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
 let wasHigher=encCost(e)>S.threat;
 pull(S.stage,e);S.fight.push(e);e.eng=true;S.engagedThisRound=true;note(e.name+' menghadapimu.');fx('hurt',e,0);
 if(wasHigher){
  for(let sam of heroes().filter(by(580))){untap(sam);sam.roundW=(sam.roundW||0)+1;sam.roundX=(sam.roundX||0)+1;sam.roundF=(sam.roundF||0)+1;note('Sam Gamgee (Respons) · Siap kembali & +1/+1/+1 ronde ini!')}
  for(let pip of heroes().filter(by(583))){draw(1);note('Pippin (Respons) · Tarik 1 kartu!')}
 }
 if(optionalEng&&S.q===689)yield* tickDoomMoriaSolo(1);
 if([665,666,667].includes(S.q)&&S.loc){
  S.loc.d=(S.loc.d||0)+1;note(S.loc.name+' menerima 1 kerusakan (total '+S.loc.d+').');
  if(S.loc.i===674&&S.loc.d>=9)finish(false,'Doors of Durin menerima 9 token kerusakan dan runtuh!');
 }
 if(e.i===669){
  while(S.enc.length){let tc=S.enc.shift();if(tc.type==='Enemy'&&trait(tc,'Warg')){yield* engage(tc);break}else S.ed.push(tc)}
 }
 if(e.i===672&&!S.setting)yield* reveal();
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
function* tickDoomMoriaSolo(n=1){
 let dm=S.stage.find(by(692));
 if(dm&&(dm.d||0)>0){
  dm.d=Math.max(0,dm.d-n);note('Doom, Doom, Doom · Sisa '+dm.d+' token.');
  if(dm.d===0&&S.aside.some(by(693))){let b=takeAside(693);S.stage.push(b);fx('reveal',b);note('THE BALROG OF MORIA MUNCUL DI AREA ANCAMAN!')}
 }
}
function* triggerFrodosChoiceSolo(fc){
 if(!fc)return;
 pull(S.enc,fc);pull(S.ed,fc);pull(S.aside,fc);
 if(S.setAsideRingBearer){S.team.push(S.setAsideRingBearer);S.setAsideRingBearer=null}
 S.ringSetAside=false;S.firstLocked=true;
 let rb=ringBearer();if(rb&&!has(rb,721))rb.a.push(fc);
 S.q=720;S.progress=0;fx('quest',null,0);
 S.stage.push(takeAside(726));
 note('Frodo’s Choice! Frodo kembali dan bersiap berlayar dari Parth Galen (Tahap 4)!')
}
function* resolveHideTestSolo(x,why='Hide'){
 let need=Math.max(0,x-(S.loc?.i===609?1:0)+S.fight.filter(by(617)).length);
 if(need<=0){
  note(why+' · Uji Hide otomatis berhasil (nilai Hide 0)!');
  if(S.q===607){let nl=locations().find(l=>!l.unique);if(nl)yield* progress(2,nl)}
  return true
 }
 let sel=[];
 while(ready().some(h=>!sel.includes(h))){
  let curW=sum(sel,h=>wp(h)+(S.loc?.i===613?1:0));
  let ch=yield* ask('Uji Hide '+need,why+' · Tekad bersembunyi saat ini '+curW+' (akan membuang '+need+' kartu pertemuan).',[opt('Selesaikan Hide ('+curW+' Tekad)',null),...pickCards(ready().filter(h=>!sel.includes(h)),h=>'+'+(wp(h)+(S.loc?.i===613?1:0))+' tekad')]);
  if(!ch)break;sel.push(ch)
 }
 for(let h of sel)h.t=true;
 let hideWP=sum(sel,h=>wp(h)+(S.loc?.i===613?1:0)),disc=[];
 for(let m=0;m<need;m++){
  if(!S.enc.length&&S.ed.length)S.enc=shuffle(S.ed.splice(0));
  let dc=S.enc.shift();if(dc){disc.push(dc);S.ed.push(dc)}
 }
 let hideThr=sum(disc,d=>typeof d.threat==='number'?d.threat:0)+2*S.stage.filter(by(614)).length+(S.q===606?allies().filter(a=>a.type==='Ally').length:0);
 if(hideWP>=hideThr){
  note('Uji Hide '+need+' BERHASIL ('+hideWP+' tekad vs '+hideThr+' ancaman)!');
  if(S.q===607){let nl=locations().filter(l=>!l.unique);if(nl.length){let tl=nl.length===1?nl[0]:yield* pick('Escape to Buckland','Taruh 2 kemajuan pada lokasi non-unik.',nl);if(tl)yield* progress(2,tl)}}
  return true
 }
 note('Uji Hide '+need+' GAGAL ('+hideWP+' tekad vs '+hideThr+' ancaman)!');
 S.failedHidePhase=true;
 if([605,606,607].includes(S.q)){
  for(let nz of [...S.stage.filter(e=>e.type==='Enemy'&&trait(e,'Nazgûl'))])yield* engage(nz);
 }
 if(locations().some(by(615))){let dn=S.ed.findLast(e=>e.type==='Enemy'&&trait(e,'Nazgûl'));if(dn){pull(S.ed,dn);S.enc.push(dn);shuffle(S.enc)}}
 for(let br of [...S.fight.filter(by(616))])if(!S.setting){deal(br);yield* enemyAttack(br);clearShadows(br)}
 for(let h of [...heroes().filter(x=>has(x,620))])yield* leave(h,'dead');
 return false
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
 if(i===721){yield* triggerFrodosChoiceSolo(c);return}
 if(!S.setting&&!cancelBlocked()&&i!==616){
  let rb=ringBearer(),ring=oneRing();
  if(rb?.i===578&&rb.r>=1&&ring&&!ring.t&&(yield* yes('Frodo Baggins','Bayar 1 bekal Fellowship & lelahkan The One Ring untuk membatalkan '+c.name+', mengocoknya ke dek pertemuan, dan membuka pengganti?','Batalkan (Cincin)'))){
   change(rb,-1);exhaustOneRingSolo();S.enc.push(c);shuffle(S.enc);yield* reveal(obj);recycle();return
  }
 }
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
  if(c.type==='Enemy'&&S.loc?.i===676&&S.stage.some(by(677)))c.wargEngDelta=(c.wargEngDelta||0)-5;
  if(i===610){pull(S.stage,c);if(S.loc)S.stage.push(S.loc);S.loc=c;cue('travel',c);note('Stock-Brook langsung menjadi lokasi aktif!')}
  if(i===637&&!S.setting){
   if(S.aside.some(by(745))&&(yield* yes(c.name,'Kocok 1 Ringwraith ke dek pertemuan agar tidak Surge?','Kocok Ringwraith'))){S.enc.push(takeAside(745));shuffle(S.enc)}
   else surge=true;
  }
  if(i===672&&!S.setting){
   if(heroes().some(h=>!h.t)&&(yield* yes(c.name,'Lelahkan 1 pahlawan agar Crebain from Dunland tidak langsung menghadapimu?','Lelahkan pahlawan'))){let h=yield* pick(c.name,'Pilih pahlawan.',heroes().filter(x=>!x.t));if(h)h.t=true}
   else yield* engage(c);
  }
  if(i===696&&!S.setting){deal(c);yield* enemyAttack(c);clearShadows(c)}
  if(i===697&&!S.setting){
   if(S.stage.some(x=>x.i===692&&(x.d||0)>0)&&(yield* yes(c.name,'Kurangi 1 token Doom, Doom, Doom agar tidak Surge?','Kurangi Doom')))yield* tickDoomMoriaSolo(1);
   else surge=true;
  }
  if(i===698&&!S.setting&&S.team.length){let t=yield* pick(c.name,'Berikan 1 luka panah pada karaktermu.',S.team);if(t)yield* damage(t,1)}
  if(i===723&&!S.setting){let al=allies().filter(x=>x.type==='Ally');if(al.length){let pickA=al.length===1?al[0]:yield* pick(c.name,'Buang 1 sekutu yang kamu kendalikan.',al);if(pickA)yield* leave(pickA,'discard')}}
  if(i===725&&!S.setting){
   if(yield* yes(c.name,'Buka 1 kartu pertemuan tambahan agar Uruk-hai Hunter tidak langsung menyerang?','Buka pertemuan'))surge=true;
   else{deal(c);yield* enemyAttack(c);clearShadows(c)}
  }
  if(c.hide_x&&!S.setting)yield* resolveHideTestSolo(c.hide_x,c.name);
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
 // MEC109 Treacheries & Burdens
 case 618:{yield* resolveHideTestSolo(2,c.name);if(S.failedHidePhase)questers().forEach(h=>h.q=false);break}
 case 619:{
  let engNaz=S.fight.filter(e=>trait(e,'Nazgûl'));
  if(engNaz.length&&(yield* yes(c.name,'Kembalikan 1 musuh Nazgûl ke area ancaman alih-alih Uji Hide 2?','Kembalikan Nazgûl'))){let nz=engNaz[0];pull(S.fight,nz);nz.eng=false;S.stage.push(nz)}
  else yield* resolveHideTestSolo(2,c.name);
  break}
 case 620:{let hs=heroes().filter(h=>!has(h,620)&&!h.ringBearer);if(hs.length){let h=yield* pick(c.name,'Pasang Have You Seen Baggins? pada pahlawan.',hs);if(h){c.traits=['Condition'];yield* attach(h,c);keep=true}}break}
 case 624:{S.ringDrawsPhase=true;note('The Ring Draws Them! Pada akhir fase ini, semua musuh di area ancaman akan menghadapimu.');break}
 case 638:{
  let qHeroes=questers().filter(h=>h.type==='Hero');
  if(S.aside.some(by(745))&&(qHeroes.length<2||!(yield* yes(c.name,'Keluarkan 2 pahlawan dari misi agar tidak mengocok Ringwraith ke dek pertemuan?','Keluarkan 2 pahlawan')))){S.enc.push(takeAside(745));shuffle(S.enc);note('1 Ringwraith dikocok ke dek pertemuan!')}
  else qHeroes.slice(0,2).forEach(h=>h.q=false);
  break}
 case 639:{let hs=heroes().filter(h=>!has(h,639));if(hs.length){let h=yield* pick(c.name,'Pasang Black Breath (Tekad/Serang/Bertahan menjadi 0) pada pahlawan.',hs);if(h){c.traits=['Condition'];yield* attach(h,c);keep=true}}break}
 case 654:{
  if(S.burdenDeck?.length&&(yield* yes(c.name,'Kocok kartu teratas dek Burden ke dek pertemuan & Surge agar tidak +3 ancaman & mengakhiri fase Misi?','Kocok Burden'))){S.enc.push(S.burdenDeck.shift());shuffle(S.enc);surge=true}
  else{threat(3);S.noQuestProg=true;questers().forEach(h=>h.q=false)}
  break}
 case 655:case 710:{
  if(S.fight.length){for(let fe of [...S.fight])if(!S.setting){deal(fe);yield* enemyAttack(fe);clearShadows(fe)}}
  else if(i===655)surge=true;
  break}
 case 656:{reduceRingLifeSolo(1,c.name);let rb=ringBearer();if(rb)rb.zeroStatsRound=true;break}
 case 657:{if(S.stage.some(e=>e.type==='Enemy'&&trait(e,'Nazgûl')))surge=true;break}
 case 658:{let rb=ringBearer();if(rb){c.traits=['Condition'];yield* attach(rb,c);keep=true}break}
 case 659:{let rb=ringBearer();if(rb&&!rb.t&&(yield* yes(c.name,'Lelahkan Pembawa Cincin agar tidak Surge?','Lelahkan Pembawa Cincin')))rb.t=true;else surge=true;break}
 case 660:{if(heroes().length){let h=yield* pick(c.name,'Berikan 1 luka pada pahlawanmu.',heroes());if(h)yield* damage(h,1)}break}
 case 661:threat(3);break;
 case 662:{let r=oneRing();if(r&&!r.t)exhaustOneRingSolo();else{for(let m=0;m<2&&S.hand.length;m++)S.bin.push(S.hand.splice(Math.floor(rand()*S.hand.length),1)[0])}break}
 case 679:{if(S.loc){S.loc.d=(S.loc.d||0)+3;if(S.loc.i===674&&S.loc.d>=9)finish(false,'Doors of Durin runtuh oleh Regiments of Crows!')}break}
 case 680:{if(S.loc&&!has(S.loc,680)){c.traits=['Condition'];yield* attach(S.loc,c);keep=true}else surge=true;break}
 case 681:{
  let al=allies().filter(x=>x.type==='Ally');
  if(al.length&&(yield* yes(c.name,'Naikkan ancaman +'+al.length+' agar tidak membuang semua sekutu?','+'+al.length+' Ancaman')))threat(al.length);
  else for(let a of [...al])yield* leave(a,'discard');
  break}
 case 682:{
  let wargs=S.stage.filter(e=>e.type==='Enemy'&&trait(e,'Warg')).sort(orderEnemy);
  if(!wargs.length)surge=true;
  else if(yield* yes(c.name,'Biarkan '+wargs[0].name+' menyerang sekarang agar semua Warg tidak −20 ambang pertemuan?','Terima serangan')){deal(wargs[0]);yield* enemyAttack(wargs[0]);clearShadows(wargs[0])}
  else enemies().filter(e=>trait(e,'Warg')).forEach(w=>w.wargEngDelta=(w.wargEngDelta||0)-20);
  break}
 case 687:{let hs=heroes().filter(h=>h.sphere!=='Fellowship'&&!h.ringBearer);if(hs.length){let h=yield* pick(c.name,'Pasang Lust for the Ring pada pahlawan non-Fellowship.',hs);if(h){c.traits=['Condition'];yield* attach(h,c);keep=true}}break}
 case 705:{
  S.enc.push(...S.ed.splice(0));shuffle(S.enc);
  while(S.enc.length){let tc=S.enc.shift();if(tc.type==='Enemy'){S.stage.push(tc);break}else S.ed.push(tc)}
  break}
 case 706:{let exCnt=tired().length;for(let m=0;m<exCnt&&S.team.length;m++){let t=yield* pick(c.name,'Berikan 1 luka ('+(m+1)+'/'+exCnt+').',S.team);if(t)yield* damage(t,1)}break}
 case 707:{if(questers().length){let qh=yield* pick(c.name,'Keluarkan 1 karakter dari misi.',questers());if(qh){qh.q=false;let dc=S.enc.shift();if(dc){S.ed.push(dc);if((qh.willpower||0)<(dc.threat||0)&&!qh.ringBearer)yield* leave(qh,'dead')}}}break}
 case 708:{
  let bal=enemies().find(by(693));
  if(S.stage.some(x=>x.i===692&&(x.d||0)>0))yield* tickDoomMoriaSolo(1);
  else if(bal&&!S.setting){deal(bal);yield* enemyAttack(bal);clearShadows(bal)}
  break}
 case 709:break;
 case 733:{
  if(S.fight.length&&(yield* yes(c.name,'Kembalikan 1 musuh terlibat ke area ancaman agar tidak Doomed 2 & Surge?','Kembalikan musuh'))){let e=S.fight[0];pull(S.fight,e);e.eng=false;S.stage.push(e)}
  else{threat(2);surge=true}
  break}
 case 734:{enemies().forEach(e=>{e.d=0;modify(e,'r',1,734);e.roundX=(e.roundX||0)+1;e.roundF=(e.roundF||0)+1});break}
 case 735:{S.roundArcheryBonus=(S.roundArcheryBonus||0)+allies().filter(x=>x.type==='Ally').length;break}
 case 736:{
  let hs=heroes().filter(h=>h.sphere!=='Fellowship'&&!h.ringBearer);
  if(hs.length>1){
   let fh=yield* pick(c.name,'Pilih pahlawan non-Fellowship yang jatuh ke dalam kejahatan (berubah menjadi Musuh)!',hs);
   if(fh){
    pull(S.team,fh);S.fallenHeroId=fh.i;
    let fe={...fh,type:'Enemy',threat:fh.willpower||2,engagement_cost:fh.threat_cost||10,d:0,sh:[],a:[c]};
    S.stage.push(fe);keep=true;note(fh.name+' terpengaruh Fallen Into Evil dan menjadi musuh di area ancaman!')
   }
  }
  break}
 case 741:{let de=S.ed.findLast(x=>x.type==='Enemy');if(de){pull(S.ed,de);yield* engage(de)}break}
 case 742:{let hs=heroes();if(hs.length){c.traits=['Condition'];yield* attach(hs[0],c);keep=true}break}
 case 746:{let nzs=enemies().filter(e=>trait(e,'Nazgûl')&&!has(e,746));if(nzs.length){nzs[0].a.push(c);keep=true}break}
 case 747:{for(let al of [...allies().filter(x=>x.type==='Ally')]){al.roundW=(al.roundW||0)-1;if(wp(al)<=0)yield* damage(al,2)}break}
 case 749:{
  let nz=yield* searchEnc(e=>e.type==='Enemy'&&trait(e,'Nazgûl'),c.name,'Cari musuh Nazgûl.',true);
  if(nz){if(yield* yes(c.name,'Hadapi '+nz.name+' langsung alih-alih menaruh di area ancaman?','Hadapi'))yield* engage(nz);else S.stage.push(nz)}
  break}
 case 750:{let nzs=enemies().filter(e=>trait(e,'Nazgûl')&&!has(e,750));if(nzs.length){nzs[0].a.push(c);keep=true}break}
 case 751:{
  let engN=S.fight.filter(e=>trait(e,'Nazgûl'));
  if(engN.length)for(let nz of engN){pull(S.fight,nz);nz.eng=false;S.stage.push(nz)}
  else surge=true;
  break}
 case 752:{let r=oneRing();if(r&&!r.t&&(yield* yes(c.name,'Lelahkan The One Ring agar tidak menaikkan ancaman +3?','Lelahkan The One Ring')))exhaustOneRingSolo();else threat(3);break}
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
 if(surge){
  for(let lan of heroes().filter(x=>x.i===758&&(x.b.lanwynSurge||0)<2)){
   let opts=[...(lan.t?[opt('Siapkan Lanwyn',1)]:[]),opt('Lanwyn +2 Tekad fase ini',2),opt('Lewati',0)];
   let ch=yield* ask(lan.name,c.name+' memiliki Surge! Gunakan Respons Lanwyn?',opts);
   if(ch===1){lan.b.lanwynSurge=(lan.b.lanwynSurge||0)+1;untap(lan)}
   else if(ch===2){lan.b.lanwynSurge=(lan.b.lanwynSurge||0)+1;modify(lan,'w',2,758)}
  }
  explain(c.name,'Surge',['Buka satu kartu pertemuan tambahan.'],'Surge tetap berlaku meski teks Saat dibuka dibatalkan.',i);yield* reveal()
 }
 recycle()
}


function* enter(...v){let [c,k,j]=v;return yield* caused(c.i,do_enter(...v),'Masuk',undefined)}
function* do_enter(c,from,temp=false,playedFromHand=false){
 pull(from,c);S.team.push(c);c.temp=temp;c.enteredRound=S.round;if([326,327,359].includes(c.i))c.t=true;note(c.name+' bergabung'+(temp?' sampai akhir fase':'')+'.');fx('play',c);
 if(c.type==='Ally'&&trait(c,'Silvan')&&S.team.some(by(218))){c.roundW=(c.roundW||0)+1;c.roundX=(c.roundX||0)+1;c.roundF=(c.roundF||0)+1;note('Celeborn memberi '+c.name+' +1/+1/+1 sampai akhir ronde!')}
 if(playedFromHand&&c.type==='Ally'&&trait(c,'Silvan')){
  for(let hl of [...locations().filter(l=>has(l,798))])if(!noStageProg(hl))yield* progress(1,hl);
 }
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
 case 358:if(S.fight.length)draw(S.fight.length);break;
 // MEC109 enter-play triggers
 case 586:if(playedFromHand&&S.deck.length){
  let top5=S.deck.slice(0,5).filter(x=>x.type==='Attachment'&&cardCostVal(x)<=3&&canEnter(x)&&targets(x)?.length);
  if(top5.length){let at=yield* pick(c.name,'Masukkan 1 Perlengkapan (biaya ≤ 3) dari 5 kartu teratas gratis.',top5,true);if(at){let tg=yield* pick(at.name,'Pilih sasaran '+at.name+'.',targets(at));if(tg){pull(S.deck,at);yield* attach(tg,at)}}}
  break}
 case 589:if(S.fight.length){k=yield* pick(c.name,'Berikan luka pada musuh yang terlibat (2 luka jika ambang > ancamanmu).',S.fight,true);if(k)yield* damage(k,isHigherEng(k)?2:1);break}
 case 592:if(S.deck.length){let pipes=S.deck.filter(x=>x.type==='Attachment'&&trait(x,'Pipe'));if(pipes.length){k=pipes[0];S.hand.push(pull(S.deck,k));fx('draw',k);note('Bilbo Baggins mencari '+k.name+' ke tangan!')}shuffle(S.deck);break}
 case 596:{
  let opts=[...(heroes().some(h=>h.d>0)?[opt('Pulihkan semua luka 1 pahlawan',1)]:[]),...(gear().some(a=>!permanent(a)&&trait(a,'Condition'))?[opt('Lepas 1 Condition',2)]:[]),opt('Tarik 1 kartu',3)];
  let ch=opts.length===1?opts[0].v:yield* ask(c.name,'Pilih 1 efek Elrond:',opts);
  if(ch===1){k=yield* pick(c.name,'Pilih pahlawan.',heroes().filter(h=>h.d>0));if(k)heal(k,99)}
  else if(ch===2){k=yield* pick(c.name,'Pilih Condition.',gear().filter(a=>!permanent(a)&&trait(a,'Condition')));if(k)yield* detach(k)}
  else draw(1);
  break}
 // MEC110 enter-play triggers
 case 778:if(enemies().length){k=yield* pick(c.name,'Pilih musuh untuk mendapat −2 Pertahanan sampai akhir ronde.',enemies(),true);if(k)k.roundF=(k.roundF||0)-2;break}
 case 779:if(playedFromHand&&S.lastSinglePayer&&heroes().includes(S.lastSinglePayer)){
  let payer=S.lastSinglePayer,cand=S.hand.concat(S.bin).filter(x=>x.type==='Attachment'&&(trait(x,'Weapon')||trait(x,'Armor'))&&canEnter(x)&&(!restricted(x)||canHaveRestricted(payer)));
  if(cand.length){let eq=yield* pick(c.name,'Pasang 1 Weapon atau Armor gratis pada '+payer.name+'.',cand,true);if(eq){pull(S.hand,eq);pull(S.bin,eq);yield* attach(payer,eq)}}
  break}
 case 781:S.tacticsDisc=(S.tacticsDisc||0)+1;note('Soldier of Dol Amroth mengurangi biaya kartu Tactics berikutnya sebesar 1.');break;
 case 792:if(playedFromHand&&S.lastSinglePayer&&heroes().includes(S.lastSinglePayer)){S.lastSinglePayer.noExhaustQuest=true;c.noExhaustQuest=true;note(S.lastSinglePayer.name+' dan Linhir Sea-captain tidak lelah saat ikut misi ronde ini!');break}
 case 797:if(locations().some(l=>!noStageProg(l))){k=yield* pick(c.name,'Taruh kemajuan pada 1 lokasi (2 jika Forest).',locations().filter(l=>!noStageProg(l)),true);if(k)yield* progress(trait(k,'Forest')?2:1,k);break}
 case 806:if(S.fight.length){k=S.fight.length===1?S.fight[0]:yield* pick(c.name,'Kembalikan 1 musuh terlibat ke area ancaman.',S.fight,true);if(k){pull(S.fight,k);k.eng=false;S.stage.push(k);note(k.name+' dikembalikan ke area ancaman!')}break}
 }}
const able=c=>!c.t&&!has(c,115)&&![195,219,343,808].includes(c.i)&&!(S?.attacking?.i===492&&c.d>0)&&!(S?.attacking?.i===694&&c.type==='Ally')&&!(S?.attacking?.i===722&&c.type==='Ally'&&(c.hit_points||0)<3)&&!(S?.attacking?.i===744&&wp(c)<=1),
canPlayAlly=()=>![125,126].includes(S.q)||!S.allyPlayed,
canHitStage=(h,e)=>h.i===8||has(e,270)||(S.forthEorlingas&&h.type==='Hero'&&trait(h,'Rohan'))||(S.q===394&&(e.i===515||e.i===407))||(e.i===668||e.i===693),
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
 // MEC109 attachment & event targets
 case 587:return heroes().filter(h=>trait(h,'Hobbit')&&!has(h,587));
 case 590:return heroes().filter(canHaveRestricted);
 case 591:return S.team.filter(h=>trait(h,'Hobbit'));
 case 593:return S.team.filter(h=>trait(h,'Hobbit')&&canHaveRestricted(h)&&!has(h,593));
 case 594:case 598:case 601:case 603:return null;
 case 597:return S.loc?[S.loc]:[];
 case 599:return S.team.filter(h=>(h.i===584||h.i===72||h.name==='Gandalf')&&canHaveRestricted(h));
 case 600:return S.team.filter(h=>trait(h,'Istari')&&!has(h,600));
 case 602:case 684:return ringBearer()?[ringBearer()]:[];
 case 683:return heroes().filter(h=>trait(h,'Hobbit')&&canHaveRestricted(h));
 case 685:return S.team.filter(h=>((h.type==='Hero'&&trait(h,'Warrior'))||h.name==='Gandalf'||h.i===584)&&canHaveRestricted(h));
 case 686:return heroes().filter(h=>(trait(h,'Noble')||h.name==='Aragorn')&&canHaveRestricted(h));
 // MEC110 attachment & event targets
 case 766:return heroes().filter(h=>(match(h,'Leadership')||sentinel(h))&&canHaveRestricted(h));
 case 767:case 825:return heroes();
 case 768:case 783:return S.team;
 case 769:return S.team.filter(h=>match(h,'Leadership')||trait(h,'Scout'));
 case 770:return heroes().filter(h=>trait(h,'Gondor'));
 case 771:return heroes().filter(h=>trait(h,'Ranger')||match(h,'Leadership'));
 case 773:return heroes().filter(h=>!h.t&&trait(h,'Noble'));
 case 784:return S.team.filter(h=>trait(h,'Warrior')&&canHaveRestricted(h));
 case 785:return S.team.filter(h=>trait(h,'Warrior')&&!has(h,785));
 case 786:return heroes().filter(h=>!h.t&&enemies().some(e=>S.fight.includes(e)||canHitStage(h,e)));
 case 787:case 790:case 801:case 802:case 804:case 812:case 816:case 817:case 819:case 826:case 827:return null;
 case 789:return enemies().filter(e=>!e.unique);
 case 798:return locations().filter(l=>!has(l,798));
 case 799:return S.team.filter(h=>trait(h,'Noldor'));
 case 800:return heroes().filter(h=>(match(h,'Spirit')||h.i===6||h.name==='Éowyn')&&canHaveRestricted(h));
 case 803:return heroes().filter(h=>heroes().some(o=>o.threat_cost<h.threat_cost));
 case 813:return S.stage.filter(l=>l.type==='Location');
 case 814:return locations();
 case 815:return S.team.filter(h=>trait(h,'Ranger')&&canHaveRestricted(h));
 case 818:return enemies().filter(e=>e.a.some(isTrap));
 case 820:return S.dead;
 case 823:return S.team.filter(h=>h.i===757||h.i===584||h.i===72||h.name==='Círdan the Shipwright'||h.name==='Gandalf');
 case 824:return S.team.filter(h=>h.i===247||h.i===756||h.name==='Prince Imrahil');
 default:return c.type==='Attachment'?heroes().filter(h=>!restricted(c)||canHaveRestricted(h)):null
 }}
function reason(c){
 let i=c.i;
 if([25,51,61,62,64,265,271,293,295,321,335,364,365,366,367,368,772,774,775,788,805].includes(i))return 'Kartu respons. Kamu akan ditawari saat pemicunya terjadi.';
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
 if(i===594&&!gear().some(a=>trait(a,'Pipe')))return 'Belum ada perlengkapan Pipe di meja.';
 if(i===601&&(!S.deck.length||!S.team.some(h=>trait(h,'Istari'))))return 'Butuh karakter Istari & kartu di dek.';
 if(i===764&&!singleHeroPool(c).length)return 'Biaya Knight of the White Tower wajib dibayar penuh dari 1 pahlawan tunggal.';
 if(i===822&&S.hand.filter(x=>x!==c).length<2)return 'Butuh 2 kartu tangan lain untuk dibuang sebagai biaya tambahan.';
 if([786,801,802,804].includes(i)&&S.phase!==2)return 'Tunggu fase Misi.';
 if(i===790&&(S.phase!==5||!ready().some(ranged)||!S.fight.length))return 'Butuh fase Pertempuran, karakter Ranged siap, & musuh terlibat.';
 if(i===787&&!S.fight.length)return 'Belum ada musuh yang terlibat.';
 if(i===789&&!heroes().some(h=>trait(h,'Noldor')))return 'Butuh pahlawan Noldor.';
 if(i===801&&!questers().some(h=>trait(h,'Hobbit')))return 'Butuh peserta misi Hobbit.';
 if(i===802&&!questers().length)return 'Belum ada karakter peserta misi.';
 if(i===804&&(!questers().length||!questers().every(h=>trait(h,'Scout'))))return 'Seluruh peserta misi harus bersifat Scout.';
 if(i===816&&(S.engagedThisRound||!S.stage.some(x=>x.type==='Enemy')))return 'Hanya bisa dimainkan jika belum ada musuh terlibat & ada musuh di area ancaman.';
 if(i===817&&!S.deck.length)return 'Dek kosong.';
 if(i===819&&!locations().some(l=>!noStageProg(l)))return 'Belum ada lokasi sah di meja.';
 if(i===826&&S.phase!==1)return 'Tunggu fase Persiapan.';
 if(i===827&&ctrlHeroCount()>2)return 'Hanya bisa dimainkan jika mengendalikan 2 pahlawan atau kurang.';
 let healerDisc=i===820?ready().filter(h=>trait(h,'Healer')).length:0;
 let need=i===207?1:i===215&&S.deck.length>=2?Math.max(0,effectiveCost(c)-2):Math.max(0,effectiveCost(c)-healerDisc);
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
 if(i===820){
  let healers=ready().filter(h=>trait(h,'Healer'));
  while(n>0&&healers.length&&(money(c)<n||(yield* yes(c.name,'Lelahkan 1 karakter Healer untuk mengurangi biaya The Houses of Healing sebesar 1?','Lelahkan Healer')))){
   let hc=healers.length===1?healers[0]:yield* pick(c.name,'Pilih Healer yang dilelahkan.',healers);
   if(!hc)break;hc.t=true;pull(healers,hc);n=Math.max(0,n-1);
  }
 }
 if(i===790){
  let rc=ready().filter(ranged),pickR=rc.length===1?rc[0]:yield* pick(c.name,'Lelahkan 1 karakter Ranged sebagai biaya tambahan.',rc,true);
  if(!pickR)return;pickR.t=true;
 }
 if(i===822&&S.hand.includes(c)){
  let others=S.hand.filter(x=>x!==c);
  if(others.length<2)return;
  let d1=yield* pick(c.name,'Buang kartu ke-1 sebagai biaya tambahan.',others,true);if(!d1)return;
  let d2=yield* pick(c.name,'Buang kartu ke-2.',others.filter(x=>x!==d1),true);if(!d2)return;
  yield* discardFromHand(d1);yield* discardFromHand(d2);
 }
 if(i===40)n=yield* ask(c.name,'Berapa kartu teratas yang ingin dilihat?',Array.from({length:Math.min(money(c),S.deck.length)},(_,i)=>opt((i+1)+' bekal',i+1)))
 if(money(c)<n)return;
 yield* pay(c,n);note(c.name+' dimainkan · '+n+' bekal.');
 let fromTop=c===gandalfTopCard();
 if(fromTop){let g=heroes().find(by(584));if(g)g.b.gandalfTopUsed=true;note('Gandalf memainkan '+c.name+' langsung dari atas dek!')}
 if(S.loc?.i===522&&n>0)threat(n);
 if(c.type==='Event'){
  if(S.stage.some(by(557)))threat(1);
  for(let ww of [...S.stage.filter(by(518))]){deal(ww);if(ww.sh.length>=3){yield* engage(ww);yield* enemyAttack(ww);clearShadows(ww)}}
 }
 if(c.type==='Ally'&&trait(c,'Silvan')&&S.silvanDisc)S.silvanDisc=0;
 if(c.type==='Ally'&&trait(c,'Noldor')&&S.noldorDisc)S.noldorDisc=0;
 if(c.sphere==='Tactics'&&S.tacticsDisc)S.tacticsDisc=0;
 if(c.type==='Ally'&&trait(c,'Dúnedain')&&S.dunedainDisc)S.dunedainDisc=0;
 if(c.type==='Event'&&c.valour&&S.valourDisc)S.valourDisc=0;
 if(c.type==='Ally'){S.allyPlayed=true;yield* enter(c,fromTop?S.deck:S.hand,false,!fromTop);return}
 pull(fromTop?S.deck:S.hand,c);fx('play',c);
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
 case 60:{threat(yield* ask(c.name,'Pilih satu efek. Dalam mode solo, keduanya hanya memengaruhimu.',[opt('Turun 6 · satu pemain',-6),opt('Turun 2 · semua pemain',-2)]));for(let hp5 of gear().filter(a=>a.i===593&&!a.t))if(yield* yes(hp5.name,'Lelahkan Hobbit Pipe untuk menarik 1 kartu?')){hp5.t=true;draw(1)}break}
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
 // MEC109 Events
 case 591:{modify(k,'w',2,591);modify(k,'x',2,591);modify(k,'f',2,591);break}
 case 594:{
  let pCnt=gear().filter(a=>trait(a,'Pipe')).length;
  if(pCnt>0){
   threat(-pCnt);
   for(let hp5 of gear().filter(a=>a.i===593&&!a.t))if(yield* yes(hp5.name,'Lelahkan Hobbit Pipe untuk menarik 1 kartu?')){hp5.t=true;draw(1)}
  }
  heroes().filter(h=>h.a.some(a=>trait(a,'Pipe'))).forEach(h=>modify(h,'w',1,594));
  break}
 case 598:{S.roundEngDelta=(S.roundEngDelta||0)+5;note('Take No Notice · Semua musuh +5 ambang pertemuan ronde ini!');break}
 case 601:{
  S.victory.push(c);
  let top=S.deck.shift(),x=cardCostVal(top);if(top)yield* millCard(top);
  let ist=S.team.filter(h=>trait(h,'Istari')),target=ist.length===1?ist[0]:yield* pick(c.name,'Pilih karakter Istari.',ist);
  if(target){untap(target);if(x>0)modify(target,'x',x,601);note('Flame of Anor! '+target.name+' siap & mendapat +'+x+' Serangan!')}
  return}
 case 603:{
  heroes().forEach(h=>h.roundW=(h.roundW||0)+1);
  let hc=hobbitHeroCount();if(hc)draw(hc);
  break}
 // MEC110 Events
 case 773:{k.t=true;change(k,2,true);note('Captain’s Wisdom menambahkan 2 bekal ke '+k.name+'!');break}
 case 786:{
  let tgts=enemies().filter(e=>S.fight.includes(e)||canHitStage(k,e));
  let foe=tgts.length===1?tgts[0]:yield* pick(c.name,'Pilih sasaran serangan '+k.name+'.',tgts);
  if(foe){
   yield* attack(foe,[k]);
   if(S.team.includes(k)&&canSpendSphere('Spirit',1)&&(yield* yes(c.name,'Bayar 1 bekal Spirit agar '+k.name+' ikut misi?','Bayar 1 Spirit'))){spendSphere('Spirit',1);k.q=true}
  }
  break}
 case 787:{
  S.fight.forEach(e=>modify(e,'f',-1,787));
  if(canSpendSphere('Lore',2)&&(yield* yes(c.name,'Bayar 2 bekal Lore untuk menarik 1 kartu setiap kali menumpas musuh fase ini?','Bayar 2 Lore'))){spendSphere('Lore',2);S.knifeWorkDraw=true}
  break}
 case 789:{k.b.blanked=true;k.lostKeywords=true;note(k.name+' kehilangan teks efek tercetaknya sampai akhir fase!');break}
 case 790:{
  let times=1+discardCount(790);
  for(let m=0;m<times&&S.fight.length;m++){
   let tgt=S.fight.length===1?S.fight[0]:yield* pick(c.name,'Berikan 2 luka pada musuh terlibat ('+(m+1)+'/'+times+').',S.fight);
   if(tgt)yield* damage(tgt,2);
  }
  break}
 case 801:{
  let qHobbits=questers().filter(h=>trait(h,'Hobbit')),removed=0;
  while(qHobbits.length){
   let h=yield* pick(c.name,'Pilih karakter Hobbit peserta misi untuk disiapkan ('+removed+' dipilih).',qHobbits,removed>0);
   if(!h)break;pull(qHobbits,h);untap(h);h.q=false;removed++;
   for(let wf of h.a.filter(a=>a.i===800&&!a.t))if(yield* yes(wf.name,'Lelahkan Windfola untuk mengikutkan kembali '+h.name+' ke misi?')){wf.t=true;h.q=true}
  }
  if(removed>0)threat(-removed);
  break}
 case 802:{
  let times=1+discardCount(802);
  for(let m=0;m<times&&questers().length;m++){
   let qh=questers().length===1?questers()[0]:yield* pick(c.name,'Siapkan peserta misi & +1 Tekad ('+(m+1)+'/'+times+').',questers());
   if(qh){untap(qh);modify(qh,'w',1,802)}
  }
  break}
 case 803:{
  let lower=heroes().filter(h=>h.threat_cost<k.threat_cost);
  lower.forEach(h=>modify(h,'f',2,803));
  if(lower.length&&canSpendSphere('Leadership',2)&&(yield* yes(c.name,'Bayar 2 bekal Leadership untuk juga memberi +2 Serangan?','Bayar 2 Leadership'))){
   spendSphere('Leadership',2);lower.forEach(h=>modify(h,'x',2,803));
  }
  break}
 case 804:{questers().forEach(h=>modify(h,'w',2,804));break}
 case 816:{
  yield* splash([...S.stage.filter(x=>x.type==='Enemy')],1);
  if(S.stage.some(x=>x.type==='Enemy')&&canSpendSphere('Tactics',3)&&(yield* yes(c.name,'Bayar 3 bekal Tactics untuk memberi 2 luka tambahan ke tiap musuh di area ancaman?','Bayar 3 Tactics'))){
   spendSphere('Tactics',3);yield* splash([...S.stage.filter(x=>x.type==='Enemy')],2);
  }
  break}
 case 817:{
  let top5=S.deck.slice(0,5);
  if(top5.length){let p1=yield* pick(c.name,'Pilih 1 kartu dari 5 teratas dek ke tangan.',top5);if(p1){S.hand.push(pull(S.deck,p1));fx('draw',p1)}shuffle(S.deck)}
  if(S.deck.length&&canSpendSphere('Leadership',3)&&(yield* yes(c.name,'Bayar 3 bekal Leadership untuk mencari 1 kartu lagi dari seluruh dek?','Bayar 3 Leadership'))){
   spendSphere('Leadership',3);
   let uniq=S.deck.filter((x,idx)=>S.deck.findIndex(by(x.i))===idx);
   let p2=yield* pick(c.name,'Pilih 1 kartu dari dek ke tangan.',uniq);
   if(p2){S.hand.push(pull(S.deck,p2));fx('draw',p2)}shuffle(S.deck);
  }
  break}
 case 818:{
  let x=Math.max(1,k.threat||1),topX=S.enc.splice(0,x);
  if(topX.length){
   let disc=yield* pick(c.name,'Boleh buang 1 dari '+topX.length+' kartu teratas dek pertemuan.',topX,true);
   if(disc)S.ed.push(pull(topX,disc));
   S.enc.unshift(...topX);
  }
  break}
 case 819:{
  let times=1+discardCount(819);
  for(let m=0;m<times&&locations().some(l=>!noStageProg(l));m++){
   let ls=locations().filter(l=>!noStageProg(l)),loc=ls.length===1?ls[0]:yield* pick(c.name,'Taruh 2 kemajuan pada lokasi ('+(m+1)+'/'+times+').',ls);
   if(loc)yield* progress(2,loc);
  }
  break}
 case 820:{pull(S.dead,k);clean(k);k.d=1;S.team.push(k);note(k.name+' dihidupkan kembali lewat The Houses of Healing (1 luka)!');break}
 case 826:{S.victory.push(c);draw(3);heroes().forEach(h=>change(h,3,true));S.justiceEliminate=true;note('Justice Shall Be Done! Tarik 3 kartu & +3 bekal ke tiap pahlawan (eliminasi pada akhir ronde)!');return}
 case 827:{S.vanish20=true;note('Vanish from Sight! Nilai ancamanmu dianggap maksimal 20 sampai akhir fase.');break}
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
 case 331:ok=!h.b.sentryUsed&&S.deck.length>=2;break;
 // MEC109 character abilities
 case 582:ok=!h.t&&!h.used&&S.stage.some(x=>x.type==='Enemy'&&!x.b.zero);break;
 // MEC110 character abilities
 case 753:ok=!h.used&&h.r>=1&&heroes().some(x=>x!==h&&trait(x,'Gondor'));break;
 case 755:ok=h.r>=1&&(S.attacking&&S.inDefenders?.includes(h)||S.inAttackers?.includes(h));break;
 case 756:ok=S.phase===5&&!h.used&&h.r>=1&&S.deck.length>0;break;
 case 759:ok=!h.t&&!h.used&&S.stage.some(x=>x.type==='Enemy');break;
 case 760:ok=!h.galdorGameUsed&&!S.hand.length&&S.deck.length>0&&S.loc?.i!==86;break;
 case 761:ok=!h.b.ceorlUsed&&h.t&&canSpendSphere('Spirit',1);break;
 case 763:ok=!h.b.eldahirUsed&&canSpendSphere('Lore',1)&&S.fight.some(e=>e.sh.length>0);break;
 case 791:ok=!h.b.gfReady&&h.t&&S.hand.length>0;break;
 case 795:ok=!h.used&&!!h.threatRaisedRound&&canSpendSphere('Spirit',1);break;
 case 796:ok=!h.t&&canSpendSphere('Lore',1)&&S.stage.some(x=>x.type==='Location');break;
 case 807:ok=(h.caregiverUsed||0)<2&&S.hand.length>0&&hurt().length>0;break;
 case 808:ok=!h.t&&canSpendSphere('Lore',1)&&hurt().length>0;break;
 case 810:ok=!h.t&&(h.p||0)>0&&locations().some(l=>!noStageProg(l));break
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
 // MEC109 attachment & boon abilities
 if(c.i===599&&!c.t)list.push(c);
 if(c.i===600&&!c.t&&S.hand.length&&S.deck.length)list.push(c);
 if(c.i===621&&S.fight.length)list.push(c);
 if(c.i===737&&S.fight.length)list.push(c);
 if(c.i===738)list.push(c);
 if(c.i===739&&S.stage.some(x=>x.type==='Location'))list.push(c);
 if(c.i===740&&heroes().some(x=>x.t))list.push(c);
 // MEC110 attachment abilities
 if(c.i===767&&h.r>=1&&heroes().some(x=>x!==h))list.push(c);
 if(c.i===769&&!c.t&&!h.t&&S.phase===3&&S.stage.some(x=>x.type==='Location')&&S.enc.length>0)list.push(c);
 if(c.i===770&&h.r>=2&&S.deck.length>0&&S.loc?.i!==86)list.push(c);
 if(c.i===783&&!h.t&&!h.q&&S.phase===2)list.push(c);
 if(c.i===799&&!c.t&&S.hand.length>0)list.push(c);
 if(c.i===823&&!c.t&&!h.t&&allies().length>0)list.push(c);
 }
 }
 for(let l of locations())for(let gc of l.a.filter(by(814)))if(!gc.b.gcUsed&&ready().some(x=>trait(x,'Ranger')||trait(x,'Scout')))list.push(gc);
 if(S.phase===1&&canPlayAlly())for(let gf of S.bin.filter(x=>x.i===791&&canEnter(x)&&payable(x)))list.push(gf);
 if(S.campaign&&S.burdenDeck?.length)for(let rd of locations().filter(by(652)))list.push(rd);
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
 // MEC109 Abilities
 case 582:{
  k=yield* pick(c.name,'Pilih musuh di area ancaman (ancamanmu naik sebesar ancamannya, musuh menyumbang 0 ancaman fase ini).',S.stage.filter(x=>x.type==='Enemy'&&!x.b.zero),true);
  if(!k)return;c.t=true;c.used=true;let r=risk(k);k.b.zero=true;if(r>0)threat(r);break}
 case 599:{
  let opts=[...(S.deck.length?[opt('Tarik 1 kartu',1)]:[]),...(heroes().length?[opt('+1 bekal ke pahlawan',2)]:[]),...(enemies().some(e=>!e.unique&&e.sh.length)?[opt('Buang 1 bayangan musuh non-unik',3)]:[])];
  if(!opts.length)return;
  let ch=opts.length===1?opts[0].v:yield* ask(c.name,'Pilih efek Gandalf’s Staff:',opts);
  c.t=true;
  if(ch===1)draw(1);
  else if(ch===2){k=yield* pick(c.name,'Pilih pahlawan penerima +1 bekal.',heroes());if(k)change(k,1,true)}
  else{let ne=enemies().filter(e=>!e.unique&&e.sh.length);k=ne.length===1?ne[0]:yield* pick(c.name,'Pilih musuh.',ne);if(k&&k.sh.length)S.ed.push(k.sh.pop())}
  break}
 case 600:{
  k=yield* pick(c.name,'Pilih kartu tangan untuk ditukar dengan kartu teratas dek ('+S.deck[0].name+').',S.hand,true);
  if(!k)return;c.t=true;let top=S.deck.shift();pull(S.hand,k);S.deck.unshift(k);S.hand.push(top);note('Wizard Pipe menukar '+k.name+' dengan '+top.name+'!');break}
 case 621:{
  k=yield* pick(c.name,'Masukkan Mr. Underhill ke Victory Display agar musuh ini tidak menyerang ronde ini.',S.fight,true);
  if(!k)return;pull(h.a,c);S.victory.push(c);k.noAttackRound=true;break}
 case 652:{if(S.burdenDeck?.length){S.enc.unshift(S.burdenDeck.shift());yield* progress(4,c)}break}
 case 737:{pull(h.a,c);S.victory.push(c);(S.removedBoons??=[]).push(737);S.fight.forEach(e=>e.roundX=(e.roundX||0)-4);break}
 case 738:{pull(h.a,c);S.victory.push(c);(S.removedBoons??=[]).push(738);threat(-3);draw(3);break}
 case 739:{pull(h.a,c);S.victory.push(c);(S.removedBoons??=[]).push(739);S.stage.filter(x=>x.type==='Location').forEach(l=>modify(l,'r',-2,739));break}
 case 740:{pull(h.a,c);S.victory.push(c);(S.removedBoons??=[]).push(740);heroes().forEach(untap);break}
 // MEC110 Abilities
 case 753:{k=yield* pick(c.name,'Pindahkan 1 bekal ke pahlawan Gondor lain.',heroes().filter(x=>x!==c&&trait(x,'Gondor')),true);if(!k)return;c.used=true;change(c,-1);change(k,1,true);break}
 case 755:{
  let ch=yield* ask(c.name,'Bayar 1 bekal Na’asiyah untuk memperkuatnya pada serangan ini:',[opt('+2 Serangan','x'),opt('+2 Pertahanan','f')]);
  change(c,-1);modify(c,ch,2,755);break}
 case 756:{
  c.used=true;change(c,-1);
  let top5=S.deck.slice(0,5).filter(x=>x.type==='Ally'&&canEnter(x)&&(x.traits||[]).some(tr=>trait(c,tr)));
  if(top5.length){let al=yield* pick(c.name,'Masukkan 1 sekutu sesifat dari 5 kartu teratas dek (dikocok kembali akhir fase).',top5,true);if(al){yield* enter(al,S.deck);al.lothTemp=true}}
  shuffle(S.deck);break}
 case 759:{
  k=yield* pick(c.name,'Pilih musuh di area ancaman (−'+atk(c)+' Ancaman; jika menjadi 0, beri 1 luka).',S.stage.filter(x=>x.type==='Enemy'),true);
  if(!k)return;c.t=true;c.used=true;modify(k,'r',-atk(c),759);if(risk(k)===0)yield* damage(k,1);break}
 case 760:{c.galdorGameUsed=true;draw(6);note('Galdor of the Havens menarik 6 kartu (1× per permainan)!');break}
 case 761:{c.b.ceorlUsed=true;spendSphere('Spirit',1);untap(c);break}
 case 763:{
  let foesSh=S.fight.filter(e=>e.sh.length>0),foe=foesSh.length===1?foesSh[0]:yield* pick(c.name,'Pilih musuh terlibat yang memiliki kartu bayangan.',foesSh,true);
  if(!foe)return;c.b.eldahirUsed=true;spendSphere('Lore',1);
  let sh=foe.sh[0];yield* ask(c.name,'Bayangan pada '+foe.name+': '+sh.name+' · '+(sh.shadow_summary||'Tanpa efek bayangan.'),[opt('Lanjut',true)]);
  if(sh.shadow_summary){modify(c,'f',2,763);note('Eldahir mendapat +2 Pertahanan karena kartu bayangan memiliki efek!')}
  break}
 case 767:{
  k=yield* pick(c.name,'Pindahkan Dúnedain Remedy ke pahlawan lain.',heroes().filter(x=>x!==h),true);
  if(!k)return;change(h,-1);pull(h.a,c);yield* attach(k,c);break}
 case 769:{
  let oldL=yield* pick(c.name,'Pilih lokasi di area ancaman yang akan ditukar.',S.stage.filter(x=>x.type==='Location'),true);
  if(!oldL)return;c.t=true;h.t=true;
  let top5Locs=S.enc.slice(0,5).filter(x=>x.type==='Location');
  if(top5Locs.length){
   let newL=top5Locs.length===1?top5Locs[0]:yield* pick(c.name,'Pilih lokasi pengganti dari 5 teratas dek pertemuan.',top5Locs);
   if(newL){pull(S.enc,newL);S.stage[S.stage.indexOf(oldL)]=newL;S.enc.push(oldL)}
  }
  shuffle(S.enc);break}
 case 770:{change(h,-2);draw(1);break}
 case 783:{yield* detach(c);h.t=true;h.q=true;h.b.grappleQuest=true;note(h.name+' ikut misi menggunakan nilai Serangannya ('+atk(h)+')!');break}
 case 791:{
  if(S.bin.includes(c)){
   yield* pay(c,effectiveCost(c));if(S.noldorDisc)S.noldorDisc=0;S.allyPlayed=true;yield* enter(c,S.bin);break
  }
  let d=yield* pick(c.name,'Buang 1 kartu tangan untuk menyiapkan Glorfindel.',S.hand,true);
  if(!d)return;c.b.gfReady=true;yield* discardFromHand(d);untap(c);break}
 case 795:{c.used=true;spendSphere('Spirit',1);untap(c);c.roundW=(c.roundW||0)+1;c.roundX=(c.roundX||0)+1;c.roundF=(c.roundF||0)+1;note('Sam Gamgee siap kembali & mendapat +1/+1/+1 sampai akhir ronde!');break}
 case 796:{c.t=true;spendSphere('Lore',1);S.stage.filter(x=>x.type==='Location').forEach(l=>modify(l,'r',-1,796));break}
 case 799:{
  let cnt=0;
  while(S.hand.length){
   let d=yield* pick(c.name,'Buang kartu tangan untuk mengurangi biaya sekutu Noldor berikutnya ('+cnt+' dibuang).',S.hand,cnt>0);
   if(!d)break;yield* discardFromHand(d);cnt++;
  }
  if(cnt>0){c.t=true;S.noldorDisc=(S.noldorDisc||0)+cnt;note('To the Sea, to the Sea! mengurangi biaya sekutu Noldor berikutnya sebesar '+cnt+' (min. 1).')}
  break}
 case 807:{
  let d=yield* pick(c.name,'Buang 1 kartu tangan untuk memulihkan 1 luka.',S.hand,true);if(!d)return;
  k=hurt().length===1?hurt()[0]:yield* pick(c.name,'Pilih karakter yang dipulihkan 1 luka.',hurt());if(!k)return;
  c.caregiverUsed=(c.caregiverUsed||0)+1;yield* discardFromHand(d);heal(k,1);break}
 case 808:{
  k=hurt().length===1?hurt()[0]:yield* pick(c.name,'Pilih karakter untuk dipulihkan 3 luka.',hurt(),true);
  if(!k)return;c.t=true;spendSphere('Lore',1);heal(k,3);break}
 case 810:{
  let ls=locations().filter(l=>!noStageProg(l));k=ls.length===1?ls[0]:yield* pick(c.name,'Pindahkan '+c.p+' kemajuan ke lokasi.',ls,true);
  if(!k)return;let amt=c.p;c.p=0;c.t=true;yield* progress(amt,k);break}
 case 814:{
  let locHost=locations().find(l=>l.a.includes(c)),rs=ready().filter(x=>trait(x,'Ranger')||trait(x,'Scout'));
  let r=rs.length===1?rs[0]:yield* pick(c.name,'Lelahkan Ranger atau Scout untuk memberi −2 Ancaman.',rs,true);
  if(!r||!locHost)return;r.t=true;c.b.gcUsed=true;modify(locHost,'r',-2,814);break}
 case 823:{
  c.t=true;h.t=true;let picked=[];
  for(let m=0;m<2;m++){
   let cand=allies().filter(x=>!picked.includes(x));if(!cand.length)break;
   let al=yield* pick(c.name,'Pilih sekutu untuk disiapkan & +1/+1 ('+(m+1)+'/2).',cand,m>0);
   if(!al)break;picked.push(al);untap(al);modify(al,'x',1,823);modify(al,'f',1,823);
  }
  break}
 default:
 k=yield* pick(c.name,'Klaim dengan menaikkan ancaman 2. Pilih pembawa.',heroes(),true);if(!k)return;
 note('Klaim · '+c.name);threat(2);pull(S.stage,c);yield* attach(k,c);
 if(S.mendor&&!S.mendorOffered){S.mendorOffered=true;if(yield* yes('Bebaskan Mendor','Objektif pertama diambil. Kembalikan Mendor dengan 1 luka? Kesempatan ini hanya muncul sekali.','Bebaskan')){pushCause(130,'Respons');S.team.push(S.mendor);yield* damage(S.mendor,1);S.mendor=null;popCause()}}
 yield* check()
 }}
function* windowActions(title,desc,next,force=false,valid=()=>true){
 while(valid()){
 let gTop=gandalfTopCard();
 let cards=S.hand.filter(c=>!reason(c)).concat(gTop&&!reason(gTop)?[gTop]:[]),ab=abilities();
 if(!force&&!cards.length&&!ab.length)return;
 let c=yield* ask(title,typeof desc==='function'?desc():desc,[opt(next,null),...pickCards(cards,x=>x===gTop?'Atas Dek (Gandalf)':undefined),...pickCards(ab)],'window',{cards,ab});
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
 S.bonus=0;S.together=false;S.spears=false;S.noQuestProg=false;S.silvanDisc=0;S.noldorDisc=0;S.tacticsDisc=0;S.dunedainDisc=0;S.valourDisc=0;S.treePeopleUsed=false;S.forthEorlingas=false;S.rallyValour=false;S.failedHidePhase=false;S.ringDrawsPhase=false;S.vanish20=false;S.knifeWorkDraw=false;S.currentQuest=null;popCause();S.phase=p;note('Fase '+phases[p]);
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
 if(ringBearer()&&has(ringBearer(),658)){
  if(oneRing()&&!oneRing().t&&(yield* yes('Weight of the Ring','Lelahkan The One Ring agar tidak membuka 1 kartu pertemuan tambahan?','Lelahkan Cincin')))exhaustOneRingSolo();
  else extraWeatherReveal++;
 }
 if(S.q===690&&!S.stage.some(x=>x.type==='Enemy'))extraWeatherReveal++;
 if(S.q===720)extraWeatherReveal+=1;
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
 if(S.cfg.detail||S.team.some(by(13))||S.hand.some(c=>[24,65,68,26,21,22,49,186,235,291,786].includes(c.i)&&!reason(c))||abilities().some(a=>a.i===783)||S.stage.some(by(151)))yield* windowActions('Awal misi','Kamu dapat memakai aksi sebelum memilih peserta.','Pilih peserta');
 let sel=[];
 while(true){
 let qPool=ready().concat(S.team.filter(x=>x.i===809&&x.t)).filter(x=>x.i!==219);
 let k=yield* ask('Pilih peserta misi','Klik karakter siap. Sisakan pembela untuk menghadapi musuh.',[opt('Kirim ke misi',null),...pickCards(qPool)],'select',{sel,job:'quest'});
 if(!k)break;
 if(!pull(sel,k))sel.push(k)
 }
 for(let h of sel){if(!noExhaustQuest(h)){h.t=true;if(has(h,712))yield* damage(h,1)}h.q=true}
 note('Peserta misi · '+(sel.map(c=>c.name).join(', ')||'tidak ada'));
 if(S.stage.some(by(635))){
  let nonF=sel.filter(h=>h.type==='Hero'&&h.sphere!=='Fellowship'&&!h.ringBearer).length;
  if(S.aside.some(by(745))&&(nonF>0&&!(yield* yes('Bill Ferny','Naikkan ancaman +'+nonF+' agar tidak mengocok 1 Ringwraith ke dek pertemuan?','+'+nonF+' Ancaman')))){S.enc.push(takeAside(745));shuffle(S.enc);note('Bill Ferny memanggil 1 Ringwraith ke dek pertemuan!')}
  else if(nonF>0)threat(nonF);
 }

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
 if(h.i===793)replies.push(optional(793,'Rhovanion Outrider: taruh 1 kemajuan di lokasi area ancaman (+1 Tekad bila belum selesai).',function*(){let ls=S.stage.filter(x=>x.type==='Location'&&!noStageProg(x)),l=ls.length===1?ls[0]:yield* pick(h.name,'Pilih lokasi di area ancaman.',ls,true);if(l){yield* progress(1,l);if(S.stage.includes(l))modify(h,'w',1,793)}},{when:()=>S.stage.some(x=>x.type==='Location'&&!noStageProg(x))}));
 }
 yield* ordered('Respons peserta misi',replies);
 if(S.cfg.detail||S.hand.some(c=>c.i===804&&!reason(c))||abilities().some(c=>[9,29,151,231].includes(c.i)))yield* windowActions('Sebelum membuka kartu','Gunakan aksi yang tersedia sebelum kartu pertemuan dibuka.','Buka pertemuan');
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
  let remProg=diff;
  for(let alLoc of [...S.stage.filter(l=>l.type==='Location'&&has(l,813)&&!noStageProg(l))]){
   if(remProg<=0)break;
   let maxPut=Math.min(remProg,locGoal(alLoc)-alLoc.p);
   if(maxPut>0&&(yield* yes('Explorer’s Almanac','Alihkan '+maxPut+' kemajuan misi ke '+alLoc.name+' lebih dulu?','Taruh '+maxPut+' kemajuan'))){
    remProg-=maxPut;yield* progress(maxPut,alLoc);
   }
  }
  if(remProg>0)yield* caused('Hasil misi',progress(remProg),'Misi',will()+' tekad − '+danger()+' ancaman. Kemajuan mengisi lokasi aktif lebih dulu.');
  for(let me of questers().filter(by(810))){me.p=(me.p||0)+1;note('Mirkwood Explorer menyimpan 1 kemajuan (total '+me.p+').')}
  if(S.q===716){let nl=S.stage.filter(x=>x.type==='Location'&&!x.unique);if(nl.length){let l=nl.length===1?nl[0]:yield* pick('Searching the Woods','Buang 1 lokasi non-unik di area ancaman.',nl,true);if(l)yield* removeField(l)}}
  if(S.q===717)heroes().forEach(untap);
  if(S.q===718){draw(2);threat(-2)}
  if(S.q===719&&S.fight.length){let e=S.fight.length===1?S.fight[0]:yield* pick('Orc Hunting','Buang 1 musuh terlibat.',S.fight,true);if(e)yield* removeField(e)}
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
 for(let nav of [...questers().filter(by(809))]){
  if(S.hand.length&&(yield* yes(nav.name,'Buang 1 kartu tangan untuk mempertahankan Lindon Navigator di meja?','Buang 1 kartu tangan'))){
   let d=yield* pick(nav.name,'Pilih kartu tangan yang dibuang.',S.hand);if(d)yield* discardFromHand(d);else yield* leave(nav,'discard');
  }else yield* leave(nav,'discard');
 }
 if(S.stage.some(by(497))&&(S.currentQuest?.i!==497||diff<=0))S.roundEngDelta=(S.roundEngDelta||0)-20;
 if(S.loc?.safe){let sf=S.loc;S.loc=null;clean(sf);S.victory.push(sf);note(sf.name+' (Safe) memberikan perlindungan dan berpindah ke Victory Display!')}
 if(S.q===397){if(locations().length)yield* splash([...S.team],1);else finish(true,'Seluruh lokasi runtuh dilewati! Kalian berhasil lolos dari Carn Dûm!')}
 if(S.ringDrawsPhase){S.ringDrawsPhase=false;for(let se of [...S.stage.filter(x=>x.type==='Enemy'&&![668,693].includes(x.i))])yield* engage(se)}
 if(S.stage.some(by(692))){
  yield* tickDoomMoriaSolo(1);
  let bal=enemies().find(by(693));
  if(bal){deal(bal);yield* enemyAttack(bal);clearShadows(bal)}
 }
 S.team.forEach(h=>h.q=false);S.currentQuest=null
}
function* travel(...v){let [c,k,j]=v;return yield* caused('Perjalanan',do_travel(...v),'Fase','Lokasi aktif berhenti menyumbang ancaman di area. Kemajuan misi akan mengisinya lebih dulu.')}
function* do_travel(){
 if(S.skipTravelRound){note('Fase Perjalanan dilewati ronde ini.');return}
 if(abilities().some(by(769)))yield* windowActions('Awal perjalanan','Mariner’s Compass siap menukar lokasi area ancaman.', 'Pilih lokasi tujuan');
 if(S.loc&&S.q!==667)return;
 if(S.loc&&S.q===667&&S.activeLoc2)return;
 let a=locations().filter(l=>l!==S.loc&&l!==S.activeLoc2&&!l.guard&&!(l.i===472&&(S.q!==387||S.progress<16))&&!(l.i===612&&locations().some(x=>x!==l))&&!(l.i===630&&(!oneRing()||oneRing().t))&&!(l.i===648&&!(S.burdenDeck?.length))&&!(l.i===728&&locations().some(by(729)))&&!(l.i===732&&!S.stage.some(x=>x.type==='Enemy'))&&(l.i!==76||heroes().some(k=>!k.t))&&(l.i!==85||S.hand.length>=2)&&(!([77,152,153,174,412,649].includes(l.i))||S.enc.length)&&(l.i!==149||S.hand.length>=1)&&(l.i!==166||l.d>=4)&&(l.i!==171||(caveTorch()&&!caveTorch().t)));
 let mustTravel=[665,666,667].includes(S.q)&&!S.loc&&a.length>0;
 let required=a.filter(by(99));let l=(required.length>1?yield* pick('The East Bight','Perjalanan wajib. Pilih salah satu lokasi ini.',required):required[0])|| (yield* pick('Pilih lokasi',mustTravel?'Perjalanan wajib di Caradhras/Hollin: pilih satu lokasi tujuan.':'Lokasi aktif berhenti menyumbang ancaman. Selesaikan lokasinya sebelum maju di misi.',a,!mustTravel,c=>(c.safe?'Safe · ':'')+(locGoal(c)-c.p)+' langkah'));
 if(!l)return;
 if(l.i===612)yield* resolveHideTestSolo(3,l.name);
 if(l.i===614)yield* resolveHideTestSolo(1,l.name);
 if(l.i===630)exhaustOneRingSolo();
 if(l.i===648&&S.burdenDeck?.length){let bc=S.burdenDeck.shift();(S.earnedFordBurdens??=[]).push(bc.i);yield* revealed(bc,null)}
 if(l.i===649)yield* reveal();
 if(l.i===700){let foe=S.enc.concat(S.ed).find(by(694))||S.enc.concat(S.ed).find(x=>x.type==='Enemy');if(foe){pull(S.enc,foe);pull(S.ed,foe);shuffle(S.enc);S.stage.push(foe)}}
 if(l.i===704&&S.enc.length){let dc=S.enc.shift();S.ed.push(dc);if(typeof dc.threat==='number'&&dc.threat>0)threat(dc.threat)}
 if((l.i===726||l.i===731)&&S.enc.concat(S.ed).some(x=>x.type==='Enemy')){let fe=yield* searchEnc(x=>x.type==='Enemy',l.name,'Tambahkan 1 musuh ke area ancaman.',true);if(fe)S.stage.push(fe)}
 if(l.i===732&&S.stage.some(x=>x.type==='Enemy')){let se=S.stage.find(x=>x.type==='Enemy');if(se)yield* engage(se)}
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
 if(l.i===611&&S.fight.some(e=>trait(e,'Nazgûl'))&&heroes().some(h=>h.t)){let rh=yield* pick(l.name,'Siapkan 1 pahlawan.',heroes().filter(h=>h.t),true);if(rh)untap(rh)}
 if(l.i===629&&handAllies().length){let al=yield* pick(l.name,'Masukkan 1 sekutu dari tangan ke permainan gratis.',handAllies(),true);if(al)yield* enter(al,S.hand)}
 if(l.i===632)for(let fe of [...S.fight]){pull(S.fight,fe);fe.eng=false;S.stage.push(fe)}
 if(l.i===633){let nu=enemies().filter(e=>!e.unique);if(nu.length){let ue=nu[0];pull(S.stage,ue);pull(S.fight,ue);ue.eng=false;(l.underEnemies??=[]).push(ue)}}
 for(let ra of S.stage.filter(by(730)))threat(1);
 while(S.loc&&ready().some(h=>match(h,'Spirit'))&&(yield* response(61,'Lelahkan karakter Spirit untuk 2 kemajuan.'))){(yield* pick('Strength of Will','Pilih karakter.',ready().filter(h=>match(h,'Spirit')))).t=true;yield* caused(61,progress(2,l))}
 for(let cb of [...S.hand.filter(by(341))])if(canEnter(cb)&&(yield* yes(cb.name,'Perjalanan selesai! Masukkan Curious Brandybuck dari tangan gratis?')))yield* enter(cb,S.hand);
 if(S.team.some(by(811))&&canSpendSphere('Spirit',1)&&(l.quest_points||0)>0&&(yield* yes('Robin Smallburrow','Bayar 1 bekal Spirit untuk menaikkan ambang pertemuan semua musuh sebesar +'+(l.quest_points||0)+' sampai akhir ronde?','Bayar 1 Spirit'))){
  spendSphere('Spirit',1);S.roundEngDelta=(S.roundEngDelta||0)+(l.quest_points||0);note('Robin Smallburrow menaikkan ambang semua musuh +'+(l.quest_points||0)+' ronde ini!');
 }
}
const orderEnemy=(a,b)=>encCost(b)-encCost(a);
function* encounter(){
 if(S.q===714){note('The Great River · Fase Pertemuan dilewati.');return}
 for(let fr of [...S.stage.filter(by(653))]){
  if(typeof S.ringLife==='number'&&S.ringLife>1&&(yield* yes(fr.name,'Kurangi 1 Nyawa Pembawa Cincin agar Fell Rider tidak langsung menghadapimu?','Kurangi 1 Nyawa')))reduceRingLifeSolo(1,fr.name);
  else yield* engage(fr);
 }
 for(let oc of [...S.stage.filter(by(694))])yield* engage(oc);
 let optMax=heroes().some(by(303))?2:1;
 for(let ePick=0;ePick<optMax;ePick++){
  let a=S.stage.filter(c=>c.type==='Enemy'&&!c.no_opt_engage&&![515,407,635,668,693].includes(c.i)&&!(c.i===636&&ringExhausted())&&S.loc?.i!==632).sort(orderEnemy);
  if(!a.length)break;
  let k=yield* pick(ePick?'Hadapi musuh tambahan (Halbarad)':'Hadapi musuh',skipEngagementChecks()?'Hanya pertemuan sukarela saat ini.':S.q===143?'Tahap Surprise Attack: ambang pertemuan semua musuh adalah 0!':'Pilih satu musuh secara sukarela. Musuh dengan ambang ≤ '+S.threat+' tetap mendekat otomatis.',a.filter(e=>(e.i!==94&&e.i!==158)||a.length===1),true,e=>encCost(e)<=S.threat&&!skipEngagementChecks()&&!has(e,269)?'Otomatis':'Sukarela');
  if(!k)break;
  yield* engage(k,true);
 }
 if(S.cfg.detail)yield* windowActions('Periksa ambang','Kamu masih bisa mengubah ancaman sebelum musuh mendekat.','Periksa musuh');
 if(!skipEngagementChecks())while(true){
 let legal=S.stage.filter(c=>c.type==='Enemy'&&!has(c,269)&&![515,407,668,693].includes(c.i)&&encCost(c)<=S.threat).sort(orderEnemy);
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
 S.inAttackers=list;
 for(let h of list){if(!noExhaustCombat(h))h.t=true;fx('strike',h,0,e)}
 for(let h of list)if(h.i===755&&h.r>=1&&(yield* yes(h.name,'Bayar 1 bekal Na’asiyah untuk mendapat +2 Serangan pada serangan ini?','+2 Serangan (1 Bekal)'))){change(h,-1);modify(h,'x',2,755)}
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
 if(S.knifeWorkDraw)draw(1);
 let replies=[];
 for(let h of attackers){
 if(h.i===4)replies.push(optional(4,'Legolas ikut mengalahkan '+e.name+'. Tambah 2 kemajuan.',function*(){yield* progress(2)}));
 if(h.i===776&&canSpendSphere('Tactics',1)&&enemies().some(o=>o!==e&&(o.traits||[]).some(tr=>trait(e,tr))))replies.push(optional(776,'Azain Silverbeard: bayar 1 bekal Tactics untuk memberi 2 luka ke musuh sesifat.',function*(){
  let cand=enemies().filter(o=>o!==e&&(o.traits||[]).some(tr=>trait(e,tr)));
  let tgt=cand.length===1?cand[0]:yield* pick(h.name,'Pilih musuh sasaran 2 luka.',cand,true);
  if(tgt){spendSphere('Tactics',1);yield* damage(tgt,2)}
 }));
 for(let a of h.a.filter(by(53)))replies.push(optional(53,h.name+' menumpas '+e.name+'. Tambah 1 kemajuan.',function*(){yield* progress(1)},{label:a.name+' · '+h.name}));
 for(let a of h.a.filter(x=>x.i===300&&!x.t))replies.push(optional(300,'Lelahkan Rohan Warhorse untuk menyiapkan '+h.name+'.',function*(){a.t=true;untap(h)}));
 if(h.i===304&&S.stage.some(x=>x.type==='Enemy'))replies.push(optional(304,'Aragorn (Tactics): tarik 1 musuh lain di area ancaman untuk langsung dihadapi.',function*(){let f=yield* pick('Aragorn','Pilih musuh.',S.stage.filter(x=>x.type==='Enemy'),true);if(f)yield* engage(f)}));
 if((e.hit_points||0)>=5)for(let sn of h.a.filter(x=>x.i===317&&!x.t))replies.push(optional(317,'Lelahkan Sword of Númenor untuk +1 bekal pada '+h.name+'.',function*(){sn.t=true;change(h,1,true)}));
 if(h.i===581&&attackers.some(x=>x!==h&&x.t))replies.push(optional(581,'Merry: siapkan 1 karakter lain yang ikut dalam serangan ini.',function*(){let o=yield* pick('Merry','Pilih rekan penyerang.',attackers.filter(x=>x!==h&&x.t));if(o)untap(o)}));
 if(trait(e,'Orc'))for(let gl of h.a.filter(by(685)))replies.push(optional(685,'Glamdring: tarik 1 kartu setelah menumpas Orc.',function*(){draw(1)}));
 }
 yield* ordered('Kemajuan setelah serangan',replies);
 for(let h of attackers.filter(x=>x.type==='Hero'&&x.a.some(a=>trait(a,'Weapon')&&!a.t))){
  if(S.deck.length&&S.loc?.i!==86&&(yield* response(265,'Foe-hammer: lelahkan Weapon pada '+h.name+' untuk menarik 3 kartu?'))){
   let w=yield* pick('Foe-hammer','Pilih Weapon yang dilelahkan.',h.a.filter(a=>trait(a,'Weapon')&&!a.t));if(w){w.t=true;draw(3)}break
  }
 }
 }
 for(let kn of knights)if(S.team.includes(kn))yield* leave(kn,'discard');
 S.inAttackers=null;
 if(S.cfg.detail)yield* windowActions('Sesudah menyerang','Gunakan aksi sebelum serangan berakhir.','Akhiri serangan')
}

function* shadow(...v){let [c,k,j]=v;return yield* caused(j.i,do_shadow(...v),'Bayangan',j.shadow_summary)}
function* do_shadow(e,defs,s){
 let un=!defs.some(h=>S.team.includes(h)),a,k;
 note('Bayangan · '+s.name+' · '+(s.shadow_summary||'tanpa efek'));fx('shadow',s);
 if(!s.shadow_summary){explain(s.name,'Bayangan',['Tidak ada efek bayangan untuk '+e.name+'.']);return}
 if(defs.some(by(777))&&canSpendSphere('Leadership',1)&&(yield* yes('Déorwine','Bayar 1 bekal Leadership untuk membatalkan efek bayangan '+s.name+'?','Batalkan (1 Leadership)'))){spendSphere('Leadership',1);note('Déorwine membatalkan efek bayangan '+s.name+'!');return}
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
   if(/Return attacking enemy to the staging area/i.test(shTxt))S.returnAfter=true;
   if(/additional attack/i.test(shTxt))S.extraAttacks.push(e);
   if(/\+3 Attack|\+3 \[Attack\]/i.test(shTxt)&&un)S.extra+=3;
   else if(/\+2 Attack|\+2 \[Attack\]/i.test(shTxt))S.extra+=2;
   else if(/\+\d+ Attack|\+X Attack/i.test(shTxt))S.extra+=1;
   else if(/Exhaust The One Ring/i.test(shTxt))exhaustOneRingSolo();
   else if(/Exhaust a character/i.test(shTxt))yield* exhaust(1,s.name);
   else if(/Deal 1 damage/i.test(shTxt)&&defs.length)yield* damage(defs[0],1);
   else if(/Raise.*threat by (\d+)/i.test(shTxt))threat(Number(RegExp.$1)||2);
  }
 }
 if(oldExtra!==S.extra){
  explain(s.name,'Bayangan',[e.name+' · Serangan '+(atk(e)+oldExtra)+' → '+(atk(e)+S.extra)],s.shadow_summary,s.i);
  if(S.extra>oldExtra&&defs.some(h=>S.team.includes(h))&&(yield* response(805,'Tides of Fate: pembela +3 Pertahanan untuk serangan ini?'))){
   let d0=defs.find(h=>S.team.includes(h));
   if(d0){
    modify(d0,'f',3,805);
    if(canSpendSphere('Tactics',2)&&(yield* yes('Tides of Fate','Bayar 2 bekal Tactics untuk menyiapkan '+d0.name+' & beri +3 Serangan?','Bayar 2 Tactics'))){spendSphere('Tactics',2);untap(d0);modify(d0,'x',3,805)}
   }
  }
 }
 if(e.i===109)yield* caused(109,leave(yield* pick(e.name,'Buang satu karakter sesudah efek bayangan.',S.team),'discard'))
}
function* enemyAttack(...v){let [c,k,j]=v;return yield* caused(c.i,do_enemyAttack(...v),'Serangan','Luka sama dengan serangan setelah efek bayangan dikurangi pertahanan pembela.')}
function* do_enemyAttack(e,wolf=false){
 S.attacking=e;S.extra=0;S.ignore=false;S.returnAfter=false;S.returnOnKill=false;S.threatPerDmg=false;e.done=true;
 if(e.i===169&&caveTorch()&&!caveTorch().t&&(yield* yes(e.name,'Lelahkan Cave Torch untuk membatalkan serangan Cavern Warg dan mengembalikannya ke area ancaman?','Batalkan serangan'))){
 yield* exhaustCaveTorch(caveTorch());pull(S.fight,e);e.eng=false;S.stage.push(e);note('Serangan Cavern Warg dibatalkan dan ia kembali ke area ancaman.');return
 }
 if(S.loc?.i===632){note('Midgewater mencegah musuh menyerang!');return}
 if(S.campaign&&S.sc===16&&S.burdenDeck?.length&&(yield* yes('Flight to the Ford (Kampanye)','Kocok kartu teratas dek Burden ke dek pertemuan untuk membatalkan serangan '+e.name+'?','Batalkan Serangan'))){
  let bc=S.burdenDeck.shift();(S.earnedFordBurdens??=[]).push(bc.i);S.enc.push(bc);shuffle(S.enc);note('Serangan '+e.name+' dibatalkan!');return
 }
 if(e.i===82||wolf||(e.i===745&&ringExhausted())){let extraCard=deal(e);if(extraCard){
 explain(e.name,'Wajib',[wolf?'Wolf Rider mendapat bayangannya sendiri.':'Musuh mendapat satu kartu bayangan tambahan.'],wolf?C[92].shadow_summary:e.effect_summary,e.i);
 yield* supportShadow(e,extraCard)}}if(e.i===95)applyEffect(95,()=>threat(1));
 let valid=()=>wolf?!S.ed.includes(e):board().includes(e);
 if(S.cfg.detail)yield* windowActions('Sebelum membela',e.name+' sudah menyerang. Kamu masih bisa menyiapkan pembela.','Pilih pembela',false,valid);
 if(!valid())return;
 let defs=[],holdTheLine=false,holdLineReady=false;
 if(S.hand.some(by(774))&&!wolf&&(yield* response(774,'Hold the Line: nyatakan hingga 3 pembela pada serangan '+e.name+'?'))){
  holdTheLine=true;
  if(canSpendSphere('Tactics',2)&&(yield* yes('Hold the Line','Bayar 2 bekal Tactics untuk menyiapkan tiap pembela yang tidak menerima luka?','Bayar 2 Tactics'))){spendSphere('Tactics',2);holdLineReady=true}
 }
 if(tired().filter(c=>c.i!==808).length&&S.hand.some(by(772))&&payable(S.hand.find(by(772)))&&(yield* response(772,'Anchor Watch: nyatakan karakter lelah sebagai pembela?'))){
  let maxAw=1+discardCount(772)-1;
  for(let aw=0;aw<Math.max(1,maxAw)&&tired().some(c=>c.i!==808&&!defs.includes(c));aw++){
   let ex=yield* pick('Anchor Watch','Pilih karakter lelah sebagai pembela ('+(aw+1)+'/'+Math.max(1,maxAw)+').',tired().filter(c=>c.i!==808&&!defs.includes(c)),aw>0);
   if(!ex)break;defs.push(ex);
  }
 }
 while(!defs.length||((S.together||holdTheLine)&&!wolf&&(holdTheLine?defs.length<3:true))){
  if(!S.team.some(h=>able(h)&&!defs.includes(h)))break;
  let h=yield* ask('Bertahan',e.name+' menyerang dengan kekuatan '+atk(e)+'. Bayangan bisa mengubah hasil.',[...pickCards(S.team.filter(able).filter(h=>!defs.includes(h)),h=>def(h)+' pertahanan'),opt(defs.length?'Cukup':'Tanpa pembela',null)],'target',{enemy:e,sel:defs});
  if(!h)break;defs.push(h);if(!noExhaustCombat(h))h.t=true;if(!S.together&&!holdTheLine||wolf)break
 }
 S.inDefenders=defs;
 if(defs.length)cue("guard",defs[0]);
 if(defs.some(h=>trait(h,'Noble'))&&S.fight.includes(e)&&(yield* response(775,'Terrible to Behold: kembalikan '+e.name+' ke area ancaman & batalkan serangannya?'))){
  pull(S.fight,e);e.eng=false;S.stage.push(e);clearShadows(e);S.inDefenders=null;note('Terrible to Behold mengembalikan '+e.name+' ke area ancaman dan membatalkan serangannya!');return
 }
 for(let h of defs)if(h.i===755&&h.r>=1&&(yield* yes(h.name,'Bayar 1 bekal Na’asiyah untuk mendapat +2 Pertahanan pada serangan ini?','+2 Pertahanan (1 Bekal)'))){change(h,-1);modify(h,'f',2,755)}
 for(let h of defs)if(has(h,712))yield* damage(h,1);
 if(defs.some(by(579))){
  let rb=defs.find(by(579)),ring=oneRing();
  if(rb.r>=1&&ring&&!ring.t&&(yield* yes('Frodo Baggins (Pelindung)','Lelahkan The One Ring & bayar 1 bekal Fellowship: serangan '+e.name+' tidak memberi luka dan ancaman naik 2?','Lindungi (Cincin)'))){
   change(rb,-1);exhaustOneRingSolo();threat(2);clearShadows(e);return
  }
 }
 for(let dHero of defs.filter(x=>x.type==='Hero'))for(let st of dHero.a.filter(by(683)))if(S.enc.length&&(yield* yes(st.name,'Buang kartu teratas pertemuan untuk melukai '+e.name+' sebesar ancamannya?'))){let dc=S.enc.shift();S.ed.push(dc);let dm=typeof dc.threat==='number'?dc.threat:0;if(dm>0&&(yield* damage(e,dm)))return}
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
 let undefPool=heroes().concat(heroes().every(h=>trait(h,'Hobbit'))?S.team.filter(by(595)):[]);
 let n=amount(),d=live().length===1?live()[0]:n?yield* pick('Penerima luka',n+' luka dari '+e.name+'.',live().length?live():undefPool,false,h=>life(h)+' nyawa'):null;
 explain(e.name,'Serangan',[desc()],S.ignore?'Efek Despair mengabaikan pertahanan.':live().length?'Pertahanan mengurangi serangan, paling rendah sampai nol.':'Tanpa pembela, satu pahlawan menerima semua luka.',e.i);
 clash([e],d||live()[0],atk(e)+S.extra,S.ignore?0:sum(live(),def),live());
 let killedChar=false,hadWarriorDef=d&&defs.includes(d)&&trait(d,'Warrior'),warriorAtk=hadWarriorDef?(C[d.i]?.attack||0):0;
 if(d){fx('strike',e,0,d);let excess=Math.max(0,n-life(d));if(e.i===93)S.trollHit=d;killedChar=yield* damage(d,n);S.trollHit=null;if(e.i===93&&excess)applyEffect(93,()=>threat(excess),'Wajib','Luka melebihi sisa nyawa. Selisihnya menaikkan ancaman.');if(e.i===168&&excess){S.progress=Math.max(0,S.progress-excess);note('Great Cave-troll mengurangi '+excess+' kemajuan misi dari kelebihan luka!')}if(S.threatPerDmg&&n>0)threat(n)}
 note(e.name+' menyerang · '+n+' luka.');
 if(killedChar&&hadWarriorDef&&warriorAtk>0&&board().includes(e)&&(yield* response(788,'Last Stand: berikan '+warriorAtk+' luka ke '+e.name+'?'))){yield* damage(e,warriorAtk)}
 if(holdLineReady)for(let hd of live())if(n===0||hd!==d)untap(hd);
 for(let dHero of live().filter(x=>x.type==='Hero'))for(let ad of dHero.a.filter(a=>a.i===766&&!a.t))if(yield* yes(ad.name,'Lelahkan Armored Destrier untuk menyiapkan '+dHero.name+' & buang 1 bayangan musuh lain?')){
  ad.t=true;untap(dHero);
  let oSh=S.fight.find(foe=>foe!==e&&foe.sh.length>0);if(oSh)S.ed.push(oSh.sh.pop());
 }
 S.inDefenders=null;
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
 if(e.i===671&&S.loc){S.loc.d=(S.loc.d||0)+1;if(S.loc.i===674&&S.loc.d>=9)finish(false,'Doors of Durin runtuh oleh serangan Howling Warg!')}
 for(let dHero of live())for(let andu of dHero.a.filter(a=>a.i===686&&!a.t))if(board().includes(e)&&(yield* yes(andu.name,'Lelahkan Andúril untuk langsung membalas menyerang '+e.name+' dengan '+dHero.name+'?'))){andu.t=true;yield* attack(e,[dHero])}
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
 if(S.loc?.i===728){note('The Argonath aktif · Fase Pertempuran dilewati!');return}
 if(S.loc?.i===632){note('Midgewater aktif · Tidak ada pertempuran di rawa!');return}
 let arch=totalArchery();
 if(arch>0){
  note('Panahan (Archery '+arch+') · Sebarkan '+arch+' luka pada karaktermu.');
  for(let m=0;m<arch&&S.team.length;m++){let t=S.team.length===1?S.team[0]:yield* pick('Archery '+arch,'Pilih karakter penerima 1 luka panah ('+(m+1)+'/'+arch+').',S.team);if(t)yield* damage(t,1)}
 }
 let oathFirst=false;
 if(S.team.some(x=>x.unique&&trait(x,'Rohan'))&&S.team.some(x=>x.unique&&trait(x,'Gondor'))&&(yield* response(293,'Oath of Eorl: serang musuh lebih dulu sebelum musuh menyerang fase ini?'))){oathFirst=true;note('Oath of Eorl! Pemain menyerang lebih dulu fase ini.')}
 if(oathFirst)yield* playerStrikePhase();
 for(let e of [...S.fight,...S.stage.filter(x=>x.i===668||x.i===693)].sort(orderEnemy))if(!(S.loc?.i===651&&trait(e,'Nazgûl')))yield* supportShadow(e,deal(e));
 let riders=[];S.extraAttacks=[];
 if(blockable().length||S.stage.some(x=>x.i===668||x.i===693)||S.cfg.detail)yield* windowActions('Awal pertempuran','Gunakan aksi sebelum musuh menyerang.','Siap bertahan');
 for(let vb of [...S.stage.filter(x=>x.i===668||x.i===693)])if(!vb.noAttackRound){yield* enemyAttack(vb);S.attacking=null}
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
 if(has(h,496)||h.noReadyRound)continue;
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
 if(h.i===72||h.i===586||h.i===596||h.musterTemp)yield* caused(h.musterTemp?294:h.i,leave(h,'discard'),'Akhir ronde',h.name+' meninggalkan permainan pada akhir ronde.');
 if(h.i===622){
  let rb=ringBearer();
  if(rb&&rb.r>=1&&(yield* yes('Gildor Inglorion','Bayar 1 bekal Fellowship untuk mempertahankan Gildor Inglorion di meja?','Bayar 1 Bekal')))change(rb,-1);
  else yield* leave(h,'discard');
 }
 if(h.cardolanTemp)yield* caused(370,leave(h,'shuffle'),'Akhir ronde','Ranger of Cardolan dikocok kembali ke dek pada akhir ronde.');
 if(has(h,116))applyEffect(116,()=>threat(2));
 if(has(h,117))yield* caused(117,damage(h,1));
 if(has(h,181))applyEffect(181,()=>threat(2))
 }
 for(let ds of [...S.team.filter(by(762))]){
  if(canSpendSphere('Leadership',1)&&(yield* yes(ds.name,'Bayar 1 bekal Leadership untuk mempertahankan Dwarven Sellsword?','Bayar 1 Leadership')))spendSphere('Leadership',1);
  else yield* leave(ds,'discard');
 }
 if(S.justiceEliminate)finish(false,'Justice Shall Be Done! Pengorbanan berakhir di penghujung ronde.');
 if(heroes().some(by(308))&&S.hand.length){note('Erestor (Wajib) · Membuang seluruh '+S.hand.length+' kartu tangan pada akhir ronde.');while(S.hand.length)S.bin.push(S.hand.pop())}
 for(let bs of [...S.fight.filter(e=>has(e,750))]){pull(S.fight,bs);bs.eng=false;S.stage.push(bs);note('Black Steed membawa '+bs.name+' kembali ke area ancaman.')}
 if(S.sc===16)reduceRingLifeSolo(1,'Akhir ronde Flight to the Ford');
 if(S.q===627){
  if(S.progress>=1&&(!S.aside.some(by(745))||(yield* yes('Into the Wild','Kurangi 1 kemajuan misi agar tidak mengocok 1 Ringwraith ke dek pertemuan?','Kurangi 1 kemajuan'))))S.progress=Math.max(0,S.progress-1);
  else if(S.aside.some(by(745))){S.enc.push(takeAside(745));shuffle(S.enc)}
 }
 if(S.q===715){
  S.ed.push(takeAside(727),takeAside(721));shuffle(S.ed);S.enc.push(...S.ed.splice(0));
  let st3=yield* ask('Amon Hen · Pilih Tahap 3A','Rombongan berpencar! Pilih misi pencarianmu di Amon Hen:',[716,717,718,719].map(id=>opt(C[id].name,id,C[id],C[id].effect_summary)));
  S.q=st3||716;S.progress=0;fx('quest',null,0);note('Tahap 3 · '+C[S.q].name+'!');
  if(danger()<4)yield* reveal();
 }
 pushCause('Akhir ronde','Durasi','Bonus ronde seperti Forest Spider dan Mendor’s Support berakhir.');for(let c of board().concat(gear()))Object.assign(c,{used:false,done:false,hit:false,rush:0,support:0,roundW:0,roundX:0,roundF:0,noExhaustQuest:false,noAttackRound:false,noReadyRound:false,zeroStatsRound:false,lustZeroW:false,wargEngDelta:0,locProgRound:0,caregiverUsed:0,threatRaisedRound:false});
 popCause();cue('refresh');S.round++;S.allyPlayed=false;S.support=false;S.qProgRound=0;S.engagedThisRound=false;S.noQuestThreat=false;S.skipQuestRound=false;S.skipTravelRound=false;S.zeroEngRound=false;S.roundEngDelta=0;S.roundArcheryBonus=0;S.furiousDefDrop=false;S.forbiddenUsed=false;S.decipherRound=0;S.weatherSurgedRound=false;S.undeadSurgedRound=false
}
function init(cfg){
 let {d,sc,easy,camp,seed}=cfg;
 S={cfg,seed,uid:0,d,sc,easy,round:1,phase:0,team:[],dead:[],stage:[],fight:[],hand:[],log:[],fx:[],enc:[],bin:[],ed:[],victory:[],iron:[],wolves:[],aside:[],extraAttacks:[],encounterSetAside:[],orcDeck:[],captured:[],questCaptured:[],questGear:[],currentQuest:null,favorValar:null,q:START_QUEST[sc],bonus:0,progress:0,qProgRound:0,noQuestProg:false,setting:true,campaign:!!camp};
 S.team=heroSet(cfg).map(card);S.threat=Math.max(0,sum(S.team,h=>h.threat_cost)+(camp?.penalty||0)-(camp?.threatReduction||0));
 if(isSaga(sc)){
  let rb=card(cfg.ringBearer||camp?.ringBearer||578);rb.ringBearer=true;rb.a.push(card(743));
  S.team.unshift(rb);
 }
 if(easy)S.team.forEach(c=>c.r++);
 for(let den of heroes().filter(by(753)))den.r+=2;
 S.deck=listFor(cfg).map(card);
 if(S.deck.some(by(322)))S.encounterSetAside=[card(323),card(323),card(323)];
 if(camp&&camp.include!==false&&((sc>0&&sc<=2)||camp.support))S.deck.push(card(132));
 for(let bid of (camp?.boons||[]))if(bid===187||(bid>=540&&bid<=576)||[683,684,685,686].includes(bid))S.deck.push(card(bid));
 shuffle(S.deck);draw(camp&&sc===14?5:6);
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
 // MEC109 Saga Scenarios Setup (sc = 14..19)
 if(sc===14){
  asideAll([612]);
  let be=S.enc.find(by(608))||card(608);pull(S.enc,be);S.loc=be;
  let br=S.enc.find(by(616));if(br)S.stage.push(pull(S.enc,br));
  if(camp){
   let rb=ringBearer();if(rb&&!has(rb,621))rb.a.push(card(621));
   S.stage.push(card(623));S.enc.push(card(622),card(624));
  }
 }
 if(sc===15){
  asideAll([745,744,632,630]);
  for(let id of [629,635]){let x=S.enc.find(by(id))||card(id);pull(S.enc,x);S.stage.push(x)}
 }
 if(sc===16){
  asideAll([744,649]);
  S.ringLife=15;S.burdenDeck=shuffle([658,659,660,661,662].map(card));
  let rb=ringBearer();if(rb)rb.a.push(card(647));
  let lb=S.enc.find(by(648))||card(648);pull(S.enc,lb);S.stage.push(lb);
  let fr=S.enc.find(by(653));if(fr)S.stage.push(pull(S.enc,fr));
 }
 if(sc===17){
  asideAll([687,673,674,668]);
 }
 if(sc===18){
  asideAll([693,699,700,692]);
  let dm=takeAside(692);dm.d=10;S.stage.push(dm);
  let loc=S.enc.find(x=>x.type==='Location');if(loc)S.stage.push(pull(S.enc,loc));
  if(camp){S.enc.push(card(709),card(710));S.stage.push(card(711),card(712))}
 }
 if(sc===19){
  asideAll([721,727,726]);
  for(let id of [728,729]){let x=S.enc.find(by(id))||card(id);pull(S.enc,x);S.stage.push(x)}
  if(camp)S.enc.push(card(741),card(742));
 }
 shuffle(S.enc);
}
function* setup(...v){let [c,k,j]=v;return yield* caused('Persiapan skenario',do_setup(...v),'Aturan',undefined)}
function* do_setup(){
 let camp=S.cfg.camp;
 let startChoice=yield* ask('Tangan awal','Simpan enam kartu ini atau tukar semuanya satu kali sebelum memulai.',[opt('Mulai bermain',false),opt('Tukar semua kartu',true),...(heroes().some(by(760))?[opt('Galdor: Ganti sebagian kartu','galdor')]:[])],'start');
 if(startChoice==='galdor'){
  let discCnt=0;
  while(S.hand.length){
   let d=yield* pick('Galdor of the Havens','Pilih kartu tangan awal yang ingin diganti ('+discCnt+' dipilih).',S.hand,true);
   if(!d)break;S.bin.push(pull(S.hand,d));discCnt++;
  }
  if(discCnt>0)draw(discCnt);
 }else if(startChoice){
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
 // MEC109 Saga Campaign Setup Prompts
 if(S.sc>=14&&camp){
  if((camp.boons||[]).includes(622)&&!S.team.some(by(622)))S.team.push(card(622));
  if((camp.burdens||[]).includes(623)&&!S.stage.some(by(623))&&S.hand.length){S.stage.push(card(623));S.bin.push(S.hand.pop())}
  if(S.sc===16&&camp.earnedBreeTitle&&!gear().some(a=>a.i>=640&&a.i<=643)){
   let tCard=yield* pick('Gelar Pahlawan Bree','Pilih 1 Boon Permanen hasil kemenangan di Weathertop.',[640,641,642,643].map(card));
   let hPool=heroes().filter(h=>!h.ringBearer);
   if(tCard&&hPool.length){let th=yield* pick('Pasang '+tCard.name,'Pilih pahlawan penerima '+tCard.name+'.',hPool);if(th)yield* attach(th,tCard)}
  }
  if(S.sc===17){
   let arts=[683,684,685,686].filter(id=>!S.hand.some(by(id))&&!S.deck.some(by(id)));
   if(arts.length){
    let chosen=yield* pick('Pusaka Rivendell','Pilih 1 kartu Boon pusaka untuk tangan awalmu (sisanya dikocok ke dek).',arts.map(card));
    if(chosen){S.hand.push(chosen);(S.gainedBoons??=[]).push(...arts);for(let aid of arts)if(aid!==chosen.i)S.deck.push(card(aid));shuffle(S.deck)}
   }
  }
  if(S.sc===19){
   let gifts=[737,738,739,740].filter(id=>!(camp.removedBoons||[]).includes(id)&&!gear().some(by(id)));
   if(gifts.length){
    let gCard=yield* pick('Hadiah Galadriel','Pilih 1 hadiah dari Lothlórien untuk dipasang pada pahlawanmu.',gifts.map(card));
    if(gCard){let th=yield* pick('Pasang '+gCard.name,'Pilih pahlawan.',heroes());if(th){yield* attach(th,gCard);(S.gainedBoons??=[]).push(gCard.i)}}
   }
  }
 }
 S.setting=false;note(scenarios[S.sc]+' · '+deckTitle(S.cfg))
}
function* game(cfg){
 init(cfg);
 if(cfg.explain){Object.assign(S,{tracing:true,traces:[],batch:0,causes:[]});traceChanges()}
 try{
 if(S.threat>=50)threat(0);
 yield* setup();
 for(;;){
 yield* phase(0);let preDrawLen=S.hand.length;applyEffect('Bekal ronde '+S.round,()=>{for(let h of heroes())if(!has(h,496))change(h,1+(h.i===302&&S.fight.length>=2?1:0)+(has(h,824)&&outlandsFourSpheres()?1:0));draw(1+(S.team.some(by(191))&&S.team.filter(x=>trait(x,'Dwarf')).length>=5?1:0)+(heroes().some(by(308))?3:0)+(heroes().some(by(757))?1:0))},'Fase','Setiap pahlawan aktif mendapat 1 bekal. Pemain menarik 1 kartu.');
 if(heroes().some(by(757))&&S.hand.length>preDrawLen){
  let drawnCards=S.hand.slice(preDrawLen);
  let dc=drawnCards.length===1?drawnCards[0]:yield* pick('Círdan the Shipwright','Pilih 1 dari kartu yang baru ditarik untuk dibuang.',drawnCards);
  if(dc)yield* discardFromHand(dc);
 }
 for(let h of heroes())if(has(h,134))applyEffect(134,()=>change(h,1));
 if(cfg.detail)yield* windowActions('Akhir fase bekal','Gunakan aksi sebelum fase Persiapan.','Ke persiapan');
 yield* phase(1);
 yield* windowActions('Persiapan',()=>S.hand.some(c=>!reason(c))||gandalfTopCard()?'Pilih kartu berpendar untuk dimainkan. Bekal yang tersisa bisa disimpan.':'Tidak ada kartu tangan yang bisa dimainkan. Periksa kemampuan atau lanjut ke misi.','Lanjut ke misi',true);
 if(S.q===664){
  let rev4=S.deck.splice(0,4);
  if(rev4.length){
   let pFree=yield* pick('The Council of Elrond (1/3 · Mainkan Gratis)','Pilih 1 dari '+rev4.length+' kartu teratas untuk dimainkan dengan biaya 0.',rev4);
   if(pFree){
    pull(rev4,pFree);
    if(pFree.type==='Ally'&&canEnter(pFree))yield* enter(pFree,[pFree]);
    else if(pFree.type==='Attachment'&&targets(pFree)?.length){let tg=yield* pick(pFree.name,'Pilih sasaran.',targets(pFree));if(tg)yield* attach(tg,pFree);else S.hand.push(pFree)}
    else S.hand.push(pFree);
   }
   if(rev4.length){let pHand=rev4.length===1?rev4[0]:yield* pick('The Council of Elrond (2/3 · Ke Tangan)','Pilih 1 kartu untuk ditambahkan ke tangan.',rev4);if(pHand){pull(rev4,pHand);S.hand.push(pHand)}}
   if(rev4.length){let pBin=rev4.length===1?rev4[0]:yield* pick('The Council of Elrond (3/3 · Buang)','Pilih 1 kartu untuk dibuang (sisanya dikocok ke dek).',rev4);if(pBin){pull(rev4,pBin);S.bin.push(pBin)}}
   if(rev4.length){S.deck.push(...rev4);shuffle(S.deck)}
  }
  if(yield* yes('The Council of Elrond','Kocok beban Lust for the Ring ke dek pertemuan alih-alih menaikkan ancaman +5?','Kocok Lust for the Ring')){S.enc.push(takeAside(687));shuffle(S.enc)}
  else threat(5);
  S.q=665;S.progress=0;fx('quest',null,0);note('Dewan Elrond selesai! Melaju ke Tahap 2 · The Nine Walkers!');
  S.loc=takeAside(673);while(danger()<2&&S.enc.length)yield* reveal();
 }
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
 const startSc=campStartSc(camp),lastSc=campLastSc(camp);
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
 }else if(sc===14){
  let keptUnderhill=liveItems.some(([bid])=>bid===621);
  if(!keptUnderhill&&!camp.boons.includes(622)){camp.boons.push(622);gained.push(622)}
  else if(keptUnderhill)gained.push(621);
  if(!camp.burdens.includes(624)){camp.burdens.push(624);gained.push(624)}
 }else if(sc===15){
  camp.earnedBreeTitle=true;
 }else if(sc===16){
  for(let fb of (state.earnedFordBurdens||[]))if(!camp.burdens.includes(fb)){camp.burdens.push(fb);gained.push(fb)}
 }else if(sc===17){
  if(gear().some(by(687))&&!camp.burdens.includes(687)){camp.burdens.push(687);gained.push(687)}
 }else if(sc===18){
  let balInPlay=state.stage.some(by(693))||state.fight.some(by(693));
  let addB=balInPlay?[709,710,711,712]:[709,712];
  for(let mb of addB)if(!camp.burdens.includes(mb)){camp.burdens.push(mb);gained.push(mb)}
 }else if(sc===19){
  camp.completed=true;
  if(state.fallenHeroId&&!camp.fallen.includes(state.fallenHeroId))camp.fallen.push(state.fallenHeroId);
  if(!camp.burdens.includes(741)){camp.burdens.push(741);gained.push(741)}
  let capCand=live.find(h=>!h.ringBearer&&h.name!=='Aragorn');
  if(capCand)camp.captiveHeroes=[capCand.i];
 }
 if(state.removedBoons?.length){
  camp.removedBoons=[...new Set([...(camp.removedBoons||[]),...state.removedBoons])];
  camp.boons=camp.boons.filter(id=>!state.removedBoons.includes(id));
 }
 if(state.removedBurdens?.length)camp.burdens=camp.burdens.filter(id=>!state.removedBurdens.includes(id));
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
 const hero=r.base[j],dead=r.camp.fallen.includes(hero),freeSwap=isAngmarFreeSwap(r.camp,r.sc);
 const swapped=r.ids.some((h,k)=>k!==j&&!r.camp.fallen.includes(r.base[k])&&h!==r.base[k]);
 if(!dead&&!freeSwap&&(swapped||r.fallback.includes(hero)))return [];
 return campaignHeroIds(r.camp,r.sc).filter(i=>!r.camp.fallen.includes(i)&&!r.ids.includes(i)&&(freeSwap||!r.base.includes(i)||i===hero))
}
function chooseMember(r,j,i){
 if(!eligible(r,j).includes(i))throw Error('Pahlawan ini tidak tersedia untuk posisi tersebut.');
 r.ids[j]=i
}
function penaltyFor(r){
 if(isAngmarFreeSwap(r.camp,r.sc)){
  const forcedDeadSwaps=r.ids.filter((id,j)=>id!==null&&id!==r.base[j]&&r.camp.fallen.includes(r.base[j])).length;
  return r.camp.penalty+forcedDeadSwaps+r.fallback.length
 }
 return r.camp.penalty+r.ids.filter((id,j)=>id!==null&&id!==r.base[j]).length+r.fallback.length
}
function nextConfig(r,seedValue){
 const startSc=campStartSc(r.camp),lastSc=campLastSc(r.camp);
 const freeSwap=isAngmarFreeSwap(r.camp,r.sc);
 if(r.sc<=startSc||r.sc>lastSc||r.camp.log.length!==r.sc-startSc)throw Error('Bab tujuan tidak valid.');
 validateHeroes(r.ids);
 if(r.ids.some(id=>r.camp.fallen.includes(id)))throw Error('Pahlawan gugur tidak boleh kembali.');
 const voluntary=r.ids.filter((i,j)=>i!==r.base[j]&&!r.camp.fallen.includes(r.base[j]));
 if(!freeSwap&&(voluntary.length>1||r.ids.some((id,j)=>id!==r.base[j]&&r.base.includes(id))))throw Error('Hanya satu pahlawan yang boleh diganti secara sukarela.');
 const camp={...r.camp,heroes:[...r.ids],penalty:penaltyFor(r)};
 // If the recorded prisoner retired, keep the original log and use the normal random draw.
 return setupRoster({party:[...r.ids],camp,sc:r.sc,build:'custom',list:[...r.list],customName:r.name,easy:r.easy,detail:r.detail,attempt:1,seed:seedValue})
}

