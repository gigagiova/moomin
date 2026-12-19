// Quarter-round edges catch light on timber and trim.
function bevel(w, h, d, r) {
  const g = new T.BoxGeometry(w, h, d, 5, 5, 5);
  const p = g.attributes.position,
    n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = vec().fromBufferAttribute(p, i);
    const b = vec(
      Math.sign(v.x) * (w / 2 - r),
      Math.sign(v.y) * (h / 2 - r),
      Math.sign(v.z) * (d / 2 - r),
    );
    v.set(v.x / w, v.y / h, v.z / d);
    for (const key of ["x", "y", "z"]) v[key] -= Math.sign(v[key]) * 0.1;
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    b.addScaledVector(v, r);
    p.setXYZ(i, b.x, b.y, b.z);
  }
  return g;
}
function bridge() {
  const plank = bevel(3.64, 0.173, 0.298, 0.035),
    post = bevel(0.211, 1.52, 0.211, 0.041);
  plank.finish = new T.MeshStandardMaterial({ map: plankMap });
  for (let i = -18; i <= 18; i++) {
    const z = i * 0.295,
      x = bridgeX(z),
      y = span(z);
    stamp(
      plank,
      pick([0xc28b5b, 0xb87e4c, 0xcf945d, 0xc38953]),
      x,
      y - 0.091,
      z,
      1,
      1,
      1,
      0.31 * sin(0.294 * z),
      -0.291,
      0,
    );
    if (i % 6 === 0)
      for (let s of [-1, 1]) {
        const px = x + s * 1.63,
          pz = z + s * 0.489;
        stamp(post, timber, px, y + 0.342, pz, 1, 1, 1, 0, -0.291);
        stamp(cylinder, 0x542922, px, y + 1.09, pz, 0.152, 0.066, 0.152);
        if (abs(i) === 18) {
          tube(scene, 0x5d3530, px, y + 1.27, pz, 0.105, 0.376);
          tube(scene, glow, px, y + 1.339, pz, 0.13, 0.253);
          mesh(
            scene,
            new T.ConeGeometry(0.204, 0.143, 20),
            0x6a3b2b,
            px,
            y + 1.539,
            pz,
          );
          ball(scene, 0xe7a94d, px, y + 1.639, pz, 0.048, 0.069, 0.048);
        } else ball(scene, 0xc28b59, px, y + 1.15, pz, 0.105, 0.117, 0.105);
      }
  }
  for (let s of [-1, 1]) {
    for (let h of [-0.24, 0.42, 0.951]) {
      const points = [];
      for (let i = -18; i <= 18; i++) {
        let z = i * 0.295;
        points.push([bridgeX(z) + s * 1.63, span(z) + h, z + s * 0.489]);
      }
      sweep(
        scene,
        h > 0.5 ? 0xaa6843 : timber,
        points,
        h < 0 ? 0.195 : h > 0.5 ? 0.097 : 0.054,
        12,
      );
    }
    for (let i = -8; i <= 8; i++)
      if (i % 3) {
        const z = i * 0.59;
        stamp(
          cylinder,
          0x975638,
          bridgeX(z) + s * 1.63,
          span(z) + 0.681,
          z + s * 0.489,
          0.038,
          0.49,
          0.038,
        );
      }
  }
}
const plankMap = texture(256, (x, y, p, k) => {
  const v = noise(x * 0.015625 + noise(x / 64, y / 8, 3) * 0.52, y * 0.5, 3);
  p[k] = p[k + 1] = p[k + 2] = 185 + v * 60 + rand() * 10;
});
bridge();
const bark = new T.CylinderGeometry(0.42, 1, 1, 12);
const tileGeo = new T.SphereGeometry(1, 8, 5),
  siding = new T.CylinderGeometry(0.992, 1, 1, 72, 1, true);
// Radial cedar shingles, weatherboards and a little gabled porch.
const windows = new T.MeshBasicMaterial({ color: 0xffe6be });
const beacon = new T.MeshBasicMaterial({ color: 0xffe3aa });
function lighthouse() {
  const tower = group(),
    ivory = 0xfff4db,
    red = 0xb53533,
    slate = 0x293540;
  tower.position.set(40, 2.4, -59);
  const h = 10.4;
  for (let i = 0; i < 5; i++) {
    mesh(
      tower,
      new T.CylinderGeometry(2 - (i + 1) * 0.172, 2 - i * 0.172, h / 5, 48),
      i % 2 ? red : ivory,
      0,
      (h * (i + 0.5)) / 5,
      0,
    );
  }
  for (let i = 0; i < 4; i++) {
    const f = group(tower);
    f.rotation.y = (PI / 2) * i;
    for (let j = 0; j < 3; j++) {
      const y = ((j * 2 + 0.5) * h) / 5;
      box(f, slate, 0, y, 2 - 0.082 * y, 0.396, 0.764, 0.094).rotation.x =
        -0.082;
      box(f, windows, 0, y, 2.037 - 0.082 * y, 0.282, 0.59, 0.08).rotation.x =
        -0.082;
    }
  }
  lathe(tower, slate, [
    [1.093, 9.96],
    [1.41, 10.36],
    [1.85, 10.5],
    [1.85, 10.64],
    [1.11, 10.68],
    [1.09, 11.07],
  ]);
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12;
    tube(tower, slate, sin(a) * 1.69, 11.06, cos(a) * 1.69, 0.035, 0.87);
    tube(tower, slate, sin(a) * 1.06, 11.91, cos(a) * 1.06, 0.044, 1.94);
  }
  mesh(
    tower,
    new T.TorusGeometry(1.69, 0.041, 8, 48),
    slate,
    0,
    11.46,
    0,
  ).rotation.x = PI / 2;
  tube(tower, beacon, 0, 11.92, 0, 1.03, 1.77);
  lathe(tower, red, [
    [0.01, 12.76],
    [1.31, 12.84],
    [1.09, 13.18],
    [0.56, 13.62],
    [0.2, 13.7],
    [0.01, 13.74],
  ]);
  tube(tower, slate, 0, 13.99, 0, 0.074, 0.89);
  ball(tower, 0xefbc58, 0, 14.4, 0, 0.15, 0.15, 0.15);
  const shaft = new T.CylinderGeometry(3.35, 0.8, 31, 32, 1, true)
    .rotateZ(PI / 2)
    .translate(-15.5, 0, 0);
  const beam = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { night: darkness },
    vertexShader: `varying vec3 n; varying float reach;
    void main(){n=normalMatrix*normal;reach=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float night;varying vec3 n;varying float reach;
    void main(){gl_FragColor=vec4(1.,.68,.32,.182*night*pow(1.-clamp(reach,0.,1.),1.6)*abs(n.z));}`,
  });
  const cast = mesh(tower, shaft, beam, 0, 11.92, 0);
  cast.castShadow = false;
  return cast;
}
const sweepLight = lighthouse();
function detailing(x, y, z, r, h) {
  const roof = 4.7;
  const rows = 18;
  for (let i = 0; i < rows; i++) {
    const radius = (r + 0.58) * (1 - (i + 0.55) / rows),
      n = Math.ceil((radius * tau) / 0.48);
    for (let j = 0; j < n; j++) {
      let a = ((j + i * 0.5) * tau) / n;
      stamp(
        tileGeo,
        pick([0xc2412d, 0xc8482b, 0xbd3527, 0xa92e23, 0xcb4936]),
        x + sin(a) * (radius + 0.067),
        y + h + (roof * (i + 0.48)) / rows,
        z + cos(a) * (radius + 0.067),
        (radius * 3.55) / n,
        0.25,
        0.066,
        -Math.atan((r + 0.58) / roof),
        a,
      );
    }
  }
  for (let i = 0; i < 35; i++)
    stamp(
      siding,
      i % 3 ? 0x4186b5 : 0x4b8cb5,
      x,
      y + i * 0.218,
      z,
      r + 0.047,
      0.225,
      r + 0.047,
    );
  for (let j = 0; j < 10; j++) {
    let a = (tau * j) / 10;
    for (let b of [2.4, 5.6]) {
      if (!j && b < 3) continue;
      let R = r + 0.081;
      for (let [rad, col] of [
        [0.592, cream],
        [0.475, windows],
      ]) {
        let arch = mesh(
          scene,
          new T.CircleGeometry(rad, 32),
          col,
          x + R * sin(a),
          y + b + 0.74,
          z + R * cos(a),
        );
        arch.rotation.y = a;
        R += 0.025;
      }
      for (let s of [-1, 1])
        stamp(
          cube,
          0x295a65,
          x + sin(a) * r + s * cos(a) * 0.78,
          y + b,
          z + cos(a) * r - s * sin(a) * 0.78,
          0.286,
          1.74,
          0.092,
          0,
          a,
        );
      stamp(
        cube,
        timber,
        x + sin(a) * 3.38,
        y + b - 1,
        z + cos(a) * 3.38,
        1.22,
        0.224,
        0.28,
        0,
        a,
      );
      for (let i = 0; i < 16; i++) {
        let t = rand() * 1.08 - 0.54;
        stamp(
          tileGeo,
          i % 3 ? 0x538336 : pick([0xff6183, 0xffe6d9, 0xc92842]),
          x + sin(a) * 3.48 + cos(a) * t,
          y + b - 0.92 + rand() * 0.24,
          z + cos(a) * 3.48 - sin(a) * t,
          0.099,
          0.12,
          0.104,
        );
      }
    }
  }
  for (let s of [-1, 1]) {
    stamp(
      cube,
      0x9b3728,
      x + s * 0.633,
      y + 3.46,
      z + 3.84,
      1.52,
      0.189,
      2.38,
      0,
      0,
      -s * 0.55,
    );
    stamp(
      cube,
      cream,
      x + s * 0.633,
      y + 3.37,
      z + 5.034,
      1.58,
      0.15,
      0.13,
      0,
      0,
      -s * 0.55,
    );
    for (let b of [3.4, 4.76]) {
      stamp(cylinder, cream, x + s * 1.06, y + 1.75, z + b, 0.089, 2.78, 0.089);
      for (let d of [0.65, 2.91])
        stamp(cylinder, cream, x + s * 1.06, y + d, z + b, 0.139, 0.24, 0.139);
    }
    stamp(cube, cream, x + s * 1.08, y + 1.26, z + 4.08, 0.14, 0.12, 1.59);
    for (let i = 0; i < 6; i++)
      stamp(
        cylinder,
        cream,
        x + s * 1.08,
        y + 0.92,
        z + 3.45 + i * 0.25,
        0.035,
        0.68,
        0.035,
      );
  }
  for (let i = 0; i < 3; i++)
    stamp(
      cube,
      timber,
      x,
      y + 0.47 - i * 0.177,
      z + 4 + i * 0.44,
      2.57,
      0.175,
      2.01,
    );
}
function cottage(x, z) {
  let g = group();
  g.position.set(x, ground(x, z) - 0.35, z);
  let r = 3.1,
    h = 7.6;
  obstacles.push([x, z, r + 0.42]);
  tube(g, 0x4487ae, 0, h / 2, 0, r, h);
  for (let i = 0; i < 3; i++)
    tube(g, cream, 0, h * (0.12 + i * 0.42), 0, r + 0.1, 0.17);
  detailing(x, g.position.y, z, r, h);
  let roof = 4.7;
  for (let j = 0; j < 7; j++) {
    let a = 1 - j / 7;
    mesh(
      g,
      new T.CylinderGeometry(
        (a - 0.14) * (r + 0.58),
        a * (r + 0.58) + 0.09,
        roof / 7 + 0.05,
        32,
      ),
      j % 2 ? 0xb93928 : 0xcd4834,
      0,
      h + (roof * (j + 0.5)) / 7,
      0,
    );
  }
  ball(g, 0xffb644, 0, h + roof, 0, 0.19, 0.28, 0.19);
  box(g, timber, 1.7, h + 2, 0, 0.69, 3.7, 0.76);
  box(g, 0x522d2a, 1.7, h + 3.89, 0, 0.818, 0.18, 0.91);
  mesh(
    g,
    new T.TorusGeometry(3.61, 0.112, 10, 80),
    cream,
    0,
    h - 0.039,
    0,
  ).rotation.x = PI / 2;
  // Curved front door, recessed boards, lintel and a bullseye window.
  const door = group(g);
  door.position.set(0, 0, r + 0.19);
  for (let i = -3; i <= 3; i++)
    mesh(
      door,
      bevel(0.133, 2.45, 0.063, 0.029),
      i % 2 ? 0x9b4729 : 0x904125,
      0.136 * i,
      1.567,
      0,
    );
  mesh(door, new T.CircleGeometry(0.227, 32), windows, 0, 2.281, 0.049);
  mesh(door, new T.TorusGeometry(0.24, 0.041, 8, 36), cream, 0, 2.281, 0.074);
  box(door, cream, 0, 2.28, 0.092, 0.03, 0.441, 0.03);
  box(door, cream, 0, 2.28, 0.092, 0.432, 0.03, 0.03);
  for (let i = 0; i < 4; i++) {
    const a = PI * 0.25 + i * PI * 0.5;
    const front = group(g);
    front.rotation.y = a;
    const dormer = group(front);
    dormer.position.set(0, h + 1.23, 2.98);
    mesh(dormer, new T.CircleGeometry(0.396, 32), windows, 0, 0, 0.029);
    mesh(dormer, new T.TorusGeometry(0.443, 0.085, 12, 48), cream, 0, 0, 0.035);
    tube(dormer, 0x80483e, 0, 0, -0.83, 0.488, 1.68).rotation.x = PI / 2;
    box(dormer, cream, 0, 0, 0.059, 0.067, 0.78, 0.073);
    box(dormer, cream, 0, 0, 0.059, 0.78, 0.067, 0.073);
  }
  for (let j = 0; j < 10; j++) {
    let f = group(g);
    f.rotation.y = (j * tau) / 10;
    for (let y of [2.4, 5.6]) {
      let door = j === 0 && y < 3;
      box(f, cream, 0, door ? 1.6 : y, r, 1.19, door ? 2.9 : 1.75, 0.17);
      box(
        f,
        door ? timber : windows,
        0,
        door ? 1.6 : y,
        r + 0.1,
        0.97,
        door ? 2.7 : 1.5,
        0.1,
      );
      if (!door) {
        box(f, cream, 0, y, r + 0.18, 0.075, 1.6, 0.1);
        box(f, cream, 0, y, r + 0.18, 1, 0.09, 0.1);
        box(f, cream, 0, y - 0.87, r + 0.18, 1.35, 0.13, 0.35);
      } else ball(f, 0xffcb50, 0.31, 1.6, r + 0.316, 0.08, 0.08, 0.08);
    }
  }
}

cottage(11, -22);

pool(11, -22, 7, 0.98);

// Consolidate the static architecture by material. Window glass keeps its
// own material so its brightness can change throughout the day.
function bakeVillage() {
  const groups = new Map();
  scene.updateMatrixWorld();
  scene.traverse((m) => {
    if (
      !m.isMesh ||
      (!m.material.isMeshStandardMaterial && !m.material.isMeshBasicMaterial)
    )
      return;
    if (!m.castShadow || m.isInstancedMesh || m.material.map) return;
    const key = m.material.isMeshStandardMaterial ? "paint" : m.material;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  });
  for (const [key, parts] of groups) {
    const points = [],
      normal = [],
      color = [],
      tri = [];
    for (const m of parts) {
      const offset = points.length / 3;
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
      const n = g.attributes.position.count;
      for (let i = 0; i < n; i++) {
        points.push(
          g.attributes.position.getX(i),
          g.attributes.position.getY(i),
          g.attributes.position.getZ(i),
        );
        normal.push(
          g.attributes.normal.getX(i),
          g.attributes.normal.getY(i),
          g.attributes.normal.getZ(i),
        );
        if (key === "paint") color.push(...m.material.color.toArray());
      }
      for (let i = 0; i < (g.index?.count || n); i++)
        tri.push(offset + (g.index ? g.index.getX(i) : i));
      m.removeFromParent();
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(tri);
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    if (key === "paint")
      geo.setAttribute("color", new T.Float32BufferAttribute(color, 3));
    mesh(
      scene,
      geo,
      key === "paint"
        ? new T.MeshStandardMaterial({ vertexColors: true })
        : key,
      0,
      0,
      0,
    );
  }
}
bakeVillage();
