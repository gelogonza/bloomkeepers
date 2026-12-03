import {it,expect} from 'vitest';import{spawn}from'node:child_process';import dgram from 'node:dgram';import{WebSocket}from'ws';import{once}from'node:events';
it('relays both players from UDP to WebSocket and rejects malformed data',async()=>{
 const proc=spawn(process.execPath,['bridge/server.mjs'],{env:{...process.env,UDP_PORT:'41235',WS_PORT:'8788'}});const udp=dgram.createSocket('udp4');let ws:WebSocket|undefined;
 try{await once(proc.stdout,'data');ws=new WebSocket('ws://127.0.0.1:8788');await once(ws,'open');const received:unknown[]=[];ws.on('message',data=>received.push(JSON.parse(data.toString())));udp.send('not json',41235,'127.0.0.1');for(const player of [1,2])udp.send(JSON.stringify({player,x:.5,y:0,attack:true,defend:false,ability:false}),41235,'127.0.0.1');await new Promise(r=>setTimeout(r,150));expect(received).toEqual([1,2].map(player=>({player,x:.5,y:0,attack:true,defend:false,ability:false})));}
 finally{ws?.close();udp.close();proc.kill();}
});
