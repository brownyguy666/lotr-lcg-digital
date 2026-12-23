
const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8');
process.chdir(__dirname);fs.mkdirSync('dist',{recursive:true});
const pictures=require('./pictures.cjs'),lessons=require('./route.cjs'),audio=require('./audio.cjs');
let fonts='',license='';
for(let [family,weights] of [['Cinzel',[600]],['Alegreya',[600,700]],['Source Sans 3',[400,500,600,700]]]){
 let f=family.toLowerCase().replaceAll(' ','-'),base='./assets/fonts/'+f+'-';
 license+=family+'\n'+read(base+'LICENSE')+'\n';
 for(let w of weights)fonts+=`@font-face{font-family:'${family}';font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(base+'latin-'+w+'-normal.woff2').toString('base64')}) format('woff2');}`
}
license+='Three.js\n'+read('./assets/vendor/three-LICENSE')+'\n';
let grain=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150"><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".77" numOctaves="3"/></filter><rect width="100%" height="100%" filter="url(#grain)"/></svg>').toString('base64');
let html=`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>The Lord of the Rings · Solo & Kooperatif 1.0</title><style>${fonts}:root{--grain:url(data:image/svg+xml;base64,${grain})}${['base.css','table.css','hub.css','scenes.css','release.css','stage3d.css'].map(read).join('\n')}
${pictures.css}</style></head>
<body><canvas id="world" aria-hidden="true"></canvas><div id="app"></div><dialog id="modal"></dialog><aside hidden id="tip"></aside>
<script id="three-vendor">${read('assets/vendor/three.min.js')}</script>
<script id="audio-bank">${audio.script}</script>
<script>const data=${JSON.stringify(require('./cards.json')).replaceAll('<','\\u003c')};
${read('engine.js')}
${read('art.js')}
${read('coach.js')}
${read('ui.js')}
${read('table.js')}
const lessonData=${JSON.stringify(lessons)},painted=${JSON.stringify(pictures.ids)};
${read('hub.js')}
${read('scenes.js')}
${read('release.js')}
${read('stage3d.js')}
${read('audio.js')}
main8()
</script><!--
${license.replaceAll('--','- -')}
--></body></html>`;
fs.writeFileSync('dist/LOTR-v1.0.html',html);fs.writeFileSync('dist/index.html',html)
