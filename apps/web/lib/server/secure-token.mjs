function key(env) {
  if (!/^[a-f0-9]{64}$/i.test(env.TOKEN_ENCRYPTION_KEY || '')) throw new Error('Invalid token encryption key');
  const bytes = new Uint8Array(env.TOKEN_ENCRYPTION_KEY.match(/.{2}/g).map(value => parseInt(value, 16)));
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function encryptToken(token, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(env), new TextEncoder().encode(token)));
  return JSON.stringify({ iv: [...iv], cipher: [...cipher] });
}
export async function decryptToken(value, env) {
  const data = JSON.parse(value);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(data.iv) }, await key(env), new Uint8Array(data.cipher)));
}
