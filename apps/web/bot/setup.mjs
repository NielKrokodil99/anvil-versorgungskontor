export function botInviteUrl(applicationId, guildId) {
  if (!/^\d{17,20}$/.test(applicationId || '')) return null;
  const url = new URL('https://discord.com/oauth2/authorize');
  url.search = new URLSearchParams({
    client_id: applicationId, scope: 'bot applications.commands',
    permissions: ((1n << 34n) | (1n << 38n) | 84992n).toString(),
    ...(/^\d{17,20}$/.test(guildId || '') ? { guild_id: guildId, disable_guild_select: 'true' } : {}),
  }).toString();
  return url.href;
}
