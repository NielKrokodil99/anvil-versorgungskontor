import release from '../release.json' with { type: 'json' };
import { Domain, AppError } from '../domain.mjs';
import { persistence } from './persistence.mjs';
import { identity, authHandler } from './auth.mjs';
import { encryptToken, decryptToken } from './secure-token.mjs';
import { makeZip } from '../zip.mjs';
import botBundle from '../bot-bundle.json' with { type: 'json' };
import { catalog, recipes } from '../catalog.mjs';

export function createApplication({env, store, getAuth, fetcher = fetch}) {
const {readState, mutate} = persistence(store);
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function body(req) {
  if (Number(req.headers.get('content-length') || 0) > 100_000) throw new AppError('Anfrage zu groß.', 413);
  const reader = req.body?.getReader(), chunks = []; let size = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read(); if (done) break;
        size += value.byteLength;
        if (size > 100_000) { await reader.cancel(); throw new AppError('Anfrage zu groß.', 413); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try {
    const data = JSON.parse(new TextDecoder().decode(bytes) || '{}');
    if (!data || Array.isArray(data) || typeof data !== 'object') throw Error();
    return data;
  } catch { throw new AppError('Ungültige Anfrage.'); }
}
async function discord(token,path,method='GET',data){let response;try{response=await fetch(`https://discord.com/api/v10${path}`,{method,headers:{Authorization:`Bot ${token}`,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(12000)});}catch{throw new AppError('Discord ist nicht erreichbar. Bitte erneut versuchen.',502);}const result=await response.json().catch(()=>null);if(!response.ok)throw new AppError(`Discord hat die Anfrage abgelehnt (${response.status}). Bot-Token, Einladung und Kanalrechte prüfen.`,502);return result;}
return async function route(req){
 try{
  const url=new URL(req.url),path=url.pathname.replace(/^\/api/,''),method=req.method;
  if(path.startsWith('/auth/')){
   // Vinext supplies a Request wrapper; workerd requires an explicit URL here.
   const authRequest=new Request(req.url,{method,headers:[...req.headers],...(method==='POST'?{body:JSON.stringify(await body(req))}:{})});
   return await authHandler(getAuth(),authRequest);
  }
  if(req.headers.get('origin')&&req.headers.get('origin')!==url.origin)throw new AppError('Zugriff von fremder Website verweigert.',403);
  if(path==='/bridge'&&method==='POST'){
   const provided=req.headers.get('x-kontor-bridge-key');let difference=0;if(provided&&env.BRIDGE_KEY&&provided.length===env.BRIDGE_KEY.length){for(let i=0;i<provided.length;i++)difference|=provided.charCodeAt(i)^env.BRIDGE_KEY.charCodeAt(i);}else difference=1;if(difference||!provided||!env.BRIDGE_KEY)throw new AppError('Bot-Zugriff verweigert.',403);
   const {operation,args=[]}=await body(req);if(!Array.isArray(args)||args.length>5)throw new AppError('Ungültige Bot-Anfrage.');
   if(operation==='heartbeat'){const incoming=args[0];return json(await mutate(d=>{d.data.bot={state:String(incoming?.state||'unbekannt').slice(0,60),error:incoming?.error?String(incoming.error).slice(0,500):null,user:incoming?.user?String(incoming.user).slice(0,80):null};d.data.botHeartbeat=Date.now();return {ok:true};}));}
   const reads=['settings','clans','clanForRoles','orders','order'];const writes=['createOrder','transition','markSynced','markSyncError'];
   if(reads.includes(operation)){const {state}=await readState();return json((new Domain(state))[operation](...args));}
   if(writes.includes(operation))return json(await mutate(d=>(d)[operation](...args)));
   throw new AppError('Unbekannte Bot-Aktion.');
  }
  if(path==='/version'&&method==='GET')return json(release);
  if(path==='/catalog'&&method==='GET')return json({catalog,recipes});
  let access={authenticated:false,admin:false,actor:null};
  // Missing deployment configuration never enables a fallback identity.
  if(env.BETTER_AUTH_SECRET)access=await identity(getAuth(),env,req,fetcher);
  if(path==='/session'&&method==='GET')return json({authenticated:access.authenticated,admin:access.admin});
  if(!access.authenticated)throw new AppError('Bitte mit deinem Discord-Konto anmelden.',401);
  if(!access.admin)throw new AppError('Deine Discord-Rollen sind nicht für dieses Kontor freigegeben.',403);
  const actor=access.actor;
  
  if(path==='/state'&&method==='GET'){const {state}=await readState();return json(new Domain(state).snapshot());}
  if(path==='/orders'&&method==='POST'){const data=await body(req);return json(await mutate(d=>d.createOrder(data,actor)),201);}
  let match=/^\/orders\/(\d+)\/action$/.exec(path);if(match&&method==='POST'){const data=await body(req);return json(await mutate(d=>d.transition(Number(match[1]),data.action,actor)));}
  match=/^\/orders\/(\d+)\/plan$/.exec(path);if(match&&method==='GET'){const {state}=await readState();return json(new Domain(state).plan(Number(match[1])));}
  if(path==='/clans'&&method==='POST'){const data=await body(req);return json(await mutate(d=>d.saveClan(data)),201);}
  match=/^\/clans\/(\d+)$/.exec(path);if(match&&method==='PUT'){const data=await body(req);return json(await mutate(d=>d.saveClan(data,Number(match[1]))));}
  if(path==='/settings'&&method==='PUT'){const data=await body(req);return json(await mutate(d=>d.saveSettings(data)));}
  if(path==='/discord/prepare'&&method==='POST'){
   const data=await body(req);if(typeof data.token!=='string'||data.token.length<20||data.token.length>300||/\s/.test(data.token))throw new AppError('Bitte einen gültigen Bot-Token eingeben.');
   const application=await discord(data.token,'/oauth2/applications/@me'),encrypted=await encryptToken(data.token,env);
   return json(await mutate(d=>{d.data.encryptedToken=encrypted;d.data.applicationId=application.id;return d.botStatus();}));
  }
  if(path==='/discord/test'&&method==='POST'){return json(await mutate(d=>{if(!d.botStatus().live||d.botStatus().state!=='verbunden')throw new AppError('Starte zuerst das heruntergeladene Bot-Paket und warte auf „Discord verbunden“.');return d.createOrder({clan_id:1,lines:[{item:'Trencher Bread',quantity:1}],mode:'pickup',market:'TEST · keine echte Lieferung',notes:'TESTAUFTRAG: Annahme, Bearbeitung und Abschluss im Discord-Testkanal prüfen.'},actor);}),201);}
  if(path==='/bot/download'&&method==='GET'){
   const {state}=await readState();if(!state.encryptedToken||!state.settings.guildId||!state.settings.channelId)throw new AppError('Zuerst Bot prüfen sowie Server und Testkanal speichern.');
   if(!env.BRIDGE_KEY)throw new AppError('Der geschützte Botzugang ist noch nicht eingerichtet.',503);
   const token=await decryptToken(state.encryptedToken,env),encode=(v)=>JSON.stringify(v);
   const config=`KONTOR_SITE_URL=${encode(env.BETTER_AUTH_URL||url.origin)}\nKONTOR_BRIDGE_KEY=${encode(env.BRIDGE_KEY)}\nDISCORD_BOT_TOKEN=${encode(token)}\n`;
   return new Response(makeZip({...botBundle,'bot.env':config,'.gitignore':'bot.env\n*.log\n'}),{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="Anvil-Discord-Testbot.zip"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(path==='/export'&&method==='GET'){const {state}=await readState();return new Response(JSON.stringify({exported_at:new Date().toISOString(),...new Domain(state).snapshot()},null,2),{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="anvil-kontor-export.json"','Cache-Control':'no-store'}});}
  throw new AppError('Nicht gefunden.',404);
 }catch(e){return json({error:e instanceof AppError?e.message:'Die Aktion konnte nicht abgeschlossen werden. Bitte erneut versuchen.'},Number.isInteger(e.status)&&e.status>=400&&e.status<=599?e.status:500);}
}
}
