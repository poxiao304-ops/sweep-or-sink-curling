// SWEEP OR SINK — mouse and keyboard routing into game intents.

/** Attach listeners and return a live input snapshot the loop can read. */
export function attachInput(canvas) {
  const state = {
    aimX: 0,
    aimY: 0,
    down: false,
    sweepKey: false,
    weight: 0.5,
    curl: 1,
    keys: Object.create(null),
    pressed: Object.create(null),
  };

  const toLocal = (ev) => {
    const r = canvas.getBoundingClientRect();
    state.aimX = ev.clientX - r.left;
    state.aimY = ev.clientY - r.top;
  };

  canvas.addEventListener('mousemove', toLocal);
  canvas.addEventListener('mousedown', (ev) => {
    toLocal(ev);
    state.down = true;
  });
  window.addEventListener('mouseup', () => {
    state.down = false;
  });
  canvas.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    state.weight = Math.min(1, Math.max(0, state.weight + (ev.deltaY < 0 ? 0.04 : -0.04)));
  }, { passive: false });

  window.addEventListener('keydown', (ev) => {
    const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (!state.keys[k]) state.pressed[k] = true;
    state.keys[k] = true;
    if (k === ' ') {
      ev.preventDefault();
      state.sweepKey = true;
    }
    if (k === 'q') state.curl = state.curl === -1 ? 0 : state.curl === 0 ? 1 : -1;
    if (k === 'e') state.curl = state.curl === 1 ? 0 : state.curl === 0 ? -1 : 1;
    if (k === 'w') state.weight = Math.min(1, state.weight + 0.05);
    if (k === 's') state.weight = Math.max(0, state.weight - 0.05);
  });
  window.addEventListener('keyup', (ev) => {
    const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    state.keys[k] = false;
    if (k === ' ') state.sweepKey = false;
  });

  state.clearPressed = () => {
    state.pressed = Object.create(null);
  };

  return state;
}

/** One-shot key events, consumed so a press fires once. */
export function consumePress(input, key) {
  if (input.pressed[key]) {
    input.pressed[key] = false;
    return true;
  }
  return false;
}
