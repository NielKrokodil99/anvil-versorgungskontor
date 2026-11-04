// Test-only entrypoint. Never copied into the production Docker image or Worker.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createNodeRuntime } from '../server/runtime.mjs';
import { persistence } from '../lib/server/persistence.mjs';
import { createHttpServer } from '../server/http.mjs';
import { testEnv, discordFixture, seedSession, deniedDiscordUser, seedRoleSession } from './auth-fixture.mjs';

const directory = mkdtempSync(join(tmpdir(), 'kontor-browser-'));
const env = testEnv({ SQLITE_PATH: join(directory, 'test.sqlite') });
const fixture = discordFixture(env);
const runtime = await createNodeRuntime(env, fixture);
await runtime.migrate();
const { name, value, cookie } = await seedSession(runtime.auth, env);
const output = new URL('../test-output/', import.meta.url);
mkdirSync(output, { recursive: true });
writeFileSync(new URL('session.json', output), JSON.stringify({ name, value, cookie }), { mode: 0o600 });
const denied = await seedSession(runtime.auth, env, { accountId: deniedDiscordUser, accessToken: 'test-denied-access-token' });
writeFileSync(new URL('denied-session.json', output), JSON.stringify({ name: denied.name, value: denied.value }), { mode: 0o600 });
const member = await seedRoleSession(runtime.auth, env, fixture, {id:'888888888888888888',roles:env.DISCORD_MEMBER_ROLE_IDS.split(',')});
const partner = await seedRoleSession(runtime.auth, env, fixture, {id:'999999999999999999',roles:['777777777777777777']});
const clan = await persistence(runtime.store).mutate(domain=>domain.saveClan({name:'QA Partner',role_id:'777777777777777777',active:true}));
writeFileSync(new URL('requester-sessions.json', output), JSON.stringify({member:{name:member.name,value:member.value,clanId:1},partner:{name:partner.name,value:partner.value,clanId:clan.id}}), {mode:0o600});
const server = createHttpServer(runtime, env);
server.listen(5173, '127.0.0.1', () => console.log('Disposable Discord fixture: http://127.0.0.1:5173'));
async function stop() {
  server.closeAllConnections();
  server.close(async () => {
    await runtime.close(); rmSync(directory, { recursive: true, force: true });
    rmSync(new URL('session.json', output), { force: true });
    rmSync(new URL('denied-session.json', output), { force: true });
    rmSync(new URL('requester-sessions.json', output), { force: true }); process.exit(0);
  });
}
process.once('SIGINT', stop); process.once('SIGTERM', stop);
