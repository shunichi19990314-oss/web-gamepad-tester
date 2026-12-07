import {
  applyDeadzone,
  framesToCsv,
  framesToJson,
  recordFrame,
  summarizeState,
  supportsRumble,
} from "./gamepad.js";

const $ = (id) => document.getElementById(id);

const state = {
  padIndex: null,
  deadzone: 0.15,
  recording: false,
  frames: [],
  recordStart: 0,
  simulator: false,
  simTime: 0,
  rumbleOn: false,
};

const els = {
  status: $("status"),
  padInfo: $("pad-info"),
  buttons: $("buttons"),
  axes: $("axes"),
  sticks: $("sticks"),
  log: $("log"),
  deadzone: $("deadzone"),
  deadzoneVal: $("deadzone-val"),
  recordBtn: $("record-btn"),
  exportJson: $("export-json"),
  exportCsv: $("export-csv"),
  simBtn: $("sim-btn"),
  rumbleBtn: $("rumble-btn"),
  clearLog: $("clear-log"),
};

function logLine(msg) {
  const li = document.createElement("li");
  li.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
  els.log.prepend(li);
  while (els.log.children.length > 200) els.log.lastChild.remove();
}

function getPad() {
  if (state.simulator) return makeSimulatedPad(state.simTime);
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) if (p && p.connected) return p;
  return null;
}

/** Synthetic gamepad so the UI works with no hardware attached. */
function makeSimulatedPad(t) {
  const s = (phase, amp = 1) => amp * Math.sin(t / 1000 + phase);
  const buttons = Array.from({ length: 17 }, (_, i) => {
    if (i === 0) return { pressed: Math.sin(t / 500) > 0.6, value: Math.sin(t / 500) > 0.6 ? 1 : 0 };
    if (i === 1) return { pressed: Math.sin(t / 700) > 0.8, value: Math.sin(t / 700) > 0.8 ? 1 : 0 };
    if (i === 6) { const v = Math.max(0, s(0.3, 0.8)); return { pressed: v > 0.05, value: v }; }
    if (i === 7) { const v = Math.max(0, s(1.2, 0.6)); return { pressed: v > 0.05, value: v }; }
    return { pressed: false, value: 0 };
  });
  return {
    id: "Virtual Gamepad (simulator)",
    index: 99,
    mapping: "standard",
    connected: true,
    timestamp: t,
    buttons,
    axes: [s(0), s(Math.PI / 2, 0.8), s(2.1, 0.6), s(2.8, 0.4)],
  };
}

function renderButtons(summary) {
  if (els.buttons.childElementCount !== summary.buttons.length) {
    els.buttons.innerHTML = "";
    for (const b of summary.buttons) {
      const d = document.createElement("div");
      d.className = "btn";
      d.id = `btn-${b.index}`;
      d.innerHTML = `<span class="btn-label"></span><span class="btn-value"></span>`;
      d.querySelector(".btn-label").textContent = b.label;
      els.buttons.appendChild(d);
    }
  }
  for (const b of summary.buttons) {
    const d = document.getElementById(`btn-${b.index}`);
    if (!d) continue;
    d.classList.toggle("pressed", b.pressed);
    d.querySelector(".btn-value").textContent =
      b.value > 0 && b.value < 1 ? b.value.toFixed(2) : b.pressed ? "1.00" : "";
  }
}

function renderAxes(summary) {
  if (els.axes.childElementCount !== summary.axes.length) {
    els.axes.innerHTML = "";
    for (const a of summary.axes) {
      const d = document.createElement("div");
      d.className = "axis";
      d.id = `axis-${a.index}`;
      d.innerHTML =
        `<div class="axis-head"><span class="axis-label"></span><span class="axis-value"></span></div>` +
        `<div class="axis-bar"><div class="axis-fill"></div><div class="axis-deadzone"></div></div>`;
      d.querySelector(".axis-label").textContent = a.label;
      els.axes.appendChild(d);
    }
  }
  for (const a of summary.axes) {
    const d = document.getElementById(`axis-${a.index}`);
    if (!d) continue;
    const pct = ((a.value + 1) / 2) * 100;
    d.querySelector(".axis-fill").style.left = `${Math.min(pct, 50)}%`;
    d.querySelector(".axis-fill").style.width = `${Math.abs(pct - 50)}%`;
    d.querySelector(".axis-value").textContent =
      `${a.value >= 0 ? "+" : ""}${a.value.toFixed(2)} (raw ${a.raw >= 0 ? "+" : ""}${a.raw.toFixed(2)})`;
    const dz = d.querySelector(".axis-deadzone");
    dz.style.left = `${(0.5 - state.deadzone / 2) * 100}%`;
    dz.style.width = `${state.deadzone * 100}%`;
  }
}

function renderSticks(summary) {
  const left = summary.axes.slice(0, 2);
  const right = summary.axes.slice(2, 4);
  const draw = (el, pair) => {
    if (!el || pair.length < 2) return;
    const dot = el.querySelector(".stick-dot");
    const x = pair[0] ? pair[0].value : 0;
    const y = pair[1] ? pair[1].value : 0;
    dot.style.left = `${50 + x * 42}%`;
    dot.style.top = `${50 + y * 42}%`;
  };
  draw(els.sticks.children[0], left);
  draw(els.sticks.children[1], right);
}

function tick(t) {
  const pad = getPad();
  if (!pad) {
    els.status.textContent = "No gamepad detected — press any button on your controller, or start the simulator.";
    els.status.classList.add("warn");
    els.padInfo.textContent = "";
    requestAnimationFrame(tick);
    return;
  }
  if (state.simulator) state.simTime = t;
  els.status.textContent = state.simulator ? "Simulator running" : "Gamepad connected";
  els.status.classList.remove("warn");
  const summary = summarizeState(pad, state.deadzone);
  els.padInfo.textContent =
    `${summary.id} · mapping: ${summary.mapping || "none"} · ` +
    `${summary.buttons.length} buttons · ${summary.axes.length} axes` +
    (supportsRumble(pad) ? " · rumble supported" : "");
  renderButtons(summary);
  renderAxes(summary);
  renderSticks(summary);
  if (state.recording) {
    state.frames.push(recordFrame(summary, performance.now() - state.recordStart));
    if (state.frames.length > 36000) state.frames.shift();
  }
  requestAnimationFrame(tick);
}

function download(filename, text, mime) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

els.deadzone.addEventListener("input", () => {
  state.deadzone = Number(els.deadzone.value);
  els.deadzoneVal.textContent = state.deadzone.toFixed(2);
});

els.recordBtn.addEventListener("click", () => {
  if (!state.recording) {
    state.frames = [];
    state.recordStart = performance.now();
    state.recording = true;
    els.recordBtn.textContent = "Stop recording";
    els.recordBtn.classList.add("active");
    logLine("Recording started");
  } else {
    state.recording = false;
    els.recordBtn.textContent = "Start recording";
    els.recordBtn.classList.remove("active");
    logLine(`Recording stopped — ${state.frames.length} frames captured`);
  }
});

els.exportJson.addEventListener("click", () => {
  const pad = getPad();
  download(
    "gamepad-recording.json",
    framesToJson(state.frames, { gamepad: pad ? pad.id : null, deadzone: state.deadzone }),
    "application/json",
  );
  logLine(`Exported ${state.frames.length} frames as JSON`);
});

els.exportCsv.addEventListener("click", () => {
  download("gamepad-recording.csv", framesToCsv(state.frames, 4), "text/csv");
  logLine(`Exported ${state.frames.length} frames as CSV`);
});

els.simBtn.addEventListener("click", () => {
  state.simulator = !state.simulator;
  els.simBtn.textContent = state.simulator ? "Stop simulator" : "Start simulator";
  els.simBtn.classList.toggle("active", state.simulator);
  logLine(state.simulator ? "Simulator started (no hardware needed)" : "Simulator stopped");
});

els.rumbleBtn.addEventListener("click", async () => {
  const pad = getPad();
  if (!pad) { logLine("Rumble test: no gamepad connected"); return; }
  if (!supportsRumble(pad)) { logLine("Rumble test: this gamepad does not expose a vibration actuator"); return; }
  try {
    await pad.vibrationActuator.playEffect("dual-rumble", {
      duration: 500, strongMagnitude: 1.0, weakMagnitude: 1.0,
    });
    logLine("Rumble test: 500 ms dual-rumble played");
  } catch (err) {
    logLine(`Rumble test failed: ${err.message}`);
  }
});

els.clearLog.addEventListener("click", () => { els.log.innerHTML = ""; });

window.addEventListener("gamepadconnected", (e) => {
  logLine(`Connected: ${e.gamepad.id}`);
  state.padIndex = e.gamepad.index;
});
window.addEventListener("gamepaddisconnected", (e) => {
  logLine(`Disconnected: ${e.gamepad.id}`);
  if (state.padIndex === e.gamepad.index) state.padIndex = null;
});

if (!("getGamepads" in navigator)) {
  els.status.textContent = "Gamepad API is not supported in this browser.";
  els.status.classList.add("warn");
} else {
  logLine("Ready — connect a controller or start the simulator.");
  requestAnimationFrame(tick);
}
