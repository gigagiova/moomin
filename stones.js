seed = 1642284735;
// A pinched, slightly leaning oval. Differentiate the same rounded form at
// both resolutions so the specular highlights stay put through a LOD swap.
function riverStone(level) {
  function swell(v) {
    const { x, y, z } = v.normalize();
    const r =
      1 +
      0.082 * sin(3 * x + 2 * z + y) +
      0.061 * cos(5 * z - 2 * x) +
      0.046 * sin(5 * y - 2 * z);
    return vec(
      x * r + 0.112 * y - 0.063 * z * z,
      y *
        (0.994 + 0.104 * x - 0.128 * z + 0.043 * sin(5 * z + y)) *
        (1.105 - 0.105 * y * y),
      z * r * (1.12 - 0.13 * z * z) - 0.083 * x * y,
    );
  }
  const geo = new T.IcosahedronGeometry(1, level);
  const p = geo.attributes.position,
    n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = vec().fromBufferAttribute(p, i);
    const u = vec()
      .crossVectors(v, abs(v.y) < 0.9 ? vec(0, 1, 0) : vec(1, 0, 0))
      .normalize();
    const w = vec().crossVectors(v, u);
    const tangent = (d) =>
      swell(v.clone().addScaledVector(d, 0.002)).sub(
        swell(v.clone().addScaledVector(d, -0.002)),
      );
    const normal = tangent(u).cross(tangent(w)).normalize();
    const q = swell(v);
    p.setXYZ(i, q.x, q.y, q.z);
    n.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return geo;
}
const rock = riverStone(1),
  stone = riverStone(3);
rock.distant = riverStone(0);
rock.lodRange = 12;
stone.distant = riverStone(1);
stone.lodRange = 23;
stone.finish = new T.MeshStandardMaterial({ roughness: 0.97 });
stone.finish.onBeforeCompile = (shader) => {
  shader.uniforms.grit = { value: grainMap };
  shader.vertexShader =
    "varying vec3 granite; varying float height;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       granite=(instanceMatrix*vec4(position,1.)).xyz;
       height=position.y;`,
    );
  shader.fragmentShader =
    "varying vec3 granite;varying float height;uniform sampler2D grit;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
      #include <color_fragment>
      vec2 uv=granite.xz+granite.y*vec2(.72,-.83);
      vec3 curl=texture2D(grit,uv*.16).rgb;
      vec3 fluff=texture2D(grit,uv*.67).rgb;
      float nap=.74+.25*curl.r+.17*fluff.g+.09*fluff.b;
      float trim=height+1.1*(curl.r-.48)+.22*(fluff.r-.45);
      float cap=smoothstep(.35,.47,trim)*smoothstep(.19,.62,granite.y);
      vec3 sage=mix(vec3(.073,.177,.041),vec3(.47,.601,.12),
        smoothstep(.49,1.52,trim*.74+.66*curl.g));
      float bloom=smoothstep(.81,.856,curl.g)*smoothstep(.48,.62,fluff.r);
      sage+=bloom*vec3(.31,.24,.093);
      float dry=smoothstep(.0,.54,granite.y+.34*(curl.r-.46));
      // A soft olive welt under the moss, a wet tidemark at the base.
      diffuseColor.rgb*=mix(vec3(.55,.53,.69),vec3(1.),dry);
      diffuseColor.rgb=mix(diffuseColor.rgb,sage,cap);
      diffuseColor.rgb*=nap*(.46+.54*smoothstep(-.37,.52,height));
      diffuseColor.rgb*=1.-.24*cap*(1.-smoothstep(.47,.67,trim));
    `,
    );
};

function boulder(x, y, z, r, h = 0.55 + rand() * 0.28) {
  // Keep a full leaf's radius plus clearance along the central line
  // through the three arches. Leave the meandering swim route open too.
  if (
    // Keep broad landing lanes open on both shores of the crossing.
    ground(x, z) < -0.15 ||
    atlas.distance(x, z) < 1.6 + r ||
    atlas.covers(x, z, r) ||
    coast.pier(x, z, 1.8 + r) ||
    (softGround.natural(x, z) < 0.04 && softGround.heritage(x, z) > 0) ||
    beaconPath(x, z) < 2.1 + 1.33 * r ||
    icePond.covers(x, z, 1.6 + r) ||
    saunaSite.covers(x, z, 0.9 + r) ||
    (x > 15 &&
      x < 26 &&
      x > shore(z) - 4 &&
      abs(z) > 5 &&
      abs(sin(z * 0.225)) < 0.38) ||
    bankDistance(x, z) < r * 0.8 ||
    lawnEdge(x, z) < r ||
    (abs(z) > 4.4 &&
      abs(along(x, z)) < bridgeEnd + 1 &&
      abs(across(x, z)) < 2 + r) ||
    (abs(z) < 5 &&
      (abs(z - river(x)) < r * 1.14 + 0.26 || abs(z) < r * 1.12 + 1.24))
  ) {
    // A skipped stone still uses its tint, width and rotation draws.
    rand();
    rand();
    rand();
    return;
  }
  // Only outcrops above the walking surface block a step. Bridge supports
  // rise above the riverbed but stay completely below the planks.
  if (r * h > 0.35 && y + r * h > floor(x, z) + 0.3)
    lowObstacles.push(
      Object.assign([x, z, r * 1.12, y + r * h], {
        rooted: true,
        seaside: true,
      }),
    );
  stamp(
    stone,
    pick([0xa79593, 0xd3b9a2, 0xa6a0a9, 0x948b98, 0xbfb5ac]),
    x,
    y,
    z,
    r * (1.02 + rand() * 0.31),
    r * h,
    r,
    0,
    rand() * tau,
  );
  pool(x, z, r * 1.72, 0.88);
}
for (const [x, z, r] of [
  [-4, 2.38, 0.93],
  [6, 4.2, 0.82],
  [9, 5.04, 0.99],
  [6, -3.02, 1.1],
  [12, -2.62, 1.23],
  [-3.46, 10.43, 0.59],
  [1.65, 12.16, 0.46],
])
  boulder(x, ground(x, z) - 0.06, z, r, 0.79);

// Nest small stones against the larger ones, leaving patches of open bank.
for (let i = 0; i < 320; i++) {
  const x = rand() * 54 - 32,
    z = rand() * 71 - 35,
    y = ground(x, z);
  if (y < 0.3 || !plantable(x, y, z) || road(x, z) < 2.33) continue;
  const r = 0.17 + rand() ** 3 * 0.64;
  boulder(x, y - 0.14 * r, z, r);
}
for (let s of [-1, 1])
  for (let i = 0; i < 92; i++) {
    const x = rand() * 58 - 36,
      z = river(x) + s * (2.63 + rand() * 0.81);
    if (abs(x - bridgeX(z)) < 2.58) continue;
    const r = 0.36 + 0.69 * rand();
    boulder(x, ground(x, z) - 0.02, z, r);
    if (i % 2 === 0)
      boulder(x + r * 0.86, ground(x, z) - r * 0.08, z - s * 0.19, r * 0.47);
  }
for (let i = 0; i < 194; i++) {
  const z = rand() * 104 - 56,
    x = shore(z) - 1.77 + 2.74 * rand();
  const r = 0.63 + rand() * 1.23;
  boulder(x, max(-0.49, ground(x, z) - 0.31), z, r);
}
for (let z = -55; z < -9; z += 1.36 + rand() * 1.85) {
  const x = shore(z) - 2.11;
  const h = ground(x, z);
  const r = 1.09 + rand() * 0.62;
  boulder(x, h - 0.16, z, r, 0.86 + rand() * 0.41);
  boulder(x + 1.41, 0.016, z + r * 0.74, r * 0.89);
  if (z < -36) {
    const xl = x - 0.86;
    boulder(xl, ground(xl, z) - 0.71, z, 1.66 + 0.6 * rand(), 0.89);
  }
}
for (let i = 0; i < 58; i++) {
  const a = (tau * i) / 58,
    r = 9.46 + rand() * 2.38;
  const x = beaconSite.x + r * cos(a),
    z = beaconSite.z + r * sin(a);
  // A necklace of separate rock clusters leaves beaches all round.
  const size = 0.61 + rand() ** 2 * 1.04;
  boulder(x, ground(x, z) - 0.19, z, sin(a * 5) > 0.29 ? 0.15 : size);
}
for (const [x, z, r] of [
  [30, -54, 0.95],
  [28, -56, 0.57],
  [29, -54.4, 0.51],
  [51, -61, 1.57],
  [52, -60, 0.77],
  [54, -61, 0.5],
]) {
  boulder(x, -0.15, z, r, 0.76);
}
// Moss-covered outcrops in the turf break the circular shoreline.
for (const a of [-1.4, -0.17, 0.92, 2.13, 3.54, 4.27]) {
  for (let i = 0; i < 4; i++) {
    const r = 6.32 + rand() * 1.22,
      x = beaconSite.x + r * cos(a + i * 0.1),
      z = beaconSite.z + r * sin(a + i * 0.1);
    boulder(x, ground(x, z) - 0.22, z, 0.51 + rand() * 0.84);
  }
}
// A row of mossy stones supports each end of the arched plank deck.
for (const side of [-1, 1])
  for (let i = -2; i <= 2; i++) {
    const x = bridgeX(side * 3.48) + i * 0.78,
      z = side * 3.48 + i * 0.234;
    boulder(x, 0.12 + 0.07 * cos(i), z, 0.72 + 0.18 * rand(), 0.77);
  }

// Press smooth crumbs of pale gravel into the trail. Set the tilt from the
// local gradient, rotating it into each pebble's frame before stamping.
function gravel(x, z, r) {
  const y = ground(x, z);
  if (
    y < 0.12 ||
    lawnEdge(x, z) < 0 ||
    min(atlas.distance(x, z), trailWidth(x, z)) > 1.71 ||
    abs(z) < 5.53 ||
    hypot(x - 11, z + 22) < 3.54
  )
    return;
  const a = rand() * tau;
  const dx = (ground(x + 0.09, z) - ground(x - 0.09, z)) / 0.18;
  const dz = (ground(x, z + 0.09) - ground(x, z - 0.09)) / 0.18;
  stamp(
    rock,
    pick([0xf0c7a2, 0xd6ac91, 0xf5ddb7, 0xc9886a, 0xffddb4]),
    x,
    y + 0.003,
    z,
    r,
    r * (0.31 + rand() * 0.17),
    r * (0.52 + rand() * 0.25),
    -Math.atan(dx * sin(a) + dz * cos(a)),
    a,
    Math.atan(dx * cos(a) - dz * sin(a)),
  );
  if (r > 0.043) pool(x, z, r * 1.62, 0.49);
}
for (let i = 0; i < 1490; i++) {
  let z = rand() * 69 - 34.5;
  const right = rand() < 0.5 ? -1 : 1;
  let x = path(z) + right * rand() ** 0.48 * 1.62;
  if (i < 265) {
    z = -7 - rand() * 27;
    x = shore(z) - 5.29 - 0.28 * sin(z * 0.53) + right * rand() ** 0.55 * 1.35;
  } else if (i < 516) {
    x = rand() * 18 + 1;
    z =
      (i % 2 ? -6.6 - 1.7 * sin(x * 0.38) : 20 + 2 * cos(x * 0.29)) +
      right * rand() ** 0.54 * 1.49;
  }
  const r = 0.023 + rand() ** 2 * 0.084;
  gravel(x, z, r);
  if (r > 0.072) gravel(x + 0.143 * right, z + 0.088, r * 0.51);
}

for (let i = 0; i < 104; i++) {
  const { x, z } = beaconSite.point(
    (i % 3 === 0 ? 37.8 : 2.99) + 6.36 * rand(),
    (i % 2 ? 1 : -1) * 1.21 * rand() ** 0.57,
  );
  gravel(x, z, 0.021 + 0.073 * rand() ** 2);
}

// Granite at the extended coast and tufts of river stones beneath both new arches.
seed = 983687;
for (let i = 0; i < 820; i++) {
  const waterside = i < 340;
  const z = waterside
    ? (i % 2 ? 1 : -1) * (51 + rand() * 83)
    : rand() * 236 - 118;
  const x = waterside ? shore(z) - 1.9 + rand() * 2.2 : rand() * 139 - 122;
  if (!beyond(x, z) || road(x, z) < 2.12 || (abs(z) < 4.6 && !waterside))
    continue;
  const r = waterside ? 0.56 + rand() * 1.28 : 0.21 + rand() ** 3 * 1.04;
  boulder(x, ground(x, z) - 0.13 * r, z, r);
}
for (let i = 0; i < 210; i++) {
  const x = -34 - rand() * 97,
    z = river(x) + (i % 2 ? 1 : -1) * (2.5 + rand() * 0.88);
  if (abs(across(x, z)) < 2.69) continue;
  boulder(x, ground(x, z) - 0.02, z, 0.32 + rand() * 0.72);
}

// Pebbles follow the new contours instead of tracing the vanished coast.
{
  const previous = seed;
  seed = 725639;
  for (const trail of atlas.trails)
    atlas.trace(trail, false, 0.73, (x, z) => {
      gravel(
        x + 2.6 * rand() - 1.3,
        z + 2.6 * rand() - 1.3,
        0.04 + rand() * 0.095,
      );
    });
  for (let i = 0; i < 10500; i++) {
    const x = rand() * 288 - 144,
      z = rand() * 288 - 144,
      y = ground(x, z);
    if (
      y < 0.045 ||
      y > 0.34 ||
      abs(z) < 7 ||
      (abs(x) < 26 && abs(z) < 35) ||
      atlas.distance(x, z) < 2 ||
      noise(x * 0.16, z * 0.16) > 0.5
    )
      continue;
    for (let j = 0; j < 4; j++) {
      const u = x + rand() * 2 - 1,
        v = z + rand() * 2 - 1,
        r = (0.36 + 0.56 * rand()) / (1 + j * 0.73);
      const h = ground(u, v);
      if (h > 0.025) boulder(u, h - 0.05, v, r, 0.54);
    }
  }
  seed = previous;
}
