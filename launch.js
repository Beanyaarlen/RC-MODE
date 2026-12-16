import {readFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
import {adapters,serve} from './host.js';

async function choose(){
  if(process.argv.includes('--loopback'))return null;
  const list=adapters();
  if(list.length===1)return list[0];
  if(!list.length)return null;
  console.log('Pilih jaringan yang sama dengan temanmu.');
  list.forEach(({name,address},i)=>console.log('  '+(i+1)+'. '+name+'  ('+address+')'));
  console.log('  0. Hanya PC ini');
  const prompt=createInterface({input:process.stdin,output:process.stdout});
  try{
    while(true){
      const answer=(await prompt.question('Nomor jaringan [1] > ')).trim()||'1';
      if(/^\d+$/.test(answer)&&Number(answer)<=list.length)return list[Number(answer)-1]||null;
    }
  }finally{prompt.close()}
}
async function launch(){
  console.log('\n  Y O R U   D R I V E     /     AOBA CITY     /     WI-FI\n');
  const html=readFileSync(join(dirname(process.argv[1]),'index.html'),'utf8');
  const network=await choose();
  let host;
  for(let port=8787;port<8797;port++){
    try{host=await serve({html,network,port});break}
    catch(err){if(err.code!=='EADDRINUSE'||port===8796)throw err}
  }
  if(network)console.log('  Jaringan      '+network.name+'\n  Untuk teman   '+host.link);
  else console.log('  HANYA PC INI. Untuk bermain di beberapa PC, sambungkan ke Wi-Fi\n  dengan IPv4 lokal, lalu jalankan ulang. Bisa uji dengan dua browser.');
  console.log('  Untuk host    '+host.localLink+'\n  PIN           '+host.pin+
    '\n\n  Buka tautan host di Chrome atau Edge jika browser belum terbuka.'+
    '\n  Bagikan tautan teman hanya di jaringan pribadi yang kamu percaya.'+
    '\n  Biarkan jendela ini terbuka selama main. Ctrl+C untuk berhenti.\n');
  if(process.platform==='win32'&&process.argv.includes('--open')){
    const start=spawn('explorer.exe',[host.localLink],{detached:true,stdio:'ignore',windowsHide:true});
    start.on('error',()=>console.log('Buka tautan host secara manual.'));start.unref();
  }
  const stop=()=>host.close().then(()=>process.exit(0));
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
launch().catch(err=>{
  console.error('Server tidak dapat dibuka.',err.code==='ENOENT'?'Letakkan index.html di samping host.cjs.':
    err.code==='EADDRINUSE'?'Port 8787 sampai 8796 sedang dipakai. Tutup server lama.':err.message);
  process.exitCode=1;
});
