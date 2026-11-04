import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { Domain, AppError } from '../../../lib/domain.mjs';
import { readState, mutate, owner } from '../../../lib/persistence';
import { encryptToken, decryptToken } from '../../../lib/secure-token';
import { makeZip } from '../../../lib/zip.mjs';
import botBundle from '../../../lib/bot-bundle.json';
import { catalog, recipes } from '../../../lib/catalog.mjs';

export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function body(req:Request){if(Number(req.headers.get('content-length')||0)>100000)throw new AppError('Anfrage zu groß.',413);const raw=await req.text();if(raw.length>100000)throw new AppError('Anfrage zu groß.',413);try{const data=JSON.parse(raw||'{}');if(!data||Array.isArray(data)||typeof data!=='object')throw Error();return data;}catch{throw new AppError('Ungültige Anfrage.');}}
async function discord(token:string,path:string,method='GET',data?:unknown){let response;try{response=await fetch(`https://discord.com/api/v10${path}`,{method,headers:{Authorization:`Bot ${token}`,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(12000)});}catch{throw new AppError('Discord ist nicht erreichbar. Bitte erneut versuchen.',502);}const result=await response.json().catch(()=>null);if(!response.ok)throw new AppError(`Discord hat die Anfrage abgelehnt (${response.status}). Bot-Token, Einladung und Kanalrechte prüfen.`,502);return result;}
async function route(req:Request){
 try{
  const url=new URL(req.url),path=url.pathname.replace(/^\/api/,''),method=req.method;
  if(req.headers.get('origin')&&req.headers.get('origin')!==url.origin)throw new AppError('Zugriff von fremder Website verweigert.',403);
  if(path==='/bridge'&&method==='POST'){
   const provided=req.headers.get('x-kontor-bridge-key');let difference=0;if(provided&&env.BRIDGE_KEY&&provided.length===env.BRIDGE_KEY.length){for(let i=0;i<provided.length;i++)difference|=provided.charCodeAt(i)^env.BRIDGE_KEY.charCodeAt(i);}else difference=1;if(difference||!provided||!env.BRIDGE_KEY)throw new AppError('Bot-Zugriff verweigert.',403);
   const {operation,args=[]}=await body(req);if(!Array.isArray(args)||args.length>5)throw new AppError('Ungültige Bot-Anfrage.');
   if(operation==='heartbeat'){const incoming=args[0];return json(await mutate(d=>{d.data.bot={state:String(incoming?.state||'unbekannt').slice(0,60),error:incoming?.error?String(incoming.error).slice(0,500):null,user:incoming?.user?String(incoming.user).slice(0,80):null};d.data.botHeartbeat=Date.now();return {ok:true};}));}
   const reads=['settings','clans','clanForRoles','orders','order'];const writes=['createOrder','transition','markSynced','markSyncError'];
   if(reads.includes(operation)){const {state}=await readState();return json((new Domain(state) as any)[operation](...args));}
   if(writes.includes(operation))return json(await mutate(d=>(d as any)[operation](...args)));
   throw new AppError('Unbekannte Bot-Aktion.');
  }
  if(path==='/catalog'&&method==='GET')return json({catalog,recipes});
  const user=await getChatGPTUser();
  if(path==='/session'&&method==='GET'){
   const admin=user?((await readState()).state.owner===user.userId):false;
   return json({authenticated:!!user,admin});
  }
  if(!user)throw new AppError('Bitte mit deinem ChatGPT-Konto anmelden.',401);await owner(user);
  const actor={id:user.userId,name:user.displayName,admin:true,staff:true};
  if(path==='/logout'&&method==='POST')return json({ok:true});
  if(path==='/state'&&method==='GET'){const {state}=await readState();return json(new Domain(state).snapshot());}
  if(path==='/orders'&&method==='POST'){const data=await body(req);return json(await mutate(d=>d.createOrder(data,actor)),201);}
  let match=/^\/orders\/(\d+)\/action$/.exec(path);if(match&&method==='POST'){const data=await body(req);return json(await mutate(d=>d.transition(Number(match![1]),data.action,actor)));}
  match=/^\/orders\/(\d+)\/plan$/.exec(path);if(match&&method==='GET'){const {state}=await readState();return json(new Domain(state).plan(Number(match[1])));}
  if(path==='/clans'&&method==='POST'){const data=await body(req);return json(await mutate(d=>d.saveClan(data)),201);}
  match=/^\/clans\/(\d+)$/.exec(path);if(match&&method==='PUT'){const data=await body(req);return json(await mutate(d=>d.saveClan(data,Number(match![1]))));}
  if(path==='/settings'&&method==='PUT'){const data=await body(req);return json(await mutate(d=>d.saveSettings(data)));}
  if(path==='/discord/prepare'&&method==='POST'){
   const data=await body(req);if(typeof data.token!=='string'||data.token.length<20||data.token.length>300||/\s/.test(data.token))throw new AppError('Bitte einen gültigen Bot-Token eingeben.');
   const application:any=await discord(data.token,'/oauth2/applications/@me'),encrypted=await encryptToken(data.token);
   return json(await mutate(d=>{d.data.encryptedToken=encrypted;d.data.applicationId=application.id;return d.botStatus();}));
  }
  if(path==='/discord/test'&&method==='POST'){return json(await mutate(d=>{if(!d.botStatus().live||d.botStatus().state!=='verbunden')throw new AppError('Starte zuerst das heruntergeladene Bot-Paket und warte auf „Discord verbunden“.');return d.createOrder({clan_id:1,lines:[{item:'Trencher Bread',quantity:1}],mode:'pickup',market:'TEST · keine echte Lieferung',notes:'TESTAUFTRAG: Annahme, Bearbeitung und Abschluss im Discord-Testkanal prüfen.'},actor);}),201);}
  if(path==='/bot/download'&&method==='GET'){
   const {state}=await readState();if(!state.encryptedToken||!state.settings.guildId||!state.settings.channelId)throw new AppError('Zuerst Bot prüfen sowie Server und Testkanal speichern.');
   if(!env.SITES_SERVICE_TOKEN||!env.BRIDGE_KEY)throw new AppError('Der geschützte Botzugang ist noch nicht eingerichtet.',503);
   const token=await decryptToken(state.encryptedToken),encode=(v:string)=>JSON.stringify(v);
   const config=`KONTOR_SITE_URL=${encode(env.SITE_ORIGIN||url.origin)}\nKONTOR_SERVICE_TOKEN=${encode(env.SITES_SERVICE_TOKEN)}\nKONTOR_BRIDGE_KEY=${encode(env.BRIDGE_KEY)}\nDISCORD_BOT_TOKEN=${encode(token)}\n`;
   return new Response(makeZip({...botBundle,'bot.env':config,'.gitignore':'bot.env\n*.log\n'}),{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="Anvil-Discord-Testbot.zip"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(path==='/export'&&method==='GET'){const {state}=await readState();return new Response(JSON.stringify({exported_at:new Date().toISOString(),...new Domain(state).snapshot()},null,2),{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="anvil-kontor-export.json"','Cache-Control':'no-store'}});}
  throw new AppError('Nicht gefunden.',404);
 }catch(e:any){return json({error:e instanceof AppError?e.message:'Die Aktion konnte nicht abgeschlossen werden. Bitte erneut versuchen.'},e.status||500);}
}
export const GET=route;export const POST=route;export const PUT=route;
