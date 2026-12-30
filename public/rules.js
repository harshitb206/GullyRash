import {district,seconds,script,calls} from "./jobs.js";
// World coordinates are metres. +Z is north and bearings turn clockwise.
// The same fixed-step simulation is used offline, for prediction and on the server.
export const colors = [
  "#ff591b",
  "#21cabc",
  "#aa88ff",
  "#ffd333",
  "#fb70af",
  "#41aaff",
  "#a9df48",
  "#ff922e",
];
export const cities = [
  {
    name: "Delhi",
    sky: 0,
    wall: 0,
    weather: "Monsoon",
    tag: "Old Delhi",
    title: "The lost tape",
    intro:
      "It’s match night. Your office radio team has lost the opening commentary. A chai seller found the only recording. Pick it up and get it to the relay.",
    outro: "The tape survived. Someone has cut the feed at Cyber Hub.",
    spots: [
      "Chandni Chowk",
      "Red Fort",
      "Jama Masjid",
      "Kashmere Gate",
      "Daryaganj",
      "India Gate",
    ],
    seq: [0, 1, 2],
    actions: ["Take the tape", "Cross the market", "Deliver the tape"],
    types: ["ride", "ride", "scan"],
    time: 145,
  },
  {
    name: "Gurgaon",
    sky: 1,
    wall: 1,
    weather: "After rain",
    tag: "Cyber City",
    title: "Signal down",
    intro:
      "Two relay cabinets are offline. Slow down in each ring and scan it to get the broadcast back on air. Then race the signal to the metro.",
    outro: "Both relays are green. Jaipur has the missing match footage.",
    spots: [
      "Cyber Hub",
      "Cyber City",
      "Rapid Metro",
      "MG Road",
      "Golf Course Road",
      "Leisure Valley",
    ],
    seq: [0, 3, 1, 2],
    actions: [
      "Scan relay A",
      "Find the cable",
      "Scan relay B",
      "Reach the metro",
    ],
    types: ["scan", "ride", "scan", "ride"],
    time: 195,
  },
  {
    name: "Jaipur",
    sky: 2,
    wall: 2,
    weather: "Sunset",
    tag: "Pink City",
    title: "One more take",
    intro:
      "The camera crew wants a stunt for the opening shot. Jump inside the gold ring at Hawa Mahal, pick up the film and meet the editor.",
    outro: "The stunt made the cut. A courier in Bengaluru has the sound mix.",
    spots: [
      "Hawa Mahal",
      "Johari Bazaar",
      "Ajmeri Gate",
      "Albert Hall",
      "City Palace",
      "Bapu Bazaar",
    ],
    seq: [0, 1, 4, 3],
    actions: [
      "Jump in the ring",
      "Pick up the film",
      "Cross the palace",
      "Hand over the film",
    ],
    types: ["jump", "ride", "ride", "scan"],
    time: 190,
  },
  {
    name: "Bengaluru",
    sky: 1,
    wall: 6,
    weather: "Drizzle",
    tag: "Bangalore",
    title: "Catch the auto",
    intro:
      "The sound mixer left the drive in a moving auto. Catch up to the marked auto on its loop. Take the drive to Church Street, then cover the last stretch on foot.",
    outro:
      "The crowd track is back. Three rooftop mics in Chandigarh still need a signal check.",
    spots: [
      "MG Road",
      "Church Street",
      "Cubbon Park",
      "Brigade Road",
      "Vidhana Soudha",
      "Indiranagar",
    ],
    seq: [0, 1, 2],
    types: ["chase", "ride", "foot"],
    actions: ["Catch the gold auto", "Take the drive", "Enter on foot"],
    time: 200,
  },
  {
    name: "Chandigarh",
    sky: 3,
    wall: 3,
    weather: "Dusk",
    tag: "Tricity",
    title: "City soundcheck",
    intro:
      "Record three slices of the city for the stadium intro. Start at the plaza, sprint through the garden gate, then hold still and record the lake.",
    outro:
      "The city sounds are mixed. Mohali is waiting for you at the floodlights.",
    spots: [
      "Sector 17",
      "Rock Garden",
      "Sukhna Lake",
      "Rose Garden",
      "Sector 22",
      "Capitol Complex",
    ],
    seq: [0, 1, 2],
    types: ["scan", "foot", "scan"],
    actions: ["Record the plaza", "Enter on foot", "Record the lake"],
    time: 170,
  },
  {
    name: "Mohali",
    sky: 3,
    wall: 8,
    weather: "Match night",
    tag: "Tricity",
    title: "First ball",
    intro:
      "It’s the last over before the broadcast. Pick up the master in 3B2, jump the fan gate at CP67, get your media pass and carry the feed into the stadium on foot.",
    outro:
      "You’re live! The first ball flies into the stands. Six cities and one team brought the office final to air.",
    spots: [
      "Phase 3B2",
      "CP67",
      "PCA Stadium",
      "Airport Road",
      "Phase 7",
      "QuarkCity",
    ],
    seq: [0, 1, 4, 2],
    actions: [
      "Get the master",
      "Jump the fan gate",
      "Scan your pass",
      "Run into the stadium",
    ],
    types: ["ride", "jump", "scan", "foot"],
    time: 210,
  },
];
export const validCity = (i) => (Number.isInteger(i) && cities[i] ? i : 0);
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const dir = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const nearest = (arr, val) =>
  arr.reduce(
    (i, v, j) => (Math.abs(v - val) < Math.abs(arr[i] - val) ? j : i),
    0,
  );
const maps = [];
const layout = [
  [
    [4, 4],
    [6, 4],
    [6, 6],
    [2, 6],
    [1, 3],
    [5, 1],
  ],
  [
    [4, 4],
    [6, 6],
    [3, 6],
    [6, 3],
    [1, 2],
    [2, 5],
  ],
  [
    [4, 4],
    [2, 4],
    [6, 1],
    [5, 6],
    [2, 6],
    [7, 4],
  ],
  [
    [4, 4],
    [6, 5],
    [3, 5],
    [1, 3],
    [3, 7],
    [7, 2],
  ],
  [
    [4, 4],
    [4, 6],
    [7, 6],
    [2, 5],
    [1, 2],
    [6, 3],
  ],
  [
    [4, 4],
    [6, 4],
    [3, 6],
    [7, 1],
    [6, 6],
    [1, 3],
  ],
];
const variants=new Map();
export function mapFor(city = 0, variant=0) {
  const i = validCity(city);
  if (!variant && maps[i]) return maps[i];
  const key=variant*10+i;
  if(variant && variants.has(key)) return variants.get(key);
  const design=variant ? district(variant) : null;
  const shape=design?.shape;
  function gap(k,axis){
    const base=shape==="lanes"?66:shape==="boulevards"?92:74;
    return base+Math.floor(design.rand()*(shape==="boulevards"?23:41))+(shape==="arcades" && ((k+axis)%2===1)?6:0);
  }
  const cityInfo = cities[i],
    xs = [0],
    zs = [0];
  const nx=design?.nx||8, nz=design?.nz||8;
  // Keep the far curb inside the terrain texture, including on long corridors.
  for (let k = 0; k < nx; k++)
    xs.push(xs[k] + (variant ? Math.min(35+gap(k,0),Math.floor(1880/nx)) : i === 4 ? 100 : 80 + ((k * 13 + i * 3) % 5) * 9));
  for (let k = 0; k < nz; k++)
    zs.push(zs[k] + (variant ? Math.min(35+gap(k,1),Math.floor(1880/nz)) : i === 4 ? 100 : 82 + ((k * 7 + i * 11) % 5) * 8));
  const spots = (design?.stops || layout[i]).map(([u, v], q) => ({
    x: xs[u],
    z: zs[v],
    name: cityInfo.spots[design?.labels[q]??q],landmark:design?.labels[q]??q,
    u,
    v,
    q,
  }));
  const blocks = [],
    parks = [],
    props = [],
    lamps = [],
    hazards = [],
    pads = [];
  const height = zs[nz],
    width = xs[nx];
  const map = {
    cuts:[], variant, weather: design?.weather, shape,
    cars:design?.weather===2?36:design?.weather===5?9:18,
    spawn:design && {x:xs[design.start[0]],z:zs[design.start[1]],a:design.heading*Math.PI/2,dx:design.dx,dz:design.dz},
    i,
    xs,
    zs,
    spots,
    blocks,
    parks,
    props,
    lamps,
    hazards,
    pads,
    width,
    height,
  };
  let seed = (variant ^ (i * 12 + 72))>>>0;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let u = 0; u < nx; u++)
    for (let v = 0; v < nz; v++) {
      let l = xs[u],
        b = zs[v],
        r = xs[u + 1],
        t = zs[v + 1],
        d = (shape==="lanes"?10:shape==="boulevards"?19:i === 0 || i === 2 ? 12 : 15) + rand() * 3;
      const s = spots.find((s) => s.u === u && s.v === v);
      const base = cityInfo.wall,
        tower = i === 1 || i === 3;
      let row = s && i === 5 && s.landmark === 2 ? 7 : base;
      const upper = i === 2 ? 4 : tower ? 5 : i >= 4 ? 9 : 0;
      const levels =
        row === 7
          ? 0
          : i === 1
            ? 1 + Math.floor(rand() * 6)
            : i === 3
              ? Math.floor(rand() * 4)
              : Math.floor(rand() * 2.5);
      const block = (x, z, X, Z) =>
        blocks.push({
          x,
          z,
          X,
          Z,
          row,
          upper,
          h: row === 7 ? 14 : 8 + 8 * levels,
          shade: 0.78 + rand() * 0.21,
        });
      if (
        (!s && shape==="gardens" && (u===v || u+v===nx-1)) ||
        (!s && rand() < [0.08, 0.14, 0.08, 0.23, 0.22, 0.13][i]) ||
        (s && i === 4 && [1, 2, 3].includes(s.landmark)) ||
        (s && i === 3 && s.landmark === 2)
      ) {
        parks.push({
          x: l + d,
          z: b + d,
          X: r - d,
          Z: t - d,
          water: i === 4 && s?.landmark === 2,
        });
        const diagonal=shape==="gardens" && (u===v || u+v===nx-1) && !parks.at(-1).water;
        if(diagonal){
          const a={x:l,z:u===v?b:t}, e={x:r,z:u===v?t:b};
          map.cuts.push([a,e]);
          pads.push({x:(l+r)/2,z:(b+t)/2,axis:true});
        }
        for (let n = 0; n < 10; n++){
          const x=l + d + rand() * (r - l - 2 * d), z=b + d + rand() * (t - b - 2 * d);
          if(diagonal && Math.abs((x-l)/(r-l) - (u===v?(z-b)/(t-b):(t-z)/(t-b)))<0.15)continue;
          props.push({x,z,kind:"tree",size:6+rand()*6});
        }
      } else if (!s && rand() < (shape==="arcades"?0.86:shape==="lanes"?0.64:0.32)) {
        // Narrow mid-block lanes cut through selected blocks and are walkable and rideable.
        if (rand() < 0.5) {
          if(variant)map.cuts.push([{x:(l+r)/2,z:b},{x:(l+r)/2,z:t}]);
          block(l + d, b + d, (r + l) / 2 - 4, t - d);
          block((r + l) / 2 + 4, b + d, r - d, t - d);
        } else {
          if(variant)map.cuts.push([{x:l,z:(b+t)/2},{x:r,z:(b+t)/2}]);
          block(l + d, b + d, r - d, (b + t) / 2 - 4);
          block(l + d, (b + t) / 2 + 4, r - d, t - d);
        }
      } else block(l + d, b + d, r - d, t - d);
      for (const [x, z] of [
        [l + 10, b + 17],
        [r - 10, t - 17],
        [l + 10, t - 17],
        [r - 10, b + 17],
      ]) {
        props.push({ x, z, kind: "lamp" });
        lamps.push({ x, z });
      }
      for (let n = 0; n < (i >= 3 ? 4 : 1); n++) {
        let x = n % 2 ? l + 12 : r - 12,
          z = b + (t - b) * (0.3 + Math.floor(n / 2) * 0.4);
        props.push({ x, z, kind: "tree", size: 5 + rand() * 5 });
      }
      if (rand() < 0.59)
        props.push({ x: l + 8.5, z: (b + t) / 2, kind: "auto" });
      const axis = rand() < 0.5;
      if (!(variant?(u===Math.min(4,design.start[0]) && v===Math.min(4,design.start[1])):u === 4 && v === 3)) {
        if(design?.weather===4) hazards.push({x:axis?(l+r)/2+6:l+3,z:axis?b-3:(b+t)/2+6,axis:!axis});
        hazards.push({
          x: axis ? l + (rand() - 0.5) * 10 : (l + r) / 2,
          z: axis ? (b + t) / 2 : b + (rand() - 0.5) * 10,
          axis,
        });
      }
      if(design?.weather===0) pads.push({x:axis?l+3:(l+r)/2,z:axis?(b+t)/2:b-3,axis});
      pads.push({
        x: axis ? (l + r) / 2 : l - 3,
        z: axis ? b + 3 : (b + t) / 2,
        axis: !axis,
      });
    }
  for (let s of spots)
    props.push({ ...s, x: s.x + 10, z: s.z + 10, kind: "sign" });
  // Curbs at the outer edge. Distant city silhouettes are visible above them.
  for (const [x, z, X, Z] of [
    [-24, -24, -17, height + 24],
    [width + 17, -24, width + 24, height + 24],
    [-17, -24, width + 17, -17],
    [-17, height + 17, width + 17, height + 24],
  ])
    blocks.push({ x, z, X, Z, row: 10, upper: 10, h: 1.25, shade: 0.94 });
  if(variant){
    if(variants.size>=12)variants.delete(variants.keys().next().value);
    map.job=script(variant).slice(2).map(([type,action],q)=>({...spots[q],type,action}));
    const choices=calls.filter(call=>call[2]!==map.job[1].type);
    const call=choices[Math.floor(design.rand()*choices.length)];
    const length=p=>dist(p,spots[0])+dist(p,spots[2]);
    const alt=length(spots[4])<length(spots[5])?spots[4]:spots[5];
    map.alt={...alt,caption:call[0],story:call[1],type:call[2],action:call[3]};
    variants.set(key,map);
  } else maps[i] = map;
  return map;
}
export const driveModes = ["classic", "secret", "cup", "crew","shift"];
export function stages(city, mode) {
  let cfg = cities[city],
    m = mapFor(city);
  if (mode === "story")
    return cfg.seq.map((k, i) => ({
      ...m.spots[k],
      type: cfg.types[i],
      action: cfg.actions[i],
    }));
  if (mode === "roam" || mode === "crew")
    return m.spots.map((s) => ({
      ...s,
      type: "ride",
      action: mode === "crew" ? "Light the beacon" : "Discover",
    }));
  return [0, 1, 2].map((k, i) => ({
    ...m.spots[k],
    type: "ride",
    action: ["Pick up the case", "Pass the relay", "Deliver the case"][i],
  }));
}
export const limit = (city, mode, variant=0) => mode==="shift" ? seconds(variant) :
  mode === "story"
    ? cities[city].time
    : mode === "roam"
      ? 0
      : mode === "crew"
        ? 125
        : 110;
export function fresh(city = 0, slot = 0, variant=0) {
  const m = mapFor(city,variant);
  const off=[0, -3, 3, -6, 6, -1.5, 1.5, 4.5][slot % 8], back=slot>4?4:0,s=m.spawn;
  return {
    city,
    variant,
    x:s ? s.x+s.dz*off-s.dx*back:m.xs[4]+off,
    z:s ? s.z-s.dx*off-s.dz*back:m.zs[3]-back,
    a:s?.a || 0,
    v: 0,
    slip: 0,
    turn: 0,
    j: 0,
    slow: 0,
    boost: 0,
    nos: 100,
    hits: 0,
    km: 0,
    n: 0,
    mask: 0,
    foot: false,
    ack: 0,
    stamp: 0,
    actCD: 0,
  };
}
export function moving(m, t) {
  const a = m.spots[0],
    w = m.xs[5] - a.x,
    h = m.zs[5] - a.z;
  let f = (Math.max(t, 0) * 6 + 8) % (2 * w + 2 * h);
  if (f < w) return { x: a.x + f, z: a.z, a: Math.PI / 2 };
  if ((f -= w) < h) return { x: a.x + w, z: a.z + f, a: 0 };
  if ((f -= h) < w) return { x: a.x + w - f, z: a.z + h, a: -Math.PI / 2 };
  return { x: a.x, z: a.z + h - (f - w), a: Math.PI };
}
export function goal(c, t, mode, marked = -1, crew = 0) {
  const list = plans(c.city, mode,c.variant);
  if (mode === "roam" || mode === "crew") {
    const left = list.filter((s, j) => !((crew | c.mask) & (1 << j)));
    return (
      left.find((s) => s.q === marked) ||
      left.sort((a, b) => dist(c, a) - dist(c, b))[0] ||
      null
    );
  }
  const s = mode==="shift"&&c.detour&&c.n===1?mapFor(c.city,c.variant).alt:list[c.n];
  return s?.type === "chase" || s?.type==="tail"
    ? { ...s, ...moving(mapFor(c.city,c.variant), t), name: "Moving auto" }
    : s;
}
const cache = {};
export function plans(i, mode,variant=0) {
  if(mode==="shift"&&variant)return mapFor(i,variant).job;
  const k = i + mode;
  return (cache[k] ??= stages(i, mode));
}
export function traffic(m, t, k) {
  const h = k % 2 === 1,
    rev = k % 4 < 2,
    len = (h ? m.width : m.height) + 22;
  let pos = ((k * 141.7 + Math.max(t, 0) * (6 + (k % 6))) % len) - 11;
  if (rev) pos = len - 22 - pos;
  let side =
    (h ? m.zs : m.xs)[(Math.floor(k / 2) + m.i) % (h?m.zs.length:m.xs.length)] +
    (rev ? 1 : -1) * (h ? -4 : 4);
  return {
    x: h ? pos : side,
    z: h ? side : pos,
    a: h ? ((rev ? -1 : 1) * Math.PI) / 2 : rev ? Math.PI : 0,
    kind: "traffic",
    k,
  };
}
export function inside(m, x, z, r = 0) {
  for (const b of m.blocks)
    if (x > b.x - r && x < b.X + r && z > b.z - r && z < b.Z + r) return true;
  return false;
}
export function route(c, o) {
  if (!o) return [c];
  const m = mapFor(c.city,c.variant),
    paths = [];
  const x = m.xs[nearest(m.xs, c.x)],
    z = m.zs[nearest(m.zs, c.z)];
  const ox = m.xs[nearest(m.xs, o.x)],
    oz = m.zs[nearest(m.zs, o.z)];
  function clear(a, b) {
    for (const q of m.blocks)
      if (
        Math.min(a.x, b.x) < q.X + 0.66 &&
        Math.max(a.x, b.x) > q.x - 0.66 &&
        Math.min(a.z, b.z) < q.Z + 0.66 &&
        Math.max(a.z, b.z) > q.z - 0.66
      )
        return false;
    return true;
  }
  for (let turn of [
    { x: c.x, z: o.z },
    { x: o.x, z: c.z },
  ])
    if (clear(c, turn) && clear(turn, o)) paths.push([c, turn, o]);
  for (const via of [
    [
      { x, z: c.z },
      { x, z: oz },
      { x: o.x, z: oz },
    ],
    [
      { x: c.x, z },
      { x: ox, z },
      { x: ox, z: o.z },
    ],
  ]) {
    if (clear(c, via[0])) paths.push([c, ...via, o]);
  }
  // A cross-park path or an alley can make the usual right-angle turn shorter.
  // Only consider nearby entrances and never guide the rider through a building.
  if(m.cuts.length){
    const basic=Math.abs(o.x-c.x)+Math.abs(o.z-c.z);
    for(const ends of m.cuts){
      for(let i=0;i<2;i++){
        const a=ends[i], b=ends[1-i];
        if(Math.abs(a.x-c.x)>153 || Math.abs(a.z-c.z)>153)continue;
        const cost=dist(c,a)+dist(a,b)+Math.abs(o.x-b.x)+Math.abs(o.z-b.z);
        const onCut=dist(c,a)+dist(c,b)<dist(a,b)+1.2 && dist(c,b)<dist(a,b);
        if(cost>=basic-2&&!onCut)continue;
        if(!clear(c,onCut?b:a))continue;
        const mid=onCut?[c,b]:[c,a,b];
        for(const turn of [{x:b.x,z:o.z},{x:o.x,z:b.z}])if(clear(b,turn)&&clear(turn,o))paths.push([...mid,turn,o]);
      }
    }
  }
  if (!paths.length) return [c, o];
  const cost = (p) =>
    p.reduce((sum, v, i) => (i ? sum + dist(v, p[i - 1]) : 0), 0) +
    Math.abs(angle(dir(c, p.find((v) => dist(c, v) > 6) || o) - c.a)) * 12;
  return paths
    .sort((a, b) => cost(a) - cost(b))[0]
    .filter(
      (v, i, p) =>
        !i || i === p.length - 1 || (dist(c, v) > 4 && dist(o, v) > 3),
    );
}
// Quantised input is a 22-bit mask. Axis precision is 1/15. The server
// validates time and inputs, never accepting position, score or timers.
export const bits = {
  jump: 1024,
  nitro: 2048,
  drift: 4096,
  switch: 8192,
  use: 16384,
  reset: 32768,
  detour:2097152,
};
export function encode(steer = 0, gas = 0, keys = 0, side = 0) {
  return (
    (Math.round(clamp(steer, -1, 1) * 15) + 15) |
    ((Math.round(clamp(gas, -1, 1) * 15) + 15) << 5) |
    keys |
    ((Math.round(clamp(side, -1, 1) * 15) + 15) << 16)
  );
}
const dt = 0.05;
export function step(p, t, input, mode = "classic", events = []) {
  if (p.done) return;
  const m = mapFor(p.city,p.variant);
  for (const k of ["j", "slow", "boost", "actCD", "stamp"])
    if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
  const steer = clamp(((input & 31) - 15) / 15, -1, 1),
    gas = clamp((((input >> 5) & 31) - 15) / 15, -1, 1);
  if(mode==="shift" && p.n===1 && (input & bits.detour)){
    p.detour=!p.detour; p.meter=0;
  }
  if (input & bits.reset && !p.actCD) {
    const X = m.xs[nearest(m.xs, p.x)],
      Z = m.zs[nearest(m.zs, p.z)];
    if (Math.abs(X - p.x) < Math.abs(Z - p.z)) p.x = X;
    else p.z = Z;
    const o = goal(p, t, mode);
    p.a = o ? dir(p, o) : 0;
    p.v = p.turn = p.slip = 0;
    p.slow = 0.65;
    p.actCD = 1.5;
    p.hits++;
    return;
  }
  if (input & bits.switch && !p.actCD && !p.j) {
    p.foot = !p.foot;
    p.actCD = 0.55;
    p.boost = 0;
    p.v = clamp(p.v, -2, 5);
  }
  if (input & bits.jump && !p.j) {p.j = 0.82;if(p.variant)p.jumps=(p.jumps||0)+1;}
  const drift = input & bits.drift && Math.abs(p.v) > 3 && !p.foot;
  let power = !!(input & bits.nitro) && p.nos > 1.8 && gas >= 0 && p.slow === 0;
  if (power) p.nos -= 1.8;
  else p.nos = Math.min(100, p.nos + (drift ? 0.72 : 0.25)*(m.weather===3?2:1));
  const sprint = power || p.boost > 0;
  const top = p.foot ? (sprint ? 12 : 7) : sprint ? 39 : 26;
  const arrival =
    (mode === "story" || mode==="shift") &&
    gas < 0 &&
    ["scan","hold"].includes(goal(p, t, mode)?.type) &&
    dist(goal(p, t, mode), p) < 14 &&
    p.v > -0.5;
  const target = arrival
    ? 0
    : p.slow
      ? gas * 4
      : power
        ? top
        : gas > 0
          ? gas * top
          : gas * (p.foot ? 5 : 9);
  const accel = p.foot
    ? 36
    : (gas < 0 && p.v > 0) || p.slow
      ? 38
      : power
        ? 27
        : gas
          ? 15
          : 10;
  p.v += clamp(target - p.v, -accel * dt, accel * dt);
  if (drift) p.v *= 0.977;
  p.turn += (steer - p.turn) * (p.foot ? 0.6 : 0.36);
  const rotate =
    p.turn * dt * (p.foot ? 3.4 : drift ? 3.65 : 2.68 - 0.037 * Math.abs(p.v));
  p.a = angle(p.a + rotate);
  p.slip = p.slip * (drift ? 0.85 : m.weather===1 ? 0.74 : 0.55) - rotate * (drift ? 0.94 : 0.45);
  // Steer assist gently squares off near-cardinal turns when released.
  if (!steer && Math.abs(p.turn) < 0.08 && Math.abs(p.v) > 2) {
    const delta = angle((Math.round(p.a / (Math.PI / 2)) * Math.PI) / 2 - p.a);
    if (Math.abs(delta) < 0.19) p.a = angle(p.a + delta * 0.32);
  }
  let x = p.x + Math.sin(p.a + p.slip) * p.v * dt,
    z = p.z + Math.cos(p.a + p.slip) * p.v * dt;
  if (p.foot) {
    const side = clamp((((input >> 16) & 31) - 15) / 15, -1, 1) * 5 * dt;
    x += side * Math.cos(p.a);
    z -= side * Math.sin(p.a);
  }
  const r = p.foot ? 0.28 : 0.64,
    oldX = p.x,
    oldZ = p.z;
  if (!inside(m, x, p.z, r)) p.x = x;
  if (!inside(m, p.x, z, r)) p.z = z;
  const moved = Math.hypot(p.x - oldX, p.z - oldZ);
  p.km += moved;
  function hit(amount) {
    if (!p.slow) {
      p.slow = amount;
      p.hits++;
      p.boost = 0;
      p.v *= 0.24;
    }
  }
  if (Math.abs(p.v) > 7 && moved < Math.abs(p.v) * dt * 0.5) hit(0.45);
  for (const q of m.pads)
    if (
      Math.abs(q.x - p.x) < 2.7 &&
      Math.abs(q.z - p.z) < 2.7 &&
      !p.slow &&
      p.v > 0
    ) {
      p.boost = 1.5;if(p.variant)p.pad=true;
      p.v = Math.max(p.v, p.foot ? 11 : 34);
    }
  const airborne = p.j > 0.08 && p.j < 0.78;
  for (const o of events)
    if (
      t >= o.at &&
      o.until >= t &&
      dist(o, p) < o.radius &&
      o.owner !== p.id &&
      p.lastTrap !== o.at
    ) {
      p.lastTrap = o.at;
      if (!airborne) {
        hit(2.4);
        p.nos = 0;
      }
    }
  if (!p.slow && !airborne) {
    for (const o of m.hazards)
      if (
        Math.abs(o.x - p.x) < (o.axis ? 2.7 : 0.8) &&
        Math.abs(o.z - p.z) < (o.axis ? 0.8 : 2.7)
      ) {
        hit(0.82);
        break;
      }
    for (let k = 0; k < m.cars && !p.slow; k++) {
      const q = traffic(m, t, k);
      if (Math.abs(q.x - p.x) < 1.6 && Math.abs(q.z - p.z) < 1.6) hit(0.67);
    }
  }
  if (mode === "roam" || mode === "crew") {
    for (let s of m.spots)
      if (!(p.mask & (1 << s.q)) && dist(s, p) < 13) {
        p.mask |= 1 << s.q;
        p.n++;
        p.stamp = 1.8;
        p.nos = 100;
        p.last = s.q;
      }
    return;
  }
  let o = goal(p, t, mode);
  if (p.variant) {
    p.peak=Math.max(p.peak||0,Math.round(Math.abs(p.v)*3.6));
    if(drift)p.slides=(p.slides||0)+1;
  }
  if(!o)return;
  const d=dist(p,o);
  if(o.type==="tail" || o.type==="hold"){
    const tail=o.type==="tail";
    const inRange=tail?d<23:d<=14 && Math.abs(p.v)<=2;
    p.meter=inRange?(p.meter||0)+1:tail? Math.max(0,(p.meter||0)-1) :0;
    if(p.meter<(tail?60:40))return;
    p.meter=0;
  }else if(d>(o.type==="chase"?10:14))return;
  if((o.type==="speed" && p.v*3.6<60)||
     (o.type==="drift" && (!drift||Math.abs(p.turn)<0.08))||
     (o.type==="boost" && (!sprint||p.foot))||
     (o.type==="sprint" && (!sprint||!p.foot)))return;
  if (
    (o.type === "scan" && (!(input & bits.use) || Math.abs(p.v) > 5)) ||
    (o.type === "foot" && !p.foot) ||
    (o.type === "jump" && p.j <= 0.04)
  )
    return;
  if(p.n===1 && p.detour)p.extra=45;
  p.stamp = 1.45;
  p.n++;
  p.nos = 100;
  if (!goal(p, t, mode)) p.done = t || 0.05;
}
