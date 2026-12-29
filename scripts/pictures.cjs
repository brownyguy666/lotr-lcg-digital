const fs=require('fs'),path=require('path'),{cards}=require('../src/content/loader.cjs').loadContentDataset();
const root='./assets/heroes',art='./assets/illustrations';
let ids=[],css='',webCss='',manifest=['number,title,file'],files=[];
cards.forEach((c,i)=>{
 if(c.category==='token')return;
 const filename=String(c.source.number).padStart(3,'0')+'.jpg';
 const file=i<12?path.join(root,c.name+'.jpg'):c.pack?path.join(art,c.pack,filename):path.join(art,filename);
 if(!c.pack)manifest.push([c.source.number,'"'+c.name.replaceAll('"','""')+'"',i<12?c.name+'.jpg':filename].join(','));
 if(i>=12&&!fs.existsSync(file))return;
 const bytes=fs.readFileSync(file);
 if(bytes[0]!==255||bytes[1]!==216)throw Error('Format harus JPEG · '+file);
 const webRel=i<12?'heroes/'+String(i).padStart(3,'0')+'.jpg':c.pack?'illustrations/'+c.pack+'/'+filename:'illustrations/'+filename;
 ids.push(i);
 files.push({src:file,webRel});
 css+='.artNo'+i+'{--pic:url("data:image/jpeg;base64,'+bytes.toString('base64')+'")}\n';
 webCss+='.artNo'+i+'{--pic:url("./web/'+webRel+'")}\n';
});
['mirkwood.jpg','anduin.jpg','dolguldur.jpg'].forEach((name,idx)=>{
 const file=path.join('./assets/arenas',name);
 if(!fs.existsSync(file))return;
 const bytes=fs.readFileSync(file);
 if(bytes[0]!==255||bytes[1]!==216)throw Error('Format arena harus JPEG · '+file);
 const webRel='arenas/'+name;
 files.push({src:file,webRel});
 css+='.arenaTex'+idx+'{--arena:url("data:image/jpeg;base64,'+bytes.toString('base64')+'")}\n';
 webCss+='.arenaTex'+idx+'{--arena:url("./web/'+webRel+'")}\n';
});
fs.writeFileSync('assets/illustrations/index.csv','\ufeff'+manifest.join('\r\n'));
function copyWeb(webDir){
 for(const dir of ['heroes','illustrations','arenas'])fs.mkdirSync(path.join(webDir,dir),{recursive:true});
 for(const item of files){
  const dst=path.join(webDir,item.webRel);
  fs.mkdirSync(path.dirname(dst),{recursive:true});
  fs.copyFileSync(item.src,dst);
 }
}
module.exports={css,webCss,ids,copyWeb}