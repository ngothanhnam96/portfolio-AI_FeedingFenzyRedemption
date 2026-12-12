// Steering. The fish follows the mouse or finger; the keyboard works too and
// whichever was touched last wins, so a player can swap mid-level.

const KEY_DIRS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

export function createInput(canvas, toWorld, hooks = {}) {
  const held = new Set();
  let pointer = null;
  let pointerDown = false;
  let mode = "pointer";
  let frenzyWanted = false;

  const onKeyDown = (event) => {
    if (event.repeat) return;
    if (KEY_DIRS[event.code]) {
      held.add(event.code);
      mode = "keys";
      event.preventDefault();
    } else if (event.code === "Space") {
      if (event.target?.closest?.("button") && !hooks.playing?.()) return;
      frenzyWanted = true;
      event.preventDefault();
    } else if (event.code === "KeyP" || event.code === "Escape") {
      hooks.onPause?.();
    } else if (event.code === "KeyM") {
      hooks.onMute?.();
    }
  };
  const onKeyUp = (event) => held.delete(event.code);

  const movePointer = (event) => {
    const point = toWorld(event.clientX, event.clientY);
    pointer = point;
    mode = "pointer";
  };

  const onPointerDown = (event) => {
    pointerDown = true;
    canvas.setPointerCapture?.(event.pointerId);
    movePointer(event);
    if (event.pointerType !== "mouse") frenzyWanted = frenzyWanted || event.isPrimary === false;
  };
  const onPointerUp = () => { pointerDown = false; };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointermove", movePointer, { passive: true });
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("blur", () => { held.clear(); pointerDown = false; });

  /** @param {{x: number, y: number, size: number}} player */
  function read(player) {
    let dx = 0;
    let dy = 0;
    if (mode === "keys") {
      for (const code of held) {
        const dir = KEY_DIRS[code];
        if (dir) { dx += dir[0]; dy += dir[1]; }
      }
    } else if (pointer) {
      const ax = pointer.x - player.x;
      const ay = pointer.y - player.y;
      const dist = Math.hypot(ax, ay);
      const dead = Math.max(14, player.size * 0.5);
      if (dist > dead) {
        const pull = Math.min(1, (dist - dead) / 110);
        dx = (ax / dist) * pull;
        dy = (ay / dist) * pull;
      }
    }
    const frenzy = frenzyWanted;
    frenzyWanted = false;
    return { dx, dy, frenzy };
  }

  /** The button in the HUD can trigger the frenzy too. */
  function requestFrenzy() { frenzyWanted = true; }

  function destroy() {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    canvas.removeEventListener("pointermove", movePointer);
    canvas.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
  }

  return { read, requestFrenzy, destroy, get usingPointer() { return mode === "pointer"; }, get down() { return pointerDown; } };
}
