import {
  fresh,
  step,
  mapFor,
  validCity,
  goal,
  limit,
  dist,
} from "./public/rules.js";

import {startShift,shiftAction,tickShift,viewShift} from "./public/shift.js";
function start(r, list) {
  r.round++;
  r.phase = "race";
  r.tick = -70;
  r.city = (validCity(r.base) + r.round - 1) % 6;
  r.groups = Array.from({ length: Math.ceil(list.length / 8) }, () => ({
    ps: [],
    events: [],
    log: [],
    crew: 0,
  }));
  list.forEach((p, i) => {
    p.g = i % r.groups.length;
    let g = r.groups[p.g];
    p.car = {
      ...fresh(r.city, g.ps.length),
      paint: p.paint,
      name: p.name,
      id: p.id,
      c: g.ps.length,
    };
    g.ps.push(p);
  });
  if (r.mode === "secret")
    for (const g of r.groups) {
      g.spy = g.ps[Math.floor(Math.random() * g.ps.length)];
      g.uses = 3;
      g.next = 5;
    }
}
function rank(r, g) {
  const delta = (c) => {
    const o = goal(c, r.tick / 20, r.mode);
    return o ? dist(c, o) : 0;
  };
  return g.ps
    .map((p) => p.car)
    .sort(
      (a, b) =>
        (a.done || 999) - (b.done || 999) ||
        b.n - a.n ||
        delta(a) - delta(b) ||
        a.id - b.id,
    );
}
function finish(r) {
  const final = r.groups.length === 1;
  r.phase = final ? "results" : "break";
  r.pause = 200;
  r.next = [];
  for (const g of r.groups) {
    const order = rank(r, g);
    if (!final)
      for (const c of order.slice(0, Math.ceil(order.length / 2)))
        r.next.push(g.ps.find((p) => p.id === c.id));
    if (g.spy)
      g.win =
        g.spy.car.done &&
        order.filter((c) => c !== g.spy.car && c.done).length <
          (order.length - 1) / 2
          ? "Saboteur"
          : "Racers";
  }
}
export function act(r, p, a, err = () => {}) {
  if (a.cmd === "start" && p === r.host && r.phase === "lobby") {
    const list = r.ps.filter((x) => x.s);
    if (list.length < (r.mode === "secret" ? 4 : 2))
      return err("Waiting for more riders");
    r.ps = list;
    if(r.mode==="shift") startShift(r);else start(r, list);
    return;
  }
  if (a.cmd === "again" && p === r.host && r.phase === "results") {
    r.phase = "lobby";
    r.round = 0;
    r.ps = r.ps.filter((x) => x.s);
    r.city = r.base;
    return;
  }
  if(r.mode==="shift"){
    if(a.cmd!=="drive")return shiftAction(r,p,a);
    if(p.pass||!p.s||!r.groups?.[0]?.ps.includes(p))return;
  }
  if (r.phase !== "race" || r.tick < 1 || a.round !== r.round) return;
  const g = r.groups[p.g],
    c = p.car,
    t = r.tick / 20;
  if (!g?.ps.includes(p) || c.done) return;
  if (a.cmd === "drive") {
    // Re-sent frames are idempotent. A slow phone can catch up, never simulate ahead.
    if (
      !Array.isArray(a.inputs) ||
      a.inputs.length > 80 ||
      !Number.isInteger(a.first) ||
      a.first < 1
    )
      return;
    if (a.inputs.some((v) => !Number.isInteger(v) || v < 0 || v > (r.mode==="shift"?4194303:2097151)))
      return;
    if (
      r.mode === "crew" &&
      Number.isInteger(a.pin) &&
      a.pin >= -1 &&
      a.pin < 6
    )
      c.pin = a.pin;
    c.ack = Math.max(c.ack, r.tick - 80);
    for (let i = 0; i < a.inputs.length; i++) {
      const n = i + a.first;
      if (n <= c.ack) continue;
      if (
        n > r.tick ||
        n !== c.ack + 1 ||
        n > limit(r.city, r.mode,r.variant) * 20 ||
        c.done
      )
        break;
      step(c, n / 20, a.inputs[i], r.mode, g.events);
      c.ack = n;
      if (r.mode === "crew") g.crew |= c.mask;
    }
  }
  if (
    a.cmd === "vote" &&
    g.spy &&
    p !== g.spy &&
    g.ps.some((x) => x.id === a.id && x !== p)
  ) {
    c.vote = a.id;
    if (
      g.log.length &&
      g.ps.filter((x) => x.car.vote === g.spy.id).length >=
        Math.ceil((g.ps.length - 1) * 0.6)
    )
      g.exposed = true;
  }
  if (
    a.cmd === "trap" &&
    g.spy === p &&
    !g.exposed &&
    g.uses &&
    t >= g.next &&
    [0, 1, 2].includes(a.site)
  ) {
    const m = mapFor(r.city),
      site = m.spots[a.site];
    const from = m.spots.slice().sort((a, b) => dist(a, c) - dist(b, c))[0];
    g.uses--;
    g.next = t + 15;
    g.events.push({
      x: site.x,
      z: site.z,
      at: t,
      until: t + 18,
      radius: 16,
      owner: p.id,
    });
    g.log.push(site.name + " jammed from near " + from.name);
  }
}
export function tick(r) {
  if(r.mode==="shift")return tickShift(r);
  if (r.phase === "break" && !--r.pause) start(r, r.next);
  if (r.phase === "race" && ++r.tick >= 1) {
    const complete = r.groups.every((g) =>
      r.mode === "crew" ? g.crew === 63 : g.ps.every((p) => p.car.done),
    );
    if (complete || r.tick >= limit(r.city, r.mode,r.variant) * 20 + 25) finish(r);
  }
}
export function view(r, x) {
  const v = {
    code: r.code,
    mode: r.mode,
    phase: r.phase,
    host: x === r.host,
    round: r.round,
    city: validCity(r.city ?? r.base),
  };
  if (r.phase === "lobby")
    return { ...v, names: r.ps.filter((y) => y.s).map((y) => y.name) };
  if(r.mode==="shift")return viewShift(r,x,v);
  let g = r.groups[x.g];
  if (!g?.ps.includes(x)) g = r.groups[0];
  const spy = g.spy === x;
  return {
    ...v,
    t: r.tick / 20,
    cars: rank(r, g).map(({ vote, ...c }) => c),
    events: g.events.map(({ owner, ...e }) => e),
    crew: g.crew,
    watch: !g.ps.includes(x),
    heat: r.groups.indexOf(g) + 1,
    total: r.groups.length,
    spy,
    uses: spy ? g.uses : 0,
    next: spy ? g.next : 0,
    clue: g.log.at(-1),
    log: g.log,
    who: g.exposed || r.phase === "results" ? g.spy?.name : null,
    win: g.win,
    qualified: r.phase === "break" && r.next.includes(x),
    pause: r.pause / 20,
  };
}
