import { test } from "node:test";
import assert from "node:assert/strict";
import { act, tick, view } from "./engine.js";
import {
  cities,
  mapFor,
  goal,
  plans,
  route,
  step,
  encode,
  clamp,
  dir,
  dist,
  bits,
  fresh,
  angle,
  inside,
  limit,
} from "./public/rules.js";
const room = (n, mode, base = 0) => {
  let ps = Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    paint: 5,
    name: "r" + i,
    s: true,
  }));
  let r = { ps, host: ps[0], mode, round: 0, phase: "lobby", base };
  act(r, ps[1], { cmd: "start" }, assert.fail);
  assert.equal(r.phase, "lobby");
  act(r, r.host, { cmd: "start" }, assert.fail);
  return r;
};
const ticks = (r, n) => {
  for (let i = 0; i < n; i++) tick(r);
};
function pilot(c, t, mode) {
  const o = goal(c, t, mode),
    path = route(c, o);
  const toward = path.find((q) => dist(c, q) > 9) || o,
    gap = dist(c, o);
  const error = angle(dir(c, toward) - c.a);
  let flags = 0;
  if (o.type === "jump" && gap < 16) flags |= bits.jump;
  if (o.type === "foot" && gap < 20 && !c.foot) flags |= bits.switch;
  if (o.type === "scan" && gap < 14) flags |= bits.use;
  let cruise = c.foot ? 7 : Math.min(22, Math.max(6, dist(c, toward) * 0.54));
  if (o.type === "scan" && gap < 12) cruise = 0;
  if (Math.abs(error) > 0.5) cruise = 0;
  const gas = c.v - cruise > 4 ? -0.6 : cruise / (c.foot ? 7 : 26);
  return encode(clamp(error * 2.2, -1, 1), gas, flags);
}
for (let [city, info] of cities.entries()) {
  test(info.name + " has six accessible stops and a completable story", () => {
    const m = mapFor(city);
    assert.equal(m.spots.length, 6);
    for (let p of m.spots) assert(!inside(m, p.x, p.z));
    let c = fresh(city);
    for (let i = 1; i <= limit(city, "story") * 20 && !c.done; i++)
      step(c, i / 20, pilot(c, i / 20, "story"), "story");
    assert.ok(c.done, JSON.stringify({ c, stop: goal(c, 0, "story") }));
    assert.equal(c.n, plans(city, "story").length);
  });
}
test("Independent helmet-relative strafing, braking, reverse and dismount", () => {
  const c = fresh(1),
    origin = c.z;
  for (let i = 0; i < 32; i++) step(c, i / 20, encode(0, 1));
  assert(c.v > 20 && c.z > origin);
  for (let i = 0; i < 30; i++) step(c, 2 + i / 20, encode(0, -1));
  assert(c.v < 0);
  let x = c.x;
  step(c, 4, encode(0, 0, bits.switch, 1));
  assert(c.foot && c.x > x && c.a === 0);
});
test("Every city can be driven by identical authoritative and predicted inputs", () => {
  for (let i = 0; i < 6; i++) {
    let r = room(2, "classic", i),
      p = r.host,
      c = { ...p.car };
    ticks(r, 70);
    for (let n = 1; n <= 2200 && !c.done; n++) {
      tick(r);
      const input = pilot(c, n / 20, "classic");
      step(c, n / 20, input, "classic");
      const a = { cmd: "drive", round: 1, first: n, inputs: [input] };
      act(r, p, a);
      act(r, p, a);
      assert.equal(c.x, p.car.x);
      assert.equal(c.z, p.car.z);
    }
    assert(c.done, JSON.stringify({ i, c }));
    assert.equal(c.done, p.car.done);
  }
});
test("Hidden role, trap and private ballots", () => {
  let r = room(4, "secret");
  ticks(r, 200);
  let g = r.groups[0],
    innocent = g.ps.filter((p) => p !== g.spy);
  assert.equal(g.ps.filter((p) => view(r, p).spy).length, 1);
  act(r, g.spy, { cmd: "trap", site: 0, round: 1 });
  assert.equal(g.uses, 2);
  for (let p of innocent.slice(0, 2)) {
    let before = view(r, p);
    assert.equal(before.who, null);
    assert(!("owner" in before.events[0]));
    assert(!before.cars.some((c) => "vote" in c));
    act(r, p, { cmd: "vote", id: g.spy.id, round: 1 });
  }
  assert.equal(view(r, innocent[0]).who, g.spy.name);
});
test("Tournament seeding, city rotation, eliminated spectator, preserved paint", () => {
  let r = room(19, "cup", 5);
  assert.deepEqual(
    r.groups.map((g) => g.ps.length),
    [7, 6, 6],
  );
  ticks(r, 2300);
  assert.equal(r.phase, "break");
  const out = r.ps.find((p) => !r.next.includes(p));
  ticks(r, 205);
  assert.equal(r.city, 0);
  assert(view(r, out).watch);
  ticks(r, 6000);
  assert.equal(r.round, 3);
  assert.equal(r.phase, "results");
  assert(r.groups[0].ps.every((p) => p.car.paint === 5));
  act(r, r.host, { cmd: "again" });
  act(r, r.host, { cmd: "start" });
  assert.equal(r.city, 5);
});
test("Crew progress joins flags from separate riders", () => {
  let r = room(2, "crew");
  ticks(r, 70);
  for (let k = 0; k < 6; k++) {
    tick(r);
    const p = r.ps[k % 2],
      b = mapFor(0).spots[k];
    Object.assign(p.car, { x: b.x, z: b.z, ack: r.tick - 1 });
    act(r, p, { cmd: "drive", round: 1, first: r.tick, inputs: [encode()] });
  }
  tick(r);
  assert.equal(view(r, r.host).crew, 63);
  assert.equal(r.phase, "results");
});
test("Malformed or future input cannot move another player or fast forward", () => {
  const r = room(2, "classic"),
    p = r.host;
  ticks(r, 75);
  for (const inputs of [[-10], ["xx"], [999999999], Array(81).fill(0)])
    act(r, p, { cmd: "drive", round: 1, first: 1, inputs });
  assert.equal(p.car.ack, 0);
  act(r, p, {
    cmd: "drive",
    round: 1,
    first: 1,
    inputs: Array(20).fill(encode(0, 1)),
  });
  assert.equal(p.car.ack, 5);
  assert.equal(r.ps[1].car.ack, 0);
});
import { rivals, pilot as auto } from "./public/rivals.js";
test("Local competitors drive all six routes using ordinary controls", () => {
  for (let i = 0; i < 6; i++)
    for (const c of rivals(i, 0)) {
      for (let n = 1; n < 2200 && !c.done; n++)
        step(c, n / 20, auto(c, n / 20), "quick");
      assert(c.done, JSON.stringify({ i, c }));
    }
});
