// The bees take short trips between actual daisy heads. Their two wings
// hinge independently of the body, even when all of them share one mesh.
function bumblebees(flowers) {
  const flights = [];
  for (const [x, z] of [
    [1.45, 15.92],
    [-3.4, 11],
    [4.85, 5.6],
    [-4, -8],
    [11, -13],
    [14.2, -25],
    [6.8, 20.8],
    [-15.4, 21],
    [-10, -21],
    [-19.8, 7.5],
    [-10, 7.9],
    [8, 7.3],
    [15, 11],
  ]) {
    const byDistance = (a, b) =>
      (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2;
    const patch = flowers
      .filter((p) => hypot(p.x - x, p.z - z) < 3.5)
      .sort(byDistance);
    if (!patch.length) continue;
    const start = patch[0],
      end = patch.find(
        (p) => p.distanceTo(start) > 1.65 && abs(p.y - start.y) < 0.64,
      );
    if (end) flights.push([start, end]);
  }
  if (!flights.length) return () => {};
  const shell = new T.SphereGeometry(1, 16, 10),
    bead = new T.SphereGeometry(1, 8, 6);
  const position = [],
    color = [],
    index = [];
  // The bands follow the curvature of a single, egg-shaped abdomen.
  function part(geo, x, y, z, w, h, d, tint) {
    const first = position.length / 3,
      p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = p.getY(i),
        l = p.getZ(i);
      position.push(x + w * u, y + h * v, z + d * l);
      let c = tint;
      if (!tint)
        c =
          l < -0.75
            ? 0xffe6b3
            : l < -0.43 || (l > 0.15 && l < 0.62)
              ? 0x532c24
              : 0xffbb29;
      color.push(
        ...rgb(c)
          .multiplyScalar(0.92 + 0.18 * v)
          .toArray(),
      );
    }
    for (const i of geo.index.array) index.push(first + i);
  }
  part(shell, 0, 0, -0.024, 0.084, 0.085, 0.12);
  part(shell, 0, 0.011, 0.061, 0.077, 0.075, 0.068, 0xffbd36);
  for (const sign of [-1, 1]) {
    part(bead, sign * 0.038, 0.021, 0.118, 0.013, 0.017, 0.011, 0x331f26);
    part(bead, sign * 0.037, 0.027, 0.127, 0.005, 0.005, 0.004, 0xfffdfb);
    part(bead, sign * 0.052, 0.001, 0.108, 0.012, 0.007, 0.01, 0xff8353);
    part(bead, sign * 0.033, 0.083, 0.073, 0.004, 0.03, 0.004, 0x623029);
    part(bead, sign * 0.033, 0.111, 0.073, 0.008, 0.008, 0.008, 0x412432);
    for (let i = 0; i < 2; i++)
      part(
        bead,
        sign * 0.05,
        -0.063,
        0.043 - 0.089 * i,
        0.013,
        0.02,
        0.018,
        0x482027,
      );
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const bodies = new T.InstancedMesh(
    geo,
    new T.MeshLambertMaterial({ vertexColors: true }),
    flights.length,
  );
  const foil = new T.SphereGeometry(1, 12, 8)
    .scale(0.074, 0.012, 0.046)
    .translate(0.075, 0, 0);
  const wings = new T.InstancedMesh(
    foil,
    new T.MeshStandardMaterial({
      color: 0xfffaf1,
      emissive: 0x57524b,
      roughness: 0.7,
      transparent: true,
      opacity: 0.81,
      depthWrite: false,
    }),
    flights.length * 2,
  );
  bodies.castShadow = true;
  bodies.receiveShadow = true;
  bodies.frustumCulled = wings.frustumCulled = false;
  scene.add(bodies, wings);
  const body = new T.Object3D(),
    wing = new T.Object3D();
  return function pollinate(t, night, eye) {
    let n = 0;
    for (let i = 0; i < flights.length; i++) {
      const [a, b] = flights[i];
      if (night > 0.45 || eye.distanceToSquared(a) > 225) continue;
      const beat = t * (1.02 + i * 0.026) + i * 4.77;
      const arc = sin(beat),
        sway = sin(beat * 2.7) * 0.09;
      body.position.lerpVectors(a, b, smooth(0.5 - 0.55 * cos(beat)));
      body.position.x += arc * 0.38;
      body.position.y +=
        0.14 + arc * arc * (0.54 + sway) + 0.04 * sin(beat * 6);
      body.position.z += arc * 0.21;
      body.scale.setScalar(
        (1 - smooth(night * 2.22)) *
          smooth((body.position.distanceTo(eye) - 0.82) / 1.33),
      );
      body.rotation.set(
        0.16 + 0.27 * cos(beat * 2),
        Math.atan2(b.x - a.x, b.z - a.z) + PI * 0.5 * (1 - Math.tanh(3 * arc)),
        0.145 * sin(beat * 4),
        "YXZ",
      );
      body.updateMatrix();
      bodies.setMatrixAt(n, body.matrix);
      for (let j = 0; j < 2; j++) {
        const s = j === 0 ? 1 : -1;
        wing.position.set(0.03 * s, 0.064, 0);
        wing.rotation.set(
          0,
          j * PI + s * 0.36,
          0.54 + 0.66 * sin(beat * 49),
          "YXZ",
        );
        wing.updateMatrix();
        wings.setMatrixAt(n * 2 + j, wing.matrix.premultiply(body.matrix));
      }
      n++;
    }
    bodies.count = n;
    wings.count = n * 2;
    bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
    bodies.visible = wings.visible = n > 0;
  };
}
const pollinate = bumblebees(blossoms);
