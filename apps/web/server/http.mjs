import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import release from '../lib/release.json' with { type: 'json' };
import markup from '../lib/shell-markup.json' with { type: 'json' };

const publicRoot = fileURLToPath(new URL('../public/', import.meta.url));
const types = { '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
// World map: page, tile pyramid and overlay images imported from the game client.
const mapAsset = /^\/map\/(index\.html|tiles\/[A-Za-z0-9]+\/\d{1,2}\/\d{1,3}_\d{1,3}\.webp|overlays\/[A-Za-z0-9_-]+\.webp)$/;
// The sandboxed planner has an opaque origin, so its viewer and three.js imports and model fetches are cross-origin requests.
const crossOrigin = path => path === '/model-viewer.js' || /^\/vendor\/three\/(build|examples\/jsm\/(loaders|utils|controls|libs))\/[a-z0-9_.-]+\.js$/i.test(path)
  || /^\/models\/structures\/(index\.json|[a-z0-9_-]+\.(gltf|bin)|tex\/[a-z0-9_-]+\.jpg)$/i.test(path);
const shell = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pagans · Kontor der Heiden</title><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/style.css?v=${release.buildId}"><link rel="modulepreload" href="/app.js?v=${release.buildId}"><link rel="modulepreload" href="/i18n.js?v=${release.buildId}"><link rel="modulepreload" href="/update-notice.js?v=${release.buildId}"></head><body>${markup}<script type="module" src="/app.js?v=${release.buildId}"></script></body></html>`;

export function createHttpServer(runtime, env) {
  return createServer(async (incoming, outgoing) => {
    try {
      const url = new URL(incoming.url, env.BETTER_AUTH_URL);
      let response;
      if (url.origin !== new URL(env.BETTER_AUTH_URL).origin) response = new Response('Bad request', { status: 400 });
      else if (url.pathname.startsWith('/api/')) {
        const chunks = []; let size = 0;
        for await (const chunk of incoming) {
          size += chunk.length;
          if (size > 100_000) { outgoing.writeHead(413).end('Request too large'); return; }
          chunks.push(chunk);
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(incoming.headers)) if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
        headers.set('x-kontor-client-ip', incoming.socket.remoteAddress || 'unknown');
        const request = new Request(url, { method: incoming.method, headers,
          ...(!['GET', 'HEAD'].includes(incoming.method) ? { body: Buffer.concat(chunks) } : {}),
        });
        response = await runtime.handler(request);
      } else if (!['GET', 'HEAD'].includes(incoming.method)) response = new Response('Method not allowed', { status: 405 });
      else if (url.pathname === '/healthz') {
        await runtime.store.read();
        response = Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
      } else if (url.pathname === '/') response = new Response(shell, { headers: { 'Content-Type': types['.html'], 'Cache-Control': 'no-store' } });
      else {
        const path = decodeURIComponent(url.pathname);
        const allowed = ['/update-notice.js', '/app.js', '/style.css', '/i18n.js', '/favicon.svg', '/planner/index.html', '/prices.js', '/prices.xlsx'].includes(path) || /^\/art\/[a-z0-9-]+\.svg$/i.test(path) || /^\/art\/(structures|items|prices)\/[a-z0-9_-]+\.png$/i.test(path) || crossOrigin(path) || mapAsset.test(path);
        const filename = resolve(publicRoot, `.${path}`);
        if (!allowed || !filename.startsWith(publicRoot + (publicRoot.endsWith(sep) ? '' : sep))) response = new Response('Not found', { status: 404 });
        else {
          const body = await readFile(filename).catch(() => null);
          if(!body)response=new Response('Not found',{status:404});
          else {
            const etag=`"${createHash('sha256').update(body).digest('hex')}"`;
            const validators=String(incoming.headers['if-none-match']||'').split(',').map(value=>value.trim().replace(/^W\//,''));
            const unchanged=validators.includes(etag)||validators.includes('*');
            response=new Response(unchanged?null:body,{status:unchanged?304:200,headers:{'Content-Type':types[extname(filename)],'Cache-Control':'no-cache','ETag':etag,...(crossOrigin(path)?{'Access-Control-Allow-Origin':'*'}:{})}});
          }
        }
      }
      outgoing.statusCode = response.status;
      for (const [key, value] of response.headers) if (key !== 'set-cookie') outgoing.setHeader(key, value);
      const cookies = response.headers.getSetCookie();
      if (cookies.length) outgoing.setHeader('Set-Cookie', cookies);
      outgoing.setHeader('X-Content-Type-Options', 'nosniff');
      outgoing.setHeader('Referrer-Policy', 'same-origin');
      outgoing.end(incoming.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()));
    } catch {
      if (!outgoing.headersSent) outgoing.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      outgoing.end(JSON.stringify({ error: 'Dienst vorübergehend nicht verfügbar.' }));
    }
  });
}
