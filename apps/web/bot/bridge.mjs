import {DiscordBot} from './discord.mjs';
import {AppError} from './store.mjs';
const site=process.env.KONTOR_SITE_URL,service=process.env.KONTOR_SERVICE_TOKEN,key=process.env.KONTOR_BRIDGE_KEY,token=process.env.DISCORD_BOT_TOKEN;
if(!site||!key||!token){console.error('Die Bot-Einrichtung fehlt. Lade das Bot-Paket erneut in deiner privaten Website herunter.');process.exit(1);}
const url=new URL('/api/bridge',site);if(url.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(url.hostname)&&process.env.KONTOR_ALLOW_HTTP!=='true')throw Error('Die Kontoradresse muss HTTPS verwenden.');
async function rpc(operation,args=[]){let response;try{response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(service?{'OAI-Sites-Authorization':`Bearer ${service}`} : {}),'X-Kontor-Bridge-Key':key},body:JSON.stringify({operation,args}),redirect:'error',signal:AbortSignal.timeout(15000)});}catch{throw new AppError('Die Kontor-Website ist nicht erreichbar. Internetverbindung prüfen.',503);}const result=await response.json().catch(()=>({error:'Die private Website hat den Zugriff abgewiesen. Bitte Bot-Paket neu herunterladen.'}));if(!response.ok)throw new AppError(result.error||'Kontor-Anfrage fehlgeschlagen.',response.status);return result;}
const store=Object.fromEntries(['settings','clans','clanForRoles','orders','order','createOrder','transition','markSynced','markSyncError'].map(operation=>[operation,(...args)=>rpc(operation,args)]));
const bot=new DiscordBot(store);let heartbeat;
async function report(){try{await rpc('heartbeat',[bot.status()]);}catch{console.error('Status konnte nicht an die Website übertragen werden.');}}
try{console.log('Anvil Discord-Bot verbindet sich mit deinem privaten Kontor …');await bot.start(token);await report();heartbeat=setInterval(report,15000);console.log('Bot gestartet. Im eingerichteten Discord-Testkanal /testauftrag verwenden.');console.log('Dieses Fenster offen lassen. Beenden mit Strg+C.');}catch(error){console.error(error.message);bot.stop();process.exitCode=1;}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{clearInterval(heartbeat);bot.stop();await report();process.exit(0);});
