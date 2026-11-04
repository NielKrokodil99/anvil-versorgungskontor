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

const membershipErrors = {
  DISCORD_RATE_LIMITED: 'Discord begrenzt gerade die Berechtigungsprüfungen. Wir versuchen es nach der Wartezeit erneut.',
  DISCORD_TIMEOUT: 'Discord antwortet nicht rechtzeitig auf die Berechtigungsprüfung. Wir versuchen es erneut.',
  DISCORD_UNREACHABLE: 'Discord ist für die Berechtigungsprüfung nicht erreichbar. Wir versuchen es erneut.',
  DISCORD_UPSTREAM_ERROR: 'Discord meldet einen Fehler bei der Berechtigungsprüfung. Wir versuchen es erneut.',
  DISCORD_INVALID_RESPONSE: 'Discord hat eine ungültige Antwort auf die Berechtigungsprüfung gesendet.',
};
function membershipUnavailable(code, retryAfterSeconds = 10, upstreamStatus, networkCode) {
  const error = Object.assign(new AppError(membershipErrors[code], 503), { code, retryAfterSeconds, upstreamStatus });
  // Never log OAuth tokens, request/response bodies, user IDs or raw fetch errors.
  console.warn('Discord membership check failed', JSON.stringify({ code, upstreamStatus, retryAfterSeconds, networkCode }));
  return error;
}

export async function membership(config, accountId, accessToken, fetcher = fetch, observe = () => {}) {
  if (!snowflake(accountId) || !accessToken) throw new AppError('Discord-Anmeldung bitte erneuern.', 403);
  let response;
  try {
    response = await fetcher(`https://discord.com/api/v10/users/@me/guilds/${config.guildId}/member`, {
      headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(8000), redirect: 'error',
    });
  } catch (error) {
    const networkCode = ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET'].includes(error?.cause?.code) ? error.cause.code : undefined;
    throw membershipUnavailable(error?.name === 'TimeoutError' ? 'DISCORD_TIMEOUT' : 'DISCORD_UNREACHABLE', 10, undefined, networkCode);
  }
  observe(response);
  if ([401, 403, 404].includes(response.status)) return false;
  if (response.status === 429) {
    const body = await response.json().catch(() => null);
    const delays = [response.headers.get('Retry-After'), body?.retry_after]
      .filter(value => typeof value === 'number' || (typeof value === 'string' && value.trim() !== ''))
      .map(Number).filter(value => Number.isFinite(value) && value > 0);
    const delay = delays.length ? Math.ceil(Math.max(...delays)) : 60;
    throw membershipUnavailable('DISCORD_RATE_LIMITED', delay, 429);
  }
  if (!response.ok) throw membershipUnavailable('DISCORD_UPSTREAM_ERROR', 10, response.status);
  const member = await response.json().catch(error => {
    if (error?.name === 'SyntaxError') return null;
    throw membershipUnavailable(error?.name === 'TimeoutError' ? 'DISCORD_TIMEOUT' : 'DISCORD_UNREACHABLE');
  });
  if (!member || member.user?.id !== accountId || !Array.isArray(member.roles) || member.roles.some(role => !snowflake(role))) {
    throw membershipUnavailable('DISCORD_INVALID_RESPONSE', 30, response.status);
  }
  return member.pending === true ? false : member.roles;
}

export async function identity(auth, env, request, fetcher = fetch, checkMembership = membership) {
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
  const roles = await checkMembership(config, account.accountId, token.accessToken, fetcher);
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
