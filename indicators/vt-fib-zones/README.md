# VT Fib Zones

A one-click Fibonacci retracement. Click once near a swing low and it:

1. **Snaps to the real wick** (the magnet). Your click only has to be close: it finds the lowest low within 5 bars either side.
2. **Finds the swing high itself**: the first high after your click that price clearly pulled back from.
3. **Draws the zone, levels and targets**: 0 and 1, the shaded zone, 0.786, and the extension targets **1.272, 1.618 and 2.618** (2.618 is for parabolic moves).

Click near a swing high instead and it works in reverse: it finds the swing low after it and draws everything for the down move. Extension targets then sit below.

## Presets

| Preset | Zone | When |
|---|---|---|
| **Beginner Zone** (default) | 0.382 – 0.618 | The zone where price most often turns |
| Golden Zone | 0.5 – 0.618 | The classic setting |
| Strong Trend Zone | 0.236 – 0.382 | The shallow zone. Works best in strong trends |
| Deep Zone | 0.618 – 0.786 | Slower, deeper pullbacks |
| Custom | your two levels | |

You can switch 0.236, 0.382, 0.5, 0.618 and 0.786 on and off one by one. Each extension (1.272, 1.618, 2.618) has its own switch too.

## Install on TradingView

1. Open the Pine Editor, paste in `vt-fib-zones.pine` and click **Add to chart**.
2. TradingView asks you to **click a point on the chart**. Click on or near the swing low.
3. To move it later, drag the marker on the chart. Or open the settings and use **Reset points** to click again.

## How it picks the swing high

- **Major swing** (default): it walks forward from your click and keeps the highest high. It stops at the first high where all three hold:
  - price pulled back at least **23.6%** of the move,
  - **5 bars** passed with no new high,
  - the move was at least **2 × ATR(14)** long, so a tiny bounce right after your click doesn't count.
  
  Until all three hold, the label says *Swing High (still forming)*. Then it follows price higher.
- **Furthest price so far**: it follows the whole move to the latest high.
- If a candle **closes below your swing low**, the search stops (*search stopped*). You can turn this off.

If it picks an earlier high than you wanted, raise the pullback % or the bars setting, or switch to *Furthest price so far*.

## Alerts

Create an alert on the script and pick one of these conditions:

- **Price entered the zone**
- **Extension target hit**: the 1.618 target, or the first extension you have switched on
- **Click point broken**: a close beyond your swing low (or swing high)

## Tests

`vt-fib-zones.js` uses the same rules as the Pine script: snapping, finding the swing, the levels and the presets. The tests run against it:

```sh
npm test
```

## Limitations

- The swing high comes from rules, so on a choppy move it can pick a different high from the one you would choose. Adjust the settings above.
- The levels show where price has been. They are not a forecast and not financial advice.
