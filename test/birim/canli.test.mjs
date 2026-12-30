import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Canli } from '../../src/ana/canli.js';

const notlar = ['C:/n/Aşçı listesi.md', 'C:/n/a.md', 'C:/p1/memory/MEMORY.md', 'C:/p2/memory/MEMORY.md'].map((yol) => ({ yol }));
const kur = (dizin = 'C:/yok') => new Canli(dizin, { notlar: () => notlar, klasorler: () => ['C:/n', 'C:/n/Ev'] });

test('araç çağrısındaki notlar bulunur, benzeyen adlar karışmaz', () => {
  const c = kur(), b = (a, g, cwd) => c.bul(a, g, cwd).map((x) => `${x.yol} ${x.is}`);
  assert.deepEqual(b('Read', { file_path: 'C:\\n\\Aşçı listesi.md' }), ['C:/n/Aşçı listesi.md okuyor']);
  assert.deepEqual(b('Write', { file_path: 'a.md' }, 'C:\\n'), ['C:/n/a.md yaziyor']);
  assert.deepEqual(b('Read', { file_path: 'C:\\baska\\a.md' }), []);
  assert.deepEqual(b('Bash', { command: 'cat /c/n/a.md && cat data.md' }), ['C:/n/a.md okuyor']);
  assert.deepEqual(b('Bash', { command: 'cat data.md' }), []);
  assert.deepEqual(b('Bash', { command: 'cat MEMORY.md' }), [], 'hangi proje olduğu belli değil');
  assert.deepEqual(b('Bash', { command: 'cat /c/p2/memory/MEMORY.md' }), ['C:/p2/memory/MEMORY.md okuyor']);
  assert.deepEqual(b('Grep', { path: 'C:\\n\\', pattern: 'x' }), ['C:/n ariyor']);
});

test('oturum kaydına eklenen satır anında duyulur; yarım satır, eski ve bozuk kayıt sorun çıkarmaz', async (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kasa-c-')), y = path.join(d, 'p', 's.jsonl'); fs.mkdirSync(path.dirname(y));
  const satir = (yol, geri = 0) => JSON.stringify({ type: 'assistant', timestamp: new Date(Date.now() - geri).toISOString(), cwd: 'C:\\is\\Proje', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: yol } }] } }) + '\n';
  fs.writeFileSync(y, satir('C:/n/a.md', 60000)); const c = kur(d), l = []; c.on('kullanim', (k) => l.push(`${path.basename(k.yol)} ${k.proje}`)); c.basla(); t.after(() => { c.kapat(); fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); });
  const olana = async (n) => { for (let i = 0; i < 100 && l.length < n; i++) await new Promise((r) => setTimeout(r, 25)); };
  const s = satir('C:/n/a.md'); fs.appendFileSync(y, '"tool_use" bozuk{\n' + s.slice(0, 40)); await new Promise((r) => setTimeout(r, 200)); assert.deepEqual(l, []);
  fs.appendFileSync(y, s.slice(40)); await olana(1); fs.appendFileSync(y, satir('C:/n/Aşçı listesi.md')); await olana(2);
  assert.deepEqual(l, ['a.md Proje', 'Aşçı listesi.md Proje']);
});
