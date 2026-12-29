const fs = require('fs');
const path = require('path');

const baseDir = path.join(__dirname, '..', 'assets', 'audio');
const folders = ['music', 'ambience', 'sfx'];
const bank = {};
const urls = {};
const files = [];
const keys = [];

for (const sub of folders) {
  const dir = path.join(baseDir, sub);
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir).sort()) {
    if (!/\.mp3$/i.test(name)) continue;
    const full = path.join(dir, name);
    const buf = fs.readFileSync(full);
    const isId3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
    const isSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
    if (!isId3 && !isSync) throw new Error('Format audio harus MP3 · ' + full);
    const id = path.basename(name, path.extname(name));
    const webRel = 'audio/' + sub + '/' + name;
    bank[id] = buf.toString('base64');
    urls[id] = './web/' + webRel;
    files.push({ src: full, webRel });
    keys.push(id);
  }
}

const script = 'window.__AUDIO_BANK=' + JSON.stringify(bank).replaceAll('<', '\\u003c') + ';';
const webScript = 'window.__AUDIO_URLS=' + JSON.stringify(urls).replaceAll('<', '\\u003c') + ';';

function copyWeb(webDir) {
  for (const sub of folders) fs.mkdirSync(path.join(webDir, 'audio', sub), { recursive: true });
  for (const item of files) fs.copyFileSync(item.src, path.join(webDir, item.webRel));
}

module.exports = { script, webScript, count: keys.length, keys, copyWeb };
