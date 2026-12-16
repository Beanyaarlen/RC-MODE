import {createServer} from 'node:http';
import {networkInterfaces} from 'node:os';
import {isIPv4} from 'node:net';
import {randomInt} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import {Room} from './room.js';
import {stepMs,validPin} from './shared.js';

export function privateIp(address){
  if(!isIPv4(address))return false;
  const [a,b]=address.split('.').map(Number);
  return a===10||a===172&&b>=16&&b<=31||a===192&&b===168;
}
export function adapters(list=networkInterfaces()){
  const all=[];
  for(const [name,items] of Object.entries(list))for(const nic of items||[]){
    if(nic.internal||!privateIp(nic.address)||!isIPv4(nic.netmask))continue;
    if(!all.some(row=>row.address===nic.address))all.push({name,address:nic.address,netmask:nic.netmask});
  }
  return all.sort((a,b)=>Number(/wi-?fi|wlan|wireless/i.test(b.name))-Number(/wi-?fi|wlan|wireless/i.test(a.name)));
}
export function local(address,interfaceAddr,mask){
  if(interfaceAddr==='127.0.0.1')return address==='127.0.0.1';
  if(!privateIp(address)||!privateIp(interfaceAddr)||!isIPv4(mask))return false;
  const a=address.split('.'),b=interfaceAddr.split('.');
  return mask.split('.').every((m,i)=>(a[i]&m)===(b[i]&m));
}
const loop={name:'Hanya PC ini',address:'127.0.0.1',netmask:'255.0.0.0'};
const ms=()=>Math.round(performance.now());
const open=ws=>ws.readyState===WebSocket.OPEN;
const send=(ws,data)=>{if(open(ws))ws.send(JSON.stringify(data))};
const deny=(ws,error)=>{
  if(!open(ws))return;
  send(ws,{type:'error',error});ws.close(4000,error);
};

// One fixed HTML file only. Never resolve URLs as paths on the host PC.
export async function serve({html,network=null,port=8787}){
  if(network&&!privateIp(network.address))throw Error('Pilih alamat IPv4 lokal.');
  if(!html?.includes('<!--LAN-->'))throw Error('Gunakan index.html dari paket Wi-Fi.');
  const body=Buffer.from(html.replace('<!--LAN-->','<meta name="yoru-lan" content="1">'));
  const pin=String(randomInt(0,1000000)).padStart(6,'0');
  const room=new Room(),badPins=new Map(),servers=[];
  const wss=new WebSocketServer({noServer:true,maxPayload:1536,perMessageDeflate:false});
  const endpoints=new Set();
  let interval,link,localLink;
  const close=async()=>{
    clearInterval(interval);
    for(const c of wss.clients)c.terminate();
    wss.close();
    await Promise.all(servers.map(server=>new Promise(resolve=>{
      server.close(resolve);server.closeAllConnections();
    })));
  };
  function world(){
    if(!room.people.size)return;
    const packet=JSON.stringify(room.snapshot(ms()));
    for(const c of wss.clients)if(c.player&&open(c)&&c.bufferedAmount<32768)c.send(packet);
  }
  wss.on('connection',(socket,request)=>{
    const addr=request.socket.remoteAddress;
    const born=ms();let pingAt=born,pongAt=born,windowAt=born,messages=0;
    socket.on('pong',()=>{pongAt=ms()});
    socket.keepAlive=now=>{
      if((!socket.player&&now-born>7000)||now-pongAt>17000)return socket.terminate();
      if(now-pingAt>5000&&open(socket)){socket.ping();pingAt=now}
    };
    socket.on('error',()=>socket.terminate());
    socket.on('close',()=>{
      if(socket.player){room.leave(socket.player,ms());world()}
    });
    socket.on('message',(bytes,binary)=>{
      if(!open(socket))return;
      const now=ms();
      if(now-windowAt>=1000){windowAt=now;messages=0}
      if(++messages>70||binary)return deny(socket,'limit');
      let data;
      try{data=JSON.parse(bytes.toString())}catch{return deny(socket,'version')}
      if(!data||typeof data.type!=='string')return deny(socket,'version');
      if(!socket.player){
        if(data.type!=='join')return deny(socket,'version');
        const recent=(badPins.get(addr)||[]).filter(t=>now-t<30000);
        if(recent.length>=8)return deny(socket,'limit');
        if(!validPin(data.pin)||pin!==data.pin){
          recent.push(now);badPins.set(addr,recent);return deny(socket,'pin');
        }
        const result=room.join(data,now);
        if(result.error)return deny(socket,result.error);
        socket.player=result.id;
        send(socket,{type:'welcome',id:result.id,link,now});world();return;
      }
      if(data.type==='ping'&&Number.isFinite(data.t)){
        send(socket,{type:'pong',now,t:data.t});return;
      }
      room.handle(socket.player,data,now);
      if(data.type!=='pose')world();
    });
  });

  async function listen(nic){
    const allowed=req=>endpoints.has(req.headers.host)&&
      local(req.socket.remoteAddress,nic.address,nic.netmask);
    const http=createServer({maxHeaderSize:8192,requestTimeout:10000,headersTimeout:8000},(req,res)=>{
      res.setHeader('Cache-Control','no-store');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('X-Frame-Options','DENY');
      res.setHeader('Cross-Origin-Resource-Policy','same-origin');
      if(!allowed(req)){res.writeHead(403);res.end();return}
      if(!['HEAD','GET'].includes(req.method)||!['/','/index.html'].includes(req.url)){
        res.writeHead(404);res.end();return;
      }
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':body.length});
      res.end(req.method==='GET'?body:undefined);
    });
    http.maxConnections=32;
    http.on('upgrade',(req,socket,head)=>{
      socket.on('error',()=>socket.destroy());
      if(!allowed(req)||req.headers.origin!=='http://'+req.headers.host||
        req.url!=='/room'||req.method!=='GET'||wss.clients.size>=16){
        socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;
      }
      wss.handleUpgrade(req,socket,head,c=>wss.emit('connection',c,req));
    });
    await new Promise((resolve,reject)=>{
      http.once('error',reject);
      http.listen(port,nic.address,()=>{http.off('error',reject);resolve()});
    });
    servers.push(http);
    port=http.address().port;
    endpoints.add(nic.address+':'+port);
    if(nic===loop)endpoints.add('localhost:'+port);
  }
  try{
    await listen(loop);
    if(network)await listen(network);
    localLink='http://127.0.0.1:'+port+'/#join='+pin;
    link='http://'+(network||loop).address+':'+port+'/#join='+pin;
    interval=setInterval(()=>{
      const now=ms();
      for(const c of wss.clients)c.keepAlive(now);
      for(const [addr,times] of badPins)if(now-times.at(-1)>30000)badPins.delete(addr);
      world();
    },stepMs);
    return {pin,link,localLink,port,close};
  }catch(error){await close();throw error}
}
