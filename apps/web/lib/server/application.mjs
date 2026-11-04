import release from '../release.json' with { type: 'json' };
import { Domain, AppError, snowflake } from '../domain.mjs';
import { persistence } from './persistence.mjs';
import { identity, authHandler } from './auth.mjs';
import { createMembershipGate } from './membership-gate.mjs';
import { authConfig } from './config.mjs';
import { encryptToken, decryptToken } from './secure-token.mjs';
import { makeZip } from '../zip.mjs';
import botBundle from '../bot-bundle.json' with { type: 'json' };
import { botInviteUrl } from '../../bot/setup.mjs';
import { catalog, recipes } from '../catalog.mjs';

export function createApplication({env, store, getAuth, fetcher = fetch}) {
const settingsOverride={guildId:env.DISCORD_GUILD_ID||'',...(env.DISCORD_CHANNEL_ID?{channelId:env.DISCORD_CHANNEL_ID}:{}),channelManaged:!!env.DISCORD_CHANNEL_ID};
const domainFor=state=>new Domain(state,settingsOverride);
const {readState, mutate} = persistence(store,settingsOverride);
const checkMembership=createMembershipGate();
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
 let pollAfter,checkAfter;
 const responseHeaders=()=>({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(pollAfter?{'X-Kontor-Poll-After':String(pollAfter)}:{}),...(checkAfter?{'X-Kontor-Check-After':String(checkAfter)}:{})});
 const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{...responseHeaders(),...headers}});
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
   if(operation==='heartbeat'){const incoming=args[0];return json(await mutate(d=>{d.data.bot={state:String(incoming?.state||'unbekannt').slice(0,60),error:incoming?.error?String(incoming.error).slice(0,500):null,user:incoming?.user?String(incoming.user).slice(0,80):null,...(typeof incoming?.configured==='boolean'?{configured:incoming.configured&&snowflake(incoming.applicationId),applicationId:snowflake(incoming.applicationId)?incoming.applicationId:null}:{})};d.data.botHeartbeat=Date.now();return {ok:true};}));}
   if(operation==='settings'){const {state}=await readState();const config=authConfig(env);return json({...domainFor(state).settings(),adminRoleIds:config.roles,memberRoleIds:config.memberRoles});}
   if(operation==='actOnOrder'){
    const [id,action,member,reason]=args,config=authConfig(env);
    if(!member||!snowflake(member.id)||member.guildId!==config.guildId||member.pending===true||!Array.isArray(member.roles)||member.roles.some(role=>!snowflake(role))||typeof member.name!=='string'||!member.name.trim()||member.name.length>80)throw new AppError('Discord-Mitgliedschaft ungültig.',403);
    const admin=member.roles.some(role=>config.roles.includes(role)),canClaim=admin||member.roles.some(role=>config.memberRoles.includes(role));
    if(!['accept','completed','help','help_clear'].includes(action)||(!canClaim&&!['help','help_clear'].includes(action)))throw new AppError('Für diese Aktion ist die Mitgliedsrolle erforderlich.',403);
    return json(await mutate(d=>{
     const order=d.order(id);
     if(!order||!order.discord_message_id||order.discord_message_id!==member.messageId||order.discord_channel_id!==member.channelId)throw new AppError('Diese Nachricht gehört nicht zum Auftrag.',403);
     const actor={id:member.id,name:member.name,roles:member.roles,member:canClaim,admin,canClaim};
     return ['help','help_clear'].includes(action)?d.support(id,action,actor,reason):d.transition(id,action,actor);
    }));
   }
   const reads=['orders','order'];const writes=['markSynced','markSyncError','beginForumTicket','bindForumTicket','retryForumTicket','beginSupportNotice','finishSupportNotice','retrySupportNotice'];
   if(reads.includes(operation)){const {state}=await readState();return json(domainFor(state)[operation](...args));}
   if(writes.includes(operation))return json(await mutate(d=>(d)[operation](...args)));
   throw new AppError('Unbekannte Bot-Aktion.');
  }
  if(path==='/version'&&method==='GET')return json(release);
  if(path==='/catalog'&&method==='GET')return json({catalog,recipes});
  let access={authenticated:false,admin:false,actor:null};
  // Missing deployment configuration never enables a fallback identity.
  if(env.BETTER_AUTH_SECRET)access=await identity(getAuth(),env,req,fetcher,(...args)=>checkMembership(...args,{background:path==='/bootstrap'&&method==='GET'&&req.headers.get('X-Kontor-Background')==='1',onPollDelay:(poll,check)=>{pollAfter=poll;checkAfter=check;}}));
  const accessState=access.actor?(await readState()).state:null;
  const domain=accessState?domainFor(accessState):null;
  const requester=domain?.canRequest(access.actor)||false;
  const session={authenticated:access.authenticated,admin:access.admin,requester,canClaim:!!access.actor?.canClaim};
  if(path==='/session'&&method==='GET')return json(session);
  if(path==='/bootstrap'&&method==='GET'){
   const snapshot=access.admin?domain.snapshot():requester?domain.requesterSnapshot(access.actor):{orders:[],clans:[],catalog,recipes};
   if(url.searchParams.get('catalog')==='0'){delete snapshot.catalog;delete snapshot.recipes;}
   return json({access:session,state:{discord:{state:'nicht eingerichtet',configured:false},...snapshot}});
  }
  if(!access.authenticated)throw new AppError('Bitte mit deinem Discord-Konto anmelden.',401);
  if(path==='/requests'&&method==='GET'){if(!requester)throw new AppError('Deine Discord-Rollen sind nicht für Anfragen freigegeben.',403);return json(domain.requesterSnapshot(access.actor));}
  if(path==='/requests'&&method==='POST'){
   const data=await body(req);return json(await mutate(d=>d.requestView(d.createRequest(data,access.actor))),201);
  }
  const requestPlan=/^\/requests\/(\d+)\/plan$/.exec(path);
  if(requestPlan&&method==='GET'){
   const order=domain?.order(Number(requestPlan[1]));
   if(!requester||!order||order.buyer_id!==access.actor?.id)throw new AppError('Anfrage nicht gefunden.',404);
   return json(domain.plan(order.id));
  }
  if(!access.admin)throw new AppError('Deine Discord-Rollen sind nicht für dieses Kontor freigegeben.',403);
  const actor=access.actor;
  
  if(path==='/state'&&method==='GET')return json(domain.snapshot());
  const retryTicket=/^\/orders\/(\d+)\/retry-ticket$/.exec(path);if(retryTicket&&method==='POST')return json(await mutate(d=>d.retryForumTicket(Number(retryTicket[1]),true)));
  if(path==='/orders'&&method==='POST'){const data=await body(req);return json(await mutate(d=>d.createOrder(data,actor)),201);}
  let match=/^\/orders\/(\d+)\/action$/.exec(path);if(match&&method==='POST'){const data=await body(req);return json(await mutate(d=>['help','help_clear'].includes(data.action)?d.support(Number(match[1]),data.action,actor,data.reason):d.transition(Number(match[1]),data.action,actor)));}
  match=/^\/orders\/(\d+)\/plan$/.exec(path);if(match&&method==='GET'){const {state}=await readState();return json(domainFor(state).plan(Number(match[1])));}
  if(path==='/clans'&&method==='POST'){const data=await body(req);return json(await mutate(d=>d.saveClan(data)),201);}
  match=/^\/clans\/(\d+)$/.exec(path);if(match&&method==='PUT'){const data=await body(req);return json(await mutate(d=>d.saveClan(data,Number(match[1]))));}
  if(path==='/settings'&&method==='PUT'){const data=await body(req);if(data.guildId!==undefined&&data.guildId!==authConfig(env).guildId)throw new AppError('Der Bot muss denselben Community-Server wie die Anmeldung verwenden.');if(env.DISCORD_CHANNEL_ID&&data.channelId!==undefined&&data.channelId!==env.DISCORD_CHANNEL_ID)throw new AppError('Der Auftragskanal wird über DISCORD_CHANNEL_ID festgelegt.');return json(await mutate(d=>d.saveSettings({...d.data.settings,...data,guildId:env.DISCORD_GUILD_ID,staffRoleIds:[]})));}
  if(path==='/discord/prepare'&&method==='POST'){
   const data=await body(req);if(typeof data.token!=='string'||data.token.length<20||data.token.length>300||/\s/.test(data.token))throw new AppError('Bitte einen gültigen Bot-Token eingeben.');
   const application=await discord(data.token,'/oauth2/applications/@me'),encrypted=await encryptToken(data.token,env);
   return json(await mutate(d=>{d.data.encryptedToken=encrypted;d.data.applicationId=application.id;return {...d.botStatus(),inviteUrl:botInviteUrl(application.id,d.settings().guildId)};}));
  }
  if(path==='/discord/test'&&method==='POST'){return json(await mutate(d=>{if(!d.botStatus().live||d.botStatus().state!=='verbunden')throw new AppError('Starte zuerst den Bot-Dienst und warte auf „Discord verbunden“.');return d.createOrder({clan_id:1,lines:[{item:'Trencher Bread',quantity:1}],mode:'pickup',market:'TEST · keine echte Lieferung',notes:'TESTAUFTRAG: Annahme, Bearbeitung und Abschluss im Discord-Testkanal prüfen.'},actor);}),201);}
  if(path==='/bot/download'&&method==='GET'){
   const {state}=await readState();const settings=domainFor(state).settings();if(!state.encryptedToken||!settings.guildId||!settings.channelId)throw new AppError('Zuerst Bot prüfen sowie Server und Testkanal speichern.');
   if(!env.BRIDGE_KEY)throw new AppError('Der geschützte Botzugang ist noch nicht eingerichtet.',503);
   const token=await decryptToken(state.encryptedToken,env),encode=(v)=>JSON.stringify(v);
   const config=`KONTOR_SITE_URL=${encode(env.BETTER_AUTH_URL||url.origin)}\nKONTOR_BRIDGE_KEY=${encode(env.BRIDGE_KEY)}\nDISCORD_BOT_TOKEN=${encode(token)}\n`;
   return new Response(makeZip({...botBundle,'bot.env':config,'.gitignore':'bot.env\n*.log\n'}),{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="Anvil-Discord-Testbot.zip"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(path==='/export'&&method==='GET'){const {state}=await readState();return new Response(JSON.stringify({exported_at:new Date().toISOString(),...domainFor(state).snapshot()},null,2),{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="anvil-kontor-export.json"','Cache-Control':'no-store'}});}
  throw new AppError('Nicht gefunden.',404);
 }catch(e){
  // A postponed poll returns no private data and grants no access from old roles.
  if(e instanceof AppError&&e.code==='BACKGROUND_REFRESH_DEFERRED')return new Response(null,{status:204,headers:responseHeaders()});
  const known=e instanceof AppError;
  const headers=known&&Number.isFinite(e.retryAfterSeconds)&&e.retryAfterSeconds>0?{'Retry-After':String(Math.ceil(e.retryAfterSeconds))}:{};
  return json({error:known?e.message:'Die Aktion konnte nicht abgeschlossen werden. Bitte erneut versuchen.',...(known&&e.code?{code:e.code,upstreamStatus:e.upstreamStatus}:{})},Number.isInteger(e.status)&&e.status>=400&&e.status<=599?e.status:500,headers);
 }
}
}
