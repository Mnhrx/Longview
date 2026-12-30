import { backupZip } from './backup.js';

const $ = (id) => document.getElementById(id);
const say = (text) => { $('message').textContent = text; };

function show(id) {
  for (const s of ['login', 'home', 'retry']) $(s).hidden = s !== id;
}

async function api(path, options) {
  let res;
  try {
    res = await fetch(`/api/${path}`, options);
  } catch {
    throw new Error('Could not reach Stockroom. Check your connection and try again.');
  }
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) show('login');
  if (!res.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
  return body;
}

// Runs a button's work: one press at a time, and any failure is shown.
async function run(button, work) {
  button.disabled = true;
  say('');
  try {
    await work();
  } catch (err) {
    say(err.message);
  } finally {
    button.disabled = false;
  }
}

function showBackup(last) {
  const days = last && Math.floor((Date.now() - new Date(last)) / 864e5);
  const date = last && new Date(last).toLocaleDateString('en-SG', { timeZone: 'Asia/Singapore', dateStyle: 'long' });
  $('backup-status').textContent = !last ? 'No backup yet.'
    : days >= 30 ? `Backup overdue. The last one was ${date}, ${days} days ago.`
    : `Last backup: ${date}.`;
}

async function open() {
  const status = await api('status');
  showBackup(status.last_backup);
  show('home');
}

async function start() {
  show('');
  say('');
  try {
    await open();
  } catch (err) {
    if ($('login').hidden) {
      say(err.message);
      show('retry');
    }
  }
}

$('retry').onclick = start;

$('login').onsubmit = (e) => {
  e.preventDefault();
  run(e.submitter || $('login').querySelector('button'), async () => {
    await api('login', { method: 'POST', body: JSON.stringify({ password: $('password').value }) });
    $('password').value = '';
    await open();
  });
};

$('logout').onclick = (e) => run(e.target, async () => {
  await api('logout', { method: 'POST' });
  show('login');
});

$('backup').onclick = (e) => run(e.target, async () => {
  const data = await api('export');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(backupZip(data));
  link.download = `stockroom-${new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Singapore' })}.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  showBackup((await api('backup-done', { method: 'POST' })).last_backup);
});

const network = () => { $('offline').hidden = navigator.onLine; };
addEventListener('online', network);
addEventListener('offline', network);
network();
start();
