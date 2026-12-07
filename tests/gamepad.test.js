import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyDeadzone,
  axisLabel,
  buttonLabel,
  clamp,
  countActiveFrames,
  framesToCsv,
  framesToJson,
  recordFrame,
  STANDARD_AXES,
  STANDARD_BUTTONS,
  summarizeState,
  supportsRumble,
} from "../gamepad.js";

test("clamp keeps values inside bounds and guards non-finite input", () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(-2, 0, 1), 0);
  assert.equal(clamp(0.5, 0, 1), 0.5);
  assert.equal(clamp(NaN, 0, 1), 0);
  assert.equal(clamp(Infinity, 0, 1), 1);
});

test("applyDeadzone zeroes small deflections and rescales the rest", () => {
  assert.equal(applyDeadzone(0.1, 0.15), 0);
  assert.equal(applyDeadzone(-0.14, 0.15), 0);
  assert.equal(applyDeadzone(1, 0.15), 1);
  assert.equal(applyDeadzone(-1, 0.15), -1);
  // (0.5 - 0.15) / (1 - 0.15) = 0.4117...
  assert.ok(Math.abs(applyDeadzone(0.5, 0.15) - 0.4117647058823529) < 1e-12);
  assert.equal(applyDeadzone(0.5, 0), 0.5);
  assert.equal(applyDeadzone(0.2, 0.9), 0);
});

test("standard button and axis labels follow the W3C standard mapping", () => {
  assert.equal(STANDARD_BUTTONS.length, 17);
  assert.equal(buttonLabel(0, "standard"), "A (Cross)");
  assert.equal(buttonLabel(9, "standard"), "Start");
  assert.equal(buttonLabel(16, "standard"), "Home (Guide)");
  assert.equal(buttonLabel(20, "standard"), "Button 20");
  assert.equal(buttonLabel(0, ""), "Button 0");
  assert.equal(STANDARD_AXES.length, 4);
  assert.equal(axisLabel(1, "standard"), "Left Stick Y");
  assert.equal(axisLabel(5, "standard"), "Axis 5");
});

test("summarizeState applies deadzone and flags pressed buttons", () => {
  const pad = {
    id: "Test Pad (STANDARD GAMEPAD Vendor: 054c Product: 09cc)",
    index: 0,
    mapping: "standard",
    connected: true,
    timestamp: 1234,
    buttons: [
      { pressed: true, value: 1 },
      { pressed: false, value: 0 },
      { pressed: true, value: 0.5 },
    ],
    axes: [0.05, -0.9, 0, 1],
  };
  const s = summarizeState(pad, 0.15);
  assert.equal(s.id, pad.id);
  assert.equal(s.buttons[0].label, "A (Cross)");
  assert.equal(s.buttons[0].pressed, true);
  assert.equal(s.buttons[2].value, 0.5);
  assert.equal(s.axes[0].value, 0); // inside deadzone
  assert.ok(s.axes[1].value < -0.8); // rescaled, still near -1
  assert.equal(s.axes[3].value, 1);
});

test("summarizeState tolerates missing buttons/axes", () => {
  const s = summarizeState({ id: "bare" });
  assert.deepEqual(s.buttons, []);
  assert.deepEqual(s.axes, []);
  assert.equal(s.mapping, "");
});

test("supportsRumble detects a vibration actuator", () => {
  assert.equal(supportsRumble({ vibrationActuator: { playEffect: () => {} } }), true);
  assert.equal(supportsRumble({}), false);
  assert.equal(supportsRumble(null), false);
});

test("recordFrame keeps only pressed buttons and rounds timestamps", () => {
  const summary = summarizeState({
    id: "pad",
    mapping: "standard",
    buttons: [
      { pressed: true, value: 1 },
      { pressed: false, value: 0 },
    ],
    axes: [0.123456, -0.5],
  });
  const frame = recordFrame(summary, 1500.6);
  assert.equal(frame.t, 1501);
  assert.deepEqual(frame.buttons, ["A (Cross)"]);
  assert.deepEqual(frame.axes, [0, -0.412]);
});

test("framesToJson and framesToCsv round-trip the recording", () => {
  const frames = [
    { t: 0, buttons: [], axes: [0, 0, 0, 0] },
    { t: 100, buttons: ["A (Cross)"], axes: [0.5, 0, 0, 0] },
  ];
  const json = JSON.parse(framesToJson(frames, { gamepad: "Test Pad" }));
  assert.equal(json.meta.gamepad, "Test Pad");
  assert.equal(json.frames.length, 2);

  const csv = framesToCsv(frames, 4);
  const lines = csv.trim().split("\n");
  assert.equal(lines[0], "t_ms,buttons,axis_0,axis_1,axis_2,axis_3");
  assert.equal(lines[1], '0,"",0,0,0,0');
  assert.equal(lines[2], '100,"A (Cross)",0.5,0,0,0');
  assert.equal(countActiveFrames(frames), 1);
});
