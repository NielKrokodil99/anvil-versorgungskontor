import {DiscordBot} from './discord.mjs';
import {AppError} from './store.mjs';
const site=process.env.KONTOR_SITE_URL,service=process.env.KONTOR_SERVICE_TOKEN,key=process.env.KONTOR_BRIDGE_KEY,token=process.env.DISCORD_BOT_TOKEN;
if(!site||!key||!token){console.error('KONTOR_SITE_URL, KONTOR_BRIDGE_KEY und DISCORD_BOT_TOKEN in der Bot-Umgebung setzen.');process.exit(1);}
const url=new URL('/api/bridge',site);if(url.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(url.hostname)&&process.env.KONTOR_ALLOW_HTTP!=='true')throw Error('Die Kontoradresse muss HTTPS verwenden.');
async function rpc(operation,args=[]){let response;try{response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(service?{'OAI-Sites-Authorization':`Bearer ${service}`} : {}),'X-Kontor-Bridge-Key':key},body:JSON.stringify({operation,args}),redirect:'error',signal:AbortSignal.timeout(15000)});}catch{throw new AppError('Die Kontor-Website ist nicht erreichbar. Internetverbindung prüfen.',503);}const result=await response.json().catch(()=>({error:'Die private Website hat den Zugriff abgewiesen. Bitte Bot-Paket neu herunterladen.'}));if(!response.ok)throw new AppError(result.error||'Kontor-Anfrage fehlgeschlagen.',response.status);return result;}
const store=Object.fromEntries(['settings','orders','order','actOnOrder','markSynced','markSyncError','beginForumTicket','bindForumTicket','retryForumTicket','beginSupportNotice','finishSupportNotice','retrySupportNotice'].map(operation=>[operation,(...args)=>rpc(operation,args)]));
let lastInvite,heartbeat,connecting=false,closing=false,nextConnectAt=0;
const bot=new DiscordBot(store,{onValidated:async({inviteUrl})=>{if(inviteUrl!==lastInvite){console.log(`Bot-Token geprüft. Einladung: ${inviteUrl}`);lastInvite=inviteUrl;}await report();}});
async function report(){try{await rpc('heartbeat',[bot.status()]);}catch{console.error('Status konnte nicht an die Website übertragen werden.');}}
async function connect(){if(closing||connecting||!bot.stopping||Date.now()<nextConnectAt)return;connecting=true;nextConnectAt=Date.now()+60000;try{await bot.start(token);if(bot.error)console.error(bot.error);}catch(error){console.error(error.message);}finally{connecting=false;await report();}}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{closing=true;clearInterval(heartbeat);bot.stop();await report();process.exit(0);});
console.log('Anvil Discord-Bot prüft Token und Serverzugriff. Fehlende Einrichtung wird automatisch erneut geprüft.');
await connect();
heartbeat=setInterval(async()=>{await connect();await report();},15000);
