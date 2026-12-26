// Results stay visible on the board even after viewing the log or closing the dialog.
function resultStrip(){
 const won=S.end.win;
 return '<button class="result9 '+(won?'won9':'')+'" data-act="end">'+icon(won?'star':'shield')+
 '<strong>'+(won?'Menang':'Kalah')+'</strong><span>'+attr(S.end.msg)+'</span><b>Hasil '+icon('next')+'</b></button>'
}
function resultPanel(){
 return '<section class="command ending9" role="status">'+frame+'<div class="cap">Ronde '+S.round+' · '+phases[S.phase]+'</div>'+
 '<h2>'+(S.end.win?'Misi berhasil':'Kamu kalah')+'</h2><p>'+attr(S.end.msg)+'</p><div class="cmds">'+
 btn('end','Lihat hasil','primary')+btn('v8-home','Menu utama','secondary')+'</div></section>'
}

// Keep old v0.8 keys readable. One slot per training table, independent of real games.
const practiceKey='lotr09-practice-';
const soloSlot=c=>c.lesson?practiceKey+'1':saveKey;
const coopSlot=c=>c.lesson8?practiceKey+c.seats.length:duoKey+c.id;
function practiceFile(f){return !!(f.cfg?.lesson||f.config?.lesson8)}
function archiveRows(){
 const solo=read8(saveKey),rows=[...duoList(),...campaignCopies()];
 if(solo?.cfg&&!solo.cfg.camp)rows.push(solo);
 for(const n of [1,2,3,4]){
  const f=read8(practiceKey+n);
  if(!f||!practiceFile(f))continue;
  // Do not duplicate a legacy lesson that has been resumed in its new slot.
  const old=rows.findIndex(r=>practiceFile(r)&&(n===1?r.cfg?.lesson:r.config?.id===f.config?.id));
  if(old!==-1)rows.splice(old,1);
  rows.push(f)
 }
 try{
  for(let j=0;j<localStorage.length;j++){
   const key=localStorage.key(j);
   if(key?.startsWith('lotr08-copy-')){
    const f=read8(key);if(f?.cfg||f?.config)rows.push(f)
   }
  }
 }catch{}
 return rows.sort((a,b)=>b.time-a.time||Number(!!b.copy)-Number(!!a.copy))
}
function archiveGroup(lesson){
 const cards=[];
 saveRows.forEach((file,index)=>{
  if(practiceFile(file)!==lesson)return;
  const config=file.config||file.cfg;
  const mode=lesson?'Latihan':config.camp?'Kampanye':'Mandiri';
  const players=config.seats?.length||1;
  const meta=mode+' · '+players+' pemain'+(file.copy?' · Salinan':'');
  const between=file.prep||file.rest;
  const chapter=between?.sc??config.sc;
  const campDone=!!(between&&(between.camp?.completed||chapter>(between.camp?.mode==='mirkwood5'||between.camp?.mode==='mini'?4:2)));
  const title=campDone?'Kampanye selesai':(scenarios[chapter]||'Sesi tidak dikenali');
  let state='Ronde '+(file.round||1);
  if(between)state=campDone?'Tamat':'Persiapan bab '+(chapter+1);
  else if(file.win===true||file.outcome==='won')state='Menang';
  else if(file.win===false||file.outcome==='lost')state='Kalah';
  else if(phases[file.phase])state+=' · '+phases[file.phase];
  const when=new Date(file.time).toLocaleString('id-ID');
  const load=btn('v8-load-'+index,'Muat','dbGold','Muat '+title+' · '+meta+' · '+state+' · '+when);
  cards.push('<article class="slot8"><div><div class="cap">'+meta+'</div><h3>'+title+
    '</h3><small>'+state+' · '+when+'</small></div>'+load+'</article>');
 });
 if(!cards.length)return '';
 return '<h3 class="group9">'+(lesson?'Latihan':'Permainan')+'</h3>'+cards.join('')
}

// Old slots may omit one or more checkpoints. Verify recorded values before writing anything back.
function checkRestoredGame(file){
 if(!file)return;
 const drift=(file.round!=null&&file.round!==S.round)||
  (file.phase!=null&&file.phase!==S.phase)||
  ('win' in file&&file.win!==(S.end?.win??null));
 if(drift)throw Error('Ronde, fase, atau hasil tidak cocok dengan riwayat pilihan. Simpanan asli tetap ada.');
 const between=file.prep||file.rest;
 if(between&&(!S.end?.win||between.sc!==S.sc+1)){
  throw Error('Progres kampanye tidak cocok dengan bab yang dimenangkan.')
 }
}
function replayChoices(iterator,prompt,history){
 if(!Array.isArray(history))throw Error('Riwayat pilihan tidak lengkap.');
 for(const [i,k] of history.entries()){
  if(!Number.isInteger(k)||!prompt?.opts?.[k])throw Error('Pilihan ke-'+(i+1)+' tidak sesuai. Simpanan asli tetap ada.');
  if(S.fx)S.fx=[];
  prompt=iterator.next(k).value
 }
 return prompt
}

// Scroll long rows instead of shrinking the numbers to fit.
function fitRails(){
 if(!cfg||selecting||duoPlaying)return;
 for(const rail of $$('.rail')){
  const parent=rail.parentElement;
  parent.querySelector('.arrows')?.remove();
  rail.onscroll=null;
  if(rail.scrollWidth<=rail.clientWidth+2)continue;
  const ar=document.createElement('div');ar.className='arrows';
  ar.innerHTML=btn('left'+rail.id,icon('next'),'','Geser ke kiri')+btn('right'+rail.id,icon('next'),'','Geser ke kanan');
  parent.append(ar);
  rail.onscroll=()=>{ar.firstChild.hidden=rail.scrollLeft<3;ar.lastChild.hidden=rail.scrollLeft+rail.clientWidth>rail.scrollWidth-3};
  rail.onscroll()
 }
}
let resize9;
window.addEventListener('resize',()=>{clearTimeout(resize9);resize9=setTimeout(fitRails,100)});
function stat9(c,i,v,t){
 const change=delta8(c,i,v),mark=change==='raised8'?'↑':change==='lowered8'?'↓':'';
 return '<span class="'+i+' '+change+'" title="'+t+(mark==='↑'?' naik':mark?' turun':'')+'">'+icon(i)+v+(mark?'<sup>'+mark+'</sup>':'')+'</span>'
}
function cardLabel9(c,hand,tags,selected,available){
 const words=[c.name,label(c),...tags];
 if(selected)words.push('Dipilih');else if(available)words.push('Bisa dipilih');
 if(hand&&c.cost!=null)words.push('Biaya '+c.cost);
 if(c.type==='Hero')words.push('Bekal '+c.r);
 if(c.engagement_cost!=null)words.push('Ambang '+c.engagement_cost);
 if(c.willpower!=null)words.push('Tekad '+wp(c));
 if(c.hit_points)words.push('Serangan '+atk(c),'Pertahanan '+def(c),'Sisa nyawa '+life(c));
 if(c.threat!=null)words.push('Ancaman '+risk(c));
 if(c.quest_points!=null)words.push('Kemajuan '+c.p+' dari '+c.quest_points);
 return words.join(', ')
}
function keyboardGuide(){
 popup('Kontrol keyboard','<div class="keys9">'+[
  ['Tab / Shift + Tab','Pindah ke kontrol berikutnya atau sebelumnya.'],
  ['Enter / Spasi','Aktifkan tombol atau kartu yang disorot.'],
  ['← →','Pindah kartu dalam satu baris. Gunakan Home dan End untuk ujung baris.'],
  ['I','Baca kartu yang disorot tanpa memilihnya.'],
  ['A','Pindah ke tombol aksi atau pilihan giliran.'],
  ['H','Pindah ke kartu tangan pertama.'],
  ['R','Buka riwayat permainan.'],
  ['M','Buka menu permainan.'],
  ['Esc','Tutup dialog atau lewati animasi.'],
  ['?','Buka daftar pintasan ini.']
 ].map(([key,text])=>'<p><kbd>'+key+'</kbd>'+text+'</p>').join('')+'</div>'+btn('close','Kembali','primary'))
}
function focus9(el){
 if(!el)return;
 el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
}
const actionTarget9='.advice8 button,.passScreen .primary,.decision button,.command .cmds button';
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
 if(e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();return}
 if(modal.open)return;
 if(e.key==='?'){e.preventDefault();return keyboardGuide()}
 if(inHub||selecting||!S)return;
 const key=e.key.toLowerCase(),card=e.target.closest?.('.card[data-u]');
 if(key==='a'){e.preventDefault();return focus9(app.querySelector(actionTarget9))}
 if(duoPlaying&&seenBy===null)return;
 if(key==='h'){e.preventDefault();return focus9(app.querySelector('.hand .card,.handDeck .card'))}
 if(key==='m'||key==='r'){e.preventDefault();return action((duoPlaying?'co-':'')+(key==='m'?'menu':'log'))}
 if(!card)return;
 if(key==='i'){e.preventDefault();const c=cache.get(+card.dataset.u);if(c)(duoPlaying?coRead:detailPage)(c);return}
 const row=card.closest('.rail,.dRail');
 if(!row)return;
 const cards=[...row.querySelectorAll('.card')],i=cards.indexOf(card);
 const dest={arrowleft:i-1,arrowright:i+1,home:0,end:cards.length-1}[key];
 if(dest!==undefined){e.preventDefault();focus9(cards[dest])}
});
// When a keyboard action replaces the board, put focus on the new decision.
document.addEventListener('click',e=>{
 const source=e.composedPath().find(el=>el.tagName==='BUTTON');
 if(e.detail!==0||!source)return;
 if(modal.open){if(!modal.contains(document.activeElement))focus9(modal.querySelector('button'));return}
 if(source.isConnected||app.contains(document.activeElement))return;
 focus9(app.querySelector(actionTarget9+',.mainItem8,.setupbar button'))
});
