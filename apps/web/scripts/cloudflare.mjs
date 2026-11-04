import { resolve } from 'node:path';
if (process.env.KONTOR_ENV_FILE) process.loadEnvFile(resolve(process.env.KONTOR_ENV_FILE));
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const [action, name] = process.argv.slice(2);
const env = { ...process.env, KONTOR_DEPLOY_TARGET: 'cloudflare' };
const secretNames = ['BETTER_AUTH_SECRET', 'DISCORD_CLIENT_SECRET', 'TOKEN_ENCRYPTION_KEY', 'BRIDGE_KEY'];
function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
function validateTarget() {
  if (!/^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID || '') ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(env.CLOUDFLARE_D1_DATABASE_ID || '') ||
      env.CLOUDFLARE_D1_DATABASE_ID === '00000000-0000-4000-8000-000000000000') {
    throw new Error('Set the actual CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_D1_DATABASE_ID.');
  }
  const url = new URL(env.BETTER_AUTH_URL);
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw new Error('BETTER_AUTH_URL must be the production HTTPS origin.');
  for (const key of ['DISCORD_CLIENT_ID', 'DISCORD_GUILD_ID']) if (!/^\d{17,20}$/.test(env[key] || '')) throw new Error(`Set ${key}.`);
  if (env.DISCORD_CHANNEL_ID && !/^\d{17,20}$/.test(env.DISCORD_CHANNEL_ID)) throw new Error('Invalid DISCORD_CHANNEL_ID.');
  if (env.DISCORD_MEMBER_ROLE_IDS && !env.DISCORD_MEMBER_ROLE_IDS.split(',').every(role => /^\d{17,20}$/.test(role.trim()))) throw new Error('Invalid DISCORD_MEMBER_ROLE_IDS.');
  if (!env.DISCORD_ALLOWED_ROLE_IDS?.split(',').every(role => /^\d{17,20}$/.test(role.trim()))) throw new Error('Set DISCORD_ALLOWED_ROLE_IDS.');
}
try {
  validateTarget();
  if (action === 'build') {
    run(['prepare-source.mjs']);
    run(['scripts/run-framework.mjs', 'build']);
  } else {
    const config = JSON.parse(readFileSync(new URL('../dist/server/wrangler.json', import.meta.url), 'utf8'));
    if (config.account_id !== env.CLOUDFLARE_ACCOUNT_ID || config.d1_databases?.[0]?.database_id !== env.CLOUDFLARE_D1_DATABASE_ID ||
        ['BETTER_AUTH_URL', 'DISCORD_CLIENT_ID', 'DISCORD_GUILD_ID', 'DISCORD_ALLOWED_ROLE_IDS', 'DISCORD_MEMBER_ROLE_IDS', 'DISCORD_CHANNEL_ID'].some(key => config.vars[key] !== (env[key] || ''))) {
      throw new Error('Build configuration differs from the selected target. Run build:cloudflare first.');
    }
    const common = ['--import', './scripts/sites-env.mjs', './node_modules/wrangler/bin/wrangler.js'];
    const flags = ['--config', 'dist/server/wrangler.json'];
    if (action === 'deploy') run([...common, 'deploy', ...flags]);
    else if (action === 'dry-run') run([...common, 'deploy', '--dry-run', '--outdir', 'outputs/cloudflare-dry-run', ...flags]);
    else if (action === 'migrate') run([...common, 'd1', 'migrations', 'apply', 'DB', '--remote', ...flags]);
    else if (action === 'secret' && secretNames.includes(name)) run([...common, 'secret', 'put', name, ...flags]);
    else throw new Error('Use build, dry-run, migrate, deploy, or secret <approved secret name>.');
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
