
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
http.createServer((req,res)=>{
 if(!['/','/LOTR-v0.9.html','/LOTR-v0.8.1.html'].includes(req.url)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
 res.end(fs.readFileSync(path.join(__dirname,req.url==='/LOTR-v0.8.1.html'?'dist/LOTR-v0.8.1.html':'dist/LOTR-v0.9.html')))
}).listen(5197,'127.0.0.1',()=>console.log('http://127.0.0.1:5197/'));
