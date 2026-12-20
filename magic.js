"use strict";
// Broken eggshells turn into little clouds. A traveller has set a well-worn
// valise down in the clover beside the upturned hat.
{
  const x = 1.75,
    z = -9.48;
  const { root, layer, block, respond, groundAt } = story.site(
    "The magic hat",
    x,
    z,
    24,
    "hat",
  );
  const { oval, post, cord, turn, patch, solid } = story;
  const plum = 0x493257,
    ink = 0x302640,
    satin = 0x8263a0,
    honey = 0xffbc53,
    cream = 0xffedc4;
  const yaw = 0.71,
    pos = (u, v) => [u * cos(yaw) + v * sin(yaw), v * cos(yaw) - u * sin(yaw)];
  function setDown(u, v, r, top) {
    const [dx, dz] = pos(u, v);
    const y = groundAt(dx, dz),
      anchor = group(root);
    anchor.position.set(dx, y, dz);
    anchor.rotation.y = yaw;
    block(dx, dz, r, y + top);
    pool(x + dx, z + dz, 1.8 * r, 0.83);
    return anchor;
  }

  const hat = setDown(0, 0, 0.4, 0.82);
  hat.position.y -= 0.03;
  hat.rotation.z = -0.048;
  const cloth = group(hat);
  cloth.position.y = 0.275;
  // A soft felt cylinder, widening toward the ground, with a folded rim.
  turn(
    cloth,
    plum,
    0,
    0,
    0,
    [
      [0.005, -0.33],
      [0.38, -0.33],
      [0.423, -0.295],
      [0.44, -0.23],
      [0.385, -0.107],
      [0.349, 0.15],
      [0.343, 0.26],
      [0.365, 0.3],
      [0.314, 0.31],
      [0.304, 0.175],
    ],
    32,
  );
  turn(
    cloth,
    ink,
    0,
    0,
    0,
    [
      [0.307, 0.275],
      [0.306, 0.08],
      [0.005, 0.07],
    ],
    32,
  );
  oval(cloth, 0xce88cb, 0, 0.189, 0, 0.31, 0.05, 0.31, 24, 6);
  const brim = (u, v) => {
    const a = tau * u,
      r = 0.316 + 0.32 * v;
    return [
      r * sin(a),
      0.3 + v * v * (0.071 - 0.096 * cos(2 * a)) + 0.018 * v * sin(3 * a),
      r * cos(a),
    ];
  };
  patch(cloth, plum, 40, 6, brim);
  for (const edge of [0, 1]) {
    const points = Array.from({ length: 20 }, (_, i) => brim(i / 20, edge));
    cord(cloth, edge ? satin : ink, 0.023, points, 48, 7, true);
  }
  turn(
    cloth,
    0xb63868,
    0,
    0,
    0,
    [
      [0.361, 0.115],
      [0.365, 0.141],
      [0.357, 0.245],
      [0.35, 0.258],
    ],
    32,
  );
  for (const s of [-1, 1])
    cord(
      cloth,
      honey,
      0.009,
      Array.from({ length: 24 }, (_, i) => [
        0.362 * sin((tau * i) / 24),
        0.186 + s * 0.056,
        0.362 * cos((tau * i) / 24),
      ]),
      40,
      5,
      true,
    );
  // A curved crescent brooch and two golden buttons on a berry-red hatband.
  const moon = new T.Shape();
  moon.moveTo(0.052, 0.073);
  moon.bezierCurveTo(-0.112, 0.15, -0.139, -0.132, 0.047, -0.076);
  moon.quadraticCurveTo(-0.048, -0.018, 0.052, 0.073);
  solid(
    cloth,
    new T.ExtrudeGeometry(moon, {
      depth: 0.014,
      bevelSize: 0.008,
      bevelThickness: 0.006,
      bevelSegments: 2,
      curveSegments: 9,
    }),
    honey,
    0,
    0.185,
    0.366,
  );
  for (const side of [-1, 1])
    oval(cloth, cream, 0.122 * side, 0.19, 0.346, 0.019, 0.019, 0.016, 8, 5);

  // The cracked edges come from a continuous shell, with the original yolk
  // colour peeking out beneath the fragments.
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2,
      shell = group(cloth);
    shell.position.set(0.173 * sin(a), 0.232, 0.177 * cos(a));
    shell.rotation.set(0.35 * cos(a), a, -0.32 * sin(a));
    patch(shell, cream, 24, 5, (u, v) => {
      const h = v * (1.46 + 0.24 * cos(6 * tau * u));
      return [
        0.101 * sin(h) * sin(u * tau),
        0.123 * (1 - cos(h)),
        0.101 * sin(h) * cos(u * tau),
      ];
    });
  }
  const leather = 0xa65a38,
    strap = 0x773b34;
  const valise = setDown(0.98, 0.15, 0.365, 0.68);
  valise.position.y -= 0.067;
  valise.rotation.y -= 0.53;
  // Rounded leather corners, brass catches, handle and a wine velvet lining.
  function caseHalf(parent, dy, w, d) {
    const edge = new T.Shape();
    const r = 0.068;
    edge.moveTo(-w + r, -d);
    edge.lineTo(w - r, -d);
    edge.quadraticCurveTo(w, -d, w, -d + r);
    edge.lineTo(w, d - r);
    edge.quadraticCurveTo(w, d, w - r, d);
    edge.lineTo(-w + r, d);
    edge.quadraticCurveTo(-w, d, -w, d - r);
    edge.lineTo(-w, -d + r);
    edge.quadraticCurveTo(-w, -d, -w + r, -d);
    solid(
      parent,
      new T.ExtrudeGeometry(edge, {
        depth: dy,
        bevelSize: 0.027,
        bevelThickness: 0.034,
        bevelSegments: 4,
        curveSegments: 3,
      }),
      leather,
    ).rotation.x = -PI / 2;
    oval(parent, 0x762447, 0, dy + 0.036, 0, w * 1.04, 0.046, d * 1.01, 18, 6);
    for (const s of [-1, 1]) {
      cord(
        parent,
        strap,
        0.023,
        [
          [s * 0.21, 0.014, d],
          [s * 0.21, 0.06, d + 0.025],
          [s * 0.21, dy + 0.021, d + 0.014],
        ],
        5,
        6,
      );
      oval(parent, honey, s * 0.21, dy + 0.007, d + 0.05, 0.049, 0.043, 0.018);
    }
  }
  caseHalf(valise, 0.21, 0.35, 0.245);
  const lid = group(valise);
  lid.position.set(0, 0.27, -0.245);
  lid.rotation.x = 1.96;
  const lip = group(lid);
  lip.position.z = -0.245;
  caseHalf(lip, 0.1, 0.35, 0.245);
  cord(valise, strap, 0.021, [
    [-0.11, 0.115, 0.26],
    [-0.107, 0.11, 0.342],
    [0, 0.105, 0.36],
    [0.107, 0.11, 0.342],
    [0.11, 0.115, 0.26],
  ]);
  const magic = layer(root, true);
  const jewel = group(magic);
  jewel.position.copy(valise.position);
  jewel.position.y += 0.367;
  const cut = new T.IcosahedronGeometry(0.17);
  const facets = [],
    berries = [0xff427e, 0xd91346, 0xff6589, 0xc40752, 0xfa2158];
  for (let i = 0; i < cut.attributes.position.count / 3; i++) {
    const c = rgb(berries[i % berries.length]);
    for (let j = 0; j < 3; j++) facets.push(c.r, c.g, c.b);
  }
  cut.setAttribute("color", new T.Float32BufferAttribute(facets, 3));
  solid(jewel, cut, 0xffeeee);
  oval(jewel, 0xffdfdf, 0.034, 0.1, 0.115, 0.032, 0.018, 0.02);

  const clouds = layer(root);
  function puff(u, v, h, size) {
    const [dx, dz] = pos(u, v);
    const cloud = group(clouds);
    cloud.position.set(dx, h, dz);
    cloud.rotation.y = yaw;
    cloud.scale.setScalar(size);
    for (const [a, b, c, r] of [
      [-0.31, 0, 0, 0.208],
      [-0.13, 0.052, -0.04, 0.243],
      [0.08, 0.111, 0.008, 0.28],
      [0.29, 0.013, -0.012, 0.186],
      [0.14, -0.043, 0.08, 0.173],
      [-0.123, -0.034, 0.1, 0.17],
    ])
      oval(cloud, 0xfff2ee, a, b, c, r, r * 0.86, r * 0.91);
    oval(cloud, 0xffdfeb, 0, -0.071, 0.018, 0.392, 0.11, 0.15);
  }
  puff(0.081, 0.02, 0.36, 1.05);
  puff(-0.456, -0.068, 0.92, 0.59);
  puff(0.506, -0.04, 1.22, 0.46);
  const stars = layer(root, true);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      r = 0.17 + 0.37 * sin((PI * i) / 13);
    const u = r * sin(a),
      v = r * cos(a),
      y = i * 0.094;
    const c = i % 2 ? honey : cream;
    oval(stars, c, u, y, v, 0.012, 0.057, 0.012, 6, 4);
    oval(stars, c, u, y, v, 0.042, 0.011, 0.036, 6, 4);
  }
  respond((time, distance) => {
    const rise = smooth((4.8 - distance) / 2.8);
    // New wisps are already peeking out for walkers on the bridge.
    clouds.position.set(
      0.21 * rise * sin(time * 0.78),
      0.61 + rise * 0.83 + 0.066 * sin(time * 1.9),
      0.09 * cos(time),
    );
    clouds.scale.setScalar(0.43 + 0.57 * rise);
    clouds.rotation.y = 0.18 * sin(time);
    stars.position.y = 0.626 + 0.047 * cos(time * 2.3);
    stars.scale.setScalar(0.18 + 0.82 * rise);
    stars.rotation.y = time * 1.6;
    magic.position.y = 0.031 * rise * (1 + sin(time * 2.7));
  });
}
