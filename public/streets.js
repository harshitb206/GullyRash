// Perspective texture projection. A vertical wall can be rasterised one column
// at a time. Ground sampling is affine along a scanline. No GPU API required.
import { mapFor, cities, clamp, inside } from "./rules.js";
export function surface(w, h) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
const tau = 2 * Math.PI;
const files = [
  "arcade",
  "fronts",
  "vista",
  "tarmac",
  "rail",
  "auto",
  "canopy",
  "dash",
];
export const art = {};
let atlas, noise, sky;
export const ready = Promise.all(
  files.map(async (file) => {
    const im = new Image();
    im.src = "/" + file + ".webp";
    art[file] = im;
    try {
      await im.decode();
    } catch {
      if (im.complete && im.naturalWidth) return;
      await new Promise((ok, fail) => {
        im.onload = ok;
        im.onerror = fail;
        im.src = "/" + file + ".webp?retry=1";
      });
    }
  }),
).then(() => {
  const read = (image, row, count, w, h, cut = 3) => {
    const c = surface(w, h),
      g = c.getContext("2d", { willReadFrequently: true }),
      step = image.height / count;
    g.drawImage(
      image,
      0,
      row * step + cut,
      image.width,
      step - 2 * cut,
      0,
      0,
      w,
      h,
    );
    return g.getImageData(0, 0, w, h).data;
  };
  atlas = Array.from({ length: 11 }, (_, i) => {
    let [im, row, count] =
      i < 4
        ? [art.arcade, i, 4]
        : i < 10
          ? [art.fronts, i - 4, 6]
          : [art.rail, 0, 1];
    return [
      read(im, row, count, 1024, 256),
      read(im, row, count, 256, 64),
      read(im, row, count, 128, 32),
    ];
  });
  sky = Array.from({ length: 4 }, (_, i) => read(art.vista, i, 4, 1024, 256));
  noise = read(art.tarmac, 0, 1, 512, 512, 0);
});
function streetMap(m) {
  const s = surface(2048, 2048),
    g = s.getContext("2d", { willReadFrequently: true });
  const scale=m.variant?1:2;
  g.scale(scale,scale);
  g.translate(32, 32);
  g.fillStyle = "#293139";
  g.fillRect(-32, -32, 2048/scale,2048/scale);
  function rect(c, x, z, w, h) {
    g.fillStyle = c;
    g.fillRect(x, z, w, h);
  }
  for (let b of m.blocks) {
    if (b.row === 10) continue;
    rect("#161e21", b.x - 2.4, b.z - 2.4, b.X - b.x + 4.8, b.Z - b.z + 4.8);
    rect("#535557", b.x - 2, b.z - 2, b.X - b.x + 4, b.Z - b.z + 4);
  }
  for (let b of m.parks) {
    rect("#1a422e", b.x, b.z, b.X - b.x, b.Z - b.z);
    if (b.water)
      rect("#1b465a", b.x + 2, b.z + 2, b.X - b.x - 4, b.Z - b.z - 4);
  }
  for (let x of m.xs)
    for (let z of m.zs) {
      for (let dir = 0; dir < 2; dir++) {
        let arr = dir ? m.zs : m.xs,
          start = dir ? z : x,
          span = arr[arr.indexOf(start) + 1] - start;
        if (!span) continue;
        g.save();
        g.translate(x, z);
        if (dir) g.rotate(Math.PI / 2);
        rect("#252e35", 8, -9, span - 16, 18);
        for (let sign of [1, -1]) {
          rect("#a39e87", 10, sign * 8, span - 20, 0.22);
          rect("#c69b50", 10, sign * 0.35, span - 20, 0.23);
          for (let i = 12; i < span - 10; i += 6)
            rect("#909593", i, 4 * sign, 2.9, 0.28);
          for (let i = 10; i < span - 11; i += 2)
            rect(i % 4 ? "#88754c" : "#181a1a", i, 9 * sign, 2, 0.44);
        }
        for (let y = -7; y < 8; y += 1.55)
          for (let col of [9, span - 12]) rect("#818886", col, y, 3, 0.74);
        g.restore();
      }
    }
  for(const [a,b] of m.cuts){
    if(a.x===b.x || a.z===b.z)continue;
    g.save();
    g.translate(a.x,a.z);g.rotate(Math.atan2(b.z-a.z,b.x-a.x));
    const span=Math.hypot(b.z-a.z,b.x-a.x)-22;
    rect("#a2906c",11,-5,span,10);
    rect("#564e43",11,-4.5,span,9);
    for(let j=15;j<span+9;j+=6)rect("#d0b688",j,0,2,0.22);
    g.restore();
  }
  for (let l of m.lamps) {
    const grad = g.createRadialGradient(l.x, l.z, 0, l.x, l.z, 12);
    grad.addColorStop(0, "#fda558a1");
    grad.addColorStop(1, "#fdac5200");
    rect(grad, l.x - 12, l.z - 12, 24, 24);
  }
  for (let p of m.pads) {
    g.save();
    g.translate(p.x, p.z);
    if (!p.axis) g.rotate(-Math.PI / 2);
    rect("#097675", -2.25, -2.5, 4.5, 5);
    for (let i = -2; i <= 1; i += 1.5) {
      g.beginPath();
      g.moveTo(-2, i);
      g.lineTo(0, i + 1.1);
      g.lineTo(2, i);
      g.lineWidth = 0.55;
      g.strokeStyle = "#92ffea";
      g.stroke();
    }
    g.restore();
  }
  const pixels=g.getImageData(0, 0, 2048, 2048).data;
  s.width=s.height=1;
  return pixels;
}
export function cameraFor(p, look, focal, height, mode) {
  let eye = mode === 1 ? 1.64 : mode === 2 ? 6.3 : 2.85;
  let hor = mode === 1 ? 0.463 : mode === 2 ? 0.215 : 0.352;
  const yaw = p.a + look.yaw;
  const jump = Math.sin((Math.PI * p.j) / 0.82) * 1.85;
  let radius =
    mode === 1
      ? 0
      : (eye * focal) /
        (((innerWidth < innerHeight ? 0.744 : 0.806) - hor) * height);
  const si = Math.sin(yaw),
    co = Math.cos(yaw);
  const m = mapFor(p.city,p.variant);
  let cockpit = mode === 1;
  // Shorten the boom in confined spaces. Switch to handlebars when against a wall.
  for (let d = 0.36; d < radius + 0.35; d += 0.4)
    if (inside(m, p.x - si * d, p.z - co * d, 0.28)) {
      radius = d - 0.38;
      if (radius < 2.75) {
        cockpit = true;
        radius = 0;
        eye = 1.63;
        hor = 0.46;
      } else eye = (radius * (0.806 - hor) * height) / focal;
      break;
    }
  return {
    si,
    co,
    x: p.x - si * radius,
    z: p.z - co * radius,
    eye: eye + jump * (cockpit ? 0.79 : 0.24),
    yaw,
    F: focal,
    H: height,
    hor: Math.round((hor + look.pitch) * height),
    cockpit,
    radius,
  };
}
const hues = [
  [124, 145, 168],
  [113, 147, 191],
  [243, 150, 121],
  [108, 138, 157],
  [147, 164, 181],
  [99, 130, 156],
];
export class Streets {
  constructor(i,variant) {
    this.m = mapFor(i,variant);
    this.ground = streetMap(this.m);
    this.layer = surface(1, 1);
    this.g = this.layer.getContext("2d", { alpha: false });
  }
  render(out, W, H, cam, scale) {
    const { si, co, x, z, eye, yaw } = cam;
    const h = Math.round(H * scale),
      w = Math.round(W * scale),
      F = cam.F * scale,
      mid = Math.round(cam.hor * scale);
    if (this.layer.width !== w || this.layer.height !== h) {
      this.layer.width = w;
      this.layer.height = h;
      this.image = this.g.createImageData(w, h);
      this.depth = new Float32Array(w);
      this.col = new Int32Array(w);
    }
    const s = this.image.data,
      depth = this.depth,
      ground = this.ground;
    const m = this.m,
      pan = sky[m.variant?[3,0,1,0,1,2][m.weather]:cities[m.i].sky],
      [R, G, B] = hues[m.i];
    this.mid = mid;
    this.w = w;
    depth.fill(9999);
    for (let j = 0; j < w; j++) {
      const ang = (yaw + Math.atan((j - w * 0.5) / F)) / tau;
      // Mirrored panorama at the far side of the skyline hides texture seams.
      this.col[j] =
        Math.abs(((((ang * 3 + 0.44) * 1024 + 20480) | 0) % 2048) - 1024) &
        1023;
    }
    const skyStep = 255 / Math.max(mid, F * 0.505);
    for (let i = 0; i < mid; i++) {
      let row = Math.max(0, (254 - (mid - i) * skyStep) | 0) * 4096;
      for (let j = 0, k = i * w * 4; j < w; j++, k += 4) {
        let q = row + this.col[j] * 4;
        s[k] = pan[q];
        s[k + 1] = pan[q + 1];
        s[k + 2] = pan[q + 2];
        s[k + 3] = 255;
      }
    }
    // Render visible faces. Perspective correct U via interpolated U/depth.
    function face(ax, az, bx, bz, b, side) {
      ax -= x;
      az -= z;
      bx -= x;
      bz -= z;
      let l = ax * co - az * si,
        r = bx * co - bz * si,
        da = ax * si + az * co,
        db = bx * si + bz * co;
      if ((da <= 0.09 && db <= 0.09) || (da > 315 && db > 315)) return;
      let u0 = Math.hypot(bx - ax, bz - az),
        u1 = 0;
      if (da < 0.09) {
        const f = (0.09 - da) / (db - da);
        da = 0.09;
        l += (r - l) * f;
        u0 *= 1 - f;
      } else if (db < 0.09) {
        const f = (0.09 - db) / (da - db);
        db = 0.09;
        r += (l - r) * f;
        u1 = u0 * f;
      }
      let j0 = (l * F) / da + w * 0.5,
        j1 = (r * F) / db + w * 0.5;
      let lo = Math.max(0, Math.ceil(Math.min(j0, j1))),
        hi = Math.min(w - 1, Math.floor(Math.max(j0, j1)));
      if (hi < lo || Math.abs(j1 - j0) < 0.001) return;
      const slope = 1 / (j1 - j0),
        shade = b.shade * (side ? 0.84 : 1);
      for (let j = lo; j <= hi; j++) {
        let frac = (j - j0) * slope,
          inv = (1 - frac) / da + frac / db,
          d = 1 / inv;
        if (d >= depth[j]) continue;
        depth[j] = d;
        const u = (((1 - frac) * u0) / da + (frac * u1) / db) * d;
        const px = F * inv,
          base = mid + px * eye,
          top = Math.max(0, Math.floor(base - b.h * px));
        const fade = Math.min(0.96, Math.max(0, (d - 16) / 246)),
          lum = shade * (1 - fade);
        const lod = px < 2.5 ? 2 : px < 7.5 ? 1 : 0;
        const size = lod === 2 ? 128 : lod === 1 ? 256 : 1024;
        const a = atlas[b.row][lod],
          bmat = atlas[b.upper][lod];
        let span =
          b.row === 10
            ? 4
            : b.row === 7
              ? 49
              : b.row === 8 || b.row === 6
                ? 40
                : 31;
        let off = (((u / span) * size) | 0) & (size - 1),
          up = (((u / 36) * size) | 0) & (size - 1);
        let floor = b.row === 10 ? 1.25 : b.row === 7 ? 14 : 8;
        let delta = 1 / (px * floor);
        for (
          let i = top, k = (i * w + j) * 4;
          i < Math.min(h, base);
          i++, k += 4 * w
        ) {
          let v = (base - i) * delta,
            first = v < 1,
            tex = first ? a : bmat;
          let q =
            (((1 - (v % 1)) * (size / 4 - 1)) | 0) * size + (first ? off : up);
          q <<= 2;
          const ledge = v % 1 > 0.97 ? 0.6 : 1;
          let bright = lum * ledge * (first ? 1.03 : 0.9);
          s[k] = tex[q] * bright + R * fade;
          s[k + 1] = tex[q + 1] * bright + G * fade;
          s[k + 2] = tex[q + 2] * bright + B * fade;
          s[k + 3] = 255;
        }
      }
    }
    // Distant roofs first. Occlusion uses per-column camera-space depth.
    const faces = [];
    for (const b of m.blocks) {
      if (x < b.x - 315 || x > b.X + 315 || z < b.z - 315 || z > b.Z + 315)
        continue;
      faces.push([
        Math.max(0, b.x - x, x - b.X) ** 2 + Math.max(0, b.z - z, z - b.Z) ** 2,
        b,
      ]);
    }
    faces.sort((a, b) => b[0] - a[0]);
    for (const [, b] of faces) {
      if (x < b.x) face(b.x, b.z, b.x, b.Z, b, true);
      if (x > b.X) face(b.X, b.Z, b.X, b.z, b, true);
      if (z < b.z) face(b.X, b.z, b.x, b.z, b, false);
      if (z > b.Z) face(b.x, b.Z, b.X, b.Z, b, false);
    }
    // Wet tarmac, headlight falloff, ground markings and rippled planar reflection.
    const density=m.variant?1:2;
    const rain = m.variant?[0.15,0.31,0.13,0.19,0.1,0.07][m.weather]:[0.25, 0.23, 0.09, 0.27, 0.13, 0.17][m.i];
    for (let i = mid; i < h; i++) {
      let d = (eye * F) / (i - mid + 0.45),
        inc = d / F,
        dx = co * inc,
        dz = -si * inc;
      let X = x + si * d - w * 0.5 * dx,
        Z = z + co * d - w * 0.5 * dz;
      let fog = Math.min(0.94, Math.max(0, (d - 12) / 165));
      const light = Math.max(0, 1 - Math.abs(d - cam.radius - 7) / 15);
      let refl = rain * Math.min(1, d / 6),
        reflectY = Math.max(0, (mid * 2 - i) | 0);
      for (let j = 0, k = i * w * 4; j < w; j++, k += 4, X += dx, Z += dz) {
        if (d > depth[j] + 0.01 && depth[j] < 9999) continue;
        let v =
          (((((Z + 32) * density) | 0) & 2047) * 2048 +
            ((((X + 32) * density) | 0) & 2047)) *
          4;
        let n = ((((Z * 18) | 0) & 511) * 512 + (((X * 18) | 0) & 511)) * 4;
        let grain = noise[n + 1],
          f = clamp(0.48 + grain * 0.009, 0.42, 1.7) * (1 - fog);
        let q =
          (Math.max(0, reflectY - (grain >> 3)) * w +
            Math.min(w - 1, Math.max(0, j + ((grain - 31) >> 4)))) *
          4;
        let shine = refl * (0.62 + Math.min(1, grain * 0.008));
        let head =
          light * Math.max(0, 1 - Math.abs((j - w * 0.5) * inc) * 0.22) * 26;
        s[k] = ground[v] * f + noise[n] * 0.17 + R * fog + head + s[q] * shine;
        s[k + 1] =
          ground[v + 1] * f + grain * 0.18 + G * fog + head + s[q + 1] * shine;
        s[k + 2] =
          ground[v + 2] * f +
          noise[n + 2] * 0.23 +
          B * fog +
          head +
          s[q + 2] * shine;
        s[k + 3] = 255;
      }
    }
    this.g.putImageData(this.image, 0, 0);
    out.drawImage(this.layer, 0, 0, W, H);
  }
}
