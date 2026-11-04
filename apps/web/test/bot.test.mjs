import test from 'node:test';
import assert from 'node:assert/strict';
import {DiscordBot,discordActor,commandDefinitions,orderMessage} from '../bot/discord.mjs';
import {Domain,initialState} from '../lib/domain.mjs';
import {botInviteUrl} from '../bot/setup.mjs';

const settings={guildId:'222222222222222222',channelId:'131313131313131313',name:'Kontor',memberRoleIds:['666666666666666666'],adminRoleIds:['333333333333333333']};
const member={user:{id:'888888888888888888',username:'Member'},roles:settings.memberRoleIds};
const interaction={id:'191919191919191919',token:'fixture',type:3,guild_id:settings.guildId,channel_id:settings.channelId,member,message:{id:'121212121212121212'},data:{custom_id:'order:1:accept'}};

test('Validated tokens provide a server-scoped invite before channel access, and invalid tokens clear it',async()=>{
 const events=[];let valid=true;
 const bot=new DiscordBot({settings:async()=>settings},{onValidated:async data=>events.push(data),fetcher:async url=>{
  if(url.endsWith('/oauth2/applications/@me'))return valid?Response.json({id:'111111111111111111'}):Response.json({message:'Invalid token'},{status:401});
  assert.equal(events.length,1,'Invite must be emitted before testing channel access');
  return Response.json({code:50001},{status:403});
 }});
 await assert.rejects(bot.start('fixture-only-secret'));
 assert.equal(bot.status().configured,true);
 const invite=new URL(events[0].inviteUrl);
 assert.equal(invite.searchParams.get('guild_id'),settings.guildId);
 assert.equal(invite.searchParams.get('disable_guild_select'),'true');
 const permissions=BigInt(invite.searchParams.get('permissions'));
 for(const bit of [10n,11n,14n,16n,34n,38n])assert.ok(permissions&(1n<<bit));
 assert.equal(permissions&8n,0n);
 assert.equal(events[0].inviteUrl.includes('fixture-only-secret'),false);
 valid=false;await assert.rejects(bot.start('invalid-fixture-secret'));
 assert.equal(bot.status().configured,false);assert.equal(bot.status().applicationId,null);assert.equal(events.length,1);
 assert.equal(botInviteUrl('invalid',settings.guildId),null);
 bot.stop();
});

test('A valid token still produces an invite when the channel has not been configured',async()=>{
 const invites=[];
 const bot=new DiscordBot({settings:async()=>({...settings,channelId:''})},{onValidated:async data=>invites.push(data),fetcher:async()=>Response.json({id:'111111111111111111'})});
 await bot.start('fixture-only-secret');
 assert.equal(invites.length,1);assert.equal(bot.state,'Einrichtung unvollständig');assert.equal(bot.stopping,true);
 assert.match(bot.error,/DISCORD_CHANNEL_ID/);bot.stop();
});

test('Discord permission bits and clan roles never grant Member or Kontor access',()=>{
 assert.equal(discordActor({...interaction,member:{...member,roles:[],permissions:'8'}},settings).canClaim,false);
 assert.equal(discordActor({...interaction,member:{...member,roles:['777777777777777777']}},settings).canClaim,false);
 assert.equal(discordActor(interaction,settings).canClaim,true);
 assert.equal(discordActor({...interaction,member:{...member,roles:settings.adminRoleIds}},settings).admin,true);
 assert.throws(()=>discordActor({...interaction,guild_id:'other'},settings));
 assert.throws(()=>discordActor({...interaction,member:{...member,pending:true}},settings));
 assert.deepEqual(commandDefinitions(),[]);
});

test('Request embed includes every requested line and claim/finish and help buttons',()=>{
 const domain=new Domain(initialState());
 const order=domain.createOrder({clan_id:1,lines:[{item:'Barrel',quantity:3},{item:'Trencher Bread',quantity:4}],mode:'delivery',market:'@everyone'}, {id:'buyer',name:'Buyer'});
 let message=orderMessage(order,settings);
 assert.match(message.embeds[0].description,/3.*Fass/);
 assert.match(message.embeds[0].description,/4.*Brot/);
 assert.deepEqual(message.allowed_mentions,{parse:[]});
 assert.deepEqual(message.components[0].components.map(b=>b.custom_id),['order:1:accept','order:1:help']);
 domain.transition(order.id,'accept',{id:member.user.id,name:'Member',canClaim:true});
 message=orderMessage(domain.order(order.id),settings);
 assert.deepEqual(message.components[0].components.map(b=>b.custom_id),['order:1:completed','order:1:help']);
 domain.transition(order.id,'completed',{id:member.user.id,name:'Member',canClaim:true});
 assert.deepEqual(orderMessage(domain.order(order.id),settings).components,[]);
});

test('Button handler acknowledges privately, refreshes membership and calls the restricted bridge',async()=>{
 const calls=[], actions=[];
 let fresh=member;
 const bot=new DiscordBot({settings:async()=>settings,actOnOrder:async(...args)=>actions.push(args)}, {fetcher:async(url,options)=>{
  calls.push({url,body:options.body?JSON.parse(options.body):null});
  return Response.json(url.includes('/members/')?fresh:{});
 }});
 bot.applicationId='111111111111111111';
 await bot.handleInteraction(interaction);
 assert.deepEqual(calls[0].body,{type:5,data:{flags:64}});
 assert.ok(calls[1].url.endsWith(`/guilds/${settings.guildId}/members/${member.user.id}`));
 assert.equal(actions.length,1);
 assert.deepEqual(actions[0].slice(0,2),[1,'accept']);
 assert.equal(actions[0][2].messageId,interaction.message.id);
 fresh={...member,roles:[]};
 await bot.handleInteraction(interaction);
 assert.equal(actions.length,1,'A stale Member role in the gateway payload cannot bypass fresh membership');
 assert.match(calls.at(-1).body.content,/Mitgliedsrolle/);
 await bot.handleInteraction({...interaction,type:2,data:{name:'bestellen'}});
 assert.equal(actions.length,1);
 assert.match(calls.at(-1).body.content,/Website/);
});

test('Bot edits existing embeds after transitions and retries failed notification posts',async t=>{
 t.mock.timers.enable({apis:['Date']});
 const domain=new Domain(initialState());
 const order=domain.createOrder({clan_id:1,lines:[{item:'Barrel',quantity:1}],mode:'pickup',market:'Test'}, {id:'buyer',name:'Buyer'});
 let fail=true;const writes=[];
 const bot=new DiscordBot({settings:async()=>settings,orders:async()=>domain.orders(),markSynced:(...args)=>domain.markSynced(...args),markSyncError:(...args)=>domain.markSyncError(...args)}, {fetcher:async(url,options)=>{
  if(options.method==='GET')return Response.json({id:settings.channelId,type:0,guild_id:settings.guildId});
  writes.push({url,method:options.method,body:JSON.parse(options.body)});
  if(fail)return Response.json({code:50001},{status:403});
  return Response.json({id:'121212121212121212'});
 }});
 bot.stopping=false;bot.state='verbunden';
 await bot.sync();
 assert.equal(domain.order(order.id).synced_version,0);
 fail=false;t.mock.timers.tick(60000);await bot.sync();
 assert.equal(domain.order(order.id).synced_version,1);
 assert.equal(writes.at(-1).body.enforce_nonce,true);
 domain.transition(order.id,'accept',{id:member.user.id,name:'Member',canClaim:true});
 await bot.sync();
 assert.equal(writes.at(-1).method,'PATCH');
 assert.equal(writes.at(-1).body.components[0].components[0].custom_id,'order:1:completed');
 assert.equal(domain.order(order.id).synced_version,2);
});

test('Startup removes only legacy Kontor commands and refreshes existing active embeds',async()=>{
 const calls=[];
 class Socket {close(){} }
 const bot=new DiscordBot({settings:async()=>settings,orders:async()=>[{id:1,status:'accepted'},{id:2,status:'completed'}]}, {Socket,fetcher:async(url,options)=>{
  calls.push({url,method:options.method});
  if(options.method==='DELETE')return new Response(null,{status:204});
  if(url.endsWith('/oauth2/applications/@me'))return Response.json({id:'111111111111111111'});
  if(url.endsWith('/commands'))return Response.json([{id:'old',name:'bestellen'},{id:'keep',name:'unrelated'}]);
  if(url.includes('/channels/'))return Response.json({guild_id:settings.guildId,type:0});
  if(url.endsWith('/gateway/bot'))return Response.json({url:'wss://gateway.example.test'});
  throw new Error(`Unexpected request ${url}`);
 }});
 try{
  await bot.start('fixture-token');
  assert.deepEqual(calls.filter(c=>c.method==='DELETE').map(c=>c.url.split('/').at(-1)),['old']);
  assert.deepEqual([...bot.refreshIds],[1]);
 }finally{bot.stop();}
});


test('Announcement channels remain supported for startup, posting and edits',async()=>{
 const domain=new Domain(initialState()),writes=[];
 const order=domain.createRequest({clan_id:1,lines:[{item:'Barrel',quantity:1}],mode:'pickup',market:'Test'}, {id:member.user.id,name:'Member',member:true});
 class Socket{close(){}}
 const store={settings:async()=>settings,orders:async()=>domain.orders(),markSynced:(...args)=>domain.markSynced(...args),markSyncError:(...args)=>domain.markSyncError(...args)};
 const bot=new DiscordBot(store,{Socket,fetcher:async(url,options)=>{
  if(url.endsWith('/oauth2/applications/@me'))return Response.json({id:'111111111111111111'});
  if(url.endsWith('/commands'))return Response.json([]);
  if(url.endsWith('/gateway/bot'))return Response.json({url:'wss://gateway.example.test'});
  if(options.method==='GET')return Response.json({id:settings.channelId,guild_id:settings.guildId,type:5});
  writes.push(options.method);return Response.json({id:'121212121212121212'});
 }});
 try{
  await bot.start('fixture-token');bot.state='verbunden';await bot.sync();
  domain.transition(order.id,'accept',{id:member.user.id,name:'Member',canClaim:true});await bot.sync();
  assert.deepEqual(writes,['POST','PATCH']);assert.equal(domain.order(order.id).synced_version,2);
 }finally{bot.stop();}
});
