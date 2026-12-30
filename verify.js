import worker from "./dist/server/index.js";
import { DatabaseSync } from "node:sqlite";
import { encode } from "./public/rules.js";
import assert from "node:assert/strict";
const db = new DatabaseSync(":memory:");
const env = {
  DB: {
    prepare(sql) {
      const s = db.prepare(sql);
      let args = [];
      return {
        bind(...a) {
          args = a;
          return this;
        },
        run() {
          return { meta: s.run(...args) };
        },
        first() {
          return s.get(...args);
        },
        all() {
          return { results: s.all(...args) };
        },
      };
    },
  },
};
const url = "https://game.test";
async function post(body) {
  const res = await worker.fetch(
    new Request(url + "/relay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    env,
  );
  const v = await res.json();
  assert(!v.error, v.error);
  return v;
}
let now = Date.now();
Date.now = () => now;
for (let [mode, n] of [
  ["classic", 2],
  ["secret", 4],
  ["crew", 8],
  ["cup", 100],
]) {
  const host = await post({ name: "Mira", mode, city: 5 });
  const { code, key } = host;
  let clients = [host];
  for (let i = 1; i < n; i++)
    clients.push(await post({ name: "Rider" + i, code }));
  assert.equal(clients.at(-1).state.names.length, n);
  const start = await post({ code, key, cmd: "start" });
  assert.equal(start.state.city, 5);
  assert.equal(start.state.phase, "race");
  now += 4700;
  async function drive(p) {
    const v = await post({
      code,
      key: p.key,
      cmd: "drive",
      round: 1,
      first: 1,
      inputs: Array(20).fill(encode(0, 1)),
    });
    const c = v.state.cars.find((c) => c.id === p.id);
    assert.equal(c.ack, 20);
    assert(c.v > 8);
  }
  if (mode === "secret") {
    for (let p of clients) await drive(p);
  } else await Promise.all(clients.map(drive));
  const sync = await post({ code, key });
  assert(sync.state.cars.every((p) => p.ack === 20));
  if (mode === "cup") {
    assert.equal(sync.state.total, 13);
    now += 111000;
    let q = await post({ code, key });
    assert.equal(q.state.phase, "break");
    now += 11000;
    let v = await post({ code, key });
    assert.equal(v.state.round, 2);
    assert.equal(v.state.city, 0);
    assert(v.state.cars.every((c) => !c.ack));
    now += 840000;
  } else now += 130000;
  let f = await post({ code, key });
  assert.equal(f.state.phase, "results");
  let again = await post({ code, key, cmd: "again" });
  assert.equal(again.state.phase, "lobby");
  assert.equal(again.state.names.length, n);
  if (mode === "classic") {
    await post({ code, key, cmd: "start" });
    now += 4600;
    let v = await post({ code, key });
    assert(v.state.cars.every((c) => c.ack === 0));
    const resp = await worker.fetch(new Request(url + "/qr/" + code), env);
    assert((await resp.text()).includes("<svg"));
  }
  console.log(mode, n, "players · join, drive, results and rematch passed");
}
for (let p of [
  "/",
  "/race",
  "/city",
  "/shift",
  "/night-shift",
  "/hero.webp",
  ...Array.from({ length: 6 }, (_, i) => "/city" + i + ".webp"),
  "/arcade.webp",
  "/fronts.webp",
  "/vista.webp",
  "/dash.webp",
  "/canopy.webp",
  "/tarmac.webp",
  "/auto.webp",
  "/rail.webp",
  "/rain.svg",
  "/title.woff2",
  "/ui.woff2",
  "/shift-2.js",
  "/shift-2.css",
]) {
  const r = await worker.fetch(new Request(url + p), env);
  assert.equal(r.status, 200);
  const b = Buffer.from(await r.arrayBuffer());
  if (p.endsWith("webp")) assert.equal(b.subarray(0, 4).toString(), "RIFF");
  if (p.endsWith("woff2")) assert.equal(b.subarray(0, 4).toString(), "wOF2");
  if (p.endsWith(".js")) assert(b.toString().includes("/relay"));
  if (!p.includes("."))
    assert(
      b.toString().includes("Midnight Relay") &&
        b.toString().includes("shift-2.js"),
    );
}
console.log("QR, packaged art, fonts and client transport verified");
{
  const host = await post({ name:"Ina", mode:"shift", city:5});
  const {code}=host;
  const players=[host];
  for(const name of ["Sim","Anu","Raj"])players.push(await post({code,name}));
  const update=async (x,cmd,extra={})=>(await post({code,key:x.key,cmd,round:1,...extra})).state;
  const start=await update(host,"start");
  assert.equal(start.phase,"briefing");
  const views=await Promise.all(players.map(p=>update(p)));
  assert.equal(views.filter(v=>v.spy).length,1);
  const spy=players[views.findIndex(v=>v.spy)];
  const crew=players.filter(p=>p!==spy);
  for(const p of players)await update(p,"ready");
  now+=7100;
  const v=await update(crew[0],"drive",{inputs:Array(80).fill(encode(0,1)),first:11});
  assert.equal(v.phase,"race");assert(v.cars.find(p=>p.id===crew[0].id).ack>=89);
  assert.equal(v.variant,start.variant);
  const jam=await update(spy,"jam",{site:0});assert.equal(jam.uses,1);
  const late=await post({code,name:"Asha"});assert(late.state.pending&&late.state.watch);
  const reconnect=await update(crew[1]);assert.equal(reconnect.events.length,1);
  assert(!("owner" in reconnect.events[0]));
  for(const p of players)await update(p,"pass");
  const log=await update(crew[0],"signal",{id:0});
  assert.equal(log.phase,"meeting");assert(log.trace.includes(spy.id));
  const forged=await update(spy,"signal",{id:0});assert.equal(forged.signals.length,2);
  for(const p of crew)await update(p,"accuse",{id:spy.id});
  const payday=await update(spy,"accuse",{id:0});
  assert(payday.verdict.caught);assert.equal(payday.verdict.who,log.roster.find(q=>q.id===spy.id).name);
  const offer=payday.offers[0];for(const p of players)await update(p,"choose",{index:0});
  const next=await update(late);
  assert.equal(next.round,2);assert.equal(next.phase,"briefing");
  assert.equal(next.players,5);assert.equal(next.variant,offer.variant);
  assert.equal((await update(crew[0])).xp,55+log.stops*15);
  now+=13600;
  assert.equal((await update(crew[0])).phase,"race");
  await update(late,"leave");
  assert.equal((await update(host)).players,4);
  console.log("Night Shift · private briefings, drive, jam, late join, vote, pay, next job and leave verified");
}
