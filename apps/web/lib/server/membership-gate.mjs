import { AppError } from '../domain.mjs';
import { membership } from './auth.mjs';

const seconds = milliseconds => Math.max(1, Math.ceil(milliseconds / 1000));
const limited = delay => Object.assign(new AppError('Discord begrenzt gerade die Berechtigungsprüfungen. Wir versuchen es nach der Wartezeit erneut.', 503), {
  code: 'DISCORD_RATE_LIMITED', upstreamStatus: 429, retryAfterSeconds: seconds(delay),
});
function numberHeader(headers, name) {
  const value = headers.get(name);
  if (value === null || !value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

// Per application instance: budgets/cooldowns only, never roles, tokens or allow decisions.
// Serialize checks for one account so concurrent tabs observe the preceding response's budget.
export function createMembershipGate({ now = Date.now, maxEntries = 2048, maxPending = 8 } = {}) {
  const entries = new Map();
  return async function check(config, accountId, accessToken, fetcher, { background = false, onPollDelay = () => {} } = {}) {
    const key = `${config.guildId}:${accountId}`;
    for (const [id, entry] of entries) if (!entry.pending && entry.expires <= now()) entries.delete(id);
    if (!entries.has(key)) {
      if (entries.size >= maxEntries) throw Object.assign(new AppError('Berechtigungsprüfung ausgelastet. Bitte erneut versuchen.', 503), { retryAfterSeconds: 60 });
      entries.set(key, { tail: Promise.resolve(), pending: 0, expires: now() + 900000, pollAt: 0, blockedUntil: 0, fallbackPollMs: 60000 });
    }
    const entry = entries.get(key);
    if (entry.pending >= maxPending) throw Object.assign(new AppError('Berechtigungsprüfung ausgelastet. Bitte erneut versuchen.', 503), { retryAfterSeconds: 10 });
    const previous = entry.tail;
    let release;
    entry.tail = new Promise(resolve => { release = resolve; });
    entry.pending++;
    await previous;
    try {
      if (entry.blockedUntil > now()) throw Object.assign(limited(entry.blockedUntil - now()), { knownCooldown: true });
      if (background && entry.pollAt > now()) throw Object.assign(new AppError('Hintergrundaktualisierung pausiert.', 429), { code: 'BACKGROUND_REFRESH_DEFERRED' });
      const roles = await membership(config, accountId, accessToken, fetcher, response => {
        // Use Discord's relative reset time, avoiding clock skew. Leave two checks for actions
        // and their follow-up refresh; unknown budgets use a conservative one-minute poll.
        const remaining = numberHeader(response.headers, 'X-RateLimit-Remaining');
        const reset = numberHeader(response.headers, 'X-RateLimit-Reset-After');
        const resetMs = reset === null ? 0 : reset * 1000;
        const delay = remaining === null || reset === null ? entry.fallbackPollMs
          : Math.max(60000, remaining <= 2 ? resetMs + 1000 : resetMs / (remaining - 2) + 1000);
        entry.pollAt = now() + delay;
        if (remaining === 0 && resetMs > 0) entry.blockedUntil = now() + resetMs + 1000;
      });
      return roles;
    } catch (error) {
      if (error.code === 'DISCORD_RATE_LIMITED' && !error.knownCooldown) {
        // Some OAuth responses omit budget headers. Learn a slower polling pace
        // from observed cooldowns instead of returning to the same exhausting loop.
        entry.fallbackPollMs = Math.max(entry.fallbackPollMs, error.retryAfterSeconds * 1000 + 1000);
        entry.blockedUntil = Math.max(entry.blockedUntil, now() + error.retryAfterSeconds * 1000);
        entry.pollAt = Math.max(entry.pollAt, entry.blockedUntil);
      }
      throw error;
    } finally {
      onPollDelay(seconds(Math.max(0, entry.pollAt - now())), entry.blockedUntil > now() ? seconds(entry.blockedUntil - now()) : 0);
      entry.expires = Math.max(now() + 900000, entry.pollAt, entry.blockedUntil);
      entry.pending--;
      release();
    }
  };
}
