// VT Fib Zones: the same rules as vt-fib-zones.pine, as pure functions over candles shaped
// { time, open, high, low, close }, oldest first.
//
// You click once near a swing. The magnet snaps to the true extreme within a few bars of the click.
// The script then walks forward and finds the other end of the move, so you don't have to drag
// the Fibonacci tool from wick to wick yourself.

export const PRESETS = {
  beginner: { name: `Beginner Zone`, from: 0.382, to: 0.618 },
  golden: { name: `Golden Zone`, from: 0.5, to: 0.618 },
  shallow: { name: `Strong Trend Zone`, from: 0.236, to: 0.382 },
  deep: { name: `Deep Zone`, from: 0.618, to: 0.786 },
}

export const defaults = {
  snapBars: 5, // the magnet: look this many bars either side of the click for the real extreme
  direction: `auto`, // `auto`, `up` (you clicked a swing low) or `down` (you clicked a swing high)
  mode: `major`, // `major`: stop at the first real pullback. `furthest`: furthest price so far
  minPull: 23.6, // major: pullback needed to confirm the swing, as % of the leg
  confirmBars: 5, // major: bars that must pass without a new extreme
  minLegAtr: 2, // major: the leg must be at least this many ATRs long
  atrLength: 14,
  stopOnBreak: true, // stop searching if a candle closes beyond the anchor
  preset: `beginner`,
  levels: [0.786], // extra retracement levels besides 0, 1 and the zone edges
  extensions: [1.272, 1.618, 2.618], // targets past the swing; 2.618 is for parabolic moves
}

// TradingView's ta.atr: Wilder's moving average of the true range, first value is a plain average.
export function atr(candles, length = 14) {
  const out = candles.map(() => null)
  if (candles.length < length) return out
  const tr = candles.map((c, i) =>
    i === 0 ? c.high - c.low : Math.max(c.high - c.low, Math.abs(c.high - candles[i - 1].close), Math.abs(c.low - candles[i - 1].close)),
  )
  let s = 0
  for (let i = 0; i < length; i++) s += tr[i]
  s /= length
  out[length - 1] = s
  for (let i = length; i < tr.length; i++) {
    s = (s * (length - 1) + tr[i]) / length
    out[i] = s
  }
  return out
}

// Index of the first candle at or after the clicked time, as TradingView places a time input.
export function indexAtTime(candles, time) {
  const i = candles.findIndex((c) => c.time >= time)
  return i
}

// Everything below works in "up" terms: the anchor is a low, the swing is a high. For a down move
// the prices are negated, so the same code finds a high and then the lowest low after it.
export function findSwing(candles, clickIndex, options = {}) {
  const p = { ...defaults, ...options }
  const n = candles.length
  if (clickIndex < 0 || clickIndex >= n) return null

  const from = Math.max(0, clickIndex - p.snapBars)
  const to = Math.min(n - 1, clickIndex + p.snapBars)

  let up = p.direction !== `down`
  if (p.direction === `auto` && p.clickPrice != null) {
    let lo = Infinity
    let hi = -Infinity
    for (let j = from; j <= to; j++) {
      lo = Math.min(lo, candles[j].low)
      hi = Math.max(hi, candles[j].high)
    }
    up = Math.abs(p.clickPrice - lo) <= Math.abs(hi - p.clickPrice)
  }
  const s = up ? 1 : -1
  const anchorSide = (j) => (up ? candles[j].low : -candles[j].high)
  const swingSide = (j) => (up ? candles[j].high : -candles[j].low)
  const closeAt = (j) => s * candles[j].close

  // The magnet: the most extreme price within snapBars of the click.
  let aJ = from
  let aV = anchorSide(from)
  for (let j = from + 1; j <= to; j++) {
    if (anchorSide(j) < aV) {
      aV = anchorSide(j)
      aJ = j
    }
  }

  const atrs = atr(candles, p.atrLength)
  const minLeg = p.minLegAtr * (atrs[aJ] ?? 0)

  let bJ = aJ
  let bV = swingSide(aJ)
  let deepest = Infinity // the furthest pullback since the current swing extreme
  let confirmed = false
  let broken = false
  for (let j = aJ + 1; j < n; j++) {
    if (p.stopOnBreak && closeAt(j) < aV) {
      broken = true
      break
    }
    if (swingSide(j) > bV) {
      bV = swingSide(j)
      bJ = j
      deepest = Infinity
      continue
    }
    deepest = Math.min(deepest, anchorSide(j))
    if (p.mode === `major`) {
      const leg = bV - aV
      if (leg > 0 && leg >= minLeg && j - bJ >= p.confirmBars && bV - deepest >= (p.minPull / 100) * leg) {
        confirmed = true
        break
      }
    }
  }

  return {
    direction: up ? `up` : `down`,
    anchor: { index: aJ, price: s * aV },
    swing: { index: bJ, price: s * bV },
    confirmed,
    broken,
  }
}

// Retracements are measured back from the swing (0) to the anchor (1). Extensions are measured
// from the anchor past the swing, so 1.272 sits beyond the swing like TradingView's "Ext 1.272".
export function levels(result, options = {}) {
  const p = { ...defaults, ...options }
  const A = result.anchor.price
  const B = result.swing.price
  const range = B - A
  const zone = typeof p.preset === `string` ? PRESETS[p.preset] : p.preset
  const retrace = (r) => B - r * range

  const ratios = []
  const add = (r, kind) => {
    if (!ratios.some((x) => Math.abs(x.ratio - r) < 1e-9)) ratios.push({ ratio: r, kind, price: retrace(r) })
  }
  add(0, `swing`)
  add(1, `anchor`)
  add(zone.from, `zone`)
  add(zone.to, `zone`)
  for (const r of p.levels) add(r, `level`)
  for (const e of p.extensions) ratios.push({ ratio: e, kind: `extension`, price: A + e * range })

  const z1 = retrace(zone.from)
  const z2 = retrace(zone.to)
  return {
    lines: ratios,
    zone: { name: zone.name, from: zone.from, to: zone.to, top: Math.max(z1, z2), bottom: Math.min(z1, z2) },
  }
}
