import { catalog, itemMap } from './catalog.mjs';
import { AppError, statuses, modes } from './store.mjs';

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const escape=s=>String(s).replace(/[\\*_`~|>]/g,'\\$&').replaceAll('@','＠');
export function discordActor(interaction,settings){
 const member=interaction.member,user=member?.user;
 if(!member||!user||interaction.guild_id!==settings.guildId)throw new AppError('Dieser Bot ist nur auf dem eingerichteten Server verfügbar.',403);
 const permissions=BigInt(member.permissions||0),admin=(permissions&8n)===8n;
 return {id:user.id,name:member.nick||user.global_name||user.username,roles:member.roles||[],admin,staff:admin||(member.roles||[]).some(id=>settings.staffRoleIds.includes(id))};
}
export function commandDefinitions(){return [
 {name:'bestellen',description:'Waren beim Versorgungskontor bestellen (nur Partnerclans)',type:1,options:[
  {name:'artikel',description:'Artikel aus dem Katalog auswählen',type:3,required:true,autocomplete:true},
  {name:'menge',description:'Anzahl einzelner Stücke, keine Fässer',type:4,required:true,min_value:1,max_value:1000000},
  {name:'uebergabe',description:'Abholung, Lieferung oder Marktverkauf',type:3,required:true,choices:Object.entries(modes).map(([value,name])=>({name,value}))},
  {name:'markt',description:'Marktname und bei Bedarf Koordinaten / Treffpunkt',type:3,required:true,max_length:120},
  {name:'hinweis',description:'Qualität, Termin, Fraktion und weitere Wünsche',type:3,max_length:1000},
  {name:'silber',description:'Vereinbarter Gesamtpreis / bei Verkauf gewünschter Gesamterlös',type:4,min_value:0,max_value:1000000000},
  {name:'clan',description:'Bei mehreren Partnerrollen: genaue Clanbezeichnung',type:3,max_length:60}
 ]},
 {name:'auftrag',description:'Eigenen Auftrag oder als Mitarbeiter einen Auftrag nachsehen',type:1,options:[{name:'nummer',description:'Auftragsnummer ohne AE-',type:4,required:true,min_value:1}]},
 {name:'meine-auftraege',description:'Deine letzten zehn Bestellungen anzeigen',type:1},
 {name:'testauftrag',description:'Als Mitarbeiter einen markierten Testauftrag im Auftragskanal anlegen',type:1}
];}
export function orderMessage(order,settings){
 const next={accepted:['working','Bearbeiten'],working:['ready','Bereit melden'],ready:order.mode==='pickup'?['completed','Abgeholt · abschließen']:['transit','Transport starten'],transit:['completed',order.mode==='market_sale'?'Verkauft · abschließen':'Geliefert · abschließen']};
 const buttons=[];if(order.status==='open')buttons.push({type:2,style:1,label:'Auftrag annehmen',custom_id:`order:${order.id}:accept`});
 if(next[order.status])buttons.push({type:2,style:1,label:next[order.status][1],custom_id:`order:${order.id}:${next[order.status][0]}`});
 if(!['completed','cancelled'].includes(order.status))buttons.push({type:2,style:4,label:'Stornieren',custom_id:`order:${order.id}:cancel`});
 return {allowed_mentions:{parse:[]},embeds:[{
  title:`AE-${String(order.id).padStart(4,'0')} · ${statuses[order.status]}`,color:order.status==='completed'?0x6caa83:0xc9a768,
  description:order.lines.map(l=>`**${l.quantity.toLocaleString('de-DE')} × ${escape(itemMap.get(l.item)?.name||l.item)}**\n${escape(l.item)}`).join('\n').slice(0,3900),
  fields:[{name:'Partnerclan',value:escape(order.clan_name),inline:true},{name:'Besteller',value:escape(order.buyer_name),inline:true},{name:'Bearbeiter',value:escape(order.assignee_name||'Noch offen'),inline:true},{name:'Übergabe',value:modes[order.mode]},{name:'Markt / Treffpunkt',value:escape(order.market)},{name:order.mode==='market_sale'?'Gewünschter Gesamterlös':'Vereinbarter Gesamtpreis',value:order.price==null?'Nach Absprache':`${order.price.toLocaleString('de-DE')} Silber`,inline:true},...(order.notes?[{name:'Hinweise',value:escape(order.notes).slice(0,1024)}]:[])],
  footer:{text:settings.name},timestamp:order.created_at
 }],components:buttons.length?[{type:1,components:buttons}]:[]};
}
export class DiscordBot {
 constructor(store,{fetcher=fetch,Socket=WebSocket}={}){this.store=store;this.fetcher=fetcher;this.Socket=Socket;this.state='nicht eingerichtet';this.error=null;this.token=null;this.stopping=true;this.generation=0;this.heartbeat=null;this.timer=null;this.reconnectTimer=null;this.sessionId=null;this.sequence=null;this.resumeUrl=null;this.syncing=false;}
 status(){return {state:this.state,error:this.error,configured:!!this.token,user:this.username||null,applicationId:this.applicationId||null};}
 async request(path,method='GET',body,auth=true){
  for(let attempt=0;attempt<4;attempt++){
   let response;try{response=await this.fetcher(`https://discord.com/api/v10${path}`,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:`Bot ${this.token}`}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});}catch{throw new AppError('Discord ist nicht erreichbar. Internetverbindung und DNS prüfen.',502);}
   const result=response.status===204?null:await response.json().catch(()=>null);
   if(response.status===429&&attempt<3){await sleep(Math.min(Math.max(Number(result?.retry_after)||1,0.1)*1000,30000));continue;}
   if(!response.ok)throw new AppError(`Discord-Anfrage fehlgeschlagen (${response.status}${result?.code?`, Code ${result.code}`:''}). Token, Kanal und Bot-Rechte prüfen.`,502);
   return result;
  }
 }
 async start(token){
  this.stop();this.token=token;if(!token){this.state='nicht eingerichtet';return;}
  const settings=await this.store.settings();if(!settings.guildId||!settings.channelId){this.state='Einrichtung unvollständig';return;}
  this.stopping=false;this.state='verbindet';this.error=null;const generation=this.generation;
  try{const application=await this.request('/oauth2/applications/@me');if(generation!==this.generation)return;this.applicationId=application.id;
   await this.request(`/applications/${application.id}/guilds/${settings.guildId}/commands`,'PUT',commandDefinitions());if(generation!==this.generation)return;
   const channel=await this.request(`/channels/${settings.channelId}`);if(channel.guild_id!==settings.guildId)throw new AppError('Der Auftragskanal gehört nicht zum eingerichteten Server.');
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
   else if(message.t==='READY'){this.sessionId=message.d.session_id;this.resumeUrl=message.d.resume_gateway_url;this.username=message.d.user.username;this.state='verbunden';this.error=null;this.sync();}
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
  if(this.syncing||this.stopping||this.state!=='verbunden')return;this.syncing=true;const generation=this.generation;
  try{const pending=(await this.store.orders()).filter(o=>o.version>o.synced_version);for(const order of pending){if(this.stopping||generation!==this.generation)break;const settings=await this.store.settings(),channel=order.discord_channel_id||settings.channelId;
    try{const body={...orderMessage(order,settings),nonce:String(order.id),enforce_nonce:true};let response;
     if(order.discord_message_id){try{response=await this.request(`/channels/${channel}/messages/${order.discord_message_id}`,'PATCH',orderMessage(order,settings));}catch(e){if(!e.message.includes('Code 10008'))throw e;response=await this.request(`/channels/${channel}/messages`,'POST',body);}}
     else response=await this.request(`/channels/${channel}/messages`,'POST',body);
     await this.store.markSynced(order.id,response.id,channel,order.version);
    }catch(e){await this.store.markSyncError(order.id,e.message);this.error=e.message;}
   }
  }finally{this.syncing=false;}
 }
 async handleInteraction(i){
  const callback=body=>this.request(`/interactions/${i.id}/${i.token}/callback`,'POST',body,false);
  const reply=content=>this.request(`/webhooks/${this.applicationId}/${i.token}/messages/@original`,'PATCH',{content,allowed_mentions:{parse:[]}},false);
  if(i.type!==4)await callback({type:5,data:{flags:64}});
  let actor,clans,settings;
  try{settings=await this.store.settings();actor=discordActor(i,settings);clans=await this.store.clanForRoles(actor.roles);}catch(e){if(i.type===4)return callback({type:8,data:{choices:[]}});return reply(e.message);}
  const allowed=actor.staff||clans.length>0;
  if(i.type===4){if(!allowed)return callback({type:8,data:{choices:[]}});const search=String(i.data.options?.find(o=>o.focused)?.value||'').toLocaleLowerCase('de');return callback({type:8,data:{choices:catalog.filter(item=>`${item.name} ${item.id}`.toLocaleLowerCase('de').includes(search)).slice(0,25).map(item=>({name:`${item.name} · ${item.id}`.slice(0,100),value:item.id}))}});}
  try{
   if(i.type===3){const match=/^order:(\d+):([a-z]+)$/.exec(i.data.custom_id);if(!match)throw new AppError('Unbekannte Aktion.');await this.store.transition(Number(match[1]),match[2],actor);await reply('Auftrag aktualisiert.');void this.sync();return;}
   if(i.type!==2)throw new AppError('Unbekannter Befehl.');
   if(!allowed)throw new AppError('Dein Clan ist nicht freigeschaltet. Bitte wende dich an die Kontorleitung.');
   const options=Object.fromEntries((i.data.options||[]).map(o=>[o.name,o.value]));
   if(i.data.name==='bestellen'){
    let clan;if(options.clan)clan=clans.find(c=>c.name.toLocaleLowerCase('de')===options.clan.toLocaleLowerCase('de'));else if(clans.length===1)clan=clans[0];else if(!clans.length&&actor.staff)clan=(await this.store.clans()).find(c=>c.id===1&&c.active);
    if(!clan)throw new AppError(clans.length>1?'Du hast mehrere Clanrollen. Bitte den Clan mit der Option „clan“ angeben.':'Keine passende freigeschaltete Clanrolle.');
    const order=await this.store.createOrder({clan_id:clan.id,lines:[{item:options.artikel,quantity:options.menge}],mode:options.uebergabe,market:options.markt,notes:options.hinweis||'',price:options.silber??null},actor,{requestId:i.id});
    await reply(`Bestellung AE-${String(order.id).padStart(4,'0')} gespeichert. Der Auftrag wird im Auftragskanal veröffentlicht.`);void this.sync();
   }else if(i.data.name==='auftrag'){
    const o=await this.store.order(options.nummer);if(!o||(!actor.staff&&o.buyer_id!==actor.id))throw new AppError('Auftrag nicht gefunden oder keine Zugriffsberechtigung.');await reply(`**AE-${String(o.id).padStart(4,'0')} · ${statuses[o.status]}**\n${o.lines.map(l=>`${l.quantity} × ${escape(itemMap.get(l.item)?.name||l.item)}`).join('\n')}\n${modes[o.mode]} · ${escape(o.market)}\nBearbeiter: ${escape(o.assignee_name||'Noch offen')}`);
   }else if(i.data.name==='meine-auftraege'){const orders=(await this.store.orders()).filter(o=>o.buyer_id===actor.id).slice(0,10);await reply(orders.length?orders.map(o=>`AE-${String(o.id).padStart(4,'0')} · ${statuses[o.status]} · ${escape(o.market)}`).join('\n'):'Du hast noch keine Bestellungen.');}
   else if(i.data.name==='testauftrag'){if(!actor.staff)throw new AppError('Nur Mitarbeiter dürfen Testaufträge erstellen.');const order=await this.store.createOrder({clan_id:1,lines:[{item:'Trencher Bread',quantity:1}],mode:'pickup',market:'TEST · keine echte Lieferung',notes:'TESTAUFTRAG: Zum Prüfen von Annahme, Bearbeitung und Abschluss. Keine Ware im Spiel erforderlich.'},actor,{requestId:i.id});await reply(`Testauftrag AE-${String(order.id).padStart(4,'0')} gespeichert. Bitte die Schaltflächen im eingerichteten Auftragskanal testen.`);void this.sync();}
   else throw new AppError('Unbekannter Befehl.');
  }catch(e){await reply(e instanceof AppError?e.message:'Die Aktion konnte nicht gespeichert werden. Bitte erneut versuchen.');}
 }
}
