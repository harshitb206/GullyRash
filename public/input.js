import { bits, encode, clamp, angle } from "./rules.js";
const $ = (id) => document.getElementById(id);
const paths = {
  view: "M3 6h4l2-3h6l2 3h4v14H3z M8 13a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
  quit: "M8 4v16M16 4v16 M9.5 4v16M14.5 4v16",
  gas: "M5 18l7-7 7 7M5 11l7-7 7 7",
  brake: "M5 6l7 7 7-7M5 13l7 7 7-7",
  nitro: "M14 2 4 14h7l-1 8 10-13h-7z",
  jump: "M12 19V3M5 10l7-7 7 7M5 21h14",
  drift: "M5 4c11 3-10 10 0 16M12 4c11 3-10 10 0 16M16 16l4-7-6-3",
  foot: "M13 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M3 10l5-3 5 2-3 6-7 1M13 9l3 4h5M10 15l6 2 1 5",
  bike: "M2 16a4 4 0 1 0 8 0 4 4 0 1 0-8 0M15 16a4 4 0 1 0 8 0 4 4 0 1 0-8 0M19 16l-4-11h-3M16 9l-6 1-3-2H3M6 16l4-6 2 6h-2",
};
const svg = (name) =>
  '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="' +
  paths[name] +
  '"/></svg>';
export const look = {
  mode: Math.max(0, Math.min(2, Number(localStorage.cam) || 0)),
  yaw: 0,
  pitch: 0,
};
let pulse = {},
  keys = new Set(),
  touches = new Map(),
  pressed = 0,
  stick,
  pan,
  x = 0,
  y = 0,
  dragTurn = 0,
  foot = false;
export function clearKeys() {
  keys.clear();
  touches.clear();
  pulse = {};
  pressed = x = y = dragTurn = 0;
  stick = pan = null;
  $("knob").style.transform = "";
  for (let el of document.querySelectorAll("[data-input]"))
    el.classList.remove("active");
}
function held(cmd) {
  if (keys.has(cmd) || pulse[cmd] > performance.now()) return true;
  for (const d of touches.values()) if (d === cmd) return true;
  return false;
}
export function event(cmd) {
  pressed |= bits[cmd] || 0;
}
export function sample() {
  let steer = x + Number(held("right")) - Number(held("left"));
  let gas = held("brake") ? -1 : held("gas") ? 1 : y;
  let buttons = pressed;
  pressed = 0;
  if (held("nitro")) buttons |= bits.nitro;
  if (held("drift")) buttons |= bits.drift;
  if (held("use")) buttons |= bits.use;
  let side = 0;
  if (foot) {
    side = x + Number(held("strafeR")) - Number(held("strafeL"));
    let turn = clamp(dragTurn, -1, 1);
    dragTurn -= turn;
    steer = steer - x + turn;
  } else dragTurn = 0;
  return encode(steer, gas, buttons, side);
}
export function updateLook(c, dt) {
  if (foot !== c.foot || !$("switch").innerHTML) {
    foot = c.foot;
    $("switch").innerHTML =
      svg(foot ? "bike" : "foot") +
      "<span>" +
      (foot ? "Bike" : "Foot") +
      "</span>";
    $("drift").hidden = foot;
    $("nitro").querySelector("span").textContent = foot ? "Sprint" : "Boost";
    $("gas").querySelector("span").textContent = foot ? "Run" : "Gas";
    $("brake").querySelector("span").textContent = foot ? "Back" : "Brake";
    look.yaw = look.pitch = dragTurn = 0;
  }
  if (!pan || foot) {
    let k = Math.exp(-dt * (Math.abs(c.v) > 1 ? 6.7 : 3));
    look.yaw *= k;
    if (!pan) look.pitch *= k;
  }
  if (held("rear")) look.yaw = Math.PI;
}
export function bindInput(isPlaying, notify) {
  for (let b of ["view", "quit"]) $(b).innerHTML = svg(b);
  $("view").onclick = () => {
    look.mode = (look.mode + 1) % 3;
    localStorage.cam = look.mode;
    look.pitch = look.yaw = 0;
    notify(["Chase camera", "First person", "High camera"][look.mode]);
  };
  for (let el of document.querySelectorAll("[data-input]")) {
    const cmd = el.dataset.input;
    if (el.querySelector("b")) el.querySelector("b").innerHTML = svg(cmd);
    el.onpointerdown = (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, cmd);
      pulse[cmd] = performance.now() + 110;
      el.classList.add("active");
      event(cmd);
    };
    el.onlostpointercapture =
      el.onpointercancel =
      el.onpointerup =
        (e) => {
          touches.delete(e.pointerId);
          el.classList.remove("active");
        };
    el.onclick = (e) => {
      if (e.detail === 0) event(cmd);
    };
  }
  const zone = $("stick");
  function move(e) {
    if (!stick || e.pointerId !== stick.id) return;
    let a = (e.clientX - stick.x) / stick.r,
      b = (e.clientY - stick.y) / stick.r,
      d = Math.max(1, Math.hypot(a, b));
    a /= d;
    b /= d;
    const u = clamp((Math.abs(a) - 0.14) / 0.75, 0, 1);
    x = Math.sign(a) * u * (0.6 + 0.4 * u);
    y = -Math.sign(b) * clamp((Math.abs(b) - 0.1) / 0.72, 0, 1);
    $("knob").style.transform =
      "translate(" + a * stick.r + "px," + b * stick.r + "px)";
  }
  zone.onpointerdown = (e) => {
    if (stick) return;
    let rect = zone.getBoundingClientRect();
    stick = {
      id: e.pointerId,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      r: rect.width * 0.345,
    };
    zone.setPointerCapture(e.pointerId);
    move(e);
  };
  zone.onpointermove = move;
  zone.onlostpointercapture =
    zone.onpointerup =
    zone.onpointercancel =
      (e) => {
        if (stick?.id !== e.pointerId) return;
        stick = null;
        x = y = 0;
        $("knob").style.transform = "";
      };
  const area = $("look");
  area.onpointerdown = (e) => {
    if (pan) return;
    area.setPointerCapture(e.pointerId);
    pan = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  area.onpointermove = (e) => {
    if (pan?.id !== e.pointerId) return;
    const delta = ((e.clientX - pan.x) * 4.7) / Math.min(innerWidth, 790);
    if (foot) dragTurn = clamp(dragTurn + delta / 0.17, -18, 18);
    else look.yaw = angle(look.yaw + delta);
    look.pitch = clamp(
      look.pitch + ((e.clientY - pan.y) / innerHeight) * 0.63,
      -0.145,
      0.145,
    );
    pan.x = e.clientX;
    pan.y = e.clientY;
  };
  area.onlostpointercapture =
    area.onpointerup =
    area.onpointercancel =
      (e) => {
        if (pan?.id === e.pointerId) pan = null;
      };
  const mapping = {
    KeyW: "gas",
    KeyS: "brake",
    KeyA: "left",
    KeyD: "right",
    ArrowUp: "gas",
    ArrowDown: "brake",
    ArrowLeft: "left",
    ArrowRight: "right",
    KeyQ: "strafeL",
    KeyR: "strafeR",
    ShiftLeft: "nitro",
    ShiftRight: "nitro",
    Space: "jump",
    KeyF: "switch",
    KeyE: "use",
    KeyX: "drift",
    KeyB: "rear",
  };
  window.addEventListener("keydown", (e) => {
    if (!isPlaying()) return;
    const cmd = mapping[e.code];
    if (cmd) {
      e.preventDefault();
      keys.add(cmd);
      if (!e.repeat) event(cmd);
    }
    if (!e.repeat) {
      if (e.code === "KeyC") $("view").click();
      if (e.code === "KeyM") $("map").click();
      if (e.code === "Escape" || e.code === "KeyP") {
        e.preventDefault();
        $("quit").click();
      }
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(mapping[e.code]));
  window.addEventListener("blur", clearKeys);
  document.addEventListener("visibilitychange", clearKeys);
  $("game").oncontextmenu = (e) => e.preventDefault();
}
