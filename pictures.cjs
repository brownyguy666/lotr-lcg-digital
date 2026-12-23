const fs=require('fs'),path=require('path'),{cards}=require('./cards.json');
const root='./assets/heroes',art='./assets/illustrations';
let ids=[],css='',manifest=['number,title,file'];
cards.forEach((c,i)=>{
 const filename=String(c.source.number).padStart(3,'0')+'.jpg';
 const file=i<12?path.join(root,c.name+'.jpg'):path.join(art,filename);
 manifest.push([c.source.number,'"'+c.name.replaceAll('"','""')+'"',i<12?c.name+'.jpg':filename].join(','));
 if(i>=12&&!fs.existsSync(file))return;
 const bytes=fs.readFileSync(file);
 if(bytes[0]!==255||bytes[1]!==216)throw Error('Format harus JPEG · '+file);
 ids.push(i);css+='.artNo'+i+'{--pic:url("data:image/jpeg;base64,'+bytes.toString('base64')+'")}\n';
});
['mirkwood.jpg','anduin.jpg','dolguldur.jpg'].forEach((name,idx)=>{
 const file=path.join('./assets/arenas',name);
 if(!fs.existsSync(file))return;
 const bytes=fs.readFileSync(file);
 if(bytes[0]!==255||bytes[1]!==216)throw Error('Format arena harus JPEG · '+file);
 css+='.arenaTex'+idx+'{--arena:url("data:image/jpeg;base64,'+bytes.toString('base64')+'")}\n';
});
fs.writeFileSync('assets/illustrations/index.csv','\ufeff'+manifest.join('\r\n'));
module.exports={css,ids}
