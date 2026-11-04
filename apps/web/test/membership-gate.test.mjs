import test from 'node:test';
import assert from 'node:assert/strict';
import { createMembershipGate } from '../lib/server/membership-gate.mjs';

const config = { guildId: '222222222222222222' }, user = '444444444444444444';
const role = '333333333333333333';
const member = (roles = [role], headers = {}) => Response.json({ user: { id: user }, roles }, { headers });

test('polls reserve capacity using Discord headers; user actions still get fresh roles', async () => {
  let time = 100000, calls = 0, delay;
  const gate = createMembershipGate({ now: () => time });
  const fetcher = async () => { calls++; return member(calls === 1 ? [role] : [], { 'X-RateLimit-Remaining': '3', 'X-RateLimit-Reset-After': '285' }); };
  const check = options => gate(config, user, 'secret', fetcher, { onPollDelay: value => { delay = value; }, ...options });
  assert.deepEqual(await check(), [role]);
  assert.equal(delay, 286);
  time += 60000;
  await assert.rejects(check({ background: true }), { code: 'BACKGROUND_REFRESH_DEFERRED' });
  assert.equal(calls, 1);
  assert.deepEqual(await check(), [], 'A role removal applies immediately to a user action');
  assert.equal(calls, 2);
  time += 286000;
  assert.deepEqual(await check({ background: true }), []);
  assert.equal(calls, 3);
});

test('missing or malformed headers use a one-minute polling interval', async () => {
  for (const headers of [{}, { 'X-RateLimit-Remaining': '', 'X-RateLimit-Reset-After': 'Infinity' }, { 'X-RateLimit-Remaining': '-1', 'X-RateLimit-Reset-After': '20' }]) {
    let delay;
    await createMembershipGate()(config, user, 'secret', async () => member([], headers), { onPollDelay: value => { delay = value; } });
    assert.equal(delay, 60);
  }
});

test('429 cooldown covers concurrent requests, counts down without extending, and recovers with fresh roles', async t => {
  t.mock.method(console, 'warn', () => {});
  let time = 100000, calls = 0, pollDelay;
  const gate = createMembershipGate({ now: () => time });
  const fetcher = async () => ++calls === 1 ? Response.json({ retry_after: 285 }, { status: 429 }) : member([]);
  const check = () => gate(config, user, 'secret', fetcher, { onPollDelay: delay => { pollDelay = delay; } });
  const results = await Promise.allSettled([check(), check(), check()]);
  assert.equal(calls, 1);
  for (const result of results) { assert.equal(result.status, 'rejected'); assert.equal(result.reason.retryAfterSeconds, 285); }
  time += 500;
  await assert.rejects(check(), { retryAfterSeconds: 285 });
  time += 284500;
  assert.deepEqual(await check(), []);
  assert.equal(calls, 2);
  assert.equal(pollDelay, 286, 'Missing headers after recovery retain the slower learned polling pace');
});

test('successful last-budget check is usable once, then blocks until reset; other accounts remain independent', async () => {
  let time = 100000, calls = 0, checkDelay;
  const gate = createMembershipGate({ now: () => time });
  const fetcher = async () => { calls++; return member([role], { 'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset-After': '10' }); };
  assert.deepEqual(await gate(config, user, 'secret', fetcher, { onPollDelay: (_, delay) => { checkDelay = delay; } }), [role]);
  assert.equal(checkDelay, 11);
  await assert.rejects(gate(config, user, 'secret', fetcher), { code: 'DISCORD_RATE_LIMITED' });
  assert.equal(calls, 1);
  const other = '555555555555555555';
  assert.deepEqual(await gate(config, other, 'other-secret', async () => Response.json({ user: { id: other }, roles: [] })), []);
  time += 11000;
  assert.deepEqual(await gate(config, user, 'secret', async () => member([])), []);
});

test('gate bounds memory, expires idle budgets and does not cache permissions', async () => {
  let time = 100000;
  const gate = createMembershipGate({ now: () => time, maxEntries: 1 });
  await gate(config, user, 'secret', async () => member());
  await assert.rejects(gate(config, '555555555555555555', 'other', async () => member()), { status: 503 });
  time += 900001;
  const other = '555555555555555555';
  assert.deepEqual(await gate(config, other, 'other', async () => Response.json({ user: { id: other }, roles: [] })), []);
});

test('the per-account request queue is bounded', async () => {
  const gate = createMembershipGate({ maxPending: 1 });
  let release;
  const pending = gate(config, user, 'secret', () => new Promise(resolve => { release = () => resolve(member()); }));
  await Promise.resolve();
  await assert.rejects(gate(config, user, 'secret', async () => member()), { status: 503, retryAfterSeconds: 10 });
  release();
  assert.deepEqual(await pending, [role]);
});
