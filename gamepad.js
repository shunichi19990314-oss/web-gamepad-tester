// Pure, DOM-free helpers for web-gamepad-tester.
// Keeping the logic here (instead of in app.js) makes it unit-testable with node:test.

export const STANDARD_BUTTONS = [
  "A (Cross)", "B (Circle)", "X (Square)", "Y (Triangle)",
  "LB", "RB", "LT", "RT",
  "Back (Select)", "Start",
  "Left Stick", "Right Stick",
  "D-Pad Up", "D-Pad Down", "D-Pad Left", "D-Pad Right",
  "Home (Guide)",
];

export const STANDARD_AXES = [
  "Left Stick X", "Left Stick Y", "Right Stick X", "Right Stick Y",
];

/** Clamp a number into [min, max]. NaN becomes min; infinities saturate. */
export function clamp(value, min, max) {
  if (Number.isNaN(value)) return min;
  if (value === Infinity) return max;
  if (value === -Infinity) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Apply a deadzone to a raw axis value in [-1, 1].
 * Values inside the deadzone become 0; values outside are rescaled so the
 * response still reaches +/-1 at full deflection.
 */
export function applyDeadzone(value, deadzone) {
  const dz = clamp(deadzone, 0, 0.9);
  const v = clamp(value, -1, 1);
  if (Math.abs(v) < dz) return 0;
  return (v - Math.sign(v) * dz) / (1 - dz);
}

/** Human-readable label for a button index under a given mapping. */
export function buttonLabel(index, mapping) {
  if (mapping === "standard" && index >= 0 && index < STANDARD_BUTTONS.length) {
    return STANDARD_BUTTONS[index];
  }
  return `Button ${index}`;
}

/** Human-readable label for an axis index under a given mapping. */
export function axisLabel(index, mapping) {
  if (mapping === "standard" && index >= 0 && index < STANDARD_AXES.length) {
    return STANDARD_AXES[index];
  }
  return `Axis ${index}`;
}

/**
 * Summarize one Gamepad snapshot (or a plain object shaped like one) into
 * plain data for rendering / recording. `deadzone` is applied to axes.
 */
export function summarizeState(pad, deadzone = 0.15) {
  const buttons = (pad.buttons || []).map((b, i) => ({
    index: i,
    label: buttonLabel(i, pad.mapping),
    pressed: Boolean(b.pressed),
    value: clamp(Number(b.value) || 0, 0, 1),
  }));
  const axes = (pad.axes || []).map((a, i) => ({
    index: i,
    label: axisLabel(i, pad.mapping),
    raw: clamp(Number(a) || 0, -1, 1),
    value: applyDeadzone(Number(a) || 0, deadzone),
  }));
  return {
    id: pad.id || "Unknown gamepad",
    index: pad.index ?? -1,
    mapping: pad.mapping || "",
    connected: pad.connected !== false,
    timestamp: pad.timestamp || 0,
    buttons,
    axes,
  };
}

/** Whether this gamepad object exposes a rumble actuator. */
export function supportsRumble(pad) {
  return Boolean(pad && pad.vibrationActuator && typeof pad.vibrationActuator.playEffect === "function");
}

/**
 * One recorded frame: timestamp (ms since recording start), pressed button
 * labels, and deadzone-corrected axis values.
 */
export function recordFrame(summary, elapsedMs) {
  return {
    t: Math.round(elapsedMs),
    buttons: summary.buttons.filter((b) => b.pressed).map((b) => b.label),
    axes: summary.axes.map((a) => Number(a.value.toFixed(3))),
  };
}

/** Serialize recorded frames to a pretty JSON string. */
export function framesToJson(frames, meta = {}) {
  return JSON.stringify({ meta, frames }, null, 2);
}

/** Serialize recorded frames to CSV. Columns: t, buttons (semicolon-joined), axis_0..n. */
export function framesToCsv(frames, axisCount = 4) {
  const header = ["t_ms", "buttons", ...Array.from({ length: axisCount }, (_, i) => `axis_${i}`)];
  const lines = [header.join(",")];
  for (const f of frames) {
    const buttons = (f.buttons || []).join(";").replace(/"/g, '""');
    const axes = Array.from({ length: axisCount }, (_, i) =>
      f.axes && f.axes[i] !== undefined ? f.axes[i] : "");
    lines.push([f.t, `"${buttons}"`, ...axes].join(","));
  }
  return lines.join("\n") + "\n";
}

/** Count how many frames in a recording have at least one button pressed. */
export function countActiveFrames(frames) {
  return frames.filter((f) => (f.buttons || []).length > 0).length;
}
