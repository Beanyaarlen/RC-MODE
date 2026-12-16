// Publish only the release HTML and LAN download. Nothing is uploaded here.
import {mkdirSync,readdirSync,readFileSync as read,writeFileSync as write} from 'node:fs';
import {zipSync,unzipSync} from 'fflate';
import {strict as assert} from 'node:assert';

function zip(entries){
  const data=zipSync(entries,{level:6});
  const decoded=unzipSync(data);
  assert.deepEqual(Object.keys(decoded).sort(),Object.keys(entries).sort());
  for(const [name,input] of Object.entries(entries))assert.ok(Buffer.from(decoded[name]).equals(input),name);
  return Buffer.from(data);
}
function collect(root,pattern){
  const files={};
  for(const item of readdirSync(root,{withFileTypes:true})){
    const path=root+'/'+item.name;
    if(item.name.startsWith('.'))continue;
    if(item.isDirectory())Object.assign(files,collect(path,pattern));
    else if(item.isFile()&&pattern.test(item.name))files[path]=read(path);
  }
  return files;
}

const ready={};
for(const file of ['BACA DULU.txt','Main Bareng.cmd','host.cjs','index.html']){
  ready['Yoru Wi-Fi/'+file]=read('Yoru Wi-Fi/'+file);
}
const cwd=process.cwd();
const paths=[cwd,JSON.stringify(cwd).slice(1,-1),cwd.replaceAll('\\','/')];
for(const [name,data] of Object.entries(ready)){
  assert.ok(!paths.some(path=>data.includes(path)),'Local path in '+name);
}
const zipFile='Yoru-WiFi.zip';
const lan=zip(ready);
const raw=ready['Yoru Wi-Fi/index.html'].toString('utf8');
assert.ok(raw.includes('<!--LAN-->')&&!raw.includes('<meta name="yoru-lan"'));
const page=Buffer.from(raw.replace('<!--LAN-->','<meta name="yoru-pages" content="1">'));
const pages='GitHub Pages/';
mkdirSync(pages,{recursive:true});
write(pages+'index.html',page);
write(pages+zipFile,lan);
const files={
  ...collect('src',/\.(?:js|css|html|cmd|txt)$/),
  ...collect('tests',/\.m?js$/),
  ...collect('assets',/\.(?:jpg|hdr)$/),
  ...collect('licenses',/\.txt$/)
};
for(const file of ['README.md','Wi-Fi.md','Sistem.md','Drift.md','Kemudi.md','build.mjs','package-wifi.mjs','map.mjs','package.json','package-lock.json','.gitignore']){
  files[file]=read(file);
}
const source=zip(files);
write('Yoru Drive - Kode Sumber 2.5 Wi-Fi.zip',source);
console.log('Verified',Object.keys(files).length,'source files,',Object.keys(ready).length,'LAN files.');
console.log('GitHub Pages/index.html + GitHub Pages/'+zipFile+' • '+(lan.length/1e6).toFixed(2)+' MB download');
