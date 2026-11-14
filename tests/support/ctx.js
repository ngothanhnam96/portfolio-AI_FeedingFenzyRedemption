// A stand-in for CanvasRenderingContext2D. It records every call and every
// number that passes through, so the drawing code can be checked in Node:
// no NaN coordinates, no undefined colours, and balanced save/restore.

export function fakeCtx() {
  const calls = [];
  const numbers = [];
  const colors = [];
  let depth = 0;
  let minDepth = 0;

  const gradient = () => ({ addColorStop(stop, color) { numbers.push(stop); colors.push(color); } });

  const target = {
    canvas: { width: 1280, height: 720 },
    calls,
    numbers,
    colors,
    get depth() { return depth; },
    get minDepth() { return minDepth; },
    createLinearGradient(...args) { numbers.push(...args); return gradient(); },
    createRadialGradient(...args) { numbers.push(...args); return gradient(); },
    createPattern() { return null; },
    measureText(text) { return { width: String(text).length * 8 }; },
    getImageData() { return { data: new Uint8ClampedArray(4) }; },
    setTransform(...args) { numbers.push(...args); },
    save() { depth += 1; },
    restore() { depth -= 1; minDepth = Math.min(minDepth, depth); },
  };

  return new Proxy(target, {
    get(obj, prop) {
      if (prop in obj) return obj[prop];
      if (typeof prop !== "string") return undefined;
      return (...args) => {
        calls.push(prop);
        for (const arg of args) {
          if (typeof arg === "number") numbers.push(arg);
          else if (typeof arg === "string") colors.push(arg);
        }
      };
    },
    set(obj, prop, value) {
      calls.push(`set:${prop}`);
      if (typeof value === "number") numbers.push(value);
      else if (typeof value === "string") colors.push(value);
      obj[prop] = value;
      return true;
    },
  });
}

/** Throws if anything drawn was NaN, Infinity, undefined or an empty colour. */
export function assertClean(ctx, assert, what = "drawing") {
  for (const n of ctx.numbers) {
    assert.ok(Number.isFinite(n), `${what}: non-finite number ${n}`);
  }
  for (const c of ctx.colors) {
    assert.ok(typeof c === "string" && c.length > 0, `${what}: bad colour ${c}`);
    assert.ok(!/NaN|undefined/.test(c), `${what}: bad colour ${c}`);
  }
  assert.equal(ctx.depth, 0, `${what}: unbalanced save/restore`);
  assert.equal(ctx.minDepth, 0, `${what}: restore without save`);
}
