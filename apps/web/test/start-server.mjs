// Test-only entrypoint. Never copied into the production Docker image or Worker.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createNodeRuntime } from '../server/runtime.mjs';
import { createHttpServer } from '../server/http.mjs';
import { testEnv, discordFixture, seedSession, deniedDiscordUser } from './auth-fixture.mjs';

const directory = mkdtempSync(join(tmpdir(), 'kontor-browser-'));
const env = testEnv({ SQLITE_PATH: join(directory, 'test.sqlite') });
const runtime = await createNodeRuntime(env, discordFixture(env));
await runtime.migrate();
const { name, value, cookie } = await seedSession(runtime.auth, env);
const output = new URL('../test-output/', import.meta.url);
mkdirSync(output, { recursive: true });
writeFileSync(new URL('session.json', output), JSON.stringify({ name, value, cookie }), { mode: 0o600 });
const denied = await seedSession(runtime.auth, env, { accountId: deniedDiscordUser, accessToken: 'test-denied-access-token' });
writeFileSync(new URL('denied-session.json', output), JSON.stringify({ name: denied.name, value: denied.value }), { mode: 0o600 });
const server = createHttpServer(runtime, env);
server.listen(5173, '127.0.0.1', () => console.log('Disposable Discord fixture: http://127.0.0.1:5173'));
async function stop() {
  server.closeAllConnections();
  server.close(async () => {
    await runtime.close(); rmSync(directory, { recursive: true, force: true });
    rmSync(new URL('session.json', output), { force: true });
    rmSync(new URL('denied-session.json', output), { force: true }); process.exit(0);
  });
}
process.once('SIGINT', stop); process.once('SIGTERM', stop);
