import { JSDOM, VirtualConsole } from 'jsdom';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const html = (await readFile('admin.html', 'utf8')).replace(/<script defer src="\/admin(?:-tools)?\.js"><\/script>/g, '');
const errors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', error => errors.push(error.message));
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/admin', virtualConsole });
const w = dom.window;
w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
w.HTMLDialogElement.prototype.close = function () { this.open = false; };
const rows = [
  { id: 1, product: 'fivem', label: 'um', username: 'user1', device_hash: 'a'.repeat(64), expires_at: null },
  { id: 2, product: 'freefire', label: 'dois', username: 'user2', device_hash: 'b'.repeat(64), expires_at: null },
  { id: 3, product: 'roblox', label: 'tres', username: null, expires_at: null },
];
const writes = [];
w.fetch = async (path, options = {}) => {
  if (options.method === 'POST') writes.push({ path, body: JSON.parse(options.body) });
  return { ok: true, json: async () => options.method === 'POST' ? { deleted: 1 } : path.includes('reset-requests') ? [] : rows };
};
const script = w.document.createElement('script');
script.textContent = await readFile('admin.js', 'utf8') + '\n' + await readFile('admin-tools.js', 'utf8');
w.document.body.append(script);
w.document.getElementById('token').value = 'test';
w.document.getElementById('connect').click();
await new Promise(resolve => setTimeout(resolve, 100));
assert.deepEqual(errors, []);
for (const product of ['rows', 'rows-fivem', 'rows-freefire']) assert.equal(w.document.querySelectorAll('#' + product + ' tr').length, 1);
w.document.getElementById('select-visible').click();
assert.equal(w.document.getElementById('selection-count').textContent, '3 selecionadas');
w.document.querySelector('#rows-freefire button').click();
assert.equal(w.document.getElementById('detail-hwid').textContent, 'b'.repeat(64));
w.document.getElementById('advanced-filter').value = 'freefire';
w.document.getElementById('advanced-filter').dispatchEvent(new w.Event('change'));
assert.equal(w.document.querySelectorAll('#rows-freefire tr').length, 1);
assert.equal(w.document.querySelectorAll('#rows-fivem tr').length, 0);
assert.equal(w.document.getElementById('total').textContent, '3');
w.prompt = () => 'INCORRETO';
w.document.getElementById('delete-all').click();
assert.equal(writes.length, 0);
w.prompt = () => 'EXCLUIR TODAS AS KEYS';
w.confirm = () => false;
w.document.getElementById('delete-all').click();
assert.equal(writes.length, 0);
w.prompt = () => 'FREEFIRE';
w.document.getElementById('delete-freefire').click();
await new Promise(resolve => setTimeout(resolve, 30));
assert.equal(writes[0].path, '/v1/admin/keys/delete-product');
assert.deepEqual(writes[0].body, { product: 'freefire', confirm: 'FREEFIRE' });
w.prompt = () => 'EXCLUIR TODAS AS KEYS';
w.confirm = () => true;
w.document.getElementById('delete-all').click();
await new Promise(resolve => setTimeout(resolve, 30));
assert.equal(writes[1].path, '/v1/admin/keys/delete-all');
assert.deepEqual(writes[1].body, { confirm: 'EXCLUIR TODAS AS KEYS' });
w.document.getElementById('logout').click();
assert.equal(w.document.getElementById('selection-count').textContent, '0 selecionadas');
console.log('Interface isolada: três produtos, filtros, seleção, detalhes de HWID, totais e saída passaram.');
dom.window.close();


