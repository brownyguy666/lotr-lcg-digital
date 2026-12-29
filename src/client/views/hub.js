Object.assign(paths,{
home8:'M2 11L12 2l10 9M5 9v12h5v-8h4v8h5V9',
start8:'M12 2 22 12 12 22 2 12ZM10 8l6 4-6 4Z',
save8:'M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1ZM12 6v15M7 3v9l1.5-1.5L10 12V4',
settings8:'M3 6h10m4 0h4M3 12h3m4 0h11M3 18h9m4 0h5M13 6l2-2 2 2-2 2ZM6 12l2-2 2 2-2 2ZM12 18l2-2 2 2-2 2Z',
exit8:'M13 4H4v16h9M9 12h13m-5-5 5 5-5 5',
});
const read8=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const defaults8={sfx:true,sound:true,volume:45,motion:true,contrast:false,big:false,music:false};
let prefs={...defaults8,...read8('lotr08-options')},musicTimer,musicBus,saveRows=[],inHub=false;
const hasImage=c=>painted.includes(c.i);
function portrait(c){return '<i class="illustration '+(hasImage(c)?'inked':'future')+'" aria-hidden="true"></i>'}
function delta8(c,i,v){
 let base={star:c.willpower,sword:c.attack,shield:c.defense,heart:c.hit_points,eye:c.threat}[i];
 return v>base?'raised8':v<base?'lowered8':''
}
function inspect(c,text){
 const marks=[c.q?'Ikut misi':'',c.u&&['Hero','Ally'].includes(c.type)?c.t?'Lelah':'Siap':'',c.d?c.d+' luka':'',c.guard?'Dijaga':'',c.used?'Sudah dipakai':'',c.sh?.length?c.sh.length+' bayangan':''].filter(Boolean);
 let amount=c.type==='Hero'?(c.u?icon('coin')+c.r:icon('eye')+c.threat_cost):c.cost??c.engagement_cost;
 return `<div class="inspection"><section class="showcase8 artNo${c.i} ${colour(c)} ${c.t?'tapped8':''}">${portrait(c)}${frame}
 ${!hasImage(c)?icon(trait(c,'Spider')?'spider':emblem(c.type),'vacant8'):''}
 ${amount!=null?'<div class="medal8">'+amount+'</div>':''}
 <div class="showTitle">${marks.length?'<small>'+marks.join(' · ')+'</small>':''}<b>${c.name}</b>${stats(c)||'<div class="sphere">'+label(c)+'</div>'}</div></section>
 <section class="read8">${text}</section></div>`
}
function music8(){
 clearInterval(musicTimer);musicTimer=null;
 if(musicBus){try{musicBus.disconnect()}catch{}musicBus=null}
 if(!prefs.music||!sound||!prefs.volume||document.hidden)return;
 try{
 audioCtx??=new AudioContext();let ac=audioCtx;if(ac.state!=='running')return;
 let bus=musicBus=ac.createGain();bus.connect(ac.destination);bus.gain.value=prefs.volume*.00024;
 let j=0;function phrase(){
 const seq=[[146.83,220,293.66,349.23,440],[116.54,174.61,293.66,349.23,392],[130.81,196,261.63,329.63,392],[110,164.81,220,293.66,329.63]][j++%4];
 seq.forEach((hz,i)=>{let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.54;o.frequency.value=hz;o.connect(g);g.connect(bus);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(i<2?.8:.48,t+.24);g.gain.exponentialRampToValueAtTime(.0001,t+5.5);o.start(t);o.stop(t+5.6)})
 }phrase();musicTimer=setInterval(phrase,5000)
 }catch{}
}
function applyPrefs(){
 sound=prefs.sound;for(let k of ['motion','contrast','big'])document.documentElement.classList.toggle('opt'+k,prefs[k]);
 try{localStorage.setItem('lotr08-options',JSON.stringify(prefs))}catch{}
 music8()
}
document.addEventListener('visibilitychange',music8);
document.addEventListener('click',e=>{
 let b=e.target.closest('[data-act]');if(!b||!sound)return;
 try{audioCtx??=new AudioContext();if(audioCtx.state==='suspended')audioCtx.resume().then(()=>{if(!musicTimer)music8()});else if(!musicTimer&&prefs.music)music8()}catch{}
 let a=b.dataset.act;if((a.startsWith('co-')&&!a.startsWith('co-do-'))||(a.startsWith('v8-')&&a!=='v8-preview'))ding(a==='co-open'?523:a==='v8-play'?392:294,.043,.2)
},true);
function settings8(){
 let toggle=(k,t,d)=>`<button class="toggle8" data-act="v8-set-${k}" aria-pressed="${prefs[k]}"><span>${t}<small>${d}</small></span><i></i></button>`;
 popup('Pengaturan',`<div class="cap">Audio</div>${toggle('sound','Suara utama','Bunyi tombol, efek dan musik')}${toggle('sfx','Efek suara','Serangan, perisai, perjalanan, dan efek kartu')}${toggle('music','Musik latar','Melodi instrumental lembut saat suara aktif')}
 <label class="slider8">Volume <input type="range" min="0" max="100" value="${prefs.volume}" id="volume8"><output id="out8">${prefs.volume}%</output></label>
 <div class="cap">Grafis dan aksesibilitas</div>${toggle('motion','Animasi','Gerak kartu, adegan tempur, dan perjalanan')}${toggle('contrast','Kontras tinggi','Perjelas angka dan batas kartu')}${toggle('big','Kartu besar','Perbesar kartu di meja kooperatif')}
 <div class="tools8">${btn('keys9','Keyboard','quiet')+btn('v8-preview','Uji efek','quiet')+btn('v8-reset','Pulihkan bawaan','quiet')+btn('close','Selesai','dbGold')}</div>`,'setup8')
}
document.addEventListener('input',e=>{if(e.target.id==='volume8'){
 prefs.volume=+e.target.value;$('#out8').textContent=prefs.volume+'%';if(musicBus)musicBus.gain.value=prefs.volume*.00024;
 try{localStorage.setItem('lotr08-options',JSON.stringify(prefs))}catch{}
}});
document.addEventListener('change',e=>{if(e.target.id==='volume8'){music8();ding(392,.06,.5)}});
function hubControls(){return btn('keys9','Kontrol keyboard · ?','choice')+btn('v8-snapshot',icon('save8')+' Simpan salinan','choice')+btn('v8-files','Simpan / Muat','choice')+btn('v8-prefs','Pengaturan','choice')+btn('v8-home',icon('home8')+' Menu utama','choice')}
function archive8(note=''){
 saveRows=archiveRows();
 popup('Simpan / Muat',`<p>${note||'Pilihanmu tersimpan otomatis di browser ini. Latihan dan permainan tersimpan terpisah. Buat salinan sebelum memulai sesi baru di slot yang sama.'}</p>
 ${!inHub&&!selecting?btn('v8-snapshot','Simpan salinan sekarang','primary'):''}
 ${archiveGroup(false)+archiveGroup(true)||'<div class="empty8">'+icon('book')+'Belum ada simpanan. Mulai satu permainan dahulu.</div>'}`,'setup8')
}
function snapshot8(){
 if(inHub||selecting)return archive8();
 let f=duoPlaying?read8(coopSlot(coConfig)):read8(cfg.camp?journeyPrefix+cfg.camp.id:soloSlot(cfg));
 if(!f||!(duoPlaying?coSaved:saved))return archive8('Gagal menyimpan. Periksa kapasitas dan izin penyimpanan browser.');
 f.time=Date.now();f.copy=true;
 try{localStorage.setItem('lotr08-copy-'+chronicleId(),JSON.stringify(f))}catch{return archive8('Tidak bisa membuat salinan. Periksa ruang penyimpanan browser.')}
 archive8('Salinan ronde '+S.round+' tersimpan. Memuat salinan tidak mengubah salinan asal.')
}
function clear8(){forgetScenes();
 inHub=false;resetView();document.body.classList.remove('title8','settingUp','dlobby','dplaying','editing','camping');selecting=true;duoPlaying=false;duoEdit=null;cfg=null;coConfig=null;seenBy=null;S=null;P=null;it=null;rest=null;editRest=false
}
function load8(i){
 const file=structuredClone(saveRows[i]);
 if(!file)return;
 try{
  if(!Array.isArray(file.hist))throw Error('Riwayat pilihan tidak lengkap.');
  if(file.copy){
   const id=chronicleId();
   if(file.config){
    file.config.id=id;
    if(file.prep)file.prep.id=id;
   }else if(file.cfg.camp){
    file.cfg.camp.id=id;
    if(file.rest)file.rest.camp.id=id;
   }
  }
  clear8();
  if(file.config)duoLoad(file);
  else resumeStory(file)
 }catch(e){
  main8();
  archive8('Sesi tidak bisa dimuat. '+attr(e.message))
 }
}
function new8(){
 const hasM2=typeof mec102Active==='function'&&mec102Active();
 const hasM8=typeof mec108Active==='function'&&mec108Active();
 const hasM9=typeof mec109Active==='function'&&mec109Active();
 const totalSc=3+(hasM2?2:0)+(hasM8?9:0)+(hasM9?6:0);
 const modes=[
  ['train','book','Latihan satu ronde','Pelajari tujuh fase dengan petunjuk langkah demi langkah.'],
  ['single','flag','Permainan mandiri',totalSc>3?`Pilih satu dari ${totalSc} skenario (Core${hasM2?' + Dark of Mirkwood':''}${hasM8?' + Angmar':''}${hasM9?' + Fellowship Saga':''}) dan siapkan dekmu.`:'Pilih satu dari tiga skenario dan siapkan dekmu.'],
  ['story','mount','Kampanye',hasM9?'Tempuh Kampanye Saga The Fellowship of the Ring (6 Bab MEC109), Angmar Awakened (9 Bab), Mirkwood Paths (5 Bab), atau Core (3 Bab).':hasM8?'Tempuh Kampanye Angmar Awakened 9 Bab (MEC108), Mirkwood Paths 5 Bab, 3 Bab Core, atau Mini-Kampanye 2 Bab.':hasM2?'Tempuh Kampanye Mirkwood Paths 5 Bab (Core + Dark of Mirkwood) atau pilih 3 Bab / Mini-Kampanye.':'Tempuh tiga skenario berurutan. Atur kembali rombongan dan dek di antara bab.']
 ];
 const choices=modes.map(([action,mark,title,description])=>
  btn('v8-'+action,icon(mark)+'<span><strong>'+title+'</strong><small>'+description+'</small></span>'+icon('next'),'modeChoice')
 ).join('');
 popup('Mulai permainan','<div class="modeList">'+choices+'</div>'+btn('v8-quick','Panduan singkat','textAction'),'setup8')
}

function partyList(campaign){
 const hasM2=typeof mec102Active==='function'&&mec102Active();
 const hasM8=typeof mec108Active==='function'&&mec108Active();
 const hasM9=typeof mec109Active==='function'&&mec109Active();
 const names=['Solo','Dua pemain','Tiga pemain','Empat pemain'];
 const prefix=campaign?'v8-camp-':'v8-party-';
 const choices=names.map((name,i)=>btn(prefix+(i+1),icon(seatIcons[i])+name+icon('next'),'choice')).join('');
 const description=campaign
  ?(hasM9||hasM8
    ?'Pilih kampanye berurutan di langkah Skenario: '+(hasM9?'<b>Kampanye Saga The Fellowship of the Ring (6 Bab MEC109)</b>, ':'')+(hasM8?'<b>Kampanye Angmar Awakened (9 Bab MEC108)</b>, ':'')+'<b>Mirkwood Paths (5 Bab)</b>, atau <b>3 Bab Core</b>! Seluruh hero gugur, penalti, bantuan (boon), & beban (burden) terbawa antar bab.'
    :hasM2
    ?'Tempuh <b>5 bab berurutan Mirkwood Paths</b>: <b>Passage Through Mirkwood → Journey Along the Anduin → Escape from Dol Guldur → The Oath → The Caves of Nibin-dûm</b> (bisa juga pilih 3 Bab Core atau Mini-Kampanye 2 Bab di langkah Skenario). Seluruh hero gugur, penalti, bantuan (Mendor, Valor, Adaptation Boons), & beban Core tetap terbawa antar bab!'
    :'Tempuh tiga bab berurutan: <b>Passage Through Mirkwood → Journey Along the Anduin → Escape from Dol Guldur</b>. Di Bab 1 & 2, lindungi <b>Mendor</b> (jika ia meninggalkan permainan, kampanye kalah). Bantuan (boon), beban (burden), dan pahlawan gugur terbawa antar bab, sedangkan luka & ancaman awal diatur ulang tiap bab. Progres tersimpan otomatis di browser ini.')
  :'Pilih jumlah pemain. Setiap pemain memakai tiga pahlawan dan satu dek.';
 popup(campaign?(hasM9?'Kampanye · Mirkwood, Angmar & Saga':hasM8?'Kampanye · Mirkwood & Angmar':hasM2?'Kampanye · 5 Bab Mirkwood Paths':'Kampanye · 3 Bab'):'Permainan mandiri','<div class="modes8"><p>'+description+'</p>'+choices+'</div>'+btn('v8-play','Kembali','textAction'),'setup8')
}

function openParty(count,campaign){
 clear8();
 if(count===1)return configPage(campaign);
 duoHome(campaign);
 resizeParty(count)
}

function quickGuide(){
 const text=[
  ['Awali di Mirkwood','Pilih Latihan satu ronde untuk bermain terpandu. Untuk bermain bebas, pilih Permainan mandiri, tiga pahlawan, Passage Through Mirkwood dan mode Mudah. Dek otomatis mengikuti pilihan pahlawanmu.'],
  ['Siapkan tim','Setiap ronde, setiap pahlawan aktif mendapat 1 bekal dan setiap pemain menarik 1 kartu. Periksa kartu bertanda ◆ untuk menemukan pilihan yang tersedia.'],
  ['Bagi tugas','Kirim karakter bertekad tinggi ke misi dan sisakan pembela. Kelebihan tekad menjadi kemajuan di lokasi aktif lalu di misi. Kekurangan tekad menaikkan ancaman.'],
  ['Hadapi musuh','Pilih lokasi, lalu hadapi musuh. Saat bertahan, kurangi serangan musuh dengan pertahanan pembela. Serang balik bersama untuk mengatasi pertahanan musuh.'],
  ['Bermain bersama','Serahkan perangkat saat layar berganti pemain. Buka tanganmu sendiri. Sentinel memungkinkanmu membela rekan, sedangkan Ranged memungkinkanmu menyerang musuh rekan.'],
  ['Akhiri ronde','Karakter kembali siap dan ancaman naik 1. Selesaikan semua tahap misi sebelum seluruh pemain tereliminasi. Gunakan Simpan / Muat di browser yang sama untuk melanjutkan.']
 ];
 popup('Panduan singkat',text.map(([title,body])=>'<h3>'+title+'</h3><p>'+body+'</p>').join('')+btn('v8-play','Pilih mode','primary'),'setup8')
}

function train8(){
 const options=['Latihan solo','Latihan 2 pemain','Latihan 3 pemain','Latihan 4 pemain'];
 const choices=options.map((label,i)=>btn(i?'v8-lesson-'+(i+1):'v8-practice',label,i?'choice':'primary')).join('');
 popup('Latihan satu ronde','<div class="cap">Passage Through Mirkwood · Mudah</div>'+
  '<p>Ikuti tombol emas sampai ronde kedua. Setiap jumlah pemain memiliki slot latihan sendiri.</p>'+choices+
  '<p>Dalam latihan bersama, serahkan perangkat saat nama pemain berikutnya muncul.</p>'+btn('v8-play','Kembali','textAction'),'setup8')
}
function lesson8(n){clear8();startDuo({...structuredClone(lessonData[n].config),id:chronicleId()})}
function nextLesson(){
 if(!coConfig?.lesson8||coConfig.unguided||!P)return;
 const s=lessonData[coConfig.seats.length].steps[coHist.length];return s?.p===P.p&&s.t===P.title?s:null
}
function handoff8(p){
 const next=P.title,help=next.includes('Bantu dengan');
 const msg=P.mode==='graduated'?'Bendera berpindah ke P2. Buka ringkasan ronde pertama.':help?next+' · Rekan membutuhkan bantuanmu.':S.setting?'Periksa enam kartu awalmu.':S.phase===1?'Persiapan · Gunakan bekalmu sendiri.':S.phase===2?'Misi · Tekad kalian dijumlahkan.':S.phase===5?'Pertempuran · Periksa bantuan yang tersedia.':phases[S.phase]+' · Giliranmu mengambil keputusan.';
 return '<div class="handoff8">'+icon(help?'shield':'flag')+msg+'</div>'
}
function coach8(){
 const a=nextLesson();if(!a)return '';
 const opt=P.opts[a.k],n=lessonData[coConfig.seats.length].steps.length;
 return `<section class="advice8"><div class="cap">${icon('book')} Latihan · ${coHist.length+1} / ${n}</div>
 <progress value="${coHist.length+1}" max="${n}"></progress>
 <p>${a.tip}</p>${btn('co-do-'+a.k,'Ikuti · '+attr(opt.label)+(P.title==='Pilih lokasi'?' · 1/3':'')+icon('next'),'dbGold')}</section>`
}
function highlight8(){
 const a=nextLesson();if(!a)return;let c=P.opts[a.k].c;
 if(c)app.querySelector('[data-u="'+c.u+'"]')?.classList.add('tutor8')
}
function report8(){
 if(coConfig.unguided)return '<h2>Ronde pertama selesai</h2><p>Bendera berpindah ke Pemain '+(S.first+1)+'. Kemajuan misi '+S.progress+' / '+goal()+'.</p>'+btn('co-do-0','Lanjut ke ronde 2','primary')+btn('v8-home','Menu utama','choice');
 return `<div class="cap">Latihan selesai · 7 fase</div><h2>Bendera beralih ke P2</h2>
 <p>Beravor memberi ${coConfig.seats.length===2?"P1":"P3"} dua kartu. Aragorn memakai Sentinel, menahan 2 dari 3 serangan dan menerima 1 luka. Gimli dan Legolas mengalahkan Forest Spider bersama.</p>
 <p>Scout dan Legolas menyelesaikan Old Forest Road. Kemajuan misi kini ${S.progress} / 8. Semua karakter kembali siap. Ancaman tiap pemain naik 1.</p>
 ${btn('co-do-0','Lanjut ke ronde 2','primary')+btn('v8-train','Ulangi latihan','choice')+btn('v8-home','Menu utama','choice')}`
}
function hubAction(op){
 const [a,b]=op.split('-');
 switch(a){
 case 'home':return main8();
 case 'play':return new8();
 case 'quick':return quickGuide();
 case 'single':return partyList(false);
 case 'story':return partyList(true);
 case 'party':return openParty(+b,false);
 case 'camp':return openParty(+b,true);
 case 'train':return train8();
 case 'practice':clear8();return start(training);
 case 'lesson':return lesson8(+b);
 case 'free':coConfig.unguided=true;return duoAction('do-'+b);
 case 'snapshot':return snapshot8();
 case 'files':return archive8();
 case 'load':return load8(+b);
 case 'prefs':return settings8();
 case 'preview':return previewScene();
 case 'reset':prefs={...defaults8};applyPrefs();return settings8();
 case 'set':prefs[b]=!prefs[b];applyPrefs();return settings8();
 case 'exit':return popup('Keluar dari permainan?', '<p>Semua sesi yang tersimpan tetap tersedia di browser ini.</p>'+btn('v8-leave','Keluar','primary')+btn('close','Batal','choice'));
 case 'leave':resetView();clearInterval(musicTimer);musicTimer=null;audioCtx?.suspend();app.innerHTML='<div class="farewell8">'+icon('tree')+'<h1>Sampai jumpa</h1><p>Permainan telah ditutup. Kamu bisa menutup tab ini.</p>'+btn('v8-home','Kembali ke menu','dbGold')+'</div>';if(window.opener)window.close();return
 }
}
function main8(){
 clear8();inHub=true;document.body.classList.add('title8');applyPrefs();
 const entries=[['play','start8','Mulai Permainan'],['files','save8','Simpan / Muat'],['prefs','settings8','Pengaturan'],['exit','exit8','Keluar']];
 app.innerHTML=`<main class="titleScene artNo0">
 <div class="vista8"></div><div class="dust8">${Array.from({length:26},(_,i)=>'<i style="left:'+((i*37)%100)+'%;bottom:'+((i*7)%70)+'%;animation-delay:-'+i*.7+'s"></i>').join('')}</div>
 <div class="corners8">${frame}</div>
 <section class="splash8"><div class="sigil8"><i></i>${icon('tree')}<i></i></div>
 <h1><span>The Lord</span><em>of the</em><span>Rings</span></h1>
 <div class="subtitle8">The Card Game</div>
 <nav>${entries.map(([a,i,t])=>btn('v8-'+a,icon(i)+'<span>'+t+'</span>'+icon('next'),'mainItem8')).join('')}</nav>
 ${btn('v8-train',icon('book')+' Latihan satu ronde','practice8')}
 </section>
 <footer><span>Core + MEC102–110</span><span>V1.6 &nbsp; · &nbsp; 1–4 pemain</span></footer>
 </main>`
}
