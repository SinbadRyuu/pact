import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findSwing, levels, indexAtTime, PRESETS } from './vt-fib-zones.js'

// Candles that walk through the given closes in straight lines, `steps` bars per segment,
// with a 0.5 wick either side.
function path(points, steps = 6, start = 1_700_000_000) {
  const closes = []
  for (let k = 0; k < points.length - 1; k++) {
    for (let s = 0; s < steps; s++) closes.push(points[k] + ((points[k + 1] - points[k]) * s) / steps)
  }
  closes.push(points.at(-1))
  return closes.map((close, i) => {
    const open = i === 0 ? close : closes[i - 1]
    return { time: start + i * 3600, open, high: Math.max(open, close) + 0.5, low: Math.min(open, close) - 0.5, close }
  })
}

const lowestIndex = (c, a, b) => c.slice(a, b + 1).reduce((best, x, k) => (x.low < c[best].low ? a + k : best), a)

test('the magnet snaps a click near the low onto the real swing low', () => {
  // Down to 100 at bar 12, then up to 160, pull back to 135, up to 180.
  const candles = path([130, 115, 100, 130, 160, 135, 180], 6)
  const real = lowestIndex(candles, 0, 20)
  const r = findSwing(candles, real + 3, { clickPrice: 99 })
  assert.equal(r.direction, `up`)
  assert.equal(r.anchor.index, real)
  assert.equal(r.anchor.price, candles[real].low)
})

test('one click finds the first major swing high, not a later one', () => {
  const candles = path([130, 115, 100, 130, 160, 135, 180], 6)
  const r = findSwing(candles, 12, { clickPrice: 100 })
  // The swing high is the top at 160 (bar 24), because price then pulled back over 23.6% of the leg.
  assert.equal(r.swing.index, 24)
  assert.equal(r.swing.price, candles[24].high)
  assert.equal(r.confirmed, true)
})

test('small wiggles inside the leg do not count as the swing high', () => {
  // 100 → 120 → 117 → 160 → 130: the dip to 117 is under 23.6% of the leg, so it is skipped.
  const candles = path([110, 100, 120, 117, 160, 130], 6)
  const r = findSwing(candles, 6, { clickPrice: 100 })
  assert.equal(r.swing.price, candles[24].high)
})

test('furthest mode follows the whole move to the latest extreme', () => {
  const candles = path([130, 115, 100, 130, 160, 135, 180], 6)
  const r = findSwing(candles, 12, { clickPrice: 100, mode: `furthest` })
  assert.equal(r.swing.price, Math.max(...candles.map((c) => c.high)))
  assert.equal(r.confirmed, false)
})

test('a click near a high finds the swing high and then the swing low after it', () => {
  const candles = path([150, 165, 180, 150, 120, 140, 100], 6)
  const r = findSwing(candles, 13, { clickPrice: 181 })
  assert.equal(r.direction, `down`)
  assert.equal(r.anchor.price, Math.max(...candles.slice(7, 20).map((c) => c.high)))
  assert.equal(r.swing.index, 24)
  assert.equal(r.swing.price, candles[24].low)
})

test('a close beyond the anchor stops the search', () => {
  const candles = path([120, 100, 130, 125, 90, 140], 6)
  const r = findSwing(candles, 6, { clickPrice: 100, mode: `furthest` })
  assert.equal(r.broken, true)
  assert.ok(r.swing.price < 140)
})

test('the beginner zone sits between 0.382 and 0.618, with extensions past the swing', () => {
  const r = { anchor: { price: 28732 }, swing: { price: 58368 } } // the BTC example in the video
  const out = levels(r)
  const at = (ratio, kind) => out.lines.find((l) => l.ratio === ratio && (!kind || l.kind === kind)).price
  assert.equal(at(0), 58368)
  assert.equal(at(1), 28732)
  assert.ok(Math.abs(at(0.382) - 47047.05) < 0.01)
  assert.ok(Math.abs(at(0.618) - 40052.95) < 0.01)
  assert.ok(Math.abs(at(1.272, `extension`) - 66428.99) < 0.01)
  assert.ok(Math.abs(at(1.618, `extension`) - 76683.05) < 0.01)
  assert.ok(Math.abs(at(2.618, `extension`) - 106319.05) < 0.01)
  assert.equal(out.zone.top, at(0.382))
  assert.equal(out.zone.bottom, at(0.618))
})

test('presets move the zone, and a down move flips the extensions below', () => {
  const golden = levels({ anchor: { price: 200 }, swing: { price: 100 } }, { preset: `golden` })
  assert.equal(golden.zone.name, PRESETS.golden.name)
  assert.equal(golden.zone.bottom, 150)
  assert.ok(Math.abs(golden.zone.top - 161.8) < 1e-9)
  const ext = golden.lines.find((l) => l.ratio === 1.618 && l.kind === `extension`)
  assert.ok(Math.abs(ext.price - 38.2) < 1e-9)
})

test('indexAtTime picks the bar a TradingView time input lands on', () => {
  const candles = path([1, 2, 3], 3)
  assert.equal(indexAtTime(candles, candles[4].time), 4)
  assert.equal(indexAtTime(candles, candles[4].time - 10), 4)
})
