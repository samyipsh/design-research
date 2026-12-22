import { unlock } from './bundle.js';

const gate = document.querySelector('#gate');
const form = gate.querySelector('form');
const password = document.querySelector('#pass');
const show = document.querySelector('#show');
const submit = form.querySelector('[type=submit]');
const status = document.querySelector('#status');
const reader = document.querySelector('#reader');
const nav = reader.querySelector('nav');
const container = document.querySelector('#pages');
const hint = status.textContent;
let pages = [];
let pending;

function display(index, anchor = '') {
  const current = pages[index];
  if (!current) return;
  for (const page of pages) {
    page.frame.hidden = page !== current;
    if (page === current) page.tab.setAttribute('aria-current', 'page');
    else page.tab.removeAttribute('aria-current');
  }
  current.tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (!current.frame.isConnected) {
    current.frame.srcdoc = current.html;
    current.html = '';
    if (anchor) current.frame.addEventListener('load', () => jump(current.frame, anchor), { once: true });
    container.append(current.frame);
  } else if (anchor) {
    jump(current.frame, anchor);
  }
}

function jump(frame, anchor) {
  frame.contentWindow.location.replace('about:srcdoc' + anchor);
  frame.contentDocument.getElementById(anchor.slice(1))?.scrollIntoView();
}

function route() {
  const [number, target] = location.hash.slice(1).split('.');
  const index = Number(number) - 1;
  const page = pages[index];
  if (page && target) history.replaceState(null, '', page.tab.href);
  display(page ? index : 0, page?.targets[Number(target)]);
}

// Keep document fragments inside each frame so :target, zoom and back work
// normally. Only the document number goes in the address bar.
function prepare({ file, label, html }, index) {
  const tab = document.createElement('a');
  tab.href = '#' + (index + 1);
  tab.textContent = label;
  nav.append(tab);
  const frame = document.createElement('iframe');
  frame.title = label;
  // The parent inspects links. Documents cannot run scripts, submit forms
  // or navigate the parent without a user action. Each guide keeps its CSP.
  frame.setAttribute('sandbox', 'allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation');
  frame.addEventListener('load', () => {
    for (const link of [...frame.contentDocument.links]) {
      const href = link.getAttribute('href');
      if (href.startsWith('#')) {
        link.href = 'about:srcdoc' + href;
        continue;
      }
      if (href.startsWith('https://')) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        continue;
      }
      const [name, fragment] = href.split('#');
      const other = pages.findIndex(page => page.file === name);
      link.removeAttribute('href');
      if (other < 0) continue;
      // Use a real user-activated link. A sandboxed document does not
      // consistently deliver JS click handlers across WebKit versions.
      link.target = '_top';
      link.href = pages[other].tab.href;
      if (fragment) link.href += '.' + (pages[other].targets.push('#' + fragment) - 1);
    }
  });
  return { file, html, frame, tab, targets: [] };
}

function mask() {
  password.type = 'password';
  show.textContent = 'Show';
}
function lock() {
  pending?.abort();
  pending = undefined;
  reader.hidden = true;
  container.replaceChildren();
  nav.replaceChildren();
  pages = [];
  password.value = '';
  password.readOnly = false;
  mask();
  status.classList.remove('error');
  status.textContent = hint;
  submit.disabled = false;
  gate.hidden = false;
}
show.addEventListener('click', () => {
  if (password.type === 'text') mask();
  else {
    password.type = 'text';
    show.textContent = 'Hide';
  }
  password.focus();
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (pending || !password.value) return;
  const request = new AbortController();
  pending = request;
  submit.disabled = true;
  password.readOnly = true;
  mask();
  status.classList.remove('error');
  status.textContent = 'Opening collection…';
  let message = 'Could not load the collection. Check your connection and try again.';
  try {
    const response = await fetch('bundle.bin', { signal: request.signal, cache: 'no-store', credentials: 'omit' });
    if (!response.ok) throw Error();
    const bytes = new Uint8Array(await response.arrayBuffer());
    message = 'Could not unlock. Check the password and try again.';
    const docs = await unlock(bytes, password.value);
    if (request.signal.aborted) return;
    password.value = '';
    pages = docs.map(prepare);
    gate.hidden = true;
    reader.hidden = false;
    route();
    nav.querySelector('[aria-current]').focus({ preventScroll: true });
  } catch {
    if (request.signal.aborted) return;
    status.textContent = message;
    status.classList.add('error');
    password.focus();
    password.select();
  } finally {
    if (pending === request) {
      pending = undefined;
      password.readOnly = false;
      submit.disabled = false;
    }
  }
});
document.querySelector('#lock').addEventListener('click', () => {
  lock();
  password.focus();
});
window.addEventListener('pagehide', lock);
window.addEventListener('hashchange', route);
if (globalThis.crypto?.subtle) submit.disabled = false;
else status.textContent = 'Open this page over HTTPS in a browser that supports Web Crypto.';
