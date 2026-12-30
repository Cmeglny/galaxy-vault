import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desen, eslesmeler, yerineYaz } from '../../src/ortak/bulucu.js';

const bul = (metin, sorgu, s) => eslesmeler(metin, desen(sorgu, s)).map((e) => metin.slice(e.bas, e.son));

test('bul: Türkçe büyük küçük harf, özel işaretler ve tam kelime', () => {
  assert.deepEqual(bul('İstek istek ISTEK ıstek', 'istek'), ['İstek', 'istek', 'ISTEK']);
  assert.deepEqual(bul('Işık ışık IŞIK işik', 'ışık'), ['Işık', 'ışık', 'IŞIK']);
  assert.deepEqual(bul('ÇOK çok cok', 'çok'), ['ÇOK', 'çok']); // değiştirirken başka kelimeye dokunmasın diye ç ile c ayrı
  assert.deepEqual(bul('İstek istek', 'istek', { harf: true }), ['istek']);
  assert.deepEqual(bul('a.b axb (1+1)? \\n [[Not|x]]', '.b'), ['.b']);
  for (const s of ['(1+1)?', '\\n', '[[Not|x]]', '-', '^$*{}/']) assert.equal(bul(`a ${s} b`, s).length, 1, s);
  assert.deepEqual(bul('kar karı akar kar_ kar.', 'kar', { kelime: true }).length, 2);
  assert.deepEqual(bul('metin', ''), []);
});

test('bul: kalıpla arama, hatalı kalıp ve yerine yazma', () => {
  assert.deepEqual(bul('12 Mart, 5 Nisan', '\\d+', { kalip: true }), ['12', '5']);
  assert.deepEqual(bul('aaa', 'x*', { kalip: true }), []);
  assert.throws(() => desen('(', { kalip: true }), SyntaxError); assert.throws(() => desen('a)(b', { kalip: true, kelime: true }), SyntaxError);
  const m = 'ad soyad', re = desen('(\\w+) (\\w+)', { kalip: true }), [e] = eslesmeler(m, re);
  assert.equal(yerineYaz(m, e, re, '$2, $1 $$ $& $9', true), 'soyad, ad $ ad soyad ');
  assert.equal(yerineYaz(m, e, re, '$2 \\n', false), '$2 \\n');
});
