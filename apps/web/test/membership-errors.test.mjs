import test from 'node:test';
import assert from 'node:assert/strict';
import { membership } from '../lib/server/auth.mjs';

const config = { guildId: '222222222222222222' };
const user = '444444444444444444';
const token = 'sensitive-fixture-token';

test('Discord membership errors distinguish causes without logging credentials or bodies', async t => {
  const log = t.mock.method(console, 'warn', () => {});
  const cases = [
    [async () => { throw new DOMException(token, 'TimeoutError'); }, 'DISCORD_TIMEOUT', undefined, 10],
    [async () => { throw Object.assign(Error(token), { cause: { code: 'ECONNRESET', message: token } }); }, 'DISCORD_UNREACHABLE', undefined, 10],
    [async () => new Response(token, { status: 502 }), 'DISCORD_UPSTREAM_ERROR', 502, 10],
    [async () => new Response(token), 'DISCORD_INVALID_RESPONSE', 200, 30],
    [async () => new Response(new ReadableStream({ start(controller) { controller.error(new DOMException(token, 'TimeoutError')); } })), 'DISCORD_TIMEOUT', undefined, 10],
    [async () => Response.json({ user: { id: '555555555555555555' }, roles: [] }), 'DISCORD_INVALID_RESPONSE', 200, 30],
  ];
  for (const [fetcher, code, upstreamStatus, retryAfterSeconds] of cases) {
    await assert.rejects(membership(config, user, token, fetcher), { status: 503, code, upstreamStatus, retryAfterSeconds });
  }
  const logs = JSON.stringify(log.mock.calls.map(call => call.arguments));
  assert.equal(logs.includes(token), false);
  assert.equal(logs.includes(user), false);
  assert.equal(logs.includes(config.guildId), false);
  assert.ok(logs.includes('ECONNRESET'));
});

test('Discord rate-limit delays use seconds, round up and never shorten the upstream wait', async t => {
  t.mock.method(console, 'warn', () => {});
  for (const [header, body, expected] of [
    ['20', 65.5, 66], ['90.1', 20, 91], [null, 0.25, 1],
    [null, undefined, 60], ['bad', -1, 60], ['Infinity', 'NaN', 60],
  ]) {
    await assert.rejects(membership(config, user, token, async () => Response.json({ retry_after: body }, {
      status: 429, headers: header === null ? {} : { 'Retry-After': header },
    })), { status: 503, code: 'DISCORD_RATE_LIMITED', upstreamStatus: 429, retryAfterSeconds: expected });
  }
});

test('Discord denial and successful checks still use fresh membership each time', async () => {
  for (const status of [401, 403, 404]) assert.equal(await membership(config, user, token, async () => new Response(null, { status })), false);
  let calls = 0;
  const fetcher = async () => Response.json({ user: { id: user }, roles: ++calls === 1 ? ['333333333333333333'] : [] });
  assert.deepEqual(await membership(config, user, token, fetcher), ['333333333333333333']);
  assert.deepEqual(await membership(config, user, token, fetcher), []);
  assert.equal(calls, 2);
});
