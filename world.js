const T = THREE,
  $ = (s) => document.querySelector(s),
  { sin, cos, PI, hypot, abs, max, min } = Math,
  tau = 2 * PI;
// The sculpt and skeleton share their own coordinates. Convert to valley
// units once at the root, so a standing walker is about one railing tall.
const puppetScale = 0.42;
const touchScreen =
  navigator.maxTouchPoints > 0 || matchMedia("(any-pointer: coarse)").matches;
// Keep the same shadow texels per metre on phones. Spend them near the
// walkers and let the existing baked canopy shade cover distant scenery.
const phoneGraphics =
  touchScreen && Math.min(screen.width, screen.height) <= 900;
const walkSpeed = 1.6,
  runSpeed = 3.9;
const view = { pitch: 0.068, distance: 3.32, closest: 1.62, farthest: 9 };
let seed = 339;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  pick = (a) => a[Math.floor(rand() * a.length)],
  clamp = (x, a, b) => max(a, min(x, b)),
  smooth = (x) => {
    x = clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  };
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(51.5, 1, 0.08, 350),
  renderer = new T.WebGLRenderer({ canvas: gameCanvas, antialias: false });
document.body.append(renderer.domElement);
const safeArea = {},
  viewport = { width: 0, height: 0, left: 0, top: 0 };
let drawScale = 1;
function resize() {
  const root = document.documentElement;
  const layout = getComputedStyle(root);
  for (const edge of ["top", "right", "bottom", "left"])
    safeArea[edge] = parseFloat(layout.getPropertyValue("--safe-" + edge)) || 0;

  // Older translucent installs can report a short viewport even when the
  // scene starts behind the clock. With the standard iOS bar the top inset
  // is zero and the shorter viewport is the actual available space.
  let minimum = "",
    controlCutoff = 0,
    covered = 0;
  if (navigator.standalone && safeArea.top > 0) {
    const w = root.clientWidth,
      h = root.clientHeight;
    // Some iOS versions keep screen.width in portrait on rotation.
    let fullHeight = 0;
    if (w === screen.width) fullHeight = screen.height;
    else if (w === screen.height) fullHeight = screen.width;
    const insets = safeArea.top + safeArea.bottom + 1;
    if (fullHeight >= h && fullHeight - h <= insets) {
      minimum = fullHeight + "px";
      const visual = window.visualViewport;
      const heights = [
        h,
        window.innerHeight,
        visual?.scale === 1 ? visual.height : h,
      ];
      // One stale reading can still exclude the status bar. Only lift the
      // corner controls if every reading is short and the edge is unreachable.
      const visible = max(...heights);
      if (
        visible < fullHeight &&
        !document.elementFromPoint(w / 2, fullHeight - 1)
      )
        controlCutoff = fullHeight - visible;
      // These heights can recover at different times after typing. Only
      // account for inset-sized gaps, ignoring the keyboard and pinch zoom.
      for (const height of heights) {
        const gap = fullHeight - height;
        if (gap > covered && gap <= insets) covered = Math.ceil(gap);
      }
    }
  }
  if (document.body.style.minHeight !== minimum)
    document.body.style.minHeight = minimum;
  safeArea.bottom += covered;
  document.body.style.setProperty(
    "--control-cutoff",
    controlCutoff ? controlCutoff + "px" : "",
  );
  // Keep the full safe area for sheets and projected names.
  document.body.style.setProperty(
    "--safe-bottom",
    covered ? safeArea.bottom + "px" : "",
  );

  // CSS owns the canvas size. Match the camera and WebGL buffer to the
  // actual box without writing window.innerHeight back as an inline style.
  const width = gameCanvas.clientWidth,
    height = gameCanvas.clientHeight;
  if (!width || !height) return;
  viewport.left = gameCanvas.offsetLeft;
  viewport.top = gameCanvas.offsetTop;
  const density =
    drawScale *
    min(
      devicePixelRatio,
      1.5,
      1920 / width,
      Math.sqrt(2200000 / (width * height)),
    );
  if (
    viewport.width === width &&
    viewport.height === height &&
    renderer.getPixelRatio() === density
  )
    return;
  viewport.width = width;
  viewport.height = height;
  camera.aspect = width / height;
  frameView();
  renderer.setDrawingBufferSize(width, height, density);
}
function frameView() {
  // Give the pair enough horizontal space even on a tall phone.
  const portrait = clamp(0.82 / camera.aspect, 1, 1.72);
  camera.fov = document.body.classList.contains("inside-home")
    ? 40
    : T.MathUtils.radToDeg(
        2 * Math.atan(Math.tan(T.MathUtils.degToRad(51.5) / 2) * portrait),
      );
  camera.updateProjectionMatrix();
}
resize();
new ResizeObserver(resize).observe(gameCanvas);
window.addEventListener("resize", resize);
window.addEventListener("pageshow", resize);
window.visualViewport?.addEventListener("resize", resize);
// The keyboard can leave the document scrolled after the lobby disappears.
function restoreGameOrigin() {
  if (
    navigator.standalone &&
    window.scrollY &&
    $("#entrance").hidden &&
    !(window.visualViewport?.scale > 1)
  )
    window.scrollTo(0, 0);
}
window.addEventListener("scroll", restoreGameOrigin);
window.visualViewport?.addEventListener("scroll", restoreGameOrigin);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) resize();
});
// Protect motion and video on slower laptops. Ignore isolated stalls and
// background tabs. Only resize after a sustained change in frame times.
let frameTime = 0,
  frames = 0;
function adaptResolution(milliseconds) {
  if (document.hidden || milliseconds <= 0 || milliseconds > 500) return;
  frameTime += milliseconds;
  frames++;
  if (frameTime < 3000 || frames < 30) return;
  const mean = frameTime / frames;
  const next =
    mean > 42
      ? max(0.68, drawScale - 0.16)
      : mean < 20
        ? min(1, drawScale + 0.16)
        : drawScale;
  frameTime = frames = 0;
  if (abs(next - drawScale) > 0.01) {
    drawScale = next;
    resize();
  }
}
renderer.shadowMap.enabled = true;
// This filter honours the light radius. A few centimetres of penumbra
// keep the sun from cutting a hard line across the puppets' faces.
renderer.shadowMap.type = T.PCFShadowMap;
const rgb = (c) => new T.Color(c),
  vec = (...a) => new T.Vector3(...a),
  group = (p = scene) => {
    const g = new T.Group();
    p.add(g);
    return g;
  };
// The cabin and home furnishings share softly rolled wooden edges.
function roundedBoard(w, h, d, r) {
  const k = r > 0.075 ? 5 : 3,
    v = vec(),
    n = vec();
  const g = new T.BoxGeometry(w, h, d, k, k, k),
    p = g.attributes.position,
    norm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    n.set(Math.sign(v.x), Math.sign(v.y), Math.sign(v.z));
    v.set(v.x / w, v.y / h, v.z / d)
      .addScaledVector(n, -0.5 / k)
      .normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(
      i,
      n.x * (w * 0.5 - r) + v.x * r,
      n.y * (h * 0.5 - r) + v.y * r,
      n.z * (d * 0.5 - r) + v.z * r,
    );
  }
  return g;
}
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
  cylinder = new T.CylinderGeometry(1, 1, 1, 48);
function shape(p, geo, c, x, y, z, w, h, d) {
  let m = mesh(p, geo, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
const ball = (p, ...a) => shape(p, sphere, ...a),
  tube = (p, c, x, y, z, r, h) => shape(p, cylinder, c, x, y, z, r, h, r);
const bounce = new T.DirectionalLight(0xfff9eb, 0.64);
bounce.position.set(-4, 3, 5);
scene.add(bounce);
const ambient = new T.HemisphereLight(0xfffaff, 0xffddb5, 1.65),
  sun = new T.DirectionalLight(0xffedc4, 2.1);
scene.add(ambient, sun, sun.target);
sun.castShadow = true;
const shadowPixels = phoneGraphics ? 1280 : 2048;
const shadowExtent = (26 * shadowPixels) / 2048;
sun.shadow.mapSize.set(shadowPixels, shadowPixels);
Object.assign(sun.shadow.camera, {
  left: -shadowExtent,
  right: shadowExtent,
  top: shadowExtent,
  bottom: -shadowExtent,
  near: 0.5,
  far: 110,
});
sun.shadow.normalBias = 0.024;
sun.shadow.radius = 2.45;
sun.shadow.bias = -0.00026;
const clockTime = { value: 0 },
  sunDirection = { value: vec() },
  darkness = { value: 0 },
  twilight = { value: 0 };
const glow = new T.MeshBasicMaterial({ color: 0xffe6be }),
  obstacles = [],
  lowObstacles = [];
const batches = new Map(),
  dummy = new T.Object3D();
function stamp(geo, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
  if (!batches.has(geo)) batches.set(geo, []);
  dummy.position.set(x, y, z);
  dummy.scale.set(w, h, d);
  dummy.rotation.set(rx, ry, rz, "YXZ");
  dummy.updateMatrix();
  batches.get(geo).push([dummy.matrix.clone(), rgb(c)]);
}
function texture(size, paint) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = (x + y * size) * 4;
      paint(x, y, data, k);
      data[k + 3] = 255;
    }
  const tex = new T.DataTexture(data, size, size);
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
// A tileable multiscale noise atlas. Each layer has the same seed in both browsers.
const table = Float32Array.from({ length: 65536 }, () => rand());
function noise(x, z, mask = 255) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = smooth(x - i),
    v = smooth(z - j);
  const p = (a, b) => table[(a & mask) + ((b & mask) << 8)];
  return (
    (1 - v) * ((1 - u) * p(i, j) + u * p(i + 1, j)) +
    v * ((1 - u) * p(i, j + 1) + u * p(i + 1, j + 1))
  );
}
const grainMap = texture(512, (x, z, p, k) => {
  let f = 0,
    amplitude = 0.45;
  for (let n = 8; n <= 256; n *= 2) {
    f += amplitude * noise((x * n) / 512, (z * n) / 512, n - 1);
    amplitude *= 0.555;
  }
  p[k] = f * 255;
  p[k + 1] = noise(x / 4, z / 4, 127) * 255;
  p[k + 2] = rand() * 255;
});
scene.fog = new T.FogExp2(0xc9e7ef, 0.0098);

// Independent starting points keep other parts of the valley stable when one changes.
seed = 783286872;
