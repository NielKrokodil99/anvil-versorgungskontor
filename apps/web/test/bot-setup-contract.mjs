import assert from 'node:assert/strict';
import {createApplication} from '../lib/server/application.mjs';

export async function botSetupContract(runtime,env,fixture,cookie,call){
 const legacyChannel='131313131313131313',channel='141414141414141414',application='151515151515151515';
 await call('/settings','PUT',{name:'Legacy setup',guildId:env.DISCORD_GUILD_ID,channelId:legacyChannel});
 const handler=createApplication({env:{...env,DISCORD_CHANNEL_ID:channel},store:runtime.store,getAuth:()=>runtime.auth,fetcher:fixture.fetcher});
 const request=(path,method='GET',data,headers={Cookie:cookie})=>handler(new Request(`${env.BETTER_AUTH_URL}/api${path}`,{method,headers:{'Content-Type':'application/json',...headers},...(data?{body:JSON.stringify(data)}:{})}));
 const response=await request('/state');assert.equal(response.status,200,await response.clone().text());
 const settings=(await response.json()).settings;
 assert.equal(settings.guildId,env.DISCORD_GUILD_ID);assert.equal(settings.channelId,channel);assert.equal(settings.channelManaged,true);
 assert.equal((await call('/state')).status,200);
 assert.equal((await(await call('/state')).json()).settings.channelId,legacyChannel,'Existing installations retain their stored channel');
 assert.equal((await request('/settings','PUT',{name:'Renamed'})).status,200);
 assert.equal(JSON.parse((await runtime.store.read()).payload).settings.channelId,legacyChannel,'Reading/saving a name must not copy environment overrides into storage');
 assert.equal((await request('/settings','PUT',{name:'Forged',channelId:legacyChannel})).status,400);
 assert.equal((await request('/settings','PUT',{name:'Forged',guildId:legacyChannel})).status,400);
 const bridge=(operation,args=[])=>request('/bridge','POST',{operation,args},{'X-Kontor-Bridge-Key':env.BRIDGE_KEY});
 const operational=await(await bridge('settings')).json();assert.equal(operational.channelId,channel);assert.equal(operational.guildId,env.DISCORD_GUILD_ID);
 assert.equal((await request('/bridge','POST',{operation:'heartbeat',args:[{configured:true,applicationId:application}]})).status,403);
 await bridge('heartbeat',[{state:'Fehler',configured:true,applicationId:application,error:'Not invited yet',inviteUrl:'https://untrusted.example/'}]);
 const snapshot=await(await request('/state')).json(),invite=new URL(snapshot.discord.inviteUrl);
 assert.equal(snapshot.discord.configured,true);assert.equal(snapshot.discord.state,'Fehler');
 assert.equal(invite.origin,'https://discord.com');assert.equal(invite.searchParams.get('client_id'),application);assert.equal(invite.searchParams.get('guild_id'),env.DISCORD_GUILD_ID);
 assert.equal(JSON.parse((await runtime.store.read()).payload).encryptedToken,null,'Environment bot setup does not store a token in web data');
 const anonymous=await(await request('/bootstrap','GET',undefined,{})).json();assert.equal(anonymous.state.discord.inviteUrl,undefined);
 await bridge('heartbeat',[{state:'Fehler',configured:false,applicationId:null}]);
 const invalid=(await(await request('/state')).json()).discord;assert.equal(invalid.configured,false);assert.equal(invalid.inviteUrl,null);
}
