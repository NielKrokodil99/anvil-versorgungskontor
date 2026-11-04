import { resolve } from 'node:path';
if (process.env.KONTOR_ENV_FILE) process.loadEnvFile(resolve(process.env.KONTOR_ENV_FILE));
import { createNodeRuntime } from './runtime.mjs';
import { createHttpServer } from './http.mjs';

const runtime = await createNodeRuntime(process.env);
try { await runtime.migrate(); }
catch (error) { await runtime.close(); throw error; }
const server = createHttpServer(runtime, process.env);
const port = Number(process.env.PORT || 3000);
server.listen(port, process.env.HOST || '0.0.0.0', () => console.log(`Kontor listening on port ${port} (${process.env.DATABASE_PROVIDER || 'sqlite'}).`));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  server.close(async () => { await runtime.close(); process.exit(0); });
  setTimeout(() => process.exit(1), 10_000).unref();
});
