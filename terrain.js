const shore = (z) =>
  24 + 1.48 * sin(0.205 * z) + 0.61 * cos(0.36 * z) - 1.9 * smooth(-z / 16);
const valleyRadius = worldPlan.radius;
// All doors, stairs, landings and navigation use this one local frame.
// Positive distance points out of the tower towards the mainland.
const towerStretch = 1.11;
const originalBeaconSite = {
  x: 40,
  z: -59,
  yaw: -0.52,
  y: 0.51,
  plinth: 0.369,
  doorRadius: 2.52,
  get floor() {
    return this.y + this.plinth;
  },
  get deck() {
    return this.floor + (11.142 - this.plinth) * towerStretch;
  },
  point(distance, side = 0) {
    return {
      x: this.x + distance * sin(this.yaw) + side * cos(this.yaw),
      z: this.z + distance * cos(this.yaw) - side * sin(this.yaw),
    };
  },
  get beach() {
    return this.point(43);
  },
};
// Navigation and the stair follow the building. Island terrain stays put.
const beaconSite = Object.create(originalBeaconSite);
// Ocean occupies the same editable grid as the hills.
const inValley = worldPlan.within;
function beaconPath(x, z) {
  if (x < 15 || z > -16 || z < -64) return Infinity;
  const u = x - originalBeaconSite.x,
    v = z - originalBeaconSite.z,
    along = u * sin(originalBeaconSite.yaw) + v * cos(originalBeaconSite.yaw),
    side = u * cos(originalBeaconSite.yaw) - v * sin(originalBeaconSite.yaw);
  return max(abs(side), -along, along - 44);
}
// Every bridge uses the same local arch and landing profile.
const bridgeOffsets = [0, -48, -96];
const nearestBridge = (x) =>
  bridgeOffsets[clamp(Math.round((1.62 - x) / 48), 0, 2)];
const river = (x) =>
  1.9 *
  sin((x - 2) * 0.26) *
  smooth((abs(x - nearestBridge(x) - 1.62) - 3.4) / 6.6);
const ringTrail = (x, z) => hypot(x, z) - 98 - 3 * sin(x * 0.11 + z * 0.073);
const millSites = [
  [-53, 59],
  [-73, -42],
  [5, -91],
];
const beyond = (x, z) => x < -31 || abs(z) > 35;
const westLane = (z) =>
  -46.38 -
  0.3 * clamp(z, -7, 7) +
  4 * sin(0.108 * z) * smooth((abs(z) - 7) / 12);
const riverside = (x) => 14 + 2.6 * sin(0.12 * x) + sin(x * 0.26);
const northLane = (z) =>
  10.5 -
  6.2 * smooth((-z - 14) / 6) +
  6.2 * smooth((-z - 24) / 10) +
  1.4 * sin(z * 0.13);
const hillRoad = (x, z) =>
  min(
    abs(ringTrail(x, z)),
    x < 2 ? abs(abs(z) - riverside(x)) : 99,
    abs(x - westLane(z)) + 3 * smooth((abs(z) - 84) / 5),
    abs(x + 94.38 + 0.3 * clamp(z, -7, 7)) + 3 * smooth((abs(z) - 15) / 5),
    x < 15
      ? abs(abs(z) - 58 - 3.8 * sin(x * 0.103) - 1.9 * cos(x * 0.21)) +
          3 * smooth((-x - 79) / 6)
      : 99,
    z < -13 ? abs(x - northLane(z)) : 99,
  );
const bridgeX = (z) => 1.62 - 0.3 * z;
const path = (z) =>
  z > 5
    ? 0.12 - 1.11 * sin((z - 5) * 0.243) + 0.55 * sin((z - 5) * 0.46)
    : z < -5
      ? 3.12 + 7.88 * smooth((-z - 5) / 14) + 1.03 * sin((-z - 5) * 0.36)
      : bridgeX(z);
const lilyTrail = (z) =>
  18.45 + 0.25 * sin((z - 14) * 0.7) - 1.94 * smooth((z - 17.5) / 7);
const road = (x, z) =>
  min(
    hillRoad(x, z),
    abs(x - path(z)) * (z < -6 ? 0.83 : 1),
    // A fork in the starting path leads down to the first lily. Carve
    // both banks so the route continues towards the coastal trail.
    x > -1 && x < 5 ? 1.32 * abs(z - 13.68 + 0.29 * sin(0.94 * x)) : 99,
    x > 14 && x < 21
      ? 1.37 * abs(x - lilyTrail(z)) + max(0, 14.1 - z, z - 25.5)
      : 99,
    x > 2 ? abs(z + 6.6 + 1.7 * sin(x * 0.38)) : 99,
    z < -6 ? abs(x - shore(z) + 5.24 + 0.28 * sin(z * 0.53)) + 0.31 : 99,
    // Take the south trail around the lake to the coastal meadow.
    x > 0
      ? abs(
          z -
            20 -
            2 * cos(x * 0.29) -
            7.7 * smooth((x - 1) / 8) * smooth((21 - x) / 7),
        )
      : 99,
  );
// The trail tucks under the bridge landing and tapers at the lookouts.
// Keep the planting margin clear so the walkers can see out to sea.
function trailWidth(x, z) {
  const underDeck =
    smooth((bridgeEnd - 0.41 - abs(along(x, z))) / 1.49) *
    (1 - smooth((abs(across(x, z)) - 2) / 1.5));
  return min(
    3,
    beaconPath(x, z) * 1.13,
    road(x, z) +
      2.12 * max(underDeck, smooth((5.06 - abs(z)) / 1.49)) +
      2.4 * smooth((4.92 - shore(z) + x) / 2.26) +
      2.8 * smooth((hypot(x, z) - 112) / 5),
  );
}
// The pond and river share one surface at sea level. The leaf positions
// also drive the little pools of shade and skirts of foam on that surface.
const lilyPond = { x: 10.85, z: 15.6, width: 7.24, depth: 7.6 };
// The open-air stage meets the path around the south bank. Its shallow
// timber lip, planting clearance and editor footprint use one outline.
const balletSite = {
  x: 12,
  z: 28.5,
  radius: 3.32,
  y: 0.24,
  covers(x, z, padding = 0) {
    return (
      (x - this.x) ** 2 + (z - this.z) ** 2 <= (this.radius + padding) ** 2
    );
  },
};
// An upland tarn south of the pavilion. The mesh, skates and landscaping
// all follow the same shore, including the little coves between the firs.
const icePond = {
  x: -2,
  z: 104,
  y: 1.58,
  aspect: 0.88,
  radius(a) {
    return (
      9.96 + 0.42 * sin(3 * a + 0.9) + 0.25 * sin(5 * a) + 0.14 * cos(8 * a)
    );
  },
  edge(x, z) {
    const u = x - this.x,
      v = (z - this.z) / this.aspect;
    if (abs(u) > 20 || abs(v) > 20) return Infinity;
    return hypot(u, v) - this.radius(Math.atan2(v, u));
  },
  covers(x, z, pad = 0) {
    return (
      abs(z - this.z) < 10 + pad &&
      abs(x - this.x) < 11 + pad &&
      this.edge(x, z) <= pad
    );
  },
  onIce(p) {
    return abs(p.y - this.y) < 0.055 && this.covers(p.x, p.z);
  },
};
// The sauna looks north across the skating pond. Local +z is the porch.
const saunaSite = {
  x: -1.75,
  z: 118.75,
  y: 1.75,
  covers(x, z, pad = 0) {
    return abs(x - this.x) <= 2.62 + pad && abs(z - this.z) <= 2.04 + pad;
  },
  inside(p) {
    return this.covers(p.x, p.z, -0.13) && abs(p.y - this.y) < 0.62;
  },
  porch(p) {
    const v = this.z - p.z;
    return (
      abs(p.x - this.x) < 1.17 &&
      v >= 1.91 &&
      v < 5.68 &&
      abs(p.y - this.y) < 0.36
    );
  },
};
const lilyPads = [
  // x, z, radius, rotation
  [5.52, 13.7, 0.83, 1.3],
  [7.49, 12.71, 0.94, -1.7],
  [9.77, 11.99, 1.02, 2.25],
  [11.9, 12.9, 0.9, -2.16],
  [13.96, 13.82, 0.86, 0.57],
  [16.29, 14.24, 0.94, 1.86],
];
function pondRadius(a) {
  return (
    1 + 0.045 * sin(3 * a - 0.5) + 0.032 * cos(5 * a + 0.6) + 0.018 * sin(8 * a)
  );
}
function pondEdge(x, z) {
  const u = (x - lilyPond.x) / lilyPond.width,
    v = (z - lilyPond.z) / lilyPond.depth;
  if (abs(u) > 2 || abs(v) > 2) return Infinity;
  return (hypot(u, v) - pondRadius(Math.atan2(v, u))) * lilyPond.depth;
}
// Two gently curved channels wrap around the old birch and rejoin the
// river upstream and downstream. Round the corners where the waters meet.
function channelDistance(x, z) {
  const t = clamp(z, 1, 11);
  const west = hypot(x - 6.64 + 0.47 * sin(0.66 * t), z - t) - 1.56;
  const east = hypot(x - 13.62 - 0.51 * cos(0.64 * t), z - t) - 1.78;
  return min(west, east);
}
function bankDistance(x, z) {
  if (x < -0.5 || x > 23 || z < -5 || z > 28) return Infinity;
  const edge = pondEdge(x, z);
  if (z > 16) return edge;
  const channel = channelDistance(x, z);
  return (
    min(edge, channel) - 0.26 * max(0, 1 - abs(edge - channel) / 1.04) ** 2
  );
}
// The house, garden, and the three decks need level landings. Ease into
// each one well outside its footprint, so none of them sits on a lip.
const frontLawn = { x: 13, z: -9, y: 0.19 };
const lawnEdge = (x, z) =>
  max(abs(x - frontLawn.x) - 4.17, abs(z - frontLawn.z) - 3.17);
const along = (x, z) => z - ((x - nearestBridge(x) - bridgeX(z)) * 0.3) / 1.09;
const across = (x, z) => (x - nearestBridge(x) - bridgeX(z)) / Math.sqrt(1.09);
const bridgeEnd = 7.62,
  landingHeight = 0.49;
const onBridge = (x, z) =>
  abs(across(x, z)) < 1.825 && abs(along(x, z)) < bridgeEnd;
// A broad middle with softened transitions to the planks at both ends.
// The same curve drives the boards, railings, collision and camera.
function span(z) {
  const shoulder = 0.57,
    t = min(bridgeEnd, abs(z)),
    d = bridgeEnd - t;
  const rise =
    t < shoulder
      ? bridgeEnd - shoulder - (t * t) / (2 * shoulder)
      : d < shoulder
        ? (d * d) / (2 * shoulder)
        : d - shoulder / 2;
  return landingHeight + (1.525 * rise) / (bridgeEnd - shoulder);
}
function profile(x, z) {
  const radius = hypot(x, z);
  // Long, low folds keep the view gently rolling across the fields.
  const roll =
    0.54 * sin(0.074 * x + 0.054 * z) +
    0.46 * cos(0.091 * z - 0.039 * x) +
    0.31 * sin(0.136 * x - 0.092 * z) +
    0.58 * (noise(0.037 * x, 0.037 * z) - 0.5);
  const fields = 1.04 + 0.29 * roll;
  const pasture = 2.55 + roll + 1.25 * smooth((radius - 100) / 32);
  let y = fields + (pasture - fields) * smooth((radius - 20) / 35);
  for (const [u, v] of millSites) {
    const d = hypot(x - u, z - v);
    if (d < 18) {
      const pad = u > 0 ? 1.37 : 2.55;
      y += (pad - y) * (1 - smooth((d - 3.8) / 14));
    }
  }
  // Take the lower profile at the water's edge. The pond, channels and
  // river stay at the same sea level right through their junctions.
  const bank = min(
    abs(z - river(x)) - 3.24,
    shore(z) - x - 0.86,
    bankDistance(x, z),
  );
  const beach = bank * 0.133;
  const overlap = max(0, 0.27 - abs(y - beach));
  y = min(y, beach) - (overlap * overlap) / (4 * 0.27);
  const house = hypot(x - 11, z + 22);
  if (house < 11) y += (0.79 - y) * (1 - smooth((house - 4.45) / 6.55));
  const lawn = lawnEdge(x, z);
  if (lawn < 4.2) y += (frontLawn.y - y) * (1 - smooth((lawn - 0.4) / 3.8));
  if (abs(z) < 15) {
    const distance = max(
      abs(across(x, z)) - 2.22,
      abs(abs(along(x, z)) - bridgeEnd) - 0.72,
    );
    if (distance < 2.95)
      y += (landingHeight - y) * (1 - smooth((distance + 0.18) / 3.13));
  }
  if (x > 23 && abs(z - originalBeaconSite.z) < 20) {
    // Roll the flat doorstep into a gently scalloped beach. Using the
    // main mesh keeps the render, swimming and both players' feet in sync.
    const u = x - originalBeaconSite.x,
      v = z - originalBeaconSite.z,
      d = hypot(u, v);
    const edge =
      (0.48 * sin(0.59 * u + 0.21 * v) + 0.39 * cos(0.42 * v - 0.29 * u)) *
      smooth((d - 5) / 4);
    const r = max(0, d + edge - 3.52);
    y = max(
      y,
      originalBeaconSite.floor - 0.133 * (r < 1.6 ? (r * r) / 3.2 : r - 0.8),
    );
  }
  return max(-1.22, y);
}

// Grade the mesh once at load time. Limiting the height change along
// both axes bounds the slope on both triangles of every half-unit square,
// including diagonals where the profiles for two landmarks meet.
function grades(width, height, x0, z0, step) {
  const stride = width + 1,
    values = new Float32Array(stride * (height + 1));
  for (let j = 0, k = 0; j <= height; j++)
    for (let i = 0; i <= width; i++)
      values[k++] = profile(x0 + i * step, z0 + j * step);
  // Soften the joins. Keep the border samples in their own rows.
  const tmp = new Float32Array(values.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < values.length; i++) {
      const col = i % stride;
      tmp[i] =
        col === 0 || col === width
          ? values[i]
          : (values[i - 1] + 2 * values[i] + values[i + 1]) * 0.25;
    }
    for (let i = stride; i < values.length - stride; i++)
      values[i] = (tmp[i - stride] + 2 * tmp[i] + tmp[i + stride]) * 0.25;
  }
  for (let row = 0; row <= height; row++) {
    const z = z0 + row * step;
    if (abs(z - icePond.z) < 18) {
      for (let col = 0; col <= width; col++) {
        const d = icePond.edge(x0 + col * step, z);
        if (d > 8) continue;
        const k = row * stride + col;
        values[k] += (icePond.y - values[k]) * (1 - smooth((d - 1.55) / 6.45));
      }
    }
    if (abs(z - saunaSite.z) <= 3) {
      for (let col = 0; col <= width; col++)
        if (saunaSite.covers(x0 + col * step, z, 0.93))
          values[row * stride + col] = saunaSite.y;
    }
    if (abs(z - balletSite.z) < 4) {
      for (let col = 0; col <= width; col++)
        if (balletSite.covers(x0 + col * step, z, 0.58))
          values[row * stride + col] = balletSite.y - 0.046;
    }
    if (abs(z) > 13) continue;
    for (let col = 0; col <= width; col++) {
      const i = row * stride + col,
        x = x0 + col * step;
      if (lawnEdge(x, z) <= 0) values[i] = frontLawn.y;
      if (abs(abs(along(x, z)) - bridgeEnd) < 0.66 && abs(across(x, z)) < 2.48)
        values[i] = landingHeight;
    }
  }
  return smoothGrades(values, width, height, step);
}
function smoothGrades(values, width, height, step) {
  const stride = width + 1;
  const rise = 0.139 * step,
    diagonal = rise * Math.SQRT2;
  for (const direction of [1, -1]) {
    for (let row = 0; row <= height; row++) {
      const start = (direction > 0 ? row : height - row) * stride;
      for (let col = 0; col <= width; col++) {
        const i = start + (direction > 0 ? col : width - col);
        if (col) values[i] = min(values[i], values[i - direction] + rise);
        if (row) {
          const prev = i - direction * stride;
          values[i] = min(values[i], values[prev] + rise);
          if (col)
            values[i] = min(values[i], values[prev - direction] + diagonal);
          if (col < width)
            values[i] = min(values[i], values[prev + direction] + diagonal);
        }
      }
    }
  }
  return values;
}
// Feet use the upper deck. A swimmer already in the river continues
// beneath the arch, including when both players share the same x and z.
const terrainFloor = (x, z, swimming = false) =>
  coast.pier(x, z)
    ? max(0.34, ground(x, z))
    : !swimming && onBridge(x, z)
      ? span(along(x, z))
      : balletSite.covers(x, z)
        ? balletSite.y
        : saunaSite.covers(x, z, 0.43)
          ? saunaSite.y + 0.045
          : max(0, ground(x, z));
function floor(x, z, swimming = false, from = Infinity) {
  const base = terrainFloor(x, z, swimming);
  return voxels.footing(x, z, base, from) ?? base;
}
// Successive upholstered ridges. Each crest has its own outline and colour,
// with a low saddle in the middle to frame the moon over the bridge.
function hills() {
  const pos = [],
    tint = [],
    indices = [];
  const columns = 336;
  // Small groves trace the crests beyond the explorable forest. They
  // share one silhouette and vary according to the slope beneath them.
  const copse = new T.SphereGeometry(1, 7, 5),
    bud = copse.attributes.position;
  for (let i = 0; i < bud.count; i++) {
    const h = bud.getY(i);
    bud.setXYZ(
      i,
      bud.getX(i) * (1 - 0.21 * h),
      h,
      bud.getZ(i) * (1 - 0.21 * h),
    );
  }
  copse.computeVertexNormals();
  copse.spray = new T.MeshLambertMaterial();
  for (const [radius, rise, width, foot, crown] of [
    [179, 27, 24, 0x367450, 0x9cc661],
    [202, 35, 29, 0x286463, 0x6ab492],
    [230, 49, 40, 0x346386, 0x95c6d5],
  ]) {
    for (let i = 0; i <= columns; i++) {
      const a = (i * tau) / columns;
      const dx = sin(a),
        dz = -cos(a);
      const n = noise(dx * 6 + radius, dz * 6);
      const h =
        rise * (0.56 + 0.48 * n + 0.14 * noise(dx * 20, dz * 20 + radius));
      const crest = radius + 4 * sin(6 * a + radius) + 3 * n;
      const saddle = 0.64 + 0.36 * smooth(abs(dx + 0.021) / 0.29);
      const end = 1 - smooth((dx - 0.055) / 0.39);
      for (let j = 0; j <= 20; j++) {
        const t = (j - 10) * 0.1;
        const r = crest + width * t;
        const x = dx * r,
          z = dz * r;
        const fold = noise(x * 0.088, z * 0.088);
        const cushion = 1 - smooth(abs(t));
        const y = -3 + (3 + h * saddle) * end * cushion * (0.92 + 0.19 * fold);
        if (
          radius === 179 &&
          i < columns &&
          j >= 7 &&
          j <= 10 &&
          fold > 0.6 &&
          y > 6.1
        ) {
          const r = 0.44 + 1.23 * noise(x * 0.66, z * 0.57);
          const warmth = noise(z * 0.41, x * 0.33);
          stamp(
            copse,
            rgb(0x356856).lerp(rgb(0x83a449), warmth),
            x,
            y + r * 0.26,
            z,
            r * 0.96,
            r * (1.51 - 0.7 * warmth),
            r * 0.89,
          );
        }
        const col = rgb(foot).lerp(
          rgb(crown),
          smooth(cushion * 0.56 + fold * 0.94 - 0.31),
        );
        const k = pos.length / 3;
        pos.push(x, y, z);
        tint.push(
          ...col
            .multiplyScalar(0.84 + 0.2 * noise(0.25 * x, 0.25 * z))
            .toArray(),
        );
        if (i && j) indices.push(k - 22, k - 1, k, k - 22, k, k - 21);
      }
    }
  }
  const ridgeGeo = new T.BufferGeometry();
  ridgeGeo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  ridgeGeo.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  ridgeGeo.setIndex(indices);
  ridgeGeo.computeVertexNormals();
  const range = mesh(
    scene,
    ridgeGeo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    0,
    0,
    0,
  );
  range.castShadow = range.receiveShadow = false;
}
hills();
// All objects in contact with the earth contribute a penumbra to this map.
const shadeSize = 2048,
  shadeData = new Uint8Array(shadeSize * shadeSize).fill(255);
const groundShade = new T.DataTexture(
  shadeData,
  shadeSize,
  shadeSize,
  T.RedFormat,
);
groundShade.magFilter = groundShade.minFilter = T.LinearFilter;
groundShade.needsUpdate = true;
// A trunk and its canopy each stamp the soil. Replay only the changed
// rectangles in the original order, preserving overlaps and exact undo.
const shadePools = [];
function refreshTreeShade(changes) {
  // On room entry, many transplants can arrive together.
  if (changes.length > 8) {
    shadeData.fill(255);
    for (const entry of shadePools) if (!entry.hidden) shadePool(entry);
  } else
    for (const { x, z, r } of changes) {
      const x0 = max(0, Math.floor(shadeSize / 2 + (x - r) * 6.4) - 1),
        x1 = min(shadeSize - 1, Math.ceil(shadeSize / 2 + (x + r) * 6.4) + 1),
        z0 = max(0, Math.floor(shadeSize / 2 + (z - r) * 6.4) - 1),
        z1 = min(shadeSize - 1, Math.ceil(shadeSize / 2 + (z + r) * 6.4) + 1);
      for (let j = z0; j <= z1; j++)
        shadeData.fill(255, j * shadeSize + x0, j * shadeSize + x1 + 1);
      for (const entry of shadePools)
        if (
          !entry.hidden &&
          abs(entry.x - x) < r + entry.r + 0.6 &&
          abs(entry.z - z) < r + entry.r + 0.6
        )
          shadePool(entry, x0, x1, z0, z1);
    }
  groundShade.needsUpdate = true;
}
function pool(x, z, r, density = 0.5) {
  const entry = { x, z, r, density, hidden: false };
  shadePools.push(entry);
  shadePool(entry);
  return entry;
}
function shadePool(
  { x, z, r, density },
  x0 = 0,
  x1 = shadeSize - 1,
  z0 = 0,
  z1 = shadeSize - 1,
) {
  const a = shadeSize / 2 + x * 6.4,
    b = shadeSize / 2 + z * 6.4,
    R = max(1, r * 6.4);
  for (let j = max(z0, Math.floor(b - R)); j <= min(z1, b + R); j++)
    for (let i = max(x0, Math.floor(a - R)); i <= min(x1, a + R); i++) {
      const ds = ((i - a) ** 2 + (j - b) ** 2) / (R * R);
      if (ds < 1) shadeData[i + shadeSize * j] *= 1 - density * (1 - ds) ** 2;
    }
}
const contact = [{ value: vec() }, { value: vec(300, 300, 300) }];
// The same low, soft shadows follow the soles from dirt onto the raised deck.
const footfalls = {
  value: Array.from({ length: 4 }, () => vec(300, 300, 300)),
};
const contactShader = `
  uniform vec3 foot1,foot2,footfalls[4];
  float occlusionAt(vec3 p){
    const float rigScale=${puppetScale};
    vec3 a=(p-foot1)/rigScale, b=(p-foot2)/rigScale;
    float torso=min(dot(a,a),dot(b,b));
    if(torso>2.25) return 1.;
    float heel=1.;
    for (int i=0;i<4;i++){
      vec3 delta=(p-footfalls[i])/rigScale;
      delta.y*=2.6;
      heel=min(heel,dot(delta,delta));
    }
    return (1.-.61*exp(-torso*3.4))*(1.-.69*exp(-heel*19.));
  }
`;
// Moving a building only changes these three coordinates. Compute the soft
// penumbrae on terrain vertices so they don't cost a separate draw call.
const buildingShade = {
  value: [
    new T.Vector2(11, -22),
    new T.Vector2(11, -17.4),
    new T.Vector2(40, -59),
  ],
};
function soil() {
  // One texel per square. Its four channels represent grass, sand, dirt
  // and cobbles. Linear filtering gives a rounded border between strokes.
  const surfaces = new Uint8Array(320 * 320 * 4);
  const surfaceMap = new T.DataTexture(surfaces, 320, 320);
  surfaceMap.magFilter = surfaceMap.minFilter = T.LinearFilter;
  surfaceMap.needsUpdate = true;
  const hasPaint = { value: false };
  const terrain = new T.PlaneGeometry(320, 320, 640, 640).rotateX(-PI / 2);
  const p = terrain.attributes.position,
    cols = new Float32Array(p.count * 3);
  const { widthSegments: width, heightSegments: height } = terrain.parameters;
  const stride = width + 1,
    x0 = p.getX(0),
    z0 = p.getZ(0),
    step = p.getX(1) - x0;
  const original = grades(width, height, x0, z0, step);
  const previous = smoothGrades(
    coast.sculpt(original, width, height, x0, z0, step),
    width,
    height,
    step,
  );
  const priorChart = smoothGrades(
    atlas.shape(original, previous, width, height, x0, z0, step),
    width,
    height,
    step,
  );
  const chart = atlas.extend(priorChart.slice());
  const elevations = chart.slice();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = elevations[i];
    p.setY(i, y - 16 * smooth((hypot(x, z) - 156) / 4));
    cols[i * 3] = min(atlas.distance(x, z), x > 26 ? 3 : trailWidth(x, z));
    cols[i * 3 + 1] = noise(x * 0.17, z * 0.17);
    cols[i * 3 + 2] = smooth((y + 0.019) / 0.163);
  }
  terrain.setAttribute("color", new T.BufferAttribute(cols, 3));
  terrain.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    roughness: 0.96,
    vertexColors: true,
  });
  mat.onBeforeCompile = (shader) => {
    prepareTide();
    Object.assign(shader.uniforms, {
      ...tideUniforms,
      buildingShade,
      surfaceMap: { value: surfaceMap },
      hasPaint,
      foot1: contact[0],
      foot2: contact[1],
      footfalls,
    });
    shader.vertexShader =
      `varying vec3 location; varying float slope;
       varying float underBuilding;
       uniform vec2 buildingShade[3];
       float shadowPool(vec2 p, float radius, float density) {
         float edge=max(0.,1.-dot(p,p)/(radius*radius));
         return 1.-density*edge*edge;
       }
      ` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        location=position; slope=normal.y;
        underBuilding=shadowPool(position.xz-buildingShade[0],6.689,.975)
          *shadowPool(position.xz-buildingShade[1],2.93,.89)
          *shadowPool(position.xz-buildingShade[2],3.86,.83);`,
      );
    shader.fragmentShader =
      `varying vec3 location; varying float slope;
    varying float underBuilding;
    uniform sampler2D surfaceMap;
    uniform bool hasPaint;
    ${tideShader}
    ${contactShader}
    ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      // Feed vertical distance into the lookup too, so steep banks get
      // the same short nap as the meadow instead of stretched stripes.
      vec2 uv=location.xz+location.y*vec2(.21,.33);
      vec3 broad=texture2D(grainMap,uv*.068).rgb;
      vec3 nap=texture2D(grainMap,uv*.381).rgb;
      vec3 fuzz=texture2D(grainMap,uv*vec2(.73,1.52)).rgb;
      float edge=vColor.r+(broad.r-.5)*.8+(nap.r-.5)*.44+(broad.g-.5)*.111;
      float turf=smoothstep(1.16,1.56,edge);
      float shoulder=smoothstep(.72,1.23,edge)*(1.-turf);
      float tuft=smoothstep(.35,.8,broad.r*.52+vColor.g*.36+nap.r*.26);
      vec3 grass=mix(vec3(.073,.21,.046),vec3(.412,.588,.105),tuft);
      // Heather beyond the north fields and warm, honey-coloured southern downs.
      grass=mix(grass,vec3(.46,.29,.51)*(.5+tuft*.94),.56*smoothstep(43.,80.,-location.z)*smoothstep(.2,.8,broad.r));
      grass=mix(grass,vec3(.74,.49,.114)*(.52+tuft*.8),.54*smoothstep(43.,78.,location.z));
      vec3 sand=mix(vec3(.47,.223,.126),vec3(.92,.637,.386),
          smoothstep(.16,.76,.61*broad.r+.32*nap.r+.1*nap.g));
      sand*=1.-.16*shoulder;
      grass+=vec3(.125,.111,.008)*(1.-smoothstep(1.38,1.77,edge));
      float canopy=texture2D(shadeMap,.5+location.xz/320.).r;
      float shade=canopy*underBuilding;
      float fleck=.67*nap.g+.33*fuzz.g;
      float value=.735+.182*nap.r+.131*fleck+.108*fuzz.b+.089*broad.g;
      // Wet umber at the water, pale moss at the high tide mark.
      vec3 mud=mix(vec3(.317,.244,.157),vec3(.618,.473,.284),broad.r);
      float beach=smoothstep(.072,.299,location.y+.165*(broad.b-.5)+.043*(nap.g-.5));
      vec3 strand=mix(vec3(.94,.655,.387),vec3(1.,.876,.617),.45*nap.b+.55*broad.r);
      diffuseColor.rgb=mix(mud,mix(strand,mix(sand,grass,turf),beach),vColor.b);
      float rockFace=1.-smoothstep(.38,.64,slope+.23*(broad.r-.5));
      vec3 bluff=mix(vec3(.276,.243,.281), vec3(.45,.358,.30),nap.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,bluff,rockFace*vColor.b);
      diffuseColor.rgb*=value*(.15+.85*shade)*(1.-turf*.31);
      if (hasPaint) {
        vec2 at=location.xz+(broad.rg-.5)*.084+(nap.rg-.5)*.042;
        vec4 weights=texture2D(surfaceMap,(at+160.5)/320.);
        float cover=dot(weights,vec4(1.));
        if(cover>.18){
          vec3 moss=mix(vec3(.096,.26,.048),vec3(.39,.61,.124),tuft)*.76;
          vec3 beach=mix(vec3(.70,.40,.19),vec3(1.,.844,.535),broad.r);
          vec3 trail=mix(vec3(.34,.146,.069),vec3(.81,.47,.216),broad.r);
          vec3 stone=vec3(0.);
          if(weights.w>0.){
            // Stagger the stepping stones. A rolled edge, a shallow lip of
            // reflected light and a little variation keep each one distinct.
            vec2 field=at*vec2(1.72,2.4);
            field.x+=.5*mod(floor(field.y),2.);
            vec2 slab=fract(field)-.5;
            vec2 roundEdge=max(abs(slab)-vec2(.26,.17),vec2(0.));
            float d=length(roundEdge*vec2(1.42,1.))+(nap.b-.5)*.032;
            float roundness=1.-smoothstep(.15,.32,d);
            vec3 biscuit=mix(vec3(.48,.35,.29),vec3(.92,.762,.58),
              clamp(.5+(broad.r-.5)*.8+(nap.b-.5)*.45-.27*slab.y,0.,1.));
            biscuit*=.81+.24*roundness-.17*slab.y;
            stone=mix(vec3(.227,.151,.10),biscuit,1.-smoothstep(.252,.322,d));
          }
          vec3 color=(weights.r*moss+weights.g*beach+weights.b*trail+weights.a*stone)/cover;
          color*=value*(.15+.85*shade);
          diffuseColor.rgb=mix(diffuseColor.rgb,color,smoothstep(.22,.71,cover));
        }
      }
      float contactShade=occlusionAt(location);
      diffuseColor.rgb*=contactShade;
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `// Let the moving edge travel over the sand past the water plane.
        if(abs(location.y)<.155){
          float wet=1.-smoothstep(.034,.155,abs(location.y));
          outgoingLight=mix(outgoingLight,shoreWash(location.xz,canopy)*contactShade,wet);
        }
        #include <opaque_fragment>`,
        );
  };
  const point = vec();
  const chunks = groundChunks(terrain, mat, x0, z0);
  // Collision, soil previews and placement sample the same two triangles.
  function sample(array, components = 1, offset = 0) {
    return function surfaceHeight(x, z) {
      const col = (x - x0) / step,
        row = (z - z0) / step;
      if (col < 0 || row < 0 || col >= width || row >= height)
        return profile(x, z);
      const i = Math.floor(col),
        j = Math.floor(row),
        k = (j * stride + i) * components + offset;
      const u = col - i,
        v = row - j;
      const a = array[k + components],
        b = array[k + stride * components];
      if (u + v <= 1) return (1 - u - v) * array[k] + a * u + b * v;
      return (
        (u + v - 1) * array[k + (stride + 1) * components] +
        a * (1 - v) +
        b * (1 - u)
      );
    };
  }
  const heritage = sample(original),
    former = sample(previous),
    natural = sample(chart),
    base = sample(elevations),
    surface = sample(p.array, 3, 1);
  function open(x, z, y) {
    return (
      y >= 0.115 &&
      !(
        abs(z) < 11 &&
        abs(across(x, z)) < 2.55 &&
        abs(along(x, z)) < bridgeEnd + 0.75
      ) &&
      lawnEdge(x, z) > 0.05
    );
  }
  const sculptable = (x, z) =>
    inValley(x, z) &&
    !coast.pier(x, z, 0.6) &&
    !atlas.covers(x, z, 0.65) &&
    !balletSite.covers(x, z, 0.71) &&
    !icePond.covers(x, z, 2) &&
    !saunaSite.covers(x, z, 1) &&
    open(x, z, 1);
  const editable = (x, z) => sculptable(x, z) && base(x, z) >= 0.115;
  const key = (x, z) => x + 160 + (z + 160) * 320;
  const X = (k) => (k % 320) - 160,
    Z = (k) => Math.floor(k / 320) - 160;

  // Brush kernels share their shoulders between neighboring squares. The
  // center flattens at half a diagonal, so a filled plateau has no dimples.
  const skirts = [];
  const radius = 8; // half-unit vertex samples, plus a final slope to zero
  for (let layer = 1; layer <= 5; layer++) {
    const skirt = (skirts[layer] = []);
    const extent = 2.6 + 0.38 * layer;
    for (let j = -radius; j <= radius; j++)
      for (let i = -radius; i <= radius; i++) {
        const d = hypot(i, j) * step;
        if (d < extent)
          skirt.push({
            i,
            j,
            offset: j * stride + i,
            rise: 0.22 * layer * (1 - smooth((d - 0.71) / (extent - 0.71))),
          });
      }
  }
  let lifted, lowered, graded, previewHeight, fixed;
  let committed = new Map(),
    predicted = new Map();
  // Obstacles with a movable root follow the terrain. Preserve the footing
  // under the fixed windmills, signposts and story props at a brush edge.
  function prepareGround() {
    lifted = elevations.slice();
    lowered = elevations.slice();
    // The dry slope solver reads a halo from the last pass. Keep the final
    // shore cut separate so a canal never bleeds into that solver on the
    // next stroke or makes a saved layout depend on its editing history.
    graded = elevations.slice();
    previewHeight = sample(graded);
    fixed = new Uint8Array(p.count);
    for (const pier of coast.piers) {
      if (!pier.active) continue;
      const a = (pier.x - x0) / step,
        b = (pier.z - z0) / step;
      for (let j = b - 8; j <= b + 8; j++)
        for (let i = a - 8; i <= a + 8; i++) {
          if (pier.covers(x0 + i * step, z0 + j * step, 0.22))
            fixed[j * stride + i] = 1;
        }
    }
    for (const entry of [
      ...obstacles,
      ...lowObstacles,
      [balletSite.x, balletSite.z, balletSite.radius],
      [icePond.x, icePond.z, 12.35],
      [saunaSite.x, saunaSite.z, 3.8],
    ]) {
      if (entry.landmark || entry.gardenPiece || entry.treeId || entry.rooted)
        continue;
      const [x, z, r] = entry;
      const reach = r + 0.74;
      const first = max(0, Math.floor((x - reach - x0) / step)),
        last = min(width, Math.ceil((x + reach - x0) / step));
      for (
        let j = max(0, Math.floor((z - reach - z0) / step));
        j <= min(height, Math.ceil((z + reach - z0) / step));
        j++
      ) {
        for (let i = first; i <= last; i++)
          if ((x0 + i * step - x) ** 2 + (z0 + j * step - z) ** 2 <= reach ** 2)
            fixed[j * stride + i] = 1;
      }
    }
  }
  function decode(cells) {
    const map = new Map();
    for (const id in cells) {
      const pair = cells[id];
      if (!pair || (!pair[0] && !pair[1] && pair[2] == null)) continue;
      const split = id.indexOf(","),
        x = Number(id.slice(0, split)),
        z = Number(id.slice(split + 1));
      if (
        split > 0 &&
        Number.isInteger(x) &&
        Number.isInteger(z) &&
        (pair[2] == null ? editable(x, z) : sculptable(x, z))
      )
        map.set(
          key(x, z),
          ((pair[2] == null ? pair[0] : 32 + pair[2]) << 3) | pair[1],
        );
    }
    return map;
  }

  // Work only where a stroke changes elevations. 1/2-unit terrain samples
  // are shared between the draw patches, including normals along their edges.
  function emptyBounds() {
    return { l: width, r: -1, t: height, b: -1 };
  }
  function include(box, x, z) {
    box.l = min(box.l, x);
    box.r = max(box.r, x);
    box.t = min(box.t, z);
    box.b = max(box.b, z);
  }
  function difference(a, b) {
    const box = emptyBounds();
    for (const [id, v] of a)
      if (v >> 3 !== b.get(id) >> 3)
        include(box, (X(id) - x0) / step, (Z(id) - z0) / step);
    for (const [id, v] of b)
      if (v >> 3 && !a.has(id))
        include(box, (X(id) - x0) / step, (Z(id) - z0) / step);
    return box.r < 0 ? null : box;
  }

  // Clamp every half-step in x and z, including when a high patch touches
  // a hollow. The diagonal gradient is at most sqrt(2)*.147, below 12°.
  // Grade cuts first. Then additions can never pull protected ground down.
  function grade(values, cut, l, r, t, b) {
    const rise = 0.147 * step,
      diag = rise * Math.SQRT2;
    for (const dir of [1, -1]) {
      const dz = dir * stride;
      for (let row = 0; row <= b - t; row++) {
        const j = dir > 0 ? t + row : b - row;
        let k = j * stride + (dir > 0 ? l : r);
        for (let i = 0; i <= r - l; i++, k += dir) {
          const prev = k - dz;
          if (cut)
            values[k] = max(
              values[k],
              max(values[k - dir], values[prev]) - rise,
              max(values[prev - 1], values[prev + 1]) - diag,
            );
          else
            values[k] = min(
              values[k],
              min(values[k - dir], values[prev]) + rise,
              min(values[prev - 1], values[prev + 1]) + diag,
            );
        }
      }
    }
  }
  // Existing elevations constrain the outer rim. If the rim itself changes
  // on a long continuous slope, grow this working rectangle and grade again.
  const edge = new Float32Array(4 * (width + height + 2));
  function rim(l, r, t, b, compare) {
    let n = 0,
      moved = false;
    function take(k) {
      if (compare && (edge[n] !== lifted[k] || edge[n + 1] !== lowered[k]))
        moved = true;
      edge[n++] = lifted[k];
      edge[n++] = lowered[k];
    }
    for (let i = l; i <= r; i++) {
      take(t * stride + i);
      take(b * stride + i);
    }
    for (let j = t + 1; j < b; j++) {
      take(j * stride + l);
      take(j * stride + r);
    }
    return moved;
  }
  let pending = emptyBounds();
  // Sea-relative columns can cross the tide line in either direction.
  // A shared half-step interpolates neighbouring voxel tops. Let the bank
  // taper into the old mesh over four squares, leaving fixed sites intact.
  // Independent of the traversal order, including along negative chunk edges.
  let weights = new Uint8Array(0),
    ties,
    targets;
  function banks(next, l, r, t, b) {
    const area = (r - l + 1) * (b - t + 1);
    if (weights.length < area) {
      weights = new Uint8Array(area);
      ties = new Uint8Array(area);
      targets = new Float32Array(area);
    } else weights.fill(0, 0, area);
    for (const [id, v] of next) {
      const layer = (v >> 3) - 32;
      if (layer < -1) continue;
      const cx = (X(id) - x0) / step,
        cz = (Z(id) - z0) / step;
      if (
        cx + radius < l ||
        cx - radius > r ||
        cz + radius < t ||
        cz - radius > b
      )
        continue;
      // Accumulate in quarter levels. Integer sums produce exactly the
      // same seam even when two devices receive cells in different orders.
      const units = layer < 0 ? -3 : layer * 4;
      for (let j = max(t, cz - radius); j <= min(b, cz + radius); j++)
        for (let i = max(l, cx - radius); i <= min(r, cx + radius); i++) {
          const d2 = (j - cz) ** 2 + (i - cx) ** 2;
          if (d2 >= radius * radius) continue;
          const k = (j - t) * (r - l + 1) + i - l;
          // The nearest square wins. Average equally distant neighbours.
          const w = 1 + radius * radius - d2;
          if (w > weights[k]) {
            weights[k] = w;
            targets[k] = units;
            ties[k] = 1;
          } else if (w === weights[k]) {
            targets[k] += units;
            ties[k]++;
          }
        }
    }
    for (let j = t, k = 0; j <= b; j++)
      for (let i = l; i <= r; i++, k++) {
        if (!weights[k]) continue;
        const idx = j * stride + i,
          x = x0 + i * step,
          z = z0 + j * step;
        if (
          fixed[idx] ||
          !open(x, z, 1) ||
          (x + 0.85) ** 2 + (z - 13.8) ** 2 < 1.6
        )
          continue;
        const d = Math.sqrt(1 + radius * radius - weights[k]) * step;
        const base = lifted[idx],
          target = (0.055 * targets[k]) / ties[k];
        // Round the lip above and below the water, keeping a single square
        // wide enough to walk on or swim through.
        const shoulder = max(0, d - 0.45),
          rise = shoulder * 0.34;
        const limit = target + clamp(base - target, -rise, rise);
        graded[idx] = limit + (base - limit) * smooth((d - 0.55) / 3.45);
      }
  }
  function predict(next, diff = difference(next, predicted)) {
    if (!diff) return previewHeight || surface;
    if (!lifted) prepareGround();
    for (let halo = radius + 4; ; halo *= 2) {
      const l = max(1, diff.l - halo),
        r = min(width - 1, diff.r + halo),
        t = max(1, diff.t - halo),
        b = min(height - 1, diff.b + halo);
      rim(l, r, t, b, false);
      for (let j = t; j <= b; j++) {
        const start = j * stride + l;
        const values = elevations.subarray(start, j * stride + r + 1);
        lifted.set(values, start);
        lowered.set(values, start);
      }
      let cuts = false,
        absolute = false;
      for (const [id, value] of next) {
        const layer = value >> 3;
        if (!layer) continue;
        const col = (X(id) - x0) / step,
          row = (Z(id) - z0) / step;
        if (
          col + radius < l ||
          col - radius > r ||
          row + radius < t ||
          row - radius > b
        )
          continue;
        if (layer >= 31) {
          absolute = true;
          continue;
        }
        if (layer < 0) cuts = true;
        const center = col + row * stride;
        for (const brush of skirts[abs(layer)]) {
          const x = col + brush.i,
            z = row + brush.j;
          if (x < l || x > r || z < t || z > b) continue;
          const i = center + brush.offset;
          if (layer > 0) lifted[i] = max(lifted[i], elevations[i] + brush.rise);
          else
            lowered[i] = min(
              lowered[i],
              max(0.115, elevations[i] - brush.rise),
            );
        }
      }
      for (let j = t; j <= b; j++)
        for (let col = l; col <= r; col++) {
          const i = j * stride + col;
          if (fixed[i] || !open(x0 + col * step, z0 + j * step, elevations[i]))
            lifted[i] = lowered[i] = elevations[i];
        }
      if (cuts) {
        grade(lowered, true, l, r, t, b);
        for (let j = t; j <= b; j++)
          for (let i = j * stride + l; i <= j * stride + r; i++)
            lifted[i] += lowered[i] - elevations[i];
      }
      grade(lifted, false, l, r, t, b);
      if (!rim(l, r, t, b, true) || halo >= max(width, height)) {
        for (let row = t; row <= b; row++) {
          const begin = row * stride + l;
          graded.set(lifted.subarray(begin, row * stride + r + 1), begin);
        }
        if (absolute) banks(next, l, r, t, b);
        include(pending, l, t);
        include(pending, r, b);
        break;
      }
    }
    predicted = next;
    return previewHeight;
  }
  const changed = [],
    normals = terrain.attributes.normal;
  const left = new Int16Array(height + 1),
    right = new Int16Array(height + 1);
  function reshape(next) {
    predict(next);
    const { l, r, t, b } = pending;
    pending = emptyBounds();
    left.fill(width, t - 1, b + 2);
    right.fill(-1, t - 1, b + 2);
    for (let row = t; row <= b; row++) {
      let lo = width,
        hi = -1;
      // Keep the decorative falloff at the distant rim of the mesh when
      // two widely separated edits share the same bounding rectangle.
      const z = z0 + row * step;
      for (let i = l; i <= r; i++) {
        const k = row * stride + i;
        if (p.getY(k) === graded[k] || (x0 + i * step) ** 2 + z * z > 156 * 156)
          continue;
        p.setY(k, graded[k]);
        cols[k * 3 + 2] = smooth((graded[k] + 0.019) / 0.163);
        lo = min(lo, i);
        hi = i;
      }
      if (hi >= lo) {
        changed.push({
          x: x0 + lo * step,
          z: z0 + row * step,
          end: x0 + hi * step,
        });
        p.addUpdateRange((row * stride + lo) * 3, (hi - lo + 1) * 3);
        terrain.attributes.color.addUpdateRange(
          (row * stride + lo) * 3,
          (hi - lo + 1) * 3,
        );
        for (let j = row - 1; j <= row + 1; j++) {
          left[j] = min(left[j], lo - 1);
          right[j] = max(right[j], hi + 1);
        }
      }
    }
    if (!changed.length) return;
    // Each grid vertex shares six triangles. Recompute just their normals
    // and the one-ring border. The existing patch meshes share these arrays.
    for (let row = t - 1; row <= b + 1; row++) {
      const l = left[row],
        r = right[row];
      if (r < l) continue;
      for (let i = l; i <= r; i++) {
        const k = row * stride + i;
        const a = graded[k - 1],
          b = graded[k + 1],
          c = graded[k - stride],
          d = graded[k + stride];
        const e = graded[k - stride + 1],
          f = graded[k + stride - 1];
        const n = point
          .set(
            2 * (a - b) + c - e + f - d,
            6 * step,
            2 * (c - d) + e - b + a - f,
          )
          .normalize();
        normals.setXYZ(k, n.x, n.y, n.z);
      }
      normals.addUpdateRange((row * stride + l) * 3, (r - l + 1) * 3);
    }
    p.needsUpdate =
      normals.needsUpdate =
      terrain.attributes.color.needsUpdate =
        true;
    chunks.update(changed);
    refreshFoam(changed);
  }
  let protectedSites = "";
  function apply(cells, foundations = [], protectedBays = []) {
    changed.length = 0;
    const keySet =
      foundations.join(",") +
      (protectedBays.length ? "/" + protectedBays.join(",") : "");
    const reset = keySet !== protectedSites;
    if (reset) {
      protectedSites = keySet;
      const legacy = foundations.filter((c) => c < worldPlan.isleFlag);
      const recent = foundations
        .filter((c) => c >= worldPlan.isleFlag)
        .map((c) => c - worldPlan.isleFlag);
      atlas.protect(foundations);
      coast.protect(legacy);
      elevations.set(protectedBays.length ? priorChart : chart);
      if (protectedBays.length) atlas.extend(elevations, protectedBays);
      const preserve = (target, source, sites) =>
        coast.preserve(target, source, sites, stride, x0, z0, step, grade);
      preserve(elevations, original, legacy);
      if (recent.length) {
        // A garden could already span the two older maps.
        const source = legacy.length ? previous.slice() : previous;
        if (legacy.length) preserve(source, original, legacy);
        preserve(elevations, source, recent);
      }
      prepareGround();
      pending = emptyBounds();
    }
    const next = decode(cells);
    if (reset) predict(next, { l: 1, r: width - 1, t: 1, b: height - 1 });
    if (reset || difference(next, committed)) reshape(next);
    let paint = false,
      dirty = false;
    function dye(id, index) {
      const i = id * 4;
      surfaces.fill(0, i, i + 4);
      if (index) surfaces[i + index - 1] = 255;
      dirty = true;
    }
    for (const [id, v] of next) {
      const index = v & 7;
      if (index) paint = true;
      if (index !== (committed.get(id) & 7)) dye(id, index);
    }
    for (const [id, v] of committed) if (v & 7 && !next.has(id)) dye(id, 0);
    if (dirty) surfaceMap.needsUpdate = true;
    hasPaint.value = paint;
    committed = next;
  }
  return {
    surface,
    changed,
    heritage,
    former,
    natural,
    prior: sample(priorChart),
    base,
    editable,
    sculptable,
    focus: chunks.focus,
    apply,
    // Predictions reuse a scratch buffer. Sample the closure before
    // requesting the next stroke or applying the committed valley state.
    preview: (cells) => predict(decode(cells)),
    paint: (x, z) =>
      abs(x) > valleyRadius + 1 || abs(z) > valleyRadius + 1
        ? 0
        : committed.get(key(Math.round(x), Math.round(z))) & 7,
  };
}
const softGround = soil(),
  ground = softGround.surface,
  wildlifeGround = ground;
function border(x, z) {
  return 1.54 + 0.147 * sin(x * 1.67 + z * 2.43) + 0.098 * cos(z * 4.62);
}
function plantable(x, y, z) {
  return (
    y > 0.085 &&
    road(x, z) > border(x, z) &&
    hypot(x - 11, z + 22) > 3.4 &&
    !(abs(along(x, z)) < bridgeEnd + 0.18 && abs(across(x, z)) < 1.96)
  );
}
