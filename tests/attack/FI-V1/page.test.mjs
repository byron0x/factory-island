import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { cards } from '../../../site/data/cards.js';
import { order, places } from '../../../site/data/places.js';
import { regions } from '../../../site/data/regions.js';
import { CARDS, ORDER, PLACES, REGIONS } from '../../public/originals.mjs';

const site = new URL('../../../site/', import.meta.url);
const hubLogos = [
  'https://app.joinhans.io/assets/luma-logo.png',
  'https://app.joinhans.io/assets/project-iris.webp',
];

test('T1: every dock item joins one place, one outline and one card in display order', () => {
  const expected = ['earn', 'factory', 'swap', 'stake', 'vote', 'hub'];
  assert.deepEqual(order, expected);
  for (const table of [places, regions, cards]) {
    assert.deepEqual(Object.keys(table).sort(), [...expected].sort());
  }
});

test('T2: each image in every marker and card resolves to the specified artwork', () => {
  const remote = [];
  for (const id of order) {
    for (const [kind, markup] of [['marker', places[id].orb], ['card', cards[id].art]]) {
      for (const [element] of markup.matchAll(/<img\b[^>]*>/gi)) {
        const src = /\ssrc\s*=\s*(["'])(.*?)\1/i.exec(element)?.[2];
        assert.ok(src, id + ' ' + kind + ' image is missing its source');
        if (id === 'hub' && kind === 'card' && hubLogos.includes(src)) {
          remote.push(src);
          continue;
        }
        assert.match(src, /^art\/[\w.-]+\.svg$/, id + ' ' + kind);
        const file = new URL(src, site);
        assert.ok(statSync(file).isFile(), src);
        assert.match(readFileSync(file, 'utf8'), /<svg\b/, src);
      }
    }
  }
  assert.deepEqual(remote.sort(), [...hubLogos].sort());
});

test('T3: IDs in the SVG selected by the Factory card identify a single element each', () => {
  const src = /\bsrc="([^"]+)"/.exec(cards.factory.art)[1];
  assert.equal(src, 'art/factory.svg');
  const art = readFileSync(new URL(src, site), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const seen = new Set();
  for (const [tag] of art.matchAll(/<[a-z][^>]*>/gi)) {
    const id = /\sid\s*=\s*(["'])(.*?)\1/s.exec(tag)?.[2];
    if (id === undefined) continue;
    assert.ok(!seen.has(id), 'duplicate SVG id ' + id);
    seen.add(id);
  }
  assert.ok(seen.has('arm-head'), 'the card must reference the Factory artwork');
});

test('T4: removing Factory from the integrated page recovers the five original islands', () => {
  assert.deepEqual(order.filter(id => id !== 'factory'), ORDER);
  for (const [current, original] of [[places, PLACES], [regions, REGIONS], [cards, CARDS]]) {
    const { factory, ...others } = current;
    assert.ok(factory);
    assert.deepEqual(others, original);
  }
});
