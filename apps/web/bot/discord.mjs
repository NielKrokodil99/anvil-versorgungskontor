import {forumTags,syncForum,syncSupportNotice} from './forum.mjs';
import { itemMap } from './catalog.mjs';
import { AppError, statuses, modes } from './store.mjs';
import { botInviteUrl } from './setup.mjs';

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const escape=s=>String(s).replace(/[\\*_`~|>]/g,'\\$&').replaceAll('@','＠');
export function discordActor(interaction,settings){
 const member=interaction.member,user=member?.user;
 if(!member||!user||interaction.guild_id!==settings.guildId||member.pending===true)throw new AppError('Dieser Bot ist nur für bestätigte Mitglieder des Community-Servers verfügbar.',403);
 const roles=member.roles||[],admin=roles.some(id=>(settings.adminRoleIds||[]).includes(id));
 return {id:user.id,name:member.nick||user.global_name||user.username,roles,admin,canClaim:admin||roles.some(id=>(settings.memberRoleIds||[]).includes(id)),guildId:interaction.guild_id,channelId:interaction.channel_id,messageId:interaction.message?.id,pending:member.pending===true};
}
export function commandDefinitions(){return [];}
const legacyCommands=new Set(['bestellen','auftrag','meine-auftraege','testauftrag']);
export function orderMessage(order,settings,{mention=false}={}){
 const buttons=[];
 if(order.status==='open')buttons.push({type:2,style:1,label:'Anfrage übernehmen',custom_id:`order:${order.id}:accept`});
 else if(!['completed','cancelled'].includes(order.status))buttons.push({type:2,style:3,label:'Als erledigt markieren',custom_id:`order:${order.id}:completed`});
 if(!['completed','cancelled'].includes(order.status))buttons.push({type:2,style:2,label:order.support?.active?'Hilfe auflösen':'Brauche Hilfe',custom_id:`order:${order.id}:${order.support?.active?'help_clear':'help'}`});
 const buyer=/^\d{17,20}$/.test(order.requester_id||'')?order.requester_id:null;
 const body={content:buyer?`Anfrage von <@${buyer}>`:'',allowed_mentions:{parse:[],...(mention&&buyer?{users:[buyer]}:{})},embeds:[{
  title:`AE-${String(order.id).padStart(4,'0')} · ${statuses[order.status]}`,color:order.status==='completed'?0x6caa83:0xc9a768,
  description:order.lines.map(l=>`**${l.quantity.toLocaleString('de-DE')} × ${escape(itemMap.get(l.item)?.name||l.item)}**\n${escape(l.item)}`).join('\n').slice(0,3900),
  fields:[{name:'Partnerclan',value:escape(order.clan_name),inline:true},{name:'Besteller',value:escape(order.buyer_name),inline:true},{name:'Bearbeiter',value:order.assignee_id&&/^\d{17,20}$/.test(order.assignee_id)?`<@${order.assignee_id}>`:escape(order.assignee_name||'Noch offen'),inline:true},{name:'Übergabe',value:modes[order.mode]},{name:'Markt / Treffpunkt',value:escape(order.market)},{name:order.mode==='market_sale'?'Gewünschter Gesamterlös':'Vereinbarter Gesamtpreis',value:order.price==null?'Nach Absprache':`${order.price.toLocaleString('de-DE')} Silber`,inline:true},...(order.support?.active?[{name:'⚠️ Brauche Hilfe',value:`${escape(order.support.by_name)}: ${escape(order.support.reason||'Bitte im Ticket abstimmen.')}`.slice(0,1024)}]:[]),...(order.notes?[{name:'Hinweise',value:escape(order.notes).slice(0,1024)}]:[])],
  footer:{text:settings.name},timestamp:order.created_at
 }],components:buttons.length?[{type:1,components:buttons}]:[]};
 const embed=body.embeds[0],other=embed.title.length+embed.footer.text.length+embed.fields.reduce((sum,f)=>sum+f.name.length+f.value.length,0);
 embed.description=embed.description.slice(0,Math.max(0,5900-other));return body;
}
export class DiscordBot {
 constructor(store,{fetcher=fetch,Socket=WebSocket,onValidated=async()=>{}}={}){this.store=store;this.fetcher=fetcher;this.Socket=Socket;this.onValidated=onValidated;this.state='nicht eingerichtet';this.error=null;this.token=null;this.stopping=true;this.generation=0;this.heartbeat=null;this.timer=null;this.reconnectTimer=null;this.sessionId=null;this.sequence=null;this.resumeUrl=null;this.syncing=false;this.refreshIds=new Set();}
 status(){return {state:this.state,error:this.error,configured:!!this.applicationId,user:this.username||null,applicationId:this.applicationId||null};}
 async request(path,method='GET',body,auth=true){
  for(let attempt=0;attempt<4;attempt++){
   let response;try{response=await this.fetcher(`https://discord.com/api/v10${path}`,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:`Bot ${this.token}`}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});}catch{throw new AppError('Discord ist nicht erreichbar. Internetverbindung und DNS prüfen.',502);}
   const result=response.status===204?null:await response.json().catch(()=>null);
   if(response.status===429&&attempt<3){await sleep(Math.min(Math.max(Number(result?.retry_after)||1,0.1)*1000,30000));continue;}
   if(!response.ok){const error=new AppError(`Discord-Anfrage fehlgeschlagen (${response.status}${result?.code?`, Code ${result.code}`:''}). Token, Kanal und Bot-Rechte prüfen.`,502);error.discordStatus=response.status;error.discordCode=result?.code;error.discordOperation=`${method} ${/^\/(channels|guilds)\/\d{17,20}(\/|$)/.test(path)?path.split('?')[0].replace(/\d{17,20}/g,':id'):'Discord API'}`;throw error;}
   return result;
  }
 }
 async start(token){
  this.stop();this.applicationId=null;this.username=null;this.token=token;if(!token){this.state='nicht eingerichtet';return;}
  this.stopping=false;this.state='verbindet';this.error=null;const generation=this.generation;
  try{const settings=await this.store.settings();
   const application=await this.request('/oauth2/applications/@me');if(generation!==this.generation)return;
   if(!/^\d{17,20}$/.test(application?.id||''))throw new AppError('Discord hat keine gültige Bot-Anwendungs-ID zurückgegeben.',502);
   this.applicationId=application.id;
   await this.onValidated({applicationId:application.id,inviteUrl:botInviteUrl(application.id,settings.guildId)});
   if(generation!==this.generation)return;
   if(!settings.guildId||!settings.channelId){this.state='Einrichtung unvollständig';this.error='DISCORD_GUILD_ID und DISCORD_CHANNEL_ID in der Web-Umgebung konfigurieren.';this.stopping=true;return;}
   const channel=await this.request(`/channels/${settings.channelId}`);if(channel.guild_id!==settings.guildId)throw new AppError('Der Auftragskanal gehört nicht zum eingerichteten Server.');if(![0,5,15].includes(channel.type))throw new AppError('Bitte einen Text-/Ankündigungskanal oder ein Forum als Auftragskanal verwenden.');if(channel.type===15)forumTags(channel);
   const commands=await this.request(`/applications/${application.id}/guilds/${settings.guildId}/commands`);
   for(const command of commands)if(legacyCommands.has(command.name))await this.request(`/applications/${application.id}/guilds/${settings.guildId}/commands/${command.id}`,'DELETE');
   this.refreshIds=new Set((await this.store.orders()).filter(o=>!['completed','cancelled'].includes(o.status)).map(o=>o.id));
   if(generation!==this.generation)return;
   const gateway=await this.request('/gateway/bot');if(generation!==this.generation)return;
   this.applicationId=application.id;this.gatewayUrl=gateway.url;this.openGateway(generation);this.timer=setInterval(()=>this.sync(),10000);this.timer.unref?.();
  }catch(e){if(generation===this.generation){this.state='Fehler';this.error=e.message;this.stopping=true;}throw e;}
 }
 stop(){this.generation++;this.stopping=true;clearInterval(this.heartbeat);clearTimeout(this.helloTimer);clearTimeout(this.reconnectTimer);clearInterval(this.timer);if(this.socket){this.socket.onclose=null;this.socket.close();this.socket=null;}this.sessionId=null;this.sequence=null;this.resumeUrl=null;this.state='getrennt';}
 openGateway(generation){
  if(this.stopping||generation!==this.generation)return;
  clearInterval(this.heartbeat);this.acked=true;
  const url=this.resumeUrl||this.gatewayUrl;const socket=new this.Socket(`${url}/?v=10&encoding=json`);this.socket=socket;
  socket.onmessage=event=>{if(this.socket!==socket||generation!==this.generation)return;let message;try{message=JSON.parse(event.data);}catch{return;}if(message.s!=null)this.sequence=message.s;
   if(message.op===10){clearTimeout(this.helloTimer);const beat=()=>{if(!this.acked){socket.close();return;}this.acked=false;this.send(1,this.sequence);};this.helloTimer=setTimeout(()=>{beat();this.heartbeat=setInterval(beat,message.d.heartbeat_interval);},Math.random()*message.d.heartbeat_interval);
    if(this.sessionId)this.send(6,{token:this.token,session_id:this.sessionId,seq:this.sequence});else this.send(2,{token:this.token,intents:1,properties:{os:process.platform,browser:'Anvil Kontor',device:'Anvil Kontor'}});
   }else if(message.op===11)this.acked=true;
   else if(message.op===1)this.send(1,this.sequence);
   else if(message.op===7)socket.close();
   else if(message.op===9){if(!message.d){this.sessionId=null;this.sequence=null;this.resumeUrl=null;}socket.close();}
   else if(message.t==='READY'){this.sessionId=message.d.session_id;this.resumeUrl=message.d.resume_gateway_url;this.username=message.d.user.username;this.userId=message.d.user.id;this.state='verbunden';this.error=null;this.sync();}
   else if(message.t==='RESUMED'){this.state='verbunden';this.error=null;this.sync();}
   else if(message.t==='INTERACTION_CREATE')void this.handleInteraction(message.d).catch(e=>{this.error=e.message;});
  };
  socket.onerror=()=>{this.error='Discord-Verbindung unterbrochen; erneuter Verbindungsversuch.';};
  socket.onclose=event=>{if(this.socket!==socket||generation!==this.generation)return;clearInterval(this.heartbeat);clearTimeout(this.helloTimer);if(this.stopping)return;
   if([4004,4010,4011,4012,4013,4014].includes(event.code)){this.state='Fehler';this.error=`Discord lehnt die Verbindung ab (Code ${event.code}). Token und Bot-Einstellungen prüfen.`;this.stopping=true;return;}
   if([4007,4009].includes(event.code)){this.sessionId=null;this.sequence=null;this.resumeUrl=null;}
   this.state='verbindet erneut';this.reconnectTimer=setTimeout(()=>this.openGateway(generation),5000+Math.random()*2000);
  };
 }
 send(op,d){if(this.socket?.readyState===1)this.socket.send(JSON.stringify({op,d}));}
 async sync(){
  if(this.syncing||this.stopping||this.state!=='verbunden')return;this.syncing=true;const generation=this.generation;let failed=false;
  try{const pending=(await this.store.orders()).filter(o=>o.version>o.synced_version||this.refreshIds.has(o.id)||(o.support?.active&&!o.support.notice_done));for(const order of pending){if(this.stopping||generation!==this.generation)break;
    // Persisted cooldown covers failed posts, reconciliation and startup refreshes.
    // A real order change or an explicit admin retry increments version and bypasses it.
    if(order.discord_retry?.version===order.version&&order.discord_retry.next_at>Date.now()){failed=true;this.error=order.discord_error;continue;}
    try{
     const settings=await this.store.settings();let channel=order.discord_channel_id||settings.channelId,messageId;
     // Existing messages retain their original channel; new requests follow configuration.
     const parent=order.forum_ticket?await this.request(`/channels/${order.forum_ticket.forumId}`):!order.discord_message_id?await this.request(`/channels/${settings.channelId}`):null;
     if(parent&&parent.guild_id!==settings.guildId)throw new AppError('Der Auftragskanal gehört nicht zum eingerichteten Server.');
     if(order.forum_ticket||parent?.type===15){
      ({channel,messageId}=await syncForum(this,order,settings,parent,orderMessage));
     }else{
      if(parent&&![0,5].includes(parent.type))throw new AppError('Bitte einen Text-/Ankündigungskanal oder ein Forum als Auftragskanal verwenden.');
      const body={...orderMessage(order,settings,{mention:true}),nonce:String(order.id),enforce_nonce:true};let response;
      if(order.discord_message_id){try{response=await this.request(`/channels/${channel}/messages/${order.discord_message_id}`,'PATCH',orderMessage(order,settings));}catch(e){if(e.discordCode!==10008)throw e;response=await this.request(`/channels/${channel}/messages`,'POST',body);}}
      else response=await this.request(`/channels/${channel}/messages`,'POST',body);
      messageId=response.id;
      if(messageId!==order.discord_message_id)await this.store.markSynced(order.id,messageId,channel,order.synced_version);
      await syncSupportNotice(this,{...order,discord_channel_id:channel},settings);
     }
     await this.store.markSynced(order.id,messageId,channel,order.version);this.refreshIds.delete(order.id);
    }catch(e){failed=true;await this.store.markSyncError(order.id,e.message,order.version);this.error=e.message;console.warn('Discord order sync failed',JSON.stringify({orderId:order.id,operation:e.discordOperation,status:e.discordStatus,code:e.discordCode,error:e.message}));}
   }
   if(!failed)this.error=null;
  }finally{this.syncing=false;}
 }
 async handleInteraction(i){
  const callback=body=>this.request(`/interactions/${i.id}/${i.token}/callback`,'POST',body,false);
  const reply=content=>this.request(`/webhooks/${this.applicationId}/${i.token}/messages/@original`,'PATCH',{content,allowed_mentions:{parse:[]}},false);
  if(i.type===4)return callback({type:8,data:{choices:[]}});
  const match=/^order:(\d+):(accept|completed|help|help_clear)$/.exec(i.data?.custom_id||'');
  if(i.type===3&&match?.[2]==='help'){
   return callback({type:9,data:{custom_id:i.data.custom_id,title:'Hilfe anfordern',components:[{type:1,components:[{type:4,custom_id:'reason',label:'Wobei brauchst du Hilfe? (optional)',style:2,required:false,max_length:500}]}]}});
  }
  await callback({type:5,data:{flags:64}});
  try{
   if(i.type!==3&&i.type!==5)throw new AppError('Bitte erstelle deine Anfrage auf der Kontor-Website. Der Bot zeigt Benachrichtigungen und die Schaltflächen zum Übernehmen und Abschließen.');
   const settings=await this.store.settings();
   // Check the interaction context before requesting fresh guild membership.
   discordActor(i,settings);
   const member=await this.request(`/guilds/${settings.guildId}/members/${i.member.user.id}`);
   if(member?.user?.id!==i.member.user.id)throw new AppError('Discord-Mitgliedschaft konnte nicht bestätigt werden.',403);
   const actor=discordActor({...i,member},settings);
   if(!actor.canClaim&&!['help','help_clear'].includes(match?.[2]))throw new AppError('Zum Übernehmen ist die Mitgliedsrolle erforderlich. Eine Clanrolle allein reicht nicht aus.',403);
   if(!match||(i.type===5&&match[2]!=='help'))throw new AppError('Diese Schaltfläche ist veraltet. Bitte die aktualisierte Nachricht verwenden.');
   const reason=i.type===5?(i.data.components||[]).flatMap(row=>row.components||[]).find(c=>c.custom_id==='reason')?.value||'':'';
   await this.store.actOnOrder(Number(match[1]),match[2],actor,reason);
   await reply({accept:'Anfrage übernommen. Du kannst sie nach der Erledigung abschließen.',completed:'Anfrage abgeschlossen.',help:'Hilferuf gespeichert. Die Kontorleitung wird im Auftragskanal benachrichtigt.',help_clear:'Hilferuf aufgelöst.'}[match[2]]);
   void this.sync().catch(error=>{this.error=error.message;});
  }catch(e){await reply(e instanceof AppError?e.message:'Die Aktion konnte nicht gespeichert werden. Bitte erneut versuchen.');}
 }
}
