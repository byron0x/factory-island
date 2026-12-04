import assert from 'node:assert/strict';
import test from 'node:test';
import { order, places } from '../../../site/data/places.js';
import { regions } from '../../../site/data/regions.js';

// Sample each cubic in the 3840 by 2160 artwork coordinates, at the 16 intervals specified by M7.
function outline(path) {
  const [move, ...curves] = path.slice(1, -1).split('C');
  let [x0, y0] = move.split(' ').map(Number);
  const points = [[x0, y0]];
  for (const curve of curves) {
    const [x1, y1, x2, y2, x3, y3] = curve.split(' ').map(Number);
    for (let step = 1; step <= 16; step++) {
      const t = step / 16;
      const u = 1 - t;
      points.push([
        u ** 3 * x0 + 3 * u ** 2 * t * x1 + 3 * u * t ** 2 * x2 + t ** 3 * x3,
        u ** 3 * y0 + 3 * u ** 2 * t * y1 + 3 * u * t ** 2 * y2 + t ** 3 * y3,
      ]);
    }
    [x0, y0] = [x3, y3];
  }
  return points;
}

function contains(points, x, y) {
  let inside = false;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
  }
  return inside;
}

const factory = outline(regions.factory);

// Photo landmarks chosen on the reference artwork, independently of the submitted path.
test('M7: the upper tower is selectable while water to either side stays clear', () => {
  assert.ok(contains(factory, 2310, 300), 'upper glass tower');
  assert.ok(!contains(factory, 2240, 285), 'water west of the tower');
  assert.ok(!contains(factory, 2410, 295), 'water east of the tower');
});

test('M7: both tree-covered ends of the island belong to the Factory hover area', () => {
  assert.ok(contains(factory, 2050, 400), 'west gardens');
  assert.ok(contains(factory, 2610, 405), 'east gardens');
});

test('M7: the southern seawall flanks an open channel at the entrance', () => {
  assert.ok(contains(factory, 2230, 448), 'west of the entrance');
  assert.ok(contains(factory, 2400, 450), 'east of the entrance');
  assert.ok(!contains(factory, 2300, 460), 'water in the entrance');
});

test('B3 and M2: each dock marker hits exactly its own island', () => {
  const outlines = Object.entries(regions).map(([id, path]) => [id, outline(path)]);
  for (const id of order) {
    const { x, y } = places[id];
    const hits = outlines.filter(([, points]) => contains(points, x * 3840, y * 2160));
    assert.deepEqual(hits.map(([hit]) => hit), [id], id + ' marker');
  }
});
