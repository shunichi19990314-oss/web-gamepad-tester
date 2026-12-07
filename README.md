# Web Gamepad Tester 🎮

Test any gamepad in your browser — live buttons, sticks, deadzone calibration, rumble test, input recording and export. No install, no upload, no account.

**Live demo:** https://shunichi19990314-oss.github.io/web-gamepad-tester/

## Why this exists

Testing a controller usually means installing a native tool (Windows Game Controllers panel, a game, or a closed-source website). There was no small open-source page that shows *everything* at once — every button with its standard-mapping name, stick deflection with a visible deadzone, a rumble check, and a recording you can attach to a bug report. This is that page, and it runs entirely offline after the first load.

## Features

- **Live button grid** — all 17 standard-mapping buttons (A/B/X/Y, LB/RB, LT/RT, sticks, D-Pad, Home) with pressed state and analog trigger values
- **Axes with deadzone** — every axis as a bar with the deadzone band drawn on it; deadzone adjustable from 0 to 0.5 with rescaled response
- **Stick visualizers** — two 2D pads showing left/right stick deflection live
- **Rumble test** — plays a 500 ms dual-rumble effect when the controller exposes a vibration actuator
- **Input recording** — record a session, then export it as **JSON** or **CSV** (timestamps, pressed buttons, axis values)
- **Simulator** — no controller handy? A virtual gamepad drives the whole UI so you can try it out
- **Privacy** — everything runs locally; no gamepad data ever leaves your device

## Usage

1. Open the [live demo](https://shunichi19990314-oss.github.io/web-gamepad-tester/) in Chrome, Edge, Firefox, or Safari.
2. Connect a controller (USB or Bluetooth) and press any button.
3. Move the sticks and press buttons to see live values.
4. Record a session and export JSON/CSV for bug reports or regression checks.

> **Note:** The Gamepad API requires a secure context (HTTPS or localhost) and a user gesture (pressing a button) before the browser exposes a controller.

## Development

```sh
npm test        # node:test unit tests for gamepad.js
```

The pure logic lives in `gamepad.js` (deadzone math, standard-mapping labels, recording/CSV export) and is covered by `tests/gamepad.test.js`. `app.js` is the thin Gamepad API + DOM layer.

## License

MIT
