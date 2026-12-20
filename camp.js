"use strict";
// A traveller has set a kettle over the fire and left a little mouth organ
// on a stump. The things they packed are all just the right size for a walker.
{
  const { root, groundAt, layer, block, respond } = story.site(
    "Riverside camp",
    -5.66,
    5.86,
    35,
    "camp",
  );
  const { oval, post, cord, turn, patch } = story;
  const camp = group(root),
    yaw = 0.62;
  camp.rotation.y = yaw;
  const X = (x, z) => cos(yaw) * x + sin(yaw) * z,
    Z = (x, z) => cos(yaw) * z - sin(yaw) * x;
  const turf = (x, z) => groundAt(X(x, z), Z(x, z));
  function seat(x, z, r, top) {
    const u = X(x, z),
      v = Z(x, z);
    block(u, v, r, top);
    pool(root.position.x + u, root.position.z + v, r * 1.65, 0.78);
  }
  for (const s of [-1, 1]) {
    seat(0.47 * s, -0.41, 0.63, 1.66);
    seat(0.47 * s, 0.46, 0.63, 1.66);
  }
  const cream = 0xffdb94,
    bark = 0x87513d,
    ends = 0xffb365,
    rope = 0xfac570;
  const samples = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));

  // One sagging panel, rounded over the ridge. Seams, door flaps, and
  // guy lines all come from its surface, including where it meets the slope.
  function tentPanel(f, b) {
    const t = (Math.sqrt(f * f + 0.0064) - 0.08) / 0.9232;
    const edge = sin(t * PI),
      stretch = 1 - b * b;
    const x = f * (1.13 - 0.053 * stretch),
      z = b * (1.02 + 0.054 * f * f),
      y =
        (1.98 - 0.122 * stretch) * (1 - t) +
        (turf(x, z) - 0.046) * t +
        edge * (-0.092 + 0.021 * cos(10 * b + f) + 0.011 * sin(25 * b - 6 * f));
    return [x, y, z];
  }
  const roof = patch(camp, 0x409368, 36, 22, (u, v) =>
    tentPanel(2 * u - 1, 1 - 2 * v),
  );
  // Watercolour bands on the canvas fade into the darker lower hem.
  const fabric = roof.geometry.attributes.position,
    tints = [];
  for (let i = 0; i < fabric.count; i++) {
    const z = fabric.getZ(i),
      h = fabric.getY(i);
    const value = 0.56 + 0.41 * h + 0.09 * cos(z * 7.7);
    tints.push(value * 1.16, value, value * 0.93);
  }
  roof.geometry.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  patch(camp, 0x283336, 26, 3, (u, v) => {
    const [x, y, z] = tentPanel(2 * u - 1, -1);
    return [x, (1 - v) * y + v * (turf(x, z) - 0.06), z];
  });
  for (const b of [-1, -0.28, 0.52, 1]) {
    const hem = abs(b) === 1;
    cord(
      camp,
      hem ? 0xaac66e : 0x6da670,
      hem ? 0.032 : 0.014,
      samples(28, (u) => tentPanel(2 * u - 1, b)),
      34,
      6,
    );
  }
  cord(
    camp,
    0x9cb962,
    0.032,
    samples(12, (u) => tentPanel(0, 2 * u - 1)),
    14,
  );
  for (const s of [-1, 1]) {
    // Two pairs of peeled saplings lashed together.
    for (const b of [-1, 1]) {
      const [x, y, z] = tentPanel(s, b);
      const front = b * 1.096;
      const tip = [-0.102 * s, 2.13, front + s * 0.035];
      cord(camp, bark, 0.046, [[x, y, z], [s * 0.52, 1, front], tip], 6, 8);
      oval(camp, ends, ...tip, 0.045, 0.03, 0.046, 8, 4).rotation.z = s * 0.48;
      const peg = turf(x + 0.29 * s, z + 0.23 * b);
      cord(
        camp,
        rope,
        0.012,
        [
          tentPanel(0.77 * s, b),
          [x + 0.19 * s, peg + 0.14, z + 0.16 * b],
          [x + 0.29 * s, peg + 0.081, z + 0.23 * b],
        ],
        5,
        5,
      );
      post(
        camp,
        bark,
        x + 0.29 * s,
        peg + 0.053,
        z + 0.23 * b,
        0.036,
        0.19,
        0.041,
        8,
      ).rotation.z = -s * 0.22;
    }

    // The parted door gathers to a tie at the sides and spills into pleats.
    function flap(f, v) {
      const [x, y, z] = tentPanel(s * f, 1);
      const gather = Math.exp(-((f - 0.62) ** 2) * 22);
      const w = f * (0.39 - 0.21 * gather + 0.11 * cos(f * 6));
      return [
        x - s * w * (1 - v),
        y - 0.07 * sin(v * PI) * f,
        z +
          0.055 +
          (0.038 + 0.041 * cos(13 * v - 0.6)) * f * (1 - 0.83 * gather),
      ];
    }
    patch(camp, 0x84b75d, 10, 16, (u, v) => flap(v, u));
    cord(
      camp,
      cream,
      0.019,
      samples(16, (f) => flap(f, 0)),
      18,
      5,
    );
    cord(
      camp,
      0xcf5033,
      0.034,
      [flap(0.62, 0), [s * 0.67, 0.83, 1.14], [s * 0.764, 0.83, 1.1]],
      5,
    );
    cord(
      camp,
      0xde6635,
      0.029,
      [flap(0.62, 0), [s * 0.61, 0.75, 1.14], [s * 0.679, 0.62, 1.15]],
      5,
    );
    oval(camp, 0xf16a39, s * 0.609, 0.82, 1.13, 0.052, 0.054, 0.054, 8, 5);
    // Sewn-on daisies match those growing beside the pitch.
    const [x, y, z] = flap(0.394, 0.48);
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      oval(
        camp,
        0xffebae,
        x + 0.048 * cos(a),
        y + 0.048 * sin(a),
        z + 0.009,
        0.036,
        0.022,
        0.015,
        8,
        5,
      ).rotation.z = a;
    }
    oval(camp, 0xffab29, x, y, z + 0.024, 0.035, 0.035, 0.016, 8, 5);
    for (let i = 0; i < 13; i++) {
      const f = 0.23 + 0.054 * i;
      const [u, v, w] = flap(f, 0.17);
      oval(camp, cream, u, v, w + 0.008, 0.008, 0.024, 0.008, 6, 4).rotation.z =
        s * 0.42;
    }
  }
  for (const b of [-1, 1])
    for (const y of [1.928, 1.973, 2.018]) {
      oval(camp, rope, 0, y, b * 1.09, 0.088, 0.03, 0.091, 10, 4);
    }

  // A woven runner, a pillow and a blanket rolled tight enough that the
  // springs in the little coil are visible from the path.
  function rug(u, v, lift = 0) {
    const x = (u - 0.5) * 1.48 * (1 - 0.08 * cos(tau * v)),
      z = v * 2.39 - 0.93 + 0.026 * cos(u * 14);
    return [x, turf(x, z) + 0.041 + 0.015 * sin(15 * u + 3 * v) + lift, z];
  }
  patch(camp, 0xa84436, 16, 14, (u, v) => rug(u, 1 - v));
  for (const v of [0.75, 0.79, 0.9, 0.94])
    patch(camp, cream, 16, 1, (u, t) => rug(u, v - 0.015 * t, 0.008));
  for (let i = 1; i <= 14; i++) {
    const [x, y, z] = rug(i / 15, 1);
    oval(camp, rope, x, y, z + 0.03, 0.021, 0.015, 0.065, 6, 4);
  }
  oval(camp, 0xf6d09c, -0.18, 0.19, -0.37, 0.42, 0.154, 0.318);
  const roll = group(camp);
  roll.position.set(-0.31, 0.246, 0.45);
  roll.rotation.y = -0.41;
  post(roll, 0xef7451, 0, 0, 0, 0.169, 0.74, 0.168, 16).rotation.x = PI / 2;
  for (const z of [-0.24, 0.24]) {
    post(roll, 0x633f32, 0, 0, z, 0.176, 0.057, 0.176, 16).rotation.x = PI / 2;
    oval(roll, 0xffbb4e, 0, 0.177, z, 0.039, 0.013, 0.027, 8, 4);
  }
  cord(
    roll,
    0xffbb71,
    0.021,
    samples(32, (t) => [
      sin(15 * t) * (0.018 + 0.134 * t),
      cos(15 * t) * (0.018 + 0.134 * t),
      0.365,
    ]),
    36,
    5,
  );

  // The brass lamp below the ridge stays lit after sunset.
  const lamp = layer(root, true);
  cord(
    camp,
    bark,
    0.019,
    [
      [0, 1.98, 1.08],
      [0, 1.69, 1.09],
    ],
    2,
  );
  oval(lamp, 0xffdb67, X(0, 1.09), 1.519, Z(0, 1.09), 0.097, 0.136, 0.097);
  turn(
    camp,
    0xc16432,
    0,
    1.61,
    1.09,
    [
      [0, 0],
      [0.133, 0],
      [0.114, 0.033],
      [0.05, 0.085],
      [0, 0.09],
    ],
    12,
  );
  post(camp, 0xaa502c, 0, 1.412, 1.09, 0.08, 0.063, 0.109);
  for (const s of [-1, 1]) {
    cord(
      camp,
      0x894834,
      0.012,
      [
        [s * 0.094, 1.43, 1.09],
        [s * 0.14, 1.504, 1.09],
        [s * 0.096, 1.603, 1.09],
      ],
      7,
      5,
    );
    cord(
      camp,
      0xae532c,
      0.009,
      [
        [s * 0.058, 1.43, 1.156],
        [s * 0.056, 1.52, 1.172],
        [s * 0.058, 1.61, 1.156],
      ],
      6,
      5,
    );
  }

  // One bright mouth organ, left on a low stump with its brass side up.
  const sx = 0.51,
    sz = 1.81,
    sy = turf(sx, sz);
  seat(sx, sz, 0.281, sy + 0.52);
  turn(
    camp,
    0x86503a,
    sx,
    sy,
    sz,
    [
      [0.339, -0.102],
      [0.263, 0.14],
      [0.262, 0.398],
      [0.243, 0.441],
      [0, 0.441],
    ],
    14,
  );
  post(camp, 0xecad65, sx, sy + 0.44, sz, 0.228, 0.018, 0.222, 16);
  cord(
    camp,
    0xb86c43,
    0.009,
    samples(14, (t) => [
      sx + 0.142 * sin(tau * t),
      sy + 0.452,
      sz + 0.153 * cos(tau * t),
    ]),
    16,
    5,
  );
  const harp = group(camp);
  harp.position.set(sx, sy + 0.463, sz);
  harp.rotation.set(0.16, 0.27, 0, "YXZ");
  harp.scale.setScalar(1.13);
  for (const y of [0.018, 0.067]) {
    oval(harp, 0xffcc76, 0, y, 0, 0.208, 0.021, 0.08, 14, 6);
  }
  patch(harp, 0xb63b27, 14, 1, (u, v) => [
    (u - 0.5) * 0.352,
    0.018 + 0.054 * v,
    0.071 - 0.037 * (2 * u - 1) ** 2,
  ]);
  for (let i = -4; i <= 4; i++)
    oval(
      harp,
      0x321f2a,
      i * 0.036,
      0.045,
      0.073 - 0.023 * (i / 4) ** 2,
      0.013,
      0.014,
      0.006,
      6,
      4,
    );
  const notes = layer(root, true);
  for (const [x, y, k] of [
    [-0.092, 0, 0.93],
    [0.097, 0.15, 0.78],
    [-0.045, 0.33, 0.62],
  ]) {
    const note = group(notes);
    note.position.set(x, y, 0);
    note.scale.setScalar(k);
    oval(note, 0xffdb60, 0, 0, 0, 0.058, 0.043, 0.027, 8, 5).rotation.z = 0.39;
    cord(
      note,
      0xffdb60,
      0.014,
      [
        [0.043, 0, 0],
        [0.044, 0.16, 0],
        [0.121, 0.122, 0],
      ],
      8,
    );
  }

  // Nest the stones into the actual surface. Two forked sticks hold up
  // a blackened kettle by its handle, leaving room for the fire to breathe.
  const fx = -0.7,
    fz = 2.12,
    fy = turf(fx, fz);
  seat(fx, fz, 0.426, fy + 1.01);
  const hearth = group(camp);
  hearth.position.set(fx, fy, fz);
  oval(hearth, 0x552f34, 0, 0.044, 0, 0.43, 0.089, 0.42);
  for (let i = 0; i < 11; i++) {
    const a = (tau * i) / 11,
      x = 0.39 * sin(a),
      z = 0.39 * cos(a);
    const y = turf(x + fx, z + fz) - fy;
    oval(
      hearth,
      [0xa68881, 0xcfac87, 0x947478][i % 3],
      x,
      y + 0.055,
      z,
      0.136 + 0.016 * cos(i * 5),
      0.113 + 0.019 * sin(i * 2),
      0.105,
      9,
      5,
    ).rotation.set(0.21 * cos(4 * a), a, 0.16 * sin(a));
  }
  for (const s of [-1, 1]) {
    const log = group(hearth);
    log.position.set(0, 0.15, 0.057 * s);
    log.rotation.set(0.16 * s, 0.72 * s, 0);
    post(log, 0x6a362d, 0, 0, 0, 0.079, 0.76, 0.064, 10).rotation.z = PI / 2;
    oval(log, 0xe68c47, 0.38, 0, 0, 0.013, 0.067, 0.067, 8, 4);
    for (const z of [-1, 1]) {
      cord(
        hearth,
        bark,
        0.025,
        [
          [s * 0.466, -0.054, z * 0.195],
          [s * 0.414, 0.55, z * 0.081],
          [s * 0.398, 1.128, -z * 0.065],
        ],
        4,
      );
    }
    oval(hearth, cream, s * 0.414, 0.898, 0, 0.049, 0.061, 0.054, 8, 4);
  }
  cord(
    hearth,
    0x56303a,
    0.03,
    [
      [-0.55, 0.964, 0],
      [0.03, 0.944, 0],
      [0.55, 0.964, 0],
    ],
    8,
  );
  const iron = 0x30414d;
  turn(
    hearth,
    iron,
    0,
    0,
    0,
    [
      [0, 0.44],
      [0.157, 0.44],
      [0.201, 0.464],
      [0.212, 0.527],
      [0.194, 0.63],
      [0.136, 0.703],
      [0, 0.703],
    ],
    20,
  );
  post(hearth, 0xd97536, 0, 0.665, 0, 0.18, 0.033, 0.165, 20);
  turn(
    hearth,
    0x455462,
    0,
    0.687,
    0,
    [
      [0, 0],
      [0.179, 0],
      [0.156, 0.04],
      [0.085, 0.06],
      [0, 0.059],
    ],
    16,
  );
  oval(hearth, 0xab5532, 0, 0.764, 0, 0.048, 0.045, 0.048, 10, 5);
  cord(
    hearth,
    iron,
    0.018,
    samples(16, (t) => [
      0.07 * cos(t * PI),
      0.634 + 0.284 * sin(t * PI),
      0.191 * cos(t * PI),
    ]),
    16,
  );
  patch(hearth, iron, 16, 10, (u, t) => {
    const a = tau * u,
      r = 0.041 + 0.046 * (1 - t) ** 3 + 0.012 * t ** 9;
    return [
      0.138 + 0.191 * sin(1.48 * t) + r * sin(a),
      0.571 + 0.175 * t * t,
      0.055 + r * cos(a),
    ];
  });
  post(hearth, 0xd98949, 0.328, 0.741, 0.055, 0.05, 0.024, 0.059);
  oval(hearth, 0x332832, 0.328, 0.75, 0.055, 0.044, 0.008, 0.044, 10, 5);

  const fire = layer(root, true);
  fire.position.set(X(fx, fz), fy + 0.166, Z(fx, fz));
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 5;
    const center = i === 5;
    const flame = patch(
      fire,
      center ? 0xffea7a : i % 2 ? 0xff9931 : 0xffb332,
      10,
      8,
      (u, t) => {
        const r = (0.086 + 0.043 * sin(PI * t)) * (1 - t);
        const d = center ? 0 : 0.115 + 0.046 * t;
        return [
          cos(a) * d + r * sin(tau * u) + 0.051 * t * sin(6 * t + a),
          -0.028 + t * (center ? 0.361 : 0.269 + 0.061 * cos(a * 3)),
          d * sin(a) + r * cos(tau * u),
        ];
      },
    );
    const position = flame.geometry.attributes.position,
      glow = [];
    for (let k = 0; k < position.count; k++) {
      const t = smooth(position.getY(k) * 3.9);
      glow.push(1.7, 1.57 - 1.11 * t, 1 - 0.94 * t);
    }
    flame.geometry.setAttribute("color", new T.Float32BufferAttribute(glow, 3));
  }
  for (let i = 0; i < 8; i++) {
    const a = 2.4 * i;
    oval(
      fire,
      0xffcb45,
      0.256 * sin(a),
      0.239 + 0.057 * i,
      0.245 * cos(a),
      0.009,
      0.022,
      0.009,
      6,
      4,
    );
  }
  respond((time, distance) => {
    const visit = smooth((4.2 - distance) / 1.51);
    fire.scale.y =
      0.74 +
      0.086 * sin(time * 12.7) +
      0.062 * cos(time * 7.61) +
      0.132 * visit;
    fire.rotation.y = 0.72 * time;
    notes.visible = visit > 0.004;
    if (!notes.visible) return;
    const beat = time * 2.7;
    notes.position.set(
      X(sx, sz) + 0.088 * cos(beat),
      sy + 0.898 + 0.085 * sin(beat),
      Z(sx, sz),
    );
    notes.scale.setScalar(visit * (1 + 0.147 * sin(beat)));
    notes.rotation.set(
      0,
      yaw + 0.25 + 0.28 * cos(beat * 0.41),
      0.18 * cos(beat),
    );
  });
}
