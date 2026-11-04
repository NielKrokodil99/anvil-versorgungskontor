import test from 'node:test';
import assert from 'node:assert/strict';

test('Environment bot prints its invite before access and automatically recovers after invitation',async t=>{
 const variables={KONTOR_SITE_URL:'https://kontor.example.test',KONTOR_BRIDGE_KEY:'fixture-bridge-secret',DISCORD_BOT_TOKEN:'fixture-bot-secret'};
 const previous=Object.fromEntries(Object.keys(variables).map(key=>[key,process.env[key]]));
 const listeners=Object.fromEntries(['SIGINT','SIGTERM'].map(signal=>[signal,new Set(process.listeners(signal))]));
 Object.assign(process.env,variables);
 t.after(()=>{
  for(const [key,value] of Object.entries(previous))if(value===undefined)delete process.env[key];else process.env[key]=value;
  for(const [signal,existing] of Object.entries(listeners))for(const listener of process.listeners(signal))if(!existing.has(listener))process.removeListener(signal,listener);
 });
 t.mock.timers.enable({apis:['Date','setInterval']});
 const logs=t.mock.method(console,'log',()=>{}),errors=t.mock.method(console,'error',()=>{}),heartbeats=[];
 let checks=0,sockets=0;
 t.mock.method(globalThis,'WebSocket',function(){sockets++;this.close=()=>{};});
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.href==='https://kontor.example.test/api/bridge'){
   const {operation,args}=JSON.parse(options.body);
   if(operation==='settings')return Response.json({guildId:'222222222222222222',channelId:'131313131313131313'});
   if(operation==='heartbeat'){heartbeats.push(args[0]);return Response.json({ok:true});}
   if(operation==='orders')return Response.json([]);
  }
  if(String(url).endsWith('/oauth2/applications/@me'))return Response.json({id:'111111111111111111'});
  if(String(url).includes('/channels/')){
   assert.ok(logs.mock.calls.some(call=>String(call.arguments[0]).includes('https://discord.com/oauth2/authorize?')),'Invite must be printed before channel access');
   return ++checks===1?Response.json({code:50001},{status:403}):Response.json({guild_id:'222222222222222222',type:0});
  }
  if(String(url).endsWith('/commands'))return Response.json([]);
  if(String(url).endsWith('/gateway/bot'))return Response.json({url:'wss://gateway.example.test'});
  throw Error('Unexpected fixture request');
 });
 await import('../bot/bridge.mjs');
 assert.equal(checks,1);assert.equal(sockets,0);
 assert.ok(heartbeats.some(status=>status.configured&&status.applicationId==='111111111111111111'));
 assert.equal(heartbeats.at(-1).state,'Fehler');
 t.mock.timers.tick(15000);await new Promise(setImmediate);assert.equal(checks,1,'Do not retry missing access on every heartbeat');
 t.mock.timers.tick(45001);for(let i=0;i<20;i++)await new Promise(setImmediate);
 assert.equal(checks,2);assert.equal(sockets,1,'Open the gateway automatically once access is granted');
 const output=JSON.stringify([...logs.mock.calls,...errors.mock.calls].map(call=>call.arguments));
 assert.equal(output.includes(variables.DISCORD_BOT_TOKEN),false);assert.equal(output.includes(variables.KONTOR_BRIDGE_KEY),false);
 assert.equal(logs.mock.calls.filter(call=>String(call.arguments[0]).includes('Einladung:')).length,1,'Do not repeat unchanged invite URLs every retry');
});
