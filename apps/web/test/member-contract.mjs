import assert from 'node:assert/strict';
import { seedRoleSession } from './auth-fixture.mjs';

export async function memberContract(runtime, env, fixture, admin) {
  const memberRole = env.DISCORD_MEMBER_ROLE_IDS.split(',')[0];
  const clanRole = '777777777777777777';
  const member = await seedRoleSession(runtime.auth, env, fixture, { id: '888888888888888888', roles: [memberRole] });
  const partner = await seedRoleSession(runtime.auth, env, fixture, { id: '999999999999999999', roles: [clanRole] });
  const other = await seedRoleSession(runtime.auth, env, fixture, { id: '111111111111111112', roles: [memberRole] });
  const call = (session, path, method = 'GET', data) => runtime.handler(new Request(`${env.BETTER_AUTH_URL}/api${path}`, {
    method, headers: { Cookie: session.cookie, 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined,
  }));
  const bridge = (operation, args) => runtime.handler(new Request(`${env.BETTER_AUTH_URL}/api/bridge`, {
    method: 'POST', headers: { 'X-Kontor-Bridge-Key': env.BRIDGE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({operation,args}),
  }));
  const payload = {clan_id:1,lines:[{item:'Barrel',quantity:3},{item:'Trencher Bread',quantity:4}],mode:'delivery',market:'Member destination'};
  assert.deepEqual(await (await call(member,'/session')).json(), {authenticated:true,admin:false,requester:true,canClaim:true});
  assert.deepEqual(await (await call(partner,'/session')).json(), {authenticated:true,admin:false,requester:false,canClaim:false});
  for (const [path,method,data] of [['/state','GET'],['/export','GET'],['/bot/download','GET'],['/orders','POST',payload],['/settings','PUT',{}],['/clans','POST',{}],['/discord/prepare','POST',{}]]) {
    assert.equal((await call(member,path,method,data)).status,403,`${path} remains admin-only`);
  }
  const clanResponse = await admin('/clans','POST',{name:'Partner contract',role_id:clanRole,active:true});
  assert.equal(clanResponse.status,201);
  const clan = await clanResponse.json();
  assert.deepEqual(await (await call(partner,'/session')).json(), {authenticated:true,admin:false,requester:true,canClaim:false});
  assert.equal((await call(member,'/requests','POST',{...payload,clan_id:clan.id})).status,403,'Member cannot impersonate a partner clan');
  assert.equal((await call(partner,'/requests','POST',payload)).status,403,'Clan-only requester cannot use the member clan');
  const created = await call(member,'/requests','POST',{...payload,buyer_name:'Forged buyer',buyer_id:other.member.id,requester_id:other.member.id,admin:true});
  assert.equal(created.status,201,await created.clone().text());
  const order = await created.json();
  assert.equal(order.buyer_name,member.user.name);
  assert.equal((await (await bridge('order',[order.id])).json()).requester_id,member.member.id,'Requester identity is server-owned');
  const managed=await (await admin('/orders','POST',{...payload,buyer_name:'Other player',requester_id:member.member.id})).json();
  assert.equal(managed.requester_id,null,'Admin payload cannot forge a self-service requester');
  assert.equal(managed.buyer_name,'Other player');
  const partnerCreated = await call(partner,'/requests','POST',{...payload,clan_id:clan.id});
  assert.equal(partnerCreated.status,201);
  const partnerOrder = await partnerCreated.json();
  const own = await (await call(member,'/requests')).json();
  assert.deepEqual(own.orders.map(o=>o.id),[order.id]);
  const bootstrap=await (await call(member,'/bootstrap')).json();
  assert.deepEqual(bootstrap.state.orders,own.orders);
  assert.equal(bootstrap.access.admin,false);assert.equal(bootstrap.access.requester,true);
  assert.equal(Object.hasOwn(bootstrap.state,'settings'),false);
  for(const key of ['settings','discord','owner','encryptedToken']) assert.equal(Object.hasOwn(own,key),false);
  for(const key of ['buyer_id','requester_id','discord_retry','assignee_id','discord_channel_id','discord_message_id','discord_error']) assert.equal(Object.hasOwn(own.orders[0],key),false);
  assert.equal(Object.hasOwn(own.clans[0],'role_id'),false);
  assert.equal((await call(member,`/requests/${order.id}/plan`)).status,200);
  assert.equal((await call(other,`/requests/${order.id}/plan`)).status,404);
  assert.equal((await call(member,`/orders/${order.id}/action`,'POST',{action:'accept'})).status,403,'Members act through Discord, not admin API');
  await admin(`/clans/${clan.id}`,'PUT',{...clan,active:false});
  assert.equal((await call(partner,'/requests')).status,403,'Clan removal immediately revokes website access');
  assert.equal((await call(partner,'/requests','POST',{...payload,clan_id:clan.id})).status,403);
  await admin(`/clans/${clan.id}`,'PUT',{...clan,active:true});
  assert.equal((await call(partner,'/requests')).status,200,'Clan approval restores access without a new session');
  member.member.roles=[];
  assert.equal((await call(member,'/requests')).status,403);
  member.member.roles=[memberRole]; member.member.pending=true;
  assert.equal((await call(member,'/requests')).status,403);
  member.member.pending=false;
  const messageId='121212121212121212',channelId='131313131313131313';
  assert.equal((await bridge('markSynced',[order.id,messageId,channelId,1])).status,200);
  const actor = session => ({id:session.member.id,name:session.user.name,roles:session.member.roles,guildId:env.DISCORD_GUILD_ID,messageId,channelId});
  assert.equal((await bridge('createOrder',[payload,actor(member)])).status,400,'Bot cannot create requests');
  assert.equal((await bridge('transition',[order.id,'accept',{...actor(partner),admin:true,staff:true,canClaim:true}])).status,400,'Legacy trusted-actor transition removed');
  assert.equal((await bridge('actOnOrder',[order.id,'accept',{...actor(partner),admin:true,canClaim:true}])).status,403,'Forged admin flags do not bypass role policy');
  for(const extra of [{guildId:'141414141414141414'},{messageId:'151515151515151515'},{channelId:'161616161616161616'},{pending:true}]) {
    assert.equal((await bridge('actOnOrder',[order.id,'accept',{...actor(member),...extra}])).status,403);
  }
  const claims=await Promise.all([bridge('actOnOrder',[order.id,'accept',actor(member)]),bridge('actOnOrder',[order.id,'accept',actor(other)])]);
  assert.deepEqual(claims.map(r=>r.status).sort(),[200,409]);
  const winner=claims[0].status===200?member:other, loser=winner===member?other:member;
  assert.equal((await bridge('actOnOrder',[order.id,'completed',actor(loser)])).status,403);
  assert.equal((await bridge('actOnOrder',[order.id,'completed',{...actor(winner),roles:[]}])).status,403,'Revoked Member role cannot finish a claim');
  assert.equal((await bridge('actOnOrder',[order.id,'completed',actor(winner)])).status,200);
  assert.equal((await bridge('actOnOrder',[order.id,'completed',actor(winner)])).status,409);
  assert.equal((await bridge('markSynced',[partnerOrder.id,messageId,channelId,1])).status,200);
  assert.equal((await bridge('actOnOrder',[partnerOrder.id,'help',actor(partner),'Delivery question'])).status,200,'Approved requester can request help without Member role');
  assert.equal((await bridge('actOnOrder',[partnerOrder.id,'help',actor(member),'Again'])).status,409);
  assert.equal((await bridge('actOnOrder',[partnerOrder.id,'help_clear',actor(partner)])).status,403);
  assert.equal((await bridge('actOnOrder',[partnerOrder.id,'help_clear',{...actor(partner),admin:true,canClaim:true}])).status,403);
  assert.equal((await bridge('actOnOrder',[partnerOrder.id,'accept',actor(member)])).status,200);
  assert.equal((await bridge('actOnOrder',[partnerOrder.id,'help_clear',actor(member)])).status,200);
  assert.equal((await bridge('actOnOrder',[partnerOrder.id,'help',actor(partner),'Too soon'])).status,429);

  assert.equal((await bridge('actOnOrder',[partnerOrder.id,'completed',{...actor(other),roles:env.DISCORD_ALLOWED_ROLE_IDS.split(',')}])).status,200,'Kontor role can finish another member’s claim');
  const forumOrder=await(await call(partner,'/requests','POST',{...payload,clan_id:clan.id})).json();
  const forumId='171717171717171717',threadId='181818181818181818';
  const reservations=await Promise.all([bridge('beginForumTicket',[forumOrder.id,forumId,env.DISCORD_GUILD_ID]),bridge('beginForumTicket',[forumOrder.id,forumId,env.DISCORD_GUILD_ID])]);
  const tickets=await Promise.all(reservations.map(r=>r.json()));
  assert.equal(tickets.filter(t=>t.create).length,1,'Only one bot can reserve creation');
  assert.equal(tickets[0].key,tickets[1].key);
  assert.equal((await bridge('bindForumTicket',[forumOrder.id,tickets[0].key,threadId,threadId])).status,200);
  assert.equal((await bridge('markSynced',[forumOrder.id,messageId,channelId,1])).status,409,'A forum binding cannot be replaced by a text message');
  assert.equal((await bridge('markSynced',[forumOrder.id,threadId,threadId,1])).status,200);
  assert.equal((await bridge('actOnOrder',[forumOrder.id,'help',actor(partner),'Wrong message'])).status,403);
  const forumActor={...actor(partner),channelId:threadId,messageId:threadId};
  await admin(`/clans/${clan.id}`,'PUT',{...clan,active:false});
  assert.equal((await bridge('actOnOrder',[forumOrder.id,'help',forumActor,'Revoked clan'])).status,403);
  await admin(`/clans/${clan.id}`,'PUT',{...clan,active:true});
  assert.equal((await bridge('actOnOrder',[forumOrder.id,'help',forumActor,'Need a cart'])).status,200);
  assert.equal((await bridge('actOnOrder',[forumOrder.id,'accept',forumActor])).status,403,'Forum access still does not grant claiming');
  const updated=await(await call(partner,'/requests')).json(),view=updated.orders.find(o=>o.id===forumOrder.id);
  assert.equal(view.discord_url,`https://discord.com/channels/${env.DISCORD_GUILD_ID}/${threadId}`);
  assert.deepEqual(view.support,{active:true,reason:'Need a cart',by_name:partner.user.name});
  assert.equal(Object.hasOwn(view,'forum_ticket'),false);
  const current=await (await bridge('order',[forumOrder.id])).json();
  assert.equal((await bridge('markSyncError',[forumOrder.id,'Temporary Discord failure',current.version])).status,200);
  const deferred=await (await bridge('order',[forumOrder.id])).json();
  assert.equal(deferred.discord_retry.attempts,1);assert.equal(deferred.discord_retry.version,current.version);
  assert.ok(deferred.discord_retry.next_at>Date.now(),'Retry deadline survives independent bridge calls/storage round trips');
  assert.equal((await bridge('markSynced',[forumOrder.id,threadId,threadId,current.version])).status,200);
  assert.equal((await (await bridge('order',[forumOrder.id])).json()).discord_retry,undefined);
  assert.equal((await call(partner,`/orders/${forumOrder.id}/retry-ticket`,'POST',{})).status,403);

}
