import { env } from 'cloudflare:workers';
import { createWorkerApplication } from '../../../db/d1-runtime.mjs';
export const dynamic = 'force-dynamic';
const route = (request: Request) => createWorkerApplication(env)(request);
export const GET = route;
export const POST = route;
export const PUT = route;
