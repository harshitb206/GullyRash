import { parse, stringify } from "flatted";
import { act, tick, view } from "./engine.js";
import QR from "qrcode/lib/core/qrcode.js";
import { limit } from "./public/rules.js";
const assets = ASSETS;
function qr(url) {
  const m = QR.create(url).modules;
  let path = "";
  m.data.forEach((b, i) => {
    if (b)
      path +=
        "M" +
        ((i % m.size) + 4) +
        " " +
        (Math.floor(i / m.size) + 4) +
        "h1v1h-1z";
  });
  return new Response(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      (m.size + 8) +
      " " +
      (m.size + 8) +
      '"><rect width="100%" height="100%" fill="white"/><path d="' +
      path +
      '"/></svg>',
    { headers: { "Content-Type": "image/svg+xml" } },
  );
}
const error = (error) => Response.json({ error });
// Hot path for ordinary driving. Each rider owns one snapshot row. Players in
// different heats never race to update one shared room blob at input frequency.
async function loadProgress(db, r, heat) {
  const all = heat === undefined;
  const q = all
    ? "SELECT rider,car FROM positions WHERE run=?"
    : "SELECT rider,car FROM positions WHERE run=? AND heat=?";
  const list = await db
    .prepare(q)
    .bind(r.run, ...(all ? [] : [heat]))
    .all();
  for (let { rider, car } of list.results) {
    const p = r.ps.find((p) => p.id === rider);
    if (p && r.groups[p.g]?.ps.includes(p)) {
      p.car = JSON.parse(car);
      r.groups[p.g].crew |= p.car.mask;
    }
  }
}
async function snapshot(db, r, p, now) {
  const car = p.car;
  await db
    .prepare(
      "INSERT INTO positions (run,rider,heat,ack,car,expires) VALUES(?,?,?,?,?,?) ON CONFLICT(run,rider) DO UPDATE SET ack=excluded.ack,car=excluded.car WHERE positions.ack<excluded.ack",
    )
    .bind(r.run, p.id, p.g, car.ack, JSON.stringify(car), now + 3600000)
    .run();
}

async function sync(db, a) {
  if (!a || typeof a !== "object") return error("Invalid request");
  const now = Date.now(),
    create = !a.code,
    code = create ? crypto.randomUUID().slice(0, 6).toUpperCase() : a.code;
  if (!/^[A-F0-9]{6}$/.test(code)) return error("Check your room code");
  if (create) {
    if (!["cup", "secret", "classic", "crew","shift"].includes(a.mode))
      return error("Choose a mode");
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS rides(code TEXT PRIMARY KEY, data TEXT, rev INTEGER, expires INTEGER)",
      )
      .run();
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS positions(run TEXT,rider INTEGER,heat INTEGER,ack INTEGER,car TEXT,expires INTEGER,PRIMARY KEY(run,rider))",
      )
      .run();
    await db.prepare("DELETE FROM positions WHERE expires < ?").bind(now).run();
    await db.prepare("DELETE FROM rides WHERE expires < ?").bind(now).run();
  }
  for (let i = 0; i < 18; i++) {
    let row = create
      ? null
      : await db.prepare("SELECT * FROM rides WHERE code=?").bind(code).first();
    if (!create && (!row || row.expires < now))
      return error("Room unavailable");
    let r = create
      ? {
          code,
          ps: [],
          seq: 0,
          round: 0,
          phase: "lobby",
          mode: a.mode,
          base:
            Number.isInteger(a.city) && a.city >= 0 && a.city < 6 ? a.city : 0,
          time: now,
        }
      : parse(row.data);
    let x = r.ps.find((p) => p.key === a.key),
      join = !x;
    let elapsed = Math.max(0, Math.floor((now - r.time) / 50));
    const original = r.phase,
      priorRound = r.round;
    if (!join && original === "race" && r.mode !== "secret" && r.mode!=="shift" && r.run) {
      // Fast-forward the fixed room clock to one tick before the deadline.
      const end = limit(r.city, r.mode) * 20 + 25;
      const heat = r.groups[x.g]?.ps.includes(x) ? x.g : 0;
      const closing = r.tick + elapsed >= end;
      await loadProgress(db, r, closing ? undefined : heat);
      if (!closing) {
        r.tick += elapsed;
        const ack = x.car?.ack;
        if (a.cmd === "drive") {
          act(r, x, a);
          if (x.car?.ack > ack) await snapshot(db, r, x, now);
        }
        const done = (g) =>
          r.mode === "crew" ? g.crew === 63 : g.ps.every((p) => p.car.done);
        if (r.groups.length > 1 && done(r.groups[heat]))
          await loadProgress(db, r);
        if (!r.groups.every(done))
          return Response.json({
            state: view(r, x),
            id: x.id,
            key: x.key,
            code,
          });
        tick(r);
        r.time += elapsed * 50;
        elapsed = 0;
      } else {
        elapsed -= end - 1 - r.tick;
        r.time += (end - 1 - r.tick) * 50;
        r.tick = end - 1;
      }
    }
    if(r.mode==="shift" && r.phase!=="lobby"){
      // Never generate a backlog of empty jobs when a whole room goes quiet.
      for (const p of r.ps)if(p!==x && now-p.seen>32000)p.s=false;
      if(x)x.s=true;
      for(let j=0; j<Math.min(650,elapsed);j++)tick(r);
      r.time+=elapsed*50;
    } else if (r.phase === "race" || r.phase === "break") {
      for (
        let j = 0;
        j < Math.min(20000, elapsed) && r.phase !== "results";
        j++
      )
        tick(r);
      r.time += elapsed * 50;
    } else r.time = now;
    if (r.phase === "lobby") {
      r.ps = r.ps.filter((p) => p === x || now - p.seen < 45000);
      if (!r.ps.includes(r.host)) r.host = r.ps[0];
    }
    if (join) {
      if ((r.phase !== "lobby" && r.mode!=="shift") || a.key)
        return error("Room closed or session expired");
      if(r.mode==="shift"&&r.ps.length>=8)r.ps=r.ps.filter(p=>p.s||now-p.seen<32000);
      if (r.ps.length >= (r.mode === "cup" ? 100 : 8))
        return error("Room full");
      let name = String(a.name || "")
        .replace(/[^\p{L}\p{M}\d _-]/gu, "")
        .trim()
        .slice(0, 14);
      if (
        !name ||
        r.ps.some((y) => y.name.toLowerCase() === name.toLowerCase())
      )
        return error("Choose another nickname");
      x = {
        name,
        id: ++r.seq,
        paint:
          Number.isInteger(a.paint) && a.paint >= 0 && a.paint < 8
            ? a.paint
            : undefined,
        key: crypto.randomUUID(),
        s: true,
        seen: now,
      };
      r.ps.push(x);
      r.host ??= x;
    }
    let msg;
    let write =
      join ||
      a.cmd ||
      r.round !== priorRound ||
      original !== r.phase ||
      elapsed > 30 ||
      now - x.seen > 15000;
    if (
      original === "race" &&
      r.phase === "race" &&
      r.mode === "secret" &&
      !a.cmd &&
      elapsed < 30
    )
      write = false;
    if (a.cmd==="leave" && r.mode==="shift" && r.phase!=="lobby"){
      x.s=false;
      if(r.host===x)r.host=r.ps.find(q=>q.s);
    }else if (a.cmd === "leave" && (r.phase === "lobby" || r.phase === "results")) {
      r.ps = r.ps.filter((p) => p !== x);
      if (x === r.host) r.host = r.ps[0];
    } else if (a.cmd) act(r, x, a, (e) => (msg = e));
    if (msg) return error(msg);
    if (r.phase === "race" && r.round !== priorRound)
      r.run = crypto.randomUUID();
    if (r.phase === "lobby" && a.cmd === "again")
      for (const p of r.ps) p.seen = now;
    if (write) {
      x.seen = now;
      let data = stringify(r);
      let result = create
        ? await db
            .prepare("INSERT OR IGNORE INTO rides VALUES(?,?,1,?)")
            .bind(code, data, now + 3600000)
            .run()
        : await db
            .prepare(
              "UPDATE rides SET data=?,rev=rev+1,expires=? WHERE code=? AND rev=?",
            )
            .bind(data, now + 3600000, code, row.rev)
            .run();
      if (!result.meta.changes) continue;
    }
    return Response.json({ state: view(r, x), id: x.id, key: x.key, code });
  }
  return error("Room busy, try again");
}
export default {
  async fetch(req, env) {
    let u = new URL(req.url),
      p = u.pathname;
    if (p === "/relay" && req.method === "POST") {
      if (req.headers.get("content-type") !== "application/json")
        return error("Invalid request");
      try {
        return await sync(env.DB, await req.json());
      } catch {
        return error("Connection issue. Try again.");
      }
    }
    if (/^\/qr\/[A-F0-9]{6}$/.test(p))
      return qr(u.origin + "/shift?room=" + p.slice(4));
    if (Object.hasOwn(assets, p)) {
      const ext = p.split(".").pop();
      const mime = {
        webp: "image/webp",
        woff2: "font/woff2",
        svg: "image/svg+xml",
        css: "text/css;charset=utf-8",
        js: "text/javascript;charset=utf-8",
      };
      const binary = ext === "webp" || ext === "woff2";
      const body = binary
        ? Uint8Array.from(atob(assets[p]), (c) => c.charCodeAt(0))
        : assets[p];
      return new Response(body, {
        headers: {
          "Content-Type": mime[ext] || "text/html;charset=utf-8",
          "Cache-Control": binary ? "public,max-age=3600" : "no-store",
        },
      });
    }
    return new Response("Missing", { status: 404 });
  },
};
