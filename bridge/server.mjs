import dgram from 'node:dgram';
import {WebSocketServer,WebSocket} from 'ws';
// UDP is LAN-facing; WebSocket stays local unless WS_HOST names a trusted interface.
const udp=dgram.createSocket('udp4');
const wsHost=process.env.WS_HOST||'127.0.0.1';
const wss=new WebSocketServer({host:wsHost,port:Number(process.env.WS_PORT||8787),maxPayload:1024});
udp.on('message',buf=>{if(buf.length>512)return;try{const p=JSON.parse(buf.toString());if(![1,2].includes(p.player)||![p.x,p.y].every(v=>typeof v==='number'&&Number.isFinite(v))||![p.attack,p.defend,p.ability].every(v=>typeof v==='boolean'))return;const packet=JSON.stringify({player:p.player,x:Math.max(-1,Math.min(1,p.x)),y:Math.max(-1,Math.min(1,p.y)),attack:p.attack,defend:p.defend,ability:p.ability});for(const c of wss.clients)if(c.readyState===WebSocket.OPEN)c.send(packet);}catch{}});
udp.bind(Number(process.env.UDP_PORT||41234),'0.0.0.0',()=>console.log('Bloomkeepers bridge: UDP :'+udp.address().port+' → ws://'+wsHost+':'+wss.address().port));
const close=()=>{udp.close();wss.close();for(const c of wss.clients)c.close();};process.on('SIGTERM',close);process.on('SIGINT',close);
