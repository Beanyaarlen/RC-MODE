import {readFileSync as read,writeFileSync as write,readdirSync,mkdirSync} from 'node:fs';
import { build } from 'esbuild';
import {isBuiltin} from 'node:module';
import {resolve,dirname,relative,sep} from 'node:path';
// Resolve within the project without probing unrelated ancestor directories.
const localModules={name:'local-modules',setup(context){
  context.onResolve({filter:/.*/},args=>{
    let path;
    if(args.kind==='entry-point')path=resolve(args.path);
    else if(args.path==='three')path=resolve('node_modules/three/build/three.module.js');
    else if(args.path.startsWith('three/'))path=resolve('node_modules',args.path);
    else if(args.path.startsWith('.'))path=resolve(dirname(args.importer),/\.m?js$/.test(args.path)?args.path:args.path+'.js');
    else if(context.initialOptions.platform==='node'&&args.path==='ws')path=resolve('node_modules/ws/wrapper.mjs');
    else if(context.initialOptions.platform==='node'&&(isBuiltin(args.path)||['bufferutil','utf-8-validate'].includes(args.path)))return {path:args.path,external:true};
    else throw Error('Unknown module '+args.path);
    // Avoid embedding the Windows user name or project path in the
    // CommonJS factory names and module comments in the portable host.
    const id=relative(process.cwd(),path).split(sep).join('/');
    if(id.startsWith('../'))throw Error('Module outside the project');
    return {path:id,namespace:'local'};
  });
  context.onLoad({filter:/.*/,namespace:'local'},args=>({contents:read(args.path,'utf8'),loader:'js'}));
}};
import { cityMap } from './map.mjs';
import {drive} from './tests/drive.mjs';
import {driveHaru,dynamicHaruKeys} from './tests/haru.mjs';
const wifi=process.argv.includes('--wifi'),test=process.argv.includes('--test');
const txt=path=>read(path,'utf8');
const b64=path=>read(path).toString('base64');
const font=(pkg,file)=>b64('node_modules/'+pkg+'/files/'+file+'.woff2');
const barlow='@fontsource/barlow-condensed',jakarta='@fontsource-variable/plus-jakarta-sans',raj='@fontsource/rajdhani',jp='@fontsource/noto-sans-jp';
const source=readdirSync('src').filter(x=>x.endsWith('.js')||x.endsWith('.html')).map(f=>txt('src/'+f)).join('');
const chars=Array.from(new Set(source.match(/[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/gu)||[])).join('');
// Load only the original WOFF2 blocks that contain Japanese signs and plate glyphs.
const lang=[];
for(const match of txt('node_modules/'+jp+'/900.css').matchAll(/url\(\.\/files\/([\w-]+)\.woff2\)[^}]*?unicode-range:\s*([^;]+);/g)){
  const codes=match[2].split(',').map(s=>s.trim().replace('U+','').split('-').map(n=>parseInt(n,16)));
  const needed=[...chars].filter(c=>codes.some(([a,b=a])=>c.codePointAt(0)>=a&&c.codePointAt(0)<=b));
  if(needed.length)lang.push([needed.join(''),font(jp,match[1])]);
}
const rivals={};
for(const name of ['sprint','bay','touge','haru']){
  const run=name==='haru'?driveHaru(null,dynamicHaruKeys,60,undefined,'ac25'):drive(name,{max:name==='bay'?32:28});
  if(!run.ended||run.touches)throw Error('Rival failed '+name);
  rivals[name]=run.records[name];
}
const assets={rivals,
  asphalt:b64('assets/asphalt_02_diff_1k.jpg'),normal:b64('assets/asphalt_02_nor_gl_1k.jpg'),
  wall:b64('assets/concrete_diff_1k.jpg'),environment:b64('assets/shanghai_bund_1k.hdr'),
  jp:lang,map:cityMap()
};
const acNotice=`A-Chassis 1.7.2 • A-Chassis contributors • MPL 2.0
https://github.com/lisphm/A-Chassis/tree/4b54eaa2f4f8cf9dcf6e76caad197ad32fdb3d0a/Scripts
The JavaScript port with Yoru Drive changes is included in this HTML file.
Open the game credits to save the unminified src/a-chassis.js.

`+txt('licenses/MPL-2.0.txt');
const licenses=[acNotice,...['three',barlow,raj,jakarta,jp].map(pkg=>pkg+'\n'+txt('node_modules/'+pkg+'/LICENSE'))].join('\n\n');
mkdirSync('licenses',{recursive:true});
write('licenses/THIRD-PARTY.txt',licenses);
const bundle=await build({entryPoints:['src/app.js'],bundle:true,write:false,format:'iife',minify:true,charset:'utf8',legalComments:'none',target:'es2020',
  plugins:[localModules],define:{__TEST__:String(test),__WIFI__:String(wifi)}});
const js=bundle.outputFiles[0].text.replaceAll('</script','<\\/script');
const css=(txt('src/style.css')+'\n'+txt('src/city.css')+(wifi?'\n'+txt('src/lan/lan.css'):'')).replaceAll('@barlow@',font(barlow,'barlow-condensed-latin-800-italic')).replaceAll('@jakarta@',font(jakarta,'plus-jakarta-sans-latin-wght-normal')).replaceAll('@raj@',font(raj,'rajdhani-latin-700-normal'));
let html=txt('src/index.html').replace('<!--AC_SOURCE-->',()=>'<template id="ac-source">'+b64('src/a-chassis.js')+'</template>')
  .replace('/*CSS*/',()=>css).replace('/*DATA*/',()=>JSON.stringify(assets)).replace('/*CODE*/',()=>js).replace('<!--NOTICES-->',()=>'<template id="notices">'+licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template>');
const dir=test?'qa/':wifi?'Yoru Wi-Fi/':'';
const out=dir+(wifi?(test?'wifi-test.html':'index.html'):test?'test.html':'Yoru Drive.html');
if(dir)mkdirSync(dir,{recursive:true});
if(wifi){
  html=html.replace('<head>','<head><!--LAN--><link rel="icon" href="data:,">').replace('2.5 • Aoba City','2.5 • Wi-Fi • Aoba City');
  const host=await build({entryPoints:['src/lan/launch.js'],bundle:true,write:false,platform:'node',format:'cjs',
    target:'node20',charset:'utf8',plugins:[localModules],legalComments:'none',
    define:{'process.env.WS_NO_BUFFER_UTIL':'"1"','process.env.WS_NO_UTF_8_VALIDATE':'"1"'}});
  const notice='/* ws • https://github.com/websockets/ws\n'+txt('node_modules/ws/LICENSE')+'\n*/\n';
  write(dir+'host.cjs',notice+host.outputFiles[0].text);
  if(!test){
    write(dir+'Main Bareng.cmd',txt('src/lan/Main Bareng.cmd').replace(/\r?\n/g,'\r\n'));
    write(dir+'BACA DULU.txt',txt('src/lan/BACA DULU.txt').replace(/\r?\n/g,'\r\n'));
  }
}
write(out,html);
console.log(out, (Buffer.byteLength(html)/1e6).toFixed(2)+' MB', chars.length+' JP glyphs in '+lang.length+' blocks');
