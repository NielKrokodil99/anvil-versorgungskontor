import { randomBytes } from 'node:crypto';
import { symmetricEncrypt, makeSignature } from 'better-auth/crypto';

export const discordUser = '444444444444444444';
export const deniedDiscordUser = '555555555555555555';
export function testEnv(overrides = {}) {
  return {
    BETTER_AUTH_URL: 'http://127.0.0.1:5173', BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
    DISCORD_CLIENT_ID: '111111111111111111', DISCORD_CLIENT_SECRET: 'test-only-client-secret',
    DISCORD_GUILD_ID: '222222222222222222', DISCORD_ALLOWED_ROLE_IDS: '333333333333333333',
    TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('hex'), BRIDGE_KEY: randomBytes(32).toString('hex'),
    SQLITE_PATH: ':memory:', ...overrides,
  };
}
export function discordFixture(env) {
  const state = { roles: env.DISCORD_ALLOWED_ROLE_IDS.split(','), status: 200, pending: false };
  const fetcher = async (url, options) => {
    if (url === `https://discord.com/api/v10/users/@me/guilds/${env.DISCORD_GUILD_ID}/member` && options.headers.Authorization === 'Bearer test-denied-access-token') {
      return Response.json({ user: { id: deniedDiscordUser }, roles: [], pending: false });
    }
    if (url !== `https://discord.com/api/v10/users/@me/guilds/${env.DISCORD_GUILD_ID}/member` || options.headers.Authorization !== 'Bearer test-access-token') throw new Error('Unexpected Discord request');
    return Response.json({ user: { id: discordUser }, roles: state.roles, pending: state.pending }, { status: state.status });
  };
  return { state, fetcher };
}
export async function seedSession(auth, env, { accountId = discordUser, accessToken = 'test-access-token' } = {}) {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser({ name: 'QA Operator', email: `${randomBytes(8).toString('hex')}@example.test`, emailVerified: true });
  await ctx.internalAdapter.createAccount({
    userId: user.id, providerId: 'discord', accountId,
    accessToken: await symmetricEncrypt({ key: env.BETTER_AUTH_SECRET, data: accessToken }),
    accessTokenExpiresAt: new Date(Date.now() + 3_600_000), scope: 'identify email guilds.members.read',
  });
  const session = await ctx.internalAdapter.createSession(user.id);
  const name = ctx.authCookies.sessionToken.name;
  const value = encodeURIComponent(`${session.token}.${await makeSignature(session.token, env.BETTER_AUTH_SECRET)}`);
  return { user, session, cookie: `${name}=${value}`, name, value };
}
