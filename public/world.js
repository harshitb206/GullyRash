import {
  angle,
  dir,
  dist,
  cities,
  colors,
  clamp,
  traffic,
  route,
  plans,
  goal,
} from "./rules.js";
import { art, surface, ready, cameraFor, Streets } from "./streets.js";
import { renderBike } from "./bike.js";

export { ready };
const screen = document.getElementById("world"),
  g = screen.getContext("2d", { alpha: false });
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const tau = 2 * Math.PI,
  rand = Math.random;
let W,
  H,
  cam,
  world,
  last = 0,
  frames = 0,
  ms = 0,
  budget = 260000,
  fx = true;
let slowMode = false,
  autoQuality = true,
  frameElapsed = 0;
const rays = Array.from({ length: 185 }, () => [rand(), rand(), rand()]);
const icons = new Map();
const font = (sz) => Math.round(sz) + "px Race,Impact,sans-serif";
function disc(x, y, w, h, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, tau);
  g.fill();
}
function stroke(x, y, X, Y, width, col) {
  g.strokeStyle = col;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(X, Y);
  g.stroke();
}
function glow(x, y, r, col, alpha = 1, scale = 1) {
  let im = icons.get(col);
  if (!im) {
    im = surface(100, 100);
    let b = im.getContext("2d"),
      v = b.createRadialGradient(50, 50, 0, 50, 50, 50);
    v.addColorStop(0, col);
    v.addColorStop(0.15, col + "99");
    v.addColorStop(0.48, col + "33");
    v.addColorStop(1, col + "00");
    b.fillStyle = v;
    b.fillRect(0, 0, 100, 100);
    icons.set(col, im);
  }
  const old = g.globalAlpha;
  g.globalAlpha = old * alpha;
  g.drawImage(im, x - r, y - r * scale, 2 * r, 2 * r * scale);
  g.globalAlpha = old;
}
function project(o) {
  const dx = o.x - cam.x,
    dz = o.z - cam.z;
  const d = dx * cam.si + dz * cam.co;
  if (d < 0.19 || d > 230) return;
  const s = cam.F / d,
    x = W / 2 + (dx * cam.co - dz * cam.si) * s,
    y = cam.hor + cam.eye * s;
  if (x < -6 * s || x > W + 6 * s) return;
  if (d > world.depth[clamp(Math.floor((x * world.w) / W), 0, world.w - 1)] + 1)
    return;
  return { o, x, y, s, d };
}
export function prepare(i,variant=0) {
  if (world?.m.i !== i || world.m.variant!==variant) {
    world = new Streets(i,variant);
    icons.clear();
  }
  last = 0;
  frames = ms = 0;
  const setting = localStorage.quality || "auto";
  slowMode = setting === "lite";
  autoQuality = !slowMode && setting !== "high";
  frameElapsed = 0;
  budget = slowMode
    ? 102000
    : setting === "high"
      ? 760000
      : matchMedia("(pointer:coarse)").matches || innerWidth < 550
        ? 164000
        : 290000;
}
function pole(x, y, s) {
  const top = y - 6.9 * s;
  stroke(x, y, x, top, Math.max(1, s * 0.11), "#212733");
  stroke(x, y, x, y - 0.73 * s, s * 0.27, "#161d24");
  stroke(x - s * 0.04, y, x - s * 0.04, top, s * 0.023, "#8d7874");
  stroke(
    x - s * 0.49,
    top,
    x + s * 0.49,
    top,
    Math.max(1, s * 0.17),
    "#fff2bd",
  );
  if (top > -4 * s) {
    glow(x, top, s * 2.8, "#ffad5a", 0.6);
    glow(x, top, s * 0.91, "#fff5d7", 0.97);
    if (fx) glow(x, top, s * 2.7, "#ffad5a", 0.33, 0.046);
  }
  if (fx && y < H) glow(x, y, s * 1.86, "#ff9f44", 0.33, 0.41);
}
function sign(o, x, y, s) {
  const n = o.name.toUpperCase();
  let board = icons.get(n);
  if (!board) {
    board = surface(420, 117);
    const b = board.getContext("2d");
    b.fillStyle = "#005848";
    b.fillRect(0, 0, 420, 117);
    b.strokeStyle = "#e6f5ee";
    b.lineWidth = 4;
    b.strokeRect(6, 6, 408, 105);
    b.fillStyle = "#e6fff9";
    b.font = font(49);
    b.textAlign = "center";
    b.fillText(n, 210, 62, 385);
    b.font = "18px Inter";
    b.fillStyle = "#d7f4ae";
    b.fillText(
      cities[world.m.i].name.toUpperCase() + "   /   0" + (o.q + 1),
      210,
      94,
    );
    icons.set(n, board);
  }
  stroke(x, y, x, y - s * 3.6, s * 0.135, "#49525b");
  g.drawImage(board, x - 2.65 * s, y - 4.6 * s, 5.3 * s, 1.48 * s);
}
function rider(p, x, y, s, d, self, time) {
  const color = colors[p.paint ?? p.c] || colors[0],
    rot = angle(cam.yaw - p.a);
  const jump = Math.sin((Math.PI * p.j) / 0.82) * 1.85;
  let base = y - jump * s;
  const lean = clamp(
    p.turn * Math.min(1, Math.abs(p.v) / 9) * 0.41,
    -0.48,
    0.48,
  );
  disc(x, y, 0.61 * s, 0.23 * s, "#020810ad");
  if (p.foot) {
    renderBike(
      g,
      x,
      base,
      s,
      lean * 0.19,
      rot,
      clamp(Math.atan(cam.eye / d), 0.06, 0.6),
      color,
      1,
      self && !slowMode,
      self ? 25 : p.c,
      { phase: p.km * 2.34, v: p.v, j: p.j },
    );
  } else {
    const bright = p.boost > 0 || p.v > 28;
    if (fx && Math.abs(p.v) > 5 && !jump) {
      for (let i = 0; i < (bright ? 22 : 9); i++) {
        let j = (i * 0.41 + time * 2) % 1;
        disc(
          x + (i % 2 ? 1 : -1) * j * s * 0.44,
          y + s * (Math.sin(i * 73) * 0.12 + j * 0.26),
          s * 0.028,
          s * 0.013,
          "#bcd9eb60",
        );
      }
    }
    if (bright) glow(x, base - s * 0.39, s * 0.82, "#11fff4", 0.87);
    const detail = self && !slowMode && budget > 110000;
    renderBike(
      g,
      x,
      base,
      s,
      lean,
      rot,
      clamp(Math.atan(cam.eye / d), 0.06, 0.64),
      color,
      1,
      detail,
      self ? 25 : p.c,
    );
    const red = Math.cos(rot) > 0.25;
    const lightX = x + (0.88 * Math.sin(rot) + 0.8 * lean) * s;
    if (red) {
      glow(lightX, base - 0.69 * s, 0.39 * s, "#ff361a", 0.67);
      if (fx) glow(lightX, y, 0.45 * s, "#ff3216", 0.4, 0.44);
    } else if (Math.cos(rot) < -0.45)
      glow(
        x - 0.8 * Math.sin(rot) * s,
        base - 1.09 * s,
        0.47 * s,
        "#fff1bf",
        0.6,
      );
  }
  if (!self) {
    const ht = clamp(H * 0.023, 13, 23);
    g.textAlign = "center";
    g.font = font(ht);
    const w = g.measureText(p.name).width + 18;
    const top = base - 2.25 * s - ht;
    g.fillStyle = "#071723da";
    g.fillRect(x - w / 2, top, w, ht + 7);
    g.fillStyle = color;
    g.fillRect(x - w / 2, top + ht + 6, w, 2);
    g.fillStyle = "#ffffff";
    g.fillText(p.name, x, top + ht);
  }
}
// Local details near major junctions. They are projected from street coordinates,
// so a view down a side street still shows the correct landmarks.
function landmarks(c, t) {
  const m = world.m;
  if (m.i === 0 || m.i === 2) {
    // Marigold strings and pennants above the old market.
    for (let [i, s] of m.spots.entries()) {
      if (dist(c, s) > 117) continue;
      for (let k = 0; k < 3; k++) {
        let prev;
        for (let j = 0; j <= 20; j++) {
          const z = s.z - 22 + k * 22,
            q = project({ x: s.x - 11 + 1.1 * j, z });
          if (!q) {
            prev = null;
            continue;
          }
          const y = q.y - q.s * (7.5 - 1.5 * Math.sin((j * Math.PI) / 20));
          if (prev)
            stroke(prev.x, prev.y, q.x, y, Math.max(1, q.s * 0.04), "#18191d");
          prev = { x: q.x, y };
          if (j % 2) {
            let flag = q.s * 0.36;
            g.fillStyle = ["#ffda5b", "#dc5533", "#ff8938", "#2ca5a7"][
              (j * 3 + k + i) % 4
            ];
            g.beginPath();
            g.moveTo(q.x - flag, y);
            g.lineTo(q.x + flag, y);
            g.lineTo(q.x + Math.cos(t * 2 + j) * flag * 0.42, y + flag * 2.3);
            g.fill();
          } else {
            disc(
              q.x,
              y,
              Math.max(1, q.s * 0.068),
              Math.max(1, q.s * 0.084),
              "#fff7da",
            );
            glow(q.x, y, q.s * 0.6, "#ffbb59", 0.76);
          }
        }
      }
    }
  }
  if (m.i === 5) {
    let s = m.spots.find(s=>s.landmark===2);
    if (dist(c, s) < 164)
      for (const [dx, dz] of [
        [15, 14],
        [14, 74],
        [70, 14],
        [70, 74],
      ]) {
        let o = project({ x: s.x + dx, z: s.z + dz });
        if (!o) continue;
        let { x, y, s: r } = o;
        let top = y - 24 * r;
        stroke(x, y - 12 * r, x, top, r * 0.33, "#263348");
        g.fillStyle = "#253344";
        g.fillRect(x - 2.4 * r, top - 2 * r, 4.8 * r, 2.8 * r);
        for (let k = 0; k < 8; k++)
          for (let j = 0; j < 4; j++)
            disc(
              x + (k - 3.5) * r * 0.56,
              top - (j - 1) * r * 0.62,
              0.248 * r,
              0.248 * r,
              "#fffdf0",
            );
        glow(x, top, 7 * r, "#d1eaff", 0.61);
        glow(x, top, r * 18, "#fefff9", 0.33, 0.029);
      }
  }
}

function cockpit(c, time) {
  const w = Math.min(W * 1.14, H * 1.42);
  const h = w * 0.5,
    delta = Math.sin(time * 34) * Math.min(1, Math.abs(c.v) * 0.06);
  g.save();
  g.translate(W / 2, H + delta);
  g.rotate(c.turn * -0.04);
  g.drawImage(art.dash, -w * 0.5, -h * 0.69, w, h);
  g.font = font(w * 0.038);
  g.fillStyle = "#68fdf0";
  g.textAlign = "center";
  g.fillText(Math.round(Math.abs(c.v) * 3.6) + " KM/H", 0, -h * 0.275);
  g.restore();
}
function trafficAuto(o, x, y, s) {
  let turn = angle(o.a - cam.yaw),
    side = Math.sin(turn);
  let w = 1.84 * s;
  disc(x, y, s * 1.2, 0.28 * s, "#0b0b12b3");
  if (Math.abs(side) < 0.46 && Math.cos(turn) > 0)
    g.drawImage(art.auto, x - w * 0.5, y - w * 1.04, w, w * 1.04);
  else {
    g.save();
    g.translate(x, y);
    g.scale(s * (side > 0 ? 1 : -1), s);
    const wide = Math.abs(side) > 0.46;
    const l = wide ? 1.35 : 0.82;
    for (let k of [-1, 1]) {
      disc(l * 0.66 * k, -0.31, 0.26, 0.3, "#111018");
      disc(l * 0.66 * k, -0.31, 0.118, 0.146, "#89847b");
    }
    g.fillStyle = "#03402d";
    g.beginPath();
    g.roundRect(-l, -1.66, l * 2, 1.31, 0.29);
    g.fill();
    g.fillStyle = "#e4932a";
    g.beginPath();
    g.roundRect(-l, -1.99, l * 2 - 0.05, 0.72, 0.21);
    g.fill();
    const glass = g.createLinearGradient(0, -1.78, 0, -0.84);
    glass.addColorStop(0, "#48555c");
    glass.addColorStop(0.57, "#15191e");
    glass.addColorStop(1, "#23212a");
    g.fillStyle = glass;
    g.fillRect(-l + 0.12, -1.74, l * 2 - 0.26, 0.81);
    if (wide) {
      g.fillStyle = "#041d18";
      g.fillRect(0.2, -1.75, 0.09, 0.86);
      g.fillRect(-l + 0.23, -0.95, l + 0.27, 0.46);
    }
    g.fillStyle = "#ffe599";
    g.fillRect(wide ? l - 0.21 : -0.37, -0.68, 0.29, 0.16);
    g.fillStyle = "#ff441a";
    g.fillRect(-l, -0.77, 0.11, 0.23);
    g.restore();
  }
  if (o.kind === "chase") glow(x, y - s, 2.45 * s, "#ffac17", 0.5);
}
function ring(o, color, r, t) {
  const q = project(o);
  // Trace a horizontal ring in world space, even when riding through it.
  g.strokeStyle = color;
  g.lineWidth = clamp((q?.s || 5) * 0.19, 2, 9);
  g.beginPath();
  let prev = false;
  for (let i = 0; i <= 60; i++) {
    const a = (tau * i) / 60,
      pt = project({ x: o.x + r * Math.cos(a), z: o.z + r * Math.sin(a) });
    if (pt) {
      const y = pt.y - pt.s * 0.11;
      if (prev) g.lineTo(pt.x, y);
      else g.moveTo(pt.x, y);
    }
    prev = !!pt;
  }
  g.stroke();
  if (!q || q.d < 5) return;
  const { x, y, s } = q;
  const by = y - 4.7 * s,
    sz = clamp(1.6 * s, 10, 34);
  glow(x, by, sz * 2.4, color, 0.54);
  g.fillStyle = color + "4a";
  g.fillRect(x - 0.83 * s, y - s * 4.5, 1.66 * s, 4.5 * s);
  g.save();
  g.translate(x, by + Math.sin(t * 4) * 3);
  g.rotate(Math.PI * 0.25);
  g.fillStyle = "#0b202a";
  g.fillRect(-sz * 0.53, -sz * 0.53, sz * 1.06, sz * 1.06);
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.strokeRect(-sz * 0.53, -sz * 0.53, sz * 1.06, sz * 1.06);
  g.fillStyle = color;
  g.fillRect(-sz * 0.24, -sz * 0.24, sz * 0.48, sz * 0.48);
  g.restore();
}
function drawPath(path, t) {
  let acc = 0;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1],
      to = path[i],
      len = dist(from, to),
      a = dir(from, to);
    const c = Math.cos(a),
      s = Math.sin(a);
    for (let k = 6 + ((t * 3) % 7); k < len - 1 && acc + k < 85; k += 7) {
      const x = from.x + s * k,
        z = from.z + c * k;
      let pts = [
        [-0.92, -0.39],
        [0, 0.51],
        [0.92, -0.39],
      ].map(([dx, dz]) =>
        project({ x: x + c * dx + s * dz, z: z - s * dx + c * dz }),
      );
      if (pts.some((p) => !p)) continue;
      g.beginPath();
      for (let p of pts) g.lineTo(p.x, p.y - p.s * 0.12);
      g.strokeStyle = "#ffd356c4";
      g.lineJoin = "round";
      g.lineWidth = clamp(pts[0].s * 0.14, 1.6, 9);
      g.stroke();
    }
    acc += len;
  }
}
export function draw(v, c, look, objective, path, me, now) {
  if (!world || world.m.i !== v.city || world.m.variant!==(v.variant||0)) prepare(v.city,v.variant);
  const before = performance.now(),
    dt = before - last;
  last = before;
  const m = world.m,
    t = Math.max(0, v.t);
  const size = Math.min(
    devicePixelRatio || 1,
    Math.sqrt(
      (slowMode ? 510000 : autoQuality ? 900000 : 1600000) /
        (innerWidth * innerHeight),
    ),
    slowMode ? 1 : autoQuality ? 1.36 : 1.9,
  );
  W = Math.round(innerWidth * size);
  H = Math.round(innerHeight * size);
  if (screen.width !== W || screen.height !== H) {
    screen.width = W;
    screen.height = H;
  }
  const f =
    Math.min(W * 1.31, H * 0.86) *
    (1 - 0.078 * clamp(Math.abs(c.v) / 35, 0, 1));
  cam = cameraFor(c, look, f, H, look.mode);
  const ratio = Math.min(1, Math.sqrt(budget / (W * H)));
  fx = !slowMode && budget > 155000;
  world.render(g, W, H, cam, ratio);
  landmarks(c, t);
  drawPath(path, t);
  for (let e of v.events) if (e.until > t) ring(e, "#ff4633", e.radius, t);
  if (objective)
    ring(objective, "#ffd252", objective.type==="tail"?23:objective.type === "chase" ? 8 : 13.5, t);
  const sprites = [];
  function add(o) {
    const q = project(o);
    if (
      !q ||
      q.d < 0.46 ||
      (o.id !== undefined &&
        (q.x + 1.2 * q.s < 0 || q.x - 1.2 * q.s > W || q.d > 95)) ||
      q.d > (o.kind === "lamp" || o.kind === "tree" ? (fx ? 137 : 94) : 175)
    )
      return;
    sprites.push(q);
  }
  for (let o of m.props) add(o);
  for (let o of m.hazards) add(o);
  for (let k = 0; k < m.cars; k++) add(traffic(m, t, k));
  if (objective?.type === "chase"||objective?.type==="tail") add({ ...objective, kind: "chase" });
  for (let p of v.cars) if (p.id !== c.id && dist(p, c) > 0.85) add(p);
  if (!cam.cockpit) add(c);
  sprites.sort((a, b) => b.d - a.d);
  for (let { o, x, y, s, d } of sprites) {
    g.globalAlpha = clamp(1 - (d - 45) / 145, 0.18, 1);
    if (o.id !== undefined) {
      if (o !== c && d < 2) g.globalAlpha = 0.23;
      rider(o, x, y, s, d, c === o, t);
    } else
      switch (o.kind) {
        case "tree":
          if (d > 2) {
            if (fx) disc(x, y, s * 2.6, s * 0.69, "#0e1c2180");
            g.drawImage(
              art.canopy,
              x - o.size * s * 0.5,
              y - o.size * s,
              o.size * s,
              o.size * s,
            );
          }
          break;
        case "lamp":
          if (d > 1.4) pole(x, y, s);
          break;
        case "sign":
          sign(o, x, y, s);
          break;
        case "auto":
        case "traffic":
        case "chase":
          if (d > 1.3) trafficAuto(o, x, y, s);
          break;
        default: {
          let w = s * 5 * (0.09 + 0.91 * Math.abs(o.axis ? cam.co : cam.si));
          if (d > 1.4 && s * 0.8 < y) {
            disc(x, y, w * 0.64, s * 0.13, "#03080aa8");
            for (let k of [-1, 1])
              stroke(
                x + w * 0.38 * k,
                y,
                x + w * 0.38 * k,
                y - 0.67 * s,
                s * 0.12,
                "#181820",
              );
            g.drawImage(art.rail, x - w / 2, y - s * 0.96, w, s * 0.76);
          }
        }
      }
  }
  g.globalAlpha = 1;
  if (cam.cockpit && !c.foot) cockpit(c, t);
  if (!reduced) {
    if (m.variant?m.weather===1:m.i === 0 || m.i === 3) {
      g.beginPath();
      for (let i = 0; i < (fx ? 156 : 48); i++) {
        const [u, r, b] = rays[i],
          x = W * ((u + t * 0.011) % 1),
          y = H * ((r + t * (0.83 + b)) % 1);
        g.moveTo(x, y);
        g.lineTo(x - 3 - b * 3, y + b * 16 + 3);
      }
      g.lineWidth = 1;
      g.strokeStyle = "#d2edff42";
      g.stroke();
    }
    if (c.v > 28) {
      g.beginPath();
      for (let [u, r, b] of rays.slice(0, 58)) {
        let x = u * W,
          y = r * H,
          dx = x - W * 0.5,
          dy = y - H * 0.44;
        if (Math.abs(dx) < W * 0.29 && Math.abs(dy) < H * 0.34) continue;
        g.moveTo(x, y);
        g.lineTo(x + dx * 0.12 * b, y + dy * 0.12 * b);
      }
      g.lineWidth = 2;
      g.strokeStyle = "#b6fff057";
      g.stroke();
    }
  }
  // Adapt the pixel workload; never slow down or skip simulation ticks.
  if (dt < 185 && dt > 0 && autoQuality) {
    ms += performance.now() - before;
    frameElapsed += dt;
    if (++frames >= 18) {
      let avg = Math.max(ms / frames, (frameElapsed / frames - 14) * 0.73);
      frameElapsed = 0;
      if (avg > 17.5 && budget > 93000) budget = Math.max(93000, budget * 0.71);
      if (avg < 9 && budget < 432000) budget = Math.min(540000, budget * 1.14);
      frames = ms = 0;
    }
  }
  return cam;
}
