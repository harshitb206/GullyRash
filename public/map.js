import { mapFor, colors, clamp, plans, angle, dir, dist } from "./rules.js";
const tau = 2 * Math.PI;
export function chart(canvas, v, c, obj, path, full, heading) {
  const g = canvas.getContext("2d"),
    m = mapFor(v.city,v.variant);
  const w = canvas.width,
    h = canvas.height;
  const free = v.mode === "roam" || v.mode === "crew",
    z = full ? Math.min((w - 82) / m.width, (h - 82) / m.height) : w / 275;
  const ox = full ? m.width / 2 : c.x,
    oz = full ? m.height / 2 : c.z;
  const a = full ? 0 : heading,
    ca = Math.cos(a),
    sa = Math.sin(a);
  const point = (o) => [
    w / 2 + z * ((o.x - ox) * ca - (o.z - oz) * sa),
    h / 2 - z * ((o.x - ox) * sa + (o.z - oz) * ca),
  ];
  g.fillStyle = "#0a1921";
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h / 2);
  g.rotate(-a);
  g.scale(z, -z);
  g.translate(-ox, -oz);
  g.fillStyle = "#344550";
  g.fillRect(-17, -17, m.width + 34, m.height + 34);
  g.fillStyle = "#182932";
  for (let b of m.blocks) g.fillRect(b.x, b.z, b.X - b.x, b.Z - b.z);
  for (const p of m.parks) {
    g.fillStyle = p.water ? "#216082" : "#224739";
    g.fillRect(p.x, p.z, p.X - p.x, p.Z - p.z);
  }
  g.strokeStyle = "#586771";
  g.lineWidth = 12;
  g.beginPath();
  for (let x of m.xs) {
    g.moveTo(x, -14);
    g.lineTo(x, m.height + 14);
  }
  for (let y of m.zs) {
    g.moveTo(-14, y);
    g.lineTo(m.width + 14, y);
  }
  g.stroke();
  g.strokeStyle="#56766f";g.lineWidth=5;g.beginPath();
  for(const [a,b] of m.cuts){g.moveTo(a.x,a.z);g.lineTo(b.x,b.z);}
  g.stroke();
  g.restore();
  const dots = (o, r, col) => {
    let [x, y] = point(o);
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    g.fill();
  };
  if (!full) {
    for (let b of m.hazards) dots(b, 2.6, "#e08269");
    for (let b of m.pads) dots(b, 3.4, "#49efdc");
  }
  for (let e of v.events) if (e.until > v.t) dots(e, e.radius * z, "#ff371ebe");
  if (obj) {
    g.strokeStyle = "#ffcf51";
    g.lineWidth = full ? 6 : 5;
    g.lineJoin = "round";
    g.beginPath();
    for (let o of path) g.lineTo(...point(o));
    g.stroke();
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  const seq = plans(v.city, v.mode,v.variant);
  for (const l of m.spots) {
    const alt=v.mode==="shift"&&c.n===1&&m.alt.q===l.q,active = obj?.q === l.q,
      done = free
        ? (v.crew | c.mask) & (1 << l.q)
        : seq.slice(0, c.n).some((p,n) => (n===1&&c.detour?m.alt:p).q === l.q);
    const col = done
      ? "#39ddc7"
      : active
        ? "#ffcf51"
        : alt?"#cd93ff":free
          ? "#f6f6df"
          : "#9eb6c3";
    const [x, y] = point(l);
    dots(l, full ? 12 : active ? 10 : 5, col);
    if (full) {
      g.fillStyle = "#08161e";
      g.font = "bold 17px Inter";
      g.fillText(done ? "✓" : l.q + 1, x, y);
      g.font = "bold 20px Inter";
      const ww = g.measureText(l.name).width;
      let X = clamp(x, ww * 0.5 + 6, w - ww * 0.5 - 6);
      g.fillStyle = "#09161deb";
      g.fillRect(X - ww * 0.5 - 5, y + 13, ww + 10, 26);
      g.fillStyle = col;
      g.fillText(l.name, X, y + 26);
    }
  }
  if (obj) {
    let [x, y] = point(obj);
    if (!full) {
      const mag = Math.hypot(x - w / 2, y - h / 2);
      if (mag > w * 0.43) {
        x = w / 2 + ((x - w / 2) * w * 0.43) / mag;
        y = h / 2 + ((y - h / 2) * h * 0.43) / mag;
      }
    }
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI / 4);
    g.strokeStyle = "#000";
    g.fillStyle = "#ffd652";
    g.lineWidth = 3;
    g.strokeRect(-8, -8, 16, 16);
    g.fillRect(-8, -8, 16, 16);
    g.restore();
  }
  for (let p of v.cars)
    if (p.id !== c.id) {
      if (v.mode === "crew" && p.pin >= 0 && !(v.crew & (1 << p.pin))) {
        g.beginPath();
        g.moveTo(...point(p));
        g.lineTo(...point(m.spots[p.pin]));
        g.lineWidth = 3;
        g.strokeStyle = colors[p.paint ?? p.c];
        g.setLineDash([6, 7]);
        g.stroke();
        g.setLineDash([]);
      }
      dots(p, full ? 9 : 8, colors[p.paint ?? p.c]);
      if (full) {
        g.font = "17px Inter";
        g.fillStyle = "white";
        g.fillText(p.name, ...point({ ...p, z: p.z + 32 }));
      }
    }
  g.save();
  g.translate(...point(c));
  g.rotate(c.a - a);
  g.beginPath();
  g.moveTo(0, -17);
  g.lineTo(12, 14);
  g.lineTo(0, 8);
  g.lineTo(-12, 14);
  g.closePath();
  g.lineWidth = 4;
  g.strokeStyle = "#070a0e";
  g.stroke();
  g.fillStyle = "#ffffff";
  g.fill();
  g.restore();
  if (!full) {
    g.fillStyle = "#fff";
    g.font = "bold 22px Inter";
    g.fillText(
      "N",
      w / 2 - Math.sin(a) * w * 0.44,
      h / 2 - Math.cos(a) * h * 0.44,
    );
  }
  return (e) => {
    const b = canvas.getBoundingClientRect();
    const x = ox + (((e.clientX - b.left) * w) / b.width - w / 2) / z;
    const y = oz - (((e.clientY - b.top) * h) / b.height - h / 2) / z;
    return m.spots
      .slice()
      .sort((p, q) => dist(p, { x, z: y }) - dist(q, { x, z: y }))[0];
  };
}
