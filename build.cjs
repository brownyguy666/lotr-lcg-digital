const fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process'),esbuild=require('esbuild'),read=p=>fs.readFileSync(p,'utf8');
process.chdir(__dirname);
fs.mkdirSync('dist',{recursive:true});

// 0. Compile & typecheck strict headless TypeScript (`content -> engine -> cards`)
execFileSync(process.execPath,[path.join(__dirname,'node_modules','typescript','bin','tsc'),'--noEmit'],{stdio:'inherit'});
esbuild.buildSync({
 entryPoints:['src/index.ts'],
 bundle:true,
 platform:'node',
 format:'cjs',
 target:'es2022',
 outfile:'dist/engine-v2.cjs'
});
const engineV2Browser=esbuild.buildSync({
 entryPoints:['src/index.ts'],
 bundle:true,
 platform:'browser',
 format:'iife',
 globalName:'EngineV2',
 target:'es2022',
 write:false
}).outputFiles[0].text+'\nif(typeof globalThis!=="undefined")globalThis.EngineV2=EngineV2;';

const {loadContentDataset}=require('./src/content/loader.cjs');
const {readHeadlessRuntimeSource}=require('./src/engine/runtime/loader.cjs');
const {readStage3DSource}=require('./src/client/table3d/loader.cjs');
const dataset=loadContentDataset({fresh:true});

const pictures=require('./scripts/pictures.cjs'),lessons=require('./scripts/route.cjs'),audio=require('./scripts/audio.cjs');
const webDir=path.join('dist','web');
fs.rmSync(webDir,{recursive:true,force:true});
fs.mkdirSync(path.join(webDir,'fonts'),{recursive:true});

let fonts='',webFonts='',fontUrls=[],license='';
for(let [family,weights] of [['Cinzel',[600]],['Alegreya',[600,700]],['Source Sans 3',[400,500,600,700]]]){
 let f=family.toLowerCase().replaceAll(' ','-'),base='./assets/fonts/'+f+'-';
 license+=family+'\n'+read(base+'LICENSE')+'\n';
 for(let w of weights){
  let fileName=`${f}-latin-${w}-normal.woff2`,srcPath=`${base}latin-${w}-normal.woff2`;
  fonts+=`@font-face{font-family:'${family}';font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(srcPath).toString('base64')}) format('woff2');}`;
  webFonts+=`@font-face{font-family:'${family}';font-weight:${w};font-display:swap;src:url("./web/fonts/${fileName}") format('woff2');}`;
  fs.copyFileSync(srcPath,path.join(webDir,'fonts',fileName));
  fontUrls.push('./web/fonts/'+fileName);
 }
}
license+='Three.js\n'+read('./assets/vendor/three-LICENSE')+'\n';

const STYLE_FILES=['base.css','table.css','hub.css','scenes.css','release.css','stage3d.css','online.css','chronicle.css','expansions.css'];
const grain=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150"><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".77" numOctaves="3"/></filter><rect width="100%" height="100%" filter="url(#grain)"/></svg>').toString('base64');
const cssBundle=STYLE_FILES.map(f=>read(path.join('src','client','styles',f))).join('\n');
const gameScript=`${engineV2Browser}
const data=${JSON.stringify(dataset).replaceAll('<','\\u003c')};
if(typeof globalThis!=="undefined")globalThis.data=data;
${readHeadlessRuntimeSource()}
${read('src/client/views/art.js')}
${read('src/client/table2d/coach.js')}
${read('src/client/table2d/solo-view.js')}
${read('src/client/table2d/coop-view.js')}
const lessonData=${JSON.stringify(lessons)},painted=${JSON.stringify(pictures.ids)};
${read('src/client/views/hub.js')}
${read('src/client/table2d/scenes.js')}
${read('src/client/views/release.js')}
${readStage3DSource()}
${read('src/client/audio/audio.js')}
${read('src/client/live/online.js')}
${read('src/client/views/chronicle.js')}
${read('src/client/views/expansions.js')}
main8()`;
const licenseComment=license.replaceAll('--','- -');

// 1. Standalone single-file offline bundle (100% self-contained, zero external requests)
const offlineHtml=`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>The Lord of the Rings · Solo & Kooperatif 1.6</title><style>${fonts}:root{--grain:url(data:image/svg+xml;base64,${grain})}${cssBundle}
${pictures.css}</style></head>
<body><canvas id="world" aria-hidden="true"></canvas><div id="app"></div><dialog id="modal"></dialog><aside hidden id="tip"></aside>
<script id="three-vendor">${read('assets/vendor/three.min.js')}</script>
<script id="audio-bank">${audio.script}</script>
<script>${gameScript}
</script><!--
${licenseComment}
--></body></html>`;
fs.writeFileSync('dist/LOTR-v1.0.html',offlineHtml);

// 2. Fast split-asset web + PWA bundle (<1 MB initial HTML + on-demand lazy assets)
fs.copyFileSync('assets/vendor/three.min.js',path.join(webDir,'three.min.js'));
for(const icon of ['icon.svg','icon-192.png','icon-512.png']){
 fs.copyFileSync(path.join('assets','pwa',icon),path.join(webDir,icon));
}
pictures.copyWeb(webDir);
audio.copyWeb(webDir);

const buildHash=crypto.createHash('sha256').update(cssBundle).update(gameScript).update(pictures.webCss).update(audio.webScript).digest('hex').slice(0,10);

const manifest={
 name:'The Lord of the Rings: The Card Game',
 short_name:'LOTR LCG',
 description:'Adaptasi digital Solo & Kooperatif The Lord of the Rings: The Card Game (Revised Edition) dengan meja 3D Three.js dan audio lengkap.',
 start_url:'./',
 scope:'./',
 display:'standalone',
 orientation:'any',
 background_color:'#050e14',
 theme_color:'#07151c',
 lang:'id',
 categories:['games','entertainment'],
 icons:[
  {src:'./web/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any maskable'},
  {src:'./web/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any maskable'},
  {src:'./web/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}
 ]
};
fs.writeFileSync('dist/manifest.webmanifest',JSON.stringify(manifest,null,2)+'\n');

const precache=['./','./index.html','./manifest.webmanifest','./web/three.min.js','./web/icon.svg','./web/icon-192.png','./web/heroes/000.jpg',...fontUrls];
const swSource=`const CACHE='lotr-lcg-${buildHash}';
const PRECACHE=${JSON.stringify(precache)};

self.addEventListener('install',e=>{
 e.waitUntil(caches.open(CACHE).then(c=>c.addAll(PRECACHE)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',e=>{
 e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>startsWithLotr(k)&&k!==CACHE).map(k=>caches.delete(k))))
   .then(()=>self.clients.claim())
 );
});
function startsWithLotr(k){return k.startsWith('lotr-lcg-')}

self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin!==self.location.origin)return;
 if(url.pathname.startsWith('/api/'))return;
 if(req.headers.has('range'))return;

 if(req.mode==='navigate'||url.pathname==='/'||url.pathname.endsWith('/index.html')){
  e.respondWith(
   fetch(req).then(res=>{
    if(res&&res.status===200){
     const copy=res.clone();
     caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});
    }
    return res;
   }).catch(()=>caches.match(req).then(r=>r||caches.match('./index.html')||caches.match('./')))
  );
  return;
 }

 e.respondWith(
  caches.match(req).then(hit=>hit||fetch(req).then(res=>{
   if(res&&res.status===200&&res.type==='basic'){
    const copy=res.clone();
    caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});
   }
   return res;
  }))
 );
});
`;
fs.writeFileSync('dist/sw.js',swSource);

const swRegister=`if('serviceWorker' in navigator&&(location.protocol==='https:'||/^(localhost|127\\.0\\.0\\.1)$/.test(location.hostname))){window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{})})}`;

const webHtml=`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#07151c"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><title>The Lord of the Rings · Solo & Kooperatif 1.6</title><link rel="manifest" href="./manifest.webmanifest"><link rel="icon" href="./web/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="./web/icon-192.png"><link rel="preload" as="image" href="./web/heroes/000.jpg"><style>${webFonts}:root{--grain:url(data:image/svg+xml;base64,${grain})}${cssBundle}
${pictures.webCss}</style></head>
<body><canvas id="world" aria-hidden="true"></canvas><div id="app"></div><dialog id="modal"></dialog><aside hidden id="tip"></aside>
<script id="three-vendor" src="./web/three.min.js"></script>
<script id="audio-bank">${audio.webScript}</script>
<script>${gameScript}
${swRegister}
</script><!--
${licenseComment}
--></body></html>`;
fs.writeFileSync('dist/index.html',webHtml);
