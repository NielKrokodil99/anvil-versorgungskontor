import assert from 'node:assert/strict';
import { memberContract } from './member-contract.mjs';
import { discordSignIn } from './oauth-fixture.mjs';

export async function contract(runtime, env, fixture) {
  fixture.state.roles = [];
  const first = await discordSignIn(runtime, env);
  const deniedHeaders = { Cookie: first.cookie };
  const deniedSession = await runtime.handler(new Request(`${env.BETTER_AUTH_URL}/api/session`, { headers: deniedHeaders }));
  assert.deepEqual(await deniedSession.json(), { authenticated: true, admin: false, requester: false, canClaim: false }, 'Successful OAuth without an allowed role must report denied management access');
  assert.equal((await runtime.handler(new Request(`${env.BETTER_AUTH_URL}/api/state`, { headers: deniedHeaders }))).status, 403);
  fixture.state.roles = env.DISCORD_ALLOWED_ROLE_IDS.split(',');
  const { cookie, user } = await discordSignIn(runtime, env);
  assert.equal(user.id, first.user.id, 'Returning OAuth sign-in reuses the account');
  const call = (path, method = 'GET', data, headers = {}) => runtime.handler(new Request(`${env.BETTER_AUTH_URL}/api${path}`, {
    method, headers: { Cookie: cookie, 'Content-Type': 'application/json', ...headers }, body: data ? JSON.stringify(data) : undefined,
  }));
  const anon = (headers = {}) => runtime.handler(new Request(`${env.BETTER_AUTH_URL}/api/state`, { headers }));
  assert.equal((await anon()).status, 401);
  assert.equal((await anon({ 'oai-authenticated-user-id': 'attacker', 'oai-authenticated-user-email': 'attacker@example.test' })).status, 401);
  assert.equal((await anon({ Cookie: 'better-auth.session_token=forged' })).status, 401);
  assert.deepEqual(await (await call('/session')).json(), { authenticated: true, admin: true, requester: true, canClaim: true });
  assert.equal((await call('/auth/get-access-token', 'POST', { providerId: 'discord' })).status, 404);
  const ctx = await runtime.auth.$context;
  const [account] = await runtime.auth.api.listUserAccounts({ headers: new Headers({ Cookie: cookie }) });
  await ctx.internalAdapter.updateAccount(account.id, { accessTokenExpiresAt: new Date(0) });
  assert.equal((await call('/state')).status, 403, 'Expired access without a refresh token requires sign-in');
  await ctx.internalAdapter.updateAccount(account.id, { accessTokenExpiresAt: new Date(Date.now() + 3_600_000) });
  assert.equal((await call('/orders', 'POST', { notes: 'x'.repeat(100_001) })).status, 413);
  fixture.state.roles = [];
  assert.equal((await call('/state')).status, 403, 'Role revocation applies to the very next request');
  fixture.state.roles = env.DISCORD_ALLOWED_ROLE_IDS.split(',');
  fixture.state.pending = true;
  assert.equal((await call('/state')).status, 403);
  fixture.state.pending = false;
  fixture.state.status = 503;
  assert.equal((await call('/state')).status, 503, 'Discord outage cannot grant access');
  fixture.state.status = 200;
  assert.equal((await call('/orders', 'POST', {}, { Origin: 'https://evil.example' })).status, 403);
  const created = await call('/orders', 'POST', { clan_id: 1, buyer_name: 'Contract test', lines: [{ item: 'Barrel', quantity: 2 }], mode: 'pickup', market: 'Test' });
  assert.equal(created.status, 201, await created.clone().text());
  const order = await created.json();
  const claims = await Promise.all([call(`/orders/${order.id}/action`, 'POST', { action: 'accept' }), call(`/orders/${order.id}/action`, 'POST', { action: 'accept' })]);
  assert.deepEqual(claims.map(response => response.status).sort(), [200, 409]);
  const exported = await (await call('/export')).json();
  for (const field of ['owner', 'encryptedToken', 'BETTER_AUTH_SECRET', 'BRIDGE_KEY']) assert.equal(Object.hasOwn(exported, field), false);
  assert.equal((await call('/bridge', 'POST', { operation: 'orders' })).status, 403);
  assert.equal((await call('/bridge', 'POST', { operation: 'not-an-operation' }, { 'X-Kontor-Bridge-Key': env.BRIDGE_KEY })).status, 400);
  assert.equal((await call('/bridge', 'POST', { operation: 'orders' }, { 'X-Kontor-Bridge-Key': env.BRIDGE_KEY })).status, 200);
  await memberContract(runtime, env, fixture, call);
  const login = await call('/auth/sign-in/social', 'POST', { provider: 'discord', callbackURL: '/' }, { Origin: env.BETTER_AUTH_URL });
  assert.equal(login.status, 200, await login.clone().text());
  const oauth = new URL((await login.json()).url);
  assert.equal(oauth.hostname, 'discord.com');
  assert.ok(oauth.searchParams.get('scope').includes('guilds.members.read'));
  assert.ok(oauth.searchParams.get('state'));
  assert.equal(oauth.searchParams.get('redirect_uri'), `${env.BETTER_AUTH_URL}/api/auth/callback/discord`);
  const invalidCallback = await call('/auth/callback/discord?code=fake&state=fake');
  assert.ok([302, 400, 401].includes(invalidCallback.status));
  assert.equal((await call('/auth/sign-out', 'POST', {}, { Origin: env.BETTER_AUTH_URL })).status, 200);
  assert.equal((await call('/state')).status, 401);
}

