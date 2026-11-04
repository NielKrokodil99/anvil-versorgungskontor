import { env } from 'cloudflare:workers';
const bytes=(hex:string)=>new Uint8Array(hex.match(/.{2}/g)!.map(x=>parseInt(x,16)));
async function key(){if(!env.TOKEN_ENCRYPTION_KEY)throw new Error('Der geschützte Tokenspeicher ist noch nicht eingerichtet.');return crypto.subtle.importKey('raw',bytes(env.TOKEN_ENCRYPTION_KEY),'AES-GCM',false,['encrypt','decrypt']);}
export async function encryptToken(token:string){const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(),new TextEncoder().encode(token)));return JSON.stringify({iv:Array.from(iv),cipher:Array.from(cipher)});}
export async function decryptToken(value:string){const data=JSON.parse(value);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(data.iv)},await key(),new Uint8Array(data.cipher)));}
