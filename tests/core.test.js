import test from 'node:test';
import assert from 'node:assert/strict';
import { youtubeId, youtubePlaylistId, nameFromFile, clock, webUrl, isVideo } from '../js/links.js';
import { Queue } from '../js/queue.js';
import { parseId3 } from '../js/id3.js';
import { coverSvg } from '../js/covers.js';

test('reconhece os formatos de link do YouTube', () => {
  const id = 'M7lc1UVf-VE';
  for (const u of [`https://www.youtube.com/watch?v=${id}&t=3`, `youtu.be/${id}?si=x`,
    `https://youtube.com/shorts/${id}`, `https://music.youtube.com/watch?v=${id}&list=a`, ` https://m.youtube.com/live/${id} `])
    assert.equal(youtubeId(u), id, u);
});
test('recusa o que não é vídeo do YouTube', () => {
  for (const u of ['', 'oi', 'https://evil.com/watch?v=M7lc1UVf-VE', 'https://youtube.com.evil.com/watch?v=M7lc1UVf-VE',
    'https://youtube.com/watch?v=curto', 'https://youtube.com/@canal', null]) assert.equal(youtubeId(u), null, String(u));
});
test('reconhece link de playlist', () => {
  const id = 'PLOU2XLYxmsII9mzQ-Xxug4l2o04JBrkLV';
  assert.equal(youtubePlaylistId(`https://music.youtube.com/playlist?list=${id}&si=x`), id);
  assert.equal(youtubePlaylistId(`youtube.com/playlist?list=${id}`), id);
  for (const u of [`https://evil.com/playlist?list=${id}`, `https://youtube.com/watch?v=M7lc1UVf-VE&list=${id}`, 'https://youtube.com/playlist', ''])
    assert.equal(youtubePlaylistId(u), null, u);
});
test('site de download só aceita http(s)', () => {
  assert.equal(webUrl('javascript:alert(1)'), null);
  assert.equal(webUrl('https://a.com/b'), 'https://a.com/b');
});
test('nome do arquivo vira artista e título', () => {
  assert.deepEqual(nameFromFile('Tim Maia - Azul_da cor.mp3'), { artist: 'Tim Maia', title: 'Azul da cor' });
  assert.deepEqual(nameFromFile('faixa01.mp3'), { artist: '', title: 'faixa01' });
});
test('relógio e tipo', () => {
  assert.equal(clock(65.9), '1:05'); assert.equal(clock(3661), '1:01:01'); assert.equal(clock(NaN), '0:00');
  assert.equal(isVideo({ name: 'a.mp4', type: '' }), true); assert.equal(isVideo({ name: 'a.webm', type: 'audio/webm' }), false);
});
test('fila: avança, repete e para no fim', () => {
  const q = new Queue(); q.set(['a', 'b', 'c'], 'b');
  assert.equal(q.next(), 'c'); assert.equal(q.next(true), null);
  q.repeat = 'all'; assert.equal(q.next(true), 'a'); assert.equal(q.prev(), 'c');
  q.repeat = 'one'; assert.equal(q.next(true), 'c'); assert.equal(q.next(), 'a');
});
test('fila: aleatório mantém a atual e volta à ordem', () => {
  const q = new Queue(() => 0.3); q.set(['a', 'b', 'c', 'd'], 'c'); q.setShuffle(true);
  assert.equal(q.current, 'c'); assert.deepEqual([...q.items].sort(), ['a', 'b', 'c', 'd']);
  q.setShuffle(false); assert.deepEqual(q.items, ['a', 'b', 'c', 'd']); assert.equal(q.current, 'c');
});
test('fila: tocar a seguir e remover', () => {
  const q = new Queue(); q.set(['a', 'b', 'c'], 'b');
  q.addNext('a'); assert.deepEqual(q.items, ['b', 'a', 'c']); assert.equal(q.current, 'b');
  q.remove('b'); assert.equal(q.current, 'a');
  q.remove('a'); q.remove('c'); assert.equal(q.current, null); assert.equal(q.set([], undefined), null);
});
test('lê título, artista e capa do ID3', () => {
  const frame = (id, body) => Buffer.concat([Buffer.from(id), Buffer.from([0, 0, 0, body.length, 0, 0]), body]);
  const frames = Buffer.concat([
    frame('TIT2', Buffer.concat([Buffer.from([3]), Buffer.from('Canção')])),
    frame('TPE1', Buffer.concat([Buffer.from([1, 0xff, 0xfe]), Buffer.from('Zé', 'utf16le')])),
    frame('APIC', Buffer.concat([Buffer.from([0]), Buffer.from('image/png\0'), Buffer.from([3, 0, 9, 8, 7])])),
  ]);
  const t = parseId3(new Uint8Array(Buffer.concat([Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, frames.length]), frames])));
  assert.equal(t.title, 'Canção'); assert.equal(t.artist, 'Zé');
  assert.deepEqual([...t.picture.data], [9, 8, 7]);
});
test('capa é estável para a mesma música', () => {
  assert.equal(coverSvg('x'), coverSvg('x')); assert.notEqual(coverSvg('x'), coverSvg('y'));
});
