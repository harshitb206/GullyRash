// Right handed coordinates in metres. Positive Z faces the chase camera.
// Shared indexed mesh for the rider and motorcycle. Material indices 1 and 2
// are the painted fairing and coloured jacket inserts, tinted per racer.
const vertices = [],
  triangles = [],
  mat = [];
const tau = 2 * Math.PI;
function material(rgb, gloss = 0.15, emission = 0) {
  const index = mat.length;
  mat.push([rgb >> 16, (rgb >> 8) & 255, rgb & 255, gloss, emission]);
  return index;
}
const rubber = material(0x15171a, 0.12),
  paint = material(0xff5622, 0.65),
  stripe = material(0xff5922, 0.25),
  leather = material(0x242833, 0.22),
  cloth = material(0x1a1e23, 0.09),
  shell = material(0x151c24, 0.84),
  metal = material(0x484e53, 0.62),
  chrome = material(0x989b9d, 0.8),
  iron = material(0x1c2126, 0.43),
  red = material(0xff0d08, 0.45, 1),
  amber = material(0xff7011, 0.22, 0.85),
  white = material(0xffe7c4, 0.21, 0.83),
  visor = material(0x112d37, 0.96),
  seam = material(0x353a40, 0.18),
  rim = material(0xed5416, 0.52),
  hot = material(0xffb0a5, 0.1, 1),
  black = material(0x06090d, 0.03);
const add = (a, b) => a.map((v, k) => v + b[k]),
  sub = (a, b) => a.map((v, k) => v - b[k]),
  mul = (a, n) => a.map((x) => x * n);
const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
const cross = ([x, y, z], [a, b, c]) => [
  y * c - z * b,
  z * a - x * c,
  x * b - y * a,
];
function grid(u, v, m, fn) {
  const base = vertices.length;
  for (let j = 0; j <= v; j++)
    for (let i = 0; i <= u; i++) {
      let [p, n] = fn(i / u, j / v);
      vertices.push([...p, ...unit(n), m]);
      if (i && j) {
        let a = base + j * (u + 1) + i;
        triangles.push(a - u - 2, a - u - 1, a, a - u - 2, a, a - 1);
      }
    }
}
function oval(p, size, m, tilt = 0, n = 10) {
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  const rot = ([x, y, z]) => [x, c * y - s * z, s * y + c * z];
  grid(n, Math.ceil(n * 0.65), m, (u, v) => {
    let a = u * tau,
      b = v * Math.PI,
      k = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)];
    return [
      add(p, rot(k.map((a, i) => a * size[i]))),
      rot(k.map((a, i) => a / size[i])),
    ];
  });
}
function pipe(p, q, r, m, r2 = r, N = 8) {
  const axis = unit(sub(q, p)),
    a = unit(cross(axis, Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1])),
    b = cross(a, axis);
  grid(N, 1, m, (u, v) => {
    let dir = add(mul(a, Math.cos(tau * u)), mul(b, Math.sin(tau * u)));
    return [add(v ? q : p, mul(dir, v ? r2 : r)), dir];
  });
}
function panel(p, q, r, s, m) {
  const base = vertices.length,
    n = unit(cross(sub(q, p), sub(r, p)));
  for (let k of [p, q, r, s]) vertices.push([...k, ...n, m]);
  triangles.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
function ring(x, y, z, outer, width, thick, m, n = 28) {
  grid(n, 10, m, (u, v) => {
    const a = u * tau,
      b = v * tau,
      R = outer + thick * Math.cos(b);
    return [
      [x + width * Math.sin(b), y + Math.sin(a) * R, z + Math.cos(a) * R],
      [Math.sin(b), Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b)],
    ];
  });
}
// Rear tyre, machined rim, brake discs and front fork.
for (let z of [0.72, -0.74]) {
  let w = z > 0 ? 0.111 : 0.08;
  ring(0, 0.327, z, 0.252, w, 0.079, rubber, 36);
  ring(0, 0.327, z, 0.201, 0.072, 0.022, metal);
  pipe([-0.145, 0.327, z], [0.145, 0.327, z], 0.045, chrome);
  for (let k of [-1, 1]) {
    ring(k * 0.079, 0.327, z, 0.21, 0.008, 0.009, rim);
    ring(k * 0.069, 0.327, z, 0.143, 0.007, 0.023, chrome, 20);
    for (let i = 0; i < 7; i++) {
      let a = (i * tau) / 7;
      pipe(
        [k * 0.055, 0.327, z],
        [k * 0.067, 0.327 + 0.2 * Math.cos(a), z + 0.2 * Math.sin(a)],
        0.018,
        metal,
        0.009,
        5,
      );
    }
  }
}
for (let i = 0; i < 24; i++) {
  let a = (i * tau) / 24;
  for (let k of [-1, 1])
    pipe(
      [0, 0.327 + 0.331 * Math.sin(a), 0.72 + 0.331 * Math.cos(a)],
      [
        k * 0.078,
        0.327 + 0.303 * Math.sin(a + 0.105),
        0.72 + 0.303 * Math.cos(a + 0.105),
      ],
      0.0032,
      black,
      0.004,
      4,
    );
}
oval([0, 0.52, -0.08], [0.252, 0.225, 0.445], iron);
oval([0, 0.83, -0.27], [0.29, 0.235, 0.36], paint, -0.12);
oval([0, 0.76, -0.61], [0.27, 0.36, 0.21], shell, 0.19);
oval([0, 0.85, 0.19], [0.237, 0.078, 0.425], cloth, 0.15);
oval([0, 0.83, 0.53], [0.226, 0.11, 0.383], shell, 0.16);
oval([0, 0.7, 0.7], [0.146, 0.034, 0.3], iron);
pipe([-0.48, 1.02, -0.52], [0.48, 1.02, -0.52], 0.022, metal);
for (let k of [-1, 1]) {
  const p = (x, y, z) => [x * k, y, z];
  pipe(p(0.134, 0.33, 0.72), p(0.137, 0.45, -0.1), 0.044, iron, 0.071);
  pipe(p(0.124, 0.33, -0.74), p(0.128, 1.03, -0.49), 0.029, chrome);
  pipe(p(0.145, 0.4, 0.65), p(0.159, 0.79, 0.33), 0.039, metal);
  for (let j = 0; j < 7; j++)
    pipe(
      p(0.151, 0.477 + j * 0.037, 0.587 - j * 0.03),
      p(0.151, 0.49 + j * 0.037, 0.575 - j * 0.03),
      0.052,
      rim,
    );
  pipe(p(0.39, 1.016, -0.52), p(0.51, 1.23, -0.57), 0.009, iron);
  oval(p(0.52, 1.23, -0.57), [0.083, 0.048, 0.041], shell);
  oval(p(0.52, 1.23, -0.539), [0.071, 0.037, 0.01], visor);
  panel(
    p(0.05, 0.69, 0.86),
    p(0.24, 0.787, 0.69),
    p(0.29, 0.835, 0.29),
    p(0.17, 0.618, 0.18),
    paint,
  );
  panel(
    p(0.23, 0.81, 0.71),
    p(0.18, 0.92, 0.72),
    p(0.24, 0.89, 0.27),
    p(0.29, 0.835, 0.29),
    shell,
  );
  pipe(p(0.012, 0.811, 0.894), p(0.198, 0.879, 0.79), 0.029, red, 0.021);
  pipe(p(0.012, 0.815, 0.92), p(0.168, 0.876, 0.837), 0.011, hot, 0.008);
  pipe(p(0.115, 0.72, 0.81), p(0.234, 0.731, 0.798), 0.012, iron);
  oval(p(0.226, 0.739, 0.82), [0.044, 0.017, 0.02], amber);
  pipe(p(0.175, 0.28, -0.1), p(0.27, 0.436, 0.67), 0.064, metal, 0.082);
  pipe(p(0.27, 0.436, 0.67), p(0.282, 0.457, 0.753), 0.084, chrome, 0.077);
  oval(p(0.282, 0.458, 0.753), [0.079, 0.079, 0.018], iron);
  oval(p(0.282, 0.461, 0.768), [0.052, 0.052, 0.018], black);
}
pipe([0, 0.73, 0.791], [0, 0.589, 0.98], 0.024, iron);
panel(
  [-0.116, 0.53, 0.999],
  [0.116, 0.53, 0.999],
  [0.116, 0.622, 0.98],
  [-0.116, 0.622, 0.98],
  chrome,
);
pipe([-0.095, 0.61, 0.988], [0.095, 0.61, 0.988], 0.009, white);
// Rider crouched forward, both feet braced against the pegs.
oval([0, 0.972, 0.149], [0.252, 0.172, 0.22], cloth, -0.18);
oval([0, 1.255, -0.045], [0.269, 0.404, 0.193], leather, -0.5, 18);
oval([0, 1.426, -0.126], [0.325, 0.171, 0.184], leather, -0.5, 16);
oval([0, 1.24, 0.105], [0.198, 0.274, 0.054], cloth, -0.46, 14);
pipe([0, 1.045, 0.263], [0, 1.444, 0.059], 0.013, seam);
for (let k of [-1, 1]) {
  const p = (x, y, z) => [k * x, y, z];
  const knee = p(0.282, 0.672, -0.225),
    hip = p(0.144, 0.967, 0.115),
    foot = p(0.259, 0.375, 0.189);
  pipe(hip, knee, 0.122, cloth, 0.096, 12);
  oval(knee, [0.099, 0.117, 0.105], leather);
  pipe(knee, foot, 0.094, leather, 0.061, 12);
  oval(p(0.266, 0.523, -0.025), [0.091, 0.187, 0.086], cloth, -0.86);
  oval(foot, [0.081, 0.105, 0.106], iron);
  oval(p(0.257, 0.338, 0.104), [0.085, 0.065, 0.172], iron);
  oval(p(0.257, 0.302, 0.104), [0.09, 0.022, 0.177], rubber);
  pipe(p(0.209, 0.35, 0.251), p(0.318, 0.35, 0.235), 0.009, chrome);
  pipe(p(0.19, 0.98, 0.234), p(0.224, 1.391, 0.031), 0.012, seam);
  const shoulder = p(0.252, 1.437, -0.125),
    elbow = p(0.395, 1.17, -0.14),
    hand = p(0.407, 1.02, -0.52);
  oval(shoulder, [0.12, 0.125, 0.129], leather);
  pipe(shoulder, elbow, 0.118, leather, 0.083, 14);
  pipe(p(0.261, 1.486, -0.014), p(0.406, 1.175, -0.059), 0.021, stripe, 0.016);
  oval(elbow, [0.087, 0.096, 0.092], shell);
  pipe(elbow, hand, 0.085, leather, 0.056, 12);
  oval(hand, [0.065, 0.068, 0.086], cloth);
  pipe(p(0.029, 1.38, 0.127), p(0.167, 1.41, 0.086), 0.009, stripe);
  pipe(p(0.164, 1.41, 0.086), p(0.285, 1.459, -0.006), 0.011, stripe);
  pipe(p(0.052, 1.415, 0.099), p(0.215, 1.46, 0.007), 0.005, chrome);
}
oval([0, 1.531, -0.199], [0.18, 0.116, 0.181], cloth);
oval([0, 1.69, -0.247], [0.177, 0.197, 0.191], shell, -0.09, 24);
oval([0, 1.67, -0.324], [0.183, 0.094, 0.159], visor, -0.1, 20);
for (let k of [-1, 1]) {
  pipe([0.03 * k, 1.602, -0.074], [0.127 * k, 1.63, -0.109], 0.007, stripe);
  pipe([0.127 * k, 1.63, -0.109], [0.171 * k, 1.709, -0.211], 0.008, stripe);
}
// Piping, protective spine plates and reflective shoulder panels.
for (let k of [-1, 1]) {
  for (let i = 0; i < 4; i++) {
    let y = 1.07 + i * 0.064,
      z = 0.244 - i * 0.031;
    pipe(
      [0.026 * k, y, z],
      [0.136 * k, y + 0.029, z - 0.041],
      0.012,
      iron,
      0.008,
    );
  }
  pipe([k * 0.103, 1.012, 0.283], [k * 0.168, 1.315, 0.132], 0.006, metal);
  pipe([k * 0.257, 1.43, -0.011], [k * 0.358, 1.245, -0.048], 0.009, metal);
  pipe([k * 0.029, 1.533, 0.01], [k * 0.19, 1.495, 0.022], 0.013, stripe);
  for (let i = 0; i < 3; i++)
    pipe(
      [k * 0.02, 1.67 + i * 0.018, -0.055],
      [k * 0.079, 1.67 + i * 0.018, -0.072],
      0.004,
      black,
    );
}
// Fuel tank knee cut-outs, vents and side fairing.
for (let s of [-1, 1]) {
  const p = (x, y, z) => [x * s, y, z];
  panel(
    p(0.24, 0.81, -0.55),
    p(0.315, 0.75, -0.38),
    p(0.287, 0.46, -0.23),
    p(0.21, 0.47, -0.49),
    paint,
  );
  panel(
    p(0.24, 0.81, -0.55),
    p(0.239, 0.91, -0.42),
    p(0.306, 0.844, -0.17),
    p(0.315, 0.75, -0.38),
    shell,
  );
  panel(
    p(0.165, 0.52, -0.54),
    p(0.286, 0.46, -0.23),
    p(0.204, 0.215, -0.01),
    p(0.133, 0.261, -0.42),
    paint,
  );
  panel(
    p(0.134, 0.26, -0.42),
    p(0.204, 0.215, -0.01),
    p(0.168, 0.206, 0.19),
    p(0.13, 0.169, -0.39),
    iron,
  );
  pipe(p(0.316, 0.71, -0.383), p(0.305, 0.68, -0.261), 0.013, black);
  pipe(p(0.315, 0.675, -0.366), p(0.307, 0.646, -0.246), 0.009, black);
  pipe(p(0.243, 0.438, -0.307), p(0.193, 0.46, 0.304), 0.022, chrome);
  pipe(p(0.155, 0.29, 0.29), p(0.302, 0.29, 0.235), 0.02, metal);
  pipe(p(0.225, 0.501, -0.49), p(0.175, 0.431, -0.68), 0.027, metal);
  oval(p(0.124, 0.858, -0.789), [0.101, 0.057, 0.022], white, -0.2);
  pipe(p(0.014, 0.934, -0.799), p(0.214, 0.977, -0.698), 0.016, paint);
  pipe(p(0.088, 1.09, -0.666), p(0.184, 1.025, -0.611), 0.01, metal);
  pipe(p(0.09, 0.634, -0.69), p(0.122, 0.46, -0.746), 0.014, metal);
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 10,
      b = ((j + 1) * Math.PI) / 10;
    pipe(
      p(0.083, 0.327 + 0.369 * Math.sin(a), -0.74 + 0.358 * Math.cos(a)),
      p(0.083, 0.327 + 0.369 * Math.sin(b), -0.74 + 0.358 * Math.cos(b)),
      0.018,
      paint,
      0.018,
      5,
    );
  }
}
oval([0, 0.963, -0.654], [0.228, 0.215, 0.098], visor, 0.25, 14);
oval([0, 0.651, -0.736], [0.128, 0.041, 0.227], shell, -0.05);
pipe([-0.18, 0.739, -0.783], [0.18, 0.739, -0.783], 0.021, chrome);

const bikeMesh = new Float32Array(vertices.flat()),
  bikeIndices = new Uint16Array(triangles);
const count = vertices.length;
const projected = new Float32Array(count * 6);
// A second mesh shares the bike's materials. Limb vertices are tagged by joint
// during construction, then posed from stride phase and jump height.
const bones = [];
vertices.length = triangles.length = 0;
function bind(parent, pivot, kind, side, build) {
  const item = { parent, pivot, kind, side, i: vertices.length };
  build();
  item.end = vertices.length;
  bones.push(item);
  return item;
}
const spine = bind(null, [0, 0.98, 0], "spine", 0, () => {
  oval([0, 1.021, 0], [0.181, 0.126, 0.145], cloth, 0, 14);
  oval([0, 1.258, -0.005], [0.201, 0.307, 0.148], leather, 0, 16);
  oval([0, 1.405, -0.005], [0.248, 0.165, 0.155], leather, 0, 14);
  oval([0, 1.195, 0.106], [0.15, 0.175, 0.058], cloth);
  oval([0, 1.374, 0.134], [0.151, 0.156, 0.038], iron);
  pipe([0, 1.51, 0], [0, 1.68, 0], 0.099, cloth);
  oval([0, 1.714, -0.012], [0.155, 0.174, 0.173], shell, -0.07, 22);
  oval([0, 1.702, -0.077], [0.158, 0.091, 0.142], visor, -0.06, 18);
  pipe([-0.124, 1.085, 0.09], [0.124, 1.085, 0.09], 0.028, iron);
  for (let s of [-1, 1]) {
    pipe([0.145 * s, 1.685, -0.063], [0.087 * s, 1.63, 0.126], 0.009, stripe);
    pipe([0.01 * s, 1.616, 0.138], [0.092 * s, 1.63, 0.126], 0.008, stripe);
    pipe([0.012 * s, 1.44, 0.177], [0.179 * s, 1.49, 0.099], 0.015, stripe);
    pipe([0.012 * s, 1.436, -0.151], [0.16 * s, 1.474, -0.118], 0.012, stripe);
    pipe([0.124 * s, 1.146, 0.127], [0.179 * s, 1.42, 0.11], 0.011, stripe);
    pipe([0.141 * s, 1.128, 0.101], [0.174 * s, 1.365, 0.122], 0.01, metal);
    pipe([0.022 * s, 1.355, -0.153], [0.102 * s, 1.396, -0.157], 0.006, chrome);
    for (let i = 0; i < 4; i++)
      pipe(
        [s * 0.012, 1.259 + i * 0.042, 0.17],
        [s * 0.097, 1.282 + i * 0.042, 0.16],
        0.012,
        metal,
      );
  }
});
for (const s of [-1, 1]) {
  const hip = [s * 0.093, 1.006, 0],
    knee = [s * 0.107, 0.555, 0],
    ankle = [s * 0.113, 0.131, 0];
  let thigh = bind(null, hip, "hip", s, () => {
    pipe(hip, knee, 0.108, cloth, 0.075, 12);
    oval([s * 0.102, 0.846, 0.018], [0.113, 0.223, 0.114], leather);
    oval(knee, [0.08, 0.092, 0.088], shell);
    pipe([s * 0.189, 0.899, 0.054], [s * 0.175, 0.715, 0.052], 0.011, metal);
  });
  bind(thigh, knee, "knee", s, () => {
    pipe(knee, ankle, 0.079, cloth, 0.048, 12);
    oval([s * 0.108, 0.391, 0.024], [0.078, 0.14, 0.071], leather);
    oval(ankle, [0.072, 0.111, 0.092], iron);
    oval([s * 0.113, 0.077, -0.064], [0.08, 0.065, 0.152], cloth, 0.08);
    oval([s * 0.113, 0.044, -0.058], [0.082, 0.038, 0.159], rubber);
    pipe([s * 0.064, 0.103, 0.05], [s * 0.162, 0.103, 0.05], 0.018, stripe);
    pipe([s * 0.187, 0.083, 0.006], [s * 0.183, 0.07, -0.144], 0.013, chrome);
  });
  const shoulder = [s * 0.223, 1.427, 0.006],
    elbow = [s * 0.299, 1.153, 0.025],
    fist = [s * 0.27, 0.871, 0.016];
  const arm = bind(spine, shoulder, "shoulder", s, () => {
    oval(shoulder, [0.096, 0.105, 0.102], leather);
    pipe(shoulder, elbow, 0.089, leather, 0.063, 12);
    oval(elbow, [0.069, 0.074, 0.066], shell);
    pipe([s * 0.212, 1.49, 0.066], [s * 0.297, 1.292, 0.093], 0.018, stripe);
    pipe([s * 0.253, 1.39, 0.093], [s * 0.299, 1.191, 0.088], 0.009, metal);
  });
  bind(arm, elbow, "elbow", s, () => {
    pipe(elbow, fist, 0.065, cloth, 0.043, 10);
    oval([s * 0.29, 1.028, 0.025], [0.068, 0.104, 0.072], leather);
    oval(fist, [0.064, 0.089, 0.068], iron);
    pipe([s * 0.275, 0.948, 0.016], [s * 0.274, 0.925, 0.016], 0.055, stripe);
  });
}
const bindPose = new Float32Array(vertices.flat()),
  runMesh = bindPose.slice(),
  runIndices = new Uint16Array(triangles);
const runProjected = new Float32Array(vertices.length * 6);
function poseRunner({ phase, v, j }) {
  const run = Math.min(1, Math.abs(v) / 4),
    air = Math.sin((j * Math.PI) / 0.82);
  for (const b of bones) {
    const {
        parent: p,
        pivot: [x, y, z],
        side,
      } = b,
      wave = phase + (side < 0 ? Math.PI : 0);
    const swing = Math.sin(wave) * run;
    let turn = 0;
    switch (b.kind) {
      case "spine":
        turn = -0.025 - run * 0.216;
        break;
      case "hip":
        turn = run * 0.19 + swing * 0.72 + side * 0.48 * air;
        break;
      case "knee":
        turn =
          -0.08 -
          run * (0.36 + 0.84 * Math.max(0, -Math.cos(wave))) -
          air * 0.42;
        break;
      case "shoulder":
        turn = -0.16 - swing * 0.72 + side * 0.24 * air;
        break;
      case "elbow":
        turn = 0.27 + run * 0.93;
        break;
    }
    b.rot = turn + (p?.rot || 0);
    let C = Math.cos(b.rot),
      S = Math.sin(b.rot);
    b.C = C;
    b.S = S;
    let Y = p ? p.C * y - p.S * z + p.y : y + 0.039 * Math.abs(swing);
    let Z = p ? p.S * y + p.C * z + p.z : z;
    b.y = Y - C * y + S * z;
    b.z = Z - S * y - C * z;
    for (let i = b.i * 7; i < b.end * 7; i += 7) {
      runMesh[i + 1] = C * bindPose[i + 1] - S * bindPose[i + 2] + b.y;
      runMesh[i + 2] = S * bindPose[i + 1] + C * bindPose[i + 2] + b.z;
      runMesh[i + 4] = C * bindPose[i + 4] - S * bindPose[i + 5];
      runMesh[i + 5] = S * bindPose[i + 4] + C * bindPose[i + 5];
    }
  }
}

const power12 = (x) => {
  let a = x * x * x;
  return a * a * a * a;
};
const power24 = (x) => {
  let a = power12(x);
  return a * a;
};
const power16 = (x) => {
  let a = x * x * x * x;
  return a * a * a * a;
};
const cache = new Map();
// Keep a small LRU of frequently repeated lean angles. Each entry owns only
// the colour surface, while the depth and pixel work buffers are shared.
const poses = new Map();
let workDepth, workPixels;
let memory = 0;

// A small software depth buffer lets devices without WebGL keep the same model.
// The offscreen surface covers the motorcycle only, never the whole screen.
export function renderBike(
  out,
  x,
  y,
  scale,
  lean,
  yaw,
  pitch,
  accent,
  shine,
  detail,
  idx,
  runner = null,
) {
  const V = runner ? runMesh : bikeMesh,
    I = runner ? runIndices : bikeIndices;
  const mul = detail ? (idx === 30 ? 1.25 : 1.08) : 1;
  const H = Math.min(
    detail ? (idx === 30 ? 480 : 338) : 172,
    Math.max(
      54,
      Math.round((scale * 2.45 * mul) / (detail ? 12 : 36)) *
        (detail ? 12 : 36),
    ),
  );
  const W = H,
    S = H / 2.45;
  let entry = cache.get(idx);
  const code = [
    runner
      ? Math.round((runner.phase % tau) * 3) +
        "/" +
        Math.round(runner.j * 8) +
        "/" +
        Math.round(Math.min(4, Math.abs(runner.v)))
      : "bike",
    H,
    Math.round(lean * (detail ? 23 : 5)),
    Math.round(yaw * (detail ? 28 : 6)),
    Math.round(pitch * (detail ? 48 : 12)),
    Math.round(shine * (detail ? 8 : 2)),
    accent,
  ].join("/");
  if (entry?.code === code) {
    const size = scale * 2.45;
    out.drawImage(entry.buffer, x - size / 2, y - size * 0.89, size, size);
    return;
  }
  if (poses.has(code)) {
    const hit = poses.get(code);
    poses.delete(code);
    poses.set(code, hit);
    cache.set(idx, hit);
    const px = scale * 2.45;
    out.drawImage(hit.buffer, x - px / 2, y - px * 0.89, px, px);
    return;
  }
  {
    let buffer = document.createElement("canvas");
    entry = { buffer, ctx: buffer.getContext("2d") };
    cache.set(idx, entry);
  }
  entry.code = code;
  let { buffer, ctx } = entry;
  let depth = workDepth,
    pixels = workPixels;
  buffer.width = W;
  buffer.height = H;
  if (!pixels || H !== pixels.height) {
    pixels = ctx.createImageData(W, H);
    depth = workDepth = new Float32Array(W * H);
    workPixels = pixels;
  }
  depth.fill(-9);
  pixels.data.fill(0);
  let data = pixels.data,
    cl = Math.cos(lean),
    sl = Math.sin(lean),
    cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const rgb = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16));
  if (runner) poseRunner(runner);
  const P = runner ? runProjected : projected;
  for (let i = 0, j = 0; i < V.length; i += 7, j += 6) {
    const lx = V[i] * cl + V[i + 1] * sl,
      ly = V[i + 1] * cl - V[i] * sl,
      lz = V[i + 2];
    const ax = lx * cy + lz * sy,
      az = lz * cy - lx * sy;
    const z = az * cp + ly * sp;
    const size = (S * 6.75) / (6.75 - z);
    P[j] = W * 0.5 + ax * size;
    P[j + 1] = H * 0.89 - (ly * cp - az * sp) * size;
    P[j + 2] = z;
    const nx0 = V[i + 3] * cl + V[i + 4] * sl,
      ny = V[i + 4] * cl - V[i + 3] * sl,
      nz0 = V[i + 5];
    const nx = nx0 * cy + nz0 * sy,
      nz = nz0 * cy - nx0 * sy;
    const index = V[i + 6],
      material = mat[index],
      base = index === paint || index === stripe ? rgb : material;
    const fresnel = 1 - Math.abs(nz * 0.95 + ny * 0.31),
      edge = fresnel * fresnel * fresnel;
    const warm = Math.max(0, -nx * 0.87 + ny * 0.34 + nz * 0.15) * shine;
    const hemi = 0.4 + 0.6 * Math.min(1, ly * 1.32);
    const refl = ny * 2 * nz - 0.135;
    const seamLight =
      power12(Math.max(0, 1 - Math.abs(refl - 0.27))) * material[3];
    const coldSpec =
      power24(Math.max(0, 0.5 * ny + 0.69 * nx + 0.53 * nz)) *
      material[3] *
      hemi;
    const fleck = (Math.sin(lx * 383 + ly * 713 + lz * 641) + 1) * 1.54;
    const cool = Math.max(0, nx * 0.87 + ny * 0.45);
    const glow = material[4],
      spec =
        material[3] *
        (power16(Math.max(0, ny * 0.69 + nz * 0.69 - nx * 0.21)) * 185 +
          edge * 67);
    const lum =
      (0.32 + 0.32 * ny + warm * 0.76 + cool * 0.7) * hemi + glow * 0.85;
    const tail = Math.max(0, 1 - 2.8 * Math.hypot(lx, ly - 0.82, lz - 0.88));
    P[j + 3] =
      base[0] * lum +
      spec +
      warm * edge * 120 +
      cool * 11 +
      tail * 95 +
      coldSpec * 115 +
      seamLight * 52 +
      fleck;
    P[j + 4] =
      base[1] * lum +
      spec * 1.1 +
      warm * edge * 54 +
      cool * 37 +
      edge * 13 +
      coldSpec * 173 +
      seamLight * 67 +
      fleck;
    P[j + 5] =
      base[2] * lum +
      spec * 1.2 +
      cool * 52 +
      edge * 24 +
      coldSpec * 212 +
      seamLight * 75 +
      fleck;
  }
  for (let i = 0; i < I.length; i += 3) {
    let a = I[i] * 6,
      b = I[i + 1] * 6,
      c = I[i + 2] * 6;
    const ax = P[a],
      ay = P[a + 1],
      bx = P[b],
      by = P[b + 1],
      cx = P[c],
      cy = P[c + 1];
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(det) < 0.001) continue;
    let x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))),
      y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    let x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))),
      y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    const du = (by - cy) / det,
      dv = (cy - ay) / det;
    for (let py = y0; py <= y1; py++) {
      let u = (x0 - cx) * du + ((cx - bx) * (py - cy)) / det,
        v = (x0 - cx) * dv + ((ax - cx) * (py - cy)) / det;
      for (
        let px = x0, k = py * W + px;
        px <= x1;
        px++, u += du, v += dv, k++
      ) {
        if (u < -0.0001 || v < -0.0001 || u + v > 1.0001) continue;
        let q = 1 - u - v,
          z = P[a + 2] * u + P[b + 2] * v + P[c + 2] * q;
        if (z < depth[k]) continue;
        depth[k] = z;
        const j = k * 4;
        data[j] = P[a + 3] * u + P[b + 3] * v + P[c + 3] * q;
        data[j + 1] = P[a + 4] * u + P[b + 4] * v + P[c + 4] * q;
        data[j + 2] = P[a + 5] * u + P[b + 5] * v + P[c + 5] * q;
        data[j + 3] = 255;
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  if (idx !== 30) {
    poses.set(code, entry);
    memory += W * H;
    while (memory > 1600000 || poses.size > 45) {
      const k = poses.keys().next().value;
      memory -= poses.get(k).buffer.width ** 2;
      poses.delete(k);
    }
  }

  const size = scale * 2.45;
  out.drawImage(buffer, x - size / 2, y - size * 0.89, size, size);
}
