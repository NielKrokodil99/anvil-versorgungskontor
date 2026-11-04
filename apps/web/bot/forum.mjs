import {AppError} from './store.mjs';

const names={open:'Noch nicht erledigt',completed:'Erledigt',help:'Brauche Hilfe',working:'In Bearbeitung',cancelled:'Storniert'};
export function forumTags(channel){
 if(channel.type!==15)throw new AppError('Der Ticketkanal muss ein Discord-Forum sein.');
 const tags={};
 for(const [key,name] of Object.entries(names)){
  const matches=(channel.available_tags||[]).filter(tag=>tag.name===name);
  if(matches.length>1||(!matches.length&&['open','completed','help'].includes(key)))throw new AppError(`Forum-Tag „${name}“ muss genau einmal vorhanden sein.`);
  if(matches.length)tags[key]=matches[0].id;
 }
 return tags;
}
export function ticketTags(order,channel,current=[]){
 const tags=forumTags(channel),owned=new Set(Object.values(tags));
 const chosen=order.status==='completed'?[tags.completed]:order.status==='cancelled'?[tags.cancelled]:[tags.open,order.status!=='open'?tags.working:null,order.support?.active?tags.help:null];
 const result=[...new Set([...current.filter(id=>!owned.has(id)),...chosen.filter(Boolean)])];
 if(result.length>5)throw new AppError('Zu viele Forum-Tags. Bitte zusätzliche Tags entfernen, damit die Statustags Platz haben.');
 if(!result.length&&(channel.flags&16))throw new AppError('Für stornierte Anfragen benötigt dieses Forum den Tag „Storniert“.');
 return result;
}
export const ticketMarker=ticket=>`[${ticket.key}]`;
export function ticketName(order,ticket){return `AE-${String(order.id).padStart(4,'0')} · ${order.buyer_name.replaceAll('@','＠').slice(0,40)} ${ticketMarker(ticket)}`.slice(0,100);}
export async function findTicket(bot,ticket){
 const matches=threads=>threads.filter(t=>t.parent_id===ticket.forumId&&t.owner_id===bot.userId&&t.name.endsWith(ticketMarker(ticket)));
 const active=await bot.request(`/guilds/${ticket.guildId}/threads/active`);
 let found=matches(active.threads||[]),before;
 while(!found.length){
  const result=await bot.request(`/channels/${ticket.forumId}/threads/archived/public?limit=100${before?`&before=${encodeURIComponent(before)}`:''}`);
  found=matches(result.threads||[]);
  if(found.length||!result.has_more)break;
  const next=result.threads?.at(-1)?.thread_metadata?.archive_timestamp;
  if(!next||next===before)throw new AppError('Archivierte Forum-Tickets konnten nicht vollständig geprüft werden.');
  before=next;
 }
 if(found.length>1)throw new AppError('Mehrere Forum-Tickets haben dieselbe Kennung. Bitte die Kontorleitung informieren.');
 return found[0]||null;
}
export async function syncForum(bot,order,settings,forum,message){
 forumTags(forum);
 let ticket=order.forum_ticket,channel=order.discord_channel_id,messageId=order.discord_message_id;
 if(!channel){
  ticket=await bot.store.beginForumTicket(order.id,forum.id,settings.guildId);
  let thread=ticket.recover?await findTicket(bot,ticket):null;
  if(!thread){
   if(!ticket.create)throw new AppError('Forum-Erstellung unbestätigt. Der Bot sucht weiter nach dem Ticket. Erst nach Prüfung des Forums in der Website erneut freigeben.');
   const initial=message(order,settings,{mention:true});
   initial.embeds[0].footer.text+=` · ${ticketMarker(ticket)}`;
   try{thread=await bot.request(`/channels/${forum.id}/threads`,'POST',{name:ticketName(order,ticket),auto_archive_duration:10080,applied_tags:ticketTags(order,forum),message:initial});}
   catch(error){
    // Explicit client errors did not create a thread. Timeouts/5xx stay reserved.
    if(error.discordStatus>=400&&error.discordStatus<500)await bot.store.retryForumTicket(order.id);
    throw error;
   }
  }
  if(thread.parent_id!==forum.id||thread.owner_id!==bot.userId)throw new AppError('Die Forum-Antwort gehört nicht zum erwarteten Bot und Kanal.');
  channel=thread.id;messageId=thread.message?.id||thread.id;
  await bot.store.bindForumTicket(order.id,ticket.key,channel,messageId);
 }
 const thread=await bot.request(`/channels/${channel}`);
 if(thread.type!==11||thread.parent_id!==forum.id||thread.guild_id!==settings.guildId)throw new AppError('Das gespeicherte Ticket gehört nicht zum eingerichteten Forum.');
 if(thread.thread_metadata?.locked)throw new AppError('Das Forum-Ticket ist gesperrt. Bitte zuerst in Discord entsperren.');
 const archived=thread.thread_metadata?.archived===true;
 const restoreArchive=archived&&(order.version<=order.synced_version||['completed','cancelled'].includes(order.status));
 if(archived)await bot.request(`/channels/${channel}`,'PATCH',{archived:false});
 try{
  const body=message(order,settings);body.embeds[0].footer.text+=` · ${ticketMarker(ticket)}`;
  await bot.request(`/channels/${channel}/messages/${messageId}`,'PATCH',body);
  await bot.request(`/channels/${channel}`,'PATCH',{applied_tags:ticketTags(order,forum,thread.applied_tags||[])});
  await syncSupportNotice(bot,{...order,discord_channel_id:channel},settings);
 }finally{
  // A startup refresh must not revive an unchanged ticket, even if an edit fails.
  if(restoreArchive)await bot.request(`/channels/${channel}`,'PATCH',{archived:true});
 }
 return {channel,messageId};
}
export async function syncSupportNotice(bot,order,settings){
 const h=order.support;if(!h?.active||h.notice_done)return;
 const reservation=await bot.store.beginSupportNotice(order.id,h.revision);if(reservation.skip)return;
 const marker=`kontor-help:${order.id}:${h.revision}`;
 if(!reservation.create){
  let before;
  while(true){
   const messages=await bot.request(`/channels/${order.discord_channel_id}/messages?limit=100${before?`&before=${before}`:''}`);
   if(messages.some(m=>m.author?.id===bot.userId&&m.embeds?.some(e=>e.footer?.text===marker))){await bot.store.finishSupportNotice(order.id,h.revision);return;}
   if(!messages.length||messages.length<100||Date.parse(messages.at(-1).timestamp)<Date.parse(h.requested_at))break;
   const next=messages.at(-1).id;if(next===before)throw new AppError('Hilferuf-Verlauf konnte nicht vollständig geprüft werden.');before=next;
  }
  throw new AppError('Hilferuf-Benachrichtigung unbestätigt. Bitte den Verlauf prüfen; bei Bedarf Hilferuf auflösen und erneut anfordern.');
 }
 const roles=settings.adminRoleIds||[];
 try{await bot.request(`/channels/${order.discord_channel_id}/messages`,'POST',{
  content:`Hilfe für AE-${String(order.id).padStart(4,'0')} angefordert. ${roles.map(id=>`<@&${id}>`).join(' ')}`,
  allowed_mentions:{parse:[],roles},
  embeds:[{description:'Bitte die Hilfeangaben in der Auftragsnachricht lesen und hier im Ticket abstimmen.',footer:{text:marker}}],
 });
 }catch(error){if(error.discordStatus>=400&&error.discordStatus<500)await bot.store.retrySupportNotice(order.id,h.revision);throw error;}
 await bot.store.finishSupportNotice(order.id,h.revision);
}
