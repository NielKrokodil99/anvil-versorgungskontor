import { betterAuth } from 'better-auth';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { AppError, snowflake } from '../domain.mjs';
import { authConfig } from './config.mjs';

export function createAuth(env, database, schema, provider = 'sqlite', transaction = false, ipAddressHeaders = ['x-kontor-client-ip']) {
  const { origin } = authConfig(env);
  return betterAuth({
    appName: 'Anvil Versorgungskontor', baseURL: origin, secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [origin], database: drizzleAdapter(database, { schema, provider, transaction }),
    socialProviders: { discord: {
      clientId: env.DISCORD_CLIENT_ID, clientSecret: env.DISCORD_CLIENT_SECRET,
      scope: ['identify', 'email', 'guilds.members.read'],
    } },
    account: { encryptOAuthTokens: true, accountLinking: { enabled: false } },
    session: { expiresIn: 60 * 60 * 24 * 7, cookieCache: { enabled: false } },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 60 },
    advanced: { useSecureCookies: origin.startsWith('https:'), trustedProxyHeaders: false, ipAddress: { ipAddressHeaders } },
  });
}

export async function membership(config, accountId, accessToken, fetcher = fetch) {
  if (!snowflake(accountId) || !accessToken) throw new AppError('Discord-Anmeldung bitte erneuern.', 403);
  let response;
  try {
    response = await fetcher(`https://discord.com/api/v10/users/@me/guilds/${config.guildId}/member`, {
      headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(8000), redirect: 'error',
    });
  } catch { throw new AppError('Discord-Berechtigungen sind gerade nicht prüfbar.', 503); }
  if ([401, 403, 404].includes(response.status)) return false;
  if (!response.ok) throw new AppError('Discord-Berechtigungen sind gerade nicht prüfbar.', 503);
  const member = await response.json().catch(() => null);
  if (!member || member.user?.id !== accountId || !Array.isArray(member.roles) || member.roles.some(role => !snowflake(role))) {
    throw new AppError('Discord-Berechtigungen sind gerade nicht prüfbar.', 503);
  }
  return member.pending === true ? false : member.roles;
}

export async function identity(auth, env, request, fetcher = fetch) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return { authenticated: false, admin: false, actor: null };
  const accounts = await auth.api.listUserAccounts({ headers: request.headers });
  const account = accounts.find(value => value.providerId === 'discord');
  if (!account) return { authenticated: true, admin: false, actor: null };
  let token;
  try { token = await auth.api.getAccessToken({ headers: request.headers, body: { accountId: account.id } }); }
  catch { throw new AppError('Discord-Anmeldung bitte erneuern.', 403); }
  if (token.accessTokenExpiresAt && new Date(token.accessTokenExpiresAt).getTime() <= Date.now()) throw new AppError('Discord-Anmeldung bitte erneuern.', 403);
  const config = authConfig(env);
  const roles = await membership(config, account.accountId, token.accessToken, fetcher);
  const admin = roles !== false && roles.some(role => config.roles.includes(role));
  const member = roles !== false && roles.some(role => config.memberRoles.includes(role));
  return {
    authenticated: true, admin,
    actor: roles === false ? null : { id: account.accountId, name: session.user.name, roles, admin, member, canClaim: admin || member },
  };
}

// Tokens and account-management APIs are server-only. Account linking is disabled.
export function authHandler(auth, request) {
  const path = new URL(request.url).pathname.slice('/api/auth'.length);
  const allowed = new Set(['/sign-in/social', '/callback/discord', '/get-session', '/sign-out', '/error']);
  if (!allowed.has(path)) return new Response('Not found', { status: 404 });
  return auth.handler(request);
}
