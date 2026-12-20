// The leaves are separate moving layers. Flowers, dew and veins on a leaf
// are baked with it, so they all give together under a landing.
const pond = (() => {
  const { x, z, width, depth } = lilyPond;
  const { root } = story.site("Lily pond", x, z, 46);
  root.position.y = 0;
  // The bank can leave the draw range while a leaf is still travelling
  // downstream. Bake and cull the six moving leaves independently.
  const fleet = story.site("Water lilies", 0, 0, Infinity);
  fleet.roaming = true;
  fleet.root.position.y = 0;
  const { oval, cord, patch } = story;

  function leaf(parent, r, big, shade) {
    // Roll the outer lip under the water. Curl both sides of the split
    // inward so the notch stops short of the walkable centre.
    const profile = [
      [0.002, 0.102],
      [0.24, 0.097],
      [0.55, 0.094],
      [0.78, 0.096],
      [0.91, 0.114],
      [0.973, 0.145],
      [1, 0.124],
      [0.99, 0.062],
      [0.89, -0.055],
    ];
    function surface(f, a, h) {
      const slit = (1 - smooth(min(a, tau - a) / 0.28)) * 0.54;
      const radius =
        r * f * (1 - slit + 0.026 * sin(4 * a) + 0.014 * cos(7 * a));
      const curl = 0.032 * sin(3 * a + 0.4) + 0.015 * cos(8 * a) + 0.08 * slit;
      return [cos(a) * radius, r * (h + curl * f * f * f), sin(a) * radius];
    }
    const colors = [],
      base = rgb(shade);
    const blade = patch(
      parent,
      0xffffff,
      big ? 64 : 32,
      profile.length - 1,
      (u, v) => {
        const [f, h] = profile[Math.round(v * (profile.length - 1))],
          a = tau * u;
        const c = base
          .clone()
          .lerp(rgb(0xe4f57e), 0.42 * smooth((v - 0.31) * 3.2))
          .multiplyScalar(
            (0.89 + 0.13 * sin(3 * a) * f + 0.09 * cos(9 * a) * f) *
              (1 - 0.83 * smooth((v - 0.64) * 3)),
          );
        colors.push(c.r, c.g, c.b);
        return surface(f, a, h);
      },
    );
    blade.geometry.setAttribute(
      "color",
      new T.Float32BufferAttribute(colors, 3),
    );
    if (!big) return;
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) * tau) / 9;
      const points = [0, 0.28, 0.53, 0.74, 0.87].map((f) =>
        surface(
          f,
          a + 0.12 * sin(f * PI),
          0.099 + 0.008 * smooth((f - 0.72) / 0.18),
        ),
      );
      cord(parent, 0xb1d866, 0.009, points, 9, 5);
    }
    for (const [a, f, s] of [
      [2.3, 0.73, 0.053],
      [2.5, 0.68, 0.028],
      [4.35, 0.61, 0.038],
    ]) {
      const [u, h, v] = surface(f, a, 0.109);
      oval(parent, 0xb6eee0, u, h + 0.011, v, s, 0.73 * s, s, 9, 6);
      oval(
        parent,
        0xfffce6,
        u + s * 0.3,
        h + 0.011 + s * 0.55,
        v - 0.28 * s,
        s * 0.35,
        s * 0.25,
        s * 0.35,
        7,
        5,
      );
    }
  }

  function lily(parent, u, h, v, size, white) {
    const flower = group(parent);
    flower.position.set(u, h, v);
    flower.scale.setScalar(size);
    // Scoop each petal toward a pointed tip. Blush deepens at the folds.
    for (let j = 0; j < 2; j++) {
      const n = j ? 7 : 9;
      for (let i = 0; i < n; i++) {
        const colors = [];
        const petal = patch(flower, 0xffffff, 6, 7, (s, t) => {
          const w = s * 2 - 1,
            span = Math.pow(sin(PI * t), 0.69);
          const tint = rgb(white ? 0xff972d : 0xc41c6a).lerp(
            rgb(white ? 0xfff8de : 0xffbed9),
            smooth(t + 0.14 * w * w + 0.12 * j),
          );
          colors.push(tint.r, tint.g, tint.b);
          return [
            w * span * (j ? 0.078 : 0.096),
            0.015 +
              0.072 * span * w * w +
              (j ? 0.217 : 0.141) * t * t +
              0.036 * t,
            0.018 + (j ? 0.195 : 0.31) * t,
          ];
        });
        petal.geometry.setAttribute(
          "color",
          new T.Float32BufferAttribute(colors, 3),
        );
        petal.rotation.y = (i * tau) / n + 0.43 * j;
      }
    }
    oval(flower, 0xffaa26, 0, 0.125, 0, 0.108, 0.103, 0.108);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      oval(
        flower,
        0xffdf61,
        0.076 * cos(a),
        0.213 + 0.013 * sin(5 * a),
        0.076 * sin(a),
        0.029,
        0.056,
        0.029,
        7,
        4,
      );
    }
  }

  const pads = lilyPads.map(([px, pz, r, angle], i) => {
    const node = fleet.layer(fleet.root);
    node.position.set(px, 0, pz);
    node.rotation.set(0, angle, 0, "ZXY");
    leaf(node, r, true, i % 2 ? 0x63b94d : 0x81bf46);
    // Keep an open landing spot between the flower and the split.
    lily(node, -r * 0.62, 0.088 * r, -r * 0.35, i === 2 ? 1.2 : 0.88, i % 2);
    return {
      id: i,
      node,
      x: px,
      z: pz,
      r,
      level: 0.1 * r,
      pressed: 0,
      vx: 0,
      vz: 0,
      speed: 0,
      wake: 0,
      targetX: px,
      targetZ: pz,
    };
  });

  // Fringes of little leaves grow in the quiet coves. Leave the two
  // ends of the crossing and the swimming channel between them open.
  for (const [a, s] of [
    [0.28, 0.38],
    [0.72, 0.39],
    [1.01, 0.31],
    [1.28, 0.42],
    [1.67, 0.43],
    [1.99, 0.38],
    [2.28, 0.27],
    [2.69, 0.32],
    [3.64, 0.4],
    [4.63, 0.36],
    [5.68, 0.37],
  ]) {
    const f = pondRadius(a) - 0.11;
    const u = width * f * cos(a),
      v = depth * f * sin(a);
    if (
      channelDistance(x + u, z + v) < 0.36 ||
      pads.some((p) => hypot(p.x - x - u, p.z - z - v) < p.r + 0.82)
    )
      continue;
    for (let i = -1; i <= 1; i++) {
      const stem = group(root);
      stem.position.set(u - i * 0.57 * sin(a), 0.003, v + i * 0.57 * cos(a));
      stem.rotation.y = a * 3 + i * 1.6;
      leaf(stem, i ? s * 0.57 : s, false, i ? 0x57ae65 : 0x82bd45);
      if (!i) lily(stem, 0, 0.09 * s, 0, 0.89, a < 2);
    }
  }
  function reeds(u, v, a) {
    const h = wildlifeGround(x + u, z + v);
    if (h < -0.22) return;
    const s = 0.72 + 0.35 * cos(9 * a);
    for (let j = 0; j < 3; j++) {
      const w = (0.14 + 0.073 * cos(7 * a + j)) * s;
      oval(
        root,
        [0xd2a790, 0xa29195, 0xe3c4a0][j],
        u - 0.25 * j * sin(a),
        h - 0.025,
        v + 0.25 * j * cos(a),
        1.32 * w,
        w * 0.83,
        w,
        10,
        7,
      ).rotation.y = -a + 0.6;
    }
    for (let j = 0; j < 7; j++) {
      const k = (j - 3) * 0.071;
      const blade = patch(root, j % 2 ? 0x85bc49 : 0x519c54, 3, 7, (b, t) => {
        const w = (b - 0.5) * (0.11 - 0.106 * t * t);
        return [
          w,
          0.03 * abs(b - 0.5) +
            (0.47 + 0.2 * sin(j * 4 + a)) * t * s -
            0.076 * t * t,
          0.31 * t * t * s + 0.036 * t,
        ];
      });
      blade.position.set(u + k * sin(a), h - 0.06, v - k * cos(a));
      blade.rotation.y = j * 2.4 + a;
    }
    for (let j = 0; j < 2; j++) {
      const height = (0.65 + 0.24 * j) * s;
      const stem = group(root);
      stem.position.set(u - 0.134 * j, h - 0.09, v + 0.12 * j);
      stem.rotation.z = 0.19 * sin(11 * a + j * 2);
      story.post(stem, 0x88aa46, 0, 0.5 * height, 0, 0.018, height, 0.011, 7);
      oval(stem, 0xad633d, 0, height, 0, 0.053, 0.164 * s, 0.054, 9, 7);
      oval(stem, 0xffd498, 0, height + 0.16 * s, 0, 0.022, 0.04, 0.021, 7, 4);
    }
  }

  // The channels stay clear all the way through the ring of rushes.
  for (let i = 0; i < 42; i++) {
    const a = i * 2.4;
    if (abs(sin(a)) < 0.32) continue;
    const f = pondRadius(a) - 0.012 + 0.023 * sin(12 * a);
    const u = width * f * cos(a),
      v = depth * f * sin(a);
    if (channelDistance(x + u, z + v) > 0.42) reeds(u, v, a);
  }
  for (const [u, v] of [
    [4.84, 5.02],
    [8.65, 6.85],
    [8.4, 5.18],
    [11.46, 4.76],
    [12.06, 8.05],
    [15.18, 4.46],
    [15.52, 8.22],
  ]) {
    reeds(u - x, v - z, u * 1.7);
  }

  // A bounded batch of soft, expanding rings for every swimmer. A stroke
  // leaves its ring at the tuft, so the wake shows the turn taken.
  const rings = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2).rotateX(-PI / 2),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: { night: darkness },
      vertexShader: `
      varying vec2 uvRing;
      varying float strength;
      void main(){
        uvRing=position.xz;
        strength=instanceMatrix[1].y;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 uvRing;
      varying float strength;
      uniform float night;
      void main(){
        float d=length(uvRing);
        float edge=abs(d-.82+.017*sin(17.*uvRing.x+12.*uvRing.y));
        float alpha=(1.-smoothstep(.009,.078,edge))*strength*(.66+.31*sin(5.*uvRing.y+3.*uvRing.x));
        gl_FragColor=vec4(mix(vec3(1.,1.6,1.38),vec3(.27,.65,1.),night),alpha);
      }`,
    }),
    32,
  );
  scene.add(rings);
  rings.count = 0;
  rings.frustumCulled = false;
  const ripples = [];
  const transform = new T.Matrix4();
  function splash(u, v, r) {
    if (hypot(u - me.root.position.x, v - me.root.position.z) > 17) return;
    if (ripples.length >= rings.instanceMatrix.count) ripples.shift();
    ripples.push({ u, v, r, age: 0 });
  }
  function floatLeaf(pad, dt) {
    const { id, node, x, z, r, vx, vz, speed } = pad;
    waterMat.uniforms.pads.value[id].set(x, z, r);
    node.visible =
      (me.root.position.x - x) ** 2 + (me.root.position.z - z) ** 2 < 46 ** 2;
    pad.pressed *= Math.exp(-dt * 5);
    const bob =
      0.014 * sin(clockTime.value * 1.9 + id * 2.5) - 0.051 * pad.pressed;
    node.position.set(x, bob, z);
    // The lip lifts into the current. Keep the centre under the rider.
    node.rotation.z = vx * 0.016;
    node.rotation.x = -vz * 0.016;
    pad.level = bob + r * 0.1;
    if (!node.visible || speed < 0.15) return;
    pad.wake -= speed * dt;
    if (pad.wake > 0) return;
    pad.wake = 0.46;
    for (const side of [-1, 1]) {
      splash(
        x - ((0.73 * vx + side * 0.68 * vz) * r) / speed,
        z - ((0.73 * vz - side * 0.68 * vx) * r) / speed,
        0.29 + 0.052 * speed,
      );
    }
  }
  // Wake rings must still advance far upriver when this site is culled.
  function moveWake(dt) {
    if (!ripples.length && !rings.count) return;
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.age += dt * 1.02;
      if (r.age >= 1) ripples.splice(i, 1);
    }
    rings.count = ripples.length;
    for (let i = 0; i < rings.count; i++) {
      const { u, v, r, age } = ripples[i];
      const size = r * (0.45 + age);
      transform.makeScale(size, 0.56 * (1 - age) ** 2, size);
      transform.setPosition(u, 0.009, v);
      rings.setMatrixAt(i, transform);
    }
    if (rings.count) rings.instanceMatrix.needsUpdate = true;
  }
  return { pads, splash, moveWake, floatLeaf };
})();
