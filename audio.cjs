const fs = require('fs');
const path = require('path');

const baseDir = path.join(__dirname, 'assets', 'audio');
const folders = ['music', 'ambience', 'sfx'];
const bank = {};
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
    bank[id] = buf.toString('base64');
    keys.push(id);
  }
}

const script = 'window.__AUDIO_BANK=' + JSON.stringify(bank).replaceAll('<', '\\u003c') + ';';
module.exports = { script, count: keys.length, keys };
