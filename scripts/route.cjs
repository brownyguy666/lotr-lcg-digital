const {loadContentDataset}=require('../src/content/loader.cjs'),{readHeadlessRuntimeSource}=require('../src/engine/runtime/loader.cjs');
module.exports=new Function('data',readHeadlessRuntimeSource()+`
function settings(n){
 const second=n===2?[11,3,4]:trios[5];
 const seats=[trios[4],second,[3,5,7],[2,8,10]].slice(0,n);
 return {
  lesson8:true,sc:0,first:0,seed:{2:242,3:24,4:252}[n],easy:true,detail:false,
  seats:seats.map(ids=>({ids,list:buildDeck(ids),auto:true,name:'Otomatis'}))
 }
}
let scripts={};
for(let n of [2,3,4]){
 const fighter=n===2?1:2,receiver=n===2?0:2;
 let config=settings(n),it=coop.game(config),v=it.next().value,steps=[];
 while(v&&steps.length<95){
 let {p,title:t,opts:a,sel=[],mode:m}=v;
 let idx=i=>a.findIndex(o=>o.c?.i===i),k=0,tip='',custom='';
 if(m==='hand')tip='Lihat enam kartu milikmu. Kamu boleh menukar semuanya sekali. Untuk latihan, simpan tangan ini.';
 else if(t==='Persiapan'){
 if(!p&&idx(15)>=0&&!S.team.some(by(15))){k=idx(15);tip='Setiap hero kini punya 2 bekal dan kamu menarik satu kartu. Mainkan Snowbourn Scout seharga 1 bekal Leadership.'}
 else if(p===1&&idx(11)>=0){k=idx(11);tip='Bantu rekan. Lelahkan Beravor agar pemain pilihanmu menarik 2 kartu. Legolas harus tetap siap.'}
 else if(n===2&&p===1)tip='Beravor sudah lelah. P1 menerima dua kartu di tangannya sendiri. Sisakan Gimli dan Legolas untuk menyerang.';
 else tip=['Scout memberi 1 kemajuan di lokasi. Bekal yang tersisa boleh disimpan.','Beravor lelah. Dua kartu masuk langsung ke tangan P3 dan hanya terlihat olehnya.','Periksa 9 kartu di tanganmu. Dua tambahan berasal dari Beravor. Simpan bekal untuk ronde depan.','Simpan bekalmu. Saat semua siap, giliran kembali ke P1 untuk memilih peserta misi.'][p]
 }
 else if(t.startsWith('Bayar'))tip='Gunakan pembayaran otomatis. Pemain membayar dari hero miliknya sendiri yang cocok bidangnya.';
 else if(t==='Snowbourn Scout'){k=idx(90);tip='Taruh 1 kemajuan di Old Forest Road. Nanti kita akan menjelajahi lokasi ini.'}
 else if(t==='Beravor'){k=a.findIndex(o=>o.v===receiver);tip='Pilih P'+(receiver+1)+' untuk menerima dua kartu. Kartu itu diambil dari deknya sendiri.'}
 else if(t==='Pilih peserta misi'){
 const ids=[[6,1,0],n===2?[]:[9],[5,7],[10]][p],i=ids.find(i=>!sel.some(c=>c.i===i));
 if(i!=null){k=idx(i);tip=({6:'Éowyn menyumbang 4 tekad. Pilih dia dahulu.',1:'Pilih Théodred. Setelah timnya berangkat, ia bisa memberi 1 bekal kepada peserta misi.',0:'Kirim Aragorn. Kemampuannya akan membuatnya siap membela lagi.',9:'Kirim Denethor saja. Sisakan Legolas untuk memanah musuh rekan.',5:'Thalin dapat melukai musuh yang baru terungkap saat ia ikut misi.',7:'Tambahkan 1 tekad Eleanor. Sisakan Gimli untuk menyerang.',10:'Glorfindel menyumbang 3 tekad. Simpan dua hero lain untuk tempur.'})[i]}
 else if(n===2&&p===1)tip='P1 menyumbang 7 tekad. Kirim tanpa peserta dari P2 supaya Gimli dan Legolas siap bertempur.';
 else tip='Konfirmasi pilihan. Karakter yang dikirim akan lelah, kecuali ada efek yang menyiapkannya lagi.'
 }
 else if(t==='Théodred'){k=idx(0);tip='Berikan 1 bekal kepada Aragorn karena ia ikut misi. Nanti bekal ini bisa dipakai untuk menyiapkannya.'}
 else if(t==='Aragorn')tip='Bayar 1 bekal. Aragorn tetap menyumbang tekad sambil siap menggunakan Sentinel.';
 else if(t==='Hasil misi')tip='Tim punya '+will()+' tekad menghadapi '+danger()+' ancaman. Selisih '+(will()-danger())+' menjadi kemajuan. Setiap pemain boleh bertindak sebelum hasil disahkan. Kali ini lewatkan.';
 else if(t==='Pilih lokasi'){k=a.findIndex(o=>o.c?.i===90&&o.c.p===1);tip='P1 memutuskan perjalanan. Pilih Old Forest Road yang sudah memiliki 1 kemajuan dari Scout.'}
 else if(t==='Old Forest Road'){k=idx(6);tip='Setelah tiba, P1 boleh menyiapkan satu karakter miliknya. Pilih Éowyn.'}
 else if(t==='Hadapi musuh'){
  k=p===fighter?idx(87):a.findIndex(o=>o.v===null);
  tip=p===fighter?'Ambil Forest Spider. Serangannya bertambah menjadi 3 ronde ini. P1 akan membantu bertahan.':'Lewati agar P'+(fighter+1)+' bisa mengambil Forest Spider.';
 }
 else if(t==='Bertahan'){k=a.findIndex(o=>o.v===null);tip='Lewati pembela sendiri untuk meminta Sentinel. Tanpa bantuan, satu hero P'+(fighter+1)+' menanggung seluruh luka.'}
 else if(t==='Bantu dengan Sentinel'){k=idx(0);tip='P1, gunakan Sentinel Aragorn untuk membela P'+(fighter+1)+'. Pertahanan 2 menahan sebagian serangan 3.'}
 else if(t==='Pilih musuh'){
  k=p===fighter?idx(87):a.findIndex(o=>o.v===null);
  tip=p===fighter?'Pilih Forest Spider sebagai sasaran serangan bersama.':'Legolas bisa menyerang sendiri, tetapi lewatkan sekarang agar ia dapat bergabung dengan Gimli.'
 }
 else if(t==='Pilih penyerang'){
  if(!sel.length){k=idx(3);tip='Pilih Gimli. Dua serangannya saja belum cukup untuk mengalahkan laba-laba.'}
  else if(n===2&&sel.length===1){k=idx(4);tip='Tambahkan Legolas dengan 3 serangan. Keduanya milik P2.'}
  else tip=n===2?'Konfirmasi serangan. Total 5 dikurangi pertahanan 1 memberi 4 luka.':'Konfirmasi Gimli. Sekarang giliran rekan yang punya Ranged.'
 }
 else if(t==='Bantu dengan Ranged'){k=sel.length?0:idx(4);tip=sel.length?'Gimli 2 + Legolas 3 − pertahanan musuh 1 = 4 luka. Konfirmasi serangan bersama.':'P2, kirim Legolas untuk membantu P3. Ranged mengizinkannya menyerang melintasi area pemain.'}
 else if(t==='Legolas')tip='Forest Spider kalah. Tambahkan 2 kemajuan dari Legolas. Bersama kemajuan Scout, Old Forest Road selesai.';
 else if(t==='Sebelum serangan')tip='Saatnya merespons sebelum serangan musuh. Simpan kartu agar kita bisa mencoba Sentinel.';
 else if(t==='Serangan balasan')tip='Aragorn menanggung 1 luka. Sekarang simpan Legolas dan Gimli untuk menyerang bersama.';
 else if(m==='graduated'){if(S.fight.length||S.loc||S.first!==1||!S.team.some(h=>h.i===0&&h.d===1)||S.progress!==({2:1,3:1,4:3})[n])throw Error(JSON.stringify(S.log.slice(-10)));break}
 else if(t==='Strength of Will'){k=a.findIndex(o=>o.v===null);tip='Kamu bisa menambah 2 kemajuan sekarang. Lewati agar nanti terlihat bagaimana Legolas menyelesaikan lokasi.'}
 else if(t==='Swift Strike'){k=a.findIndex(o=>o.v===null);tip='Kamu bisa melukai musuh setelah Aragorn membela. Lewati untuk mencoba serangan bersama Gimli dan Legolas.'}
 else throw Error('Pilihan latihan belum memiliki panduan: '+t)
 if(!a[k])throw Error(t+' '+k);steps.push({p,t,k,tip});v=it.next(k).value
 }
 if(v?.mode!=='graduated')throw Error('Rute tidak selesai');
 scripts[n]={config,steps};
 console.log(n,steps.length,S.progress,S.players.map(s=>s.threat));
}
return scripts`)(loadContentDataset());
