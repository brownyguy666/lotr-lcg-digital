// One action may resolve multiple events. Keep presentation independent from game state.
let sceneLayer,sceneTimer,lastScenes=[],sceneBus,noiseBed;
paths.replay8='M3 4v6h6M3 10a9 9 0 1 1 1.3 7M10 9l5 3-5 3Z';
function sceneButton(){return util('replay-scene','replay8','Putar ulang efek terakhir')}
function clearScene(){
 clearTimeout(sceneTimer);sceneLayer?.remove();sceneLayer=null;
 sceneBus?.disconnect();sceneBus=null
}
function forgetScenes(){clearScene();lastScenes=[]}
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearScene()});
document.addEventListener('pointerdown',clearScene,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sceneLayer){e.preventDefault();clearScene()}else if(e.key==='Enter'||e.key===' ')clearScene()},true);
function resolveWithScenes(run){
 const events=[];
 sceneListener=e=>events.push(e);
 try{run()}finally{sceneListener=null}
 if(S.end)events.push({kind:S.end.win?'win':'loss'});
 if(!document.body?.append)return;
 try{
  clearScene();
  const chosen=selectScenes(events);
  if(chosen.length){lastScenes=chosen;presentScenes(chosen)}
  else if(events.length)scoreScene(events[0])
 }catch(error){console.warn('Efek dilewati',error)}
}
function selectScenes(events){
 // One primary result plus a transition. Never announce a wound twice.
 const priority=['strike','defend','hurt','heal','travel','guard','engage','shadow','reveal'];
 const first=priority.map(k=>events.find(e=>e.kind===k)).find(Boolean);
 const end=['win','loss','explore','quest','refresh'].map(k=>events.find(e=>e.kind===k)).find(Boolean);
 const chosen=[first,end].filter(Boolean);
 if(first?.kind==='hurt'||first?.kind==='heal'){
  const same=events.filter(e=>e.kind===first.kind);
  if(same.length>1)chosen[0]={...first,others:same.slice(1)}
 }
 return chosen
}
function replayScene(){
 if(lastScenes.length)presentScenes(lastScenes);
 else popup('Putar ulang efek','<p>Belum ada adegan untuk diputar ulang. Coba setelah bertempur, terluka, atau berpindah lokasi.</p>'+btn('close','Kembali','primary'))
}
function previewScene(){
 const hero=publicFace(C[0]),enemy=publicFace(C[87]);
 presentScenes([{kind:'defend',sources:[enemy],guards:[hero],card:hero,power:3,armor:2,amount:1},
 {kind:'strike',sources:[publicFace(C[3]),publicFace(C[4])],guards:[],card:enemy,power:5,armor:1,amount:4,bow:true},
 {kind:'heal',card:hero,amount:1},{kind:'travel',card:publicFace(C[90])}],true)
}
const sceneLabels={
 guard:['shield','Pembela siap'],engage:['combat','Musuh mendekat'],shadow:['eye','Efek bayangan'],
 reveal:['cards','Kartu terungkap'],heal:['leaf','Pemulihan'],hurt:['heart','Terluka'],
 travel:['mount','Perjalanan'],explore:['flag','Lokasi dijelajahi'],quest:['flag','Tahap misi baru'],
 refresh:['sun','Pergantian ronde'],win:['star','Kemenangan'],loss:['shield','Kekalahan']
};
function sceneSeal(c){
 const art=c&&hasImage(c);
 const mark=c&&C[c.i]&&trait(C[c.i],'Spider')?'spider':c?.type==='Enemy'?'combat':'shield';
 return '<span class="fxSeal '+(art?'artNo'+c.i:'')+'">'+(art?'':icon(mark))+'</span>'
}
function sceneMarkup(e){
 const name=c=>attr(c?.name||''),c=e.card;
 if(e.sources){
  const attacking=e.kind==='strike',guarded=e.guards.length>0;
  const label=attacking?(e.sources.length>1?'Serangan bersama':e.bow?'Serangan jarak jauh':'Serangan'):(guarded?'Bertahan':'Tanpa pembela');
  const result=e.amount?e.amount+' luka'+(e.guards.length>1?' · '+name(c):'')+(c.hp!=null&&e.amount>=c.hp?(attacking?' · Musuh kalah':' · Gugur'):''):'0 luka';
  const team=(cards,side)=>'<div class="fxTeam '+side+'"><div>'+cards.slice(0,3).map(sceneSeal).join('')+'</div><strong>'+cards.map(name).join(' + ')+'</strong></div>';
  return '<small>'+label+'</small><div class="fxDuel">'+team(e.sources,'fxFrom')+
  '<div class="fxHit">'+icon(attacking?(e.bow?'bow':'sword'):guarded?'shield':'combat')+'<i></i></div>'+
  team(guarded?e.guards:[c],'fxTo')+'</div><div class="fxMath">'+icon('sword')+e.power+' − '+icon('shield')+e.armor+' = <b>'+result+'</b></div>'
 }
 const [mark,label]=sceneLabels[e.kind];
 const changes=[e,...(e.others||[])].map(item=>name(item.card)+' '+(e.kind==='heal'?'+':'−')+item.amount+' HP').join(' · ');
 const health=['heal','hurt'].includes(e.kind);
 const title=health?changes:name(c)||({refresh:'Ronde berikutnya',win:'Misi berhasil',loss:'Misi berakhir'})[e.kind]||label;
 const road=['travel','explore'].includes(e.kind)?'<svg class="fxRoad" viewBox="0 0 320 32"><circle cx="5" cy="23" r="4"/><path d="M5 23Q55 -10 135 18T315 8" pathLength="100"/><circle cx="315" cy="8" r="4"/></svg>':'';
 return '<small>'+label+'</small><div class="fxMark">'+icon(mark)+'</div><strong>'+title+'</strong>'+road
}
function presentScenes(list,demo=false){
 clearScene();
 if(!list.length||document.hidden||(demo&&!modal.open))return;
 const [e,...rest]=list;
 const still=!prefs.motion||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const layer=sceneLayer=document.createElement('div');
 layer.setAttribute('role','status');
 layer.title='Klik untuk melewati efek';
 layer.className='fxBand fx-'+e.kind+(e.amount&&e.sources?' fxWound':'')+(still?' fxStill':'')+(e.bow?' fxBow':'');
 const sparks=Array.from({length:16},(_,i)=>'<i style="--dir:'+i*22.5+'deg;--far:'+(42+i%5*14)+'px"></i>').join('');
 layer.innerHTML='<div class="fxSky"></div><div class="fxBody">'+sceneMarkup(e)+'</div><div class="fxSparks">'+sparks+'</div>'+(demo?'<span class="fxDemo">Pratinjau</span>':'');
 (modal.open?modal:document.body).append(layer);
 scoreScene(e);
 sceneTimer=setTimeout(()=>{if(sceneLayer===layer)presentScenes(rest,demo)},e.sources?2050:1650)
}

// Offline foley. Each cue has its own output bus so an interrupted action falls silent.
function scoreScene(e){
 if(!sound||!prefs.sfx||!prefs.volume||document.hidden)return;
 try{
  audioCtx??=new AudioContext();
  const ac=audioCtx,t=ac.currentTime+.012,bus=sceneBus=ac.createGain();
  bus.connect(ac.destination);bus.gain.value=Math.min(1,prefs.volume/100)*.52;
  function envelope(source,output,delay,len,peak,attack=.006){
   const g=ac.createGain(),at=t+delay;
   g.gain.setValueAtTime(.0001,at);
   g.gain.exponentialRampToValueAtTime(peak,at+attack);
   g.gain.exponentialRampToValueAtTime(.0001,at+len);
   output.connect(g);g.connect(bus);source.start(at);source.stop(at+len+.01)
  }
  function note(hz,to,at,len,gain,wave='sine'){
   const o=ac.createOscillator();o.type=wave;
   o.frequency.setValueAtTime(hz,t+at);o.frequency.exponentialRampToValueAtTime(to,t+at+len);
   envelope(o,o,at,len,gain)
  }
  function brush(hz,to,at,len,gain,attack=.01){
   if(!noiseBed){
    noiseBed=ac.createBuffer(1,Math.ceil(ac.sampleRate*2),ac.sampleRate);
    const samples=noiseBed.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
   }
   const src=ac.createBufferSource(),filter=ac.createBiquadFilter();
   src.buffer=noiseBed;filter.type='bandpass';filter.Q.value=1;
   filter.frequency.setValueAtTime(hz,t+at);filter.frequency.exponentialRampToValueAtTime(to,t+at+len);
   src.connect(filter);envelope(src,filter,at,len,gain,attack)
  }
  const ring=(hz,at)=>[1,1.51,2.54,4.13].forEach((f,i)=>note(hz*f,hz*f*.985,at,.82-i*.14,.16/(1+i)));
  const step=at=>{brush(520,120,at,.24,.7);note(122,43,at,.21,.34)};
  const chord=tones=>tones.forEach((hz,i)=>{note(hz,hz,i*.14,.94,.17,'triangle');note(hz*2,hz*2,i*.14,.51,.038)});
  const injury=at=>{brush(940,85,at,.46,.63);note(154,36,at,.4,.52);note(92,45,at+.22,.32,.29)};
  switch(e.kind){
   case 'strike':case 'defend':
    if(e.bow){note(490,98,.05,.33,.22,'triangle');brush(4500,620,.05,.39,.41,.08)}
    else brush(290,3800,0,.53,.94,.26);
    step(.34);brush(5400,960,.34,.25,.45);
    if(e.guards.length||e.armor)ring(e.kind==='defend'?415:590,.34);
    if(e.amount)injury(.52);break;
   case 'guard':step(0);ring(320,.09);break;
   case 'hurt':injury(.09);break;
   case 'heal':chord([440,659,880,1109]);break;
   case 'travel':brush(390,1550,0,1.52,.31,.41);step(.08);step(.45);step(.84);chord([196,294,392]);break;
   case 'explore':case 'quest':chord([294,440,587,740]);break;
   case 'win':chord([294,370,440,587,740,880]);break;
   case 'loss':chord([220,165,131,110]);break;
   case 'shadow':case 'engage':brush(950,120,0,.84,.74,.13);note(129,48,0,.86,.31,'triangle');break;
   case 'progress':case 'refresh':case 'ability':chord([330,494]);break;
   default:brush(3200,760,0,.26,.4,.036);brush(840,220,.09,.21,.49)
  }
 }catch(error){console.warn('Audio tidak tersedia',error)}
}
