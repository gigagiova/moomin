const T = THREE,
  $ = (s) => document.querySelector(s),
  { sin, cos, PI, hypot, abs, max, min } = Math,
  tau = 2 * PI;
let seed = 339;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  pick = (a) => a[Math.floor(rand() * a.length)],
  clamp = (x, a, b) => max(a, min(x, b)),
  smooth = (x) => {
    x = clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  };
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(58, 1, 0.08, 350),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(min(devicePixelRatio, 1.5, 1920 / innerWidth));
  renderer.setSize(innerWidth, innerHeight);
}
resize();
window.onresize = resize;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const rgb = (c) => new T.Color(c),
  vec = (...a) => new T.Vector3(...a),
  group = (p = scene) => {
    const g = new T.Group();
    p.add(g);
    return g;
  };
function mesh(p, geo, mat, x, y, z) {
  const m = new T.Mesh(
    geo,
    mat.isMaterial ? mat : new T.MeshStandardMaterial({ color: mat }),
  );
  m.position.set(x, y, z);
  p.add(m);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const sphere = new T.SphereGeometry(1, 28, 18),
  cube = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(1, 1, 1, 48);
function shape(p, geo, c, x, y, z, w, h, d) {
  let m = mesh(p, geo, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
const ball = (p, ...a) => shape(p, sphere, ...a),
  box = (p, ...a) => shape(p, cube, ...a),
  tube = (p, c, x, y, z, r, h) => shape(p, cylinder, c, x, y, z, r, h, r);
const bounce = new T.DirectionalLight(0xfff9eb, 0.64);
bounce.position.set(-5, 4, 4);
scene.add(bounce);
const ambient = new T.HemisphereLight(0xfffaff, 0xffddb5, 1.65),
  sun = new T.DirectionalLight(0xffedc4, 2.1);
scene.add(ambient, sun, sun.target);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -26,
  right: 26,
  top: 26,
  bottom: -26,
  near: 0.5,
  far: 110,
});
sun.shadow.normalBias = 0.025;
sun.shadow.bias = -0.00015;
scene.fog = new T.FogExp2(0xc9e7ef, 0.018);
const sky = new T.Mesh(
  new T.SphereGeometry(235, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: {
      topColor: { value: rgb(0x3998ee) },
      horizon: { value: scene.fog.color },
      night: { value: 0 },
    },
    vertexShader:
      "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 v;uniform vec3 topColor,horizon;uniform float night;
void main(){vec3 d=normalize(v);float m=distance(d,normalize(vec3(.11,.224,-1.)));
vec3 c=mix(horizon,topColor,smoothstep(-.05,.68,d.y));
c+=vec3(.85,.89,1.)*night*(.45*exp(-m*8.)+1.-smoothstep(.059,.061,m));
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
  }),
);
scene.add(sky);
const batches = new Map(),
  dummy = new T.Object3D(),
  rock = new T.IcosahedronGeometry(1, 0),
  leaf = new T.IcosahedronGeometry(1, 1),
  cone = new T.ConeGeometry(1, 1, 32),
  blade = new T.PlaneGeometry(1, 1, 1, 3);
blade.spray = new T.MeshLambertMaterial({ side: T.DoubleSide });
for (let i = 0; i < 8; i++) {
  const p = blade.attributes.position,
    t = p.getY(i) + 0.5;
  p.setX(i, p.getX(i) * (1 - t * t));
  p.setZ(i, t * t * 1.8);
}
function stamp(geo, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
  if (!batches.has(geo)) batches.set(geo, []);
  dummy.position.set(x, y, z);
  dummy.scale.set(w, h, d);
  dummy.rotation.set(rx, ry, rz, "YXZ");
  dummy.updateMatrix();
  batches.get(geo).push([dummy.matrix.clone(), rgb(c)]);
}
const shore = (z) => 26 + 3 * sin(z * 0.18),
  river = (x) => 2 * sin(x * 0.21) * smooth(abs(x) / 8);
function ground(x, z) {
  const bank = smooth((abs(z - river(x)) - 1.85) / 3.2);
  const hills =
    (1.9 * sin(0.17 * x + 0.11 * z) +
      1.4 * cos(0.22 * z) +
      0.7 * sin(x * 0.33 - z * 0.19)) *
    smooth((abs(x) - 3) / 16) *
    smooth((abs(z) - 4) / 10);
  return (
    (-0.85 + bank * (1.9 + hills * 0.59 + smooth((-x - 20) / 13) * 3)) *
      smooth((shore(z) - x) / 5) -
    1.2 * smooth((x - shore(z) + 5) / 5)
  );
}
const path = (z) =>
  z > 0
    ? 1.25 * sin(z * 0.31) * smooth((z - 5) / 6)
    : -9 * smooth((-z - 4) / 11);
const road = (x, z) =>
  min(abs(x - path(z)), x > 0 ? abs(z - 10 - 2 * cos(x * 0.29)) : 99);
const floor = (x, z) =>
  abs(x) < 1.62 && abs(z) < 5.4 ? 1.1 + 0.92 * cos(z * 0.29) : ground(x, z);
const terrain = new T.PlaneGeometry(95, 110, 285, 330)
    .rotateX(-PI / 2)
    .translate(-8, 0, 0),
  pts = terrain.attributes.position,
  cols = [];
for (let i = 0; i < pts.count; i++) {
  let x = pts.getX(i),
    z = pts.getZ(i),
    y = ground(x, z);
  pts.setY(i, y);
  let c = rgb(0x519438)
    .lerp(
      rgb(0xa2c84b),
      0.45 + 0.2 * cos(x * 1.4 + sin(z)) + 0.16 * sin(z * 1.7 + x * 0.5),
    )
    .lerp(rgb(0xe4b978), 1 - smooth((road(x, z) - 1.24 + rand() * 0.28) / 0.68))
    .lerp(rgb(0xb9a686), 1 - smooth(y / 0.72));
  cols.push(...c.multiplyScalar(0.91 + 0.14 * rand()).toArray());
}
terrain.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
terrain.computeVertexNormals();
mesh(
  scene,
  terrain,
  new T.MeshLambertMaterial({ vertexColors: true }),
  0,
  0,
  0,
).castShadow = false;
const sea = mesh(
  scene,
  new T.PlaneGeometry(300, 300).rotateX(-PI / 2),
  new T.MeshPhongMaterial({ color: 0x269da9, shininess: 40 }),
  0,
  0,
  0,
);
sea.castShadow = false;

for (let i = 0; i < 1450; i++) {
  let x = rand() * 90 - 35,
    z = rand() * 80 - 40;
  if (x < 24) z = river(x) + rand() * 5 - 2.5;
  stamp(
    cube,
    0xa2e5e0,
    x,
    0.025,
    z,
    0.09 + rand() * 0.75,
    0.009,
    0.012 + rand() * 0.03,
  );
}

const timber = 0x844b30,
  cream = 0xffeed0;
for (let i = -16; i <= 16; i++) {
  let z = i * 0.327,
    y = floor(0, z);
  stamp(
    cube,
    pick([0xc0834a, 0xd39860, 0xb87743]),
    0,
    y - 0.09,
    z,
    3.55,
    0.18,
    0.317,
    0.26 * sin(0.29 * z),
  );
  for (let s of [-1, 1]) {
    if (i % 4 === 0) {
      stamp(cube, timber, s * 1.58, y + 0.28, z, 0.18, 1.9, 0.18);
      stamp(cube, 0xeca85d, s * 1.58, y + 1.26, z, 0.24, 0.1, 0.24);
    }
    for (let h of [0.48, 1.02])
      stamp(
        cube,
        timber,
        1.58 * s,
        y + h,
        z,
        0.14,
        0.12,
        0.349,
        0.26 * sin(0.29 * z),
      );
  }
}
const glow = new T.MeshBasicMaterial({ color: 0xffd987 }),
  obstacles = [];
const bark = new T.CylinderGeometry(0.42, 1, 1, 12);
const tileGeo = new T.SphereGeometry(1, 10, 6),
  siding = new T.CylinderGeometry(0.992, 1, 1, 72, 1, true);
// Radial cedar shingles, weatherboards and a little gabled porch.
function detailing(x, y, z, r, h, tall) {
  const roof = tall ? 2 : 4.7;
  const rows = tall ? 9 : 18;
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
  if (tall) {
    for (let i = 0; i < 16; i++) {
      let a = (i * tau) / 16;
      stamp(
        bark,
        0x353942,
        x + 1.79 * sin(a),
        y + h - 1.6,
        z + 1.79 * cos(a),
        0.045,
        0.91,
        0.045,
      );
    }
    mesh(
      scene,
      new T.TorusGeometry(1.79, 0.042, 8, 64),
      0x332832,
      x,
      y + h - 1.17,
      z,
    ).rotation.x = PI / 2;
    return;
  }
  for (let i = 0; i < 35; i++)
    stamp(
      siding,
      i % 3 ? 0x397599 : 0x39739a,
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
        [0.475, glow],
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
function cottage(x, z, tall) {
  let g = group();
  g.position.set(x, ground(x, z) - 0.35, z);
  let r = tall ? 1.55 : 3.1,
    h = tall ? 12 : 7.6;
  obstacles.push([x, z, r + 0.42]);
  tube(g, tall ? cream : 0x4487ae, 0, h / 2, 0, r, h);
  for (let i = 0; i < 3; i++)
    tube(
      g,
      tall ? 0xbc4432 : cream,
      0,
      h * (0.12 + i * 0.42),
      0,
      r + 0.1,
      tall ? 1 : 0.17,
    );
  if (tall) {
    tube(g, timber, 0, h, 0, 2, 0.28);
    tube(g, glow, 0, h + 1, 0, 1.19, 1.8);
    h += 1.95;
  }
  detailing(x, g.position.y, z, r, h, tall);
  let roof = tall ? 2 : 4.7;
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
  if (!tall) box(g, timber, 1.7, h + 2, 0, 0.69, 3.7, 0.76);
  for (let j = 0; j < 10; j++) {
    let f = group(g);
    f.rotation.y = (j * tau) / 10;
    for (let y of [2.4, 5.6]) {
      if (tall && j % 3) continue;
      let door = j === 0 && y < 3;
      box(f, cream, 0, door ? 1.6 : y, r, 1.19, door ? 2.9 : 1.75, 0.17);
      box(
        f,
        door ? timber : glow,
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
      } else ball(f, 0xffcb50, 0.31, 1.6, r + 0.22, 0.08, 0.08, 0.08);
    }
  }
}
cottage(-9, -17, false);
cottage(19, -26, true);
for (let j = 0; j < 12; j++) {
  const x = -42 + 7 * j;
  stamp(
    leaf,
    j % 2 ? 0x316c53 : 0x46904d,
    x,
    -2,
    -45 - (j % 3) * 3,
    13,
    5 + 3 * (1 + sin(j * 3.84)),
    14,
  );
}
for (let i = 0; i < 95; i++) {
  let a = rand() * tau,
    x = 68 * cos(a),
    z = 68 * sin(a);
  if (x < 35) {
    stamp(leaf, 0x45786d, x, -4, z, 15, 8 + rand() * 8, 14, 0, a);
    stamp(cone, 0x668894, x, -4, z, 17, 20 + rand() * 13, 17, 0, a);
  }
  if (i % 4 == 0)
    for (let j = 0; j < 9; j++)
      stamp(
        leaf,
        0xfffaff,
        x + j * 2,
        (z < 0 && abs(x + j * 2) < 22 ? 44 : 22) + 5 * sin(i) + rand() * 3,
        z,
        5,
        1 + rand() * 2.6,
        4,
      );
}
// Paint clusters of individual leaves on intersecting sprays. Each spray is
// oriented in world space so the trees keep their volume from every angle.
function foliage(pine) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const pen = tile.getContext("2d");
  function oval(x, y, w, h, angle, value) {
    pen.beginPath();
    pen.ellipse(x, y, w, h, angle, 0, tau);
    pen.fillStyle = "rgb(" + value + "," + value + "," + value + ")";
    pen.fill();
  }
  if (pine) {
    for (let j = 0; j < 21; j++) {
      const x = (j % 2 ? 1 : -1) * (0.18 + rand() * 0.82),
        y = j * 9;
      for (let k = 0; k < 95; k++) {
        let t = rand(),
          px = 128 + x * (114 - y * 0.4) * t,
          py = 8 + y + t * (52 + 15 * rand());
        oval(
          px,
          py,
          2 + rand() * 3,
          7 + rand() * 12,
          -x * 0.9,
          134 + rand() * 119,
        );
      }
    }
  } else
    for (let j = 0; j < 520; j++) {
      let a = rand() * tau,
        d = Math.sqrt(rand()) * 110 * (0.95 + 0.08 * sin(7 * a));
      oval(
        128 + cos(a) * d,
        128 + sin(a) * d,
        3 + rand() * 5,
        7 + rand() * 6,
        a + rand(),
        145 + rand() * 109,
      );
    }
  const map = new T.CanvasTexture(tile);
  map.colorSpace = T.SRGBColorSpace;
  const geo = new T.PlaneGeometry();
  geo.spray = new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.42,
  });
  return geo;
}
const needles = foliage(true),
  sprig = foliage(false);
// Irregular, fine bark ridges wrap around the bent trunks.
const grainSeed = seed;
const grain = document.createElement("canvas");
grain.width = 256;
grain.height = 512;
const brush = grain.getContext("2d");
brush.fillStyle = "#fffbec";
brush.fillRect(0, 0, 256, 512);
for (let j = 0; j < 620; j++) {
  let a = rand() * 256,
    b = rand() * 512;
  brush.beginPath();
  brush.moveTo(a, b);
  brush.bezierCurveTo(a - 6, b + 36, a + 4, b + 55, a + 2, b + rand() * 152);
  brush.strokeStyle = "rgba(77,42,18," + rand() * 0.32 + ")";
  brush.lineWidth = rand() * 4;
  brush.stroke();
}
const wood = new T.CanvasTexture(grain);
wood.colorSpace = T.SRGBColorSpace;
seed = grainSeed;
const trunkGeo = new T.CylinderGeometry(0.42, 1, 1, 16, 14);
for (let i = 0; i < trunkGeo.attributes.position.count; i++) {
  let p = trunkGeo.attributes.position,
    t = p.getY(i) + 0.5;
  p.setX(i, p.getX(i) * (1 + 0.5 * Math.exp(-t * 18)) + sin(t * 5) * 0.49);
  p.setZ(i, p.getZ(i) * (1 + 0.5 * Math.exp(-t * 18)) + sin(t * 6) * 0.23);
}
trunkGeo.computeVertexNormals();
trunkGeo.barkMat = new T.MeshLambertMaterial({ map: wood });
bark.barkMat = trunkGeo.barkMat;
function tree(x, z, h, pine) {
  let y = ground(x, z);
  obstacles.push([x, z, h * 0.045 + 0.28]);
  stamp(
    trunkGeo,
    pine ? 0x654431 : 0xc9ae87,
    x,
    y + h * 0.34,
    z,
    h * 0.038,
    h * 0.76,
    h * 0.038,
  );
  const twist = rand() * 6;
  if (pine) {
    for (let j = 0; j < 10; j++) {
      const q = j / 10,
        r = h * (0.25 - 0.2 * q),
        b = y + h * (0.29 + q * 0.76);
      const col = rgb(0x133e39).lerp(rgb(0x589555), q * 0.91 + rand() * 0.09);
      stamp(leaf, col, x, b, z, r * 0.51, h * 0.085, r * 0.51, 0, twist);
      for (let k = 0; k < 5; k++) {
        const a = (k * tau) / 5 + j * 2.35 + twist;
        stamp(
          needles,
          col,
          x + sin(a) * r * 0.58,
          b - 0.014 * h,
          z + cos(a) * r * 0.58,
          r * 1.66,
          h * (0.35 - q * 0.12),
          1,
          -0.38,
          a,
          rand() * 0.28 - 0.14,
        );
      }
    }
  } else {
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4 + twist,
        d = (0.16 + rand() * 0.12) * (1 - j * 0.07) * h,
        dy = h * (0.26 + rand() * 0.12);
      const cy = y + h * (0.34 + j * 0.038),
        cx = x + sin(a) * d,
        cz = z + cos(a) * d;
      const u = (cy - y + 0.04 * h) / (0.76 * h);
      const tx = h * 0.038 * 0.49 * sin(u * 5),
        tz = h * 0.038 * 0.23 * sin(u * 6);
      stamp(
        bark,
        0x92755a,
        x + tx + sin(a) * d * 0.5,
        cy + dy * 0.5,
        z + tz + cos(a) * d * 0.5,
        h * 0.025,
        hypot(d, dy) * 1.02,
        h * 0.025,
        Math.atan2(d, dy),
        a,
      );
      const r = h * (0.121 + rand() * 0.064),
        color = rgb(0x326729).lerp(rgb(0xa6c535), j * 0.074 + rand() * 0.26);
      stamp(leaf, color, cx, cy + dy, cz, r, r * 0.75, r, 0, a);
      for (let k = 0; k < 12; k++) {
        let theta = k * 2.4,
          t = (k - 5.5) / 7,
          w = r * (1.12 + rand() * 0.34);
        stamp(
          sprig,
          color,
          cx + sin(theta) * r * 0.78,
          cy + dy + t * r * 0.86,
          cz + cos(theta) * r * 0.78,
          w,
          w,
          1,
          -t,
          theta,
          rand() * 3,
        );
      }
    }
  }
}
for (let i = 0; i < 275; i++) {
  let x = rand() * 66 - 46,
    z = rand() * 90 - 45;
  if (
    ground(x, z) < 0.8 ||
    road(x, z) < 4 ||
    hypot(x + 9, z + 17) < 6 ||
    hypot(x - 19, z + 26) < 4 ||
    (abs(x) < 14 && abs(z) < 25) ||
    (abs(x) < 6 && z < -24)
  )
    continue;
  tree(x, z, 4 + rand() * 8, rand() < 0.84);
}
for (let [x, z, h] of [
  [-6, 11, 9],
  [7, 10, 8],
  [-14, -6, 8],
  [11, -8, 10],
  [-4, -20, 8],
  [-12, 19, 10],
])
  tree(x, z, h, false);
const stone = new T.IcosahedronGeometry(1, 2);
const sp = stone.attributes.position;
for (let i = 0; i < sp.count; i++) {
  let x = sp.getX(i),
    y = sp.getY(i),
    z = sp.getZ(i);
  sp.setXYZ(
    i,
    x + 0.08 * sin(y * 5 + z * 2),
    y + 0.078 * cos(x * 5 - z * 3),
    z + 0.11 * cos(y * 3 + x * 2),
  );
}
for (let i = 0; i < 2200; i++) {
  let x = rand() * 63 - 36,
    z = rand() * 70 - 35,
    y = ground(x, z),
    r = rand() * 0.47 + 0.08;
  if (y < 0 || (abs(x) < 2 && abs(z) < 6)) continue;
  if (road(x, z) < 1.6) {
    stamp(rock, 0xb89062, x, y + 0.015, z, r * 0.26, 0.018, r * 0.16);
    continue;
  }
  if (y < 1 || rand() < 0.12)
    stamp(
      stone,
      pick([0x83837b, 0x89887a, 0xacaca2]),
      x,
      y,
      z,
      r * 1.6,
      r,
      r * 1.3,
      0,
      i,
    );
}
for (let i = 0; i < 42000; i++) {
  let x = rand() * 49 - 24,
    z = rand() * 58 - 29,
    y = ground(x, z),
    h = 0.08 + rand() * 0.27;
  if (y < 0.65 || road(x, z) < 1.45 + rand() * 0.24) continue;
  stamp(
    blade,
    pick([0x84b211, 0xb4cd36, 0x52861d, 0x719f12]),
    x,
    y + h * 0.36,
    z,
    0.058,
    h,
    0.05,
    rand() - 0.5,
    rand() * 6,
    rand() - 0.5,
  );
  if (i % 11 === 0) {
    let color = pick([0xfffaf0, 0xfffaf0, 0xffbc0a, 0xfa4931, 0x9284ff]),
      b = h + 0.16;
    stamp(blade, 0x427b24, x, y + b / 2, z, 0.022, b, 0.022);
    for (let j = 0; j < 5; j++)
      stamp(
        rock,
        color,
        x + 0.052 * cos((j * tau) / 5),
        y + b,
        z + 0.052 * sin((j * tau) / 5),
        0.05,
        0.04,
        0.05,
      );
    stamp(rock, 0xffac10, x, y + b + 0.027, z, 0.046, 0.039, 0.046);
  }
}

// Keep nearby instances together so the frustum can discard whole groves.
for (let [geo, all] of batches) {
  const material = geo.spray || geo.barkMat || new T.MeshLambertMaterial();
  const chunks = new Map();
  for (const entry of all) {
    const m = entry[0].elements;
    const size = geo === blade || geo === rock ? 10 : 22;
    const key =
      all.length < 500
        ? "one"
        : Math.floor(m[12] / size) + "," + Math.floor(m[14] / size);
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(entry);
  }
  for (const items of chunks.values()) {
    const obj = new T.InstancedMesh(geo, material, items.length);
    items.forEach(([mat, c], i) => {
      obj.setMatrixAt(i, mat);
      obj.setColorAt(i, c);
    });
    obj.castShadow = !geo.spray && geo !== rock;
    obj.receiveShadow = true;
    scene.add(obj);
  }
}
batches.clear();
