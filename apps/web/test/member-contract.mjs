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
  const created = await call(member,'/requests','POST',{...payload,buyer_name:'Forged buyer',buyer_id:other.member.id,admin:true});
  assert.equal(created.status,201,await created.clone().text());
  const order = await created.json();
  assert.equal(order.buyer_name,member.user.name);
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
  for(const key of ['buyer_id','assignee_id','discord_channel_id','discord_message_id','discord_error']) assert.equal(Object.hasOwn(own.orders[0],key),false);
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
  assert.equal((await bridge('actOnOrder',[partnerOrder.id,'accept',actor(member)])).status,200);
  assert.equal((await bridge('actOnOrder',[partnerOrder.id,'completed',{...actor(other),roles:env.DISCORD_ALLOWED_ROLE_IDS.split(',')}])).status,200,'Kontor role can finish another member’s claim');
}
