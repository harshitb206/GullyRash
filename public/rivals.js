import {
  fresh,
  goal,
  route,
  dist,
  angle,
  dir,
  clamp,
  bits,
  encode,
  mapFor,
} from "./rules.js";
// Local opponents navigate the same road graph. The only output is an input
// mask, so they still have to turn, recharge and clear the same barriers.
export function rivals(i, paint) {
  return ["Simran", "Kabir", "Neel"].map((name, k) => ({
    ...fresh(i, k + 1),
    id: k + 2,
    c: k + 1,
    name,
    paint: (paint + 2 + k * 2) % 8,
  }));
}
export function pilot(c, t) {
  const o = goal(c, t, "quick"),
    path = route(c, o);
  const toward = path.find((q) => dist(c, q) > 9) || o;
  const error = angle(dir(c, toward) - c.a),
    d = dist(c, toward);
  let flags = 0;
  const tempo = [21.5, 17.5, 14][c.c - 1];
  if (
    c.c !== 3 &&
    mapFor(c.city).hazards.some(
      (b) => dist(b, c) < 10 && Math.abs(angle(dir(c, b) - c.a)) < 0.42,
    )
  )
    flags |= bits.jump;
  if (c.c === 1 && d > 102 && c.nos > 40 && Math.abs(error) < 0.08)
    flags |= bits.nitro;
  let cruise = Math.min(tempo, Math.max(6, d * 0.51));
  if (Math.abs(error) > 0.49) cruise = 0;
  const gas = c.v - cruise > 4 ? -0.6 : cruise / 26;
  return encode(clamp(error * 2.2, -1, 1), gas, flags);
}
export function order(list, t) {
  const distToGoal = (c) => {
    const next = goal(c, t, "quick");
    return next ? dist(c, next) : 0;
  };
  return list
    .slice()
    .sort(
      (a, b) =>
        (a.done || 999) - (b.done || 999) ||
        b.n - a.n ||
        distToGoal(a) - distToGoal(b) ||
        a.id - b.id,
    );
}
