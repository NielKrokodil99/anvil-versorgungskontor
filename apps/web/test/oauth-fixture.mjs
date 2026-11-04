import assert from 'node:assert/strict';
import { discordUser } from './auth-fixture.mjs';

// Exercise the real OAuth state/callback/account/session path. Only Discord's
// token and profile HTTP responses are replaced; no production auth bypass.
export async function discordSignIn(runtime, env) {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (input, options) => {
    const url = decodeURI(String(input instanceof Request ? input.url : input)).replaceAll("%40", "@");
    if (!url.startsWith('https://discord.com/')) return originalFetch(input, options);
    requests.push(url);
    if (url === 'https://discord.com/api/oauth2/token') {
      const request = new Request(input, options);
      const body = new URLSearchParams(await request.text());
      assert.equal(body.get('grant_type'), 'authorization_code');
      assert.equal(body.get('code'), 'fixture-code');
      assert.equal(body.get('redirect_uri'), `${env.BETTER_AUTH_URL}/api/auth/callback/discord`);
      return Response.json({ access_token: 'test-access-token', token_type: 'Bearer', expires_in: 3600, scope: 'identify email guilds.members.read' });
    }
    assert.equal(url, 'https://discord.com/api/users/@me', 'Unexpected Discord request');
    assert.equal(new Headers(options?.headers).get('authorization'), 'Bearer test-access-token');
    return Response.json({ id: discordUser, username: 'OAuth Operator', email: 'oauth-operator@example.test', verified: true, avatar: null, discriminator: '0' });
  };
  try {
    const login = await runtime.handler(new Request(`${env.BETTER_AUTH_URL}/api/auth/sign-in/social`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: env.BETTER_AUTH_URL },
      body: JSON.stringify({ provider: 'discord', callbackURL: '/' }),
    }));
    assert.equal(login.status, 200);
    const state = new URL((await login.json()).url).searchParams.get('state');
    assert.ok(state);
    const stateCookies = login.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
    const callback = await runtime.handler(new Request(`${env.BETTER_AUTH_URL}/api/auth/callback/discord?code=fixture-code&state=${encodeURIComponent(state)}`, { headers: { Cookie: stateCookies } }));
    assert.equal(callback.status, 302);
    assert.equal(new URL(callback.headers.get('location'), env.BETTER_AUTH_URL).href, `${env.BETTER_AUTH_URL}/`, 'OAuth callback must finish successfully');
    const cookie = callback.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
    const session = await runtime.auth.api.getSession({ headers: new Headers({ Cookie: cookie }) });
    assert.ok(session?.user.id, 'Callback must issue a persisted, valid session');
    const replay = await runtime.handler(new Request(`${env.BETTER_AUTH_URL}/api/auth/callback/discord?code=fixture-code&state=${encodeURIComponent(state)}`, { headers: { Cookie: stateCookies } }));
    assert.notEqual(new URL(replay.headers.get('location'), env.BETTER_AUTH_URL).pathname, '/', 'OAuth state must not be reusable');
    assert.deepEqual(requests, ['https://discord.com/api/oauth2/token', 'https://discord.com/api/users/@me']);
    return { cookie, user: session.user };
  } finally { globalThis.fetch = originalFetch; }
}
