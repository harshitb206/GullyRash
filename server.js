import express from "express";
import { WebSocketServer } from "ws";
import QR from "qrcode";
import { randomBytes } from "node:crypto";

const app = express(),
  rooms = new Map();
app.use(express.static("public"));
app.get(["/city", "/race","/shift"], (q, r) =>
  r.sendFile("public/index.html", { root: process.cwd() }),
);
app.get("/qr/:id", async (q, r) =>
  r
    .type("png")
    .send(
      await QR.toBuffer(
        (q.headers["x-forwarded-proto"] === "https" ? "https" : q.protocol) +
          "://" +
          q.get("host") +
          "/shift?room=" +
          q.params.id.slice(0, 6),
      ),
    ),
);
const wss = new WebSocketServer({
  server: app.listen(process.env.PORT || 3000, "0.0.0.0"),
  maxPayload: 1024,
});
const send = (s, v) => {
  if (s?.readyState === 1 && s.bufferedAmount < 65536)
    s.send(JSON.stringify(v));
};
import { act, tick, view } from "./engine.js";
wss.on("connection", (s) => {
  let r,
    p,
    actions = 0,
    lastTick = -1;
  s.on("error", () => {});
  s.on("message", (raw) => {
    let a;
    try {
      a = JSON.parse(raw);
    } catch {
      return;
    }
    if (!a || typeof a !== "object") return;
    const err = (error) => send(s, { error });
    if (!p) {
      let code = String(a.code || "").toUpperCase();
      if (!code) {
        if (!["classic", "secret", "cup", "crew","shift"].includes(a.mode))
          return err("Choose a mode");
        do {
          code = randomBytes(3).toString("hex").toUpperCase();
        } while (rooms.has(code));
        rooms.set(code, {
          code,
          mode: a.mode,
          base:
            Number.isInteger(a.city) && a.city >= 0 && a.city < 6 ? a.city : 0,
          phase: "lobby",
          ps: [],
          round: 0,
          seq: 0,
        });
      }
      r = rooms.get(code);
      if (!r) return err("Room unavailable");
      p = r.ps.find((x) => x.key === a.key);
      if (!p) {
        if (r.phase !== "lobby"&&r.mode!=="shift") return err("Race already started");
        if(r.mode==="shift"&&r.ps.length>=8)r.ps=r.ps.filter(x=>x.s|| Date.now()-x.left<32000);
        if (r.ps.length >= (r.mode === "cup" ? 100 : 8))
          return err("Room full");
        let name = String(a.name || "")
          .replace(/[^\p{L}\p{M}\d _-]/gu, "")
          .trim()
          .slice(0, 14);
        if (!name) return err("Enter a nickname");
        if (r.ps.some((x) => x.name.toLowerCase() === name.toLowerCase()))
          return err("Name taken");
        p = {
          id: ++r.seq,
          paint:
            Number.isInteger(a.paint) && a.paint >= 0 && a.paint < 8
              ? a.paint
              : undefined,
          name,
          key: randomBytes(18).toString("hex"),
        };
        r.ps.push(p);
      }
      p.s?.close();
      p.s = s;
      r.host ??= p;
      send(s, { key: p.key, code, id: p.id });
      return;
    }
    if (s !== p.s) return;
    if (lastTick !== r.tick) {
      actions = 0;
      lastTick = r.tick;
    }
    if (++actions <= 6 || r.phase !== "race") act(r, p, a, err);
  });
  s.on("close", () => {
    if (p && s === p.s) {
      p.s = null;
      p.left = Date.now();
      if (r.host === p) r.host = r.ps.find((x) => x.s);
    }
  });
});
setInterval(() => {
  for (let [code, r] of rooms) {
    if (r.phase === "lobby")
      r.ps = r.ps.filter((x) => x.s || Date.now() - x.left < 15000);
    if (
      !r.ps.length ||
      r.ps.every((x) => !x.s && Date.now() - x.left > 90000)
    ) {
      rooms.delete(code);
      continue;
    }
    tick(r);
    for (let x of r.ps) if (x.s) send(x.s, view(r, x));
  }
}, 50);
