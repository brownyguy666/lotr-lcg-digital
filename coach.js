
function plain(s){
 if(C.some(c=>s===c.effect_summary||s===c.shadow_summary))return s||'';
 if(!s)return '';
 const terms=[['when revealed','saat dibuka'],['staging area','area ancaman'],['active location','lokasi aktif'],['encounter deck','dek pertemuan'],['shadow card','kartu bayangan'],['shadow effect','efek bayangan'],['discard pile','tumpukan buangan'],['in play','di meja'],['dari play','dari meja'],['ke play','ke meja'],['masuk play','masuk meja'],['meninggalkan play','meninggalkan meja'],['first player','pemain pertama'],['tiap pemain','kamu'],['pemain bertahan','kamu'],['menjadi prisoner','menjadi tawanan'],['prisoner','tawanan'],['player','pemain'],['resource token','penanda bekal'],['resource','bekal'],['pool-nya','persediaannya'],['poolnya','persediaannya'],['willpower','tekad'],['WP','tekad'],['threat','ancaman'],['attack-nya','serangannya'],['defense','pertahanan'],['attack','serangan'],['ATK','serangan'],['DEF','pertahanan'],['damage','luka'],['HP','nyawa'],['progress','kemajuan'],['character','karakter'],['hero','pahlawan'],['enemy','musuh'],['ally','sekutu'],['event','peristiwa'],['attachment','perlengkapan'],['location','lokasi'],['engagement check','pemeriksaan pertemuan'],['di-engage','dihadapi'],['engaged','terlibat'],['engage','berhadapan'],['quest','misi'],['phase','fase'],['round','ronde'],['commit','bergabung'],['undefended','tanpa pembela'],['defender','pembela'],['menjadi ready','menjadi siap'],['me-ready','menyiapkan'],['di-ready','disiapkan'],['ready','siap'],['exhausted','lelah'],['meng-exhaust','melelahkan'],['exhaust','lelahkan'],['draw','tarik'],['response','respons'],['action','aksi'],['travel','perjalanan'],['deck','dek'],['stage','tahap'],['objective','objektif'],['surge','buka satu kartu tambahan']];
 for(let [from,to] of terms)s=s.replace(new RegExp('\\b'+from+'\\b','gi'),t=>t[0]===t[0].toUpperCase()?to[0].toUpperCase()+to.slice(1):to);
 return s.replaceAll('Sneak Serangan','Sneak Attack').replaceAll('Quick Serangan','Quick Strike').replaceAll('Aksi dengan lelahkan','Lelahkan kartu ini untuk memakai aksi').replaceAll('Lelahkan kartu ini untuk memakai aksi kartu ini','Lelahkan kartu ini').replaceAll('menjadi lelahkan','menjadi lelah')
}
function advice(){
 if(!P)return ['Sesi selesai','Lihat riwayat untuk meninjau pilihanmu.'];
 let opts=P.opts.map(o=>o.c).filter(Boolean),get=i=>opts.find(by(i)),inHand=i=>S.hand.some(by(i)),h=heroes(),sel=P.sel||[],available=opts.filter(k=>!sel.includes(k));
 let suggest=(c,msg)=>[c.name,msg,c],a;
 if(P.mode==='start')return ['Periksa tanganmu',inHand(24)&&inHand(72)?'Simpan tangan ini. Sneak Attack dan Gandalf bisa menyingkirkan musuh dengan biaya hanya 1 bekal.':'Cari sekutu berbiaya 1 atau 2 untuk membantu misi dan bertahan. Bila tanganmu terlalu mahal, tukar semua kartu satu kali.'];
 if(P.mode==='pay')return ['Bayar otomatis','Bekal Aragorn dipakai terakhir agar ia masih bisa siap setelah ikut misi. Gunakan Atur sendiri jika ingin menabung pada pahlawan tertentu.'];
 if(P.mode==='window'){
 if(get(13)&&!S.hand.includes(get(13))&&P.title==='Awal misi')return suggest(get(13),'Lelahkan Faramir sebelum berangkat untuk menambah 1 tekad pada setiap karakter yang sudah di meja.');
 if(get(19))return suggest(get(19),S.hand.includes(get(19))?'Pasang pada pahlawan. Kamu bisa langsung memakai kartu ini untuk mendapat 2 bekal tambahan setiap ronde.':'Aktifkan sekarang untuk menambah 2 bekal tanpa melelahkan pahlawan.');
 if(S.phase===1&&get(20)&&h.some(by(0)))return suggest(get(20),'Pasang pada Aragorn untuk menaikkan tekadnya sebesar 2. Ia dapat ikut misi lalu siap kembali.');
 if(S.phase===1&&get(15)&&locations().length)return suggest(get(15),'Tambahkan kemajuan pada lokasi. Sekutu ini juga bisa menahan satu serangan berbahaya.');
 if(P.title==='Hasil misi'&&get(13)&&!get(13).t&&!S.hand.includes(get(13)))return suggest(get(13),'Lelahkan Faramir. Setiap peserta misi mendapat 1 tekad tambahan.');
 if(P.title==='Hasil misi'&&get(6)&&will()<=danger())return suggest(get(6),'Buang satu kartu yang sulit dimainkan untuk mendapat 1 tekad tambahan.');
 if(get(48)&&blockable().length)return suggest(get(48),'Hentikan serangan musuh paling kuat sebelum ia menyerang.');
 if(get(24)&&inHand(72)&&enemies().length)return suggest(get(24),'Panggil Gandalf dengan 1 bekal. Pilih musuh dengan sisa nyawa paling banyak 4 untuk mengalahkannya. Gandalf akan kembali ke tangan di akhir fase.');
 if(S.phase===1){
 a=opts.filter(c=>c.type==='Ally').sort((a,b)=>wp(b)-wp(a))[0];
 if(a)return suggest(a,'Sekutu ini dapat ikut misi atau membantu dalam pertempuran. Kamu juga boleh menyimpan bekal untuk ronde berikutnya.');
 return ['Simpan bekalmu','Bila tidak ada kartu yang berguna sekarang, lanjut ke misi. Bekal yang tersisa tidak hilang.']
 }
 if(P.title==='Serangan musuh')return ['Periksa luka','Jika luka menyamai sisa nyawa, karakter akan gugur. Pakai aksi pertahanan yang tersedia atau urungkan pilihan pembela.'];
 if(get(71))return suggest(get(71),'Siapkan pemakai perlengkapan ini untuk bertindak lagi.');
 }
 if(P.job==='quest'){
 let power=sum(sel,wp);
 if(power>=danger()+(S.q===124?1:3))return ['Kirim ke misi','Tekad sudah melampaui ancaman saat ini. Sisakan karakter siap untuk bertahan dan menyerang.'];
 a=[1,0,6].map(i=>available.find(by(i))).find(Boolean)||available.filter(c=>wp(c)>0).sort((a,b)=>wp(b)-wp(a))[0];
 if(a)return suggest(a,combo(a)||'Tambahkan '+wp(a)+' tekad. Usahakan melampaui ancaman area karena kartu baru bisa menambah ancaman.');
 }
 if(P.job==='attack'){
 let need=life(P.enemy)+def(P.enemy)-sum(sel,c=>atk(c,P.enemy));
 if(need>0&&available.length)return suggest(available.sort((a,b)=>atk(b,P.enemy)-atk(a,P.enemy))[0],'Butuh '+need+' serangan lagi untuk mengalahkan '+P.enemy.name+'. Kerusakan yang tidak mematikan tetap bertahan.');
 if(need<=0)return ['Serang sekarang','Seranganmu cukup untuk mengalahkan musuh. Simpan karakter siap lainnya.']
 }
 if(P.title==='Bertahan'){
 a=opts.sort((a,b)=>(a.type==='Ally'?-3:0)-(b.type==='Ally'?-3:0)||def(b)-def(a))[0];
 if(a)return suggest(a,'Perkiraan '+Math.max(0,atk(P.enemy)-def(a))+' luka sebelum bayangan terbuka. '+(life(a)<=atk(P.enemy)-def(a)?'Karakter ini akan gugur, tetapi pahlawanmu terlindungi.':'Bayangan dapat memperkuat serangan.'))
 }
 if(['Gandalf\'s Map','Dungeon Torch','Shadow Key'].includes(P.title)){let a=opts.filter(h=>h.a.filter(restricted).length<2);if(a.length)return suggest(a.sort((x,y)=>P.title==='Shadow Key'?life(y)-life(x):atk(x)-atk(y))[0],'Pilih pahlawan dengan tempat perlengkapan yang masih kosong agar objektif lain tetap dibawa.')}
 if(P.title==='Pilih lokasi'&&get(90))return suggest(get(90),'Siapkan kembali satu karakter yang sudah lelah dan kurangi ancaman area ronde depan.');
 if(P.title==='Hadapi musuh')return ['Periksa ambang','Lewati jika ingin menghindari musuh tambahan. Musuh yang memenuhi ambang tetap mendekat secara otomatis, kecuali di Anduin tahap kedua.'];
 if(P.title==='Pilih laba-laba'&&get(75))return suggest(get(75),'Cari Ungoliant’s Spawn sekarang agar kamu bisa mengalahkannya untuk menang.');
 if(P.title==='Sneak Attack'&&get(72))return suggest(get(72),'Pilih efek masuknya. Gandalf kembali ke tangan pada akhir fase jika masih di meja.');
 if(P.title==='Gandalf'&&(a=opts.find(c=>life(c)<=4)))return suggest(a,'Empat luka langsung mengalahkan musuh ini.');
 if(['Théodred','Steward of Gondor',"Celebrían's Stone"].includes(P.title)&&get(0))return suggest(get(0),'Bekal membantu Aragorn siap lagi setelah ikut misi. Celebrían’s Stone juga memberinya ikon Spirit.');
 return [P.title,plain(P.desc)]
}
function advise(){
 let [name,txt,c]=advice(),k=c?optionFor(c):-1;
 popup('Saran langkah','<h3>'+name+'</h3><p>'+txt+'</p>'+(k>=0?btn('o'+k,'Pilih '+name+icon('next'),'primary'):'')+btn('close','Kembali ke meja','choice'))
}
