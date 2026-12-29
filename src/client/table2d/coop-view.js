
let duoPlaying=false,lobby=null,duoEdit=null,seenBy=null,coHist=[],coIt,coConfig,coSaved=true,coPrev=new Map();
const duoKey='lotr08-duo-',marker='lotr08-active';
const dBtn=(a,t,c='quiet')=>btn('co-'+a,t,c);
const newDuoSeat=(ids,sc=0)=>({ids:[...ids],list:buildDeck(ids,sc),auto:true,support:true,name:'Otomatis'});
function duoList(){
 let a=[];try{for(let i=0;i<localStorage.length;i++){let k=localStorage.key(i);if(k?.startsWith(duoKey))try{let x=JSON.parse(localStorage.getItem(k));if(x?.config?.id&&k===duoKey+x.config.id)a.push(x)}catch{}}}catch{}
 return a.sort((a,b)=>b.time-a.time)
}
function duoSave(prep=null){
 const reward=!!(S.end?.win&&S.campaign&&((S.sc===2&&S.team.some(by(131)))||S.cfg.camp?.reward));
 const rangerReward=!!(S.end?.win&&S.campaign&&((S.sc===4&&Math.max(...S.players.map(s=>s.threat))<40)||S.cfg.camp?.rangerReward));
 try{
 localStorage.setItem(coopSlot(coConfig),JSON.stringify({config:coConfig,hist:coHist,reward,rangerReward,time:Date.now(),round:S.round,phase:S.phase,prep,win:S.end?.win??null}));
 localStorage.setItem(marker,coConfig.id);coSaved=true
 }catch{coSaved=false}
}
function resumeDuoOnLoad(){
 try{let id=localStorage.getItem(marker),file=duoList().find(x=>x.config.id===id);if(file){duoLoad(file);return true}}catch(e){console.error(e)}
 return false
}
function resetView(){
 modal.close();modal.innerHTML='';hideTip();tip.innerHTML='';cache.clear();app.classList.remove('showInventory');window.scrollTo(0,0)
}
function duoHome(campaign=false){forgetScenes();
 duoPlaying=false;duoEdit=null;cfg=null;it=null;hist=[];rest=null;editRest=false;selecting=true;
 const files=duoList(),gift=files.find(f=>f.reward&&!files.some(y=>y.config.camp?.legacyFrom===f.config.id)),rangerGift=files.find(f=>f.rangerReward&&!files.some(y=>y.config.camp?.legacyFrom===f.config.id));
 lobby={focus:0,gift:gift?.config.id,rangerGift:rangerGift?.config.id,seats:[newDuoSeat(trios[4]),newDuoSeat(trios[5]),newDuoSeat([3,5,7])],sc:0,campaign,campMode:campaign?(mec102Active()?'mirkwood5':'core'):null,first:0,easy:true,detail:false};
 renderLobby()
}
// Fill each seat without changing previously selected heroes or hand-built decks.
const seatIcons=['king','bow','shield','star'];
function resizeParty(n){
 if(lobby.previous||![2,3,4].includes(n))return;
 let b=lobby;
 while(b.seats.length<n){
 const used=b.seats.flatMap(s=>s.ids),preferred=b.seats.length===2?[3,5,7]:[2,8,10];
 const ids=[...new Set([...preferred,...allHeroIds()])].filter(i=>!used.includes(i)).slice(0,3);
 b.seats.push(newDuoSeat(ids,b.sc))
 }
 b.seats.length=n;b.focus=Math.min(b.focus,n-1);if(b.first>=n)b.first=0;renderLobby()
}
function bench(p,j,i){
 if(lobby.previous)return false;
 const q=lobby.seats.findIndex(s=>s.ids.includes(i));return q!==-1&&q!==p
}
function rebuildSeat(s){
 if(s.auto&&!s.ids.includes(null))s.list=buildDeck(s.ids,lobby.sc)
}
function reserveFallback(){
 const {seats,camp,previous}=lobby;
 if(!previous)return;
 camp.personal??=seats.map(()=>0);
 const occupied=seats.flatMap(s=>s.ids);
 if(campaignHeroIds(camp).some(i=>!occupied.includes(i)&&!previous.flat().includes(i)&&!camp.fallen.includes(i)))return;
 seats.forEach((s,p)=>s.ids.forEach((v,j)=>{
 if(v!=null)return;
 let id=previous[p][j];s.ids[j]=id;camp.fallen=camp.fallen.filter(k=>k!==id);camp.personal[p]++;
 (lobby.savedHeroes??=[]).push(C[id].name+' · P'+(p+1));
 }))
}
function seatChanges(p){
 let {previous,seats,camp}=lobby;
 return previous?seats[p].ids.filter((i,j)=>i!=null&&previous[p][j]!==i&&!camp.fallen.includes(previous[p][j])).length:0
}
function penalty2(){
 const freeSwap=isAngmarFreeSwap(lobby.camp,lobby.sc);
 return (lobby.camp?.penalty||0)+(lobby.previous&&!freeSwap?sum(lobby.seats,(s)=>s.ids.filter((i,j)=>i!=null&&i!==lobby.previous[lobby.seats.indexOf(s)][j]).length):0)
}
function legalHero(p,j,i){
 let {previous,seats,camp}=lobby,cur=seats[p].ids[j],freeSwap=isAngmarFreeSwap(camp,lobby.sc);
 if(seats.flatMap(s=>s.ids).includes(i)||camp?.fallen.includes(i))return false;
 if(seats.flatMap(s=>s.ids).some(h=>h!=null&&h!==cur&&C[h]?.name===C[i]?.name))return false;
 if(previous){
 let old=previous[p][j];if(i===old)return true;
 if(!camp.fallen.includes(old)&&seats.some(s=>s.ids.includes(null)))return false;
 if(!freeSwap&&previous.flat().includes(i))return false;
 if(!camp.fallen.includes(old)&&!freeSwap&&old===seats[p].ids[j]&&seatChanges(p))return false
 }
 return true
}
const lobbyValid=()=>lobby.seats.every((s,p)=>!s.ids.includes(null)&&(isAngmarFreeSwap(lobby.camp,lobby.sc)||seatChanges(p)<=1)&&deckStatus(s.ids,s.list).ready)&&new Set(lobby.seats.flatMap(s=>s.ids)).size===3*lobby.seats.length;
function drawSeat(p){
 let s=lobby.seats[p],missing=s.ids.includes(null),st=missing?null:deckStatus(s.ids,s.list),pen=penalty2()+(lobby.camp?.personal?.[p]||0);
 return `<section class="seatPane d${p}">
 <div class="seatIntro"><h2>${icon(seatIcons[p])} Pemain ${p+1}</h2>
 <button class="leaderBtn" aria-pressed="${lobby.first===p}" data-act="co-first-${p}">${icon('flag')} ${lobby.first===p?'Pemain pertama':'Jadikan pertama'}</button></div>
 <div class="sixHeroes">${s.ids.map((i,j)=>{
 let old=lobby.previous?.[p][j],c=C[i];
 return `<div class="heroChip artNo${i} ${c?.sphere||'red'}"><button data-act="co-choose-${p}-${j}" aria-label="${i==null?'Ganti '+C[old].name:'Ganti '+c.name}">${i==null?icon('heart'):badge(i)}${frame}<b>${c?.name||C[old].name}</b><small>${c?c.sphere:'Gugur · ganti'}</small>${c?stats(rawHero(i)):''}<span>${icon('swap')} Ganti</span></button>${c?util('co-bio-'+i,'info','Detail '+c.name):''}</div>`}).join('')}</div>
 <div class="deckRow"><div><b>${icon('cards')} ${attr(s.name)} · ${s.list.length} kartu</b><small>${missing?'Ganti pahlawan gugur sebelum mulai.':st.message+(st.outside.length?' · '+st.outside.length+' jenis di luar bidang':'')+' · Ancaman '+squadThreat(s.ids)+(pen?' + '+pen+' = '+(squadThreat(s.ids)+pen):'')}</small></div>${!missing?dBtn('edit-'+p,'Edit dek','dbGold'):''}</div>
 <div class="miniTools">${!missing?dBtn('list-'+p,'Lihat isi')+dBtn('auto-'+p,'Susun otomatis')+(!lobby.previous&&enabledStarterDecks().length?dBtn('starter-'+p,'Dek Starter'):'')+dBtn('load-'+p,'Dek saya'):''}</div>
 ${(lobby.camp?.support||lobby.gift&&lobby.campaign)?dBtn('support-'+p,(s.support?'✓ ':'＋ ')+'Mendor’s Support','textAction'):''}
 </section>`
}
function renderLobby(){
 resetView();selecting=true;duoPlaying=false;document.body.classList.remove('dplaying','editing','camping');document.body.classList.add('settingUp','dlobby');
 let b=lobby,prep=b.previous,c=b.camp;
 if(prep){reserveFallback();duoSave(b)}
 const count=b.seats.length;
 const names=['Dua','Tiga','Empat'];
 const seatTabs=b.seats.map((s,p)=>`<button class="seatTab d${p}" data-act="co-focus-${p}" aria-pressed="${p===b.focus}"><b>${icon(seatIcons[p])} Pemain ${p+1} ${b.first===p?icon('flag'):''}</b><span>${s.ids.map(i=>C[i]?.name||'Ganti hero').join(' · ')}</span><small>${s.ids.includes(null)?'Ganti hero gugur':!deckStatus(s.ids,s.list).ready?'Periksa dek':s.list.length+' kartu · '+(squadThreat(s.ids)+penalty2()+(b.camp?.personal?.[p]||0))+' ancaman'}</small></button>`).join('');
 const savedTotal=archiveRows().length,chapNo=b.sc-campStartSc(b.camp)+1;
 app.innerHTML=`<div class="setupbar duoNav"><div class="brand">${icon('tree')}<div>The Lord of the Rings<small>KOOPERATIF · V1.5</small></div></div>
 <div class="miniTools">${util('v8-home','home8','Menu utama')+dBtn('solo',icon('undo')+'Solo')+dBtn('archive',icon('book')+'Simpanan'+(savedTotal?' · '+savedTotal:''))+btn('v8-train',icon('flag')+'Latihan','quiet')+dBtn('help',icon('info')+'Cara bermain')}</div></div>
 <div class="dSetup">${setupHeading(prep?'Siapkan bab '+chapNo :names[count-2]+' pemain, satu misi',prep?(isAngmarFreeSwap(b.camp,b.sc)?'Jeda bebas penalti! Semua pemain boleh mengganti hero tanpa penalti ancaman.'+(b.sc===12?' Hero Amarthiúl kini juga terbuka!':''):'Ganti hero gugur lebih dulu. Tiap pemain boleh menukar satu hero lain. Setiap pergantian menambah 1 ancaman awal untuk semua pemain.'):'Pilih jumlah pemain, lalu tekan nama pemain untuk mengatur tiga hero dan deknya.')}
 ${prep?'':'<div class="playersBar">'+seg('co-size-',['2 pemain','3 pemain','4 pemain'],count-2)+'</div>'}
 <div class="seatTabs" style="--n:${count}">${seatTabs}</div>
 <div class="partyEditor">${drawSeat(b.focus)}<aside class="seatPane lesson">
 <div class="cap">${b.campaign?(b.campMode==='fellowship6'?'Kampanye Saga 6 Bab · Bab '+(b.sc-13):b.campMode==='angmar9'?'Kampanye Angmar 9 Bab · Bab '+(b.sc-4):b.campMode==='mini'?'Mini-Kampanye · Bab '+(b.sc-2):b.campMode==='mirkwood5'?'Kampanye 5 Bab · Bab '+(b.sc+1):'Kampanye · Bab '+(b.sc+1)):'Skenario '+(b.sc+1)} · ${b.easy?'Mudah':'Standar'}</div>
 <h2>${scenarios[b.sc]}</h2>
 <p>${['Mulai dengan Forest Spider dan Old Forest Road. Setelah tahap kedua, satu dari dua jalur dipilih acak.', 'Buka '+count+' kartu saat persiapan. Kalahkan semua Hill Troll. Tahap kedua membuka '+(count+1)+' kartu per misi. Tahap akhir membuka '+(count*2)+' berurutan, lalu lewati pembukaan rutin.', 'Rebut tiga objektif dan selamatkan satu tawanan. Pada dua tahap awal, seluruh tim hanya boleh memainkan satu sekutu per ronde.', 'Mulai dengan The Eaves of Mirkwood di area ancaman. Jelajahi Goblin Trail untuk maju ke Tahap 3, lalu kalahkan Goblin Troop dan pasukannya!', 'Bawa Cave Torch masuk ke gua gelap Nibin-dûm! Bertahan di Surprise Attack (ambang 0), hancurkan Cracked Pillar, lalu kalahkan Goblin Chieftain di Tahap 4!', 'Bantu penjaga Iârion menumpas penyerbu Orc & side quest Angmar di hutan Chetwood!', 'Jelajahi bukit Weather Hills menumpas Orc Deck dan hadapi serangan balik Savage Counter-attack!', 'Masuki reruntuhan berhantu Fornost, hadapi pasukan Undead & Thaurdir yang kebal hancur!', 'Lintasi gurun Eriador dengan siklus Siang & Malam (Daybreak / Nightfall) melawan kawanan Warg!', 'Lolos dari penjara Mount Gram: selamatkan hero & sekutu yang ditawan (Capture)!', 'Lintasi pegunungan Ettenmoors, cari lokasi Safe untuk berlindung dari badai & Troll!', 'Selidiki 3 Side Quest reruntuhan Rhudaur sebelum Waktu 5 habis, kumpulkan Clue & hadapi Thaurdir!', 'Pertempuran Battle di Carn Dûm! Hadapi Thaurdir dua sisi (Captain/Champion) & raih 15 kemajuan!', 'Masuki benteng gelap Daechanar, atasi Reanimated Dead & perisai Sorcery di puncak Angmar!', 'Berangkat dari Bag End menuju Bucklebury Ferry bersama Frodo & The One Ring! Lulus uji Hide X agar luput dari Black Riders!', 'Bertahan dari mata-mata Bree dan kepungan The Witch-king & para Nazgûl di puncak Weathertop!', 'Bawa Frodo yang terluka Morgul (Nyawa 15) menyeberangi The Last Bridge & Ford of Bruinen menuju Rivendell!', 'Hadiri Dewan Elrond, terobos Caradhras, selamatkan Frodo dari Watcher in the Water & buka Doors of Durin!', 'Melintasi tambang Moria sebelum Doom, Doom, Doom membangunkan The Balrog di jembatan Khazad-dûm!', 'Arungi Sungai Agung melewati The Argonath dan hadapi Uruk-hai di Amon Hen hingga Frodo’s Choice!'][b.sc]||''}</p>
 <p><b>${(b.easy?[27,32,30,22,25,24,25,26,24,25,25,25,26,26,28,27,30,30,30,30]:[36,47,41,33,36,33,35,36,33,35,34,35,36,36,37,36,38,38,38,38])[b.sc]||34} kartu dasar</b> sebelum penyiapan · ${count} kartu per misi biasa jika semua pemain bertahan.</p>
 <div class="turnRibbon">${b.seats.map((_,i)=>'<span class="d'+((b.first+i)%count)+'">P'+(((b.first+i)%count)+1)+'</span>').join(' → ')}</div>
 <small>Urutan ronde pertama · Bendera bergeser setiap ronde.</small>
 </aside></div>
 ${prep?`<div class="dPool"><h3>${scenarios[b.sc]}</h3>${dBtn('journal','Jurnal kampanye','textAction')}${b.savedHeroes?.length?`<p>Cadangan habis. Hero yang kembali memberi +1 ancaman permanen hanya untuk pemiliknya · ${b.savedHeroes.join(' / ')}</p>`:''}<p>Penalti tim +${penalty2()} · Gugur · ${partyNames(c.fallen)||'Tidak ada'}</p>
 <p>${c.burden?'Beban Core · '+C[c.burden].name+' · ':''}${(c.burdens||[]).length?'Beban Ekspansi · '+c.burdens.map(id=>C[id].name).join(', ')+' · ':''}${c.reward&&!c.mendorLost?'Mendor mendampingi rombongan · ':''}${c.prison!=null&&b.sc===2?'Tawanan '+C[c.prison].name:''}</p>${c.items.map(([i,h])=>C[i].name+' · '+C[h].name+(c.usedBoons?.includes(i)?' (terpakai)':'')).join(' / ')}</div>`:
 `<div class="sceneLine">${[0,1,2].map(i=>`<button class="area${i} ${(!b.campaign&&b.sc===i)?'chosen':''}" data-act="co-scenario-${i}" aria-pressed="${!b.campaign&&b.sc===i}"><div class="vista"><span>${icon(sceneBrief[i][3])}</span></div><div><small>${sceneBrief[i][1]+' · '+sceneBrief[i][2]}</small><b>${scenarios[i]}</b></div></button>`).join('')}<button class="area3 ${(b.campaign&&(!b.campMode||b.campMode==='core'))?'chosen':''}" data-act="co-scenario-3" aria-pressed="${b.campaign&&(!b.campMode||b.campMode==='core')}"><div class="vista"><span>${icon('flag')}</span></div><div><small>3 Bab Core</small><b>Kampanye</b></div></button></div>
 ${mec102Active()?`<div class="sceneLine">${[3,4].map(i=>`<button class="area${i} ${(!b.campaign&&b.sc===i)?'chosen':''}" data-act="co-pack-${i}" aria-pressed="${!b.campaign&&b.sc===i}"><div class="vista"><span>${icon(sceneBrief[i][3])}</span></div><div><small>MEC102 · Tingkat ${sceneBrief[i][2]}</small><b>${scenarios[i]}</b></div></button>`).join('')}<button class="area3 ${(b.campaign&&b.campMode==='mirkwood5')?'chosen':''}" data-act="co-camp5" aria-pressed="${b.campaign&&b.campMode==='mirkwood5'}"><div class="vista"><span>${icon('flag')}</span></div><div><small>Core + MEC102</small><b>Kampanye 5 Bab</b></div></button><button class="area4 ${(b.campaign&&b.campMode==='mini')?'chosen':''}" data-act="co-mini" aria-pressed="${b.campaign&&b.campMode==='mini'}"><div class="vista"><span>${icon('gem')}</span></div><div><small>2 Bab MEC102</small><b>Mini-Kampanye</b></div></button></div>`:''}
 ${mec108Active()?`<div class="sceneLine">${[5,6,7,8,9].map(i=>`<button class="area${i%5} ${(!b.campaign&&b.sc===i)?'chosen':''}" data-act="co-pack-${i}" aria-pressed="${!b.campaign&&b.sc===i}"><div class="vista"><span>${icon(sceneBrief[i][3])}</span></div><div><small>MEC108 · Bab ${i-4}</small><b>${scenarios[i]}</b></div></button>`).join('')}</div>
 <div class="sceneLine">${[10,11,12,13].map(i=>`<button class="area${i%5} ${(!b.campaign&&b.sc===i)?'chosen':''}" data-act="co-pack-${i}" aria-pressed="${!b.campaign&&b.sc===i}"><div class="vista"><span>${icon(sceneBrief[i][3])}</span></div><div><small>MEC108 · Bab ${i-4}</small><b>${scenarios[i]}</b></div></button>`).join('')}<button class="area2 ${(b.campaign&&b.campMode==='angmar9')?'chosen':''}" data-act="co-angmar9" aria-pressed="${b.campaign&&b.campMode==='angmar9'}"><div class="vista"><span>${icon('combat')}</span></div><div><small>9 Bab MEC108</small><b>Kampanye Angmar</b></div></button></div>`:''}
 ${mec109Active()?`<div class="sceneLine">${[14,15,16,17].map(i=>`<button class="area${i%5} ${(!b.campaign&&b.sc===i)?'chosen':''}" data-act="co-pack-${i}" aria-pressed="${!b.campaign&&b.sc===i}"><div class="vista"><span>${icon(sceneBrief[i][3])}</span></div><div><small>MEC109 · Saga ${i-13}</small><b>${scenarios[i]}</b></div></button>`).join('')}</div>
 <div class="sceneLine">${[18,19].map(i=>`<button class="area${i%5} ${(!b.campaign&&b.sc===i)?'chosen':''}" data-act="co-pack-${i}" aria-pressed="${!b.campaign&&b.sc===i}"><div class="vista"><span>${icon(sceneBrief[i][3])}</span></div><div><small>MEC109 · Saga ${i-13}</small><b>${scenarios[i]}</b></div></button>`).join('')}<button class="area4 ${(b.campaign&&b.campMode==='fellowship6')?'chosen':''}" data-act="co-saga6" aria-pressed="${b.campaign&&b.campMode==='fellowship6'}"><div class="vista"><span>${icon('star')}</span></div><div><small>6 Bab MEC109</small><b>Kampanye Saga</b></div></button></div>`:''}`}
 <div class="coLaunch"><div>${prep?dBtn('home','Rombongan baru'):seg('co-level-',['Mudah','Standar'],+!b.easy)}<small>${b.easy?'Bekal awal +1 per hero dan lebih sedikit kartu pertemuan.':'Pakai seluruh dek pertemuan standar.'}</small></div>
 <div>${seg('co-detail-',['Ringkas','Rinci'],+b.detail)}<small>${b.detail?'Lebih banyak kesempatan untuk aksi.':'Lebih sedikit jeda saat bergiliran.'}</small></div>
 <button class="primary" data-act="co-start" ${lobbyValid()?'':'disabled'}>${prep?'Mulai bab '+chapNo:b.campaign?'Mulai kampanye':count===2?'Mulai berdua':'Mulai · '+count+' pemain'} ${icon('next')}</button></div>
 <p class="dNote">${prep&&!coSaved?'Penyimpanan browser gagal.':b.campaign?'Tiga bab berurutan · Progres, bantuan, dan beban tersimpan di browser.':'Pemain pertama memutuskan pilihan tim dan berganti setiap ronde. Pilih bendera untuk mengubah urutan awal.'}</p></div>`
}
function chooseHero2(p,j){
 let i=lobby.seats[p].ids[j],pool=campaignHeroIds(lobby.camp,lobby.sc);
 popup('Pemain '+(p+1)+' · '+(i!=null?'Ganti '+C[i].name:'Pilih pengganti'),`<p>Setiap hero hanya boleh dipakai satu pemain. ${lobby.previous?'Selesaikan penggantian hero gugur terlebih dahulu.':'Pilih hero rekan untuk bertukar. Dek otomatis kedua pemain akan menyesuaikan.'}</p><div class="coHeroes">${pool.map(k=>{let c=C[k];return `<button data-act="co-pick-${p}-${j}-${k}" class="${c.sphere}" ${legalHero(p,j,k)||bench(p,j,k)?'':'disabled'}>${badge(k)}<span><b>${c.name}${packTag(k)}</b><small>${c.sphere} · ${c.threat_cost} ancaman</small><small>${lobby.camp?.fallen.includes(k)?'Gugur':lobby.seats.some(s=>s.ids.includes(k))?(bench(p,j,k)?'Tukar dengan P':'Dipakai P')+(1+lobby.seats.findIndex(s=>s.ids.includes(k))):heroRole(k)}</small></span></button>`}).join('')}</div>`,'coWide')
}
function duoArchive(){return archive8()}
function duoLoad(file){
 if(!file||!Array.isArray(file.hist))throw Error('Simpanan tidak lengkap.');
 if(!file.prep)return startDuo(file.config,file.hist,file);
 coConfig=file.config;
 coHist=file.hist;
 coIt=coop.game(coConfig);
 P=replayChoices(coIt,coIt.next().value,coHist);
 checkRestoredGame(file);
 lobby=structuredClone(file.prep);
 renderLobby()
}
function startDuo(config,history=[],bookmark=null){forgetScenes();
 resetView();selecting=false;cfg=null;it=null;hist=[];duoPlaying=true;coConfig=config;coHist=[...history];seenBy=null;coPrev.clear();
 document.body.classList.remove('dlobby','editing','camping');document.body.classList.add('settingUp','dplaying');
 coIt=coop.game(config);P=coIt.next().value;
 P=replayChoices(coIt,P,coHist);
 checkRestoredGame(bookmark);
 duoSave();showDuo()
}
function face2(c,hand=false){
 return tile(c,hand).replace('data-act="c','data-act="co-card-').replace('class="card ','class="card '+(coPrev.has(c.u)?'':'arriving '))
}
function row2(a,empty='',hand=false){
 return `<div class="dRail ${hand?'dHand':''}">${a.length?a.map(c=>face2(c,hand)).join(''):`<small>${empty}</small>`}</div>`
}
function coHeader(p){
 return `<div class="coHeader"><div class="brand">${icon('tree')}<div>Ronde ${S.round}<small>KOOPERATIF · 1.5</small></div></div><div class="coSteps">${phases.map((t,i)=>`<span class="${!S.setting&&i===S.phase?'on':''}">${icon(phaseIcons[i])}${t}</span>`).join('')}</div>
 <div class="miniTools">${sceneButton()+util('co-log','log','Riwayat dan efek')+util('co-help','info','Cara bermain')+util('co-lock','eye','Tutup tangan')+util('co-menu','menu','Menu kooperatif')}</div></div>`
}
function lockDuo(){
 if(!P||!duoPlaying)return;
 seenBy=null;coPrev.clear();resetView();let p=P.p;
 app.innerHTML=`<div class="passScreen d${p}"><div class="passFaces">${coConfig.seats[p].ids.map(badge).join("")}</div>
 <div class="cap">Ronde ${S.round} · ${S.setting?'Awal permainan':phases[S.phase]}</div>
 <h1>Giliran Pemain ${p+1}</h1><p>${partyNames(coConfig.seats[p].ids)}</p>
 <p class="passNote">Serahkan perangkat kepada Pemain ${p+1}. Semua kartu tangan tertutup.</p>
 ${handoff8(p)}${dBtn('open','Buka tangan saya '+icon('next'),'primary')}
 <small>${coSaved?'Progres tersimpan otomatis':'Penyimpanan browser gagal'}</small>${dBtn('menu','Menu kooperatif')}</div>`
}
function coBoard(p){
 let s=coop.seat(p),a=coop.mine(p),f=coop.foes(p);
 return `<section class="coSide d${p} ${seenBy===p?'isPlaying':''}"><div class="sideTitle">
 <b>${S.first===p?icon('flag'):''}Pemain ${p+1}${s.out?' · Tereliminasi':seenBy===p?' · Kamu':''}</b>
 <span title="Ancaman">${icon('eye')} ${s.threat}/50</span><span title="Bekal">${icon('coin')} ${sum(a,h=>h.r)}</span>
 <span title="Kartu tangan">${icon('cards')} ${s.hand.length}</span><button data-act="co-bin-${p}">Dek ${s.deck.length} · Buang ${s.bin.length+s.dead.length}</button></div>
 ${row2([...a,...f],s.out?'Pemain lain melanjutkan misi.':'Tidak ada karakter.')}</section>`
}
function prisonerNotice(){
 return '<div class="prisonNotice" role="alert">Pemain yang mengendalikan tawanan tereliminasi. Tim perlu mengulang skenario untuk memenuhi syarat penyelamatan di tahap kedua.'+
  dBtn('again','Ulangi skenario','choice')+'</div>'
}
function coOptions(){
 if(P.mode==="graduated")return report8();
 let p=P.p,sel=P.mode==='select',act=P.mode==='action',cards=P.opts.filter(o=>o.c);
 let indices=P.opts.map((o,k)=>k).filter(k=>!act||!P.opts[k].c||P.opts[k].c.type==='Attachment'&&!coop.seat(p).hand.includes(P.opts[k].c));
 const suggested=nextLesson();if(suggested)indices=indices.filter(k=>k!==suggested.k);
 if(sel||P.mode==='target')indices.sort((a,b)=>Number(!!P.opts[a].c)-Number(!!P.opts[b].c));
 return `<div class="cap">Pemain ${p+1} · ${S.setting?'Persiapan awal':phases[S.phase]}</div><h2>${attr(P.title)}</h2><p>${attr(P.desc)}</p>
 ${act&&cards.length?'<small>Tekan kartu yang berpendar untuk melihat efek dan menggunakannya.</small>':''}
 ${coach8()}<div class="coChoices">${indices.map(k=>{
 let o=P.opts[k];return `<button class="${k===0&&!o.c?'primary':'choice'+(o.sub?.includes('PERINGATAN')?' dangerChoice':'')}" data-act="co-do-${k}"><span>${P.sel?.includes(o.c)?icon('check'):''}${attr(o.label)}</span>${o.sub?`<small>${attr(o.sub)}</small>`:''}</button>`
 }).join('')}</div>`
}
function showDuo(){
 resetView();
 if(S.end){
 seenBy=null;let c=S.end.win&&S.cfg.camp?coop.summary():null,lastSc=campLastSc(S.cfg.camp);
 app.innerHTML=`<div class="passScreen d0"><div class="passIcon">${icon(S.end.win?'star':'shield')}</div><div class="cap">Ronde ${S.round} · ${scenarios[S.sc]}</div>
 <h1>${S.end.win?'Menang · Misi berhasil':'Kalah · Permainan berakhir'}</h1><p>${S.end.msg}</p>
 <p>${S.players.map((s,p)=>'P'+(p+1)+' · '+s.threat+' ancaman'+(s.out?' · Tereliminasi':'')).join(' &nbsp; / &nbsp; ')}</p>
 ${c&&S.sc>=lastSc?'<p>Kampanye selesai · '+c.log.length+' bab dimenangkan. '+(c.mode==='fellowship6'?'Seluruh 6 bab Saga The Fellowship of the Ring tuntas!':c.mode==='angmar9'?'Seluruh 9 bab Angmar Awakened tuntas!':c.mode==='mini'?'The Dark of Mirkwood tuntas!':c.mode==='mirkwood5'?'Seluruh 5 bab Kampanye Mirkwood Paths tuntas! '+(c.rangerReward?'Bantuan Ranger Sense terbuka!':''):c.reward?'Mendor bertahan.':'Mendor meninggalkan permainan.')+'</p>':''}
 ${c&&S.sc<lastSc?dBtn('next','Siapkan bab berikutnya','primary'):(c&&S.sc===2&&lastSc===2&&mec102Active()?dBtn('extend5','Lanjutkan ke The Dark of Mirkwood (Bab 4–5)','dbGold'):'')+dBtn('retry','Ulangi skenario','primary')}
 ${(c?dBtn('journal','Jurnal kampanye'):'')+dBtn('log','Riwayat dan efek')+dBtn('home','Kembali ke rombongan')+btn('v8-home','Menu utama','choice')}</div>`;return
 }
 const onlineSeat=typeof OnlineCoop!=='undefined'&&OnlineCoop.active?OnlineCoop.seat:null;
 if(onlineSeat!==null)seenBy=onlineSeat;
 else if(P.p!==seenBy)return lockDuo();
 const isSpec=seenBy===-1;
 const p=isSpec?P.p:seenBy,s=isSpec?null:coop.seat(p),q=C[S.q],last=S.log.at(-1),g=goal(),noMeter=S.q===144||[378,385,386,391,396,397,607,628,664,667,715,716,717,718,719].includes(S.q)||!g;
 const coSpecialGoal=S.q===120?'Kalahkan Ungoliant’s Spawn':S.q===144?'Jelajahi Cracked Pillar (4 luka)':S.q===378?'Kalahkan semua Orc (Orc Deck: '+(S.orcDeck?.length||0)+')':S.q===385?'Bebaskan Tawanan & selesaikan penjara':S.q===386?'Selamatkan '+(S.questCaptured?.length||0)+' tawanan':S.q===391?'Side Quest · Waktu: '+(S.questTime??0)+' · Clue: '+clueCount():S.q===396?'Kalahkan Daechanar (Sorcery: '+sorceryCount()+')':S.q===397?'Bersihkan semua lokasi untuk lolos!':S.q===607?'Jelajahi Bucklebury Ferry!':S.q===628?'Kalahkan semua Nazgûl di Weathertop!':S.q===664?'Dewan Elrond selesai akhir Persiapan':S.q===667?(S.capturedRingBearer?'Beri 6 luka ke Watcher (selamatkan Frodo)!':'Jelajahi Doors of Durin!'):S.q===715?'Bertahan hingga akhir Pemulihan':(S.q>=716&&S.q<=719)?'Buang dek pertemuan mencari Frodo’s Choice!':'Kalahkan semua musuh';
 const coDoom=S.stage?.find(by(692));
 app.innerHTML=coHeader(p)+`<div class="dBoard ${S.players.length>2?'manySeats':''}">
 <div class="coMain"><div class="coStage">
 <button class="dQuest artNo${S.q} area${S.sc%5}" data-act="co-quest">${frame}<div class="vista"></div><small>${scenarios[S.sc]} · Tahap ${roman()}/${totalStages()}${S.sc===8?(isNight()?' · 🌙 Malam':' · ☀️ Siang'):''}${typeof S.ringLife==='number'?' · 💍 '+S.ringLife+'/15':''}${coDoom?' · 🔥 Doom '+(coDoom.d||0):''}${S.currentQuest?' · Misi: '+S.currentQuest.name:''}</small><b>${q.name}</b><span>${!noMeter?S.progress+' / '+g+' kemajuan':coSpecialGoal}</span><i><em style="width:${!noMeter?Math.min(100,100*S.progress/g):0}%"></em></i></button>
 <div class="stageRow"><div class="sideTitle"><b>Area ancaman</b><span>${icon(activeBattle()?'sword':'star')} ${will()} ${activeBattle()?'serang':'tekad'}</span><span>${icon('eye')} ${danger()} ancaman</span><button data-act="co-enc">Dek ${S.enc.length} · Buang ${S.ed.length}</button></div>
 ${row2([...(S.loc?[S.loc]:[]),...S.stage],S.setting?'Menunggu semua pemain siap.':'Area aman')}</div></div>
 <div class="coTeams">${S.players.map((_,j)=>coBoard(j)).join('')}</div>
 ${isSpec?`<section class="handDeck d0"><div class="sideTitle"><b>${icon('eye')} Mode Penonton</b><span>Tangan semua pemain dirahasiakan</span></div><div class="dRail"><small>Menyaksikan meja 3D secara langsung. Klik kartu di meja untuk melihat detail.</small></div></section>`:`<section class="handDeck d${p}"><div class="sideTitle"><b>${icon('cards')} Tangan Pemain ${p+1} · ${s.hand.length}</b><span>${coSaved?'Tersimpan otomatis':'Penyimpanan gagal'}</span>${dBtn('lock',icon('eye')+' Tutup tangan')}</div>
 ${row2(s.hand,'Tangan kosong',true)}</section>`}</div>
 <div class="coRight d${p}"><section class="decision">${S.lostPrisoner?prisonerNotice():''}${coOptions()}</section>
 <button class="coLast" data-act="co-log"><small>${icon('log')} Riwayat dan efek ${icon('next')}</small>${S.log.slice(-3).reverse().map(l=>`<span>${attr(l.msg)}</span>`).join('')||'<span>Enam kartu awal per pemain.</span>'}</button>
 </div></div>`;
 highlight8();if(prefs.motion)animateDuo();
 for(let row of $$('.dRail')){let el=row.querySelector('.tutor8')||row.querySelector('.lit');if(el&&el.offsetLeft+el.offsetWidth>row.clientWidth)row.scrollLeft=el.offsetLeft-12}
}
function desc2(c){
 return `<div class="details ${colour(c)}"><div class="cap">${label(c)} · ${c.sphere||c.encounter_set||'Kampanye'}${c.unique?' · Unik':''}${c.cost!=null?' · '+c.cost+' bekal':''}</div>${stats(c)}
 <p>${attr(c.effect_summary)}</p>${c.shadow_summary?`<p><b>Efek bila jadi bayangan</b> · ${attr(c.shadow_summary)}</p>`:''}
 ${c.notes?`<p>${attr(c.notes)}</p>`:''}${c.guard?`<p>Dijaga oleh ${c.guard.name}.</p>`:''}
 ${c.owner!=null&&c.owner!==c.ctrl?`<p>Pemilik · P${c.owner+1} · Pengendali · P${c.ctrl+1}</p>`:''}
 ${S?.players&&c.u!=null?explainStats(c):''}${sourceText(c.i)}</div>`
}
function coRead(c,extra=''){
 let actions='';
 if(P&&seenBy===P.p)for(let x of [c,...c.a]){
 let k=optionFor(x);if(k>=0)actions+=dBtn('do-'+k,(coop.seat(P.p).hand.includes(x)?'Mainkan ':P.mode==='action'?'Gunakan ':'Pilih ')+x.name,'primary')
 }
 if(P&&coop.seat(P.p).hand.includes(c)&&P.mode==='action'&&!actions)actions='<p>'+coop.reason(P.p,c,P.plan)+'</p>';
 popup(c.name,inspect(c,desc2(c)+extra+c.a.map(a=>'<h3>'+a.name+'</h3>'+desc2(a)).join('')+actions),'inspect8')
}
function coLog(){
 popup('Riwayat dan efek',S.log.slice().reverse().map(l=>`<div class="entry"><small>Ronde ${l.r} · ${phases[l.p]}</small>${attr(l.msg)}${l.i!=null?`<details><summary>Aturan · ${C[l.i].name}</summary>${desc2(rawHero(l.i))}</details>`:''}</div>`).join('')||'Belum ada efek di meja.')
}


function duoAction(a){
 try{
 let [op,k,m,n]=a.split('-'),p=+k,j=+m,i=+n;
 if(op==='home')return duoHome();
 if(op==='solo'){
 resetView();duoPlaying=false;cfg=null;it=null;hist=[];document.body.classList.remove('dplaying','dlobby');
 try{localStorage.removeItem(marker)}catch{}
 return configPage()
 }
 if(op==='archive')return archive8();
 if(op==='resume')return duoLoad(duoList().find(x=>x.config.id===a.slice(7)));
 if(op==='help')return popup('Bermain bergantian',`<p>Tekan ikon putar ulang di atas meja untuk melihat kembali efek terakhir. Sentuh adegan untuk melewatinya. Suara dan gerak dapat diatur lewat menu.</p><p>Setiap pemain memakai tiga pahlawan berbeda dan satu dek. Bendera menandai pemain pertama. Saat diminta, serahkan perangkat sebelum menekan <b>Buka tangan saya</b>.</p>
 <h3>Satu misi, satu tim</h3><p>Semua pemain menerima bekal dan kartu. Pada Persiapan, tekan kartu berpendar untuk membacanya dan pilih Mainkan. Pilih peserta misi bergiliran, lalu bandingkan tekad bersama dengan ancaman area. Kekurangan menaikkan ancaman masing-masing.</p>
 <p>Pemain pertama memilih lokasi. Kalian boleh menghadapi satu musuh per orang. Musuh lain mendekat bergiliran sesuai ambang. Setiap pemain menanggung musuhnya sendiri.</p>
 <h3>Menolong rekan</h3><p>Jika serangan tidak dibela, rekan dengan Sentinel yang siap boleh membela. Karakter Ranged dapat menyerang musuh rekan atau ikut serangannya. Pemilik kartu dan pengendalinya bisa berbeda. Efek yang menyebut “kamu” merujuk pada pengendali.</p>
 <p>Ikon mata berarti ancaman, bintang berarti tekad, koin berarti bekal. Tekan kartu untuk membaca teks Indonesia atau sumber Inggris. Ketika satu pemain kehilangan semua hero atau mencapai 50 ancaman, pemain yang tersisa melanjutkan misi. Pada pemulihan, bendera berpindah.</p>
 <p>Mode Ringkas menggabungkan beberapa jeda aksi. Mode Rinci memberi kesempatan tambahan. Penyimpanan lokal melindungi giliran dari pandangan sekilas, tanpa kata sandi.</p>${dBtn('close','Mengerti','primary')}`);
 if(op==='close'){modal.close();return}
 if(op==='menu')return popup('Menu kooperatif',`<p>${scenarios[S.sc]} · Ronde ${S.round} · Pemain pertama P${S.first+1}</p><p>${coSaved?'Setiap pilihan tersimpan di browser ini.':'Penyimpanan browser gagal.'}</p>
 ${dBtn('close','Kembali','primary')+hubControls()+dBtn('help','Cara bermain','choice')+(S.campaign?dBtn('journal','Jurnal kampanye','choice'):'')+dBtn('log','Riwayat dan efek','choice')+dBtn('book','Koleksi '+libraryCards().length+' kartu','choice')+dBtn('again','Ulangi skenario','choice')+dBtn('home','Rombongan baru','choice')+dBtn('solo','Ke mode solo','choice')}`);
 if(op==='book')return popup('Koleksi '+libraryCards().length+' kartu',libraryCards().map(c=>`<details><summary>${c.name}</summary>${desc2(rawHero(c.i))}</details>`).join(''));
 if(op==='bio')return popup(C[p].name,inspect(rawHero(p),desc2(rawHero(p)),'inspect'),'inspect8');
 if(op==='log')return coLog();
 if(op==='lock')return lockDuo();
 if(op==='open'){seenBy=P.p;return showDuo()}
 if(op==='card'){
 let c=cache.get(p);if(!c||seenBy!==P?.p)return;
 let k=optionFor(c);if(k>=0&&['select','target'].includes(P.mode))return duoAction('do-'+k);
 return coRead(c)
 }
 if(op==='do'){
 if(!P||P.p!==seenBy||!P.opts[p])return;
 const advice=nextLesson();if(advice&&p!==advice.k&&!(P.mode==='action'&&P.opts[p].c&&coop.seat(P.p).hand.includes(P.opts[p].c)&&P.opts[p].c.i===P.opts[advice.k].c?.i))return popup('Pilihan lain', '<p>Latihan memakai urutan tetap agar kamu bisa mencoba Sentinel dan Ranged. Kamu bisa kembali ke petunjuk atau melanjutkan pilihan ini tanpa panduan.</p>'+btn('close','Kembali ke petunjuk','primary')+btn('v8-free-'+p,'Pakai pilihan ini dan main bebas','choice'));
 return resolveWithScenes(()=>{coHist.push(p);P=coIt.next(p).value;duoSave();showDuo()})
 }
 if(op==='quest')return coRead({...rawHero(S.q),p:S.progress},`<p>Kemajuan · ${S.progress} / ${goal()}${S.sc===2?' · Objektif '+held()+'/3 · '+(S.prison?'Tawanan '+S.prison.name:'Tawanan bebas'):''}</p>${S.campaign?desc2(rawHero(campRuleId(S.sc))):''}`);
 if(op==='bin'||op==='enc'){
 let a=op==='bin'?[...coop.seat(p).dead,...coop.seat(p).bin]:S.ed;
 return popup('Tumpukan buangan',[...a].reverse().map(c=>`<details><summary>${c.name}</summary>${desc2(c)}</details>`).join('')||'<p>Belum ada kartu.</p>')
 }
 if(op==='again')return popup('Ulangi skenario?',`<p>Bab ini dimulai dari awal dengan dek dikocok ulang.</p>${dBtn('retry','Ulangi','primary')+dBtn('close','Batal')}`);
 if(op==='retry')return coConfig.lesson8?lesson8(coConfig.seats.length):startDuo({...coConfig,seed:seed(),id:S.end?.win?chronicleId():coConfig.id});
 if(op==='journal')return duoJournal();
 if(op==='next'||op==='extend5'){
 let c=coop.summary();
 if(op==='extend5'){c.mode='mirkwood5';delete c.completed}
 lobby=structuredClone(coConfig);lobby.focus=0;lobby.previous=lobby.seats.map(s=>[...s.ids]);lobby.sc++;lobby.camp=c;lobby.campaign=true;lobby.campMode=c.mode||'core';
 for(let s of lobby.seats){s.auto=false;s.ids=s.ids.map(i=>c.fallen.includes(i)?null:i)}
 return renderLobby()
 }
 let b=lobby,s=b.seats[p];
 if(op==='focus'&&s)b.focus=p;
 if(op==='size'&&!b.previous){
 const count=p+2;
 if(b.seats.slice(count).some(x=>!x.auto))return popup('Kurangi jumlah pemain?', '<p>Dek khusus pemain yang keluar akan dilepas dari meja. Dek di Dek saya tetap tersimpan.</p>'+dBtn('resize-'+count,'Lepas pemain','primary')+dBtn('close','Batal'));
 return resizeParty(count)
 }
 if(op==='resize')return resizeParty(p);
 if(op==='first')b.first=p;
 if(op==='level')b.easy=!p;
 if(op==='detail')b.detail=!!p;
 if(op==='support')s.support=!s.support;
 if(op==='scenario'&&!b.previous){b.campaign=p===3;b.campMode=p===3?'core':null;b.sc=p%3;for(let x of b.seats)if(x.auto)x.list=buildDeck(x.ids,b.sc)}
 if(op==='pack'&&!b.previous){b.campaign=false;b.campMode=null;b.sc=p;for(let x of b.seats)if(x.auto)x.list=buildDeck(x.ids,b.sc)}
 if(op==='camp5'&&!b.previous){b.campaign=true;b.campMode='mirkwood5';b.sc=0;for(let x of b.seats)if(x.auto)x.list=buildDeck(x.ids,0)}
 if(op==='mini'&&!b.previous){b.campaign=true;b.campMode='mini';b.sc=3;for(let x of b.seats)if(x.auto)x.list=buildDeck(x.ids,3)}
 if(op==='angmar9'&&!b.previous){b.campaign=true;b.campMode='angmar9';b.sc=5;for(let x of b.seats)if(x.auto)x.list=buildDeck(x.ids,5)}
 if(op==='saga6'&&!b.previous){b.campaign=true;b.campMode='fellowship6';b.sc=14;for(let x of b.seats)if(x.auto)x.list=buildDeck(x.ids,14)}
 if(op==='choose')return chooseHero2(p,j);
 if(op==='pick'&&bench(p,j,i)){
 let other=b.seats.find(x=>x.ids.includes(i));other.ids[other.ids.indexOf(i)]=s.ids[j];s.ids[j]=i;rebuildSeat(other);rebuildSeat(s)
 }else if(op==='pick'&&legalHero(p,j,i)){s.ids[j]=i;rebuildSeat(s)}
 if(op==='list')return showList(s.list,s.ids);
 if(op==='auto'&&!s.auto)return popup('Susun ulang dek?',`<p>Ganti dek Pemain ${p+1} dengan susunan yang sesuai dengan pahlawan dan skenario ini?</p>${dBtn('fill-'+p,'Susun otomatis','primary')+dBtn('close','Batal')}`);
 if(op==='auto'||op==='fill')Object.assign(s,newDuoSeat(s.ids,b.sc));
 if(op==='starter'&&!b.previous){
  const otherUsed=b.seats.flatMap((x,q)=>q===p?[]:x.ids);
  const otherNames=new Set(otherUsed.map(h=>C[h]?.name));
  return popup('Dek Starter & Rekomendasi · Pemain '+(p+1),'<p>Memuat 3 pahlawan & dek resmi 50 kartu dari ekspansi MEC103–109.</p>'+starterDecks.map((d,idx)=>{
   if(!packEnabled(d.id))return '';
   const conflict=d.heroes.filter(h=>otherUsed.includes(h)||otherNames.has(C[h]?.name));
   return `<button class="choice" data-act="co-usestarter-${p}-${idx}" ${conflict.length?'disabled':''}><div><b>${d.name}</b> <span class="packPill">${d.id.toUpperCase()}</span><br><small>${d.heroes.map(h=>C[h].name).join(' · ')}${conflict.length?' · Dipakai rekan':''}</small></div><small>${d.list.length} kartu</small></button>`
  }).join('')+dBtn('close','Batal','secondary'));
 }
 if(op==='usestarter'&&!b.previous){
  const d=starterDecks[j],otherUsed=b.seats.flatMap((x,q)=>q===p?[]:x.ids),otherNames=new Set(otherUsed.map(h=>C[h]?.name));
  if(d&&packEnabled(d.id)&&!d.heroes.some(h=>otherUsed.includes(h)||otherNames.has(C[h]?.name)))Object.assign(s,{ids:[...d.heroes],list:[...d.list],auto:false,name:d.name+' · Starter'});
 }
 if(op==='load')return popup('Dek saya · Pemain '+(p+1),'<p>Memuat isi dek tanpa mengganti pahlawan. Sesuaikan kartu yang berbeda bidang di Edit dek.</p>'+dbRead().map((x,j)=>dBtn('use-'+p+'-'+j,attr(x.name)+' · '+x.list.length+' kartu','choice')).join('')+dBtn('edit-'+p,'Edit dan simpan dek sendiri','primary'));
 if(op==='use'){let x=dbRead()[j];Object.assign(s,{list:[...x.list],auto:false,name:x.name})}
 if(op==='edit'){
 duoEdit=p;buildState={step:2,sc:b.sc,ids:[...s.ids],style:'custom',custom:{list:[...s.list],name:s.name}};
 document.body.classList.remove('dlobby');return dbBegin({list:s.list,name:s.auto?'Dek P'+(p+1)+' · '+domains(s.ids):s.name})
 }
 if(op==='start'&&lobbyValid()){
 if(b.campaign&&b.campMode==='angmar9'&&b.sc<12&&b.seats.some(x=>x.ids.includes(302)))return popup('Hero Amarthiúl belum tersedia',`<p>Dalam <b>Kampanye Angmar Awakened</b>, <b>Amarthiúl</b> menjadi Sekutu Objektif di Bab 1–7 sehingga tidak dapat dipilih sebagai Hero sebelum Bab 8 (<i>The Battle of Carn Dûm</i>). Ganti Amarthiúl dulu pada kursi pemain tersebut.</p>${dBtn('close','Mengerti','primary')}`);
 let camp=b.campaign?{...(b.camp||{log:[],fallen:[],items:[],burdens:[],boons:b.rangerGift?[187]:[],usedBoons:[],support:!!b.gift,legacy:!!b.gift,legacyFrom:b.gift||b.rangerGift,mode:b.campMode||'core'}),penalty:penalty2()}:null;
 return startDuo({seats:structuredClone(b.seats),first:b.first,sc:b.sc,detail:b.detail,easy:b.easy,seed:seed(),camp,id:b.id||chronicleId()})
 }
 renderLobby()
 }catch(e){console.error(e);popup('Periksa permainan','<p>'+attr(e.message)+'</p>'+dBtn('close','Kembali','primary')+dBtn('archive','Simpanan','choice'))}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&duoPlaying&&seenBy!==null)lockDuo()});


function duoJournal(){
 const c=!duoPlaying&&lobby?.previous?lobby.camp:S.end?.win?coop.summary():S.cfg.camp;
 const now=!duoPlaying&&lobby?.previous?penalty2():c.penalty;
 const start=campStartSc(c),last=campLastSc(c),total=last-start+1;
 const ruleIds=c.mode==='fellowship6'?[604,625,644,663,688,713]:c.mode==='angmar9'?[539,543,550,555,558,566,568,572,577]:c.mode==='mini'?[188,189]:c.mode==='mirkwood5'?[128,129,130,188,189]:[128,129,130];
 popup('Jurnal kampanye',`<div class="cap">${c.mode==='fellowship6'?'Kampanye Saga The Fellowship of the Ring':c.mode==='angmar9'?'Kampanye Angmar Awakened':c.mode==='mini'?'Mini-Kampanye Dark of Mirkwood':'Mirkwood Paths'} · ${c.log.length} / ${total} bab selesai</div>
 <p>Penalti tim +${now}${c.personal?.some(Boolean)?' · Tambahan pribadi '+c.personal.map((n,i)=>'P'+(i+1)+' +'+n).join(' / '):''} · Pahlawan gugur · ${partyNames(c.fallen)||'Tidak ada'}</p>
 ${c.log.map(x=>`<article class="ruleEntry"><h3>${scenarios[x.sc]}</h3><p>${C[x.stage].name} · Ronde ${x.round}${x.points!=null?' · Skor '+x.points:''}</p>
 ${x.threat.map((n,p)=>`<p>P${p+1} · ${x.heroes?partyNames(x.heroes[p])+' · ':''}Ancaman ${n}</p>`).join('')}
 ${x.dead.length?`<p>Gugur · ${partyNames(x.dead)}</p>`:''}</article>`).join('')}
 ${c.prison!=null?`<p>Tawanan tercatat · ${C[c.prison].name}</p>`:''}
 ${c.items.map(([i,h])=>`<p>${C[i].name} · ${C[h].name}</p>`).join('')}
 ${c.support?'<p>Mendor’s Support tersedia untuk masing-masing dek.</p>':''}
 ${c.burden?'<p>Beban · '+C[c.burden].name+'</p>':''}
 ${(c.burdens||[]).map(id=>'<p>Beban MEC102 · '+C[id].name+'</p>').join('')}
 ${(c.boons||[]).map(id=>'<p>Bantuan MEC102 · '+C[id].name+'</p>').join('')}
 ${c.reward?'<p>Mendor bertahan. Mendor’s Support boleh dibawa sejak bab pertama kampanye kooperatif berikutnya.</p>':''}
 <h3>Aturan kampanye</h3>${ruleIds.map(i=>`<details><summary>${C[i].name}</summary>${desc2(rawHero(i))}</details>`).join('')}
 ${dBtn('close','Kembali','primary')}`)
}



function animateDuo(){
 if(seenBy===-1)return;
 const next=new Map(),anim=prefs.motion&&typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 for(let [u,c] of cache){
 let state={d:c.d,t:c.t,r:c.r,inHand:coop.seat(seenBy).hand.includes(c),power:[wp(c),atk(c),def(c),risk(c),hp(c)].join('.')};
 next.set(u,state);let before=coPrev.get(u);if(!anim||!before)continue;
 let el=$('[data-u="'+u+'"]');if(!el?.animate)continue;
 if(before.inHand&&!state.inHand)el.animate([{transform:'translateY(70px) scale(.75)',opacity:0},{transform:'none',opacity:1}],{duration:360,easing:'ease-out'});
 if(state.d!==before.d){
 const tint=state.d>before.d?'#ff6659':'#7ef4b7';
 el.animate([{boxShadow:'0 0 28px 5px '+tint},{boxShadow:'none'}],{duration:720,delay:220})
 }else if(state.power!==before.power||state.r!==before.r)el.animate([{filter:'brightness(1)'},{filter:'brightness(1.8) saturate(1.5)'},{filter:'brightness(1)'}],480)
 }
 coPrev=next
}
