import { AppError, snowflake } from '../domain.mjs';

export function authConfig(env) {
  const required = ['BETTER_AUTH_URL', 'BETTER_AUTH_SECRET', 'DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET', 'DISCORD_GUILD_ID', 'DISCORD_ALLOWED_ROLE_IDS'];
  if (required.some(key => !env[key])) throw new AppError('Discord-Anmeldung ist noch nicht eingerichtet.', 503);
  const url = new URL(env.BETTER_AUTH_URL);
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) {
    throw new AppError('Ungültige Anmeldekonfiguration.', 503);
  }
  const roles = [...new Set(env.DISCORD_ALLOWED_ROLE_IDS.split(',').map(value => value.trim()).filter(Boolean))];
  const memberRoles = [...new Set((env.DISCORD_MEMBER_ROLE_IDS || '').split(',').map(value => value.trim()).filter(Boolean))];
  if (memberRoles.some(role => !snowflake(role))) throw new AppError('Ungültige Mitgliedsrollen.', 503);
  if (env.DISCORD_CHANNEL_ID && !snowflake(env.DISCORD_CHANNEL_ID)) throw new AppError('Ungültige DISCORD_CHANNEL_ID.', 503);
  if (env.BETTER_AUTH_SECRET.length < 32 || !snowflake(env.DISCORD_CLIENT_ID) || !snowflake(env.DISCORD_GUILD_ID) || !roles.length || roles.some(role => !snowflake(role))) {
    throw new AppError('Ungültige Anmeldekonfiguration.', 503);
  }
  return { origin: url.origin, guildId: env.DISCORD_GUILD_ID, roles, memberRoles };
}

export function validateDeployment(env) {
  authConfig(env);
  if (!/^[a-f0-9]{64}$/i.test(env.TOKEN_ENCRYPTION_KEY || '') || (env.BRIDGE_KEY || '').length < 32) {
    throw new Error('Set TOKEN_ENCRYPTION_KEY to 64 hex characters and BRIDGE_KEY to at least 32 random characters.');
  }
}
