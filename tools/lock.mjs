// Explicit inputs only. No keys or source material are needed at site build time.
import { readFile, writeFile, realpath, rename } from 'node:fs/promises';
import { basename, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seal, unlock } from '../content/design/private/bundle.js';

const args = process.argv.slice(2);
if (!args.length || args.length % 2 || process.stdin.isTTY) {
  throw Error('Pipe the password on stdin and supply pairs of label and standalone HTML path.');
}
const root = await realpath(fileURLToPath(new URL('..', import.meta.url)));
const pages = [];
for (let i = 0; i < args.length; i += 2) {
  const label = args[i].trim();
  const path = await realpath(args[i + 1]);
  const file = basename(path);
  if (!label || !/^[\w.-]+\.html$/i.test(file) || path.startsWith(root + sep) || pages.some(p => p.file === file)) {
    throw Error('Use distinct HTML filenames outside this repo and a short label for each.');
  }
  const html = await readFile(path, 'utf8');
  if (!/<!doctype html>/i.test(html) || /<(script|base|form|iframe|object|embed)\b|(?:\bfile:\/\/|https?:\/\/(?:localhost|127\.0\.0\.1))|\/Users\//i.test(html)) {
    throw Error('Use static, self-contained HTML with no scripts, forms or local paths.');
  }
  pages.push({ label, file, html });
}
for (const page of pages) {
  for (const [, target] of page.html.matchAll(/\s(?:href|src)=["']([^"']+)["']/gi)) {
    if (/^(?:https:\/\/|data:|#)/i.test(target)) continue;
    if (!pages.some(p => p.file === target.split('#')[0])) {
      throw Error('A local asset or link is missing from the encrypted collection.');
    }
  }
}
process.stdin.setEncoding('utf8');
let password = '';
for await (const chunk of process.stdin) password += chunk;
password = password.replace(/\r?\n$/, '');
if (password.trim().length < 20 || /[\r\n]/.test(password)) throw Error('Use a long, unique, single-line passphrase.');
const bytes = await seal(pages, password);
if (JSON.stringify(await unlock(bytes, password)) !== JSON.stringify(pages)) throw Error('Verification failed.');
const out = root + '/content/design/private/';
await writeFile(out + '.bundle.tmp', bytes, { flag: 'wx', mode: 0o600 });
await rename(out + '.bundle.tmp', out + 'bundle.bin');
console.log('Encrypted and verified ' + pages.length + ' pages.');
