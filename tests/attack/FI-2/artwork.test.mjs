import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

function artwork(file) {
  return readFileSync(new URL(file, import.meta.url), 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

const svg = artwork('../../../site/art/factory.svg');
const still = artwork('../../../reference/factory-art.svg');
const css = [...svg.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(match => match[1]).join('\n');

function attributes(tag) {
  return new Map([...tag.matchAll(/([^\s=<>]+)\s*=\s*(["'])(.*?)\2/gs)].map(([, name, , value]) => [name, value]));
}

const elements = [...svg.matchAll(/<([\w:-]+)\b[^>]*>/g)]
  .map(([tag, name]) => ({ name, attrs: attributes(tag) }));

test('A3: every animation used by the artwork resolves to its own keyframes', () => {
  const names = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(match => match[1]));
  let moving = 0;
  for (const [, list] of css.matchAll(/\banimation(?:-name)?\s*:\s*([^;}]+)/g)) {
    // Timing functions may contain commas of their own.
    for (const item of list.replace(/\([^()]*\)/g, '').replace(/\s*!important/g, '').split(',')) {
      if (item.trim() === 'none') continue;
      assert.ok(item.trim().split(/\s+/).some(word => names.has(word)), 'missing keyframes for ' + item.trim());
      moving++;
    }
  }
  assert.ok(moving > 0);
});

test('A3: motion is controlled by the artwork stylesheet, including in reduced-motion mode', () => {
  for (const { name, attrs } of elements) {
    assert.doesNotMatch(attrs.get('style') ?? '', /(?:^|;)\s*animation(?:-[\w-]+)?\s*:/i, name + ' inline motion');
  }
});

// A colour with an alpha component contributes its RGB to the reference palette.
function rgb(hex) {
  const digits = hex.slice(1).toLowerCase();
  return digits.length <= 4 ? [...digits.slice(0, 3)].map(d => d + d).join('') : digits.slice(0, 6);
}

test('A6: every paint declaration uses a reference colour, an allowed keyword or a local paint server', () => {
  const palette = new Set([...still.matchAll(/#[\da-f]{3,8}\b/gi)].map(([value]) => rgb(value)));
  const paint = /^(?:fill|stroke|stop-color|flood-color|lighting-color|color)$/i;
  const servers = new Set(elements.filter(({ name }) => ['linearGradient', 'radialGradient', 'pattern'].includes(name))
    .map(({ attrs }) => attrs.get('id')));
  function check(raw) {
    const value = raw.trim().replace(/\s*!important$/i, '');
    if (['none', 'transparent', 'currentcolor'].includes(value.toLowerCase())) return;
    if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value)) {
      assert.ok(palette.has(rgb(value)), 'colour outside the reference palette: ' + value);
      return;
    }
    const local = /^url\(\s*(["']?)#([\w:.-]+)\1\s*\)$/i.exec(value);
    assert.ok(local && servers.has(local[2]), 'invalid paint: ' + value);
  }
  function checkDeclarations(text) {
    for (const [, property, value] of text.matchAll(/(?:^|[;{])\s*([\w-]+)\s*:\s*([^;}]+)/g)) {
      if (paint.test(property)) check(value);
    }
  }
  for (const { attrs } of elements) {
    for (const [name, value] of attrs) if (paint.test(name)) check(value);
    if (attrs.has('style')) checkDeclarations(attrs.get('style'));
  }
  checkDeclarations(css);
});
