// @lotr/engine/runtime/coop-game — Headless 2–4 Seat Cooperative Rules Generator & Campaign Carryover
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
 blocked=c=>!!c.t||has(c,115)||[195,219,343,808].includes(c.i)||!!(S?.attacking?.i===694&&c.type==='Ally')||!!(S?.attacking?.i===722&&c.type==='Ally'&&(c.hit_points||0)<3)||!!(S?.attacking?.i===744&&wp(c)<=1),active=()=>S.team.concat(field()),unique=c=>!c.unique||!active().concat(gear()).some(k=>(k.source?.name||k.name)===(c.source?.name||c.name)),
 encounter=i=>C[i]?.category==='encounter',stock=(p,c)=>ownH(p).filter(h=>match(h,c.sphere,c)),funds=(p,c)=>sum(stock(p,c),h=>h.r),
 canPay=(p,c)=>stock(p,c).length&&funds(p,c)>=(c.cost==='X'?1:c.i===207?1:c.i===215&&seat(p).deck.length>=2?Math.max(0,effectiveCost(c,p)-2):c.i===820?Math.max(0,effectiveCost(c,p)-free(p).filter(h=>trait(h,'Healer')).length):effectiveCost(c,p)),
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
 let a=ids.map(i=>piece(i,p));for(let h of a)h.r=+easy+(h.i===753?2:0);S.team.push(...a);
 const deck=list.map(i=>piece(i,p));if(camp?.support&&support!==false)deck.push(piece(132,p));
 for(let bid of (camp?.boons||[]))if(bid===187||bid>=540)deck.push(piece(bid,p));
 const encounterSetAside=deck.some(by(322))?[piece(323,p),piece(323,p),piece(323,p)]:[];
 shuffle(deck);S.players.push({deck,hand:deck.splice(0,camp&&sc===14?5:6),dead:[],bin:[],iron:[],captured:[],encounterSetAside,favorValar:null,threat:Math.max(0,sum(a,c=>c.threat_cost)+(camp?.penalty||0)+(camp?.personal?.[p]||0)-(camp?.threatReduction||0))})
 });
 if(isSaga(sc)){
  let rb=piece(config.ringBearer||camp?.ringBearer||578,first);rb.ringBearer=true;rb.r=+easy;rb.a.push(piece(743,first));
  S.team.unshift(rb);
 }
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
 // MEC109 Saga Scenarios Setup (Co-op 2–4P, sc = 14..19)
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
  for(let k=0;k<n;k++){let fr=S.enc.find(by(653));if(fr)S.stage.push(pull(S.enc,fr))}
 }
 if(sc===17){
  asideAll([687,673,674,668]);
 }
 if(sc===18){
  asideAll([693,699,700,692]);
  let dm=takeAside(692);dm.d=10;S.stage.push(dm);
  for(let k=0;k<n;k++){let loc=S.enc.find(x=>x.type==='Location'&&!S.stage.some(y=>y.i===x.i));if(loc)S.stage.push(pull(S.enc,loc))}
  if(camp){S.enc.push(card(709),card(710));S.stage.push(card(711),card(712))}
 }
 if(sc===19){
  asideAll([721,727,726]);
  for(let id of [728,729]){let x=S.enc.find(by(id))||card(id);pull(S.enc,x);S.stage.push(x)}
  if(camp)S.enc.push(card(741),card(742));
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
 if(S.firstLocked&&live(S.first))return;
 S.first=n;
 for(let id of [131,398,622]){let m=S.team.find(by(id));if(m){m.ctrl=n;for(let a of m.a)a.ctrl=n}}
 let rb=ringBearer();if(rb&&!S.ringSetAside){rb.ctrl=n;for(let a of rb.a)a.ctrl=n}
}
function exhaustOneRing2(){
 let r=oneRing();if(!r||r.t)return false;
 r.t=true;tell('The One Ring dilelahkan.',743);
 for(let h of heroes().filter(x=>has(x,687))){for(let q of order())threat2(q,1,'Lust for the Ring');h.lustZeroW=true}
 return true
}
function reduceRingLife2(n,why='Luka Morgul'){
 if(typeof S.ringLife!=='number'||n<=0)return;
 S.ringLife=Math.max(0,S.ringLife-n);
 tell(why+' · Nyawa Pembawa Cincin −'+n+' → '+S.ringLife+'/15.',647);
 if(S.ringLife<=0)win(false,'Nyawa Pembawa Cincin mencapai 0!')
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
 if(n>0)for(let sam of S.team.filter(by(795)))sam.threatRaisedRound=true;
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
 if(has(c,647)||(byEffect&&(S?.stage?.some(by(447))||has(c,554))))return;
 let v=Math.min(n,c.d);c.d-=v;if(v){cue('heal',c,v);tell(c.name+' pulih '+v+' luka.');
 if(byEffect&&c.d>0&&S.team.some(by(245))){c.d--;cue('heal',c,1);tell('Elrond · '+c.name+' pulih +1 luka tambahan!',245)}}
}
function* millCard2(p,c){
 if(!c)return;
 let s=seat(p);toss(c);tell(label(p)+' membuang dari dek · '+c.name+'.');
 if(p===S.first)for(let fs of S.stage.filter(by(430)))fs.r=(fs.r||0)+1;
 if(S.sc===7&&!s.deck.length)eliminate(p);
 if((c.i===196||c.i===821)&&unique(c)&&(yield* yn(p,c.name,'Ered Luin Miner terbuang dari dek! Masukkan langsung ke permainan?','Masukkan'))){yield* enter2(p,pull(s.bin,c),'mill');return}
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
 while(restrictedSlots(h)>2)yield* detach2(yield* pick(h.ctrl,'Batas Restricted','Maksimal dua slot Restricted. Pilih yang dilepas.',h.a.filter(restricted)));
 if(a.i===767&&h.type==='Hero'&&h.d>0)heal2(h,1);
 if(h.type==='Hero'&&trait(a,'Signal')){
  for(let rm of gear().filter(x=>x.i===771&&!x.t))if(live(rm.ctrl)&&(yield* yn(rm.ctrl,rm.name,'Lelahkan Rune-master untuk +1 bekal ke '+h.name+'?'))){rm.t=true;giveRes2(h,1)}
 }
}
function* pay2(p,c,n=c.cost){
 S.lastSinglePayer=null;
 if(!n)return;
 if(c.i===764){
  let sp=singleHeroPool(c,p),h=sp.length===1?sp[0]:yield* pick(p,c.name,'Knight of the White Tower wajib dibayar penuh dari satu pahlawan.',sp);
  if(!h)throw Error('Bekal tunggal tidak mencukupi');
  h.r-=n;S.lastSinglePayer=h;return
 }
 let pool=stock(p,c).filter(h=>h.r);
 if(c.i===50){for(let h of pool)h.r--;return}
 if(pool.length>1&&sum(pool,h=>h.r)>n){
 let h=yield* ask(p,'Bayar '+n+' bekal',c.name+' · Pilih sumber atau gunakan pembayaran otomatis.',[choose('Bayar otomatis',null),...options(pool),choose('Atur tiap bekal','manual')]);
 if(h==='manual'){let payers=new Set();while(n-->0){let a=pool.filter(x=>x.r),x=a.length===1?a[0]:yield* pick(p,'Pilih sumber bekal',c.name+' · Sisa '+(n+1)+' bekal.',a);x.r--;payers.add(x)}if(payers.size===1)S.lastSinglePayer=[...payers][0];return}
 if(h){pool=[h,...pool.filter(x=>x!==h)]}
 }
 let payers=new Set();
 for(let h of pool){let k=Math.min(n,h.r);if(k){h.r-=k;n-=k;payers.add(h)}if(!n)break}
 if(n)throw Error('Bekal tidak mencukupi');
 if(payers.size===1)S.lastSinglePayer=[...payers][0];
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
 if((c.ringBearer||has(c,743))&&!S.ringSetAside)win(false,'Pembawa Cincin meninggalkan permainan! The One Ring jatuh ke tangan Musuh.');
 if((c.i===398||c.i===399)&&!c.underRescue)win(false,c.name+' meninggalkan permainan.');
 if(c.i===131&&S.sc<2)win(false,'Mendor meninggalkan permainan.');
 if(c.i===131&&S.sc>=3)S.mendorRemoved=true;
 if(dead){
  for(let a of [...gear().filter(by(602))])yield* detach2(a);
  for(let h of heroes().filter(x=>x!==c&&has(x,742)))threat2(h.ctrl,2,'Ill Fate');
  let obg=S.stage.find(by(711));if(obg&&heroes().filter(x=>x!==c).length){pull(S.stage,obg);yield* attach2(heroes().find(x=>x!==c),obg)}
  for(let h of ownH(p).filter(x=>x!==c&&has(x,711))){h.t=true;h.noReadyRound=true}
 }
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
 let activeLoc=S.loc===c,hadMathom=c.type==='Location'&&c.a.filter(by(286)).length,hadProv=c.type==='Location'&&c.a.some(by(316)),hadElfStone=c.type==='Location'&&c.a.some(by(597)),hadVigil=c.type==='Enemy'&&c.a.some(by(334)),origThreat=c.threat||0,origLocDmg=c.d||0,underFoes=c.underEnemies?.splice(0)||[],capCards=c.captured?.splice(0)||[];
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
  // MEC109 Location explored responses & forced triggers (Co-op)
  if(c.i===608)for(let q of order()){let hc=hobbitHeroCount(q);if(hc)draw2(q,hc)}
  if(c.i===612)win(true,'Bucklebury Ferry berhasil diseberangi! Kalian lolos dari kejaran Black Riders!');
  if(c.i===649)for(let fe of [...S.fight])yield* remove2(fe);
  if(c.i===673&&origLocDmg>0)for(let q of order())for(let m=0;m<origLocDmg&&mine(q).length;m++)yield* hurt2(ownH(q)[0]||mine(q)[0],1);
  if(c.i===674)win(true,'Gerbang Durin terbuka! Rombongan memasuki tambang Moria!');
  if(c.i===675&&origLocDmg>0)yield* exhaust2(S.first,origLocDmg,c.name);
  if(c.i===676&&origLocDmg>0)for(let q of order())threat2(q,origLocDmg,c.name);
  if(c.i===677&&origLocDmg>0)for(let q of order()){let sh=seat(q).hand;for(let m=0;m<origLocDmg&&sh.length;m++)toss(sh.splice(Math.floor(rand()*sh.length),1)[0])}
  if(c.i===678&&origLocDmg>0){let left=origLocDmg;while(left-->0){let al=allies().find(x=>x.type==='Ally');if(al)yield* leave2(al,'discard')}}
  if(c.i===699){
   let balrog=enemies().find(by(693)),sacPool=heroes().filter(h=>!h.ringBearer&&!has(h,743));
   if(balrog&&sacPool.length&&(yield* yn(S.first,'The Great Bridge','Korbankan 1 Pahlawan untuk melukai The Balrog dan menghapus Indestructible?','Korbankan Pahlawan'))){
    let sh=yield* pick(S.first,'You Cannot Pass!','Pilih Pahlawan yang menahan The Balrog.',sacPool);
    if(sh){let dmg=sh.threat_cost||10;yield* leave2(sh,'dead');balrog.lostKeywords=true;yield* hurt2(balrog,dmg)}
   }
  }
  if(c.i===703&&S.enc.length){let top=S.enc.shift();if(top.type==='Location')S.stage.push(top);else S.ed.push(top)}
  if(c.i===727){let bPool=[...S.stage,...S.enc,...S.ed].filter(x=>x.category==='burden');if(bPool.length){let rm=bPool[0];pull(S.stage,rm);pull(S.enc,rm);pull(S.ed,rm);(S.removedBurdens??=[]).push(rm.i);shuffle(S.enc)}}
  if(c.i===729)yield* splash2([...tired()],1);
 }
 if(underFoes.length)for(let uf of underFoes)S.stage.push(uf);
 if(c.i===629){
  let found=0,need=order().length;
  while(found<need&&S.enc.length){let tc=S.enc.shift();if(tc.type==='Enemy'){found++;yield* engage2(tc,S.first)}else S.ed.push(tc)}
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
 if(hadElfStone&&activeLoc){let s1=seat(S.first),als=s1.hand.filter(x=>x.type==='Ally'&&unique(x));if(als.length){let al=yield* pick(S.first,'Elf-stone','Masukkan 1 sekutu dari tangan ke permainan gratis.',als,true);if(al)yield* enter2(S.first,pull(s1.hand,al),'search')}}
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
 if(c.type==='Enemy'&&toughnessOf(c)>0){
  n=Math.max(0,n-toughnessOf(c));
  if(n<=0){tell(c.name+' menahan semua luka berkat Toughness '+toughnessOf(c)+'.',c.i);return false}
 }
 if(has(c,647)&&S.team.includes(c)){reduceRingLife2(n,'An Evil Wound');return false}
 if(c.type==='Hero'&&S.team.includes(c)){
  let dori=S.team.find(x=>x.i===194&&!x.t);
  if(dori&&(yield* yn(dori.ctrl,'Dori',c.name+' akan menerima '+n+' luka. Lelahkan Dori untuk menanggungnya?','Alihkan'))){
   dori.t=true;tell('Dori menanggung '+n+' luka menggantikan '+c.name+'!',194);return yield* hurt2(dori,n,troll)
  }
 }
 if(S.team.includes(c)){
  for(let vgHost of S.team.filter(x=>x!==c&&has(x,785)&&life(x)>1))if(n>0&&live(vgHost.ctrl)&&(yield* yn(vgHost.ctrl,'Vigilant Guard','Alihkan 1 luka dari '+c.name+' ke '+vgHost.name+'?','Alihkan 1 luka'))){n--;yield* hurt2(vgHost,1,troll)}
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
 if(c.i===668&&c.d>=6&&S.capturedRingBearer){
  let rb=S.capturedRingBearer;S.capturedRingBearer=null;S.ringSetAside=false;rb.ctrl=S.first;rb.t=true;rb.d=1;for(let a of rb.a)a.ctrl=S.first;S.team.push(rb);
  tell('Watcher in the Water terluka parah! '+rb.name+' berhasil diselamatkan!',668)
 }
 if(c.type==='Hero'&&S.team.includes(c)&&life(c)>0){
  let gw=S.stage.find(by(712));if(gw){pull(S.stage,gw);yield* attach2(c,gw)}
 }
 if(c.i===588&&S.team.includes(c)&&life(c)>0&&c.t){c.t=false;tell('Boromir siap kembali setelah menerima luka!',588)}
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
   if(S.q===690)S.moriaKills=(S.moriaKills||0)+1;
   if(S.q===628&&!enemies().some(x=>trait(x,'Nazgûl')))win(true,'Seluruh Nazgûl dipukul mundur dari Weathertop!');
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
 let wasHigher=encCost(e,p)>seat(p).threat;
 pull(S.stage,e);pull(S.fight,e);S.fight.push(e);e.ctrl=p;seat(p).engagedThisRound=true;cue('engage',e);tell(e.name+' menghadapi '+label(p)+'.',e.i);
 if(wasHigher){
  for(let sam of ownH(p).filter(by(580))){sam.t=false;sam.roundW=(sam.roundW||0)+1;sam.roundX=(sam.roundX||0)+1;sam.roundF=(sam.roundF||0)+1;tell('Sam Gamgee siap kembali & +1/+1/+1 ronde ini!',580)}
  for(let pip of ownH(p).filter(by(583)))draw2(p,1);
 }
 if(optionalEng&&S.q===689)yield* tickDoomMoria2(1);
 if([665,666,667].includes(S.q)&&S.loc){
  S.loc.d=(S.loc.d||0)+1;
  if(S.loc.i===674&&S.loc.d>=9)win(false,'Doors of Durin menerima 9 token kerusakan dan runtuh!');
 }
 if(e.i===669){while(S.enc.length){let tc=S.enc.shift();if(tc.type==='Enemy'&&trait(tc,'Warg')){yield* engage2(tc,p);break}else S.ed.push(tc)}}
 if(e.i===672&&!S.setting)yield* reveal2();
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
function* tickDoomMoria2(n=1){
 let dm=S.stage.find(by(692));
 if(dm&&(dm.d||0)>0){
  dm.d=Math.max(0,dm.d-n);tell('Doom, Doom, Doom · Sisa '+dm.d+' token.',692);
  if(dm.d===0&&S.aside.some(by(693))){let b=takeAside(693);S.stage.push(b);cue('reveal',b);tell('THE BALROG OF MORIA MUNCUL DI AREA ANCAMAN!',693)}
 }
}
function* triggerFrodosChoice2(p,fc){
 if(!fc)return;
 pull(S.enc,fc);pull(S.ed,fc);pull(S.aside,fc);
 S.ringSetAside=false;changeFirst(p);S.firstLocked=true;
 if(S.setAsideRingBearer){let rb0=S.setAsideRingBearer;S.setAsideRingBearer=null;rb0.ctrl=p;for(let a of rb0.a)a.ctrl=p;S.team.push(rb0)}
 let rb=ringBearer();if(rb&&!has(rb,721)){fc.ctrl=p;rb.a.push(fc)}
 S.q=720;S.progress=0;cue('quest',C[720]);
 S.stage.push(takeAside(726));
 tell('Frodo’s Choice! '+label(p)+' memegang Pembawa Cincin di Tahap 4 (Parth Galen)!',721)
}
function* resolveHideTest2(p,x,why='Hide'){
 if(!live(p))return true;
 let need=Math.max(0,x-(S.loc?.i===609?1:0)+foes(p).filter(by(617)).length);
 if(need<=0){
  if(S.q===607){let nl=locations().find(l=>!l.unique);if(nl)yield* progress2(2*order().length,nl)}
  return true
 }
 let a=free(p),sel=a.length?yield* selectMany(p,'Uji Hide '+need,a,'Selesaikan Hide',ls=>why+' · Tekad bersembunyi '+sum(ls,h=>wp(h)+(S.loc?.i===613?1:0))+' (buang '+need+' kartu pertemuan)'):[];
 for(let h of sel)h.t=true;
 let hideWP=sum(sel,h=>wp(h)+(S.loc?.i===613?1:0)),disc=[];
 for(let m=0;m<need;m++){
  if(!S.enc.length&&S.ed.length)S.enc=shuffle(S.ed.splice(0));
  let dc=S.enc.shift();if(dc){disc.push(dc);S.ed.push(dc)}
 }
 let hideThr=sum(disc,d=>typeof d.threat==='number'?d.threat:0)+2*S.stage.filter(by(614)).length+(S.q===606?mine(p,allies()).filter(x=>x.type==='Ally').length:0);
 if(hideWP>=hideThr){
  tell(label(p)+' · Uji Hide '+need+' BERHASIL ('+hideWP+' vs '+hideThr+')!');
  if(S.q===607){let nl=locations().find(l=>!l.unique);if(nl)yield* progress2(2*order().length,nl)}
  return true
 }
 tell(label(p)+' · Uji Hide '+need+' GAGAL ('+hideWP+' vs '+hideThr+')!');
 seat(p).failedHidePhase=true;
 if([605,606,607].includes(S.q))for(let nz of [...S.stage.filter(e=>e.type==='Enemy'&&trait(e,'Nazgûl'))])yield* engage2(nz,p);
 if(locations().some(by(615))){let dn=S.ed.findLast(e=>e.type==='Enemy'&&trait(e,'Nazgûl'));if(dn){pull(S.ed,dn);S.enc.push(dn);shuffle(S.enc)}}
 for(let br of [...foes(p).filter(by(616))])if(!S.setting){deal(br);yield* defend(p,br);clearShadows(br)}
 for(let h of [...ownH(p).filter(x=>has(x,620))])yield* leave2(h,'dead');
 return false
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
 if(loc){
  if(noStageProg(loc)){if(l)return}
  else{
   let lGoal=locGoal(loc),sdCap=has(loc,680)?Math.max(0,3-(loc.locProgRound||0)):999,v=Math.min(n,lGoal-loc.p,sdCap);
   if(v>0){
    loc.p+=v;loc.locProgRound=(loc.locProgRound||0)+v;n-=v;tell(loc.name+' · +'+v+' kemajuan.');
    if(loc.i===651)reduceRingLife2(1,'Ettenmoors');
    if(loc.p>=lGoal)yield* remove2(loc);
   }else if(has(loc,680))n=0;
   if(l)return
  }
 }
 if(n&&!l&&S.stage.some(by(701))){
  while(n>0&&S.stage.some(by(701))){let mm=S.stage.find(by(701)),tk=Math.min(n,locGoal(mm)-mm.p);mm.p+=tk;n-=tk;if(mm.p>=locGoal(mm))yield* remove2(mm)}
  if(!n)return
 }
 if(n&&S.q>=716&&S.q<=719&&!gear().some(by(721))){
  for(let m=0;m<n;m++){
   if(!S.enc.length){
    if(S.aside.some(by(721))||S.ed.some(by(721))){let fc=S.aside.find(by(721))?takeAside(721):pull(S.ed,S.ed.find(by(721)));yield* triggerFrodosChoice2(S.first,fc);return}
    break;
   }
   let dc=S.enc.shift();
   if(dc.i===721){yield* triggerFrodosChoice2(S.first,dc);return}
   S.ed.push(dc);
  }
  if(!S.enc.length&&(S.aside.some(by(721))||S.ed.some(by(721)))){let fc=S.aside.find(by(721))?takeAside(721):pull(S.ed,S.ed.find(by(721)));yield* triggerFrodosChoice2(S.first,fc)}
  return
 }
 if(n&&S.q===691){let cap=Math.max(0,5-(S.qProgRound||0));if(n>cap)n=cap;if(!n)return}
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
 if(n&&![120,124,144,378,385,391,396,607,628,664,667,715,716,717,718,719].includes(S.q)){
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
 if(S.q===628&&!enemies().some(x=>trait(x,'Nazgûl')))win(true,'Seluruh Nazgûl dipukul mundur dari Weathertop!');
 if(S.progress<goal()||q===120||q===144||[378,385,391,396,397,607,628,664,667,715,716,717,718,719].includes(q)||q===124&&enemies().length||q===122&&enemies().some(by(93))||q===121&&enemies().some(by(75))||q===125&&!held()||q===126&&(held()<3||S.prison||S.lostPrisoner)||q===127&&enemies().some(by(109))||q===140&&!S.victory.some(by(152))||q===141&&enemies().some(by(157))||q===145&&enemies().some(by(165))||q===377&&(enemies().some(by(409))||!S.team.some(by(398)))||q===379&&locations().some(by(418))||q===381&&enemies().some(e=>e.i===425&&life(e)>0)||q===384&&enemies().some(by(460))||q===387&&locations().some(by(472))||q===392&&enemies().some(e=>e.i===501&&life(e)>0)||q===394&&enemies().some(e=>e.i===515||e.i===407)||q===605&&!S.victory.some(by(608))||q===626&&locations().some(by(629))||q===627&&locations().some(by(632))||q===645&&!S.victory.some(by(648))||q===690&&(locations().some(by(700))||(S.moriaKills||0)<3*order().length)||q===691&&locations().some(by(699))||q===714&&locations().some(by(728))||q===720&&locations().some(by(726)))return;
 if([121,124,127,141,145,377,379,381,384,387,390,392,646,691,720].includes(q))win(true,'Kalian menuntaskan '+scenarios[S.sc]+'!');
 let m=S.team.find(by(131));
 if(m?.t&&(yield* yn(m.ctrl,m.name,'Siapkan Mendor agar tiap pemain menarik 1 kartu?'))){m.t=false;for(let p of order())draw2(p,1)}
 S.q=q===119?(rand()<.5?120:121):q+1;S.progress=0;S.questExtraQP=0;cue('quest',C[S.q]);tell('Tahap baru · '+C[S.q].name,S.q);
 if(S.q===381){let th=takeAside(425);S.stage.push(th);if(S.campaign){let tb=[552,553,554][Math.floor(rand()*3)];th.a.push(card(tb));S.thaurdirBurden=tb}for(let p of order())yield* reveal2()}
 if(S.q===383){S.enc.push(...S.ed.splice(0));shuffle(S.enc);for(let p of order()){let w=S.enc.find(x=>x.type==='Enemy'&&trait(x,'Warg'));if(w){pull(S.enc,w);S.stage.push(w)}}}
 if(S.q===384){if(!S.isNight){S.isNight=true;let db=S.stage.find(by(402));if(db)S.stage[S.stage.indexOf(db)]=card(403)}S.stage.push(takeAside(460))}
 if(S.q===389||S.q===390){S.enc.push(...S.ed.splice(0));shuffle(S.enc);let sq=S.enc.find(x=>x.type==='Encounter Side Quest');if(sq){pull(S.enc,sq);yield* revealCard2(sq,null)}}
 if(S.q===394){let shCnt=sum(enemies(),e=>e.sh.length);if(shCnt)for(let p of order())threat2(p,shCnt,'Midwinter’s Crux');if(S.stage.some(by(515)))flipThaurdirBoard()}
 if(S.q===396){S.questGear=[];S.stage.push(takeAside(527));if(S.loc)S.stage.push(S.loc);S.loc=takeAside(528);for(let p of order())reanimate2(p,seat(p).deck.shift())}
 // MEC109 Quest Stage Transitions (Co-op)
 if(S.q===606){let br=S.enc.concat(S.ed).find(by(616));if(br){pull(S.enc,br);pull(S.ed,br);shuffle(S.enc);S.stage.push(br)}}
 if(S.q===607){S.stage.push(takeAside(612));let br=S.enc.concat(S.ed).find(by(616));if(br){pull(S.enc,br);pull(S.ed,br);shuffle(S.enc);S.stage.push(br)}}
 if(S.q===627){S.stage.push(takeAside(632));S.progress+=order().length}
 if(S.q===628){
  S.stage.push(takeAside(630),takeAside(744));
  for(let nz of [...S.enc.filter(x=>x.type==='Enemy'&&trait(x,'Nazgûl')),...S.ed.filter(x=>x.type==='Enemy'&&trait(x,'Nazgûl'))]){pull(S.enc,nz);pull(S.ed,nz);S.stage.push(nz)}
  if(!enemies().some(x=>trait(x,'Nazgûl')&&x.i!==744)&&S.aside.some(by(745)))S.stage.push(takeAside(745));
  shuffle(S.enc);
 }
 if(S.q===646)S.stage.push(takeAside(649),takeAside(744));
 if(S.q===665){if(S.loc)S.stage.push(S.loc);S.loc=takeAside(673);while(danger()<2*order().length&&S.enc.length)yield* reveal2()}
 if(S.q===666){
  let gwc=S.enc.concat(S.ed).find(by(669));if(gwc){pull(S.enc,gwc);pull(S.ed,gwc);S.stage.push(gwc)}
  for(let k=1;k<order().length;k++){let fe=S.enc.concat(S.ed).find(x=>x.type==='Enemy');if(fe){pull(S.enc,fe);pull(S.ed,fe);S.stage.push(fe)}}
  shuffle(S.enc);
 }
 if(S.q===667){
  if(S.loc)S.stage.push(S.loc);S.loc=takeAside(674);S.stage.push(takeAside(668));
  let rb=ringBearer();if(rb){S.ringSetAside=true;S.capturedRingBearer=pull(S.team,rb);rb.d=0;rb.q=false}
 }
 if(S.q===690){S.moriaKills=0;S.stage.push(takeAside(700))}
 if(S.q===691){S.stage.push(takeAside(699));for(let p of order())yield* reveal2();yield* tickDoomMoria2(order().length)}
 if(S.q===715){
  let rb=ringBearer();if(rb){S.ringSetAside=true;S.setAsideRingBearer=pull(S.team,rb);rb.q=false}
  S.zeroEngRound=true;S.skipTravelRound=true;
 }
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
 if(i===721){yield* triggerFrodosChoice2(S.first,c);return}
 if(!S.setting&&!cancelBlocked()&&i!==616){
  let rb=ringBearer(),ring=oneRing();
  if(rb?.i===578&&rb.r>=1&&ring&&!ring.t&&live(rb.ctrl)&&(yield* yn(rb.ctrl,'Frodo Baggins','Bayar 1 bekal Fellowship & lelahkan The One Ring untuk membatalkan '+t+' dan membuka pengganti?','Batalkan (Cincin)'))){
   rb.r--;exhaustOneRing2();S.enc.push(c);shuffle(S.enc);yield* reveal2(o);refill();return
  }
 }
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
  if(c.type==='Enemy'&&S.loc?.i===676&&S.stage.some(by(677)))c.wargEngDelta=(c.wargEngDelta||0)-5;
  if(i===610){pull(S.stage,c);if(S.loc)S.stage.push(S.loc);S.loc=c;cue('travel',c)}
  if(i===637&&!S.setting){
   if(S.aside.some(by(745))&&(yield* yn(S.first,t,'Kocok 1 Ringwraith ke dek pertemuan agar tidak Surge?','Kocok Ringwraith'))){S.enc.push(takeAside(745));shuffle(S.enc)}
   else surge=true;
  }
  if(i===672&&!S.setting){
   if(ownH(S.first).some(h=>!h.t)&&(yield* yn(S.first,t,'Lelahkan 1 pahlawanmu agar Crebain tidak menghadapimu?','Lelahkan'))){let h=yield* pick(S.first,t,'Pilih pahlawan.',ownH(S.first).filter(x=>!x.t));if(h)h.t=true}
   else yield* engage2(c,S.first);
  }
  if(i===696&&!S.setting){deal(c);yield* defend(S.first,c,false,true);clearShadows(c)}
  if(i===697&&!S.setting){
   if(S.stage.some(x=>x.i===692&&(x.d||0)>0)&&(yield* yn(S.first,t,'Kurangi 1 token Doom agar tidak Surge?','Kurangi Doom')))yield* tickDoomMoria2(1);
   else surge=true;
  }
  if(i===698&&!S.setting){let n=order().length;for(let m=0;m<n&&mine(S.first).length;m++)yield* hurt2(ownH(S.first)[0]||mine(S.first)[0],1)}
  if(i===723&&!S.setting){let al=mine(S.first,allies()).filter(x=>x.type==='Ally');if(al.length)yield* leave2(al[0],'discard')}
  if(i===725&&!S.setting){
   if(yield* yn(S.first,t,'Buka 1 pertemuan tambahan agar Uruk-hai Hunter tidak menyerang sekarang?','Buka pertemuan'))surge=true;
   else{deal(c);yield* defend(S.first,c,false,true);clearShadows(c)}
  }
  if(c.hide_x&&!S.setting)yield* resolveHideTest2(S.first,c.hide_x,t);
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
 // MEC109 Treacheries & Burdens (Co-op)
 case 618:{yield* resolveHideTest2(first,2,t);if(seat(first).failedHidePhase)mine(first,questers()).forEach(h=>h.q=false);break}
 case 619:for(let p of [...ps].reverse()){
  let engNaz=foes(p).filter(e=>trait(e,'Nazgûl'));
  if(engNaz.length&&(yield* yn(p,t,'Kembalikan 1 Nazgûl ke area ancaman alih-alih Uji Hide 2?','Kembalikan'))){let nz=engNaz[0];pull(S.fight,nz);nz.ctrl=null;S.stage.push(nz)}
  else yield* resolveHideTest2(p,2,t);
 }break;
 case 620:{let hs=ownH(first).filter(h=>!has(h,620)&&!h.ringBearer);if(hs.length){c.traits=['Condition'];yield* attach2(hs[0],c);keep=true}break}
 case 624:{S.ringDrawsPhase=true;break}
 case 638:{
  let qH=mine(first,questers()).filter(h=>h.type==='Hero');
  if(S.aside.some(by(745))&&(qH.length<2||!(yield* yn(first,t,'Keluarkan 2 pahlawanmu dari misi agar tidak mengocok Ringwraith?','Keluarkan')))){S.enc.push(takeAside(745));shuffle(S.enc)}
  else qH.slice(0,2).forEach(h=>h.q=false);
  break}
 case 639:{let hs=ownH(first).filter(h=>!has(h,639));if(hs.length){c.traits=['Condition'];yield* attach2(hs[0],c);keep=true}break}
 case 654:{
  if(S.burdenDeck?.length&&(yield* yn(first,t,'Kocok Burden ke dek pertemuan & Surge agar tidak +3 ancaman & mengakhiri Misi?','Kocok Burden'))){S.enc.push(S.burdenDeck.shift());shuffle(S.enc);surge=true}
  else{for(let p of ps)threat2(p,3,t);S.noQuestProg=true;questers().forEach(h=>h.q=false)}
  break}
 case 655:case 710:{
  if(S.fight.length){for(let fe of [...S.fight])if(!S.setting&&live(fe.ctrl)){deal(fe);yield* defend(fe.ctrl,fe);clearShadows(fe)}}
  else if(i===655)surge=true;
  break}
 case 656:{reduceRingLife2(1,t);let rb=ringBearer();if(rb)rb.zeroStatsRound=true;break}
 case 657:{if(S.stage.some(e=>e.type==='Enemy'&&trait(e,'Nazgûl')))surge=true;break}
 case 658:{let rb=ringBearer();if(rb){c.traits=['Condition'];yield* attach2(rb,c);keep=true}break}
 case 659:{let rb=ringBearer();if(rb&&!rb.t&&(yield* yn(first,t,'Lelahkan Pembawa Cincin agar tidak Surge?','Lelahkan')))rb.t=true;else surge=true;break}
 case 660:{for(let m=0;m<ps.length&&ownH(first).length;m++)yield* hurt2(ownH(first)[0],1);break}
 case 661:{threat2(first,3,t);if(others(first).length)changeFirst(next(first));break}
 case 662:{let r=oneRing();if(r&&!r.t)exhaustOneRing2();else{let sh=seat(first).hand;for(let m=0;m<2&&sh.length;m++)toss(sh.splice(Math.floor(rand()*sh.length),1)[0])}break}
 case 679:{if(S.loc){S.loc.d=(S.loc.d||0)+3;if(S.loc.i===674&&S.loc.d>=9)win(false,'Doors of Durin runtuh oleh Regiments of Crows!')}break}
 case 680:{if(S.loc&&!has(S.loc,680)){c.traits=['Condition'];yield* attach2(S.loc,c);keep=true}else surge=true;break}
 case 681:for(let p of ps){let al=mine(p,allies()).filter(x=>x.type==='Ally');if(al.length&&(yield* yn(p,t,'+'+al.length+' ancaman agar tidak membuang sekutu?','+'+al.length+' Ancaman')))threat2(p,al.length,t);else for(let a of [...al])yield* leave2(a,'discard')}break;
 case 682:{
  let wargs=S.stage.filter(e=>e.type==='Enemy'&&trait(e,'Warg')).sort((a,b)=>encCost(b)-encCost(a));
  if(!wargs.length)surge=true;
  else if(yield* yn(first,t,'Biarkan '+wargs[0].name+' menyerang agar Warg tidak −20 ambang?','Terima serangan')){deal(wargs[0]);yield* defend(first,wargs[0],false,true);clearShadows(wargs[0])}
  else enemies().filter(e=>trait(e,'Warg')).forEach(w=>w.wargEngDelta=(w.wargEngDelta||0)-20);
  break}
 case 687:{let hs=heroes().filter(h=>h.sphere!=='Fellowship'&&!h.ringBearer);if(hs.length){c.traits=['Condition'];yield* attach2(hs[0],c);keep=true}break}
 case 705:{
  S.enc.push(...S.ed.splice(0));shuffle(S.enc);
  let found=0;while(found<ps.length&&S.enc.length){let tc=S.enc.shift();if(tc.type==='Enemy'){found++;S.stage.push(tc)}else S.ed.push(tc)}
  break}
 case 706:for(let p of ps){let ex=mine(p,tired()).length;for(let m=0;m<ex&&mine(p).length;m++)yield* hurt2(ownH(p)[0]||mine(p)[0],1)}break;
 case 707:{let qh=questers()[0];if(qh){qh.q=false;let dc=S.enc.shift();if(dc){S.ed.push(dc);if((qh.willpower||0)<(dc.threat||0)&&!qh.ringBearer)yield* leave2(qh,'dead')}}break}
 case 708:{let bal=enemies().find(by(693));if(S.stage.some(x=>x.i===692&&(x.d||0)>0))yield* tickDoomMoria2(1);else if(bal&&!S.setting){deal(bal);yield* defend(first,bal,false,true);clearShadows(bal)}break}
 case 709:break;
 case 733:{if(foes(first).length&&(yield* yn(first,t,'Kembalikan 1 musuh ke area ancaman agar tidak Doomed 2 & Surge?'))){let e=foes(first)[0];pull(S.fight,e);e.ctrl=null;S.stage.push(e)}else{for(let p of ps)threat2(p,2,t);surge=true}break}
 case 734:{enemies().forEach(e=>{e.d=0;modify(e,'r',1,734);e.roundX=(e.roundX||0)+1;e.roundF=(e.roundF||0)+1});break}
 case 735:{S.roundArcheryBonus=(S.roundArcheryBonus||0)+allies().filter(x=>x.type==='Ally').length;break}
 case 736:{
  let hs=heroes().filter(h=>h.sphere!=='Fellowship'&&!h.ringBearer&&ownH(h.ctrl).filter(x=>!x.ringBearer).length>1);
  if(hs.length){let fh=hs[0];pull(S.team,fh);S.fallenHeroId=fh.i;let fe={...fh,type:'Enemy',ctrl:null,threat:fh.willpower||2,engagement_cost:fh.threat_cost||10,d:0,sh:[],a:[c]};S.stage.push(fe);keep=true}
  break}
 case 741:{let de=S.ed.findLast(x=>x.type==='Enemy');if(de){pull(S.ed,de);yield* engage2(de,first)}break}
 case 742:{if(ownH(first).length){c.traits=['Condition'];yield* attach2(ownH(first)[0],c);keep=true}break}
 case 746:{let nzs=enemies().filter(e=>trait(e,'Nazgûl')&&!has(e,746));if(nzs.length){nzs[0].a.push(c);keep=true}break}
 case 747:{for(let al of [...allies().filter(x=>x.type==='Ally')]){al.roundW=(al.roundW||0)-1;if(wp(al)<=0)yield* hurt2(al,2)}break}
 case 749:{let nz=yield* searchEnc2(first,e=>e.type==='Enemy'&&trait(e,'Nazgûl'),t,'Cari musuh Nazgûl.',true);if(nz){if(yield* yn(first,t,'Hadapi '+nz.name+' langsung?','Hadapi'))yield* engage2(nz,first);else S.stage.push(nz)}break}
 case 750:{let nzs=enemies().filter(e=>trait(e,'Nazgûl')&&!has(e,750));if(nzs.length){nzs[0].a.push(c);keep=true}break}
 case 751:{let engN=S.fight.filter(e=>trait(e,'Nazgûl'));if(engN.length)for(let nz of engN){pull(S.fight,nz);nz.ctrl=null;S.stage.push(nz)}else surge=true;break}
 case 752:{let r=oneRing();if(r&&!r.t&&(yield* yn(first,t,'Lelahkan The One Ring agar tidak +3 ancaman?','Lelahkan Cincin')))exhaustOneRing2();else threat2(first,3,t);break}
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
 if(surge){
  for(let lan of heroes().filter(x=>x.i===758&&(x.b.lanwynSurge||0)<2))if(live(lan.ctrl)){
   let opts=[...(lan.t?[choose('Siapkan Lanwyn',1)]:[]),choose('Lanwyn +2 Tekad fase ini',2),skip()];
   let ch=yield* ask(lan.ctrl,lan.name,t+' memiliki Surge! Gunakan Respons Lanwyn?',opts);
   if(ch===1){lan.b.lanwynSurge=(lan.b.lanwynSurge||0)+1;lan.t=false}
   else if(ch===2){lan.b.lanwynSurge=(lan.b.lanwynSurge||0)+1;modify(lan,'w',2,758)}
  }
  tell(t+' · Surge membuka kartu tambahan.',i);yield* reveal2()
 }refill()
}
function* enter2(p,c,mode='play'){
 c.ctrl=p;c.temp=mode==='sneak';c.enteredRound=S.round;if([326,327,359].includes(c.i))c.t=true;S.team.push(c);tell(c.name+' bergabung dengan '+label(p)+'.',c.i);
 if(c.type==='Ally'&&trait(c,'Silvan')&&S.team.some(by(218))){c.roundW=(c.roundW||0)+1;c.roundX=(c.roundX||0)+1;c.roundF=(c.roundF||0)+1;tell('Celeborn memberi '+c.name+' +1/+1/+1 sampai akhir ronde!',218)}
 if(mode==='play'&&c.type==='Ally'&&trait(c,'Silvan')){
  for(let hl of [...locations().filter(l=>has(l,798))])if(!noStageProg(hl))yield* progress2(1,hl);
 }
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
 case 358:if(foes(p).length)draw2(p,foes(p).length);break;
 // MEC109 enter-play triggers (Co-op)
 case 586:if(mode==='play'&&s.deck.length){
  let top5=s.deck.slice(0,5).filter(x=>x.type==='Attachment'&&cardCostVal(x)<=3&&unique(x)&&targets2(p,x)?.length);
  if(top5.length){let at=yield* pick(p,t,'Masukkan 1 Perlengkapan (biaya ≤ 3) dari 5 teratas.',top5,true);if(at){let tg=yield* pick(p,at.name,'Pilih sasaran.',targets2(p,at));if(tg)yield* attach2(tg,pull(s.deck,at))}}
  break}
 case 589:if(foes(p).length){k=yield* pick(p,t,'Berikan luka pada musuh terlibatmu.',foes(p),true);if(k)yield* hurt2(k,isHigherEng(k,p)?2:1);break}
 case 592:if(s.deck.length){let pipe=s.deck.find(x=>x.type==='Attachment'&&trait(x,'Pipe'));if(pipe)s.hand.push(pull(s.deck,pipe));shuffle(s.deck);break}
 case 596:{
  let opts=[...(heroes().some(h=>h.d>0)?[choose('Pulihkan semua luka 1 pahlawan',1)]:[]),...(gear().some(a=>!permanent(a)&&trait(a,'Condition'))?[choose('Lepas 1 Condition',2)]:[]),choose('Setiap pemain tarik 1 kartu',3)];
  let ch=opts.length===1?opts[0].v:yield* ask(p,t,'Pilih 1 efek Elrond:',opts);
  if(ch===1){k=yield* pick(p,t,'Pilih pahlawan.',heroes().filter(h=>h.d>0));if(k)heal2(k,k.d)}
  else if(ch===2){k=yield* pick(p,t,'Pilih Condition.',gear().filter(a=>!permanent(a)&&trait(a,'Condition')));if(k)yield* detach2(k)}
  else for(let q of order())draw2(q,1);
  break}
 // MEC110 enter-play triggers (Co-op)
 case 778:if(enemies().length){k=yield* pick(p,t,'Pilih musuh untuk mendapat −2 Pertahanan ronde ini.',enemies(),true);if(k)k.roundF=(k.roundF||0)-2;break}
 case 779:if(mode==='play'&&S.lastSinglePayer&&ownH(p).includes(S.lastSinglePayer)){
  let payer=S.lastSinglePayer,cand=s.hand.concat(s.bin).filter(x=>x.type==='Attachment'&&(trait(x,'Weapon')||trait(x,'Armor'))&&unique(x)&&(!restricted(x)||canHaveRestricted(payer)));
  if(cand.length){let eq=yield* pick(p,t,'Pasang Weapon/Armor gratis pada '+payer.name+'.',cand,true);if(eq){pull(s.hand,eq);pull(s.bin,eq);yield* attach2(payer,eq)}}
  break}
 case 781:s.tacticsDisc=(s.tacticsDisc||0)+1;break;
 case 792:if(mode==='play'&&S.lastSinglePayer&&ownH(p).includes(S.lastSinglePayer)){S.lastSinglePayer.noExhaustQuest=true;c.noExhaustQuest=true;break}
 case 797:if(locations().some(l=>!noStageProg(l))){k=yield* pick(p,t,'Taruh kemajuan pada lokasi (2 jika Forest).',locations().filter(l=>!noStageProg(l)),true);if(k)yield* progress2(trait(k,'Forest')?2:1,k);break}
 case 806:if(foes(p).length){k=foes(p).length===1?foes(p)[0]:yield* pick(p,t,'Kembalikan 1 musuh terlibatmu ke area ancaman.',foes(p),true);if(k){pull(S.fight,k);k.ctrl=null;S.stage.push(k)}break}
 }
}
const canHitStage2=(p,h,e)=>h.i===8||has(e,270)||(seat(p).forthEorlingas&&h.type==='Hero'&&trait(h,'Rohan'))||(S.q===394&&(e.i===515||e.i===407))||e.i===668||(e.i===693&&p===S.first),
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
 case 556:return S.team.filter(x=>x.unique);
 case 575:return S.team.filter(canHaveRestricted);
 // MEC109 targets (Co-op)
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
 // MEC110 targets (Co-op)
 case 766:return heroes().filter(h=>(match(h,'Leadership')||sentinel(h))&&canHaveRestricted(h));
 case 767:case 825:return heroes();
 case 768:case 783:return S.team;
 case 769:return S.team.filter(h=>match(h,'Leadership')||trait(h,'Scout'));
 case 770:return heroes().filter(h=>trait(h,'Gondor'));
 case 771:return heroes().filter(h=>trait(h,'Ranger')||match(h,'Leadership'));
 case 773:return ownH(p).filter(h=>!h.t&&trait(h,'Noble'));
 case 784:return S.team.filter(h=>trait(h,'Warrior')&&canHaveRestricted(h));
 case 785:return S.team.filter(h=>trait(h,'Warrior')&&!has(h,785));
 case 786:return ownH(p).filter(h=>!h.t&&enemies().some(e=>e.ctrl===p||ranged(h)||canHitStage2(p,h,e)));
 case 787:case 790:case 801:case 802:case 804:case 812:case 816:case 817:case 819:case 826:case 827:return null;
 case 789:return enemies().filter(e=>!e.unique);
 case 798:return locations().filter(l=>!has(l,798));
 case 799:return S.team.filter(h=>trait(h,'Noldor'));
 case 800:return heroes().filter(h=>(match(h,'Spirit')||h.i===6||h.name==='Éowyn')&&canHaveRestricted(h));
 case 803:return ownH(p).filter(h=>heroes().some(o=>o.threat_cost<h.threat_cost));
 case 813:return S.stage.filter(l=>l.type==='Location');
 case 814:return locations();
 case 815:return S.team.filter(h=>trait(h,'Ranger')&&canHaveRestricted(h));
 case 818:return enemies().filter(e=>e.a.some(isTrap));
 case 820:return order().flatMap(q=>seat(q).dead);
 case 823:return S.team.filter(h=>h.i===757||h.i===584||h.i===72||h.name==='Círdan the Shipwright'||h.name==='Gandalf');
 case 824:return S.team.filter(h=>h.i===247||h.i===756||h.name==='Prince Imrahil');
 default:return c.type==='Attachment'?heroes().filter(h=>!restricted(c)||canHaveRestricted(h)):null
 }
}
const canFoeAttack=q=>foes(q).some(e=>!e.done&&!e.noAttackRound&&!has(e,32)&&e.b.feint!==q);
function reason2(p,c,planning){
 let i=c.i,s=seat(p);
 if([25,51,61,62,64,265,271,293,295,321,335,364,365,366,367,368,772,774,775,788,805].includes(i))return 'Ditawarkan saat pemicunya terjadi.';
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
 if(i===594&&!mine(p,gear()).some(a=>trait(a,'Pipe')))return 'Belum ada Pipe milikmu.';
 if(i===601&&(!s.deck.length||!mine(p).some(h=>trait(h,'Istari'))))return 'Butuh karakter Istari & kartu di dek.';
 if(i===764&&!singleHeroPool(c,p).length)return 'Wajib dibayar penuh dari 1 pahlawan tunggal.';
 if(i===822&&s.hand.filter(x=>x!==c).length<2)return 'Butuh 2 kartu tangan lain untuk dibuang.';
 if([786,801,802,804].includes(i)&&S.phase!==2)return 'Tunggu fase Misi.';
 if(i===790&&(S.phase!==5||!free(p).some(ranged)||!S.fight.length))return 'Butuh Pertempuran, Ranged siap, & musuh terlibat.';
 if(i===787&&!S.fight.length)return 'Belum ada musuh terlibat.';
 if(i===789&&!ownH(p).some(h=>trait(h,'Noldor')))return 'Butuh pahlawan Noldor.';
 if(i===801&&!mine(p,questers()).some(h=>trait(h,'Hobbit')))return 'Butuh peserta misi Hobbit milikmu.';
 if(i===802&&!questers().length)return 'Belum ada peserta misi.';
 if(i===804&&(!mine(p,questers()).length||!mine(p,questers()).every(h=>trait(h,'Scout'))))return 'Seluruh peserta misimu harus Scout.';
 if(i===816&&(order().some(q=>seat(q).engagedThisRound)||!S.stage.some(x=>x.type==='Enemy')))return 'Hanya jika belum ada musuh terlibat & ada musuh di area ancaman.';
 if(i===817&&!order().some(q=>seat(q).deck.length))return 'Dek kosong.';
 if(i===819&&!locations().some(l=>!noStageProg(l)))return 'Belum ada lokasi sah.';
 if(i===826&&!planning)return 'Hanya saat giliran persiapanmu.';
 if(i===827&&ctrlHeroCount(p)>2)return 'Hanya jika mengendalikan ≤ 2 pahlawan.';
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
 if(i===820){
  let healers=free(p).filter(h=>trait(h,'Healer'));
  while(n>0&&healers.length&&(funds(p,c)<n||(yield* yn(p,t,'Lelahkan 1 Healer milikmu untuk mengurangi biaya sebesar 1?','Lelahkan Healer')))){
   let hc=healers.length===1?healers[0]:yield* pick(p,t,'Pilih Healer.',healers);
   if(!hc)break;hc.t=true;pull(healers,hc);n=Math.max(0,n-1);
  }
 }
 if(i===790){
  let rc=free(p).filter(ranged),pickR=rc.length===1?rc[0]:yield* pick(p,t,'Lelahkan 1 karakter Ranged milikmu.',rc,true);
  if(!pickR)return;pickR.t=true;
 }
 if(i===822&&s.hand.includes(c)){
  let others=s.hand.filter(x=>x!==c);if(others.length<2)return;
  let d1=yield* pick(p,t,'Buang kartu ke-1.',others,true);if(!d1)return;
  let d2=yield* pick(p,t,'Buang kartu ke-2.',others.filter(x=>x!==d1),true);if(!d2)return;
  yield* discardFromHand2(p,d1);yield* discardFromHand2(p,d2);
 }
 if([37,40,41,47,50,52,63,243].includes(i)){
 j=yield* player(p,c,order().filter(q=>i===40?seat(q).deck.length:i===41?ownH(q).some(x=>x.d):i===47||i===243?foes(q).length:i===50?canFoeAttack(q):i===63?seat(q).bin.length:true))
 }
 if(i===40)n=yield* ask(p,t,'Berapa kartu yang ingin dilihat?',Array.from({length:Math.min(funds(p,c),seat(j).deck.length)},(_,r)=>choose((r+1)+' bekal',r+1)));
 if(i===49){h=yield* pick(p,t,'Pilih penyerang.',fighters(p,k),true);if(!h)return}
 if(funds(p,c)<n)return;
 yield* pay2(p,c,n);
 let fromTop=c===gandalfTopCard(p);
 if(fromTop){let g=ownH(p).find(by(584));if(g)g.b.gandalfTopUsed=true}
 pull(fromTop?s.deck:s.hand,c);cue('play',c);tell(label(p)+' memainkan '+t+(fromTop?' (dari atas dek)':'')+' · '+n+' bekal.',i);
 if(c.type==='Ally'&&trait(c,'Silvan')&&s.silvanDisc)s.silvanDisc=0;
 if(c.type==='Ally'&&trait(c,'Noldor')&&s.noldorDisc)s.noldorDisc=0;
 if(c.sphere==='Tactics'&&s.tacticsDisc)s.tacticsDisc=0;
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
 case 556:{yield* attach2(k,c);S.team.filter(x=>has(x,556)).forEach(x=>x.t=false);return}
 case 574:{for(let m=0;m<2&&s.bin.length;m++){let r=yield* pick(p,t,'Kembalikan dari buangan.',s.bin,true);if(r)s.hand.push(pull(s.bin,r))}s.deck.push(...s.bin.splice(0));shuffle(s.deck);return}
 // MEC109 Events (Co-op)
 case 591:{modify(k,'w',2,591);modify(k,'x',2,591);modify(k,'f',2,591);break}
 case 594:{
  let pCnt=mine(p,gear()).filter(a=>trait(a,'Pipe')).length;
  if(pCnt>0){
   threat2(p,-pCnt,t);
   for(let hp5 of mine(p,gear()).filter(a=>a.i===593&&!a.t))if(yield* yn(p,hp5.name,'Lelahkan Hobbit Pipe untuk menarik 1 kartu?')){hp5.t=true;draw2(p,1)}
  }
  heroes().filter(h=>h.a.some(a=>trait(a,'Pipe'))).forEach(h=>modify(h,'w',1,594));
  break}
 case 598:{S.roundEngDelta=(S.roundEngDelta||0)+5;break}
 case 601:{
  S.victory.push(c);let top=s.deck.shift(),x=cardCostVal(top);if(top)yield* millCard2(p,top);
  let ist=mine(p).filter(h=>trait(h,'Istari')),tg=ist.length===1?ist[0]:yield* pick(p,t,'Pilih karakter Istari.',ist);
  if(tg){tg.t=false;if(x>0)modify(tg,'x',x,601)}
  return}
 case 603:{
  ownH(p).forEach(h=>h.roundW=(h.roundW||0)+1);
  let hc=hobbitHeroCount(p);if(hc)draw2(p,hc);
  break}
 // MEC110 Events (Co-op)
 case 773:{k.t=true;giveRes2(k,2);break}
 case 786:{
  let tgts=enemies().filter(e=>e.ctrl===p||ranged(k)||canHitStage2(p,k,e));
  let foe=tgts.length===1?tgts[0]:yield* pick(p,t,'Pilih sasaran serangan '+k.name+'.',tgts);
  if(foe){
   yield* attack2(foe,[k]);
   if(S.team.includes(k)&&canSpendSphere('Spirit',1)&&(yield* yn(p,t,'Bayar 1 bekal Spirit agar '+k.name+' ikut misi?','Bayar 1 Spirit'))){spendSphere('Spirit',1);k.q=true}
  }
  break}
 case 787:{
  j=yield* player(p,c,order().filter(q=>foes(q).length));
  if(j!=null){
   foes(j).forEach(e=>modify(e,'f',-1,787));
   if(canSpendSphere('Lore',2)&&(yield* yn(p,t,'Bayar 2 bekal Lore agar '+label(j)+' tarik 1 kartu tiap menumpas musuh fase ini?','Bayar 2 Lore'))){spendSphere('Lore',2);seat(j).knifeWorkDraw=true}
  }
  break}
 case 789:{k.b.blanked=true;k.lostKeywords=true;break}
 case 790:{
  let times=1+discardCount(790,p);
  for(let m=0;m<times&&S.fight.length;m++){
   let tgt=S.fight.length===1?S.fight[0]:yield* pick(p,t,'Berikan 2 luka pada musuh terlibat ('+(m+1)+'/'+times+').',S.fight);
   if(tgt)yield* hurt2(tgt,2);
  }
  break}
 case 801:{
  let qHobbits=mine(p,questers()).filter(h=>trait(h,'Hobbit')),removed=0;
  while(qHobbits.length){
   let h=yield* pick(p,t,'Pilih Hobbit peserta misimu ('+removed+' dipilih).',qHobbits,removed>0);
   if(!h)break;pull(qHobbits,h);h.t=false;h.q=false;removed++;
   for(let wf of h.a.filter(a=>a.i===800&&!a.t))if(yield* yn(p,wf.name,'Lelahkan Windfola untuk mengikutkan kembali '+h.name+' ke misi?')){wf.t=true;h.q=true}
  }
  if(removed>0)threat2(p,-removed,t);
  break}
 case 802:{
  let times=1+discardCount(802,p);
  for(let m=0;m<times&&questers().length;m++){
   let qh=questers().length===1?questers()[0]:yield* pick(p,t,'Siapkan peserta misi & +1 Tekad ('+(m+1)+'/'+times+').',questers());
   if(qh){qh.t=false;modify(qh,'w',1,802)}
  }
  break}
 case 803:{
  let lower=heroes().filter(h=>h.threat_cost<k.threat_cost);
  lower.forEach(h=>modify(h,'f',2,803));
  if(lower.length&&canSpendSphere('Leadership',2)&&(yield* yn(p,t,'Bayar 2 bekal Leadership untuk juga memberi +2 Serangan?','Bayar 2 Leadership'))){
   spendSphere('Leadership',2);lower.forEach(h=>modify(h,'x',2,803));
  }
  break}
 case 804:{mine(p,questers()).forEach(h=>modify(h,'w',2,804));break}
 case 816:{
  yield* splash2([...S.stage.filter(x=>x.type==='Enemy')],1);
  if(S.stage.some(x=>x.type==='Enemy')&&canSpendSphere('Tactics',3)&&(yield* yn(p,t,'Bayar 3 bekal Tactics untuk +2 luka lagi ke tiap musuh di area ancaman?','Bayar 3 Tactics'))){
   spendSphere('Tactics',3);yield* splash2([...S.stage.filter(x=>x.type==='Enemy')],2);
  }
  break}
 case 817:{
  j=yield* player(p,c,order().filter(q=>seat(q).deck.length));
  if(j!=null){
   let sj=seat(j),top5=sj.deck.slice(0,5);
   if(top5.length){let p1=yield* pick(j,t,'Pilih 1 kartu dari 5 teratas dekmu.',top5);if(p1)sj.hand.push(pull(sj.deck,p1));shuffle(sj.deck)}
   if(sj.deck.length&&canSpendSphere('Leadership',3)&&(yield* yn(p,t,'Bayar 3 bekal Leadership agar '+label(j)+' mencari 1 kartu lagi dari seluruh dek?','Bayar 3 Leadership'))){
    spendSphere('Leadership',3);
    let uniq=sj.deck.filter((x,idx)=>sj.deck.findIndex(by(x.i))===idx);
    let p2=yield* pick(j,t,'Pilih 1 kartu dari dekmu ke tangan.',uniq);
    if(p2)sj.hand.push(pull(sj.deck,p2));shuffle(sj.deck);
   }
  }
  break}
 case 818:{
  let x=Math.max(1,k.threat||1),topX=S.enc.splice(0,x);
  if(topX.length){
   let disc=yield* pick(p,t,'Boleh buang 1 dari '+topX.length+' kartu teratas pertemuan.',topX,true);
   if(disc)S.ed.push(pull(topX,disc));
   S.enc.unshift(...topX);
  }
  break}
 case 819:{
  let times=1+discardCount(819,p);
  for(let m=0;m<times&&locations().some(l=>!noStageProg(l));m++){
   let ls=locations().filter(l=>!noStageProg(l)),loc=ls.length===1?ls[0]:yield* pick(p,t,'Taruh 2 kemajuan pada lokasi ('+(m+1)+'/'+times+').',ls);
   if(loc)yield* progress2(2,loc);
  }
  break}
 case 820:{
  let ow=k.owner??p;pull(seat(ow).dead,k);clean(k);k.ctrl=ow;k.d=1;S.team.push(k);tell(k.name+' dihidupkan kembali untuk '+label(ow)+' (1 luka)!',820);break}
 case 826:{S.victory.push(c);draw2(p,3);ownH(p).forEach(h=>giveRes2(h,3));s.justiceEliminate=true;tell(label(p)+' memainkan Justice Shall Be Done! (+3 kartu & +3 bekal tiap pahlawannya; tereliminasi akhir ronde).',826);return}
 case 827:{s.vanish20=true;break}
 }
 toss(c)
}
function abilities2(p){
 let list=[],s=seat(p);
 for(let h of S.team){
 if(h.i===6&&!s.eowyn&&s.hand.length)list.push(h);
 if(h.i===192&&!h.used&&ownH(p).some(x=>x!==h&&x.r>0))list.push(h);
 // MEC110 any-player abilities: Ceorl (761), Eldahir (763), Súlien (796), Ioreth (808), Sam Gamgee (795)
 if(h.i===761&&!h.b.ceorlUsed&&(h.t||others(h.ctrl).length)&&canSpendSphere('Spirit',1,p))list.push(h);
 if(h.i===763&&!h.b.eldahirUsed&&canSpendSphere('Lore',1,p)&&S.fight.some(e=>e.sh.length>0))list.push(h);
 if(h.i===795&&!h.used&&!!h.threatRaisedRound&&canSpendSphere('Spirit',1,p))list.push(h);
 if(h.i===796&&!h.t&&canSpendSphere('Lore',1,p)&&S.stage.some(x=>x.type==='Location'))list.push(h);
 if(h.i===808&&!h.t&&canSpendSphere('Lore',1,p)&&S.team.some(x=>x.d>0))list.push(h);
 if(h.ctrl!==p)continue;
 if(([9,29].includes(h.i)&&!h.t&&S.enc.length)||h.i===10&&!h.used&&h.r&&S.team.some(x=>x.d)||[11,31].includes(h.i)&&!h.t&&!h.used&&S.loc?.i!==86&&order().some(j=>seat(j).deck.length)||h.i===13&&!h.t||h.i===27&&!h.t&&heroes().some(x=>x.d)||h.i===45&&!h.used||h.i===57&&!h.used&&others(p).length&&s.threat>=3||h.i===193&&!h.t&&S.stage.some(x=>x.type==='Location')||h.i===195&&!h.t&&ownH(p).some(x=>match(x,'Lore')&&x.r>0)&&S.team.some(x=>x.t&&trait(x,'Dwarf'))||h.i===214&&!h.t&&s.deck.length>=2||h.i===219&&!h.t&&!h.used||h.i===220&&S.phase===5&&!h.t&&!h.used&&!s.engagedThisRound&&enemies().some(e=>e.ctrl!==p)||h.i===254&&!h.t&&ownH(p).some(x=>x.r>0)&&heroes().length>=2||h.i===282&&heroes().some(x=>x.t)||h.i===285&&enemies().some(e=>e.ctrl!==p)||h.i===297&&!h.t&&locations().some(l=>!noStageProg(l))||h.i===306&&!h.used&&s.hand.length&&heroes().some(x=>trait(x,'Noldor')||x.name==='Aragorn')||h.i===331&&!h.b.sentryUsed&&s.deck.length>=2||h.i===582&&!h.t&&!h.used&&S.stage.some(x=>x.type==='Enemy'&&!x.b.zero)||h.i===753&&!h.used&&h.r>=1&&heroes().some(x=>x!==h&&trait(x,'Gondor'))||h.i===756&&S.phase===5&&!h.used&&h.r>=1&&s.deck.length>0||h.i===759&&!h.t&&!h.used&&S.stage.some(x=>x.type==='Enemy')||h.i===760&&!h.galdorGameUsed&&!s.hand.length&&s.deck.length>0&&S.loc?.i!==86||h.i===791&&!h.b.gfReady&&h.t&&s.hand.length>0||h.i===807&&(h.caregiverUsed||0)<2&&s.hand.length>0&&S.team.some(x=>x.d>0)||h.i===810&&!h.t&&(h.p||0)>0&&locations().some(l=>!noStageProg(l)))list.push(h);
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
 if(a.i===599&&!a.t)list.push(a);
 if(a.i===600&&!a.t&&s.hand.length&&s.deck.length)list.push(a);
 if(a.i===621&&foes(p).length)list.push(a);
 if(a.i===737&&foes(p).length)list.push(a);
 if(a.i===738)list.push(a);
 if(a.i===739&&S.stage.some(x=>x.type==='Location'))list.push(a);
 if(a.i===740&&heroes().some(x=>x.t))list.push(a);
 // MEC110 attachment abilities (Co-op)
 if(a.i===767&&h.r>=1&&heroes().some(x=>x!==h))list.push(a);
 if(a.i===769&&!a.t&&!h.t&&S.phase===3&&S.stage.some(x=>x.type==='Location')&&S.enc.length>0)list.push(a);
 if(a.i===770&&h.r>=2&&s.deck.length>0&&S.loc?.i!==86)list.push(a);
 if(a.i===783&&!h.t&&!h.q&&S.phase===2)list.push(a);
 if(a.i===799&&!a.t&&s.hand.length>0)list.push(a);
 if(a.i===823&&!a.t&&!h.t&&allies().length>0)list.push(a);
 }
 }
 for(let l of locations())for(let gc of l.a.filter(by(814)))if(!gc.b.gcUsed&&free(p).some(x=>trait(x,'Ranger')||trait(x,'Scout')))list.push(gc);
 if(S.phase===1&&!([125,126].includes(S.q)&&S.allyPlayed))for(let gf of s.bin.filter(x=>x.i===791&&unique(x)&&canPay(p,x)))list.push(gf);
 if(S.campaign&&S.burdenDeck?.length&&p===S.first)for(let rd of locations().filter(by(652)))list.push(rd);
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
 // MEC109 Abilities (Co-op)
 case 582:{k=yield* pick(p,t,'Pilih musuh di area ancaman.',S.stage.filter(x=>x.type==='Enemy'&&!x.b.zero),true);if(!k)return;c.t=true;c.used=true;let r=risk(k);k.b.zero=true;if(r>0)threat2(p,r,t);break}
 case 599:{
  let opts=[...(order().some(q=>seat(q).deck.length)?[choose('1 pemain tarik 1 kartu',1)]:[]),...(heroes().length?[choose('+1 bekal ke pahlawan',2)]:[]),...(enemies().some(e=>!e.unique&&e.sh.length)?[choose('Buang bayangan non-unik',3)]:[])];
  if(!opts.length)return;
  let ch=opts.length===1?opts[0].v:yield* ask(p,t,'Pilih efek Gandalf’s Staff:',opts);
  c.t=true;
  if(ch===1){j=yield* player(p,c,order().filter(q=>seat(q).deck.length));draw2(j,1)}
  else if(ch===2){k=yield* pick(p,t,'Pilih pahlawan.',heroes());if(k)giveRes2(k,1)}
  else{let ne=enemies().filter(e=>!e.unique&&e.sh.length);k=ne.length===1?ne[0]:yield* pick(p,t,'Pilih musuh.',ne);if(k&&k.sh.length)S.ed.push(k.sh.pop())}
  break}
 case 600:{k=yield* pick(p,t,'Tukar dengan kartu teratas dekmu ('+s.deck[0].name+').',s.hand,true);if(!k)return;c.t=true;let top=s.deck.shift();pull(s.hand,k);s.deck.unshift(k);s.hand.push(top);break}
 case 621:{k=yield* pick(p,t,'Pilih musuh terlibat agar tidak menyerang ronde ini.',foes(p),true);if(!k)return;pull(h.a,c);S.victory.push(c);k.noAttackRound=true;break}
 case 652:{if(S.burdenDeck?.length){S.enc.unshift(S.burdenDeck.shift());yield* progress2(4,c)}break}
 case 737:{pull(h.a,c);S.victory.push(c);(S.removedBoons??=[]).push(737);foes(p).forEach(e=>e.roundX=(e.roundX||0)-4);break}
 case 738:{pull(h.a,c);S.victory.push(c);(S.removedBoons??=[]).push(738);for(let q of order()){threat2(q,-3,t);draw2(q,3)}break}
 case 739:{pull(h.a,c);S.victory.push(c);(S.removedBoons??=[]).push(739);S.stage.filter(x=>x.type==='Location').forEach(l=>modify(l,'r',-2,739));break}
 case 740:{pull(h.a,c);S.victory.push(c);(S.removedBoons??=[]).push(740);heroes().forEach(x=>x.t=false);break}
 // MEC110 Abilities (Co-op)
 case 753:{k=yield* pick(p,t,'Pindahkan 1 bekal ke pahlawan Gondor lain.',heroes().filter(x=>x!==c&&trait(x,'Gondor')),true);if(!k)return;c.used=true;c.r--;giveRes2(k,1);break}
 case 756:{
  c.used=true;c.r--;
  let top5=s.deck.slice(0,5).filter(x=>x.type==='Ally'&&unique(x)&&(x.traits||[]).some(tr=>trait(c,tr)));
  if(top5.length){let al=yield* pick(p,t,'Masukkan 1 sekutu sesifat dari 5 teratas dek.',top5,true);if(al){yield* enter2(p,pull(s.deck,al),'loth');al.lothTemp=true}}
  shuffle(s.deck);break}
 case 759:{
  k=yield* pick(p,t,'Pilih musuh di area ancaman (−'+atk(c)+' Ancaman).',S.stage.filter(x=>x.type==='Enemy'),true);
  if(!k)return;c.t=true;c.used=true;modify(k,'r',-atk(c),759);if(risk(k)===0)yield* hurt2(k,1);break}
 case 760:{c.galdorGameUsed=true;draw2(p,6);break}
 case 761:{
  c.b.ceorlUsed=true;spendSphere('Spirit',1,p);c.t=false;
  if(others(c.ctrl).length&&(yield* yn(p,t,'Serahkan kendali Ceorl kepada pemain lain?','Serahkan'))){
   j=yield* player(p,c,others(c.ctrl));if(j!=null){c.ctrl=j;for(let a of c.a)a.ctrl=j}
  }
  break}
 case 763:{
  let foesSh=S.fight.filter(e=>e.sh.length>0),foe=foesSh.length===1?foesSh[0]:yield* pick(p,t,'Pilih musuh terlibat yang memiliki bayangan.',foesSh,true);
  if(!foe)return;c.b.eldahirUsed=true;spendSphere('Lore',1,p);
  let sh=foe.sh[0];yield* ask(p,t,'Bayangan pada '+foe.name+': '+sh.name+' · '+(sh.shadow_summary||'Tanpa efek.'),[skip('Lanjut')]);
  if(sh.shadow_summary)modify(c,'f',2,763);
  break}
 case 767:{k=yield* pick(p,t,'Pindahkan Dúnedain Remedy ke pahlawan lain.',heroes().filter(x=>x!==h),true);if(!k)return;h.r--;pull(h.a,c);yield* attach2(k,c);break}
 case 769:{
  let oldL=yield* pick(p,t,'Pilih lokasi di area ancaman yang akan ditukar.',S.stage.filter(x=>x.type==='Location'),true);
  if(!oldL)return;c.t=true;h.t=true;
  let top5Locs=S.enc.slice(0,5).filter(x=>x.type==='Location');
  if(top5Locs.length){let newL=top5Locs.length===1?top5Locs[0]:yield* pick(p,t,'Pilih lokasi pengganti.',top5Locs);if(newL){pull(S.enc,newL);S.stage[S.stage.indexOf(oldL)]=newL;S.enc.push(oldL)}}
  shuffle(S.enc);break}
 case 770:{h.r-=2;draw2(p,1);break}
 case 783:{yield* detach2(c);h.t=true;h.q=true;h.b.grappleQuest=true;break}
 case 791:{
  if(s.bin.includes(c)){
   yield* pay2(p,c,effectiveCost(c,p));if(s.noldorDisc)s.noldorDisc=0;S.allyPlayed=true;yield* enter2(p,pull(s.bin,c),'return');break
  }
  let d=yield* pick(p,t,'Buang 1 kartu tangan untuk menyiapkan Glorfindel.',s.hand,true);
  if(!d)return;c.b.gfReady=true;yield* discardFromHand2(p,d);c.t=false;break}
 case 795:{c.used=true;spendSphere('Spirit',1,p);c.t=false;c.roundW=(c.roundW||0)+1;c.roundX=(c.roundX||0)+1;c.roundF=(c.roundF||0)+1;break}
 case 796:{c.t=true;spendSphere('Lore',1,p);S.stage.filter(x=>x.type==='Location').forEach(l=>modify(l,'r',-1,796));break}
 case 799:{
  let cnt=0;
  while(s.hand.length){
   let d=yield* pick(p,t,'Buang kartu tangan ('+cnt+' dibuang).',s.hand,cnt>0);
   if(!d)break;yield* discardFromHand2(p,d);cnt++;
  }
  if(cnt>0){c.t=true;s.noldorDisc=(s.noldorDisc||0)+cnt}
  break}
 case 807:{
  let d=yield* pick(p,t,'Buang 1 kartu tangan.',s.hand,true);if(!d)return;
  let hurtAll=S.team.filter(x=>x.d>0);k=hurtAll.length===1?hurtAll[0]:yield* pick(p,t,'Pilih karakter untuk dipulihkan 1 luka.',hurtAll);if(!k)return;
  c.caregiverUsed=(c.caregiverUsed||0)+1;yield* discardFromHand2(p,d);heal2(k,1);break}
 case 808:{
  let hurtAll=S.team.filter(x=>x.d>0);k=hurtAll.length===1?hurtAll[0]:yield* pick(p,t,'Pilih karakter untuk dipulihkan 3 luka.',hurtAll,true);
  if(!k)return;c.t=true;spendSphere('Lore',1,p);heal2(k,3);break}
 case 810:{
  let ls=locations().filter(l=>!noStageProg(l));k=ls.length===1?ls[0]:yield* pick(p,t,'Pindahkan '+c.p+' kemajuan ke lokasi.',ls,true);
  if(!k)return;let amt=c.p;c.p=0;c.t=true;yield* progress2(amt,k);break}
 case 814:{
  let locHost=locations().find(l=>l.a.includes(c)),rs=free(p).filter(x=>trait(x,'Ranger')||trait(x,'Scout'));
  let r=rs.length===1?rs[0]:yield* pick(p,t,'Lelahkan Ranger/Scout untuk −2 Ancaman.',rs,true);
  if(!r||!locHost)return;r.t=true;c.b.gcUsed=true;modify(locHost,'r',-2,814);break}
 case 823:{
  c.t=true;h.t=true;let picked=[];
  for(let m=0;m<2;m++){
   let cand=allies().filter(x=>!picked.includes(x));if(!cand.length)break;
   let al=yield* pick(p,t,'Pilih sekutu untuk disiapkan & +1/+1 ('+(m+1)+'/2).',cand,m>0);
   if(!al)break;picked.push(al);al.t=false;modify(al,'x',1,823);modify(al,'f',1,823);
  }
  break}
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
 let plan=planning===p,gTop=gandalfTopCard(p),cards=seat(p).hand.filter(c=>!reason2(p,c,plan)).concat(gTop&&!reason2(p,gTop,plan)?[gTop]:[]),ab=abilities2(p),a=[...cards,...ab];
 let note=typeof desc==='function'?desc():desc;
 if(planning!=null&&!plan)note=label(planning)+' sedang menyusun pasukan. Kamu boleh memakai aksi atau lewat.';
 let x=((force&&(planning==null||plan))||a.length)?yield* ask(p,title,note,[skip(plan||planning==null?pass:'Lewati aksi'),...options(a,c=>cards.includes(c)?(c===gTop?'Atas Dek (Gandalf) · ':'Mainkan · ')+effectiveCost(c,p)+' bekal':'Gunakan · '+who(c))],{mode:'action',plan}):null;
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
 active().concat(gear()).forEach(c=>c.b={});S.players.forEach(s=>{s.together=false;s.silvanDisc=0;s.noldorDisc=0;s.tacticsDisc=0;s.dunedainDisc=0;s.valourDisc=0;s.treePeopleUsed=false;s.forthEorlingas=false;s.failedHidePhase=false;s.vanish20=false;s.knifeWorkDraw=false});
 S.bonus=0;S.noQuestProg=false;S.rallyValour=false;S.ringDrawsPhase=false;S.currentQuest=null;S.phase=n;tell('Ronde '+S.round+' · '+phases[n]);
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
 if(S.cfg.detail||order().some(q=>seat(q).hand.some(c=>c.i===786&&!reason2(q,c,false))||abilities2(q).some(by(783))))yield* actions('Awal misi','Gunakan aksi sebelum memilih peserta.');
 for(let p of order()){
 if(!live(p))continue;
 let groups=[],a=free(p).concat(mine(p).filter(x=>x.i===809&&x.t)).filter(x=>x.i!==219),sel=a.length?yield* selectMany(p,'Pilih peserta misi',a,'Kirim ke misi',x=>'Tekad tim '+(will()+sum(x,wp))+' · Ancaman area '+danger()+'. Sisakan pembela.'):[];groups.push(...sel);
 for(let h of sel){if(!noExhaustQuest(h,p)){h.t=true;if(has(h,712))yield* hurt2(h,1)}h.q=true}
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
 if(h.i===793&&S.stage.some(x=>x.type==='Location'&&!noStageProg(x))&&(yield* yn(h.ctrl,h.name,'Taruh 1 kemajuan di lokasi area ancaman (+1 Tekad jika belum selesai)?'))){
  let ls=S.stage.filter(x=>x.type==='Location'&&!noStageProg(x)),l=ls.length===1?ls[0]:yield* pick(h.ctrl,h.name,'Pilih lokasi.',ls,true);
  if(l){yield* progress2(1,l);if(S.stage.includes(l))modify(h,'w',1,793)}
 }
 }
 }
 if(S.cfg.detail||order().some(q=>seat(q).hand.some(c=>c.i===804&&!reason2(q,c,false))))yield* actions('Sebelum membuka pertemuan','Kalian dapat memakai aksi misi.');
 let extraSagaReveal=0;
 if(ringBearer()&&has(ringBearer(),658)){
  if(oneRing()&&!oneRing().t&&(yield* yn(S.first,'Weight of the Ring','Lelahkan The One Ring agar tidak membuka 1 pertemuan tambahan?','Lelahkan Cincin')))exhaustOneRing2();
  else extraSagaReveal++;
 }
 if(S.q===690&&!S.stage.some(x=>x.type==='Enemy'))extraSagaReveal++;
 if(S.q===720)extraSagaReveal+=order().length;
 if(S.stage.some(by(635))){
  if(S.aside.some(by(745))&&(yield* yn(S.first,'Bill Ferny','Kocok 1 Ringwraith ke dek pertemuan agar pemain tidak menaikkan ancaman?','Kocok Ringwraith'))){S.enc.push(takeAside(745));shuffle(S.enc)}
  else for(let p of order()){let nf=mine(p,questers()).filter(h=>h.type==='Hero'&&h.sphere!=='Fellowship'&&!h.ringBearer).length;if(nf>0)threat2(p,nf,'Bill Ferny')}
 }
 let n=Math.max(0,(S.q===124?0:order().length+Number(S.q===123||S.q===144||(S.q===389&&!S.loc?.safe)))+extraSagaReveal-skipReveal);
 tell('Buka '+n+' kartu pertemuan untuk '+order().length+' pemain.',S.q);while(n--)yield* reveal2();
 if(S.currentQuest?.i===415)yield* reveal2();
 yield* actions('Hasil misi',()=>will()+' tekad bersama − '+danger()+' ancaman = '+(will()-danger())+'. Gunakan aksi atau lewatkan.','Setujui hasil',null,true);
 let d=will()-danger();tell('Misi · '+will()+' tekad − '+danger()+' ancaman = '+d+'.');
 if(d>0){
  let remProg=d;
  for(let alLoc of [...S.stage.filter(l=>l.type==='Location'&&has(l,813)&&!noStageProg(l))]){
   if(remProg<=0)break;
   let maxPut=Math.min(remProg,locGoal(alLoc)-alLoc.p);
   if(maxPut>0&&(yield* yn(S.first,'Explorer’s Almanac','Alihkan '+maxPut+' kemajuan misi ke '+alLoc.name+' lebih dulu?','Taruh '+maxPut))){remProg-=maxPut;yield* progress2(maxPut,alLoc)}
  }
  if(remProg>0)yield* progress2(remProg);
  for(let me of questers().filter(by(810)))me.p=(me.p||0)+1;
  if(S.q===716){let nl=S.stage.filter(x=>x.type==='Location'&&!x.unique);if(nl.length)yield* remove2(nl[0])}
  if(S.q===717){let dst=yield* player(S.first,C[717]);ownH(dst).forEach(h=>h.t=false)}
  if(S.q===718){let dst=yield* player(S.first,C[718]);draw2(dst,2);threat2(dst,-2,'The Seat of Amon Hen')}
  if(S.q===719&&S.fight.length)yield* remove2(S.fight[0]);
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
 for(let nav of [...questers().filter(by(809))])if(live(nav.ctrl)){
  let sn=seat(nav.ctrl);
  if(sn.hand.length&&(yield* yn(nav.ctrl,nav.name,'Buang 1 kartu tangan untuk mempertahankan Lindon Navigator?','Buang 1 kartu'))){
   let dn=yield* pick(nav.ctrl,nav.name,'Pilih kartu tangan yang dibuang.',sn.hand);if(dn)yield* discardFromHand2(nav.ctrl,dn);else yield* leave2(nav,'discard');
  }else yield* leave2(nav,'discard');
 }
 if(S.loc?.safe){let sf=S.loc;S.loc=null;clean(sf);S.victory.push(sf);tell(sf.name+' (Safe) berpindah ke Victory Display!',sf.i)}
 if(S.q===397){if(locations().length)yield* splash2([...S.team],1);else win(true,'Kalian berhasil lolos dari Carn Dûm!')}
 if(S.ringDrawsPhase){S.ringDrawsPhase=false;for(let se of [...S.stage.filter(x=>x.type==='Enemy'&&![668,693].includes(x.i))])yield* engage2(se,S.first)}
 if(S.stage.some(by(692))){
  yield* tickDoomMoria2(1);
  let bal=enemies().find(by(693));
  if(bal&&live(S.first)){deal(bal);yield* defend(S.first,bal,false,true);clearShadows(bal)}
 }
 S.currentQuest=null
}
function* travel2(){
 if(S.skipTravelRound){tell('Fase Perjalanan dilewati ronde ini.');return}
 if(order().some(q=>abilities2(q).some(by(769))))yield* actions('Awal perjalanan','Mariner’s Compass siap menukar lokasi area ancaman.');
 if(!S.loc){
 let p=S.first,s=seat(p),ls=locations().filter(l=>!l.guard&&!(l.i===472&&(S.q!==387||S.progress<16))&&!(l.i===612&&locations().some(x=>x!==l))&&!(l.i===630&&(!oneRing()||oneRing().t))&&!(l.i===648&&!(S.burdenDeck?.length))&&!(l.i===728&&locations().some(by(729)))&&!(l.i===732&&!S.stage.some(x=>x.type==='Enemy'))&&(l.i!==76||order().every(j=>ownH(j).some(h=>!h.t)))&&(l.i!==85||s.hand.length>=2)&&(!([77,152,153,174,412,649].includes(l.i))||S.enc.length)&&(l.i!==149||order().every(j=>seat(j).hand.length>=1))&&(l.i!==166||l.d>=4)&&(l.i!==171||(caveTorch()&&!caveTorch().t)));
 let must=ls.filter(by(99)),mustSaga=[665,666,667].includes(S.q)&&ls.length>0,l=yield* pick(p,'Pilih lokasi',must.length?'The East Bight wajib dikunjungi.':mustSaga?'Perjalanan wajib di Caradhras/Hollin.':'Pemain pertama memilih tujuan bersama.',must.length?must:ls,!must.length&&!mustSaga,c=>(c.safe?'Safe · ':'')+risk(c)+' ancaman · '+(locGoal(c)-c.p)+' kemajuan tersisa');
 if(l){
 if(l.i===612)yield* resolveHideTest2(p,3,l.name);
 if(l.i===614)yield* resolveHideTest2(p,1,l.name);
 if(l.i===630)exhaustOneRing2();
 if(l.i===648&&S.burdenDeck?.length){let bc=S.burdenDeck.shift();(S.earnedFordBurdens??=[]).push(bc.i);yield* revealCard2(bc,null)}
 if(l.i===649)yield* reveal2();
 if(l.i===700){
  let oc=S.enc.concat(S.ed).find(by(694));if(oc){pull(S.enc,oc);pull(S.ed,oc);S.stage.push(oc)}
  for(let k=1;k<order().length;k++){let fe=S.enc.concat(S.ed).find(x=>x.type==='Enemy');if(fe){pull(S.enc,fe);pull(S.ed,fe);S.stage.push(fe)}}
  shuffle(S.enc);
 }
 if(l.i===704&&S.enc.length){let dc=S.enc.shift();S.ed.push(dc);if(typeof dc.threat==='number'&&dc.threat>0)for(let j of order())threat2(j,dc.threat,l.name)}
 if((l.i===726||l.i===731)&&S.enc.concat(S.ed).some(x=>x.type==='Enemy')){let fe=yield* searchEnc2(p,x=>x.type==='Enemy',l.name,'Tambahkan 1 musuh ke area ancaman.',true);if(fe)S.stage.push(fe)}
 if(l.i===732&&S.stage.some(x=>x.type==='Enemy')){let se=S.stage.find(x=>x.type==='Enemy');if(se)yield* engage2(se,p)}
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
 if(l.i===611)for(let j of order())if(foes(j).some(e=>trait(e,'Nazgûl'))&&ownH(j).some(h=>h.t)){let rh=yield* pick(j,l.name,'Siapkan 1 pahlawanmu.',ownH(j).filter(h=>h.t),true);if(rh)rh.t=false}
 if(l.i===629){let als=s.hand.filter(x=>x.type==='Ally'&&unique(x));if(als.length){let al=yield* pick(p,l.name,'Masukkan 1 sekutu gratis dari tangan.',als,true);if(al)yield* enter2(p,pull(s.hand,al),'search')}}
 if(l.i===632)for(let fe of [...S.fight]){pull(S.fight,fe);fe.ctrl=null;S.stage.push(fe)}
 if(l.i===633){let nu=enemies().filter(e=>!e.unique);if(nu.length){let ue=nu[0];pull(S.stage,ue);pull(S.fight,ue);ue.ctrl=null;(l.underEnemies??=[]).push(ue)}}
 for(let ra of S.stage.filter(by(730)))for(let j of order())threat2(j,1,'River Anduin');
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
 if(S.team.some(by(811))&&(l.quest_points||0)>0){
  for(let q of order())if(canSpendSphere('Spirit',1,q)&&(yield* yn(q,'Robin Smallburrow','Bayar 1 bekal Spirit untuk +'+(l.quest_points||0)+' ambang pertemuan semua musuh ronde ini?','Bayar 1 Spirit'))){
   spendSphere('Spirit',1,q);S.roundEngDelta=(S.roundEngDelta||0)+(l.quest_points||0);break
  }
 }
 }
 }
 if(S.cfg.detail)yield* actions('Sesudah perjalanan','Gunakan aksi sebelum pertemuan.')
}
function* encounter2(){
 if(S.q===714){tell('The Great River · Fase Pertemuan dilewati.');return}
 for(let fr of [...S.stage.filter(by(653))]){
  if(typeof S.ringLife==='number'&&S.ringLife>1&&(yield* yn(S.first,fr.name,'Kurangi 1 Nyawa Pembawa Cincin agar Fell Rider tidak menghadapi Pemain Pertama?','Kurangi 1 Nyawa')))reduceRingLife2(1,fr.name);
  else yield* engage2(fr,S.first);
 }
 for(let oc of [...S.stage.filter(by(694))])yield* engage2(oc,S.first);
 const waiting=()=>S.stage.filter(e=>e.type==='Enemy'&&![515,407,668,693].includes(e.i));
 for(let p of order()){
 let optMax=ownH(p).some(by(303))?2:1;
 for(let ep=0;ep<optMax;ep++){
  let a=waiting().filter(x=>!x.no_opt_engage&&x.i!==635&&!(x.i===636&&ringExhausted())&&S.loc?.i!==632);if(!a.length)break;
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
 for(let h of list)if(h.i===755&&h.r>=1&&(yield* yn(h.ctrl,h.name,'Bayar 1 bekal Na’asiyah untuk +2 Serangan pada serangan ini?','+2 Serangan'))){h.r--;modify(h,'x',2,755)}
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
  for(let q of new Set(attackers.map(a=>a.ctrl)))if(live(q)&&seat(q).knifeWorkDraw)draw2(q,1);
  for(let h of attackers.filter(h=>S.team.includes(h))){
   if(h.i===4&&(yield* yn(h.ctrl,h.name,'Tambah 2 kemajuan setelah mengalahkan musuh?')))yield* progress2(2);
   if(h.i===776&&enemies().some(o=>o!==e&&(o.traits||[]).some(tr=>trait(e,tr)))){
    for(let q of order())if(canSpendSphere('Tactics',1,q)&&(yield* yn(q,h.name,'Bayar 1 bekal Tactics untuk memberi 2 luka ke musuh sesifat?','Bayar 1 Tactics'))){
     let cand=enemies().filter(o=>o!==e&&(o.traits||[]).some(tr=>trait(e,tr)));
     let tgt=cand.length===1?cand[0]:yield* pick(q,h.name,'Pilih sasaran.',cand,true);
     if(tgt){spendSphere('Tactics',1,q);yield* hurt2(tgt,2)}
     break
    }
   }
   for(let a of h.a.filter(by(53)))if(yield* yn(h.ctrl,a.name,'Tambah 1 kemajuan setelah mengalahkan musuh?'))yield* progress2(1);
   for(let a of h.a.filter(x=>x.i===300&&!x.t))if(yield* yn(h.ctrl,a.name,'Lelahkan Rohan Warhorse untuk menyiapkan '+h.name+'?')){a.t=true;h.t=false}
 if(h.i===304&&enemies().some(x=>x.ctrl!==h.ctrl)&&(yield* yn(h.ctrl,h.name,'Tarik 1 musuh yang belum terlibat denganmu?'))){let f=yield* pick(h.ctrl,h.name,'Pilih musuh.',enemies().filter(x=>x.ctrl!==h.ctrl),true);if(f)yield* engage2(f,h.ctrl)}
 if((e.hit_points||0)>=5)for(let sn of h.a.filter(x=>x.i===317&&!x.t))if(yield* yn(h.ctrl,sn.name,'Lelahkan Sword of Númenor untuk +1 bekal?')){sn.t=true;giveRes2(h,1)}
 if(h.i===581&&attackers.some(x=>x!==h&&x.t)&&(yield* yn(h.ctrl,h.name,'Siapkan 1 karakter lain yang ikut menyerang?'))){let o=yield* pick(h.ctrl,h.name,'Pilih rekan penyerang.',attackers.filter(x=>x!==h&&x.t));if(o)o.t=false}
 if(trait(e,'Orc'))for(let gl of h.a.filter(by(685)))draw2(h.ctrl,1);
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
 if(defs.some(by(777))){
  for(let q of order())if(canSpendSphere('Leadership',1,q)&&(yield* yn(q,'Déorwine','Bayar 1 bekal Leadership untuk membatalkan efek bayangan '+t+'?','Batalkan'))){spendSphere('Leadership',1,q);return}
 }
 if(!cancelBlocked()&&(yield* response2(62,'Batalkan bayangan '+t+'?')))return;
 let prevExtra=ctx.extra;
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
 if(ctx.extra>prevExtra&&defs.some(h=>S.team.includes(h))&&(yield* response2(805,'Tides of Fate: pembela +3 Pertahanan untuk serangan ini?'))){
  let d0=defs.find(h=>S.team.includes(h));
  if(d0){
   modify(d0,'f',3,805);
   if(canSpendSphere('Tactics',2)&&(yield* yn(d0.ctrl,'Tides of Fate','Bayar 2 bekal Tactics untuk menyiapkan '+d0.name+' & +3 Serangan?','Bayar 2 Tactics'))){spendSphere('Tactics',2);d0.t=false;modify(d0,'x',3,805)}
  }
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
 if(!live(p)||(wolf?S.wolf!==e:(!stageAtk&&!foes(p).includes(e)))||has(e,32)||e.b.feint===p||S.loc?.i===632)return;
 S.attacking=e;
 if(S.campaign&&S.sc===16&&S.burdenDeck?.length&&(yield* yn(p,'Flight to the Ford (Kampanye)','Kocok kartu teratas dek Burden ke pertemuan untuk membatalkan serangan '+e.name+'?','Batalkan Serangan'))){
  let bc=S.burdenDeck.shift();(S.earnedFordBurdens??=[]).push(bc.i);S.enc.push(bc);shuffle(S.enc);S.attacking=null;return
 }
 if(e.i===745&&ringExhausted())yield* deal2(e,p);
 if(e.i===169&&caveTorch()&&!caveTorch().t&&(yield* yn(caveTorch().ctrl,e.name,'Lelahkan Cave Torch untuk membatalkan serangan Cavern Warg dan mengembalikannya ke area ancaman?','Batalkan serangan'))){
 yield* exhaustCaveTorch2(caveTorch());pull(S.fight,e);e.ctrl=null;S.stage.push(e);tell('Serangan Cavern Warg dibatalkan oleh Cave Torch.',169);return
 }
 let ctx={extra:0,wolves:[],returnAfter:false,returnOnKill:false,threatPerDmg:false,extraAttack:false},defs=[],valid=()=>live(p)&&(wolf?S.wolf===e:active().includes(e))&&!has(e,32);
 if(e.i===82)yield* deal2(e,p);
 if(e.i===95)threat2(p,1,e.name);
 if(S.cfg.detail&&valid())yield* actions('Musuh menyerang',e.name+' menyerang '+label(p)+'. Gunakan aksi sebelum memilih pembela.');
 if(!valid())return;
 let holdTheLine=false,holdLineReady=false;
 if(!wolf&&(yield* response2(774,'Hold the Line: izinkan hingga 3 pembela untuk '+label(p)+'?',[p]))){
  holdTheLine=true;
  if(canSpendSphere('Tactics',2)&&(yield* yn(p,'Hold the Line','Bayar 2 bekal Tactics bersama untuk menyiapkan pembela yang tak terluka?','Bayar 2 Tactics'))){spendSphere('Tactics',2);holdLineReady=true}
 }
 if(mine(p,tired()).some(x=>x.i!==808)&&(yield* response2(772,'Anchor Watch: nyatakan karakter lelah milikmu sebagai pembela?',[p]))){
  let maxAw=Math.max(1,discardCount(772,p));
  for(let aw=0;aw<maxAw&&mine(p,tired()).some(x=>x.i!==808&&!defs.includes(x));aw++){
   let ex=yield* pick(p,'Anchor Watch','Pilih karakter lelah ('+(aw+1)+'/'+maxAw+').',mine(p,tired()).filter(x=>x.i!==808&&!defs.includes(x)),aw>0);
   if(!ex)break;defs.push(ex);
  }
 }
 let a=mine(p).filter(h=>!blocked(h)&&!defs.includes(h));
 if(a.length&&(seat(p).together||holdTheLine)&&!wolf)defs.push(...(yield* selectMany(p,'Bertahan bersama',a,'Konfirmasi',ls=>e.name+' · '+atk(e)+' serangan melawan '+sum([...defs,...ls],def)+' pertahanan.')).slice(0,holdTheLine?Math.max(0,3-defs.length):99));
 else if(a.length&&!defs.length){
 let h=yield* pick(p,'Bertahan',e.name+' · '+atk(e)+' serangan. Lewati untuk meminta Sentinel jika tersedia.',a,true,h=>def(h)+' pertahanan · '+life(h)+' nyawa');if(h)defs.push(h)
 }
 if(!defs.length)for(let j of others(p)){
 let h=yield* pick(j,'Bantu dengan Sentinel',e.name+' menyerang '+label(p)+'. Pilih pembela atau teruskan.',free(j).filter(h=>sentinel(h)&&!blocked(h)),true,x=>def(x)+' pertahanan · '+life(x)+' nyawa');if(h){defs.push(h);break}
 }
 for(let h of defs){if(!noExhaustCombat(h))h.t=true;if(has(h,712))yield* hurt2(h,1)}
 if(defs.length)cue('guard',defs[0]);
 if(defs.some(h=>h.ctrl===p&&trait(h,'Noble'))&&foes(p).includes(e)&&(yield* response2(775,'Terrible to Behold: kembalikan '+e.name+' ke area ancaman & batalkan serangannya?',[p]))){
  pull(S.fight,e);e.ctrl=null;S.stage.push(e);clearShadows(e);S.attacking=null;return
 }
 for(let h of defs)if(h.i===755&&h.r>=1&&(yield* yn(h.ctrl,h.name,'Bayar 1 bekal Na’asiyah untuk +2 Pertahanan pada serangan ini?','+2 Pertahanan'))){h.r--;modify(h,'f',2,755)}
 if(defs.some(by(579))){
  let rb=defs.find(by(579)),ring=oneRing();
  if(rb.r>=1&&ring&&!ring.t&&(yield* yn(rb.ctrl,'Frodo Baggins (Pelindung)','Lelahkan The One Ring & bayar 1 bekal Fellowship: serangan '+e.name+' tidak memberi luka dan semua pemain +2 ancaman?','Lindungi (Cincin)'))){
   rb.r--;exhaustOneRing2();for(let q of order())threat2(q,2,'Frodo Baggins');clearShadows(e);S.attacking=null;return
  }
 }
 for(let dHero of defs.filter(x=>x.type==='Hero'))for(let st of dHero.a.filter(by(683)))if(S.enc.length&&(yield* yn(dHero.ctrl,st.name,'Buang kartu teratas pertemuan untuk melukai '+e.name+'?'))){let dc=S.enc.shift();S.ed.push(dc);let dm=typeof dc.threat==='number'?dc.threat:0;if(dm>0&&(yield* hurt2(e,dm))){S.attacking=null;return}}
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
 let undefPool=ownH(p).concat(ownH(p).every(x=>trait(x,'Hobbit'))?mine(p).filter(by(595)):[]);
 let h=!n?null:g.length===1?g[0]:yield* pick(p,'Penerima luka',e.name+' · '+n+' luka. '+(!g.length?'Tanpa pembela, semua luka harus diterima satu pahlawan.':''),g.length?g:undefPool);
 clash([e],h||g[0],power(),armor(),g);
 let killedChar=false,hadWarriorDef=h&&defs.includes(h)&&trait(h,'Warrior'),warriorAtk=hadWarriorDef?(C[h.i]?.attack||0):0;
 if(h){let excess=n-life(h);killedChar=yield* hurt2(h,n,e.i===93);if(e.i===93&&excess>0)threat2(p,excess,e.name);if(e.i===168&&excess>0){S.progress=Math.max(0,S.progress-excess);tell('Great Cave-troll mengurangi '+excess+' kemajuan misi dari kelebihan luka!',168)}if(ctx.threatPerDmg&&n>0)threat2(p,n,'Collapsed Mine')}
 if(killedChar&&hadWarriorDef&&warriorAtk>0&&active().includes(e)&&(yield* response2(788,'Last Stand: berikan '+warriorAtk+' luka ke '+e.name+'?'))){yield* hurt2(e,warriorAtk)}
 if(holdLineReady)for(let hd of guards())if(n===0||hd!==h)hd.t=false;
 for(let dHero of guards().filter(x=>x.type==='Hero'))for(let ad of dHero.a.filter(x=>x.i===766&&!x.t))if(yield* yn(dHero.ctrl,ad.name,'Lelahkan Armored Destrier untuk menyiapkan '+dHero.name+' & buang 1 bayangan musuh lain?')){
  ad.t=true;dHero.t=false;
  let oSh=foes(p).find(foe=>foe!==e&&foe.sh.length>0);if(oSh)S.ed.push(oSh.sh.pop());
 }
 if(S.cfg.detail)yield* actions('Sesudah luka','Gunakan aksi sebelum serangan musuh berakhir.');
 if(valid()){
 if(e.i===81)e.r++;
 if((e.i===96&&noEffect||ctx.returnAfter||(ctx.returnOnKill&&killedChar))&&S.fight.includes(e)){pull(S.fight,e);e.ctrl=null;S.stage.push(e)}
 if(e.i===100)S.progress=Math.max(0,S.progress-1);
 if(e.i===671&&S.loc){S.loc.d=(S.loc.d||0)+1;if(S.loc.i===674&&S.loc.d>=9)win(false,'Doors of Durin runtuh oleh Howling Warg!')}
 for(let dHero of g)for(let andu of dHero.a.filter(a=>a.i===686&&!a.t))if(active().includes(e)&&(yield* yn(dHero.ctrl,andu.name,'Lelahkan Andúril untuk langsung membalas menyerang '+e.name+'?'))){andu.t=true;yield* attack2(e,[dHero])}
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
 if(S.loc?.i===728){tell('The Argonath aktif · Fase Pertempuran dilewati!');return}
 if(S.loc?.i===632){tell('Midgewater aktif · Tidak ada pertempuran di rawa!');return}
 S.inCombat=true;S.riders=[];
 try{
 let arch=totalArchery();
 if(arch>0){
  let ps=order();
  for(let m=0;m<arch;m++){let tp=ps[m%ps.length];if(live(tp)&&mine(tp).length){let t=mine(tp).length===1?mine(tp)[0]:yield* pick(tp,'Archery '+arch,'Pilih karaktermu penerima 1 luka panah.',mine(tp));if(t)yield* hurt2(t,1)}}
 }
 let oathPlayers=[];
 for(let p of order())if(mine(p).some(x=>x.unique&&trait(x,'Rohan'))&&mine(p).some(x=>x.unique&&trait(x,'Gondor'))&&(yield* response2(293,'Oath of Eorl: serang musuh lebih dulu sebelum musuh menyerang?',[p]))){oathPlayers.push(p);yield* attackTurn(p)}
 for(let p of order())for(let e of foes(p).sort((a,b)=>encCost(b)-encCost(a)))if(!(S.loc?.i===651&&trait(e,'Nazgûl')))yield* deal2(e,p);
 yield* actions('Sebelum serangan','Gunakan aksi pertempuran, misalnya Feint untuk melindungi rekan.');
 for(let wat of [...S.stage.filter(by(668))])if(!wat.noAttackRound)for(let p of order()){deal(wat);yield* defend(p,wat,false,true);clearShadows(wat)}
 for(let bal of [...S.stage.filter(by(693))])if(!bal.noAttackRound&&live(S.first)){deal(bal);yield* defend(S.first,bal,false,true);clearShadows(bal)}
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
 if(has(h,496)||h.noReadyRound)continue;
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
 if(h.i===72||h.i===586||h.i===596||h.musterTemp)yield* leave2(h,'discard');
 if(h.i===622){let rb=ringBearer();if(rb&&rb.r>=1&&(yield* yn(S.first,'Gildor Inglorion','Bayar 1 bekal Fellowship untuk mempertahankan Gildor?','Bayar 1')))rb.r--;else yield* leave2(h,'discard')}
 if(h.cardolanTemp)yield* leave2(h,'shuffle');
 if(has(h,116))threat2(h.ctrl,2,'Dungeon Torch');
 if(has(h,117))yield* hurt2(h,1);
 if(has(h,181))threat2(h.ctrl,2,'Guilty Conscience')
 }
 for(let ds of [...S.team.filter(by(762))]){
  if(canSpendSphere('Leadership',1)&&(yield* yn(ds.ctrl,ds.name,'Bayar 1 bekal Leadership bersama untuk mempertahankan Dwarven Sellsword?','Bayar 1 Leadership')))spendSphere('Leadership',1);
  else yield* leave2(ds,'discard');
 }
 for(let p of order())if(seat(p).justiceEliminate){seat(p).justiceEliminate=false;eliminate(p)}
 for(let p of order())if(ownH(p).some(by(308))){let sp=seat(p);while(sp.hand.length)toss(sp.hand.pop())}
 for(let bs of [...S.fight.filter(e=>has(e,750))]){pull(S.fight,bs);bs.ctrl=null;S.stage.push(bs)}
 if(S.sc===16)reduceRingLife2(1,'Akhir ronde Flight to the Ford');
 if(S.q===627){
  let n=order().length;
  if(S.progress>=n&&(!S.aside.some(by(745))||(yield* yn(S.first,'Into the Wild','Kurangi '+n+' kemajuan misi agar tidak mengocok 1 Ringwraith?','Kurangi kemajuan'))))S.progress=Math.max(0,S.progress-n);
  else if(S.aside.some(by(745))){S.enc.push(takeAside(745));shuffle(S.enc)}
 }
 if(S.q===715){
  S.ed.push(takeAside(727),takeAside(721));shuffle(S.ed);S.enc.push(...S.ed.splice(0));
  let st3=yield* ask(S.first,'Amon Hen · Pilih Tahap 3A','Pilih misi pencarian di Amon Hen:',[716,717,718,719].map(id=>choose(C[id].name,id,C[id],C[id].effect_summary)));
  S.q=st3||716;S.progress=0;cue('quest',C[S.q]);
  if(danger()<4)yield* reveal2();
 }
 for(let c of [...active(),...gear()])Object.assign(c,{used:false,done:false,rush:0,support:0,roundW:0,roundX:0,roundF:0,noExhaustQuest:false,noAttackRound:false,noReadyRound:false,zeroStatsRound:false,lustZeroW:false,wargEngDelta:0,locProgRound:0,caregiverUsed:0,threatRaisedRound:false,hitBy:[]});
 S.players.forEach(s=>{s.eowyn=false;s.engagedThisRound=false});S.allyPlayed=false;S.support=false;S.qProgRound=0;S.noQuestThreat=false;S.skipQuestRound=false;S.skipTravelRound=false;S.zeroEngRound=false;S.roundArcheryBonus=0;S.attacking=null;
 cue('refresh');
 if(S.cfg.lesson8&&S.round===1)yield* ask(S.first,"Ronde pertama selesai","Semua karakter siap kembali. Ancaman tiap pemain naik 1 dan bendera berpindah ke Pemain 2.",[skip("Lanjut bermain bebas")],{mode:"graduated"});
 S.round++
}
function* opening(config){
 for(let p of order()){
 let s=seat(p);
 let startCh=yield* ask(p,'Tangan awal','Periksa enam kartu. Kamu boleh menukar semuanya sekali.',[skip('Simpan tangan'),choose('Tukar semua kartu',true),...(ownH(p).some(by(760))?[choose('Galdor: Ganti sebagian kartu','galdor')]:[])],{mode:'hand'});
 if(startCh==='galdor'){
  let discCnt=0;
  while(s.hand.length){
   let d=yield* pick(p,'Galdor of the Havens','Pilih kartu tangan awal yang ingin diganti ('+discCnt+' dipilih).',s.hand,true);
   if(!d)break;toss(pull(s.hand,d));discCnt++;
  }
  if(discCnt>0)draw2(p,discCnt);
 }else if(startCh){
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
 // MEC109 Saga Campaign Setup Prompts (Co-op)
 if(sc>=14&&camp){
  if((camp.boons||[]).includes(622)&&!S.team.some(by(622)))S.team.push(piece(622,S.first));
  if(sc===16&&camp.earnedBreeTitle&&!gear().some(a=>a.i>=640&&a.i<=643)){
   let pool=[640,641,642,643];
   for(let p of order()){
    if(!pool.length)break;
    let tCard=yield* pick(p,'Gelar Pahlawan Bree','Pilih 1 Boon Permanen.',pool.map(card));
    let hPool=ownH(p).filter(h=>!h.ringBearer);
    if(tCard&&hPool.length){pull(pool,tCard.i);let th=yield* pick(p,'Pasang '+tCard.name,'Pilih pahlawanmu.',hPool);if(th)yield* attach2(th,tCard)}
   }
  }
  if(sc===17){
   let arts=[683,684,685,686];
   for(let p of order()){
    if(!arts.length)break;
    let ch=yield* pick(p,'Pusaka Rivendell','Pilih 1 kartu Boon pusaka untuk tanganmu.',arts.map(id=>piece(id,p)));
    if(ch){pull(arts,ch.i);seat(p).hand.push(ch);(S.gainedBoons??=[]).push(ch.i)}
   }
   for(let rem of arts){seat(S.first).deck.push(piece(rem,S.first));(S.gainedBoons??=[]).push(rem)}
   shuffle(seat(S.first).deck);
  }
  if(sc===19){
   let gifts=[737,738,739,740].filter(id=>!(camp.removedBoons||[]).includes(id));
   for(let p of order()){
    if(!gifts.length)break;
    let gCard=yield* pick(p,'Hadiah Galadriel','Pilih 1 hadiah dari Lothlórien.',gifts.map(id=>piece(id,p)));
    if(gCard){pull(gifts,gCard.i);let th=yield* pick(p,'Pasang '+gCard.name,'Pilih pahlawanmu.',ownH(p));if(th){yield* attach2(th,gCard);(S.gainedBoons??=[]).push(gCard.i)}}
   }
  }
 }
 S.setting=false
}
function* game2(config){
 init2(config);
 try{
 yield* opening(config);
 for(;;){
 yield* phase2(0);
 for(let p of order())for(let h of ownH(p))if(!has(h,496))h.r+=1+count(h,134)+(h.i===302&&foes(p).length>=2?1:0)+(has(h,824)&&outlandsFourSpheres(p)?1:0);
 for(let p of order()){
  let sp=seat(p),preLen=sp.hand.length;
  draw2(p,1+(mine(p).some(by(191))&&mine(p).filter(x=>trait(x,'Dwarf')).length>=5?1:0)+(ownH(p).some(by(308))?3:0)+(ownH(p).some(by(757))?1:0));
  if(ownH(p).some(by(757))&&sp.hand.length>preLen){
   let drawnCards=sp.hand.slice(preLen),dc=drawnCards.length===1?drawnCards[0]:yield* pick(p,'Círdan the Shipwright','Pilih 1 dari kartu yang baru ditarik untuk dibuang.',drawnCards);
   if(dc)yield* discardFromHand2(p,dc);
  }
 }
 if(S.cfg.detail)yield* actions('Bekal','Setiap pahlawan aktif mendapat bekal. Gunakan aksi sebelum persiapan.');
 yield* phase2(1);
 for(let p of order())if(live(p))yield* actions('Persiapan','Mainkan kartu berpendar atau gunakan kemampuan. Bekal tersisa dibawa ke ronde berikutnya.','Selesai persiapan',p,true);
 if(S.q===664){
  let rev4=[],ps=order();
  for(let k=0;k<4;k++){let qp=ps[k%ps.length],tc=seat(qp).deck.shift();if(tc)rev4.push(tc)}
  if(rev4.length){
   let pFree=yield* pick(S.first,'The Council of Elrond (1/3 · Mainkan Gratis)','Pilih 1 kartu untuk dimainkan gratis.',rev4);
   if(pFree){
    pull(rev4,pFree);let ow=pFree.owner??S.first;
    if(pFree.type==='Ally'&&unique(pFree))yield* enter2(ow,pFree,'council');
    else if(pFree.type==='Attachment'&&targets2(ow,pFree)?.length){let tg=yield* pick(ow,pFree.name,'Pilih sasaran.',targets2(ow,pFree));if(tg)yield* attach2(tg,pFree);else seat(ow).hand.push(pFree)}
    else seat(ow).hand.push(pFree);
   }
   if(rev4.length){let pHand=rev4.length===1?rev4[0]:yield* pick(S.first,'The Council of Elrond (2/3 · Ke Tangan)','Pilih 1 kartu ke tangan pemiliknya.',rev4);if(pHand){pull(rev4,pHand);seat(pHand.owner??S.first).hand.push(pHand)}}
   if(rev4.length){let pBin=rev4.length===1?rev4[0]:yield* pick(S.first,'The Council of Elrond (3/3 · Buang)','Pilih 1 kartu untuk dibuang.',rev4);if(pBin){pull(rev4,pBin);toss(pBin)}}
   for(let rc of rev4){let d=seat(rc.owner??S.first).deck;d.push(rc);shuffle(d)}
  }
  if(yield* yn(S.first,'The Council of Elrond','Kocok Lust for the Ring ke dek pertemuan alih-alih semua pemain +5 ancaman?','Kocok Lust for the Ring')){S.enc.push(takeAside(687));shuffle(S.enc)}
  else for(let q of order())threat2(q,5,'The Council of Elrond');
  S.q=665;S.progress=0;cue('quest',C[665]);S.loc=takeAside(673);
  while(danger()<2*order().length&&S.enc.length)yield* reveal2();
 }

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
 if(S.sc===14){
  if(!liveItems.some(([bid])=>bid===621)&&!c.boons.includes(622))c.boons.push(622);
  if(!c.burdens.includes(624))c.burdens.push(624);
 }
 if(S.sc===15)c.earnedBreeTitle=true;
 if(S.sc===16)for(let fb of (S.earnedFordBurdens||[]))if(!c.burdens.includes(fb))c.burdens.push(fb);
 if(S.sc===17&&gear().some(by(687))&&!c.burdens.includes(687))c.burdens.push(687);
 if(S.sc===18){
  let balIn=S.stage.some(by(693))||S.fight.some(by(693));
  for(let mb of (balIn?[709,710,711,712]:[709,712]))if(!c.burdens.includes(mb))c.burdens.push(mb);
 }
 if(S.sc===19){
  c.completed=true;
  if(S.fallenHeroId&&!c.fallen.includes(S.fallenHeroId))c.fallen.push(S.fallenHeroId);
  if(!c.burdens.includes(741))c.burdens.push(741);
 }
 if(S.removedBoons?.length){c.removedBoons=[...new Set([...(c.removedBoons||[]),...S.removedBoons])];c.boons=c.boons.filter(id=>!S.removedBoons.includes(id))}
 if(S.removedBurdens?.length)c.burdens=c.burdens.filter(id=>!S.removedBurdens.includes(id));
 return c
}
return {game:game2,seat,mine,ownH,foes,reason:reason2,order,label,summary,live,targets:targets2,
 test:{init2,opening,enter2,leave2,use2,ability2,attack2,attackTurn,defend,shadow2,encounter2,reveal2,travel2,advance,phase2,quest2,combat2,refresh2,threat2,abilities2,engage2,piece,attach2,draw2,actions,progress2,hurt2}}
})();

