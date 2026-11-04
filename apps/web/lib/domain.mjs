import {catalog,recipes,itemMap,materialPlan} from './catalog.mjs';
import {botInviteUrl} from '../bot/setup.mjs';
export class AppError extends Error{constructor(message,status=400){super(message);this.status=status;}}
export const statuses={open:'Offen',accepted:'Angenommen',working:'In Arbeit',ready:'Bereit',transit:'Unterwegs',completed:'Abgeschlossen',cancelled:'Storniert'};
export const modes={pickup:'Selbstabholung am Markt',delivery:'Lieferung zum Zielmarkt',market_sale:'Transport zum Markt & dort verkaufen'};
export const snowflake=v=>typeof v==='string'&&/^\d{17,20}$/.test(v);
const text=(v,label,max=200,required=true)=>{if(typeof v!=='string'||v.trim().length>max||(required&&!v.trim()))throw new AppError(`${label} fehlt oder ist zu lang (max. ${max} Zeichen).`);return v.trim();};
export function initialState(){return {settings:{name:'Anvil Versorgungskontor',guildId:'',channelId:'',staffRoleIds:[]},clans:[{id:1,name:'Eigener Clan',role_id:null,active:1}],orders:[],nextOrderId:1,owner:null,encryptedToken:null,applicationId:null,bot:{state:'nicht eingerichtet',error:null},botHeartbeat:0};}
export class Domain{
 constructor(state,settingsOverride={}){this.data=state;this.settingsOverride=settingsOverride;}
 settings(){return {...this.data.settings,...this.settingsOverride};}
 clans(){return this.data.clans;}
 clanForRoles(roles){return this.clans().filter(c=>c.active&&c.role_id&&roles.includes(c.role_id));}
 requestClans(actor){
  if(!actor)return [];
  return this.clans().filter(c=>c.active&&(actor.admin||(actor.member&&c.id===1)||(c.role_id&&actor.roles?.includes(c.role_id))));
 }
 canRequest(actor){return !!actor&&(actor.admin||actor.member||this.requestClans(actor).length>0);}
 createRequest(data,actor){
  if(!this.canRequest(actor))throw new AppError('Deine Discord-Rollen sind nicht für Anfragen freigegeben.',403);
  if(!this.requestClans(actor).some(c=>c.id===Number(data.clan_id)))throw new AppError('Dieser Clan ist nicht für dein Konto freigegeben.',403);
  return this.createOrder({...data,buyer_name:actor.name},actor,{requester:true});
 }
 requesterSnapshot(actor){
  if(!this.canRequest(actor))throw new AppError('Deine Discord-Rollen sind nicht für Anfragen freigegeben.',403);
  const orders=this.orders().filter(o=>o.buyer_id===actor.id).map(o=>this.requestView(o));
  return {orders,clans:this.requestClans(actor).map(({id,name,active})=>({id,name,active})),catalog,recipes,statuses,modes};
 }
 requestView(o){
  const {id,clan_id,clan_name,buyer_name,lines,mode,market,notes,price,status,assignee_name,created_at,updated_at,events}=o;
  return {id,clan_id,clan_name,buyer_name,lines,mode,market,notes,price,status,assignee_name,created_at,updated_at,events,support:o.support?{active:o.support.active,reason:o.support.reason,by_name:o.support.by_name}:null,discord_url:this.ticketUrl(o)};
 }
 orders(){return this.data.orders.map(o=>({...o,discord_url:this.ticketUrl(o),clan_name:this.clans().find(c=>c.id===o.clan_id)?.name||'Unbekannt'})).sort((a,b)=>b.id-a.id);}
 order(id){return this.orders().find(o=>o.id===Number(id))||null;}
 saveSettings(d){if(d.guildId&&!snowflake(d.guildId))throw new AppError('Ungültige Server-ID.');if(d.channelId&&!snowflake(d.channelId))throw new AppError('Ungültige Kanal-ID.');if(!Array.isArray(d.staffRoleIds)||d.staffRoleIds.length>20||d.staffRoleIds.some(v=>!snowflake(v)))throw new AppError('Ungültige Mitarbeiter-Rollen-IDs.');this.data.settings={name:text(d.name,'Kontorname',60),guildId:d.guildId||'',channelId:d.channelId||'',staffRoleIds:d.staffRoleIds};return this.settings();}
 saveClan(d,id){id=id?Number(id):null;const name=text(d.name,'Clanname',60),role_id=d.role_id||null;if(id===1&&role_id)throw new AppError('Der eigene Clan benötigt keine Partnerrolle.');if(id!==1&&!snowflake(role_id))throw new AppError('Bitte eine gültige Discord-Rollen-ID angeben.');if(typeof d.active!=='boolean')throw new AppError('Ungültiger Freigabestatus.');if(role_id&&this.clans().some(c=>c.role_id===role_id&&c.id!==id))throw new AppError('Diese Rolle ist bereits einem Clan zugeordnet.');if(!id){if(this.clans().length>=200)throw new AppError('Höchstens 200 Clans möglich.');id=Math.max(...this.clans().map(c=>c.id))+1;this.data.clans.push({id,name,role_id,active:d.active?1:0});}else{const c=this.clans().find(c=>c.id===id);if(!c)throw new AppError('Clan nicht gefunden.',404);Object.assign(c,{name,role_id,active:d.active?1:0});}return this.clans().find(c=>c.id===id);}
 createOrder(d,actor,{requestId=null,requester=false}={}){
  if(requestId){const existing=this.orders().find(o=>o.request_id===requestId);if(existing)return existing;}
  const clan=this.clans().find(c=>c.id===Number(d.clan_id)&&c.active);if(!clan)throw new AppError('Dieser Clan ist nicht freigeschaltet.');if(!Array.isArray(d.lines)||d.lines.length<1||d.lines.length>20)throw new AppError('Ein Auftrag benötigt 1 bis 20 Positionen.');
  const merged=new Map();for(const l of d.lines){if(!itemMap.has(l.item))throw new AppError('Artikel nicht im Katalog.');if(!Number.isSafeInteger(l.quantity)||l.quantity<1||l.quantity>1000000)throw new AppError('Menge muss zwischen 1 und 1.000.000 liegen.');const n=(merged.get(l.item)||0)+l.quantity;if(n>1000000)throw new AppError('Höchstens 1.000.000 Stück pro Artikel.');merged.set(l.item,n);}
  if(!Object.hasOwn(modes,d.mode))throw new AppError('Ungültige Übergabeart.');if(d.mode==='market_sale'&&[...merged.keys()].some(id=>!itemMap.get(id).marketSale))throw new AppError('Ein Artikel ist laut Wiki nicht am Markt verkäuflich. Bitte direkte Übergabe wählen.');
  const price=d.price==null||d.price===''?null:d.price;if(price!==null&&(!Number.isSafeInteger(price)||price<0||price>1000000000))throw new AppError('Silberpreis muss eine ganze, nichtnegative Zahl sein.');
  if(this.orders().length>=1500)throw new AppError('Das Auftragsbuch ist voll. Bitte exportieren und eine Archivierung mit der Kontorleitung abstimmen.');
  const now=new Date().toISOString(),o={id:this.data.nextOrderId++,clan_id:clan.id,buyer_id:actor.id,requester_id:requester?actor.id:null,buyer_name:text(d.buyer_name||actor.name,'Besteller',80),lines:[...merged].map(([item,quantity])=>({item,quantity})),mode:d.mode,market:text(d.market,'Markt / Treffpunkt',120),notes:text(d.notes||'','Hinweise',1000,false),price,status:'open',assignee_id:null,assignee_name:null,created_at:now,updated_at:now,version:1,synced_version:0,discord_message_id:null,discord_channel_id:null,discord_error:null,request_id:requestId,events:[{actor:actor.name,action:'Auftrag erstellt',created_at:now}]};this.data.orders.push(o);return this.order(o.id);
 }
 transition(id,action,actor){const o=this.data.orders.find(o=>o.id===Number(id));if(!o)throw new AppError('Auftrag nicht gefunden.',404);let next;if(action==='accept'){if(!actor.canClaim&&!actor.admin)throw new AppError('Nur Mitglieder können Aufträge annehmen.',403);if(o.status!=='open')throw new AppError('Dieser Auftrag wurde bereits angenommen oder geschlossen.',409);next='accepted';o.assignee_id=actor.id;o.assignee_name=actor.name;}else if(action==='cancel'){if(['completed','cancelled'].includes(o.status))throw new AppError('Dieser Auftrag ist bereits geschlossen.',409);if(!actor.admin&&!(actor.canClaim&&o.assignee_id===actor.id)&&!(o.status==='open'&&o.buyer_id===actor.id))throw new AppError('Keine Berechtigung zum Stornieren.',403);next='cancelled';}else{if((!actor.canClaim&&!actor.admin)||(!actor.admin&&o.assignee_id!==actor.id))throw new AppError('Nur der zuständige Bearbeiter kann den Status ändern.',403);next=action==='completed'&&['accepted','working','ready','transit'].includes(o.status)?'completed':{accepted:'working',working:'ready',ready:o.mode==='pickup'?'completed':'transit',transit:'completed'}[o.status];if(!next||action!==next)throw new AppError('Dieser Statuswechsel ist nicht möglich.',409);}o.status=next;if(['completed','cancelled'].includes(next)&&o.support)o.support.active=false;o.version++;o.updated_at=new Date().toISOString();o.events.push({actor:actor.name,action:statuses[next],created_at:o.updated_at});return this.order(o.id);}
 ticketUrl(o){return o.forum_ticket&&snowflake(o.discord_channel_id)&&snowflake(o.forum_ticket.guildId)?`https://discord.com/channels/${o.forum_ticket.guildId}/${o.discord_channel_id}`:null;}
 support(id,action,actor,reason=''){
  const o=this.data.orders.find(o=>o.id===Number(id));if(!o)throw new AppError('Auftrag nicht gefunden.',404);
  if(['completed','cancelled'].includes(o.status))throw new AppError('Dieser Auftrag ist bereits geschlossen.',409);
  if(action==='help'){
   if(!actor.admin&&!actor.canClaim&&!(o.requester_id===actor.id&&this.canRequest(actor)))throw new AppError('Nur Mitglieder oder der freigegebene Besteller können Hilfe anfordern.',403);
   if(o.support?.active)throw new AppError('Für diesen Auftrag wurde bereits Hilfe angefordert.',409);
   if(o.support?.requested_at&&Date.now()-Date.parse(o.support.requested_at)<60000)throw new AppError('Bitte warte eine Minute vor einem weiteren Hilferuf.',429);
   o.support={active:true,reason:text(reason,'Hilfebeschreibung',500,false),by_name:text(actor.name,'Name',80),requested_at:new Date().toISOString(),revision:(o.support?.revision||0)+1,notice_attempted:false,notice_done:false};
  }else if(action==='help_clear'){
   if(!actor.admin&&!(actor.canClaim&&o.assignee_id===actor.id))throw new AppError('Nur der Bearbeiter oder die Kontorleitung kann den Hilferuf auflösen.',403);
   if(!o.support?.active)throw new AppError('Für diesen Auftrag ist kein Hilferuf offen.',409);
   o.support.active=false;
  }else throw new AppError('Unbekannte Hilfeaktion.');
  o.version++;o.updated_at=new Date().toISOString();o.events.push({actor:actor.name,action:action==='help'?'Hilfe angefordert':'Hilferuf aufgelöst',created_at:o.updated_at});return this.order(id);
 }
 beginForumTicket(id,forumId,guildId){
  const o=this.data.orders.find(o=>o.id===Number(id));if(!o)throw new AppError('Auftrag nicht gefunden.',404);
  if(!snowflake(forumId)||!snowflake(guildId))throw new AppError('Ungültiges Forum.');
  if(o.discord_message_id&&!o.forum_ticket)throw new AppError('Bestehende Nachrichten bleiben im bisherigen Kanal.',409);
  const recover=!!o.forum_ticket;
  o.forum_ticket??={key:crypto.randomUUID(),forumId,guildId,attempted:false};
  const create=!o.forum_ticket.attempted;o.forum_ticket.attempted=true;if(create)o.forum_ticket.attempted_at=new Date().toISOString();return {...o.forum_ticket,create,recover};
 }
 bindForumTicket(id,key,threadId,messageId){
  const o=this.data.orders.find(o=>o.id===Number(id));
  if(!o?.forum_ticket||o.forum_ticket.key!==key||!snowflake(threadId)||!snowflake(messageId))throw new AppError('Ungültige Ticket-Zuordnung.',409);
  if(o.discord_channel_id&&(o.discord_channel_id!==threadId||o.discord_message_id!==messageId))throw new AppError('Das Ticket ist bereits zugeordnet.',409);
  o.discord_channel_id=threadId;o.discord_message_id=messageId;return {ok:true};
 }
 retryForumTicket(id,manual=false){
  const o=this.data.orders.find(o=>o.id===Number(id));
  if(!o?.forum_ticket||o.discord_channel_id)throw new AppError('Nur unbestätigte Forum-Tickets können erneut erstellt werden.',409);
  if(manual&&(!o.discord_error||Date.now()-Date.parse(o.forum_ticket.attempted_at)<60000))throw new AppError('Bitte zuerst mindestens eine Minute auf die automatische Ticket-Suche warten.',409);
  o.forum_ticket.attempted=false;
  // A definite Discord rejection releases the reservation without changing the
  // order version: the in-flight sync must still persist its error and backoff.
  // Only an explicit admin retry bypasses a previous version's cooldown.
  if(manual){o.discord_error=null;o.version++;}
  return {ok:true};
 }
 beginSupportNotice(id,revision){
  const o=this.data.orders.find(o=>o.id===Number(id)),h=o?.support;
  if(!h?.active||h.revision!==revision||h.notice_done)return {skip:true};
  const create=!h.notice_attempted;h.notice_attempted=true;return {create};
 }
 retrySupportNotice(id,revision){const h=this.data.orders.find(o=>o.id===Number(id))?.support;if(h?.revision===revision&&!h.notice_done)h.notice_attempted=false;return {ok:true};}
 finishSupportNotice(id,revision){const h=this.data.orders.find(o=>o.id===Number(id))?.support;if(h?.revision===revision)h.notice_done=true;return {ok:true};}
 markSynced(id,messageId,channelId,version){const o=this.data.orders.find(o=>o.id===Number(id));if(!o)throw new AppError('Auftrag nicht gefunden.',404);if(o.forum_ticket&&(o.discord_message_id!==messageId||o.discord_channel_id!==channelId))throw new AppError('Ungültige Ticket-Zuordnung.',409);o.discord_message_id=messageId;o.discord_channel_id=channelId;o.synced_version=version;if(version===o.version){o.discord_error=null;delete o.discord_retry;}return {ok:true};}
 markSyncError(id,message,version){
  const o=this.data.orders.find(o=>o.id===Number(id));if(!o||(version!==undefined&&version!==o.version))return {ok:true};
  const attempts=o.discord_retry?.version===o.version?Math.min(o.discord_retry.attempts+1,16):1;
  o.discord_error=text(message,'Fehlermeldung',500,false);
  o.discord_retry={version:o.version,attempts,next_at:Date.now()+Math.min(60000*2**(attempts-1),900000)};
  return {ok:true};
 }
 plan(id){const o=this.order(id);if(!o)throw new AppError('Auftrag nicht gefunden.',404);return materialPlan(o.lines);}
 botStatus(){const d=this.data,live=d.botHeartbeat>Date.now()-45000,reported=Object.hasOwn(d.bot,'configured'),applicationId=reported?d.bot.applicationId:d.applicationId,configured=reported?d.bot.configured:!!d.encryptedToken;return {...d.bot,state:live?d.bot.state:configured?'bereit zum Starten':'nicht eingerichtet',configured,applicationId:applicationId||null,inviteUrl:botInviteUrl(applicationId,this.settings().guildId),lastHeartbeat:d.botHeartbeat||null,live};}
 snapshot(){return {settings:this.settings(),clans:this.clans(),orders:this.orders(),catalog,recipes,statuses,modes,discord:this.botStatus()};}
}
