// v1 binary layout: magic | random 16-byte salt | 12-byte IV | AES-GCM ciphertext and tag.
// The UTF-8 JSON contains all titles, filenames, HTML and embedded assets.
const magic = new TextEncoder().encode('DR01');
const headerSize = 32;

async function parameters(header, password, usage) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: header.slice(4, 20), hash: 'SHA-256', iterations: 600000 },
    raw, { name: 'AES-GCM', length: 256 }, false, [usage],
  );
  return [{ name: 'AES-GCM', iv: header.slice(20), additionalData: header }, key];
}

export async function seal(pages, password) {
  const header = crypto.getRandomValues(new Uint8Array(headerSize));
  header.set(magic);
  const bytes = new TextEncoder().encode(JSON.stringify(pages));
  const [params, key] = await parameters(header, password, 'encrypt');
  const ciphertext = await crypto.subtle.encrypt(params, key, bytes);
  const result = new Uint8Array(headerSize + ciphertext.byteLength);
  result.set(header);
  result.set(new Uint8Array(ciphertext), headerSize);
  return result;
}

export async function unlock(bytes, password) {
  if (bytes.length < headerSize + 16 || !magic.every((v, i) => v === bytes[i])) {
    throw Error('Invalid bundle');
  }
  const [params, key] = await parameters(bytes.slice(0, headerSize), password, 'decrypt');
  const plaintext = await crypto.subtle.decrypt(params, key, bytes.subarray(headerSize));
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plaintext));
}
