const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const files = new Map([
  ['/', 'LOTR-v1.0.html'],
  ['/LOTR-v1.0.html', 'LOTR-v1.0.html'],
  ['/LOTR-v0.9.html', 'LOTR-v0.9.html'],
  ['/LOTR-v0.8.1.html', 'LOTR-v0.8.1.html']
]);

http.createServer((req, res) => {
  const file = files.get(req.url);
  if (!file) {
    res.writeHead(404).end();
    return;
  }
  fs.readFile(path.join(__dirname, '..', 'dist', file), (err, content) => {
    if (err) {
      res.writeHead(404).end('Berkas game belum tersedia.');
      return;
    }
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end(content);
  });
}).listen(5197,'127.0.0.1',()=>console.log('http://127.0.0.1:5197/LOTR-v1.0.html'));
