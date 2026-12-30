// input-controller.js — keyboard and mouse, both first-class.
// Mouse aims (the line follows the pointer), hold mouse or Space to
// charge weight, release to throw. A/D picks the curl, arrow keys
// nudge the line. While a stone slides, hold Space or the mouse to
// sweep. R restarts, M mutes, Enter starts.

export function createInput(canvas, handlers) {
  const input = {
    mouseX: 1010, mouseY: 372, mouseIn: false,
    charging: false, sweepHeld: false,
    keys: new Set(),
  };
  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    input.mouseX = p.x; input.mouseY = p.y; input.mouseIn = true;
  });
  canvas.addEventListener('mouseleave', () => { input.mouseIn = false; });
  canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    handlers.press();
  });
  window.addEventListener('mouseup', () => handlers.release());
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    input.keys.add(k);
    if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
    handlers.key(k, true);
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    input.keys.delete(k);
    handlers.key(k, false);
  });
  return input;
}
