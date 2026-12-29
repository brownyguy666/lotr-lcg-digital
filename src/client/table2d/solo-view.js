
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],phaseIcons=['coin','cards','flag','mount','eye','combat','sun'];
let cfg,it,P,hist=[],sound=true,audioCtx,cache=new Map(),saved=true,saveKey='lotr-solo-v08',modal=$('#modal'),app=$('#app'),tip=$('#tip'),draft,delay;
const label=c=>types[c.type]||c.type, total=()=>sum(heroes(),h=>h.r), attr=s=>(''+s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;'),
stage=()=>({118:1,119:2,120:3,121:3,122:1,123:2,124:3,125:1,126:2,127:3,139:1,140:2,141:3,142:1,143:2,144:3,145:4,377:1,378:1,379:2,380:1,381:2,382:1,383:2,384:3,385:1,386:2,387:3,388:1,389:2,390:3,391:1,392:2,393:1,394:2,395:1,396:2,397:3,605:1,606:2,607:3,626:1,627:2,628:3,645:1,646:2,664:1,665:2,666:3,667:4,689:1,690:2,691:3,714:1,715:2,716:3,717:3,718:3,719:3,720:4}[S.q]||1),
totalStages=()=>[4,17,19].includes(S.sc)?'IV':S.sc===5?'I':[6,7,11,12,16].includes(S.sc)?'II':'III',roman=()=>['I','II','III','IV'][stage()-1],
mec102Active=()=>typeof ExpansionPack==='undefined'||ExpansionPack.isEnabled('mec102'),
mec108Active=()=>typeof ExpansionPack==='undefined'||ExpansionPack.isEnabled('mec108'),
mec109Active=()=>typeof ExpansionPack==='undefined'||ExpansionPack.isEnabled('mec109'),
storeCard=c=>{cache.set(c.u,c);return c.u},
optionFor=c=>(duoPlaying&&seenBy!==null&&P?.p!==seenBy)?-1:(P?.opts.findIndex(o=>o.c===c)??-1);
function btn(act,txt,cls='',title=''){return `<button class="${cls}" data-act="${act}" ${title?'title="'+attr(title)+'" aria-label="'+attr(title)+'"':''}>${txt}</button>`}
function util(a,i,t){return btn(a,icon(i),'util',t)}

// Link each explanation to the moment it resolved, including nested responses and costs.
function visibleEffects(){
 let all=S.traces||[],batch=all.at(-1)?.batch;
 return all.filter(t=>t.batch===batch)
}
function showEffects(all=false){
 let list=all?[...S.traces]:visibleEffects();
 let rows=list.reverse().map(t=>`<article class="ruleEntry">
 <div class="cap">Ronde ${t.r} · ${phases[t.p]} <b>${t.kind}</b></div>
 <h3>${attr(t.title)}</h3>
 ${t.lines.map(x=>`<div class="changeLine">${attr(x)}</div>`).join('')}
 ${t.why?`<p>${plain(t.why)}</p>`:''}${sourceText(t.id)}</article>`).join('');
 popup('Jejak efek',`<div class="effectTabs">${seg('traceMode',['Terakhir','Semua ronde'],+all)}${btn('whyHelp','Arti efek '+icon('info'),'textAction')}</div>
 ${rows||'<p>Riwayat perubahan akan terisi sejak tangan awal diterima. Klik kartu di meja untuk melihat bonus aktifnya.</p>'}
 <div class="hint">Perubahan terbaru ada di atas. Angka di kiri panah menunjukkan nilai sebelumnya.</div>`,'traceModal')
}
function whyStrip(){
 if(S.end)return resultStrip();
 let batch=visibleEffects();
 let focus=batch.findLast(x=>['Wajib','Saat dibuka','Berkelanjutan','Respons','Aksi','Terpasang','Dilepas','Bayangan','Doomed','Surge','Akhir ronde','Biaya perjalanan','Penyelamatan'].includes(x.kind))||batch.findLast(x=>x.kind!=='Durasi')||batch.at(-1);
 let line=focus?.lines.find(x=>/(Tekad|Serangan|Pertahanan|Nyawa|Ancaman|Bekal|Kemajuan) [0-9]+ →/.test(x))||focus?.lines[0],more=focus?batch.reduce((v,t)=>v+t.lines.length,0)-1:0;
 return `<button class="effectBar" data-act="trace" aria-label="Jejak efek" aria-live="polite">
 <span class="effectType">${icon('bolt')}${focus?focus.kind:'Panduan efek'}</span>
 <strong>${attr(focus?.title||'Jejak efek')}</strong>
 <span class="effectLine">${attr(line||'Lihat penyebab perubahan angka dan kondisi kartu di sini.')}</span>
 <span class="effectOpen">${more>0?'<i>+'+more+' rincian</i>':''} <span>${focus?'Mengapa?':'Cara baca'}</span>${icon('next')}</span></button>`
}
function whyHelp(){
 popup('Membaca efek kartu',`<p>Contohnya, Gimli dengan 2 luka mendapat 2 serangan tambahan. Saat 1 luka dipulihkan, serangannya juga turun 1.</p>
 <div class="ruleEntry"><h3>Aksi</h3><p>Kamu memilih waktu yang diizinkan, membayar biaya, lalu menjalankan efek. Pilih jeda Rinci saat menyiapkan dek untuk melihat lebih banyak kesempatan aksi.</p></div>
 <div class="ruleEntry"><h3>Respons</h3><p>Hanya ditawarkan saat pemicunya terjadi. Kamu bisa menggunakan atau melewatinya. Jika ada beberapa respons bersamaan, urutannya bisa memengaruhi hasil.</p></div>
 <div class="ruleEntry"><h3>Wajib dan berkelanjutan</h3><p>Efek wajib terjadi otomatis saat syarat terpenuhi. Efek berkelanjutan mengikuti kondisi di meja. Ketika sumbernya hilang, bonusnya juga hilang.</p></div>
 <div class="ruleEntry"><h3>Saat dibuka dan bayangan</h3><p>Saat dibuka berlaku ketika kartu diungkap dari dek pertemuan. Bayangan memakai teks terpisah saat musuh menyerang. Kata kunci seperti Surge dapat tetap berlaku setelah pembatalan.</p></div>
 ${btn('traceAll','Lihat jejak efek','primary')}`)
}
function explainStats(c){
 if(!board().includes(c))return '';
 let lines=[];
 function compare(title,base,now,mods){
 let parts=mods.filter(x=>x[1]).map(([name,n])=>name+' '+(n>0?'+':'')+n);
 if(parts.length)lines.push(`<b>${title} ${now}</b> · dasar ${base} · ${parts.join(' · ')}`)
 }
 if(S.team.includes(c)){
 compare('Tekad',c.willpower,wp(c),[['Celebrían’s Stone',2*count(c,20)],['The Favor of the Lady',count(c,69)],['Dark Knowledge',-count(c,34)],['Mendor’s Support',c.support],...activeMods(c,'w')]);
 compare('Pertahanan',c.defense,def(c),[['Mendor’s Support',c.support],...activeMods(c,'f')]);
 if(has(c,19))lines.push('Steward of Gondor memberi sifat Gondor.');
 if(match(c,'Spirit')&&c.sphere!=='Spirit')lines.push('Celebrían’s Stone memberi ikon Spirit kepada Aragorn.');
 if(has(c,115))lines.push('Gandalf’s Map mencegah serangan dan pertahanan.');
 if(has(c,79))lines.push('Caught in a Web memerlukan '+count(c,79)*2+' bekal saat pemulihan.');
 if(c.q)lines.push('Sedang ikut misi. Tekadnya tetap dihitung meski ia sudah siap lagi.');
 if(c.temp)lines.push('Sneak Attack mengembalikannya ke tangan saat fase ini selesai.');
 if(c.used&&[6,10,11,45].includes(c.i))lines.push('Kemampuan sekali per ronde sudah digunakan.')
 }
 if(c.hit_points){
 compare('Serangan',c.attack,atk(c),[['Luka Gimli',c.i===3?c.d:0],['Dwarven Axe',count(c,55)*(trait(c,'Dwarf')?2:1)],['Token Ufthak',c.i===81?2*c.r:0],['Forest Spider',c.rush],['Mendor’s Support',c.support],...activeMods(c,'x')]);
 compare('Nyawa',c.hit_points,life(c),[['Citadel Plate',4*count(c,54)],['Luka',-c.d]])
 }
 if(S.stage.includes(c)){
 if(c.b.zero)lines.push('Ancaman area menjadi 0 selama fase ini karena '+(c.type==='Enemy'?'Radagast’s Cunning':'Secret Paths')+'.');
 else compare('Ancaman area',c.threat,risk(c),[['Power in the Earth',-count(c,70)],...activeMods(c,'r')])
 }
 if((duoPlaying?c.b.feint!=null&&c.b.feint===c.ctrl:c.b.feint)||has(c,32)||S.spears&&S.fight.includes(c))lines.push((has(c,32)?'Forest Snare':c.b.feint?'Feint':'Thicket of Spears')+' mencegah serangan.');
 const v2Html=typeof EngineV2!=='undefined'&&EngineV2.renderV2LayerSummaryHtml?EngineV2.renderV2LayerSummaryHtml(S,c,{combatTarget:P?.enemy||null,isCoop:!!duoPlaying}):'';
 return (lines.length?`<div class="whyStats"><div class="cap">Status & efek aktif</div>${lines.map(t=>'<p>'+t+'</p>').join('')}</div>`:'')+v2Html
}
function activeMods(c,key){
 let a=c.b.sources?.[key]||{};
 return Object.entries(a).map(([name,n])=>[name,n])
}


function header(){
 return `<header><div class="brand">${icon('tree')}<div>The Lord of the Rings<small>SOLO · V1.6</small></div></div><nav>${phases.map((n,i)=>`<button data-act="guide" class="step ${S.phase===i?'now':S.phase>i?'past':''}"><i>${icon(phaseIcons[i])}</i>${n}</button>`).join('')}</nav><div class="utils">${(cfg.camp?util('jr-book','book','Jurnal kampanye'):'')+util('sound',sound?'sound':'mute','Suara')+sceneButton()+util('guide','book','Panduan bermain')+util('log','log','Riwayat permainan')+util('menu','menu','Menu permainan')}</div></header>`
}
function stats(c){
 let stat=(i,v,t)=>stat9(c,i,v,t),v='';
 if(c.willpower!=null)v+=stat('star',wp(c),'Tekad');
 if(c.threat!=null)v+=stat('eye',risk(c),'Ancaman area');
 if(c.hit_points)v+=stat('sword',atk(c),'Serang')+stat('shield',def(c),'Pertahanan')+stat('heart',life(c),'Sisa nyawa');
 if(c.quest_points!=null)v+=stat('flag',c.p+' / '+(S?locGoal(c):c.quest_points),'Kemajuan');
 return v?`<div class="stats">${v}</div>`:''
}
function colour(c){return c.sphere||({Enemy:'red',Location:'green',Treachery:'red'}[c.type]||'Neutral')}
function tile(c,hand=false){
 let selected=P?.sel?.includes(c),lit=optionFor(c)>=0,host=c.a.some(k=>optionFor(k)>=0);
 let badge=c.type==='Hero'?c.r:hand?c.cost:c.engagement_cost,mid=c.type==='Hero'?heroMark(c.i):trait(c,'Spider')?'spider':emblem(c.type);
 let tags=[c.ringBearer?'Ring-bearer':'',c.eng||duoPlaying&&S.fight.includes(c)?'Terlibat':'',S.loc===c?'Lokasi aktif · 0 ancaman':'',S.currentQuest===c?'Misi aktif':'',c.battle?'Battle':'',c.safe?'Safe':'',c.i===402?'Siang':c.i===403?'Malam':'',c.i===692?'Doom ×'+(c.d||0):'',c.i===810&&c.p>0?'Kemajuan ×'+c.p:'',c.b?.blanked?'Teks kosong':'',c.type==='Location'&&c.d>0?'Kerusakan ×'+c.d:'',c.hide_x?'Hide '+c.hide_x:'',archeryOf(c)?'Archery '+archeryOf(c):'',toughnessOf(c)?'Toughness '+toughnessOf(c):'',c.time>0?'Waktu ×'+c.time:'',c.captured?.length?'Tawanan ×'+c.captured.length:'',isIndestructible(c)?'Indestructible':'',c.q?'Misi':'',c.t?'Lelah':'',c.temp?'Sementara':'',c.guard?'Dijaga':'',c.sh.length?'Bayangan ×'+c.sh.length:'',c.i===81&&c.r?'+'+c.r*2:'',has(c,32)||(duoPlaying?c.b.feint!=null&&c.b.feint===c.ctrl:c.b.feint)?'Terjerat':''].filter(Boolean);
 return `<button data-u="${storeCard(c)}" data-act="c${c.u}" aria-label="${attr(cardLabel9(c,hand,tags,selected,lit||host))}" class="card face8 artNo${c.i} type${c.type} ${S.loc===c?"activeLoc":""} ${c.d?"wounded":""} ${c.q?"onQuest":""} ${colour(c)} ${lit||host?'lit':''} ${selected?'picked':''} ${c.t?'spent':''} ${P?.enemy===c||S.attacking===c?'marked':''}">${portrait(c)}${frame}
 <div class="kind">${label(c)}</div>${badge!=null?`<div class="cost ${c.type==='Enemy'?'foe':hand?'paid':'gold'}" title="${hand?'Biaya':c.type==='Enemy'?'Ambang pertemuan':'Bekal'}">${c.type==="Hero"?icon("coin"):""}${badge}</div>`:''}
 <div class="art">${hasImage(c)?"":icon(mid)}${tags.length?`<b>${tags.join(' · ')}</b>`:''}</div>
 <div class="cname">${c.name}</div>${stats(c)||`<div class="sphere">${c.sphere||c.traits[0]||''}</div>`}
 ${c.a.length?`<div class="attached" title="${c.a.length} perlengkapan terpasang">${icon('gem')}${c.a.length} pas.</div>`:''}
 ${selected?`<div class="tick">${icon('check')}</div>`:''}</button>`
}
function row(list,hand=false){
 return `<div class="rail ${hand?'hand':''}" id="${hand?'hand':list===S.team?'team':'stage'}"><div class="line">${list.map(c=>tile(c,hand)).join('')}</div></div>`
}
function pile(red){
 let count=red?S.enc.length:S.deck.length;
 return `<button class="pile ${red?'red':'back'}" data-act="${red?'enc':'deck'}"><div class="backcard" id="${red?'enemyDeck':'myDeck'}">${frame}${seal(red?'eye':'tree')}<b>${count}</b></div><small>${red?'Pertemuan':'Dek pemain'}</small></button>`
}
function questBox(){
 let q=C[S.q],g=goal(),noMeter=S.q===144||[378,385,386,391,396,397,607,628,664,667,715,716,717,718,719].includes(S.q)||!g,shown=noMeter?0:Math.min(S.progress,g),over=!noMeter&&S.progress>g?S.progress-g:0,sq=S.currentQuest;
 const specialGoal=S.q===120?'0 kemajuan · Kalahkan Ungoliant’s Spawn':S.q===144?'Jelajahi Cracked Pillar (4 luka → perjalanan)':S.q===378?'Kalahkan semua Orc (Orc Deck: '+(S.orcDeck?.length||0)+')':S.q===385?'Bebaskan Tawanan & selesaikan penjara':S.q===386?'Selamatkan '+(S.questCaptured?.length||0)+' tawanan tersisa':S.q===391?'Investigasi Side Quest · Waktu tersisa: '+(S.questTime??0)+' · Petunjuk: '+clueCount():S.q===396?'Kalahkan Daechanar (Sorcery: '+sorceryCount()+')':S.q===397?'Bersihkan semua lokasi untuk lolos dari Carn Dûm!':S.q===607?'Jelajahi Bucklebury Ferry untuk menang!':S.q===628?'Kalahkan semua musuh Nazgûl di Weathertop!':S.q===664?'Dewan Elrond selesai di akhir Persiapan':S.q===667?(S.capturedRingBearer?'Beri 6 luka pada Watcher untuk menyelamatkan Frodo!':'Jelajahi Doors of Durin untuk menang!'):S.q===715?'Bertahan hingga akhir Pemulihan (Amon Hen)':(S.q>=716&&S.q<=719)?'Kemajuan misi membuang dek pertemuan mencari Frodo’s Choice!':'Kalahkan semua musuh';
 const doomCard=S.stage?.find(by(692)),gTop=gandalfTopCard();
 const extraTag=(S.sc===8?(isNight()?' · 🌙 Malam':' · ☀️ Siang'):'')+(typeof S.ringLife==='number'?' · 💍 Nyawa: '+S.ringLife+'/15':'')+(doomCard?' · 🔥 Doom: '+(doomCard.d||0):'')+(S.q===690?' · ⚔ Orc: '+(S.moriaKills||0)+'/3':'')+(gTop?' · 🧙 Atas Dek: '+gTop.name:'')+(activeBattle()?' · ⚔ Battle':'');
 return `<button class="questbox artNo${S.q}" data-act="quest">${frame}<div class="scenic"><span>Tahap ${roman()} / ${totalStages()}</span></div><div class="questtext"><small>${scenarios[S.sc]}${extraTag}${sq?` · Misi aktif: ${sq.name} (${sq.p}/${sq.quest_points})`:''}</small><h3>${q.name.replace('A Chosen Path: ','')}</h3>
 ${!noMeter?`<div class="meter">${Array.from({length:Math.min(g,20)},(_,i)=>`<i class="${i<S.progress?'full':''}"></i>`).join('')}</div><div class="between"><span>Kemajuan</span><b>${shown} / ${g}${over?' (+'+over+')':''}</b></div>`:`<small>${specialGoal}</small>`}</div></button>`
}
function dial(){
 let ticks='';for(let i=0;i<=50;i++)ticks+=`<path transform="rotate(${i*5.6-140} 80 80)" d="M80 10v${i%5?6:10}" stroke="${i<S.threat?'#ff9862':'#605349'}" stroke-width="${i%5?2:3}"/>`;
 return `<button class="dial" data-act="threat"><div class="wheel"><svg viewBox="0 0 160 160"><circle cx="80" cy="80" r="76" fill="none" stroke="#b69562"/><circle cx="80" cy="80" r="58" fill="none" stroke="#a47548"/>${ticks}</svg>${icon('eye')}<b>${S.threat}</b><small>/ 50</small></div><span>Ancaman</span></button>`
}
function heading(txt,i,n){return `<div class="heading"><i></i>${txt} <b class="${i}">${icon(i)} ${n}</b><i></i></div>`}
function controls(){
 let extra='',actions='',title=P.title,desc=P.desc;
 let choice=(o,i,cls='')=>btn('o'+i,o.label+(i===0&&['window','start','select'].includes(P.mode)?icon('next'):''),cls);
 if(P.mode==='select'){
 if(P.job==='quest'){
 let bt=activeBattle(),v=sum(P.sel,bt?c=>atk(c):wp);desc=`${bt?'Serang (Battle)':'Tekad'} <b>${v}</b> melawan <b>${danger()}</b> ancaman sebelum kartu baru dibuka. Pilih peserta di meja.`
 }else desc=`${sum(P.sel,c=>atk(c,P.enemy))} serang − ${def(P.enemy)} pertahanan. <b>${Math.max(0,sum(P.sel,c=>atk(c,P.enemy))-def(P.enemy))} luka</b> untuk ${P.enemy.name}.`;
 actions=choice(P.opts[0],0,'primary')
 }else if(P.mode==='window'||P.mode==='start'){
 actions=choice(P.opts[0],0,'primary');
 if(P.mode==='start'&&P.opts[1])actions+=btn('o1',icon('swap')+'Tukar semua kartu','secondary');
 if(P.ab?.length)actions+=btn('abilities',icon('bolt')+'Kemampuan ('+P.ab.length+')','secondary')
 }else if(P.mode==='target'){
 let free=P.opts.findIndex(o=>!o.c);
 if(free>=0)actions=choice(P.opts[free],free,'secondary');
 actions=btn('options','Pilih dari daftar'+icon('next'),'primary')+actions;
 }else{
 if(P.opts.length>2)actions=btn('options','Lihat pilihan ('+P.opts.length+')'+icon('next'),'primary');
 else actions=P.opts.map((o,i)=>choice(o,i,i?'secondary':'primary')).join('');
 if(P.mode==='pay')desc=P.pool.map((h,i)=>P.plan[i]?h.name+' −'+P.plan[i]:'').filter(Boolean).join(' · ')+'. '+P.desc
 }
 let last=S.log.findLast(l=>l.p===S.phase&&l.r===S.round&&(l.msg.startsWith('Terungkap')||l.msg.startsWith('Bayangan')));
 if(last&&['Hasil misi','Serangan musuh'].includes(title))extra=btn('recent',last.msg.split(' · ').slice(0,2).join(' · ')+icon('info'),'recent');
 if(P.mode==='start'&&S.campaign&&S.sc<2)extra+='<div class="warn mendorAlert"><b>Aturan Kampanye:</b> Jaga Mendor! Jika Mendor meninggalkan permainan, kampanye langsung kalah. Menukar tangan awal akan mengocok ulang seluruh tangan kembali ke dek.</div>';
 return `<section class="command">${frame}<div class="cap">Ronde ${S.round} &nbsp; ◆ &nbsp; ${P.mode==='start'?'Pembukaan':P.title===phases[S.phase]?'Fase '+(S.phase+1)+' / 7':phases[S.phase]}</div><h2>${title}</h2><p>${plain(desc)}</p>${extra}<div class="cmds">${actions}</div></section>`
}
function paint(animate=true){
 hideTip();modal.close();cache.clear();
 let old={};$$('.rail').forEach(el=>old[el.id]=el.scrollLeft);
 let before={},oldCards={};$$('[data-u]').forEach(el=>{before[el.dataset.u]=el.getBoundingClientRect();oldCards[el.dataset.u]=el.cloneNode(true)});
 let f=field(),n=S.hand.length;
 app.innerHTML=header()+whyStrip()+`<main>
 <div class="lane upper">${questBox()}<div class="zone">${heading('Area ancaman','eye',danger())}${f.length?row(f):'<div class="empty">Area aman</div>'}</div>${pile(true)}</div>
 <div class="divider"><i></i>◆<i></i></div>
 <div class="lane lower">${dial()}<div class="zone">${heading('Persekutuan · Total bekal','coin',total())}${row(S.team)}</div>${pile(false)}</div></main>
 <footer><div class="grip"><div class="handtop"><div>${icon('cards')} Kartu tangan <b>${n}</b></div><span>${deckTitle(cfg)} &nbsp; · &nbsp; ${S.easy?'Mudah':'Standar'}</span>${S.end?btn('end','Hasil permainan','undobtn'):btn('advise',icon('star')+'Saran langkah','coachbtn')}${hist.length?btn('undo',icon('undo')+'Urungkan','undobtn'):''}</div>
 ${n?row(S.hand,true):'<div class="empty">Tangan kosong</div>'}</div>${S.end?resultPanel():controls()}</footer>`;
 $$('.rail').forEach(el=>{el.scrollLeft=old[el.id]||0;let a=el.querySelector('.lit');if(a&&a.getBoundingClientRect().left>el.getBoundingClientRect().right-10)el.scrollLeft=a.offsetLeft-el.offsetLeft-16});
 if(S.end)endPage();
 else if(P.mode==='target'&&P.opts.some(o=>o.c&&!$('[data-u="'+o.c.u+'"]'))||P.mode==='list'&&P.opts.length>2)optionsPage();
 fitRails();
 if(animate&&!S.end)effects(before,oldCards);else forgetScenes();
}
function ding(freq=400,vol=.05,decay=.25,type='sine'){
 if(!sound||!prefs.volume)return;vol*=prefs.volume/100;
 try{audioCtx??=new AudioContext();let t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;o.connect(g);g.connect(audioCtx.destination);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+decay);o.start();o.stop(t+decay+.02)}catch{}
}
function effects(before,oldCards){if(!prefs.motion)return;
 if(typeof matchMedia!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 let rect=el=>el?.getBoundingClientRect(),get=u=>$('[data-u="'+u+'"]'),center=b=>[b.left+b.width/2,b.top+b.height/2];

 function ghost(g,a,frames,duration,delay=0){
 g.removeAttribute('data-u');g.removeAttribute('data-act');g.setAttribute('aria-hidden','true');g.tabIndex=-1;
 Object.assign(g.style,{position:'fixed',pointerEvents:'none',zIndex:18,top:a.top+'px',left:a.left+'px',width:a.width+'px',height:a.height+'px',fontSize:Math.min(a.width*.108,19)+'px'});
 document.body.append(g);let m=g.animate(frames,{duration,delay,easing:'cubic-bezier(.23,.67,.24,1)',fill:'both'});m.onfinish=()=>g.remove()
 }
 let fly=(el,from,i)=>{
 let a=rect(el);if(!a||!from)return;
 let x=from.x-a.x,y=from.y-a.y;
 ghost(el.cloneNode(true),a,[{transform:'translate('+x+'px,'+y+'px) rotate(14deg) scale(.58) rotateY(82deg)',opacity:0},{opacity:1,offset:.25},{transform:'translate('+x*.43+'px,'+(y*.43-32)+'px) rotate(-6deg) scale(1.05)',offset:.55},{transform:'none'}],510,i*62);
 el.animate([{opacity:0},{opacity:0,offset:.9},{opacity:1}],{duration:510,delay:i*62,fill:'backwards'})
 };
 let index=0;
 for(let f of S.fx){
 let el=get(f.u);
 if(f.kind==='draw'){fly(el,rect($('#myDeck')),index++);continue}
 if(f.kind==='play'&&!el&&before[f.u]){
 let host=board().find(c=>c.a.includes(f.c)),to=rect(get(host?.u));let a=before[f.u],g=oldCards[f.u];
 if(g){let from=center(a),goal=to?center(to):[innerWidth*.5,innerHeight*.48];
 ghost(g,a,[{transform:'none'},{transform:'translate('+(goal[0]-from[0])+'px,'+(goal[1]-from[1])+'px) scale(.78)',opacity:1,offset:.7},{transform:'translate('+(goal[0]-from[0])+'px,'+(goal[1]-from[1])+'px) scale(.25)',opacity:0}],520)}
 }
 if(f.kind==='play'&&el){fly(el,before[f.u],0);continue}
 if(f.kind==='reveal'&&el){fly(el,rect($('#enemyDeck')),index++);continue}
 if(['strike','shadow','reveal'].includes(f.kind))continue;
 if(f.kind==='progress'||f.kind==='quest')el=$('.questbox');
 if(f.kind==='threat')el=$('.wheel');
 if(f.kind==='play'){
 let e=document.createElement('div');e.className='flash';e.textContent=f.c.name;document.body.append(e);e.style.top=38+index++*6+'%';setTimeout(()=>e.remove(),1800);continue}
 let b=rect(el)||before[f.u];if(!b)continue;
 let hurt=f.kind==='hurt'||f.kind==='threat'&&f.n>0;
 el?.animate([{filter:'brightness(1)'},{filter:hurt?'brightness(2) sepia(1) saturate(5) hue-rotate(320deg)':'brightness(2.1)'},{filter:'brightness(1)'}],{duration:620,delay:0});
 if(f.n){
 let [x,y]=center(b);let e=document.createElement('div');e.className='delta';Object.assign(e.style,{left:x+'px',top:y+'px',color:hurt?'#ff9383':'#ffde8a'});e.textContent=(f.kind==='hurt'?'−':f.n>0?'+':'')+f.n;document.body.append(e);setTimeout(()=>e.remove(),1150)}
 }
}

// The campaign library is independent of both the deck library and solo saves.
const journeyPrefix='lotr-solo-v08-camp-';
let rest=null,editRest=false,restDraft=null;
const partyNames=ids=>ids.map(i=>C[i]?.name||'Kosong').join(' · ');
function sourceText(i){
 const c=C[i],src=c?.source;if(!src)return '';
 return `<details class="sourceText"><summary>Teks Inggris${src.number?' · #'+src.number:''}</summary><div lang="en"><b>${attr(src.name)}</b>
 ${src.traits?`<small>${attr(src.traits)}</small>`:''}${src.keywords?`<strong>${attr(src.keywords)}</strong>`:''}
 ${src.text?`<p>${attr(src.text)}</p>`:!src.keywords?'<small>Tidak ada teks efek utama.</small>':''}
 ${src.shadow?`<p class="shadowSource">${attr(src.shadow)}</p>`:''}${src.flavor?`<p><em>${attr(src.flavor)}</em></p>`:''}${src.illustrator?`<small>Ilustrasi · ${attr(src.illustrator)}</small>`:''}</div>
 ${src.clarify?`<aside>Bagian yang hilang dari salinan · ${attr(src.clarify)}</aside>`:''}</details>`
}
function campaignCopies(){
 let a=[];
 try{for(let i=0;i<localStorage.length;i++){
 let key=localStorage.key(i);if(!key.startsWith(journeyPrefix))continue;
 try{let v=JSON.parse(localStorage.getItem(key));if(v?.cfg?.camp?.id&&key===journeyPrefix+v.cfg.camp.id&&Array.isArray(v.hist))a.push(v)}catch{}
 }}catch{}
 return a.sort((x,y)=>y.time-x.time)
}
function save(){
 let active=cfg?.camp?.id,session={cfg,hist,sound,time:Date.now(),round:S.round,phase:S.phase,win:S.end?.win??null};
 try{
 if(!duoPlaying)localStorage.removeItem('lotr08-active');if(active){
 const reward=!!((S.end?.win&&S.sc===2&&S.team.some(by(131)))||cfg.camp?.reward||rest?.camp?.reward);
 const rangerReward=!!((S.end?.win&&S.sc===4&&S.threat<40)||cfg.camp?.rangerReward||rest?.camp?.rangerReward);
 const bookmark={...session,reward,rangerReward,time:Date.now(),round:S.round,phase:S.phase,rest,editor:editRest?restDraft:null,outcome:S.end?.win===true?'won':S.end?'lost':'playing'};
 localStorage.setItem(journeyPrefix+active,JSON.stringify(bookmark));
 localStorage.setItem('lotr09-current-campaign',active)
 }else if(cfg){
  const older=read8(saveKey);
  if(!cfg.lesson&&older?.cfg?.lesson&&!read8(practiceKey+'1'))localStorage.setItem(practiceKey+'1',JSON.stringify(older));
  localStorage.setItem(soloSlot(cfg),JSON.stringify(session));
  if(!cfg.lesson)localStorage.removeItem('lotr09-current-campaign')
 }
 saved=true
 }catch{saved=false}
}
function resumeStory(file){
 if(!file?.cfg)throw Error('Sesi tidak ditemukan.');
 if(file.cfg.camp&&!file.cfg.camp.id)throw Error('Jurnal kampanye tidak lengkap.');
 sound=prefs.sound;rest=null;editRest=false;restDraft=null;
 if(file.rest){
 cfg=file.cfg;hist=file.hist;it=game(cfg);P=it.next().value;
 P=replayChoices(it,P,hist);
 checkRestoredGame(file);
 rest=file.rest;showRest(false);
 if(file.editor&&rest.sc<=campLastSc(rest.camp)){openRestEditor(file.editor);ed.dirty=true}
 save();return
 }
 start(file.cfg,file.hist,file)
}
function journeyStatus(f){
 let last=campLastSc(f.rest?.camp||f.cfg.camp);
 if(f.rest?.camp?.completed||f.rest?.sc>last||(f.cfg.sc===last&&f.outcome==='won'))return 'Tamat';
 if(f.rest)return 'Persiapan bab '+(f.rest.sc-campStartSc(f.rest.camp)+1);
 return 'Bab '+(f.cfg.sc-campStartSc(f.cfg.camp)+1)+' · '+(f.outcome==='lost'?'Coba lagi':f.outcome==='won'?'Menang':'Ronde '+f.round+' · '+phases[f.phase])
}
function archives(){
 let files=campaignCopies();
 popup('Kampanye saya',`<p>Setiap kampanye memiliki simpanan sendiri di browser ini. Progres diperbarui otomatis setelah setiap pilihan.</p>
 <label class="dbGold importJourney">Impor kampanye (.json)<input id="journalFile" type="file" accept=".json,application/json"></label>
 <p class="subtle">Impor membuat salinan baru. Simpanan sebelumnya tetap aman.</p>
 ${files.length?files.map(f=>{let c=f.rest?.camp||f.cfg.camp,last=campLastSc(c),done=f.rest?.camp?.completed||f.rest?.sc>last;return `<section class="libraryRow"><div class="cap">${journeyStatus(f)}</div><h3>${scenarios[Math.min(last,f.rest?.sc??f.cfg.sc)]}</h3>
 <span>${partyNames(f.rest?.ids||heroSet(f.cfg))}</span><p>${new Date(f.time).toLocaleString('id-ID')} · ${f.cfg.easy?'Mudah':'Standar'}</p>
 ${btn('jr-load-'+f.cfg.camp.id,(done?'Buka jurnal':'Lanjutkan')+icon('next'),'dbGold')+btn('jr-export-'+f.cfg.camp.id,'Ekspor','quiet')}</section>`}).join(''):'<div class="hint">Belum ada kampanye tersimpan. Mulai lewat Menu Utama → Mulai Permainan → Kampanye (atau pilih Kampanye di langkah Skenario). Progres disimpan otomatis setiap pilihan.</div>'}
 ${btn('close','Kembali','choice')}`)
}
function journeyMap(sc,camp){
 let start=campStartSc(camp),last=campLastSc(camp),idxs=[];
 for(let i=start;i<=last;i++)idxs.push(i);
 return `<div class="journeyMap ${idxs.length>5?'fiveCols':idxs.length===5?'fiveCols':idxs.length===2?'twoCols':''}">${idxs.map((i,k)=>`<section class="area${i%5} ${sc===i?'current':sc>i?'past':''}"><div class="vista"><span>${icon(sc>i?'check':sceneBrief[i][3])}</span></div><div><small>Bab ${k+1} · ${sc>i?'Selesai':sc===i?'Berikutnya':'Menanti'}</small><h3>${scenarios[i]}</h3></div></section>`).join('')}</div>`
}
function journalRows(c){
 let start=campStartSc(c);
 return c.log.map(h=>`<article class="ruleEntry"><div class="cap">Bab ${h.sc-start+1} · ${h.attempt} percobaan <b>Skor ${h.points}</b></div><h3>${scenarios[h.sc]}</h3>
 <p>${partyNames(h.heroes)} · ${h.cards} kartu</p>
 <p>Ronde ${h.round} · Ancaman akhir ${h.threat} · Penalti awal +${h.penalty}</p>
 <p>Tahap terakhir · ${C[h.stage].name}</p>
 ${h.dead.length?`<p>Gugur · ${partyNames(h.dead)}</p>`:''}
 ${h.gained.length?`<p>Diperoleh · ${partyNames(h.gained)}</p>`:''}</article>`).join('')
}
function poolText(c){
 let text=[];
 if(c.support)text.push([132,c.include===false?'Tersedia di jurnal (tidak dimasukkan ke dek).':'Bantuan (+1 kartu ekstra di dek, tidak mengurangi batas 50 kartu).']);
 if(c.burden)text.push([c.burden,'Beban Core (tetap masuk ke dek pertemuan bab-bab berikutnya).']);
 for(let b of c.burdens||[])text.push([b,c.mode==='fellowship6'?'Beban Saga Fellowship (masuk ke dek pertemuan bab berikutnya).':c.mode==='angmar9'?'Beban Angmar Awakened (masuk ke dek pertemuan bab berikutnya).':'Beban Dark of Mirkwood (masuk ke dek pertemuan bab berikutnya).']);
 for(let b of c.boons||[])text.push([b,b===187?'Bantuan Dark of Mirkwood (+1 kartu ekstra di dek & bisa dibawa ke kampanye berikutnya).':c.mode==='fellowship6'?'Bantuan Saga Fellowship dalam kumpulan kampanye.':c.mode==='angmar9'?'Bantuan Angmar Awakened dalam kumpulan kampanye.':'Bantuan Dark of Mirkwood dalam kumpulan kampanye.']);
 for(let [id,h] of c.items||[])text.push([id,'Permanen · '+C[h].name+(c.usedBoons?.includes(id)?' · Aksi 1×/kampanye sudah dipakai':'')+((rest?.ids||c.heroes).includes(h)?'':' · Tidak ikut bab ini')]);
 if(c.reward||c.legacy)text.push([131,c.mendorLost?'Mendor telah meninggalkan permainan dan disingkirkan dari kumpulan kampanye.':c.mode==='mirkwood5'&&!c.completed?'Mendor bertahan di Dol Guldur dan mendampingi rombongan ke Bab 4–5!':'Hadiah kampanye berikutnya karena Mendor bertahan sampai akhir.']);
 return text.map(([i,d])=>`<div class="poolItem">${icon(i===137||i===c.burden||(c.burdens||[]).includes(i)?'eye':'star')}<div><b>${C[i].name}</b><span>${d}</span><p class="subtle">${plain(C[i].effect_summary)}</p></div></div>`).join('')||'<p class="subtle">Hasil bab pertama menentukan bantuan dan beban.</p>'
}
function campaignResolutionText(last){
 if(!last)return '';
 if(last.sc===0){
  const burdenNote=last.stage===120?'Tahap akhir adalah Don’t Leave the Path! sehingga beban Lingering Venom masuk ke dek pertemuan.':'Tahap akhir adalah Beorn’s Path sehingga beban Ungoliant’s Swarm masuk ke dek pertemuan.';
  return `<div class="hint"><b>Resolusi Bab 1:</b> Kalian menyelamatkan Mendor dan memperoleh bantuan <b>Mendor’s Support</b>. ${burdenNote}</div>`
 }
 if(last.sc===1)return `<div class="hint"><b>Resolusi Bab 2:</b> Mendor bertahan menuju Dol Guldur. Pahlawan dengan luka terbanyak di akhir bab dicatat sebagai tawanan pada Bab 3.</div>`;
 if(last.sc===2)return `<div class="hint"><b>Resolusi Bab 3 (Escape from Dol Guldur):</b> ${last.gained?.includes(131)?'<b>Mendor</b> bertahan hidup hingga akhir dan akan terus mendampingi rombongan ke <b>The Oath (Bab 4)</b>!':'Mendor tidak bertahan di Dol Guldur sehingga tidak ikut masuk di Bab 4.'} Seluruh hero, penalti, <b>Valor/Scarred</b>, dan beban Core tetap terbawa ke <b>The Dark of Mirkwood</b>!</div>`;
 if(last.sc===3)return `<div class="hint"><b>Resolusi Bab 4 (The Oath):</b> <b>Stalking Goblin</b> & <b>Adaptation Boon</b> tercatat di kumpulan kampanye. ${last.round>=6?'Karena selesai dalam '+last.round+' ronde (≥ 6), beban <b>Guilty Conscience</b> juga ditambahkan ke dek pertemuan Bab 5.':'Selesai cepat dalam '+last.round+' ronde (< 6) — terhindar dari beban Guilty Conscience!'}</div>`;
 if(last.sc===4)return `<div class="hint"><b>Resolusi Bab 5 (The Caves of Nibin-dûm):</b> ${last.threat<40?'Ancaman akhir '+last.threat+' (< 40) — mendapatkan bantuan <b>Ranger Sense</b> untuk kumpulan kampanye & kampanye berikutnya!':'Para tawanan berhasil diselamatkan!'}</div>`;
 if(last.sc>=5&&last.sc<=13)return `<div class="hint"><b>Resolusi Bab ${last.sc-4} (${scenarios[last.sc]}):</b> Progres kampanye <b>Angmar Awakened</b> tercatat! ${last.sc===7?'Persiapan menuju <b>The Wastes of Eriador</b>: penggantian hero bebas penalti!':last.sc===11?'Persiapan menuju <b>The Battle of Carn Dûm</b>: penggantian hero bebas penalti & Hero <b>Amarthiúl</b> kini terbuka!':last.sc===13?'Seluruh 9 bab Angmar Awakened telah dituntaskan!':'Bantuan, beban, dan pahlawan gugur terbawa ke bab berikutnya.'}</div>`;
 if(last.sc>=14&&last.sc<=19)return `<div class="hint"><b>Resolusi Saga Bab ${last.sc-13} (${scenarios[last.sc]}):</b> ${last.sc===15?'Gelar pahlawan permanen terbuka di awal Bab 3!':last.sc===16?'Tiba di Rivendell! Di jeda ini kamu boleh mengganti pahlawan secara bebas tanpa penalti & menerima 4 pusaka (Sting, Mithril Shirt, Glamdring, Andúril)!':last.sc===19?'Seluruh 6 bab Saga The Fellowship of the Ring telah dituntaskan!':'Bantuan, beban, dan perjalanan Pembawa Cincin terbawa ke bab berikutnya.'}</div>`;
 return ''
}
function openJournal(){
 let c=rest?.camp||(S.end?.win?conclude().camp:cfg.camp);
 let start=campStartSc(c),last=campLastSc(c),total=last-start+1;
 let pen=rest&&rest.sc<=last?penaltyFor(rest):c.penalty;
 let curSc=rest?Math.min(last,rest.sc):S.sc;
 let rulesHtml=[];
 for(let k=start;k<=curSc;k++){
  const done=c.log.some(h=>h.sc===k),rid=campRuleId(k);
  rulesHtml.push(`<article class="ruleEntry"><div class="cap">Aturan Bab ${k-start+1} · ${scenarios[k]}</div><p>${plain(C[rid].effect_summary)}</p>${done&&C[rid].notes?`<p class="subtle">${plain(C[rid].notes)}</p>`:''}</article>`)
 }
 popup('Jurnal kampanye',`<div class="cap">${c.mode==='fellowship6'?'Kampanye Saga The Fellowship of the Ring':c.mode==='angmar9'?'Kampanye Angmar Awakened':c.mode==='mini'?'Mini-Kampanye Dark of Mirkwood':'Kampanye Mirkwood'} · ${c.log.length} / ${total} bab</div>${!rest&&!S.end?.win?`<h3>${scenarios[S.sc]}</h3><p>${partyNames(heroSet(cfg))} · Percobaan ${cfg.attempt||1}</p>`:''}
 <p>Penalti ancaman +${pen} · Gugur selama kampanye · ${partyNames(c.fallen)||'Tidak ada'}</p>
 ${c.prison!=null?`<p>Tawanan yang tercatat · ${C[c.prison].name}${c.tied?' (undian saat luka sama)':''}</p>`:''}
 ${journalRows(c)}
 <div class="cap">Bantuan dan beban</div>${poolText(c)}
 <div class="cap">Aturan bab yang sudah dibuka</div>${rulesHtml.join('')}
 ${btn('close','Kembali','primary')}`)
}
function showRest(persist=true){
 hideTip();modal.close();selecting=true;editRest=false;restDraft=null;ed=null;app.classList.remove('showInventory');
 document.body.classList.remove('editing');document.body.classList.add('settingUp','camping');
 if(persist)save();
 let r=rest,c=r.camp,start=campStartSc(c),lastSc=campLastSc(c),final=c.completed||r.sc>lastSc,base=r.base,ids=r.ids,missing=ids.includes(null),last=c.log.at(-1),pen=final?c.penalty:penaltyFor(r);
 let canExtend=final&&r.sc===3&&c.mode!=='mirkwood5'&&mec102Active();
 let valid=!final&&!missing?deckStatus(ids,r.list):null;
 buildState={ids:[...ids],step:2,sc:r.sc,campMode:c.mode||'core',style:'custom',detail:r.detail,easy:r.easy,custom:{list:[...r.list],name:r.name}};
 app.innerHTML=`<header class="dbHead">${btn('jr-home',icon('undo')+'Beranda','quiet')}<h1>${c.mode==='fellowship6'?'Kampanye Saga The Fellowship of the Ring · 6 Bab':c.mode==='angmar9'?'Kampanye Angmar Awakened · 9 Bab':c.mode==='mini'?'Mini-Kampanye Dark of Mirkwood':c.mode==='mirkwood5'?'Kampanye Mirkwood Paths · 5 Bab':'Kampanye Mirkwood'}</h1>
 ${btn('jr-book',icon('book')+'Jurnal','quiet')+btn('jr-save',icon('check')+'Simpan','quiet')}</header>
 <div class="journey">
 ${journeyMap(r.sc,c)}
 <div class="journeyTitle"><div><div class="cap">${scenarios[last.sc]} selesai · Skor ${last.points}</div><h1>${final?'Kampanye selesai':'Siapkan rombongan'}</h1></div>
 <span class="${saved?'dbOK':'dbWarn'}">${saved?'Progres tersimpan di browser':'Gagal menyimpan. Periksa ruang browser.'}</span></div>
 ${final?`<div class="deckGrid"><section class="deckPane"><div class="cap">${c.log.length} kemenangan · Skor total ${sum(c.log,x=>x.points)}</div>${journalRows(c)}</section>
 <section class="deckPane"><h3>Akhir perjalanan</h3><p>${c.mode==='fellowship6'?'Luar biasa! Seluruh 6 bab Saga The Fellowship of the Ring dari Bag End hingga Parth Galen & Amon Hen telah dituntaskan!':c.mode==='angmar9'?'Luar biasa! Seluruh 9 bab Kampanye Angmar Awakened dari Intruders in Chetwood hingga The Dread Realm telah dituntaskan!':c.mode==='mini'?'Kalian telah menuntaskan The Oath dan The Caves of Nibin-dûm!':c.mode==='mirkwood5'?'Luar biasa! Seluruh 5 bab Kampanye Mirkwood Paths (Core + The Dark of Mirkwood) telah dituntaskan! '+(c.reward&&!c.mendorLost?'Mendor bertahan dan bisa dibawa ke kampanye berikutnya. ':'')+(c.rangerReward?'Bantuan Ranger Sense juga terbuka untuk kampanye berikutnya!':''):c.reward?'Mendor masih bersama rombongan. Mendor’s Support bisa dipilih sejak bab pertama kampanye berikutnya.':'Mendor meninggalkan meja. Tidak ada bantuan tambahan untuk kampanye berikutnya.'}</p>
 <p>Gugur · ${partyNames(c.fallen)||'Tidak ada'}</p>${poolText(c)}
 ${canExtend?`<div class="hint"><b>📦 Ekspansi The Dark of Mirkwood (MEC102) aktif!</b> Teruskan progres, pahlawan, Valor/Scarred, Mendor, dan beban dari Bab 1–3 ini langsung ke <b>Bab 4: The Oath</b> & <b>Bab 5: The Caves of Nibin-dûm</b>!</div>${btn('jr-extend5',icon('flag')+'Lanjutkan ke The Dark of Mirkwood (Bab 4–5)'+icon('next'),'dbGold')}`:''}
 ${btn('jr-home','Kembali ke beranda','primary')}</section></div>`:
 `<div class="deckGrid"><section class="deckPane">
 <div class="countRow"><h3>Pahlawan</h3><span>Penalti +${pen}</span></div>
 ${ids.map((i,j)=>{
 let old=base[j],lost=c.fallen.includes(old),changed=i!==old;
 return `<button class="campSlot ${i==null?'vacant':C[i].sphere}" data-act="jr-seat-${j}" ${!eligible(r,j).length?'disabled':''}>
 ${i==null?icon('heart'):badge(i)}<div><b>${i==null?'Ganti '+C[old].name:C[i].name}</b><small>${i==null?'Gugur · wajib diganti':changed?'Menggantikan '+C[old].name+' · penalti +1':r.fallback.includes(i)?'Tanpa pengganti · penalti +1':C[i].sphere+' · '+C[i].threat_cost+' ancaman'}</small></div>${icon('swap')}</button>`
 }).join('')}
 <p class="subtle">${isAngmarFreeSwap(c,r.sc)?'<b>Aturan Resmi Kampanye:</b> Di jeda bab ini kamu boleh mengganti pahlawan secara bebas tanpa penalti ancaman!'+(r.sc===12?' Hero <b>Amarthiúl</b> kini juga terbuka untuk dipilih!':''):'Ganti semua yang gugur. Satu pahlawan lain boleh diganti secara sukarela. Setiap penggantian menambah 1 ancaman awal hingga kampanye berakhir.'}</p>
 ${c.prison!=null&&r.sc===2?`<div class="hint">Tawanan · ${C[c.prison].name}${c.tied?' (undian)':''}. ${ids.includes(c.prison)?'Perlengkapannya tertutup sampai ia dibebaskan.':'Ia tidak ikut. Permainan akan mengundi tawanan dari tim baru.'}</div>`:''}
 </section>
 <section class="deckPane"><div class="countRow"><h3>Dek · ${r.list.length} kartu${c.support&&c.include!==false?' (+1 Mendor’s Support)':''}${c.boons?.includes(187)?' (+1 Ranger Sense)':''}</h3>${btn('jr-list','Lihat isi '+icon('next'),'textAction')}</div>
 <p class="subtle">${missing?'Lengkapi rombongan sebelum menyunting dek.':valid.message+' · '+attr(r.name)}</p>
 ${valid?.outside.length?`<p class="dbWarn">${valid.outside.length} jenis kartu di luar bidang tim ini. Periksa sumber bekalnya.</p>`:''}
 <div class="restTools"><button data-act="jr-edit" class="dbGold" ${missing?'disabled':''}>${icon('cards')}Edit dek</button><button class="quiet" data-act="jr-auto" ${missing?'disabled':''}>Susun otomatis</button></div>
 ${campaignResolutionText(last)}
 <div class="cap">Bantuan dan beban</div>
 ${c.support?btn('jr-support',c.include===false?'Sertakan bonus Mendor’s Support (+1 kartu ekstra)':'Lepas bonus Mendor’s Support dari dek','textAction'):''}
 ${r.sc>=3&&c.support&&c.include!==false&&!c.reward&&!c.legacy?'<p class="subtle">Catatan: Mendor tidak bertahan di Dol Guldur, jadi Mendor’s Support bisa dilepas dari dek jika diinginkan.</p>':''}
 ${poolText(c)}
 </section></div>
 <div class="journeyGo"><div><b>${missing?'Pilih pengganti dahulu':'Ancaman awal '+squadThreat(ids)+' + '+pen+' = '+(squadThreat(ids)+pen)}</b><small>${r.easy?'Mudah (+1 bekal awal per hero)':'Standar'} · Ancaman, luka, dan bekal diatur ulang sesuai aturan resmi kampanye.${r.sc<2?' Mendor ikut masuk — jika ia meninggalkan permainan, kampanye kalah.':r.sc===3?' Persiapan The Oath: pilih 1 Adaptation Boon permanen & kocok Stalking Goblin ke dek pertemuan.':r.sc===4?' Persiapan Nibin-dûm: No Time to Waste! masuk tangan awal & Shiny Distraction ke dek pertemuan. Ancaman < 40 memberi Ranger Sense!':''}</small></div>
 <button class="primary" data-act="jr-go" ${!valid?.ready?'disabled':''}>Mulai bab ${r.sc-start+1}${icon('next')}</button></div>`}
 </div>`;
 window.scrollTo(0,0)
}
function restChoice(j){
 let r=rest,opts=eligible(r,j),old=r.base[j];
 popup('Pilih pengganti',`<p>${C[old].name} · ${r.camp.fallen.includes(old)?'Gugur dan tidak bisa dipilih lagi.':'Pilih satu pengganti sukarela. Memilih kembali pahlawan awal membatalkan pertukaran.'}</p>
 ${opts.map(i=>btn('jr-pick-'+j+'-'+i,`<div><b>${C[i].name}</b> · ${C[i].sphere}${packTag(i)}<br><small>${heroRole(i)}</small></div><span>${i===old?'Batalkan':icon('eye')+' '+C[i].threat_cost}</span>`,'choice')).join('')}${btn('close','Kembali','secondary')}`)
}
function openRestEditor(x){
 editRest=true;dbBegin(x||{list:[...rest.list],name:rest.name});saveRestDraft()
}
function saveRestDraft(){
 if(!editRest||!ed)return;
 restDraft={list:[...ed.list],name:ed.name};save()
}
function journalAction(a){
 try{
 if(a==='archive')return archives();
 if(a.startsWith('export-')){let f=campaignCopies().find(x=>x.cfg.camp.id===a.slice(7));if(f)return exportStory(f);return}
 if(a==='backup')return exportStory({cfg,hist,rest,editor:editRest?restDraft:null});
 if(a==='support'&&rest?.camp.support){rest.camp.include=rest.camp.include===false;return showRest()}
 if(a.startsWith('load-')){let f=campaignCopies().find(x=>x.cfg.camp.id===a.slice(5));if(f)resumeStory(f);return}
 if(a==='book')return openJournal();
 if(a==='save'){save();return popup(saved?'Kampanye tersimpan':'Penyimpanan gagal',`<p>${saved?'Buka Kampanye saya untuk melanjutkan dari sini. Ekspor jika ingin berpindah browser atau memakai versi offline.':'Periksa izin dan ruang penyimpanan browser. Biarkan tab ini terbuka.'}</p>${btn('jr-backup','Ekspor kampanye (.json)','choice')+btn('close','Kembali','primary')}`)}
 if(a==='home'){save();rest=null;editRest=false;cfg=null;P=null;it=null;hist=[];document.body.classList.remove('camping');configPage();return}
 if(a==='next'){rest=conclude();rest.camp.history=[...(cfg.camp.history||[]),encodeChapter(cfg,hist)];return showRest()}
 if(a==='extend5'){
  if(!rest&&S?.end?.win&&S.sc===2&&cfg?.camp){rest=conclude();rest.camp.history=[...(cfg.camp.history||[]),encodeChapter(cfg,hist)]}
  if(rest&&rest.sc===3){extendCampaignTo5(rest);return showRest()}
  return
 }
 if(a==='beginLegacy'||a==='beginNormal'){modal.close();return beginCampaign(a==='beginLegacy',buildState.legacyFrom,a==='beginLegacy'&&!!buildState.rangerLegacy)}
 if(!rest||rest.camp?.completed||rest.sc>campLastSc(rest.camp))return;
 if(a.startsWith('seat-'))return restChoice(+a.split('-')[1]);
 if(a.startsWith('pick-')){let [,j,i]=a.split('-');chooseMember(rest,+j,+i);return showRest()}
 if(a==='list')return showList(rest.camp.support&&rest.camp.include!==false?[...rest.list,132]:rest.list,rest.ids.filter(i=>i!==null));
 if(rest.ids.includes(null))return;
 if(a==='edit')return openRestEditor();
 if(a==='auto')return popup('Susun ulang dek?',`<p>Ganti susunan bab ini dengan dek otomatis yang sesuai dengan ketiga pahlawan. Dek di pustaka tetap aman.</p>${btn('jr-fill','Susun otomatis','primary')+btn('close','Batal','choice')}`);
 if(a==='fill'){rest.list=buildDeck(rest.ids,rest.sc);rest.name='Otomatis · '+scenarios[rest.sc];return showRest()}
 if(a==='go'){const next=nextConfig(rest,seed());start(next)}
 }catch(e){popup('Periksa kampanye','<p>'+attr(e.message)+'</p>'+btn('close','Tutup','choice'))}
}
function beginCampaign(legacy=false,legacyFrom=null,rangerLegacy=false){
 let b=buildState,ids=[...b.ids],mode=b.campMode||'core',startSc=mode==='fellowship6'?14:mode==='angmar9'?5:mode==='mini'?3:0;
 if(mode==='angmar9'&&ids.includes(302))return popup('Hero Amarthiúl belum tersedia',`<p>Dalam <b>Kampanye Angmar Awakened</b>, <b>Amarthiúl</b> hadir sebagai Sekutu Objektif di Bab 1–7 sehingga tidak bisa dipilih sebagai Hero awal. Ia baru terbuka sebagai Hero mulai Bab 8 (<i>The Battle of Carn Dûm</i>). Ganti Amarthiúl dulu di langkah Pahlawan ya.</p>${btn('step0','Kembali ke Pahlawan','primary')+btn('close','Tutup','choice')}`);
 start(setupRoster({party:ids,build:b.style,...(b.style==='custom'?{list:[...currentDeck()],customName:b.custom.name}:{}),sc:startSc,easy:b.easy,detail:b.detail,seed:seed(),camp:{...freshCamp(ids,chronicleId(),legacy,mode,rangerLegacy),legacyFrom},attempt:1}))
}
function beginJourney(){
 let files=campaignCopies();
 let unlockedMendor=files.find(f=>(f.rest?.camp?.reward||f.reward)&&!files.some(y=>y.cfg.camp.legacyFrom===f.cfg.camp.id));
 let unlockedRanger=files.find(f=>(f.rest?.camp?.rangerReward||f.rangerReward)&&!files.some(y=>y.cfg.camp.legacyFrom===f.cfg.camp.id));
 let unlocked=unlockedMendor||unlockedRanger;
 buildState.legacyFrom=unlocked?.cfg.camp.id;
 buildState.rangerLegacy=!!unlockedRanger;
 if(!unlocked)return beginCampaign();
 let gifts=[unlockedMendor?'<b>Mendor & Mendor’s Support</b>':'',unlockedRanger?'<b>Ranger Sense</b>':''].filter(Boolean).join(' serta ');
 popup('Hadiah kampanye sebelumnya',`<p>Hadiah dari kampanye sebelumnya tersedia: ${gifts}. Kamu boleh menyertakannya sejak bab pertama. Kesempatan ini berlaku untuk kampanye berikutnya saja dan tidak mengurangi batas kartu dek biasa.</p>`+btn('jr-beginLegacy','Sertakan bantuan','primary')+btn('jr-beginNormal','Mulai tanpa bantuan','choice'))
}

function play(k){
 if(!P?.opts[k])return;
 resolveWithScenes(()=>{hist.push(k);S.fx=[];let r=it.next(k);P=r.value;save();paint()})
}
function start(config,history=[],bookmark=null){forgetScenes();duoPlaying=false;try{localStorage.removeItem('lotr08-active')}catch{}rest=null;editRest=false;restDraft=null;document.body.classList.remove('camping','editing');
 dismissSetup();cfg={...config,explain:true};hist=history;it=game(cfg);P=it.next().value;
 P=replayChoices(it,P,hist);
 checkRestoredGame(bookmark);
 save();paint(!history.length)
}
function popup(title,content,cls=''){
 hideTip();modal.className=cls;modal.innerHTML=`<div class="modalhead"><h2>${title}</h2>${util('close','close','Tutup')}</div><div class="body">${content}</div>`;
 modal.setAttribute('aria-labelledby','dialogTitle9');modal.querySelector('h2')?.setAttribute('id','dialogTitle9');
 if(!modal.open)modal.showModal();
 if(cls==='resultDialog9'&&modal.querySelector('h2')?.focus){
  let heading=modal.querySelector('h2');heading.tabIndex=-1;heading.focus({preventScroll:true})
 }else modal.querySelector('.modalhead button')?.focus?.({preventScroll:true});
 modal.scrollTop=0
}
function optionsPage(){
 popup(P.title,'<p>'+plain(P.desc)+'</p>'+P.opts.map((o,i)=>btn('o'+i,`<span>${o.label}</span><small>${o.sub||''}</small>${icon('next')}`,'choice'+(o.sub?.includes('PERINGATAN')?' dangerChoice':''))).join(''))
}
function combo(c){
 if(c.i===55&&heroes().some(h=>trait(h,'Dwarf')))return 'Dwarf mendapat +2 serangan. Pilih '+heroes().filter(h=>trait(h,'Dwarf')).map(h=>h.name).join(' atau ')+'.';
 if(c.i===54&&heroes().some(by(3)))return 'Tambahan nyawa memberi Gimli ruang untuk menerima luka dan meningkatkan serangannya.';
 if(c.i===53&&heroes().some(by(4)))return 'Legolas bisa memberi 3 kemajuan jika serangannya membunuh musuh dengan pedang ini.';
 if(c.i===71)return 'Setelah ikut misi atau bertahan, pahlawan bisa siap lagi untuk menyerang.';
 if(c.i===13)return 'Sisakan Faramir saat memilih peserta. Gunakan kemampuannya setelah kartu pertemuan terbuka untuk menambah tekad seluruh tim.';
 if(c.i===24&&handAllies().length)return 'Sneak Attack bisa memanggil '+handAllies().map(x=>x.name).join(', ')+' sampai akhir fase.';
 if(c.i===72&&S.hand.some(by(24)))return 'Gunakan Sneak Attack untuk memanggil Gandalf dengan 1 bekal dan mengembalikannya pada akhir fase.';
 if([0,1].includes(c.i)&&S.team.some(by(0))&&S.team.some(by(1)))return 'Kirim Théodred dan Aragorn bersama. Berikan bekal Théodred kepada Aragorn agar ia bisa siap lagi.';
 if(c.i===20&&S.team.some(by(0)))return 'Aragorn juga akan mendapat ikon Spirit.';
 if(c.i===19)return 'Gunakan kemampuan kartu ini tiap ronde. Pemakainya juga mendapat bonus pertahanan dari For Gondor!';
 if(c.i===15&&locations().length)return 'Bisa langsung menambah kemajuan di '+locations()[0].name+'.';
 if(c.i===90)return 'Siapkan peserta misi yang sudah lelah agar dapat bertarung.';
 if(c.i===2)return 'Glóin harus selamat dari serangan untuk memakai bekal tambahan.';
 return ''
}
function details(c,full=false){
 let desc=plain(c.effect_summary),m=combo(c),pieces=[];
 if(c.cost!=null)pieces.push('Biaya '+c.cost);if(c.threat_cost)pieces.push('Ancaman awal '+c.threat_cost);
 if(c.engagement_cost!=null)pieces.push('Mendekat mulai '+c.engagement_cost);if(c.hit_points)pieces.push(life(c)+' / '+hp(c)+' nyawa');
 if(c.type==='Hero')pieces.push(c.r+' bekal');if(c.victory_points)pieces.push(c.victory_points+' poin kemenangan');
 return `<div class="details ${colour(c)}"><small>${label(c)} · ${c.sphere||c.encounter_set||'Kampanye'}${c.unique?' · Unik':''}</small>
 ${full?'':'<h3>'+c.name+'</h3>'}${stats(c)}<div class="facts">${pieces.join(' · ')}</div><p>${desc}</p>
 ${c.shadow_summary?'<p><b>Efek bila jadi bayangan</b> · ' +plain(c.shadow_summary)+'</p>':''}
 ${m?'<div class="hint">'+icon('bolt')+m+'</div>':''}
 ${explainStats(c)}${full?sourceText(c.i):''}${c.guard?'<p>Dijaga oleh '+c.guard.name+'</p>':''}${c.a.map(a=>'<p><b>'+a.name+'</b> · ' +plain(a.effect_summary)+'</p>'+(full?sourceText(a.i):'')).join('')}
 ${full?'<small>'+c.traits.join(' · ')+'</small>':''}</div>`
}
function detailPage(c){
 let k=optionFor(c),hand=S.hand.includes(c),actions='';
 if(k>=0)actions=btn('o'+k,(P.mode==='window'?(hand?'Mainkan · '+c.cost+' bekal':'Gunakan kemampuan'):'Pilih kartu')+icon('next'),'primary');
 else if(hand&&P?.mode==='window')actions='<p>'+reason(c)+'</p>';
 if(P?.ab)for(let a of c.a)if(P.ab.includes(a))actions+=btn('o'+optionFor(a),'Gunakan '+a.name,'primary');
 popup(c.name,inspect(c,details(c,true)+actions),"inspect8")
}
function hideTip(){clearTimeout(delay);tip.hidden=true}
function hover(el,x,y){
 hideTip();if(!el||modal.open)return;
 let c=cache.get(+el.dataset.u);if(!c)return;
 $$('.linked').forEach(t=>t.classList.remove('linked'));
 let related=optionFor(c)>=0&&P.mode==='target'?[]:c.i===55?heroes().filter(h=>trait(h,'Dwarf')):c.i===53?heroes().filter(by(4)):c.i===54?heroes().filter(by(3)):c.i===20?heroes().filter(by(0)):c.i===24?handAllies():c.i===72?S.hand.filter(by(24)):c.i===15?locations():[0,1].includes(c.i)?S.team.filter(k=>[0,1].includes(k.i)&&k!==c):S.hand.includes(c)?targets(c)||[]:[];
 related.forEach(h=>$('[data-u="'+h.u+'"]')?.classList.add('linked'));
 delay=setTimeout(()=>{
 if(!el.isConnected||modal.open)return;
 tip.innerHTML=details(c)+(S.hand.includes(c)&&P?.mode==='window'&&reason(c)?'<div class="warn">'+reason(c)+'</div>':'');tip.hidden=false;
 let b=el.getBoundingClientRect(),w=tip.offsetWidth||300,h=tip.offsetHeight||200;
 let left=b.right+w+15<innerWidth?b.right+12:b.left-w-12;
 if(left<8)left=Math.min(innerWidth-w-8,Math.max(8,b.left+b.width/2-w/2));
 let top=b.y>innerHeight*0.58?Math.max(8,b.top-h-10):Math.max(8,Math.min(b.y,innerHeight-h-12));
 tip.style.left=Math.max(8,Math.min(left,innerWidth-w-8))+'px';
 tip.style.top=top+'px'
 },240)
}


const steps=[
 'Setiap pahlawan mendapat 1 bekal. Tarik 1 kartu. Keduanya otomatis, termasuk pada ronde pertama.',
 'Turunkan sekutu dan perlengkapan dengan bekal dari pahlawan yang bidangnya cocok. Biaya di kiri atas. Gandalf netral sehingga semua pahlawan bisa membayar.',
 'Kirim peserta. Mereka menjadi lelah. Setelah kartu pertemuan dibuka, kelebihan tekad menjadi kemajuan dan kekurangannya menaikkan ancaman. Lokasi aktif menyerap kemajuan lebih dulu.',
 'Pilih satu lokasi bila belum ada lokasi aktif. Lokasi yang dikunjungi tidak lagi menambah ancaman area. Periksa ongkos perjalanannya.',
 'Kamu boleh menarik satu musuh. Kemudian musuh dengan ambang setara atau di bawah ancamanmu akan mendekat, mulai dari yang tertinggi.',
 'Setiap musuh terlibat mendapat kartu bayangan. Pilih pembela sebelum efeknya terbuka. Tanpa pembela, satu pahlawan menanggung seluruh luka tanpa pengurangan. Lalu gabungkan penyerang untuk melawan tiap musuh sekali.',
 'Siapkan kembali kartu dan naikkan ancaman 1. Luka dan sisa bekal bertahan. Gandalf pergi pada akhir ronde.'
];
function guide(){
 popup('Panduan solo',`<p>Selesaikan tiga tahap sebelum ancaman mencapai 50 atau semua pahlawan gugur. Klik panel misi untuk syarat tahap ini.</p>
 <div class="hint">Pendar hijau kebiruan menandai pilihan sah. Pendar emas menandai kartu terkait atau pilihanmu. Klik kartu untuk detail, atau klik kanan saat sedang memilih sasaran.</div>
 <div class="legend">${['star','sword','shield','heart','eye','coin'].map((i,j)=>`<span class="${i}">${icon(i)} ${['Tekad','Serang','Pertahanan','Sisa nyawa','Ancaman','Bekal'][j]}</span>`).join('')}</div>
 <p>Angka kiri atas pada pahlawan adalah bekalnya. Pada kartu tangan, angka itu biaya. Pada musuh, itu ambang pertemuan. Kartu lelah tidak dapat dikirim atau dipakai bertarung sampai siap lagi.</p>
 <h3>Tujuh fase ronde</h3>${steps.map((t,i)=>`<p><b>${i+1}. ${phases[i]}</b> &nbsp;${t}</p>`).join('')}
 <h3>Langkah pertama</h3><p>Di sesi latihan, mainkan Steward of Gondor pada Aragorn. Klik Aragorn untuk memakai kemampuan itu dan menambah 2 bekal. Simpan Sneak Attack untuk memanggil Gandalf saat perlu. Coba kirim Aragorn dan Théodred bersama.</p>
 <p>Aksi tersedia lewat kartu berpendar dan tombol Kemampuan. Respons muncul saat terpicu. Beberapa manfaat langsung, seperti bekal Glóin dan kemajuan Legolas, diterapkan otomatis. Urungkan mengembalikan pilihan terakhir, termasuk kartu yang sudah terbuka.</p>
 <p>Permainan solo berdasarkan panduan dan ringkasan kartu yang kamu berikan. Beberapa kesempatan aksi antarlangkah digabung. Kampanye menyimpan progres setiap selesai memilih. Ganti pahlawan gugur dan sunting dek di antara bab. Setiap penggantian, termasuk satu pertukaran sukarela per jeda, menambah 1 ancaman awal untuk sisa kampanye.</p>`)
}
function activeList(){
 let l=[...listFor(cfg)];
 if(cfg.camp?.support&&cfg.camp.include!==false)l.push(132);
 if(cfg.camp?.boons?.includes(187))l.push(187);
 return l
}
function menu(){
 popup('Menu permainan',`<div class="cap">${cfg.camp?'Kampanye':'Solo'} · ${S.easy?'Mudah':'Standar'}</div><h3>${scenarios[S.sc]}</h3><p>${deckTitle(cfg)} · Ronde ${S.round} · ${phases[S.phase]}</p>
 ${(cfg.camp?btn('jr-book','Jurnal kampanye','choice')+btn('jr-save','Simpan kampanye','choice'):'')+hubControls()+btn('co-home','Kooperatif · 2–4 pemain','choice')+btn('jr-archive','Kampanye saya','choice')+btn('new','Permainan baru'+icon('next'),'primary')+btn('decklist','Susunan dek · '+activeList().length+' kartu','choice')+btn('db-session','Edit salinan dek untuk permainan baru','choice')+btn('retry','Ulangi skenario','choice')+btn('library','Koleksi kartu · '+libraryCards().length,'choice')+btn('guide','Panduan bermain','choice')+btn('traceAll','Jejak efek','choice')+btn('log','Riwayat permainan','choice')+btn('sound',sound?'Matikan suara':'Aktifkan suara','choice')}
 <small>${saved?'Pilihan tersimpan otomatis di peramban ini.':'Penyimpanan peramban tidak tersedia. Biarkan tab tetap terbuka.'}</small>`)
}
const seed=()=>Math.floor(Math.random()*4294967296),training={lesson:true,sc:0,d:0,easy:true,seed:816};

function endPage(){
 let w=S.end.win,chapScore=score(),campTotal=w&&cfg.camp?sum(cfg.camp.log,x=>x.points)+chapScore:null,lastSc=campLastSc(cfg.camp);
 popup(w?'Menang · Misi berhasil':'Kalah · Permainan berakhir',`<div class="verdict9 ${w?'won9':''}">${icon(w?'star':'shield')}<div><h3>${scenarios[S.sc]}</h3><p>${attr(S.end.msg)}</p></div></div>${cfg.camp&&!w?'<p>Ulangi bab ini tanpa penalti tambahan dan tanpa batas ulangan. Pahlawan yang gugur dalam percobaan ini boleh digunakan lagi.</p>':''}
 <p>Ronde ${S.round} · Ancaman ${S.threat} · Poin kemenangan ${victory()}</p>
 ${w?`<h3>Skor bab ${chapScore}${campTotal!=null?' · Total kampanye '+campTotal:''}</h3><p>Rumus: Ancaman + biaya pahlawan gugur + luka pahlawan + 10 per ronde selesai − poin kemenangan. Skor lebih rendah lebih baik.</p>`:''}
 ${w&&cfg.camp?btn('jr-next',S.sc>=lastSc?'Lihat akhir kampanye':'Siapkan bab berikutnya','primary')+(S.sc===2&&lastSc===2&&mec102Active()?btn('jr-extend5',icon('flag')+'Lanjutkan ke The Dark of Mirkwood (Bab 4–5)','dbGold'):''):btn(cfg.lesson?'redoLesson':'retry',cfg.lesson?'Ulangi latihan':cfg.camp?'Ulangi bab ini':'Main lagi','primary')}
 ${btn('new','Permainan baru','choice')+btn('traceAll','Mengapa hasilnya begitu?','choice')+btn('log','Lihat riwayat','choice')+btn('undo','Urungkan langkah terakhir','choice')+btn('v8-home','Menu utama','choice')}`,'resultDialog9')
}
function listPage(title,list,info=''){
 popup(title,info+'<div>'+(!list.length?'<p>Belum ada kartu.</p>':list.map(c=>`<details><summary>${c.name}</summary>${details(c,true)}</details>`).join(''))+'</div>')
}


function action(a){if(a==='replay-scene')return replayScene();if(a.startsWith("v8-"))return hubAction(a.slice(3));if(a.startsWith('co-'))return duoAction(a.slice(3));if(duoPlaying&&a!=='close')return;if(a.startsWith('jr-'))return journalAction(a.slice(3));
 if(a==='trace')return S.traces.length?showEffects():whyHelp();
 if(a==='traceMode0')return showEffects();
 if(a==='traceMode1'||a==='traceAll')return showEffects(true);
 if(a==='whyHelp')return whyHelp();
 if(a.startsWith('db-'))return dbAction(a.slice(3));
 if(selecting&&a!=='close'){setupAction(a);return}
 if(/^o\d+$/.test(a))return play(+a.slice(1));
 if(/^c\d+$/.test(a)){
 let c=cache.get(+a.slice(1));if(!c)return;let k=optionFor(c);
 if(k>=0&&['target','select'].includes(P.mode))return play(k);
 return detailPage(c)
 }
 if(/^(left|right)/.test(a)){let rail=$('#'+a.replace(/^(left|right)/,''));rail.scrollBy({left:(a.startsWith('left')?-1:1)*rail.clientWidth*.75,behavior:prefs.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});return}

 switch(a){
 case 'close':modal.close();break;
 case 'advise':advise();break;case 'end':endPage();break;case 'guide':guide();break;
 case 'options':optionsPage();break;
 case 'abilities':popup('Kemampuan',P.ab.map(c=>{const hint=[6,13].includes(c.i)&&S.phase!==2?'<small>Efek tekad · berguna di Fase Misi</small>':'';return btn('c'+storeCard(c),`<span>${c.name}</span>${hint}${icon('next')}`,'choice')}).join(''));break;
 case 'sound':sound=!sound;prefs.sound=sound;applyPrefs();save();ding();if(modal.open)menu();else paint(false);break;
 case 'undo':if(hist.length)start(cfg,hist.slice(0,-1));break;
 case 'log':popup('Riwayat permainan',(S.end?btn('end','Kembali ke hasil permainan','primary'):'')+btn('traceAll','Lihat jejak efek dan perubahan angka','choice')+S.log.slice().reverse().map(l=>`<div class="entry"><small>${l.r} · ${phases[l.p]}</small>${l.msg}</div>`).join(''));break;
 case 'menu':menu();break;
 case 'new':configPage();break;
 case 'training':start(training);break;
 case 'retry':popup('Ulangi skenario',`<p>Sesi ini akan dimulai ulang dengan kocokan kartu baru.${cfg.camp?' Mengulang bab dalam kampanye tidak menambah penalti dan tidak ada batas ulangan; progres bab sebelumnya tetap tersimpan.':''}</p>`+btn('again','Ulangi sekarang','primary')+btn('close','Batal','choice'));break;
 case 'again':if(cfg.lesson)return start(training);start({...cfg,attempt:(cfg.attempt||1)+1,seed:seed()});break;

 case 'library':listPage('Koleksi kartu',libraryCards());break;
 case 'decklist':showList(activeList(),heroSet(cfg));break;
 case 'deck':listPage('Buangan pemain',[...S.dead,...S.bin.slice().reverse()],'<p>'+S.deck.length+' kartu tersisa · '+S.iron.length+' Iron Shackles</p>');break;
 case 'enc':listPage('Buangan pertemuan',S.ed.slice().reverse(),'<p>'+S.enc.length+' kartu tersisa · '+victory()+' poin kemenangan</p>');break;
 case 'recent':{
 let a=S.log.filter(l=>l.p===S.phase&&l.r===S.round&&(l.msg.startsWith('Terungkap')||l.msg.startsWith('Bayangan')));popup('Kartu terungkap',a.map(l=>{let sum=l.msg.startsWith('Terungkap')?C.find(c=>c.name===l.msg.split(' · ')[1])?.effect_summary||'':'';return '<p><b>'+attr(l.msg)+'</b></p>'+(sum?'<p class="subtle">'+attr(plain(sum))+'</p>':'')}).join(''));break}
 case 'quest':{let rid=campRuleId(S.sc);popup(scenarios[S.sc],`<div class="cap">Tahap ${roman()} / ${totalStages()}</div><h3>${C[S.q].name}</h3><p>${plain(C[S.q].effect_summary)}</p>${sourceText(S.q)}
 <p>Kemajuan ${S.progress} / ${S.q===144?'Jelajahi Cracked Pillar':goal()} · ${S.loc?'Lokasi aktif '+S.loc.name:'Belum ada lokasi aktif'}</p>
 ${S.sc===2?'<p>Objektif '+held()+'/3 · '+(S.prison?'Tawanan '+S.prison.name:'Tawanan bebas')+'</p>':''}
 ${S.campaign&&C[rid]?'<h3>Kampanye</h3><p>'+C[rid].effect_summary+'</p>'+(C[rid].notes?'<p>'+C[rid].notes+'</p>':'')+sourceText(rid):''}`+btn('guide','Buka panduan','choice'));break}
 case 'threat':popup('Ancaman '+S.threat+' / 50','<p>Kamu kalah saat ancaman mencapai 50. Ancaman naik 1 setiap pemulihan, juga saat tekadmu kurang pada fase misi.</p><p>Musuh di area ancaman yang ambang pertemuannya sampai dengan '+S.threat+' biasanya akan mendekat otomatis. Angka mata di atas meja hanya menghitung ancaman yang melawan tekad saat misi.</p>');break
 }
}
document.addEventListener('click',ev=>{let b=ev.target.closest('[data-act]');if(b)action(b.dataset.act);else if(ev.target===modal){let r=modal.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)modal.close()}});
document.addEventListener('contextmenu',ev=>{let b=ev.target.closest('.card');if(b){ev.preventDefault();(duoPlaying?coRead:detailPage)(cache.get(+b.dataset.u))}});
app.addEventListener('pointerover',ev=>{if(duoPlaying||ev.pointerType==='touch')return;let el=ev.target.closest('.card');if(el&&!el.contains(ev.relatedTarget))hover(el)});
app.addEventListener('pointerout',ev=>{let el=ev.target.closest('.card');if(el&&!el.contains(ev.relatedTarget)){hideTip();$$('.linked').forEach(t=>t.classList.remove('linked'))}});
app.addEventListener('wheel',ev=>{let el=ev.target.closest('.rail');if(el&&el.scrollWidth>el.clientWidth&&ev.deltaY){ev.preventDefault();el.scrollLeft+=ev.deltaY}},{passive:false});
document.addEventListener('keydown',ev=>{if(!duoPlaying&&!selecting&&!modal.open&&!ev.target.closest?.('input,textarea,select,[contenteditable]')&&ev.ctrlKey&&ev.key==='z'){ev.preventDefault();action('undo')}});
landscape($('#world'));let mini=document.createElement('canvas');landscape(mini,true);document.documentElement.style.setProperty('--scene','url('+mini.toDataURL('image/png')+')');

const moves=[0,4,0,0,1,0,1,1,2,0,0,0,0,0,0,1,2,0,0,0,1,2,0,0];
moves.splice(18,0,0);
const teaching=[
 ['Simpan tangan awal','Kita akan menuntaskan satu ronde Mirkwood. Simpan keenam kartu. Mode Mudah memberi tiap hero 1 bekal awal.','Mulai bermain'],
 ['Tambah tekad Aragorn','Fase Bekal otomatis menambah 1 bekal per hero dan menarik For Gondor! Sekarang ada 6 bekal. Klik batu yang berpendar emas.',"Celebrían’s Stone"],
 ['Pilih pemakai','Klik Aragorn. Batu ini menambah 2 tekad dan memberinya ikon Spirit untuk membayar kartu Spirit.','Aragorn'],
 ['Bayar 2 bekal','Pakai 2 bekal Glóin. Karena ketiga hero punya ikon Leadership, semuanya boleh membayar kartu ini.','Bayar otomatis'],
 ['Rekrut sekutu','Aragorn sekarang punya 4 tekad. Klik Faramir di tangan. Sisa 4 bekal cukup untuk merekrutnya.','Faramir'],
 ['Siap berangkat','Bekal habis, tetapi kemampuan kartu di meja masih bisa dipakai. Masuk ke fase Misi sebelum mengaktifkan Faramir.','Lanjut ke misi'],
 ['Gunakan Faramir','Klik Faramir di meja. Ia akan lelah untuk memberi semua karakter +1 tekad sampai fase ini berakhir.','Gunakan Faramir'],
 ['Peserta pertama','Klik Aragorn. Tekadnya 5 dari nilai dasar 2, bonus batu 2 dan bonus Faramir 1.','Aragorn'],
 ['Peserta kedua','Klik Théodred untuk menambah 2 tekad. Sisakan Glóin agar bisa bertahan dari serangan.','Théodred'],
 ['Kirim dua hero','Total 7 tekad melawan 3 ancaman di meja. Setelah berangkat, peserta lelah dan satu kartu pertemuan akan dibuka.','Kirim ke misi'],
 ['Bekal dari Théodred','Théodred ikut misi sehingga boleh memberi 1 bekal ke hero peserta. Pilih Aragorn untuk mengaktifkan responsnya.','Aragorn'],
 ['Aragorn siap lagi','Bayar 1 bekal tadi. Aragorn tetap menyumbang tekad dan bisa menyerang nanti.','Siapkan Aragorn'],
 ['Maju 2 langkah','Forest Gate menambah 2 ancaman. Hasil misi menjadi 7 − 5 = 2. Tanpa lokasi aktif, keduanya langsung masuk ke misi.','Selesaikan misi'],
 ['Pilih lokasi','Misi sudah 2/8. Klik Old Forest Road. Ancaman lokasi ini keluar dari area, tetapi 3 kemajuan berikutnya harus menyelesaikannya.','Old Forest Road'],
 ['Manfaat perjalanan','Old Forest Road bisa menyiapkan satu karakter yang lelah. Pilih Théodred agar ia dapat menyerang bersama Aragorn.','Théodred'],
 ['Biarkan musuh datang','Lewati pilihan sukarela. Ancamanmu 29 sudah mencapai ambang Forest Spider 25, jadi ia tetap mendekat.','Lewati'],
 ['Pilih pembela','Forest Spider mendapat +1 serangan saat mendekat. Pilih Glóin. Pertahanannya 1 dan jika selamat, ia mendapat 1 bekal per luka.','Glóin'],
 ['Periksa bayangan','Mountains of Mirkwood tidak punya efek bayangan. Serangan 3 dikurangi pertahanan 1 membuat Glóin menerima 2 luka.','Terapkan luka'],
 ['Respons Glóin','Glóin selamat dari 2 luka. Ambil 2 bekal dari responsnya. Saat bermain bebas, kamu juga boleh melewati respons ini.','Ambil 2 bekal'],
 ['Saatnya membalas','Glóin masih punya 2 nyawa dan 2 bekal. Simpan bekal itu. Kita bisa menang tanpa kartu tambahan.','Pilih musuh'],
 ['Tentukan sasaran','Klik Forest Spider. Ia memiliki 4 nyawa dan 1 pertahanan. Kita perlu 5 serangan untuk mengalahkannya.','Forest Spider'],
 ['Penyerang pertama','Pilih Aragorn. Kekuatan serangnya 3. Berkat respons saat misi, ia masih siap bertarung.','Aragorn'],
 ['Gabungkan serangan','Tambahkan Théodred dengan 2 serangan. Satu serangan gabungan hanya dikurangi pertahanan musuh sekali.','Théodred'],
 ['Kalahkan laba-laba','Aragorn 3 + Théodred 2 − pertahanan 1 = 4 luka. Itu tepat sebanyak sisa nyawa Forest Spider.','Serang'],
 ['Ronde pertama selesai','Semua kartu siap kembali. Ancaman naik dari 29 ke 30. Dua luka Glóin dan 2 bekalnya tetap ada. Masuk ke ronde kedua.','Ronde berikut']
];
const freeControls=controls,regularPlay=play,normalAction=action,normalPaint=paint;
const tutorialActive=()=>!S?.end&&cfg?.lesson&&!cfg.unguided&&hist.length<moves.length&&hist.every((v,i)=>moves[i]===v);
function endLesson(){
 popup('Satu ronde selesai',`<div class="cap">Mirkwood &nbsp; ◆ &nbsp; Ronde 2</div><h3>Dua kemajuan, satu musuh kalah</h3><p>Ancamanmu <b>30/50</b>. Misi <b>Flies and Spiders</b> sudah 2/8. Tiga kemajuan berikutnya masuk ke Old Forest Road lebih dulu.</p><p>Glóin masih punya 2 luka. Bekal barunya sudah masuk, jadi ia kini punya 3 bekal. Aragorn dan Théodred masing-masing punya 1. Kartu baru di tanganmu adalah Valiant Sacrifice.</p><div class="hint">Prinsip utamanya adalah membagi tugas. Kirim cukup tekad untuk maju, lalu sisakan pembela dan penyerang. Untuk ronde ini, coba pasang Steward of Gondor.</div>${btn('close','Main sendiri dari ronde 2','primary')+btn('redoLesson','Ulangi latihan','choice')}`)
}
controls=function(){
 if(!tutorialActive())return freeControls();
 let i=hist.length,[title,explain,cta]=teaching[i];
 return `<section class="command lesson" aria-live="polite">${frame}<div class="cap">Latihan ${i+1}/25 &nbsp; ◆ &nbsp; ${i?phases[S.phase]:'Pembukaan'}</div><h2>${title}</h2><p>${explain}</p><div class="cmds">${btn('doLesson',cta+icon('next'),'primary')+btn('quitLesson','Main bebas','secondary')}</div></section>`
};
paint=function(animate=true){
 normalPaint(animate);
 if(!tutorialActive())return;
 let focus=P.opts[moves[hist.length]].c;
 let tile=focus&&app.querySelector('[data-u="'+focus.u+'"]');
 if(tile){
 tile.classList.add('focusGold');let rail=tile.closest('.rail'),a=tile.getBoundingClientRect(),b=rail.getBoundingClientRect();
 if(a.left<b.left+12||a.right>b.right-12)rail.scrollLeft+=a.left+a.width/2-b.left-b.width/2;
 }
 let help=app.querySelector('.coachbtn');if(help)help.innerHTML=icon('book')+' Alur ronde';
};
play=function(k){
 if(!tutorialActive())return regularPlay(k);
 if(k!==moves[hist.length]){popup('Ikuti panduan',`<p>${teaching[hist.length][1]}</p>${btn('close','Kembali ke latihan','primary')+btn('quitLesson','Main bebas','choice')}`);return}
 regularPlay(k);
 if(hist.length===moves.length)endLesson()
};
action=function(a){
 if(a==='keys9')return keyboardGuide();
 if(a==='redoLesson'){start(training);return}
 if(a==='quitLesson'){cfg={...cfg,unguided:true};save();paint(false);return}
 if(tutorialActive()){
 let i=hist.length,k=moves[i],c=P.opts[k].c;
 if(a==='doLesson'||c&&a==='c'+c.u){play(k);return}
 if(a==='advise'){guide();return}
 }
 normalAction(a)
};




let selecting=false,buildState,focusHero=null;
const roles=[
 'Siap lagi setelah ikut misi','Berbagi bekal saat misi','Luka menghasilkan bekal',
 'Makin kuat saat terluka','Maju saat menumpas musuh','Melukai musuh yang muncul',
 'Buang kartu untuk +1 tekad','Membatalkan muslihat','Menyerang dari jauh',
 'Mengintip kartu pertemuan','Memulihkan luka','Menarik dua kartu'
];
const heroRules=C.slice(0,12).map(c=>c.effect_summary);
const sphereMarks=['crown','combat','star','leaf'],heroMarks=['king','horse','anvil','axe','bow','hammer','sunflower','feather','spear','tower','sunblade','compass'];
const expHeroMarks={
 190:'axe',191:'book',192:'anvil',211:'hammer',
 218:'king',219:'sunflower',220:'bow',245:'star',
 246:'shield',247:'horse',248:'spear',266:'tower',267:'bow',
 274:'spear',275:'horse',276:'crown',296:'horse',
 302:'shield',303:'compass',304:'sunblade',305:'axe',
 306:'sunflower',307:'feather',308:'book',309:'leaf',
 578:'gem',579:'shield',580:'compass',581:'sunblade',582:'feather',583:'leaf',584:'star',
 753:'tower',754:'horse',755:'sunblade',756:'king',757:'compass',758:'bow',759:'bow',760:'book'
};
const expHeroRoles={
 190:'Siap: semua Dwarf +1 tekad & +1 serang',
 191:'5+ Dwarf: tarik 1 kartu ekstra tiap ronde',
 192:'Pindah 1 bekal hero lain ke Bifur',
 211:'Mainkan Dwarf dari tangan → −1 ancaman',
 218:'Sekutu Silvan masuk +1 semua stat ronde ini',
 219:'Tarik 1 & −1 ancaman; sekutu baru tak lelah misi',
 220:'Serang musuh di area ancaman tanpa terlibat',
 245:'Bayar sekutu semua bidang & +1 pemulihan luka',
 246:'Bekal ≥ 1: semua sekutu Gondor +1 serang',
 247:'Siap lagi saat karakter meninggalkan meja',
 248:'Dapat 1 bekal saat musuh terlibat denganmu',
 266:'Sentinel · Biaya Weapon/Armor −2',
 267:'+1 serang per musuh di area ancaman',
 274:'+2 serang saat sekutu meninggalkan meja',
 275:'Misi berhasil: mainkan sekutu Tactics −1 biaya',
 276:'Kirim sekutu dari tangan langsung ke misi',
 296:'Bertahan: kembalikan musuh ke area & −2 ancaman',
 302:'≥1 musuh: ikon Tactics · ≥2 musuh: +1 bekal/ronde',
 303:'Terlibat musuh: tak lelah saat ikut misi',
 304:'Musuh terlibat −1 DEF; kalahkan musuh → tarik musuh lain',
 305:'Sentinel · Lelah: tambah pertahanan Dori ke pembela lain',
 306:'Buang 1 kartu tangan → +1 bekal ke hero Noldor/Arwen',
 307:'Tahan musuh: buang Merry atau kurangi ancaman sebesar ancamannya',
 308:'Tarik 3 kartu tambahan tiap ronde; buang semua sisa tangan akhir ronde',
 309:'+2 WP/+2 DEF sesuai trait lokasi/musuh di Victory Display',
 578:'Ring-bearer · Batalkan & kocok kartu pertemuan dengan The One Ring',
 579:'Ring-bearer · Batalkan seluruh luka serangan musuh (+2 ancaman)',
 580:'Hadapi musuh berambang > ancamanmu → siap lagi & +1/+1/+1 ronde ini',
 581:'+1 Serangan per hero Hobbit; tumpas musuh → siapkan rekan penyerang',
 582:'Lelah: naikkan ancaman untuk meniadakan ancaman 1 musuh di area fase ini',
 583:'Musuh +1 ambang per hero Hobbit; hadapi musuh berambang > ancaman → tarik 1',
 584:'Mainkan kartu teratas dek 1×/fase dengan ikon ke-4 bidang bekal!',
 753:'Persiapan +2 bekal; pindah 1 bekal ke hero Gondor lain 1×/ronde',
 754:'Hero bermount: Spirit +1 WP · Tactics +1 ATK · Leadership +1 DEF',
 755:'Bayar 1 bekal saat bertarung → +2 Serang atau +2 Pertahanan',
 756:'Bayar 1 bekal: panggil sekutu sesifat dari 5 teratas dek ke pertempuran',
 757:'Tarik +1 kartu ekstra di fase Bekal, lalu buang 1 di antaranya',
 758:'Ranged · Saat kartu Surge terbuka: siap lagi atau +2 Tekad (2×/fase)',
 759:'Ranged · Lelah: musuh di area −X Ancaman (X=ATK; jika 0, beri 1 luka)',
 760:'Ganti sebagian kartu awal; tangan kosong → tarik 6 kartu (1×/game)'
};
const heroMark=i=>heroMarks[i]||expHeroMarks[i]||sphereMarks[sphereKey(i)]||'king';
const heroRole=i=>roles[i]||expHeroRoles[i]||C[i]?.effect_summary||'';
const heroRule=i=>heroRules[i]||C[i]?.effect_summary||'';
const packTag=i=>C[i]?.pack?`<span class="packPill">${C[i].pack.toUpperCase()}</span>`:'';
const libraryCards=()=>C.flatMap((c,i)=>c.category!=='token'&&packEnabled(c.pack)?[{...c,i,b:{},a:[],r:0,p:0,d:0}]:[]);
Object.assign(paths,{
 king:'M3 6l5 5 4-8 4 8 5-5-2 10H5ZM6 19h12M8 22h8M12 10v3M2 3h.01M22 3h.01',
 horse:'M4 21c1-5 7-6 8-12l-5 5-4-2 6-9 5 1 4-2-1 4c6 4 2 11 5 15l-7-2-5 2M11 6h.1M14 4c6 3 4 8 5 11M4 10l3 2',
 anvil:'M2 7h9V5h11v5c-5 0-7 7-3 9v1H5v-1c4-2 6-7 3-8Q4 11 2 7ZM10 11h7m-5 3v2M14 2h5',
 axe:'M12 3v19M10 3h4v8h-4ZM10 5Q5 5 4 2Q0 8 4 14Q6 10 10 9M14 5Q19 5 20 2Q24 8 20 14Q18 10 14 9M10 20h4',
 bow:'M3 3Q21 2 21 21L3 3ZM2 22 21 3m-6 1 6-1-1 6M2 17v5h5',
 hammer:'M4 5 8 1l12 12-4 4ZM9 10 2 19l3 3 8-9M19 11l3 2-5 6-3-3M7 4l-1 1',
 sunflower:'M12 1 15 8 22 5 18 12 22 19 15 16 12 23 9 16 2 19 6 12 2 5 9 8ZM8 12a4 4 0 1 1 8 0 4 4 0 1 1-8 0',
 feather:'M3 21 17 7M6 18C3 11 12 1 22 2l-2 8-5 1 3 2Q14 19 6 18M10 14V9',
 spear:'M2 22 15 9M12 9l2-5 8-2-2 8-5 2ZM8 11l5 5m-7-3 5 5M5 19l-2-2',
 tower:'M4 2h4v4h3V2h2v4h3V2h4l-2 8H6ZM7 10 5 21h14l-2-11M10 21v-4a2 2 0 0 1 4 0v4M12 10v2',
 sunblade:'M10 13V5l2-4 2 4v8M6 14h12M12 14v8m-2 0h4M3 10l3 1m-1-6 2 2m14 3-3 1m1-6-2 2',
 compass:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M17 7l-3 7-7 3 3-7ZM12 1v4m0 14v4M1 12h4m14 0h4'
});
const sphereKey=i=>decks.indexOf(C[i].sphere);
const domains=ids=>groupIds(ids).map(g=>decks[g]).join(' · ');
const squadThreat=ids=>sum(ids,i=>C[i].threat_cost);
function rawHero(i){return {...C[i],i,b:{},a:[],d:0,r:0,p:0}}
function badge(i){return `<span class="artNo${i} crest ${C[i].sphere} ${typeof painted!=='undefined'&&painted.includes(i)?'':'noPic'}">${icon(heroMark(i))}</span>`}
function configPage(campaign=false){forgetScenes();document.body.classList.remove('dplaying','dlobby');duoEdit=null;rest=null;editRest=false;document.body.classList.remove('camping','editing');
 hideTip();modal.close();selecting=true;
 buildState={step:0,ids:[],sc:campaign?3:0,campMode:campaign?(mec102Active()?'mirkwood5':'core'):null,easy:true,detail:false,style:'auto'};
 document.body.classList.add('settingUp');
 showSetup(true)
}
function dismissSetup(){
 if(!selecting)return;
 selecting=false;document.body.classList.remove('settingUp');modal.close();window.scrollTo(0,0)
}
function caps(n,label){return `<span class="num">${n}</span> ${label}`}
function setupNav(){
 let {step,ids}=buildState;
 return `<div class="setupbar"><div class="brand">${icon('tree')}<div>The Lord of the Rings<small>SOLO &nbsp; • &nbsp; V1.6</small></div></div>
 <div class="trail" aria-label="Tahap persiapan">${['Pahlawan','Skenario','Dek'].map((s,i)=>`<button data-act="step${i}" class="${i===step?'active':i<step?'finished':''}" ${ids.length<3&&i?'disabled':''} ${i===step?'aria-current="step"':''}>${caps(i<step?icon('check'):i+1,s)}</button>`).join('<i></i>')}</div>
 <div class="toptools">${util("v8-home","home8","Menu utama")}${btn("co-home",icon("swap")+"Kooperatif · 2–4 pemain","dbGold coEntry")}${cfg?btn('returnTable',icon('undo')+'Lanjutkan','quiet','Kembali ke permainan yang sedang berlangsung'):btn('trainIntro',icon('book')+'Latihan','quiet','Latihan satu ronde')}${util('setupHelp','info','Cara bermain')}</div></div>`
}
function setupHeading(title,subtitle){
 return `<div class="setupTitle"><h1><i></i>${title}<i></i></h1><p>${subtitle}</p></div>`
}
function heroCard(i){
 let hero=C[i],picked=buildState.ids.includes(i);
 return `<article class="person ${hero.sphere} ${picked?'chosen':''}">
 <button type="button" class="chooseHero" data-act="take${i}" aria-pressed="${picked}" aria-label="${hero.name}">
 ${badge(i)}<div class="heroBody"><div class="heroLine"><h3>${hero.name}${packTag(i)}</h3><span class="costThreat" title="Ancaman awal">${icon('eye')}${hero.threat_cost}</span></div>
 <div class="abilityText">${heroRole(i)}</div>${stats(rawHero(i))}</div>
 ${picked?'<i class="hTick">'+icon('check')+'</i>':''}</button>
 ${btn('bio'+i,icon('info'),'readHero','Detail '+hero.name)}</article>`
}
function heroesPage(){
 const sds=enabledStarterDecks(),presetTotal=trios.length+sds.length,neutralHeroes=allHeroIds().filter(i=>C[i].sphere==='Neutral');
 return setupHeading('Pilih 3 pahlawan','Gabungkan pahlawan dari bidang mana pun. Pada skenario Saga (MEC109), Frodo & The One Ring otomatis mendampingi sebagai pahlawan ke-4!')+
 `<div class="heroGrid">${[0,1,2,3].map(g=>`<section class="guild ${decks[g]}"><div class="guildName">${icon(sphereMarks[g])}${decks[g]}</div>${allHeroIds().filter(i=>C[i].sphere===decks[g]).map(heroCard).join('')}</section>`).join('')}${neutralHeroes.length?`<section class="guild Neutral"><div class="guildName">${icon('star')}Neutral · Istari</div>${neutralHeroes.map(heroCard).join('')}</section>`:''}</div>
 <div class="rosterTools">${btn('recommended',icon('star')+'Rekomendasi pemula','quiet')+btn('presets',icon('cards')+presetTotal+' dek siap pakai','quiet')+btn('db-library',icon('book')+'Dek saya','quiet')+btn('jr-archive',icon('book')+'Kampanye saya','quiet journeyShortcut')+btn('exp-open',icon('pack8')+'Ekspansi','quiet')+btn('legend',icon('info')+'Arti simbol','quiet')}</div>`
}
const sceneBrief=[
 ['Rintis jalur melewati hutan. Bagi tugas antara misi dan pertahanan saat laba-laba mendekat.','Untuk pemula',1,'pine'],
 ['Lawan Hill Troll sebelum berlayar menyusuri sungai. Awasi ancaman agar punya waktu bersiap.','Menengah',4,'mount'],
 ['Satu pahlawan ditawan. Kumpulkan tiga benda, bebaskan tawanan, dan hadapi Nazgûl.','Menantang',7,'tower'],
 ['Bantu kaum Woodmen memburu kawanan Goblin & laba-laba Mirkwood. Temukan Goblin Trail dan tumpas Goblin Troop!','Dark of Mirkwood',3,'combat'],
 ['Masuki gua gelap Nibin-dûm membawa Cave Torch. Hancurkan Cracked Pillar dan taklukkan Goblin Chieftain!','Dark of Mirkwood',5,'gem'],
 ['Bantu penjaga Iârion menumpas penyerbu Orc & side quest Angmar di hutan Chetwood!','Angmar · Bab 1',4,'pine'],
 ['Jelajahi bukit Weather Hills menumpas Orc Deck dan hadapi serangan balik mematikan!','Angmar · Bab 2',6,'mount'],
 ['Masuki benteng hantu Fornost, hadapi pasukan Undead & Thaurdir yang kebal hancur!','Angmar · Bab 3',7,'tower'],
 ['Bertahan melintasi gurun Eriador dengan siklus Siang & Malam (Daybreak / Nightfall) melawan Warg!','Angmar · Bab 4',6,'sun'],
 ['Lolos dari penjara Mount Gram: selamatkan hero & sekutu yang ditawan (Capture) sebelum dikepung!','Angmar · Bab 5',5,'shield'],
 ['Lintasi pegunungan Ettenmoors, temukan lokasi Safe untuk berlindung dari badai & Troll!','Angmar · Bab 6',6,'mount'],
 ['Selidiki 3 Side Quest reruntuhan Rhudaur sebelum Waktu 5 habis, kumpulkan Clue & hadapi Thaurdir!','Angmar · Bab 7',7,'book'],
 ['Pertempuran epik Battle di Carn Dûm! Hadapi Thaurdir dua sisi (Captain/Champion) & raih 15 kemajuan!','Angmar · Bab 8',9,'combat'],
 ['Masuki benteng gelap Daechanar, atasi Reanimated Dead & perisai Sorcery di puncak Angmar!','Angmar · Bab 9',9,'eye'],
 ['Berangkat diam-diam dari Bag End menuju Bucklebury Ferry! Lulus uji Hide X agar luput dari Black Riders!','Saga · Bab 1',4,'pine'],
 ['Hindari mata-mata Bill Ferny di Bree, lalu bertahan hidup dari kepungan The Witch-king & Nazgûl di puncak Weathertop!','Saga · Bab 2',6,'tower'],
 ['Bawa Frodo yang terluka Morgul (Nyawa 15) menyeberangi The Last Bridge & Ford of Bruinen menuju Rivendell!','Saga · Bab 3',7,'mount'],
 ['Hadiri Dewan Elrond, terobos badai salju Caradhras, selamatkan Frodo dari Watcher in the Water & buka Doors of Durin!','Saga · Bab 4',6,'gem'],
 ['Melintasi kegelapan tambang Moria sebelum Doom, Doom, Doom membangunkan The Balrog di jembatan Khazad-dûm!','Saga · Bab 5',8,'combat'],
 ['Arungi Sungai Agung melewati The Argonath, hadapi Uruk-hai (Archery & Toughness) di Amon Hen hingga Frodo’s Choice!','Saga · Bab 6',8,'star']
];
function targetScenario(b=buildState){return b.campMode?(b.campMode==='fellowship6'?14:b.campMode==='angmar9'?5:b.campMode==='mini'?3:0):b.sc}
function scenePage(){
 let {sc,campMode}=buildState,hasMec102=mec102Active(),hasMec108=mec108Active(),hasMec109=mec109Active();
 const cardTile=(i,act)=>{
  const [copy,level,n,s]=sceneBrief[i],sel=!campMode&&sc===i;
  return `<button class="sceneChoice area${i%5} ${sel?'chosen':''}" data-act="${act}" aria-pressed="${sel}">
  <div class="vista"><span>${icon(s)}</span></div><div class="sceneCopy"><div class="cap">${level} &nbsp; · &nbsp; Tingkat ${n}</div><h3>${scenarios[i]}</h3><p>${copy}</p></div>${frame}${sel?'<i class="hTick">'+icon('check')+'</i>':''}</button>`
 };
 return setupHeading('Pilih skenario','Mainkan satu petualangan atau ikuti kampanye berurutan.')+
 `<div class="sceneGrid">${[0,1,2].map(i=>cardTile(i,'scenario'+i)).join('')}</div>
 ${hasMec102?`<div class="expSceneDivider"><span><b>📦 Ekspansi Aktif · The Dark of Mirkwood (MEC102)</b> <small>2 skenario tambahan + 6 Boon & 3 Burden</small></span>${btn('exp-open','Kelola Ekspansi','quiet')}</div>
 <div class="sceneGrid twoCol">${[3,4].map(i=>cardTile(i,'scenarioPack'+i)).join('')}</div>`:''}
 ${hasMec108?`<div class="expSceneDivider"><span><b>📦 Ekspansi Aktif · Angmar Awakened Campaign (MEC108)</b> <small>9 skenario epik + 39 kartu Kampanye/Boon/Burden</small></span>${btn('exp-open','Kelola Ekspansi','quiet')}</div>
 <div class="sceneGrid">${[5,6,7,8,9,10,11,12,13].map(i=>cardTile(i,'scenarioPack'+i)).join('')}</div>`:''}
 ${hasMec109?`<div class="expSceneDivider"><span><b>💍 Ekspansi Saga Aktif · The Fellowship of the Ring (MEC109)</b> <small>6 skenario novel + Frodo Ring-bearer & The One Ring</small></span>${btn('exp-open','Kelola Ekspansi','quiet')}</div>
 <div class="sceneGrid">${[14,15,16,17,18,19].map(i=>cardTile(i,'scenarioPack'+i)).join('')}</div>`:''}
 <div class="campStack">
 <button class="campaignBtn ${campMode==='core'?'chosen':''}" aria-pressed="${campMode==='core'}" data-act="scenario3">${icon('flag')}<span><strong>Kampanye Core · 3 Bab Berurutan</strong>Mirkwood → Anduin → Dol Guldur. Lindungi Mendor, kumpulkan bantuan (boon) & beban (burden), serta edit dek di antara bab.</span>${icon(campMode==='core'?'check':'next')}</button>
 ${hasMec102?`<button class="campaignBtn ${campMode==='mirkwood5'?'chosen':''}" aria-pressed="${campMode==='mirkwood5'}" data-act="scenarioCamp5">${icon('flag')}<span><strong>Kampanye Penuh Mirkwood Paths · 5 Bab (Core + MEC102)</strong>Tempuh 5 bab utuh: Mirkwood → Anduin → Dol Guldur → The Oath → The Caves of Nibin-dûm lengkap dengan Adaptation Boons!</span>${icon(campMode==='mirkwood5'?'check':'next')}</button>
 <button class="campaignBtn ${campMode==='mini'?'chosen':''}" aria-pressed="${campMode==='mini'}" data-act="scenarioMini">${icon('gem')}<span><strong>Mini-Kampanye The Dark of Mirkwood · 2 Bab (MEC102)</strong>Langsung mulai di The Oath → The Caves of Nibin-dûm dengan Adaptation Boons, Stalking Goblin, No Time to Waste!, & Ranger Sense!</span>${icon(campMode==='mini'?'check':'next')}</button>`:''}
 ${hasMec108?`<button class="campaignBtn ${campMode==='angmar9'?'chosen':''}" aria-pressed="${campMode==='angmar9'}" data-act="scenarioAngmar9">${icon('combat')}<span><strong>Kampanye Angmar Awakened · 9 Bab Epik (MEC108)</strong>Chetwood → Weather Hills → Deadmen’s Dike → Eriador → Mount Gram → Ettenmoors → Rhudaur → Carn Dûm → Dread Realm!</span>${icon(campMode==='angmar9'?'check':'next')}</button>`:''}
 ${hasMec109?`<button class="campaignBtn ${campMode==='fellowship6'?'chosen':''}" aria-pressed="${campMode==='fellowship6'}" data-act="scenarioSaga6">${icon('star')}<span><strong>Kampanye Saga The Fellowship of the Ring · 6 Bab (MEC109)</strong>Shire → Weathertop → Ford of Bruinen → Doors of Durin → Khazad-dûm (Moria) → Amon Hen bersama Frodo & The One Ring!</span>${icon(campMode==='fellowship6'?'check':'next')}</button>`:''}
 </div>
 <div class="sceneOption"><strong>Kesulitan</strong>${seg('easyMode',['Mudah','Standar'],buildState.easy?0:1)}<span>${buildState.easy?'Tiap pahlawan mendapat 1 bekal ekstra. Beberapa kartu pertemuan disisihkan.':'Gunakan seluruh dek pertemuan tanpa bekal tambahan.'}</span></div>`
}
function seg(prefix,labels,value){return `<div class="seg">${labels.map((s,i)=>`<button aria-pressed="${i===value}" data-act="${prefix}${i}">${s}</button>`).join('')}</div>`}
function showList(list,ids){
 let rows='';
 for(let type of ['Ally','Attachment','Event','Player Side Quest']){
 let all=list.filter(i=>C[i].type===type);if(!all.length&&type==='Player Side Quest')continue;rows+=`<div class="cap listGroup">${types[type]} · ${all.length}</div>`;
 for(let i of [...new Set(all)].sort((a,b)=>C[a].name.localeCompare(C[b].name))){
 let c=C[i];rows+=`<details><summary><b>${all.filter(x=>x===i).length}×</b> ${c.name} <small>· ${c.sphere} · ${c.cost} bekal</small></summary><p>${plain(c.effect_summary)}</p>${sourceText(i)}</details>`
 }}
 popup('Susunan dek · '+list.length,`<p>${ids.map(i=>C[i].name).join(' · ')}</p>${rows}`)
}
function deckNotes(ids,list){
 let notes=[];
 if(list.includes(24))notes.push('Sneak Attack memanggil Gandalf dengan 1 bekal sampai akhir fase.');
 if(ids.includes(0)&&list.includes(20))notes.unshift('Celebrían’s Stone memberi Aragorn +2 tekad dan ikon Spirit.');
 if(ids.includes(3)&&list.includes(54))notes.push('Citadel Plate memberi Gimli 4 nyawa ekstra untuk memanfaatkan bonus dari luka.');
 if(ids.includes(4)&&list.includes(53))notes.push('Legolas dengan Blade of Gondolin dapat memberi 3 kemajuan saat mengalahkan musuh.');
 if(ids.includes(2)&&list.includes(35))notes.push('Self Preservation bisa memulihkan Glóin setelah ia mendapat bekal dari luka.');
 if(list.includes(71))notes.push('Unexpected Courage menyiapkan pahlawan yang sudah ikut misi agar bisa bertarung.');
 if(list.includes(32))notes.push('Forest Snare menghentikan serangan musuh yang sudah menghadapimu.');
 if(list.includes(48))notes.push('Feint mencegah satu musuh menyerang pada fase pertempuran ini.');
 return notes.slice(0,2)
}
function currentDeck(){let b=buildState;return b.style==='custom'?b.custom.list:buildDeck(b.ids,targetScenario(b),b.style)}
function deckPage(){
 let {ids,sc,campMode,easy,style,detail}=buildState,groups=groupIds(ids),mono=groups.length===1&&ids.every(i=>i<12),p=presetFor(ids),list=currentDeck(),base=style==='preset'||mono;
 let kinds=['Ally','Attachment','Event','Player Side Quest'].map(type=>[types[type],list.filter(i=>C[i].type===type).length]).filter(([k,n],idx)=>idx<3||n>0);
 let total=list.length,manual=style==='custom',status=deckStatus(ids,list);
 let scTitle=campMode==='fellowship6'?'Kampanye Saga · '+scenarios[14]:campMode==='angmar9'?'Kampanye Angmar · '+scenarios[5]:campMode==='mini'?'Mini-Kampanye · '+scenarios[3]:campMode==='mirkwood5'?'Kampanye 5 Bab · '+scenarios[0]:campMode?'Kampanye · '+scenarios[0]:scenarios[sc];
 const presetOpt=p>=6?[['preset','Dek Starter · '+starterDecks[p-6].name,'Susunan resmi 50 kartu dari paket '+starterDecks[p-6].id.toUpperCase()+'.']]:p>=4?[['preset','Dek siap pakai','Susunan '+decks[p]+' dari panduan permainan.']]:[];
 const buildOpts=p>=6?[...presetOpt,['auto','Otomatis · Seimbang','Susunan otomatis menyesuaikan rombongan dan skenario.'],['allies','Otomatis · Banyak sekutu','Lebih banyak karakter untuk berbagi tugas dalam misi dan pertarungan.']]:[['auto','Otomatis · Seimbang','Disarankan untuk pemula. Menyesuaikan biaya, bidang, kemampuan pahlawan, dan skenario.'],['allies','Otomatis · Banyak sekutu','Lebih banyak karakter untuk berbagi tugas dalam misi dan pertarungan.'],...presetOpt];
 return setupHeading('Siapkan dekmu',`${scTitle} &nbsp; · &nbsp; ${easy?'Mudah':'Standar'}`)+
 `${deckTools(manual,status)}
 <div class="deckGrid"><div class="deckPane"><div class="cap">Pilihan dek</div>
 ${manual?manualInfo(status):mono?`<div class="buildOption fixed">${icon('check')}<div><strong>Dek pemula ${decks[groups[0]]}</strong><span>Tim satu bidang memakai susunan pemula dari panduan. Ada 45 kartu ${decks[groups[0]]} dan 2 Gandalf.</span></div></div><p class="subtle">Aturan minimal 50 kartu berlaku untuk dek buatan sendiri. Dek pemula ini berisi 47 kartu.</p>`:
 buildOpts.map(([key,title,text])=>`<button class="buildOption ${key===style?'chosen':''}" data-act="style${key}" aria-pressed="${key===style}">${icon(key===style?'check':'cards')}<div><strong>${title}</strong><span>${text}</span></div></button>`).join('')}
 <div class="timing"><strong>Jeda aksi</strong>${seg('timing',['Ringkas','Rinci'],+detail)}</div><p class="subtle">${detail?'Periksa aksi sebelum bayangan dan setelah memilih penyerang, termasuk di sela perhitungan luka.':'Untuk pemula. Beberapa kesempatan aksi digabung. Pilih Rinci untuk urutan lengkap.'}</p></div>
 <div class="deckPane"><div class="countRow"><h3>${total} kartu</h3>${btn('viewList','Lihat isi dek '+icon('next'),'textAction')}</div>
 <div class="ratios">${kinds.map(([k,n])=>`<div><b>${n}</b>${k}</div>`).join('')}</div>
 <div class="breakdown">${[...decks.slice(0,4).filter((s,g)=>groups.includes(g)||list.some(i=>C[i].sphere===s)),...(list.some(i=>C[i].sphere==='Fellowship')?['Fellowship']:[]),'Neutral'].map(s=>{let n=list.filter(i=>C[i].sphere===s).length;return `<div class="barRow ${s}"><span>${s==='Neutral'?'Netral':s}</span><i><b style="width:${n*100/(total||1)}%"></b></i><strong>${n}</strong></div>`}).join('')}</div>
 <div class="cap">Coba kombinasi ini</div>${setupTips(ids,list,manual).map(s=>`<p class="synergy">${icon('bolt')}${s}</p>`).join('')}</div></div>
 ${cfg?'<p class="replaceNotice">Memulai petualangan baru akan menggantikan sesi tersimpan di versi ini.</p>':''}`
}
function dock(){
 let {ids,step}=buildState;
 return `<div class="rosterDock"><div class="dockInner">
 ${step?btn('step'+(step-1),icon('next')+'Kembali','backStep'):`<div class="slotLabel">Rombongan <b>${ids.length}/3</b></div>`}
 <div class="slots" aria-live="polite">${[0,1,2].map(n=>ids[n]===undefined?'<span class="slot emptySlot">＋</span>':btn((step?'bio':'take')+ids[n],icon(sphereMarks[sphereKey(ids[n])]||'star')+C[ids[n]].name+(step?'':icon('close')),'slot '+C[ids[n]].sphere,(step?'Detail ':'Lepas ')+C[ids[n]].name)).join('')}</div>
 <div class="threatPreview" title="Jumlah ancaman ketiga pahlawan. Kamu kalah jika mencapai 50.">${icon('eye')}<div>Ancaman awal<b>${squadThreat(ids)} <small>/ 50</small></b></div></div>
 <button data-act="forward" class="primary forwardBtn" ${ids.length<3||step===2&&buildState.style==="custom"&&!deckStatus(ids,currentDeck()).ready?'disabled':''}>${['Pilih skenario','Siapkan dek','Mulai bermain'][step]}${icon('next')}</button>
 </div></div>`
}
function showSetup(move=false){
 let stage=buildState.step,prev=document.activeElement?.dataset?.act;
 modal.close();app.innerHTML=`${setupNav()}<div class="setupPage part${stage}">${[heroesPage,scenePage,deckPage][stage]()}</div>${dock()}`;
 if(move)window.scrollTo(0,0);else if(prev)app.querySelector('[data-act="'+prev+'"]')?.focus({preventScroll:true})
}
function heroInfo(i){
 let c=C[i],isPicked=buildState.ids.includes(i);
 popup(c.name,inspect(rawHero(i),`<div class="cap">${c.sphere} · Ancaman ${c.threat_cost}${c.pack?' · '+c.pack.toUpperCase():''}</div><div class="details">${stats(rawHero(i))}</div><p>${heroRule(i)}</p>${sourceText(i)}<p class="subtle">${c.traits.join(' · ')}</p>${!buildState.step?btn('take'+i,isPicked?'Lepas dari rombongan':'Pilih '+c.name,'primary'):''}`),'inspect8')
}
function setupAction(a){
 let b=buildState,ids=b.ids,i=Number(a.match(/\d+$/)?.[0]);
 if(a==='returnTable'){dismissSetup();paint(false);return}
 if(a==='trainIntro')return popup('Latihan satu ronde','<p>Belajar tujuh fase di Mirkwood bersama Aragorn, Théodred, dan Glóin. Ikuti kartu berpendar emas lalu lanjutkan sendiri di ronde kedua.</p>'+btn('beginLesson','Mulai latihan','primary')+btn('close','Kembali','choice'));
 if(a==='beginLesson'){start(training);return}
 if(a==='legend'||a==='setupHelp')return popup('Menyusun rombongan',`<p>Pilih tiga pahlawan, tentukan skenario, lalu periksa dek. Klik ikon informasi pada kartu untuk membaca kemampuannya.</p><div class="legend">${['star','sword','shield','heart','eye','coin'].map((x,k)=>`<span class="${x}">${icon(x)}${['Tekad misi','Serangan','Pertahanan','Nyawa','Ancaman','Bekal'][k]}</span>`).join('')}</div><p>Angka mata ketiga hero dijumlahkan menjadi ancaman awal. Kamu kalah jika mencapai 50 atau seluruh pahlawan gugur.</p><p>Setiap pahlawan menghasilkan 1 bekal per ronde untuk kartu sebidang atau netral. Dua pahlawan Leadership menghasilkan dua bekal Leadership.</p><div class="hint">Untuk percobaan pertama, pilih rekomendasi pemula, Passage Through Mirkwood dan mode Mudah.</div>${btn('close','Mengerti','primary')}`);
 if(a==='presets'){
  const sds=starterDecks.map((d,idx)=>[d,idx]).filter(([d])=>packEnabled(d.id));
  const starterHtml=sds.length?`<div class="cap presetGroupHead">Dek Starter &amp; Rekomendasi (MEC103–110)</div>`+sds.map(([d,idx])=>btn('preset'+(6+idx),`<div><b>${d.name}</b> <span class="packPill">${d.id.toUpperCase()}</span><br><small>${d.heroes.map(h=>C[h].name).join(' · ')}</small></div><small>${d.list.length} kartu</small>`,'choice')).join(''):'';
  return popup('Dek siap pakai',`<p>Pilih satu dek untuk langsung mengisi tiga tempat di rombongan.</p>${starterHtml}<div class="cap presetGroupHead">Dek Revised Core Set</div>${trios.map((t,j)=>btn('preset'+j,`<div>${decks[j]}<br><small>${t.map(h=>C[h].name).join(' · ')}</small></div><small>${deckList(j).length} kartu</small>`,'choice')).join('')}`);
 }
 if(a.startsWith('bio'))return heroInfo(i);
 if(a==='viewList')return showList(currentDeck(),ids);
 if(a==='recommended'||a.startsWith('preset')){
  if(a==='recommended'){b.ids=[...trios[4]];b.style='auto'}
  else if(i>=6&&starterDecks[i-6]){b.ids=[...starterDecks[i-6].heroes];b.style='preset'}
  else if(trios[i]){b.ids=[...trios[i]];b.style='preset'}
 }else if(a.startsWith('take')){
 if(!Number.isInteger(i)||C[i]?.type!=='Hero'||!packEnabled(C[i].pack))return;
 if(ids.includes(i))ids.splice(ids.indexOf(i),1);
 else if(ids.some(h=>C[h].name===C[i].name))return;
 else if(ids.length===3)return popup('Ganti pahlawan',`<p>Siapa yang akan digantikan oleh <b>${C[i].name}</b>?</p>${ids.map((h,j)=>btn('exchange'+j+'x'+i,C[h].name+icon('swap'),'choice')).join('')}${btn('close','Batal','secondary')}`);
 else ids.push(i);
 if(b.style!=='custom')b.style=presetFor(ids)>=6?'preset':'auto'
 }else if(a.startsWith('exchange')){let pos=+a.split('x').at(-2).slice(-1);ids[pos]=i;if(b.style!=='custom')b.style=presetFor(ids)>=6?'preset':'auto'}
 else if(a==='scenarioSaga6'){b.sc=14;b.campMode='fellowship6'}
 else if(a==='scenarioAngmar9'){b.sc=5;b.campMode='angmar9'}
 else if(a==='scenarioCamp5'){b.sc=3;b.campMode='mirkwood5'}
 else if(a==='scenarioMini'){b.sc=3;b.campMode='mini'}
 else if(a.startsWith('scenarioPack')){b.sc=i;b.campMode=null}
 else if(a==='scenario3'){b.sc=3;b.campMode='core'}
 else if(a.startsWith('scenario')){b.sc=i;b.campMode=null}
 else if(a.startsWith('easyMode'))b.easy=i===0;
 else if(a.startsWith('style'))b.style=a.slice(5);
 else if(a.startsWith('timing'))b.detail=!!i;
 else if(a.startsWith('step')){if(i&&ids.length!==3)return;b.step=i;showSetup(true);return}
 else if(a==='forward'){
 if(ids.length!==3)return;
 if(b.step<2){b.step++;showSetup(true);return}
 if(b.style==='custom'&&!deckStatus(ids,currentDeck()).ready)return;if(b.campMode)return beginJourney();
 let config=setupRoster({party:[...ids],...(b.style==='custom'?{list:[...currentDeck()]}:{}),build:b.style,sc:b.sc,camp:null,easy:b.easy,detail:b.detail,seed:seed()});
 start(config);return
 }else return;
 ding(460,.023,.2);showSetup()
}



// Deck workshop. The stored library is independent of the active game and its replay log.
const libraryKey='lotr-solo-decks-v1',dbTypes=['Ally','Attachment','Event','Player Side Quest'],dbSpheres=[...decks.slice(0,4),'Neutral','Fellowship'];
let ed=null;
const recommendations=[
 [0,20,'Aragorn mendapat +2 tekad dan bisa membayar kartu Spirit.'],
 [0,19,'Aragorn bisa menyisihkan 1 bekal untuk siap lagi setelah ikut misi.'],
 [1,20,'Tambah 2 tekad Théodred yang rutin ikut misi untuk berbagi bekal.'],
 [1,22,'Setelah misi, lelahkan pahlawan yang menganggur untuk menyiapkan Théodred lagi.'],
 [1,13,'Faramir memperkuat tekad Théodred dan seluruh peserta misi.'],
 [2,35,'Pulihkan 2 luka Glóin setelah ia mendapat bekal dari luka itu.'],
 [2,54,'Tambah 4 nyawa agar Glóin lebih aman saat menerima luka.'],
 [2,27,'Sembuhkan Glóin supaya ia bisa menerima luka dan menghasilkan bekal lagi.'],
 [2,36,'Sembuhkan semua luka Glóin tanpa kehilangan bekal yang sudah ia peroleh.'],
 [2,26,'Bekal dari luka Glóin membantu membayar 5 bekal untuk menyiapkan seluruh tim.'],
 [2,18,'Brok dapat masuk gratis dari tangan saat Glóin gugur.'],
 [3,54,'Gimli punya 4 nyawa ekstra untuk menampung luka yang menaikkan serangannya.'],
 [3,55,'Gimli seorang Dwarf. Kapak ini memberinya +2 serangan.'],
 [3,49,'Saat terluka, Gimli bisa menumbangkan musuh sebelum diserang.'],
 [4,53,'Legolas bisa memberi 3 kemajuan sekaligus saat menumpas musuh.'],
 [4,47,'Legolas punya Ranged. Lelahkannya untuk melukai semua musuh yang terlibat.'],
 [4,49,'Beri Legolas kesempatan menumpas musuh dan memajukan misi lebih awal.'],
 [4,46,'Tambahan 1 serangan membantu Legolas mengalahkan musuh demi kemajuan.'],
 [5,43,'Setelah Thalin melukai musuh yang muncul, Spearman memberi 1 luka lagi saat bertahan.'],
 [5,55,'Thalin adalah Dwarf dan mendapat +2 serangan jika ia tidak ikut misi.'],
 [5,51,'Susul luka dari Thalin dengan 2 luka lagi saat kamu bertahan.'],
 [6,67,'Ambil lagi kartu Spirit yang dibuang untuk menaikkan tekad Éowyn.'],
 [6,65,'Buang sekutu nonnetral untuk tekad Éowyn, lalu mainkan dari tumpukan buang.'],
 [6,31,'Gléowine mengisi tangan untuk membayar kemampuan Éowyn.'],
 [6,69,'Tekad dasar Éowyn naik dari 4 menjadi 5 tanpa membuang kartu.'],
 [7,71,'Siapkan Eleanor lagi untuk bertahan setelah membatalkan muslihat.'],
 [7,62,'Eleanor mengatasi muslihat. Hasty Stroke menangkal efek bayangan.'],
 [7,64,'Batalkan muslihat tanpa melelahkan Eleanor atau membuka kartu pengganti.'],
 [8,66,'Kembalikan musuh ke area ancaman agar Dúnhere bisa menyerangnya sendiri.'],
 [8,60,'Turunkan ancaman agar lebih banyak musuh tetap di jangkauan Dúnhere.'],
 [8,55,'Tambah 1 serangan Dúnhere saat ia memburu musuh di area ancaman.'],
 [9,33,'Buang kartu untuk menambah pertahanan Denethor saat serangan berat.'],
 [9,34,'Denethor bisa mengintip bayangan. Tekadnya berkurang 1 saat ikut misi.'],
 [9,71,'Sesudah mengintip dek pertemuan, siapkan Denethor untuk bertahan.'],
 [9,35,'Pulihkan luka Denethor agar ia bisa terus bertahan.'],
 [10,19,'Bekal ekstra membantu Glorfindel menyembuhkan luka sambil membayar kartu Lore.'],
 [10,71,'Gunakan 3 tekad Glorfindel untuk misi, lalu siapkan dia untuk menyerang.'],
 [10,32,'Jerat satu musuh agar Glorfindel bisa fokus menyembuhkan luka lama.'],
 [10,33,'Glorfindel bisa menambah 3 tekad dasarnya dengan membuang kartu.'],
 [11,71,'Siapkan Beravor untuk bertarung setelah menarik 2 kartu. Batas tarikan tetap sekali per ronde.'],
 [11,33,'Beravor menarik dua kartu untuk menambah tekad atau pertahanan lewat efek ini.'],
 [11,22,'Siapkan Beravor untuk bertarung setelah memakai kemampuannya.'],
 [11,63,'Isi ulang dek yang cepat habis karena Beravor sering menarik kartu.']
];
function deckAdvice(ids,list,i,sc){
 let c=C[i],h=x=>ids.includes(x),has=x=>list.includes(x),pay=directMatch(ids,i),n=ids.filter(x=>C[x].sphere===c.sphere).length;
 if(!pay){
 if(c.sphere==='Spirit'&&h(0)&&has(20))return [0,'Pasang Celebrían’s Stone pada Aragorn dahulu untuk membayar kartu Spirit.'];
 if(c.type==='Ally'&&has(24)&&directMatch(ids,24))return [0,'Di luar bidang. Sneak Attack bisa memanggilnya selama satu fase.'];
 return [0,'Tidak ada pahlawan '+c.sphere+' untuk membayarnya langsung.']
 }
 if(i===50&&n<3)return [0,'Perlu 3 pahlawan Tactics untuk membayar. Tim ini hanya punya '+n+'.'];
 if(i===47&&!h(4)&&!has(44)&&!(has(16)&&directMatch(ids,16)))return [0,'Perlu karakter Ranged. Tambahkan Horseback Archer.'];
 if(duoEdit!==null&&[43,16,44,37,60,13,48,71].includes(i))return [4,({43:'Sentinel membela rekan dan memberi 1 luka kepada penyerang.',16:'Ranged ikut menyerang musuh yang dihadapi rekan.',44:'Ranged ikut menyerang musuh yang dihadapi rekan.',37:'Bantu pemain yang kekurangan kartu dengan tiga tarikan.',60:'Turunkan ancaman satu pemain 6 atau masing-masing 2.',13:'Berikan +1 tekad ke semua karakter salah satu pemain.',48:'Cegah serangan musuh yang menghadapi salah satu pemain.',71:'Siapkan lagi pahlawanmu atau pahlawan rekan. Pengendali pemakai mengaktifkan perlengkapan ini.'})[i]];if(i===57&&duoEdit!==null)return [3,'Alihkan kendali ke rekan untuk memindahkan 3 ancaman. Maksimal sekali per ronde.'];if(i===57)return [1,'Dalam permainan solo, kamu tidak bisa memindahkannya ke pemain lain.'];
 if(i===18&&!ids.some(x=>C[x].traits.includes('Dwarf')))return [1,'Tanpa pahlawan Dwarf, Brok perlu dibayar penuh atau dipanggil lewat efek lain.'];
 if(i===20&&h(0)&&h(1))return [6,'Bekal Théodred bisa menyiapkan Aragorn yang kini mendapat +2 tekad dan ikon Spirit.'];
 if(i===71&&h(6)&&h(11))return [6,'Beravor menarik dua kartu untuk Éowyn, lalu siap lagi untuk bertarung.'];
 if(i===19&&h(0)&&h(10))return [6,'Pasang pada Glorfindel untuk biaya penyembuhan atau pada Aragorn agar bisa siap lagi.'];
 let link=recommendations.find(([hero,k])=>k===i&&h(hero));
 if(link)return [5,link[2]];
 if(i===55&&h(2))return [5,'Glóin adalah Dwarf. Kapak ini memberinya +2 serangan.'];
 if(i===24&&has(72))return [4,'Panggil Gandalf dengan 1 bekal. Jika masih di meja, ia kembali ke tangan saat fase berakhir.'];
 if(i===72&&has(24)&&directMatch(ids,24))return [4,'Pakai Sneak Attack untuk memicu efek masuk Gandalf dengan 1 bekal.'];
 if(i===25&&has(24))return [4,'Tarik dua kartu ketika sekutu dari Sneak Attack kembali ke tangan.'];
 if(i===43&&has(51))return [4,'Gabungkan dengan Swift Strike untuk memberi total 3 luka saat bertahan.'];
 if(sc===1&&[48,32,60].includes(i))return [4,({48:'Cegah satu serangan Hill Troll sembari menyiapkan pertahanan.',32:'Jerat Hill Troll yang sudah terlibat agar tidak menyerang lagi.',60:'Turunkan ancaman ke bawah 30 untuk menunda serangan Hill Troll.'})[i]];
 if(i===71&&h(6)&&h(4))return [5,'Éowyn memimpin misi. Legolas juga bisa ikut, lalu siap lagi untuk menumpas musuh.'];
 if(i===71){let j=ids.find(x=>[4,3,8,5,1].includes(x))??ids[0];return [4,'Siapkan '+C[j].name+' untuk bertarung setelah ikut misi.']}
 if(i===19){let j=ids.find(x=>ids.filter(y=>C[x].sphere===C[y].sphere).length===1)??ids[0];return [4,'Pasang pada '+C[j].name+' untuk mendapat 2 bekal '+C[j].sphere+' ekstra per ronde.']}
 if(i===72)return [3,'Ketiga pahlawan bisa patungan untuk membayar Gandalf.'];
 if(i===48)return [3,'Hentikan serangan musuh jika para pahlawan lelah setelah misi.'];
 if(i===64)return [3,'Sisakan 1 bekal Spirit untuk membatalkan efek saat kartu dibuka.'];
 if(i===32)return [3,'Hentikan serangan musuh yang sudah terlibat dengan timmu.'];
 if(i===59)return [3,'Majukan semua lokasi di area ancaman ketika ia ikut misi.'];
 if(i===13)return [3,'Makin banyak peserta misi, makin besar tambahan tekad dari Faramir.'];
 if(i===15)return [3,'Hanya 1 bekal untuk memajukan lokasi dan mendapat satu sekutu.'];
 if(i===31)return [3,'Tarik satu kartu tambahan tiap kali sekutu ini dilelahkan lewat aksinya.'];
 if(i===24)return [3,'Pasangkan dengan Gandalf untuk memicu kemampuannya dengan 1 bekal.'];
 return [1,c.cost>n&&n===1?'Hanya '+C[ids.find(x=>C[x].sphere===c.sphere)].name+' yang menghasilkan bekal '+c.sphere+'. Siapkan tabungan.':c.type==='Ally'?`${c.willpower} tekad · ${c.attack} serang · ${c.defense} bertahan · ${c.hit_points} nyawa`:plain(c.effect_summary)]
}
function setupTips(ids,list,manual){
 if(!manual)return deckNotes(ids,list);
 let tips=[...new Set(list)].map(i=>[i,...deckAdvice(ids,list,i,targetScenario(buildState))]).filter(([i,n])=>n>=3).sort((a,b)=>b[1]-a[1]).slice(0,2);
 return tips.length?tips.map(([i,n,t])=>C[i].name+' · '+t):['Buka Edit dek dan pilih Saran untuk melihat pasangan kartu bagi rombonganmu.']
}
function deckTools(manual,status){
 let b=buildState;
 return `<div class="editActions">${btn('db-edit',icon('cards')+(manual?'Edit dek':'Edit dek otomatis'),'dbGold')}${btn('db-empty','＋ Susun dari nol','quiet')}${btn('db-library',icon('book')+'Dek saya','quiet')}${!manual&&b.custom?btn('db-restore','Kembali ke draf','quiet'):''}</div>`
}
function manualInfo(status){
 let b=buildState,x=b.custom;
 return `<div class="customInfo"><strong>${attr(x.name)}</strong><span>${status.message} · ${isSaved(x,b.ids)?'Tersimpan':'Belum disimpan'}</span>
 ${status.outside.length?`<span class="dbWarn">${status.outside.length} jenis kartu di luar bidang pahlawan. Periksa cara membayarnya di Edit dek.</span>`:''}
 <div>${btn('db-edit','Edit & simpan','textAction')}${btn('styleauto','Pilih dek otomatis','quiet')}</div></div>`
}

const dbName=s=>String(s||'').replace(/[\x00-\x1f]/g,' ').trim().slice(0,48);
const dbId=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const equalIds=(x,y)=>x.join(',')===y.join(',');
function dbRecord(x,id){
 if(!x||typeof x.name!=='string'||!dbName(x.name)||typeof id!=='string'||!/^[a-z0-9-]{1,40}$/.test(id))throw Error('Format dek tidak dikenali.');
 deckStatus(x.ids,x.list);
 return {id,name:dbName(x.name),ids:[...x.ids],list:[...x.list]}
}
function dbRead(){
 let a=JSON.parse(localStorage.getItem(libraryKey)||'[]');
 if(!Array.isArray(a))throw Error('Pustaka dek tidak dikenali.');
 return a.map(x=>dbRecord(x,x.id))
}
function dbWrite(a){localStorage.setItem(libraryKey,JSON.stringify(a))}
function isSaved(x,ids){
 try{return x.id&&dbRead().some(r=>r.id===x.id&&x.name===r.name&&equalIds(ids,r.ids)&&equalIds(x.list,r.list))}catch{return false}
}
function dbError(e){popup('Dek belum tersimpan',`<p>${attr(e.message)}</p><p>Periksa izin penyimpanan browser atau simpan salinan lewat Ekspor.</p>${ed?btn('db-export','Ekspor JSON','primary'):btn('close','Tutup','primary')}`)}
function dbExport(x){
 let payload={format:'lotr-solo-v1',name:x.name,ids:x.ids,list:x.list};
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
 a.download=(dbName(x.name).replace(/[^\p{L}\p{N} -]/gu,'')||'Dek')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function dbLibrary(note=''){
 let a=dbRead();
 popup('Dek saya',`<p>${note||'Tersimpan di browser ini bersama ketiga pahlawan. Ekspor untuk menyimpan cadangan.'}</p>
 ${a.length?a.map(x=>{
 let st=deckStatus(x.ids,x.list);
 return `<section class="libraryRow"><div class="countRow"><strong>${attr(x.name)}</strong><b>${x.list.length} kartu</b></div>
 <span>${x.ids.map(i=>C[i].name).join(' · ')} · ${st.ready?'Siap':'Draf'}</span>
 <div class="editActions">${btn('db-load-'+x.id,st.ready?'Pakai':'Lanjut edit','dbGold')+btn('db-open-'+x.id,'Edit','quiet')+btn('db-copy-'+x.id,'Salin','quiet')+btn('db-file-'+x.id,'Ekspor','quiet')+btn('db-trash-'+x.id,'Hapus','quiet')}</div></section>`}).join(''):'<div class="hint">Belum ada dek. Pilih 3 pahlawan dan skenario, lalu buka Edit dek otomatis atau Susun dari nol.</div>'}
 <label class="choice importDeck">Impor dek dari JSON<input type="file" accept=".json,application/json" id="deckFile"></label>`)
}
document.addEventListener('change',async ev=>{
 if(ev.target.id!=='deckFile')return;
 try{
 let f=ev.target.files[0];if(!f)return;
 if(f.size>16384)throw Error('Berkas terlalu besar.');
 let x=JSON.parse(await f.text());
 if(x?.format!=='lotr-solo-v1')throw Error('Gunakan berkas ekspor dari Dek saya.');
 let rec=dbRecord(x,dbId());dbWrite([rec,...dbRead()]);dbLibrary('Dek berhasil diimpor sebagai salinan baru.')
 }catch(e){popup('Impor gagal','<p>'+attr(e.message)+'</p>'+btn('db-library','Kembali ke Dek saya','primary'))}
});
function dbSave(asNew=false){
 let a=dbRead(),id=!asNew&&ed.id||dbId();
 if(!dbName(ed.name)){ $('#dbName').focus();return }
 let rec=dbRecord(ed,id);
 if(asNew&&a.some(r=>r.name===rec.name))rec.name=rec.name.slice(0,39)+' · Salin';
 dbWrite([rec,...a.filter(x=>x.id!==id)]);
 ed.name=rec.name;ed.id=id;$('#dbName').value=ed.name;
 ed.saved=true;ed.dirty=false;ed.note='Tersimpan di Dek saya';syncEditor();ding(610,.04,.16)
}
function dbSelect(x){
 let b=buildState;
 b.ids=[...x.ids];b.style='custom';b.custom={name:x.name,id:x.id,list:[...x.list]};
 b.step=b.step===0?1:2;
}
function dbBegin(x){
 let b=buildState,ids=[...b.ids],list=[...x.list];
 ed={id:x.id,name:x.name||('Dek '+ids.map(i=>C[i].name).join(' · ')),ids,list,sc:targetScenario(b),undo:[],mode:0,saved:isSaved(x,ids),dirty:false,note:'',auto:buildDeck(ids,targetScenario(b),'auto')};
 modal.close();hideTip();document.body.classList.add('editing');
 let filter=(key,t,items)=>`<select id="db${key}" aria-label="${t}"><option value="">${t}</option>${items.map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>`;
 app.innerHTML=`<header class="dbHead">${btn('db-back',icon('undo')+'Kembali','quiet')}<h1>Penyusun dek</h1>
 <div class="dbTeam">${ids.map(i=>btn('bio'+i,icon(sphereMarks[sphereKey(i)]||'star')+C[i].name,'slot '+C[i].sphere)).join('')}</div>
 ${btn('db-help',icon('info')+'Aturan','quiet')}</header>
 <div class="mobileTabs">${seg('db-tab',['Koleksi','Isi dek'],0)}</div>
 <main class="workshop">
 <section class="catalogue dbPane">
 <div class="dbLine"><h2>Koleksi <small id="shownTotal"></small></h2>${seg('db-mode',['Cocok','Saran','Semua'],0)}</div>
 <div class="dbFilters"><input id="dbFind" type="search" placeholder="Cari nama atau trait…" aria-label="Cari nama atau trait">
 ${filter('Sphere','Bidang',dbSpheres.map(s=>[s,s==='Neutral'?'Netral':s]))}
 ${filter('Type','Jenis',dbTypes.map(t=>[t,types[t]]))}
 ${filter('Cost','Biaya',[0,1,2,3,4,5,6,'X'].map(n=>[n,n+' bekal']))}</div>
 <div class="dbCaption"><span id="dbDesc"></span>${btn('db-reset','Atur ulang','textAction')}</div>
 <div id="cardPool"></div>
 </section>
 <section class="inventory dbPane">
 <div class="dbLine"><h2>Isi dek</h2><strong id="dbSize"></strong></div>
 <label class="dbNameLabel" for="dbName">Nama dek</label><input id="dbName" maxlength="48" aria-label="Nama dek" placeholder="Beri nama dek…" value="${attr(ed.name)}">
 <div id="dbStats"></div><div class="dbLimit"></div>
 <div class="dbTools">${btn('db-fill',icon('bolt')+'Lengkapi','textAction')+btn('db-undo',icon('undo')+'Urungkan','quiet')+btn('db-clear','Kosongkan','quiet')}</div>
 <div id="inDeck"></div>
 <div class="dbFoot"><div class="dbLine"><span id="dbSaved" role="status"></span><div id="dbExtra"></div></div>
 <div class="dbGo">${btn('db-save','Simpan dek','dbGold')+btn('db-use','Gunakan dek '+icon('next'),'primary')}</div></div>
 </section></main>`;
 $('#dbName').oninput=ev=>{ed.name=ev.target.value;if(editRest)saveRestDraft();ed.saved=false;ed.dirty=true;ed.note='';saveIndicator()};
 for(let selector of ['#dbFind','#dbSphere','#dbType','#dbCost'])$(selector).oninput=()=>renderPool(true);
 syncEditor();window.scrollTo(0,0)
}
function dbClose(){if(duoEdit!==null){let x=lobby.seats[duoEdit];x.list=[...buildState.custom.list];x.name=buildState.custom.name;x.auto=false;duoEdit=null;ed=null;return renderLobby()}if(editRest){rest.list=[...buildState.custom.list];rest.name=buildState.custom.name;showRest();return}app.classList.remove('showInventory');ed=null;document.body.classList.remove('editing');showSetup(true)}
function dbMark(i){
 let c=C[i];return `<span class="dbMark" title="${c.sphere}">${icon(sphereMarks[sphereKey(i)]||'gem')}</span>`
}
function countControl(i){
 let n=ed.list.filter(x=>x===i).length,lim=Math.min(3,C[i].copies||3);
 return `<div class="dbStepper"><button data-act="db-minus${i}" aria-label="Kurangi ${attr(C[i].name)}" ${n?'':'disabled'}>−</button><b>${n}</b><button data-act="db-plus${i}" aria-label="Tambah ${attr(C[i].name)}" ${n>=lim?'disabled':''}>+</button></div>`
}
const dbFold=t=>String(t).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,'');
function renderPool(reset=false){
 let {ids,list,mode,sc}=ed,q=dbFold($('#dbFind').value.trim()),sphere=$('#dbSphere').value,type=$('#dbType').value,cost=$('#dbCost').value,enabled=enabledPlayerCards();
 let pool=enabled.filter(i=>{
 let c=C[i];return (!q||dbFold(c.name+' '+c.traits.join(' ')).includes(q))&&(!sphere||sphere===c.sphere)&&(!type||type===c.type)&&(!cost||cost===String(c.cost))
 }).map(i=>[i,...deckAdvice(ids,list,i,sc)]).filter(([i,n])=>mode===2||(mode===1?n>=3:directMatch(ids,i)));
 pool.sort(([i,n],[j,m])=>m-n||C[i].name.localeCompare(C[j].name));
 $('#shownTotal').textContent=pool.length+' / '+enabled.length;
 $('#dbDesc').textContent=['Sebidang dan netral. Klik nama untuk membaca efek.','Diurutkan berdasarkan sinergi dengan tim dan isi dek.','Termasuk kartu di luar bidang pahlawan.'][mode];
 let el=$('#cardPool');
 el.innerHTML=pool.map(([i,n,t])=>{
 let c=C[i];return `<article class="dbCard ${c.sphere} ${n>=3?'suggested':''}">
 <button class="dbRead" data-act="db-info${i}">${dbMark(i)}<div><strong>${c.name}${packTag(i)}</strong>
 <span>${c.sphere==='Neutral'?'Netral':c.sphere} · ${types[c.type]} · ${c.cost} bekal</span></div></button>
 <button data-act="db-info${i}" class="dbReason ${n===0?'dbWarn':''}">${n>=3?icon('bolt'):n===0?icon('info'):''}${t}</button>
 ${countControl(i)}</article>`
 }).join('')||`<div class="dbEmpty">Tidak ada hasil untuk pilihan ini.${btn('db-all','Tampilkan semua kartu','textAction')}</div>`;
 if(reset)el.scrollTop=0
}
function saveIndicator(){
 $('#dbSaved').textContent=ed.note||(ed.saved?'Tersimpan di Dek saya':editRest?(saved?'Draf tersimpan di kampanye':'Gagal menyimpan draf'):'Belum disimpan');
 $('#dbExtra').innerHTML=(ed.id?btn('db-copy','Simpan salinan','textAction'):'')+btn('db-export','Ekspor','textAction');
 $('[data-act="db-save"]').disabled=!dbName(ed.name)||ed.saved;
 $('[data-act="db-save"]').textContent=ed.saved?'Tersimpan':ed.id?'Simpan perubahan':'Simpan dek';
 $('[data-act="db-use"]').disabled=!dbName(ed.name);
}
function syncEditor(){
 let {ids,list,undo}=ed,st=deckStatus(ids,list),n=list.length,goal=st.starter&&ed.auto.length===47?47:50,off=st.outside;
 let warned=[...new Set(list)].filter(i=>deckAdvice(ids,list,i,ed.sc)[0]===0);
 $('#dbSize').textContent=n>goal?n+' kartu':n+' / '+goal+' kartu';
 $('.dbLimit').textContent=ed.auto.length===47?(st.starter?'Susunan asli boleh 47 kartu. Dek yang diubah perlu 50.':'Pilih Lengkapi untuk memulihkan susunan asli jika kartunya sesuai.'):'Minimal 50 kartu · Maksimal 3 per judul';
 $('[data-act="db-tab1"]').textContent='Isi dek · '+n;
 $('#dbStats').innerHTML=`<div class="dbMeter ${st.ready?'complete':''}"><i style="width:${Math.min(100,100*n/goal)}%"></i></div>
 <div class="dbLine"><b class="${st.ready?'dbOK':''}">${st.message}</b>${warned.length?btn('db-warnings',icon('info')+warned.length+' perlu dicek','textAction dbWarn'):''}</div>`;
 $('[data-act="db-fill"]').disabled=st.ready;
 $('[data-act="db-undo"]').disabled=!undo.length;
 $('[data-act="db-clear"]').disabled=!n;
 $('[data-act="db-use"]').textContent=st.ready?(editRest?'Terapkan ke bab':'Gunakan dek'):'Terapkan draf';
 $('#inDeck').innerHTML=n?dbTypes.map(type=>{
 let group=list.filter(i=>C[i].type===type);
 return !group.length?'':`<div class="dbGroup cap">${types[type]} · ${group.length}</div>`+[...new Set(group)].sort((a,b)=>C[a].name.localeCompare(C[b].name)).map(i=>`<div class="dbItem ${C[i].sphere}"><button data-act="db-info${i}" class="dbRead">${dbMark(i)}${C[i].name}${warned.includes(i)?icon('info','dbWarn'):''}</button>${countControl(i)}</div>`).join('')
 }).join(''):`<div class="dbEmpty">${icon('cards')}<strong>Mulai dengan satu kartu</strong>Pilih + pada kartu di koleksi, atau tekan Lengkapi untuk mengisi dek otomatis.</div>`;
 saveIndicator();renderPool()
}


function dbChange(list,remember=true){
 deckStatus(ed.ids,list);
 if(remember){ed.undo.push(ed.list);if(ed.undo.length>200)ed.undo.shift()}
 ed.list=list;ed.saved=isSaved(ed,ed.ids);ed.dirty=!ed.saved;ed.note='';if(editRest)saveRestDraft();
 syncEditor()
}
function dbFill(){
 let x=[...ed.list],starter=ed.auto.length===47;
 if(starter&&x.every(i=>x.filter(k=>k===i).length<=ed.auto.filter(k=>k===i).length))return dbChange([...ed.auto]);
 let extras=enabledPlayerCards().filter(i=>directMatch(ed.ids,i)).sort((a,b)=>deckAdvice(ed.ids,x,b,ed.sc)[0]-deckAdvice(ed.ids,x,a,ed.sc)[0]);
 let target=[],picks=ed.auto.concat(extras.flatMap(i=>Array(Math.min(3,C[i].copies||3)).fill(i)));
 for(let i of picks){
 if(x.length>=50)break;
 target.push(i);
 if(x.filter(k=>k===i).length<Math.min(Math.min(3,C[i].copies||3),target.filter(k=>k===i).length))x.push(i)
 }
 if(x.length>ed.list.length)dbChange(x);
 if(x.length<50)popup('Bidang tunggal','<p>Dengan satu bidang dan Gandalf, tersedia maksimal 48 kartu. Dek pemula asli boleh berisi 47 kartu. Untuk susunan lain, tambahkan kartu dari bidang lain lewat Semua atau pilih tim campuran.</p>'+btn('db-starter','Pulihkan dek pemula','primary')+btn('close','Pertahankan pilihan','choice'))
}
function dbDetail(i){
 let c=C[i],[n,t]=deckAdvice(ed.ids,ed.list,i,ed.sc);
 popup(c.name,`<div class="cap">${c.sphere} · ${types[c.type]} · ${c.cost} bekal</div>
 <p>${[...c.traits,...(c.unique?['Unik']:[])].join(' · ')}</p>
 ${c.type==='Ally'?`<div class="details">${stats(rawHero(i))}</div>`:''}
 <p>${plain(c.effect_summary)}</p>${sourceText(i)}<div class="hint ${n===0?'dbWarn':''}">${icon(n===0?'info':'bolt')} ${t}</div>
 <div class="dbLine dbDetail"><b>Dalam dek</b>${countControl(i)}${btn('close','Selesai','textAction')}</div>`)
}
function dbAction(a){
 let b=buildState,i=Number(a.match(/\d+$/)?.[0]);
 try{
 if(a==='session'){
 let ids=[...heroSet(cfg)],list=[...listFor(cfg)];
 configPage();Object.assign(buildState,{step:2,ids,sc:cfg.sc,easy:cfg.easy,detail:!!cfg.detail});
 dbBegin({list});return
 }
 if(a==='library')return dbLibrary();
 if(a.includes('-')){
 let [op,...parts]=a.split('-'),id=parts.join('-'),all=dbRead(),x=all.find(r=>r.id===id);
 if(!x)return dbLibrary('Dek ini sudah tidak tersedia.');
 if(op==='file')return dbExport(x);
 if(op==='trash')return popup('Hapus dek?',`<p>Hapus “${attr(x.name)}” dari browser ini?</p>${btn('db-delete-'+id,'Hapus dek','primary')+btn('db-library','Batal','choice')}`);
 if(op==='delete'){dbWrite(all.filter(r=>r.id!==id));return dbLibrary('Dek dihapus.')}
 if(op==='copy'){dbWrite([{...x,id:dbId(),name:x.name.slice(0,39)+' · Salin'},...all]);return dbLibrary('Salinan baru tersimpan.')}
 if(op==='load'||op==='open'){dbSelect(x);if(op==='open'||!deckStatus(x.ids,x.list).ready){b.step=2;return dbBegin(x)}return showSetup(true)}
 return
 }
 if(a==='restore'){b.style='custom';showSetup();return}
 if(a==='empty'||a==='edit')return dbBegin(a==='empty'?{list:[]}:b.style==='custom'?b.custom:{list:currentDeck()});
 if(!ed)return;
 if(a==='back'&&ed.dirty)return popup('Tinggalkan perubahan?',`<p>Perubahan terakhir belum disimpan. Terapkan untuk tetap memakainya di persiapan ini.</p>${btn('db-use','Terapkan ke persiapan','primary')+btn('db-discard','Buang perubahan','choice')+btn('close','Lanjut edit','choice')}`);
 if(a==='discard'||a==='back'){
 if(a==='back'&&ed.saved){dbSelect(ed);b.step=2}
 return dbClose()
 }
 if(a==='use'){
 if(!dbName(ed.name)){modal.close();dbAction('tab1');$('#dbName').focus();return}
 dbSelect({...ed,name:dbName(ed.name)});b.step=2;return dbClose()
 }
 if(a==='save'||a==='copy')return dbSave(a==='copy');
 if(a==='export')return dbExport({...ed,name:dbName(ed.name)||'Dek saya'});
 if(a==='help')return popup('Cara menyusun dek',`<p>Tekan + atau − untuk mengubah jumlah kartu. Buka nama kartu untuk melihat efeknya. Tab Saran menampilkan kombinasi yang sesuai.</p>
 <p>Gunakan minimal 50 kartu pemain, maksimal 3 salinan per judul. Pahlawan tidak dihitung. Dek pemula satu bidang dengan susunan asli boleh berisi 47 kartu.</p>
 <p>Kartu netral bisa dibayar siapa saja. Kartu lain membutuhkan pahlawan dengan ikon bidang yang sesuai, termasuk kartu berbiaya nol.</p>
 <p>Lengkapi mempertahankan kartu pilihanmu. Simpan dek menyimpan pilihanmu di browser ini sebagai dek lokal yang bisa dibuka lewat Dek saya. Gunakan dek menerapkannya ke persiapan ini.</p>${btn('close','Mengerti','primary')}`);
 if(a==='warnings')return popup('Periksa sebelum bermain',[...new Set(ed.list)].map(i=>[i,...deckAdvice(ed.ids,ed.list,i,ed.sc)]).filter(([i,n])=>!n).map(([i,n,t])=>`<p><b>${C[i].name}</b> · ${t}</p>`).join('')+btn('close','Kembali','primary'));
 if(a.startsWith('tab')){app.classList.toggle('showInventory',i===1);$$('.mobileTabs button').forEach((k,j)=>k.setAttribute('aria-pressed',j===i));return}
 if(a==='reset'||a==='all'||a.startsWith('mode')){
 if(!a.startsWith('mode'))for(let el of $$('.dbFilters>*'))el.value='';
 ed.mode=a==='all'?2:a==='reset'?0:i;
 $$('.catalogue .seg button').forEach((k,j)=>k.setAttribute('aria-pressed',j===ed.mode));renderPool(true);return
 }
 if(a==='clear')return popup('Kosongkan isi dek?','<p>Kamu bisa mengembalikan pilihan lewat Urungkan. Dek yang sudah disimpan tidak berubah sampai kamu menyimpan perubahan.</p>'+btn('db-zero','Kosongkan','primary')+btn('close','Batal','choice'));
 if(a==='zero'||a==='starter'){modal.close();return dbChange(a==='zero'?[]:[...ed.auto])}
 if(a==='undo'&&ed.undo.length)return dbChange(ed.undo.pop(),false);
 if(a==='fill')return dbFill();
 if(a.startsWith('info'))return dbDetail(i);
 if(a.startsWith('plus')||a.startsWith('minus')){
 let x=[...ed.list],index=x.indexOf(i),lim=Math.min(3,C[i].copies||3);
 if(a.startsWith('plus')){if(x.filter(k=>k===i).length>=lim)return;x.push(i)}
 else if(index!==-1)x.splice(index,1);else return;
 dbChange(x);
 if(modal.open)dbDetail(i);
 }
 }catch(e){dbError(e)}
}



// Store decisions, never executable state or pre-rendered journal entries.
function encodeChapter(cfg,hist){
 return {heroes:[...heroSet(cfg)],list:[...listFor(cfg)],name:cfg.customName||'Dek rombongan',seed:cfg.seed,attempt:cfg.attempt||1,detail:!!cfg.detail,include:cfg.camp.include!==false,hist:[...hist]}
}
function encodeCampaign(file){
 const c=file.cfg.camp,r=file.rest;
 return {format:'lotr-campaign-06',easy:!!file.cfg.easy,legacy:!!c.legacy,...(c.rangerLegacy?{rangerLegacy:true}:{}),mode:r?.camp?.mode||c.mode||'core',
 chapters:[...(c.history||[]),encodeChapter(file.cfg,file.hist)],
 prep:r?{ids:r.ids,list:r.list,name:r.name,include:r.camp.include!==false,editor:file.editor}:null}
}
function exportStory(file){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(encodeCampaign(file))],{type:'application/json'}));
 a.download='LOTR-Kampanye-'+file.cfg.camp.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function readCampaign(x){
 const last=S;let conf,between=null,editor=null,choices;
 const check=v=>{if(!v)throw Error('Data kampanye tidak valid atau berbeda versi.')};
 function readDeck(ids,d){
 check(d&&typeof d.name==='string'&&d.name.length<=100);
 deckStatus(ids,d.list);return {list:[...d.list],name:d.name}
 }
 function changeParty(r,d){
 check(Array.isArray(d.heroes)&&d.heroes.length===3);
 for(let j=0;j<3;j++)if(d.heroes[j]!==r.ids[j])chooseMember(r,j,d.heroes[j]);
 Object.assign(r,readDeck(r.ids,d));r.camp.include=d.include!==false
 }
 try{
 check(x?.format==='lotr-campaign-06'&&Array.isArray(x.chapters)&&x.chapters.length>=1&&x.chapters.length<=9);
 let id=chronicleId(),mode=x.mode||'core',startSc=campStartSc({mode}),lastSc=campLastSc({mode});
 for(const [sc,d] of x.chapters.entries()){
 validateHeroes(d.heroes);check(Number.isInteger(d.seed)&&d.seed>=0&&d.seed<4294967296);
 check(Array.isArray(d.hist)&&d.hist.length<=10000&&Number.isSafeInteger(d.attempt)&&d.attempt>0);
 if(!sc)conf=setupRoster({sc:startSc,seed:d.seed,easy:!!x.easy,build:'custom',party:d.heroes,camp:freshCamp(d.heroes,id,!!x.legacy,mode,!!x.rangerLegacy),list:readDeck(d.heroes,d).list,customName:d.name});
 else{changeParty(between,d);conf=nextConfig(between,d.seed)}
 Object.assign(conf,{explain:true,detail:!!d.detail,attempt:d.attempt});
 choices=d.hist;
 let sim=game(conf),p=sim.next();
 for(let k of choices){check(Number.isInteger(k)&&!p.done&&p.value.opts[k]);S.fx=[];p=sim.next(k)}
 between=null;
 if(sc+1<x.chapters.length||x.prep){
 check(S.end?.win);between=conclude();between.camp.history=[...(conf.camp.history||[]),encodeChapter(conf,choices)]
 }
 }
 if(x.prep&&between.sc<=lastSc){
 changeParty(between,{...x.prep,heroes:x.prep.ids});
 if(x.prep.editor){validateHeroes(between.ids);editor=readDeck(between.ids,x.prep.editor)}
 }
 return {cfg:conf,hist:choices,rest:between,editor,sound}
 }finally{S=last}
}
document.addEventListener('change',async e=>{
 if(e.target.id!=='journalFile')return;
 const file=e.target.files?.[0];if(!file)return;
 try{
 if(file.size>500000)throw Error('Berkas terlalu besar untuk kampanye versi 0.6.');
 const copy=readCampaign(JSON.parse(await file.text()));
 resumeStory(copy);
 if(!saved)throw Error('Ruang penyimpanan browser tidak cukup. Simpan berkas cadanganmu.')
 }catch(err){popup('Periksa berkas kampanye','<p>'+attr(err.message)+'</p>'+btn('jr-archive','Kembali','choice'))}
})
