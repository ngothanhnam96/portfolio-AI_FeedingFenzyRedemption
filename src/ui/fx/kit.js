// kit.js — behaviour for the UI kit. No dependencies. Text is always set with
// textContent, so item names and titles cannot inject markup.

const ICONS = {
  back: "M15 5l-7 7 7 7", close: "M6 6l12 12M18 6L6 18", play: "M8 5l11 7-11 7z",
  pause: "M9 5v14M15 5v14", sound: "M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6",
  mute: "M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6", help: "M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17.5v.5",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z", check: "M5 12l5 5 9-10",
  heart: "M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z",
  fish: "M2 12c3-6 11-7 15 0-4 7-12 6-15 0zM17 12l5-4v8zM7 10.5v.5",
  star: "M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1L6.4 20l1.2-6.2L3 9.5l6.3-.8z",
};

/** A line icon as an <svg>; unknown names give an empty one. */
export function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "fx-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", ICONS[name] ?? "");
  svg.append(path);
  return svg;
}

/** value/max as a number from 0 to 1; junk gives 0. */
export function ratio(value, max) {
  const r = Number(value) / Number(max);
  return Number.isFinite(r) ? Math.min(1, Math.max(0, r)) : 0;
}

/** Where an arrow key moves from `index` in a grid of `count` items, `cols` wide. */
export function nextIndex(key, index, count, cols = count) {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[key];
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (!step) return index;
  const to = index + step;
  return to < 0 || to >= count ? index : to;
}

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/** One tab stop for the whole group; arrows move inside it. */
function roving(root, items, cols, onMove) {
  root.addEventListener("keydown", (e) => {
    const from = items.indexOf(e.target);
    if (from < 0) return;
    const to = nextIndex(e.key, from, items.length, cols());
    if (to === from) return;
    e.preventDefault();
    items[from].tabIndex = -1;
    items[to].tabIndex = 0;
    items[to].focus();
    onMove?.(to);
  });
}

/**
 * A modal dialog on the native <dialog>, which traps focus and closes on Esc.
 * @param {{title: string, body?: string|Node, actions?: {label: string, primary?: boolean, onSelect?: Function}[], host?: Element}} spec
 * @returns {HTMLDialogElement} already open; it removes itself when closed
 */
export function dialog({ title, body = "", actions = [], host = document.body }) {
  const box = el("dialog", "fx-panel fx-dialog");
  box.setAttribute("aria-label", title);
  const head = el("div", "fx-dialog-head");
  const close = el("button", "fx-btn-ghost fx-icon-btn");
  close.type = "button";
  close.setAttribute("aria-label", "Đóng");
  close.append(icon("close"));
  close.addEventListener("click", () => box.close());
  head.append(el("h2", "", title), close);
  const content = el("div", "fx-dialog-body");
  content.append(body);
  const foot = el("div", "fx-dialog-actions");
  for (const action of actions) {
    const button = el("button", action.primary ? "fx-btn" : "fx-btn-ghost", action.label);
    button.type = "button";
    button.addEventListener("click", () => { box.close(); action.onSelect?.(); });
    foot.append(button);
  }
  box.append(head, content, foot);
  box.addEventListener("close", () => box.remove());
  host.append(box);
  box.showModal();
  foot.querySelector(".fx-btn")?.focus();
  return box;
}

/**
 * Fill `root` with inventory slots. Locked items can be focused but not chosen.
 * @param {Element} root an element with class fx-inventory
 * @param {{id: string, name: string, icon?: string, count?: number, locked?: boolean}[]} items
 */
export function inventory(root, items, { selected = null, onSelect } = {}) {
  const slots = items.map((item) => {
    const slot = el("button", "fx-slot");
    slot.type = "button";
    slot.tabIndex = -1;
    slot.setAttribute("aria-pressed", String(item.id === selected));
    if (item.locked) slot.setAttribute("aria-disabled", "true");
    slot.append(icon(item.locked ? "lock" : item.icon ?? "star"), el("span", "", item.name));
    if (item.count > 1) slot.append(el("span", "fx-count", `×${item.count}`));
    slot.addEventListener("click", () => {
      if (item.locked) return;
      for (const other of slots) other.setAttribute("aria-pressed", String(other === slot));
      onSelect?.(item);
    });
    return slot;
  });
  if (slots[0]) slots[Math.max(0, items.findIndex((i) => i.id === selected))].tabIndex = 0;
  root.replaceChildren(...slots);
  roving(root, slots, () => getComputedStyle(root).gridTemplateColumns.split(" ").length);
  return slots;
}

/**
 * A labelled bar. Returns {label(text), set(value, max, state, text)}; state is
 * "good", "warn" or "bad", and text replaces the "value / max" readout.
 */
export function progress(root, label) {
  const text = el("b");
  const track = el("div", "fx-track");
  track.append(el("i"));
  root.classList.add("fx-progress");
  root.setAttribute("role", "progressbar");
  root.setAttribute("aria-label", label);
  root.setAttribute("aria-valuemin", "0");
  const name = el("span", "", label);
  root.replaceChildren(name, text, track);
  return {
    label(next) {
      name.textContent = next;
      root.setAttribute("aria-label", next);
    },
    set(value, max, state = "", readout = `${value} / ${max}`) {
      root.style.setProperty("--fx-value", ratio(value, max));
      root.setAttribute("aria-valuemax", String(max));
      root.setAttribute("aria-valuenow", String(value));
      root.dataset.state = state;
      text.textContent = readout;
      root.setAttribute("aria-valuetext", readout);
    },
  };
}

/** Lives, bombs, stars: `filled` of `total`, with the count spoken for screen readers. */
export function pips(root, filled, total, name = "heart", label = "Mạng") {
  root.classList.add("fx-pips");
  root.setAttribute("role", "img");
  root.setAttribute("aria-label", `${label}: ${filled} / ${total}`);
  root.replaceChildren(...Array.from({ length: total }, (_, i) => {
    const mark = icon(name);
    if (i >= filled) mark.setAttribute("data-empty", "");
    return mark;
  }));
}

/** Wire .fx-tab buttons to the panels named by their aria-controls. */
export function tabs(root) {
  const list = [...root.querySelectorAll(".fx-tab")];
  const select = (index) => list.forEach((tab, i) => {
    tab.setAttribute("aria-selected", String(i === index));
    tab.tabIndex = i === index ? 0 : -1;
    const panel = tab.ownerDocument.getElementById(tab.getAttribute("aria-controls"));
    if (panel) panel.hidden = i !== index;
  });
  root.setAttribute("role", "tablist");
  list.forEach((tab, i) => { tab.setAttribute("role", "tab"); tab.addEventListener("click", () => select(i)); });
  roving(root, list, () => list.length, select);
  select(Math.max(0, list.findIndex((t) => t.getAttribute("aria-selected") === "true")));
}
