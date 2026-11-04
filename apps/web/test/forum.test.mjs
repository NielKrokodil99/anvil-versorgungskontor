import test from 'node:test';
import assert from 'node:assert/strict';
import {Domain,initialState} from '../lib/domain.mjs';
import {DiscordBot,orderMessage} from '../bot/discord.mjs';
import {forumTags,ticketTags,findTicket} from '../bot/forum.mjs';

const guildId='222222222222222222',forumId='131313131313131313',threadId='212121212121212121',botId='202020202020202020';
const buyer={id:'888888888888888888',name:'Buyer',member:true,canClaim:true,roles:['666666666666666666']};
const handler={id:'999999999999999999',name:'Handler',canClaim:true};
const settings={guildId,channelId:forumId,name:'Kontor',adminRoleIds:['333333333333333333'],memberRoleIds:buyer.roles};
const forum={id:forumId,guild_id:guildId,type:15,available_tags:['Noch nicht erledigt','Erledigt','Brauche Hilfe','In Bearbeitung','Storniert'].map((name,i)=>({name,id:String(300000000000000000n+BigInt(i))}))};
const tags=forumTags(forum);
function fixture(){
 const domain=new Domain(initialState());
 const order=domain.createRequest({clan_id:1,lines:[{item:'Barrel',quantity:3}],mode:'delivery',market:'Market',notes:'@everyone'},buyer);
 const state={thread:null,messages:[],calls:[],loseCreate:false,loseNotice:false,failCreate:0};
 const store={settings:async()=>settings};
 for(const name of ['orders','order','markSynced','markSyncError','beginForumTicket','bindForumTicket','retryForumTicket','beginSupportNotice','finishSupportNotice','retrySupportNotice'])store[name]=async(...args)=>domain[name](...args);
 const fetcher=async(url,options)=>{
  const path=new URL(url).pathname.replace('/api/v10',''),method=options.method,body=options.body?JSON.parse(options.body):null;
  state.calls.push({path,method,body,url});
  if(path===`/channels/${forumId}`&&method==='GET')return Response.json(forum);
  if(path===`/channels/${forumId}/threads`&&method==='POST'){
   if(state.failCreate)return Response.json({code:state.failCode||50013},{status:state.failCreate});
   state.thread={id:threadId,type:11,parent_id:forumId,guild_id:guildId,owner_id:botId,name:body.name,applied_tags:body.applied_tags,thread_metadata:{archived:false,locked:false}};
   state.messages.push({...body.message,id:threadId,author:{id:botId},timestamp:new Date().toISOString()});
   if(state.loseCreate){state.loseCreate=false;throw Error('Lost create response');}
   return Response.json({...state.thread,message:{id:threadId}});
  }
  if(path===`/guilds/${guildId}/threads/active`)return Response.json({threads:state.thread&&!state.thread.thread_metadata.archived?[state.thread]:[]});
  if(path===`/channels/${forumId}/threads/archived/public`)return Response.json({threads:state.thread?.thread_metadata.archived?[state.thread]:[],has_more:false});
  if(path===`/channels/${threadId}`){if(method==='PATCH'){if(body.applied_tags)state.thread.applied_tags=body.applied_tags;if(body.archived!==undefined)state.thread.thread_metadata.archived=body.archived;}return Response.json(state.thread);}
  if(path===`/channels/${threadId}/messages/${threadId}`&&method==='PATCH'){Object.assign(state.messages[0],body);return Response.json(state.messages[0]);}
  if(path===`/channels/${threadId}/messages`){
   if(method==='GET')return Response.json([...state.messages].reverse());
   const message={...body,id:String(400000000000000000n+BigInt(state.messages.length)),author:{id:botId},timestamp:new Date().toISOString()};state.messages.push(message);
   if(state.loseNotice){state.loseNotice=false;throw Error('Lost notice response');}return Response.json(message);
  }
  throw Error(`Unexpected ${method} ${path}`);
 };
 const bot=()=>{const b=new DiscordBot(store,{fetcher});b.stopping=false;b.state='verbunden';b.userId=botId;return b;};
 return {domain,order,state,bot,store};
}

test('Forum tags express status/help independently and preserve unrelated tags',()=>{
 assert.deepEqual(ticketTags({status:'open'},forum),[tags.open]);
 assert.deepEqual(ticketTags({status:'accepted',support:{active:true}},forum,['custom',tags.completed]),['custom',tags.open,tags.working,tags.help]);
 assert.deepEqual(ticketTags({status:'completed',support:{active:false}},forum,[tags.open,tags.help,tags.working]),[tags.completed]);
 assert.deepEqual(ticketTags({status:'cancelled'},forum,[tags.completed]),[tags.cancelled]);
 assert.throws(()=>forumTags({...forum,available_tags:[]}),/Noch nicht erledigt/);
 assert.throws(()=>forumTags({...forum,available_tags:[...forum.available_tags,forum.available_tags[0]]}),/genau einmal/);
 assert.throws(()=>ticketTags({status:'accepted',support:{active:true}},forum,['a','b','c']),/Zu viele/);
 const minimal={...forum,flags:16,available_tags:forum.available_tags.slice(0,3)};
 assert.throws(()=>ticketTags({status:'cancelled'},minimal),/Storniert/);
});

test('Forum lifecycle keeps a stable post, mentions the requester once and synchronizes help/completion',async()=>{
 const {domain,order,state,bot}=fixture(),b=bot();await b.sync();
 const create=state.calls.find(c=>c.path.endsWith('/threads')&&c.method==='POST');
 assert.deepEqual(create.body.message.allowed_mentions,{parse:[],users:[buyer.id]});
 assert.equal(create.body.message.content,`Anfrage von <@${buyer.id}>`);
 assert.equal(create.body.name.length<=100,true);
 assert.equal(domain.order(order.id).discord_channel_id,threadId);
 assert.deepEqual(state.thread.applied_tags,[tags.open]);
 assert.deepEqual(state.messages[0].allowed_mentions,{parse:[]},'Edits must never re-ping the requester');
 domain.transition(order.id,'accept',handler);await b.sync();assert.deepEqual(state.thread.applied_tags,[tags.open,tags.working]);
 domain.support(order.id,'help',buyer,'Need a cart @everyone');await b.sync();
 assert.deepEqual(state.thread.applied_tags,[tags.open,tags.working,tags.help]);
 assert.equal(state.messages.length,2);assert.deepEqual(state.messages[1].allowed_mentions,{parse:[],roles:settings.adminRoleIds});
 assert.match(state.messages[0].embeds[0].fields.find(f=>f.name.includes('Hilfe')).value,/＠everyone/);
 assert.throws(()=>domain.support(order.id,'help',buyer,'Again'),{status:409});
 b.refreshIds.add(order.id);await b.sync();assert.equal(state.messages.length,2,'A refresh never sends another support notice');
 assert.throws(()=>domain.support(order.id,'help_clear',buyer),{status:403});
 domain.support(order.id,'help_clear',handler);await b.sync();assert.deepEqual(state.thread.applied_tags,[tags.open,tags.working]);
 domain.transition(order.id,'completed',handler);await b.sync();assert.deepEqual(state.thread.applied_tags,[tags.completed]);
 assert.deepEqual(state.messages[0].components,[]);
 assert.equal(state.calls.filter(c=>c.path.endsWith('/threads')&&c.method==='POST').length,1);
 assert.equal(domain.order(order.id).synced_version,domain.order(order.id).version);
});

test('Lost creation response is recovered after a bot restart without creating another ticket',async t=>{
 t.mock.timers.enable({apis:['Date']});
 const {domain,order,state,bot}=fixture();state.loseCreate=true;await bot().sync();
 assert.equal(domain.order(order.id).discord_channel_id,null);assert.ok(domain.order(order.id).forum_ticket.attempted);
 state.thread.thread_metadata.archived=true;
 t.mock.timers.tick(60000);await bot().sync();
 assert.equal(domain.order(order.id).discord_channel_id,threadId);
 assert.equal(state.thread.thread_metadata.archived,false,'An unfinished archived ticket is reopened for updates');
 assert.equal(state.calls.filter(c=>c.path.endsWith('/threads')&&c.method==='POST').length,1);
});

test('Lost support notification response is reconciled without a duplicate ping',async t=>{
 t.mock.timers.enable({apis:['Date']});
 const {domain,order,state,bot}=fixture();const b=bot();await b.sync();domain.support(order.id,'help',buyer,'Question');state.loseNotice=true;await b.sync();
 assert.equal(domain.order(order.id).support.notice_done,false);assert.equal(state.messages.length,2);
 t.mock.timers.tick(60000);await bot().sync();assert.equal(state.messages.length,2);assert.equal(domain.order(order.id).support.notice_done,true);
});

test('Known creation failures can retry, but ambiguous missing tickets require explicit recovery',async t=>{
 t.mock.timers.enable({apis:['Date']});
 const {domain,order,state,bot}=fixture();state.failCreate=403;await bot().sync();
 assert.equal(domain.order(order.id).forum_ticket.attempted,false);
 state.failCreate=0;t.mock.timers.tick(60000);await bot().sync();assert.equal(domain.order(order.id).discord_channel_id,threadId);
 const f=fixture();f.domain.beginForumTicket(f.order.id,forumId,guildId);await f.bot().sync();
 assert.equal(f.state.thread,null);assert.match(f.domain.order(f.order.id).discord_error,/unbestätigt/);
 assert.throws(()=>f.domain.retryForumTicket(f.order.id,true),{status:409});
 f.domain.data.orders[0].forum_ticket.attempted_at=new Date(Date.now()-61000).toISOString();
 f.domain.retryForumTicket(f.order.id,true);await f.bot().sync();assert.ok(f.state.thread);
});

test('Rejected forum creation preserves the error and backs off without incrementing order versions',async t=>{
 t.mock.timers.enable({apis:['Date']});
 const log=t.mock.method(console,'warn',()=>{});
 const f=fixture();f.state.failCreate=403;f.state.failCode=50001;await f.bot().sync();
 const first=f.domain.order(f.order.id);
 assert.equal(first.version,1,'Releasing a rejected reservation is not an order change');
 assert.match(first.discord_error,/403.*50001/);
 const logged=JSON.parse(log.mock.calls[0].arguments[1]);
 assert.equal(logged.operation,'POST /channels/:id/threads');assert.equal(logged.code,50001);
 assert.equal(JSON.stringify(logged).includes(buyer.id),false);
 assert.equal(first.discord_retry.next_at-Date.now(),60000);
 const calls=f.state.calls.length;
 for(let i=0;i<5;i++){t.mock.timers.tick(10000);await f.bot().sync();}
 assert.equal(f.state.calls.length,calls,'Retries must not bypass cooldown through a version bump');
 t.mock.timers.tick(10000);await f.bot().sync();
 assert.equal(f.domain.order(f.order.id).version,1);
 assert.equal(f.domain.order(f.order.id).discord_retry.next_at-Date.now(),120000);
 f.state.failCreate=0;t.mock.timers.tick(120000);await f.bot().sync();
 assert.equal(f.domain.order(f.order.id).synced_version,1);
 assert.equal(f.domain.order(f.order.id).discord_error,null);
});

test('Locked tickets remain locked; completion clears help and preserves archived state',async()=>{
 const {domain,order,state,bot}=fixture(),b=bot();await b.sync();domain.transition(order.id,'accept',handler);domain.support(order.id,'help',buyer);
 state.thread.thread_metadata.locked=true;await b.sync();assert.match(domain.order(order.id).discord_error,/gesperrt/);
 state.thread.thread_metadata.locked=false;state.thread.thread_metadata.archived=true;domain.transition(order.id,'completed',handler);await b.sync();
 assert.equal(domain.order(order.id).support.active,false);assert.equal(state.thread.thread_metadata.archived,true);assert.deepEqual(state.thread.applied_tags,[tags.completed]);
});

test('Forum lookup checks the owner and paginates archived threads',async()=>{
 let n=0;const ticket={forumId,guildId,key:'fixture-key'};
 const fake={userId:botId,request:async path=>{
  if(path.includes('/active'))return {threads:[{parent_id:forumId,owner_id:buyer.id,name:'[fixture-key]'}]};
  n++;return n===1?{threads:[{parent_id:forumId,owner_id:botId,name:'Different',thread_metadata:{archive_timestamp:'2026-01-01T00:00:00.000Z'}}],has_more:true}:{threads:[{id:threadId,parent_id:forumId,owner_id:botId,name:'AE-0001 [fixture-key]'}],has_more:false};
 }};
 assert.equal((await findTicket(fake,ticket)).id,threadId);assert.equal(n,2);
});

test('Help opens a reason modal, then checks fresh membership before mutation',async()=>{
 const actions=[],calls=[];
 const bot=new DiscordBot({settings:async()=>settings,actOnOrder:async(...args)=>actions.push(args)},{fetcher:async(url,options)=>{
  calls.push({url,body:JSON.parse(options.body||'null')});return Response.json(url.includes('/members/')?{user:{id:buyer.id,username:buyer.name},roles:buyer.roles}:{});
 }});bot.applicationId=botId;
 const interaction={id:'414141414141414141',token:'fixture',type:3,guild_id:guildId,channel_id:threadId,message:{id:threadId},member:{user:{id:buyer.id},roles:[]},data:{custom_id:'order:1:help'}};
 await bot.handleInteraction(interaction);assert.equal(calls[0].body.type,9);assert.equal(actions.length,0);
 await bot.handleInteraction({...interaction,type:5,data:{...interaction.data,components:[{type:1,components:[{type:4,custom_id:'reason',value:'Need a cart'}]}]}});
 assert.equal(actions.length,1);assert.equal(actions[0][1],'help');assert.equal(actions[0][3],'Need a cart');assert.equal(actions[0][2].channelId,threadId);
});

test('Long help text stays inside Discord embed limits and cannot enable mentions',()=>{
 const {order}=fixture();order.notes='*'.repeat(1000);order.support={active:true,by_name:'*'.repeat(80),reason:'*'.repeat(500)};
 const message=orderMessage(order,settings),e=message.embeds[0];
 assert.ok(e.fields.every(f=>f.value.length<=1024));assert.ok(e.description.length+e.title.length+e.footer.text.length+e.fields.reduce((n,f)=>n+f.name.length+f.value.length,0)<=6000);
 assert.deepEqual(message.allowed_mentions,{parse:[]});
});


test('Only server-verified self-service requesters are mentioned or get requester help rights',()=>{
 const d=new Domain(initialState()),clanRole='777777777777777777';
 const clan=d.saveClan({name:'Partner',role_id:clanRole,active:true});
 const actor={id:buyer.id,name:'Admin',admin:true},formerAdmin={...actor,admin:false,roles:[clanRole]};
 const input={clan_id:clan.id,buyer_name:'Someone else',requester_id:buyer.id,lines:[{item:'Barrel',quantity:1}],mode:'pickup',market:'Test'};
 const managed=d.createOrder(input,actor);
 assert.equal(managed.requester_id,null,'A payload cannot opt an admin-created order into requester identity');
 assert.equal(managed.buyer_name,'Someone else');
 assert.equal(orderMessage(managed,settings,{mention:true}).content,'');
 assert.deepEqual(orderMessage(managed,settings,{mention:true}).allowed_mentions,{parse:[]});
 assert.throws(()=>d.support(managed.id,'help',formerAdmin),{status:403},'Former admin authorship does not grant requester help rights');
 const requested=d.createRequest({...input,requester_id:handler.id},formerAdmin);
 assert.equal(requested.requester_id,formerAdmin.id);assert.equal(requested.buyer_name,formerAdmin.name);
 assert.deepEqual(orderMessage(requested,settings,{mention:true}).allowed_mentions,{parse:[],users:[formerAdmin.id]});
 assert.equal(d.support(requested.id,'help',formerAdmin).support.active,true);
 delete d.data.orders.find(o=>o.id===requested.id).requester_id;
 assert.equal(orderMessage(d.order(requested.id),settings,{mention:true}).content,'','Legacy buyer IDs are not proof of requester identity');
});

test('Unconfirmed tickets back off across restarts without Discord calls or database writes',async t=>{
 t.mock.timers.enable({apis:['Date']});
 const f=fixture();f.domain.beginForumTicket(f.order.id,forumId,guildId);
 let writes=0;for(const name of ['beginForumTicket','markSyncError']){const original=f.store[name];f.store[name]=async(...args)=>{writes++;return original(...args);};}
 await f.bot().sync();assert.equal(writes,2);
 assert.equal(f.domain.order(f.order.id).discord_retry.next_at-Date.now(),60000);
 const calls=f.state.calls.length;
 for(let i=0;i<5;i++){t.mock.timers.tick(10000);await f.bot().sync();}
 assert.equal(f.state.calls.length,calls);assert.equal(writes,2);
 t.mock.timers.tick(10000);await f.bot().sync();assert.equal(writes,4);
 assert.equal(f.domain.order(f.order.id).discord_retry.next_at-Date.now(),120000);
 for(let i=0;i<6;i++){
  t.mock.timers.tick(f.domain.order(f.order.id).discord_retry.next_at-Date.now());await f.bot().sync();
 }
 assert.equal(f.domain.order(f.order.id).discord_retry.next_at-Date.now(),900000,'Backoff caps at fifteen minutes');
 f.domain.retryForumTicket(f.order.id,true);await f.bot().sync();
 assert.ok(f.state.thread,'An explicit admin retry bypasses the old version cooldown');
 assert.equal(f.domain.order(f.order.id).discord_retry,undefined);
});

test('Unconfirmed help notices do not rewrite embeds, tags or history during backoff',async t=>{
 t.mock.timers.enable({apis:['Date']});const f=fixture(),b=f.bot();await b.sync();
 f.domain.support(f.order.id,'help',buyer,'Question');f.domain.beginSupportNotice(f.order.id,1);
 f.state.calls=[];let writes=0;for(const name of ['beginSupportNotice','markSyncError']){const original=f.store[name];f.store[name]=async(...args)=>{writes++;return original(...args);};}
 await b.sync();const calls=f.state.calls.length;assert.equal(writes,2);
 t.mock.timers.tick(10000);await f.bot().sync();assert.equal(f.state.calls.length,calls);assert.equal(writes,2);
 t.mock.timers.tick(50000);await f.bot().sync();assert.equal(writes,4);
 assert.equal(f.state.messages.length,1,'An ambiguous reservation never reposts a notice');
 f.domain.support(f.order.id,'help_clear',{...handler,admin:true});await b.sync();
 assert.equal(f.domain.order(f.order.id).synced_version,f.domain.order(f.order.id).version,'A real action bypasses backoff');
 assert.equal(f.domain.order(f.order.id).discord_retry,undefined);
});

test('Stale sync results cannot delay or clear errors for a newer order version',()=>{
 const {domain,order}=fixture();domain.transition(order.id,'accept',handler);
 domain.markSyncError(order.id,'old failure',order.version);assert.equal(domain.order(order.id).discord_retry,undefined);
 domain.markSyncError(order.id,'current failure',2);const retry=domain.order(order.id).discord_retry;
 domain.markSynced(order.id,threadId,threadId,1);assert.deepEqual(domain.order(order.id).discord_retry,retry);
 assert.equal(domain.order(order.id).discord_error,'current failure');
});

test('Startup refresh preserves an unchanged archived open ticket, including failed edits',async()=>{
 for(const fail of [false,true]){
  const f=fixture();await f.bot().sync();f.state.thread.thread_metadata.archived=true;
  const b=f.bot();b.refreshIds.add(f.order.id);
  if(fail){const request=b.request.bind(b);b.request=async(path,method,...args)=>{if(method==='PATCH'&&path.includes('/messages/'))throw Error('edit failed');return request(path,method,...args);};}
  await b.sync();assert.equal(f.state.thread.thread_metadata.archived,true);
  assert.equal(f.domain.order(f.order.id).version,1);
  if(fail)assert.match(f.domain.order(f.order.id).discord_error,/edit failed/);
 }
});
