// The puppets are continuous clay surfaces. A signed field defines the rest
// pose. Surface nets turn the zero crossing into a smooth, riggable mesh.
function claySurface(distance, step, extraHeight) {
  const nx = Math.ceil(1.7 / step),
    ny = Math.ceil((2.57 + extraHeight) / step),
    nz = Math.ceil(1.68 / step);
  const stride = [1, nx, nx * ny];
  const field = new Float32Array(nx * ny * nz);
  const cells = new Int32Array(field.length);
  const ox = -0.85,
    oy = -0.06,
    oz = -1.01;
  let n = 0;
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        field[n++] = distance(ox + i * step, oy + j * step, oz + k * step);
  const verts = [],
    tri = [],
    corners = [],
    edges = [];
  for (let i = 0; i < 8; i++) {
    corners.push((i & 1) + ((i >> 1) & 1) * nx + (i >> 2) * nx * ny);
    for (let d = 0; d < 3; d++) if (!(i & (1 << d))) edges.push([i, d]);
  }
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const idx = i + nx * (j + k * ny);
        const a = field[idx];
        if (abs(a) > step * 2.2) continue;
        let x = 0,
          y = 0,
          z = 0,
          count = 0;
        // Average intersections along the twelve edges of this cell.
        for (const [corner, d] of edges) {
          const q = idx + corners[corner],
            u = field[q],
            v = field[q + stride[d]];
          if (u < 0 === v < 0) continue;
          const t = u / (u - v);
          x += (corner & 1) + (d === 0 ? t : 0);
          y += ((corner >> 1) & 1) + (d === 1 ? t : 0);
          z += (corner >> 2) + (d === 2 ? t : 0);
          count++;
        }
        if (!count) continue;
        const base = verts.length / 3;
        cells[idx] = base;
        verts.push(
          ox + (i + x / count) * step,
          oy + (j + y / count) * step,
          oz + (k + z / count) * step,
        );
        for (let d = 0; d < 3; d++) {
          if (a < 0 === field[idx + stride[d]] < 0) continue;
          const e = stride[(d + 1) % 3],
            f = stride[(d + 2) % 3];
          const b = cells[idx - e],
            c = cells[idx - e - f],
            h = cells[idx - f];
          if (a < 0) tri.push(base, b, c, base, c, h);
          else tri.push(base, h, c, base, c, b);
        }
      }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setIndex(tri);
  const normals = [];
  const e = step * 0.65;
  for (let i = 0; i < verts.length; i += 3) {
    let x = verts[i],
      y = verts[i + 1],
      z = verts[i + 2];
    let normal = vec(
      distance(x + e, y, z) - distance(x - e, y, z),
      distance(x, y + e, z) - distance(x, y - e, z),
      distance(x, y, z + e) - distance(x, y, z - e),
    ).normalize();
    normals.push(normal.x, normal.y, normal.z);
  }
  geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  return geo;
}

function join(a, b, k) {
  const u = max(k - abs(a - b), 0);
  return min(a, b) - (0.25 * u * u) / k;
}
function egg(x, y, z, w, h, d) {
  x /= w;
  y /= h;
  z /= d;
  return (Math.sqrt(x * x + y * y + z * z) - 1) * min(w, h, d);
}

// Give the standing collar room under Mamma's chin. Keep the arms and
// shoulders fixed, lengthening only the neck below the original face.
const neckRise = 0.18;
function puppetGeometry(mamma) {
  const width = mamma ? 1 : 1.04;
  const rise = mamma ? neckRise : 0;
  function field(x, y, z) {
    const u = abs(x);
    let d = egg(x, y - 0.8, z + 0.027, 0.501 * width, 0.525, 0.495 * width);
    const neckY = y - rise * smooth((y - 1.16) / (0.32 + rise));
    d = join(d, egg(x, neckY - 1.18, z, 0.419, 0.465, 0.39), 0.199);
    const faceY = y - rise;
    if (faceY > 1.16) {
      d = join(d, egg(x, faceY - 1.767, z + 0.073, 0.379, 0.529, 0.377), 0.17);
      d = join(d, egg(x, faceY - 1.611, z + 0.453, 0.364, 0.329, 0.386), 0.122);
      if (faceY > 1.94 && mamma) {
        const h = faceY - 2.238;
        const l = u - 0.23 - 0.33 * h;
        const ear = egg(
          l,
          h,
          z + 0.017,
          0.111 - 0.216 * h,
          0.192,
          0.1 - 0.135 * h,
        );
        const inside = egg(l, h - 0.034, z + 0.094, 0.065, 0.124, 0.052);
        d = join(d, -join(-ear, inside, 0.03), 0.044);
      }
    }
    if (y < 0.71) {
      d = join(
        d,
        egg(
          u - 0.24,
          y - 0.304,
          z,
          0.166 + 0.069 * (y - 0.21),
          0.319,
          0.168 + 0.097 * (y - 0.2),
        ),
        0.081,
      );
      d = join(
        d,
        egg(u - 0.24, y - 0.099, z + 0.062, 0.161, 0.109, 0.225),
        0.056,
      );
    }
    if (y > 0.44 && y < 1.53 && u > 0.207) {
      // A plump, bowed upper arm tapers toward the little curled fingers.
      // Keep the hand clear of the hip, even as the arm swings inwards.
      const a = clamp((1.26 - y) / 0.55, 0, 1);
      const arm = u - 0.409 - 0.274 * a - 0.136 * sin(PI * a);
      let limb = egg(arm, y - 1.024, z + 0.109 * a, 0.122, 0.342, 0.143);
      limb = join(
        limb,
        egg(u - 0.681, y - 0.761, z + 0.129, 0.112, 0.131, 0.126),
        0.062,
      );
      limb = join(
        limb,
        egg(u - 0.618, y - 0.781, z + 0.217, 0.07, 0.084, 0.073),
        0.033,
      );
      if (y < 0.82)
        for (let k = -1; k <= 1; k++) {
          limb = join(
            limb,
            egg(
              u - 0.684 - 0.049 * k,
              y - 0.686 - 0.014 * abs(k),
              z + 0.168,
              0.047,
              0.072,
              0.074,
            ),
            0.012,
          );
        }
      d = join(d, limb, 0.033 + 0.082 * smooth((y - 0.93) / 0.265));
    }
    return d;
  }
  const geo = claySurface(field, 0.017, rise);
  const p = geo.attributes.position,
    n = geo.attributes.normal;
  const indices = [],
    weights = [],
    shades = [];
  // Joint order is pelvis, head, left/right hands and left/right feet.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      u = abs(x);
    const head = smooth((y - rise - 1.217) / 0.263);
    // The thumb curls inward alongside the belly. Keep the whole palm
    // rigid when a raised hand moves far from the hips.
    const blend = smooth((y - 0.953) / 0.116);
    const palm = smooth((hypot(x, z + 0.027) - 0.525) / 0.029);
    const shoulderWeight = smooth(
      (u - 0.35 - 0.174 * smooth((1.28 - y) / 0.37)) / 0.069,
    );
    const arm =
      (palm + (shoulderWeight - palm) * blend) *
      smooth((y - 0.54) / 0.073) *
      smooth((1.394 - y) / 0.24) *
      (1 - head);
    const foot = smooth((0.54 - y) / 0.283) * smooth((u - 0.018) / 0.124);
    indices.push(0, 1, x < 0 ? 2 : 3, x < 0 ? 4 : 5);
    weights.push(1 - head - arm - foot, head, arm, foot);
    // Leave room under the fitted bodice for the animated shoulder seam.
    // Taper the hidden torso only, keeping the sleeves and neck full.
    if (mamma && y > 0.79 && y < 1.32 + rise) {
      const fit =
        1 -
        0.079 *
          smooth((y - 0.79) / 0.13) *
          smooth((1.32 + rise - y) / 0.08) *
          (1 - arm);
      // Tuck the upper arm cap under the gathered sleeve as it swings.
      const shoulder = smooth((u - 0.34) / 0.08) * smooth((y - 1.16) / 0.14);
      p.setXYZ(i, x * fit, y - 0.047 * shoulder, z * fit);
    }
    // Bake proximity shadows from the sculpt into the surface, even where
    // a camera depth buffer can't see the contact between hand and hip.
    const facing = vec(n.getX(i), n.getY(i), n.getZ(i));
    let ao = 1;
    for (const r of [0.045, 0.12, 0.23]) {
      const free =
        field(x + facing.x * r, y + facing.y * r, z + facing.z * r) / r;
      ao -= 0.143 * clamp(1 - free, 0, 1);
    }
    const band = (k, r) => Math.exp(-(((y - k) / r) ** 2));
    ao -= 0.35 * band(1.34 + rise, 0.12) * smooth(-z * 3) - 0.03 * n.getY(i);
    ao -= 0.36 * band(0.01, 0.14);
    if (!mamma) ao -= 0.32 * band(2.174, 0.104);
    if (mamma) ao -= 0.23 * band(0.877, 0.085) * smooth((0.55 - u) / 0.053);
    const cheek =
      Math.exp(-(((z + 0.54) / 0.167) ** 2)) *
      band(1.763 + rise, 0.102) *
      smooth((u - 0.145) * 6.5);
    const inner = smooth((y - rise - 2.22) * 11) * smooth((-z - 0.018) * 23);
    const pink = cheek * 0.49 + inner * 0.56;
    // A soft recess around the stitched eye, with a warm shadow at the brow.
    ao -=
      0.21 *
      smooth((-z - 0.25) * 9) *
      band(2.01 + rise, 0.108) *
      Math.exp(-(((u - 0.156) / 0.093) ** 2));
    ao = clamp(ao, 0.08, 1.03);
    shades.push(ao, ao ** 1.25 * (1 - pink), ao ** 1.48 * (1 - pink * 0.8));
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  return geo;
}

// Each short, tapered tuft is bound to the same joints as its root.
// A deterministic scatter keeps the silhouette soft as the puppet moves.
const coats = new WeakMap();
function makeCoat(skin) {
  const { position, normal, skinIndex, skinWeight, color } =
    skin.geometry.attributes;
  const p = [],
    n = [],
    joints = [],
    weights = [],
    shades = [];
  let state = 17147;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const v = vec(),
    N = vec(),
    strand = vec(),
    width = vec();
  for (let i = 0; i < position.count; ++i) {
    if (next() < 0.29) continue;
    v.fromBufferAttribute(position, i);
    N.fromBufferAttribute(normal, i);
    width
      .set(next() - 0.5, next() - 0.5, next() - 0.5)
      .cross(N)
      .normalize()
      .multiplyScalar(0.0026 + 0.002 * next());
    strand.crossVectors(N, width).multiplyScalar(5 * next() - 2.5);
    strand.y -= 0.004;
    strand.addScaledVector(N, 0.006 + 0.008 * next());
    const tint = 0.955 + 0.1 * next();
    for (let k = -1; k <= 1; k++) {
      const delta = k ? width : strand,
        s = k || 1;
      p.push(v.x + s * delta.x, v.y + s * delta.y, v.z + s * delta.z);
      n.push(N.x, N.y, N.z);
      const light = tint * (k ? 1 : 1.13);
      shades.push(
        color.getX(i) * light,
        color.getY(i) * light,
        color.getZ(i) * light,
      );
      for (let b = 0; b < 4; b++) {
        joints.push(skinIndex.array[i * 4 + b]);
        weights.push(skinWeight.array[i * 4 + b]);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
  geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  return geo;
}
function plushNap(skin) {
  if (!coats.has(skin.geometry)) coats.set(skin.geometry, makeCoat(skin));
  const nap = new T.SkinnedMesh(
    coats.get(skin.geometry),
    velvet(0xfff9ef, true, true),
  );
  nap.frustumCulled = false;
  nap.receiveShadow = true;
  // Leave the smooth body depth intact for occlusion and depth of field.
  nap.material.depthWrite = false;
  nap.renderOrder = 1;
  skin.add(nap);
  nap.bind(skin.skeleton, skin.bindMatrix);
  return nap;
}

// Skip the little tufts hidden under a jacket. They can otherwise sparkle
// through the cloth at phone resolution. Share the original vertex buffers
// and build only one list of exposed triangles for both jacket colours.
const jacketNaps = new WeakMap();
function jacketNap(full) {
  if (jacketNaps.has(full)) return jacketNaps.get(full);
  const cut = new T.BufferGeometry(),
    exposed = [];
  for (const [name, attr] of Object.entries(full.attributes))
    cut.setAttribute(name, attr);
  const p = full.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    const y = p.getY(i);
    const hand = abs(p.getX(i)) > 0.56 && y < 1.02;
    const chin = y > 1.18 && p.getZ(i) < -0.37;
    if (y < 0.64 || y > 1.42 || hand || chin) exposed.push(i, i + 1, i + 2);
  }
  cut.setIndex(exposed);
  jacketNaps.set(full, cut);
  return cut;
}

// A soft grazing light on the nap of the fabric, with fine, surface-locked
// flecks. The light changes color with the sun and the lanterns.
function velvet(color, skin = false, nap = false) {
  const mat = new T.MeshStandardMaterial({
    color,
    roughness: 0.92,
    vertexColors: skin,
    side: nap ? T.DoubleSide : T.FrontSide,
  });
  // Both the nap and the jacket use double-sided skinned geometry. Only
  // the nap needs its normals corrected on the back of each little tuft.
  if (nap) mat.customProgramCacheKey = () => "plush-nap";
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 vFiber;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vFiber=position;",
      );
    if (nap)
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\n normal*=faceDirection;",
      );
    // At a grazing angle MSAA can extrapolate vertex color outside a very
    // thin triangle. Keep that value in range before the sheen square root.
    shader.fragmentShader =
      "varying vec3 vFiber;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      diffuseColor.rgb=clamp(diffuseColor.rgb,0.,1.);`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      vec3 thread=fract(floor(vFiber*vec3(295.,191.,297.))*vec3(.1031,.1030,.0973));
      thread+=dot(thread,thread.yzx+33.33);
      float grain=fract((thread.x+thread.y)*thread.z);
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.28);
      float up=clamp((inverseTransformDirection(normal,viewMatrix)).y+.58, .08,1.0);
      vec3 skyLight=hemisphereLights[0].skyColor;
      vec3 key=directionalLights[0].color;
      vec3 nw=inverseTransformDirection(normal,viewMatrix);
      float transmission=smoothstep(-.93,.91,dot(nw,normalize(vec3(.94,.4,-.33))));
      outgoingLight+=key*transmission*(rim*.23+.042)*diffuseColor.rgb;
      outgoingLight*=.79+.21*smoothstep(-.89,.52,nw.y);
      outgoingLight*=.927+.146*grain;
      outgoingLight+=rim*up*(.33+.38*grain)*skyLight*sqrt(diffuseColor.rgb);
      #include <opaque_fragment>`,
        );
  };
  return mat;
}
function sweep(parent, c, points, r, n = 10) {
  const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => vec(x, y, z)));
  return mesh(parent, new T.TubeGeometry(curve, 24, r, n), c, 0, 0, 0);
}
function lathe(parent, c, profile) {
  const curve = new T.SplineCurve(profile.map(([r, y]) => new T.Vector2(r, y)));
  const geo = new T.LatheGeometry(curve.getPoints(profile.length * 4), 56);
  return mesh(parent, geo, c, 0, 0, 0);
}
function feltHat(head) {
  const hat = group(head);
  hat.position.set(0.007, 0.781, -0.095);
  hat.rotation.set(0.087, 0, -0.055);
  const felt = velvet(0x302938);
  const form = lathe(hat, felt, [
    [0.001, -0.034],
    [0.295, -0.037],
    [0.393, -0.025],
    [0.43, -0.002],
    [0.438, 0.025],
    [0.416, 0.045],
    [0.328, 0.045],
    [0.31, 0.102],
    [0.302, 0.256],
    [0.325, 0.413],
    [0.318, 0.445],
    [0.288, 0.461],
    [0.001, 0.475],
  ]);
  const p = form.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    p.setY(
      i,
      p.getY(i) +
        0.046 * smooth((abs(x) - 0.27) / 0.17) -
        0.015 * smooth((abs(z) - 0.31) / 0.11),
    );
  }
  form.geometry.computeVertexNormals();
  lathe(hat, velvet(0x6d3741), [
    [0.316, 0.058],
    [0.325, 0.067],
    [0.319, 0.136],
    [0.311, 0.15],
    [0.304, 0.141],
  ]);
  // Piped grosgrain ribbon with a tiny brass stud and buckle.
  const satin = velvet(0xb67853);
  for (const [r, y] of [
    [0.324, 0.074],
    [0.317, 0.138],
  ])
    mesh(hat, new T.TorusGeometry(r, 0.004, 6, 64), satin, 0, y, 0).rotation.x =
      PI / 2;
  const buckle = group(hat);
  buckle.rotation.y = 0.79;
  sweep(
    buckle,
    0xe6a45f,
    [
      [-0.033, 0.067, 0.322],
      [-0.04, 0.101, 0.322],
      [-0.033, 0.144, 0.319],
      [0.033, 0.144, 0.319],
      [0.04, 0.101, 0.322],
      [0.033, 0.067, 0.322],
      [-0.033, 0.067, 0.322],
    ],
    0.009,
  );
  ball(buckle, 0xeca94f, 0, 0.104, 0.323, 0.012, 0.012, 0.01);
  return hat;
}
// Each fold hangs from the waist. The long hem carries more momentum
// than the short scallops. Skin the trim with the fabric it is sewn to.
function drapeSkirt(cloth) {
  const count = 16;
  const waist = new T.Bone();
  cloth.add(waist);
  const folds = Array.from({ length: count * 2 }, (_, i) => {
    const bone = new T.Bone();
    waist.add(bone);
    const a = (i * tau) / count;
    const short = i >= count;
    return {
      bone,
      a,
      short,
      x: sin(a),
      z: cos(a),
      velocity: vec(),
      rotation: vec(),
      rate: (short ? 21 : 15) + 1.5 * sin(a * 3),
    };
  });
  const rig = new T.Skeleton([waist, ...folds.map((fold) => fold.bone)]);
  function sew(geo, mat, layer) {
    const p = geo.attributes.position;
    const ids = [],
      weights = [];
    const short = layer === "petals";
    const base = short ? count + 1 : 1;
    for (let i = 0; i < p.count; i++) {
      const sector = (Math.atan2(p.getX(i), p.getZ(i)) * count) / tau;
      const k = Math.round(sector),
        u = sector - k;
      const drop = clamp(-p.getY(i) / (short ? 0.36 : 0.644), 0, 1);
      const weight = drop * drop * (layer === "lace" ? 0.87 : 1);
      // A quadratic spline across three neighboring folds keeps the
      // pleats rounded and continuous at the back seam.
      for (let j = -1; j <= 1; j++) ids.push(base + ((k + count + j) % count));
      ids.push(0);
      weights.push(
        weight * 0.5 * (0.5 - u) ** 2,
        weight * (0.75 - u * u),
        weight * 0.5 * (0.5 + u) ** 2,
        1 - weight,
      );
    }
    geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(ids, 4));
    geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
    const panel = new T.SkinnedMesh(geo, mat);
    panel.name = "skirt-" + layer;
    panel.bind(rig, new T.Matrix4());
    panel.frustumCulled = false;
    panel.receiveShadow = panel.castShadow = true;
    cloth.add(panel);
  }
  const goal = vec(),
    force = vec();
  let facing;
  function move(dt, t, step, amount, angle) {
    const delta = angle - (facing ?? angle);
    facing = angle;
    const turn = clamp(
      Math.atan2(sin(delta), cos(delta)) / max(dt, 0.001),
      -5,
      5,
    );
    // Substep the springs on slow frames. A leg lifts the fabric on
    // the same diagonal, while the other folds flutter and fall back.
    const steps = max(1, Math.ceil(dt * 90)),
      h = dt / steps;
    for (const { bone, a, x, z, velocity, rotation, rate, short } of folds) {
      const ripple = sin(t * 2.7 + 3 * a) + 0.48 * sin(t * 4.1 - 5 * a);
      const kick = max(0, -2 * x * z * step);
      const flare = 0.018 * ripple + 0.13 * kick + 0.048 * amount;
      goal.set(
        -z * flare - 0.1 * amount,
        -0.052 * turn + 0.043 * step + 0.012 * sin(t * 1.8 + a),
        x * flare - 0.089 * step + 0.019 * cos(t * 1.9),
      );
      if (short) goal.multiplyScalar(0.39);
      for (let i = 0; i < steps; i++) {
        force
          .subVectors(goal, rotation)
          .multiplyScalar(rate)
          .addScaledVector(velocity, -1.35);
        velocity.addScaledVector(force, h * rate);
        rotation.addScaledVector(velocity, h);
      }
      bone.rotation.setFromVector3(rotation);
    }
    return folds[0].bone.rotation;
  }
  return { sew, move };
}

// Rose satin, with a folded overskirt and cream petticoat.
function princessDress(pelvis, arms, head) {
  const rose = velvet(0xe66592),
    silk = velvet(0xffa4bd),
    cream = velvet(0xfff0cf),
    raspberry = velvet(0xbe3360),
    gold = new T.MeshStandardMaterial({
      color: 0xffbe48,
      roughness: 0.32,
      metalness: 0.1,
    }),
    jewel = new T.MeshStandardMaterial({ color: 0xe83161, roughness: 0.18 });
  function loop(parent, mat, r, w, y, z = 0) {
    const ring = mesh(parent, new T.TorusGeometry(r, w, 8, 64), mat, 0, y, z);
    ring.rotation.x = PI / 2;
    return ring;
  }
  // The tiara fits between the ears and rides the head bone.
  const crown = group(head);
  crown.position.set(0, 0.847, -0.12);
  crown.rotation.x = 0.16;
  loop(crown, gold, 0.188, 0.021, 0).scale.y = 0.91;
  const coronet = new T.PlaneGeometry(1, 1, 112, 8);
  const rim = coronet.attributes.position;
  for (let i = 0; i < rim.count; i++) {
    const a = rim.getX(i) * tau,
      h = rim.getY(i) + 0.5;
    const radius = 0.185 + 0.027 * h * h;
    const tips =
      0.05 + (0.105 + 0.044 * cos(a)) * ((cos(6 * a) + 1) * 0.5) ** 1.85;
    rim.setXYZ(i, radius * sin(a), h * tips, -0.92 * radius * cos(a));
  }
  coronet.computeVertexNormals();
  gold.side = T.DoubleSide;
  mesh(crown, coronet, gold, 0, 0, 0);
  for (let j = 0; j < 6; j++) {
    const a = (j * PI) / 3;
    ball(
      crown,
      gold,
      0.212 * sin(a),
      0.155 + 0.044 * cos(a),
      -0.195 * cos(a),
      0.028,
      0.028,
      0.028,
    );
  }
  ball(crown, jewel, 0, 0.076, -0.182, 0.041, 0.052, 0.025);
  ball(crown, cream, 0.012, 0.097, -0.203, 0.01, 0.012, 0.006);
  // Fit the bodice to the curved chest with a piped neckline and
  // gathered sleeves, each attached to the corresponding shoulder.
  const bodice = lathe(pelvis, rose, [
    [0.49, 0.852],
    [0.518, 0.899],
    [0.506, 0.974],
    [0.459, 1.095],
    [0.45, 1.225],
    [0.436, 1.319],
    [0.407, 1.405],
    [0.401, 1.47],
    [0.353, 1.472],
  ]);
  bodice.position.z = -0.018;
  // Slope the seam down under the chin and roll it up at the nape.
  const seam = bodice.geometry.attributes.position;
  for (let i = 0; i < seam.count; i++) {
    const y = seam.getY(i);
    const x = seam.getX(i),
      z = seam.getZ(i);
    const a = Math.atan2(x, z);
    // Soft gathers run up from the sash and flatten out at the neck.
    const fold =
      1 +
      (0.017 * cos(13 * a + y * 4) + 0.01 * sin(18 * a - y * 2)) *
        smooth((y - 0.9) / 0.13) *
        smooth((1.37 - y) / 0.3);
    seam.setXYZ(
      i,
      x * fold,
      y + 0.12 * z * smooth((y - 1.25) / 0.19),
      z * fold,
    );
  }
  bodice.geometry.computeVertexNormals();
  for (const [y, z] of [
    [1.14, 0.44],
    [1.247, 0.433],
    [1.35, 0.411],
  ]) {
    ball(pelvis, cream, 0, y, z, 0.025, 0.025, 0.018);
  }
  const collar = group(pelvis);
  collar.name = "collar";
  collar.position.set(0, 1.459, -0.018);
  collar.rotation.x = -0.12;
  lathe(collar, cream, [
    [0.401, -0.038],
    [0.432, -0.025],
    [0.438, 0.006],
    [0.42, 0.036],
    [0.373, 0.043],
    [0.334, 0.022],
  ]);
  loop(collar, gold, 0.421, 0.012, -0.037);
  for (const s of [-1, 1]) {
    const sleeve = group(arms[s < 0 ? 0 : 1]);
    sleeve.name = "sleeve";
    sleeve.position.set(s * 0.102, -0.043, -0.021);
    sleeve.rotation.z = s * 0.72;
    const puff = ball(sleeve, silk, 0, 0, 0, 0.202, 0.188, 0.2);
    const pleats = (puff.geometry = sphere.clone());
    const pos = pleats.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i);
      const r = 1 + 0.067 * cos(Math.atan2(z, x) * 9);
      pos.setXYZ(i, x * r, pos.getY(i), z * r);
    }
    pleats.computeVertexNormals();
    loop(sleeve, cream, 0.138, 0.022, -0.119);
    loop(sleeve, gold, 0.14, 0.009, -0.1);
  }
  const bodiceGem = group(pelvis);
  bodiceGem.position.set(0, 1.24, -0.466);
  bodiceGem.rotation.x = -0.19;
  ball(bodiceGem, gold, 0, 0, 0, 0.064, 0.071, 0.036);
  ball(bodiceGem, jewel, 0, 0, -0.021, 0.049, 0.054, 0.03);
  const cloth = group(pelvis);
  cloth.position.set(0, 0.922, -0.026);
  const drape = drapeSkirt(cloth);
  // Embroider stars, dots and two lines of gold thread into the fabric.
  const cotton = document.createElement("canvas");
  cotton.width = 1536;
  cotton.height = 256;
  const ctx = cotton.getContext("2d");
  function sewStars([light, middle, shade]) {
    const wash = ctx.createLinearGradient(0, 0, 0, 256);
    wash.addColorStop(0, light);
    wash.addColorStop(0.71, middle);
    wash.addColorStop(1, shade);
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1536, 256);
    ctx.fillStyle = "#fff3c4";
    for (let i = 0; i < 24; i++) {
      ctx.save();
      ctx.translate(32 + i * 64, 163 + 18 * cos(i * PI));
      ctx.beginPath();
      ctx.moveTo(0, -13);
      for (let j = 0; j < 4; j++) {
        ctx.quadraticCurveTo(1, -2, j % 2 ? 13 : 9, 0);
        ctx.rotate(PI / 2);
      }
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(i * 64, 181 - 14 * cos(i * PI), 3.2, 0, tau);
      ctx.fill();
    }
    ctx.fillStyle = "#ffce72";
    for (const y of [212, 232]) ctx.fillRect(0, y, 1536, 5);
    ctx.fillStyle = "#fff3ce";
    ctx.fillRect(0, 217, 1536, 15);
  }
  const fabric = velvet(0xffffff);
  fabric.map = new T.CanvasTexture(cotton);
  fabric.map.colorSpace = T.SRGBColorSpace;
  fabric.map.anisotropy = 4;
  function skirt(mat, layer) {
    const g = new T.PlaneGeometry(1, 1, 192, 32);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = (p.getX(i) + 0.5) * tau,
        t = 0.5 - p.getY(i);
      const petal = (0.5 + 0.5 * cos(8 * a + 0.23 * sin(3 * a))) ** 0.45;
      let f = t,
        extra = 0;
      if (layer === "lace") {
        f = 0.85 + t * (0.228 + 0.028 * cos(32 * a));
        extra = -0.054 + 0.016 * sin(32 * a) + 0.021 * t;
      } else if (layer === "petals") {
        f = t * (0.247 + 0.267 * petal + 0.021 * sin(3 * a));
        extra = 0.009 + 0.045 * sin(t * PI * 0.7) + 0.013 * cos(16 * a) * t;
      }
      const flounce =
        0.047 * sin(12 * a + 0.79 * f + 0.57 * cos(4 * a)) +
        0.026 * cos(7 * a - 0.57 * f) +
        0.015 * sin(21 * a + 0.89 * f);
      const gather = smooth((f - 0.064) / 0.116);
      const r =
        0.505 + 0.2 * sin(f * 1.38) + (flounce * (0.075 + f) + extra) * gather;
      const hem =
        0.031 * cos(6 * a) +
        0.022 * sin(7 * a) +
        0.082 * Math.exp(-((sin(0.5 * a) * 5) ** 2));
      p.setXYZ(i, r * sin(a), -0.617 * f + hem * f * f, r * cos(a));
    }
    g.computeVertexNormals();
    mat.side = T.DoubleSide;
    drape.sew(g, mat, layer);
    if (layer === "petals") {
      const edge = [];
      for (let i = p.count - 193; i < p.count - 1; i++)
        edge.push(vec().fromBufferAttribute(p, i));
      drape.sew(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(edge, true),
          192,
          0.012,
          6,
          true,
        ),
        cream,
        layer,
      );
    }
  }
  skirt(cream, "lace");
  skirt(fabric, "satin");
  skirt(silk, "petals");
  lathe(pelvis, raspberry, [
    [0.497, 0.856],
    [0.559, 0.865],
    [0.55, 0.922],
    [0.514, 0.957],
    [0.48, 0.955],
  ]).position.z = -0.024;
  loop(pelvis, gold, 0.557, 0.009, 0.873, -0.024);
  // A pair of gathered tubular loops and two flexible tails. Weave the
  // cream stripe into the surface, so it follows every twist in the bow.
  const bow = group(pelvis);
  bow.position.set(0, 0.907, 0.565);
  const ribbonCanvas = document.createElement("canvas");
  ribbonCanvas.width = 128;
  ribbonCanvas.height = 16;
  const ink = ribbonCanvas.getContext("2d");
  function weaveRibbon(color) {
    ink.fillStyle = color;
    ink.fillRect(0, 0, 128, 16);
    ink.fillStyle = "#ffe9c9";
    ink.fillRect(46, 0, 36, 16);
    ink.fillRect(7, 0, 3, 16);
    ink.fillRect(118, 0, 3, 16);
  }
  const satin = velvet(0xffffff);
  satin.map = new T.CanvasTexture(ribbonCanvas);
  satin.map.colorSpace = T.SRGBColorSpace;
  satin.side = T.DoubleSide;
  function ribbon(points, tail) {
    const g = new T.PlaneGeometry(1, 1, 16, 36),
      p = g.attributes.position;
    const curve = new T.CatmullRomCurve3(points.map((q) => vec(...q)));
    for (let i = 0; i < p.count; ++i) {
      const u = p.getX(i) * 2,
        t = p.getY(i) + 0.5;
      const v = curve.getPoint(t),
        d = curve.getTangent(t);
      // The broad face follows the rotation of the ribbon around each loop.
      const across = tail
        ? vec(-d.y, d.x, 0).normalize()
        : vec(0, 1, 0).addScaledVector(d, -d.y).normalize();
      const w = tail ? 0.076 * (0.54 + 0.53 * t) : 0.039 + 0.059 * sin(t * PI);
      v.addScaledVector(across, w * u);
      if (tail) v.y += 0.028 * (1 - abs(u)) * t ** 16;
      v.z += (1 - u * u) * 0.022 + 0.01 * sin(u * PI) * sin(t * PI * 2);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return mesh(bow, g, satin, 0, 0, 0);
  }
  const ends = [];
  for (const s of [-1, 1]) {
    ribbon(
      [
        [0, 0, -0.013],
        [s * 0.159, 0.058, -0.04],
        [s * 0.274, 0.077 + s * 0.013, 0.014],
        [s * 0.232, 0.018, 0.083],
        [s * 0.127, -0.015, 0.079],
        [0, 0, 0.057],
      ],
      false,
    );
    ends.push(
      ribbon(
        [
          [0, 0, 0.018],
          [s * 0.068, -0.114, 0.042],
          [s * 0.133, -0.246, 0.127],
          [s * 0.196, -0.353 + s * 0.024, 0.156],
        ],
        true,
      ),
    );
  }
  ball(bow, raspberry, 0, 0, 0.076, 0.082, 0.084, 0.057);
  // Repaint the satin underneath the embroidery only when the owner changes
  // color. Preserve the ivory piping, gold thread, and the skirt's soft rig.
  function dye(index) {
    const [main, puff, sash, gem, embroidery, stripe] = [
      [
        0xe66592,
        0xffa4bd,
        0xbe3360,
        0xe83161,
        ["#df4677", "#fa8aac", "#e35e91"],
        "#ca3262",
      ],
      [
        0x419b89,
        0x9fe0c5,
        0x236359,
        0x3ad6ba,
        ["#30857d", "#8ddbb9", "#46988b"],
        "#237b6a",
      ],
      [
        0x8e78c8,
        0xd1bbf2,
        0x604796,
        0x9359ea,
        ["#7a5fb7", "#c5a6eb", "#8474c4"],
        "#694e9d",
      ],
    ][index];
    rose.color.set(main);
    silk.color.set(puff);
    raspberry.color.set(sash);
    jewel.color.set(gem);
    sewStars(embroidery);
    weaveRibbon(stripe);
    fabric.map.needsUpdate = satin.map.needsUpdate = true;
  }
  dye(0);
  function sway(dt, t, step, amount, angle) {
    const trail = drape.move(dt, t, step, amount, angle);
    bow.rotation.z = 0.035 * step - 0.28 * trail.y;
    for (let i = 0; i < 2; ++i) {
      ends[i].rotation.x = -0.077 - 0.048 * sin(t * 3 + i) + trail.x;
      ends[i].rotation.z = 0.082 * step + 0.42 * trail.y;
    }
  }
  return { sway, dye, crown, cloth, bow };
}
function expression(head, mamma) {
  const eyes = [];
  const sclera = new T.MeshStandardMaterial({
    color: 0xfff7e4,
    roughness: 0.43,
  });
  const iris = new T.MeshStandardMaterial({
    color: mamma ? 0x40795e : 0x85502e,
    roughness: 0.3,
  });
  const pupil = new T.MeshStandardMaterial({ color: 0x2d1f24, roughness: 0.2 });
  const glint = new T.MeshBasicMaterial({ color: 0xfffaf0 });
  const brows = velvet(0x563832);
  // Mount lids and brows on the same ellipsoid as the forehead.
  const forehead = (x, y) =>
    -0.073 -
    0.377 *
      Math.sqrt(max(0, 1 - (x / 0.379) ** 2 - ((y - 0.355) / 0.529) ** 2));
  for (const s of [-1, 1]) {
    const eye = group(head);
    const x = s * 0.157,
      y = 0.59;
    eye.position.set(x, y, forehead(x, y) + 0.013);
    eye.rotation.set(0.35, -s * 0.43, 0);
    ball(eye, sclera, 0, 0, 0, 0.088, 0.097, 0.032);
    const gaze = group(eye);
    gaze.position.z = -0.022;
    ball(gaze, iris, 0, 0, 0, 0.059, 0.071, 0.016);
    ball(gaze, pupil, 0, 0.005, -0.008, 0.043, 0.053, 0.012);
    ball(gaze, glint, 0.013, 0.027, -0.019, 0.014, 0.017, 0.006);
    ball(gaze, glint, -0.022, -0.013, -0.018, 0.006, 0.007, 0.003);
    const points = [];
    for (let i = 0; i <= 6; ++i) {
      const f = i / 6,
        x = s * (0.084 + f * 0.139),
        y = 0.7 + 0.026 * sin(f * PI) - 0.015 * f;
      points.push([x, y, forehead(x, y) - 0.002]);
    }
    const brow = sweep(head, brows, points, 0.011);
    const lid = sweep(
      head,
      brows,
      Array.from({ length: 7 }, (_, i) => {
        const u = (i - 3) / 3,
          x = s * (0.157 + u * 0.079),
          y = 0.589 + 0.022 * u * u;
        return [x, y, forehead(x, y) - 0.004];
      }),
      0.009,
      7,
    );
    lid.visible = false;
    eyes.push({ eye, gaze, s, brow, lid });
  }
  return function blink(t, glance, closed = false) {
    const phase = (t + (mamma ? 1.57 : 3.1)) % 5.77;
    const blink = Math.exp(-(((phase - 0.12) / 0.063) ** 2));
    for (const { eye, gaze, s, brow, lid } of eyes) {
      eye.visible = !closed;
      lid.visible = closed;
      eye.scale.y = 1 - 0.96 * blink;
      gaze.position.x = -s * 0.022 - 0.015 * glance + 0.003 * sin(t * 1.52);
      gaze.position.y = -0.011 + 0.005 * cos(t * 1.3);
      brow.position.y =
        (closed ? -0.029 : 0) - 0.006 * blink + 0.003 * sin(t * 2.7 + s);
    }
  };
}
function lantern(hand) {
  const lamp = group(hand);
  lamp.position.y = -0.328;
  const brass = 0xcb7d2f,
    bronze = 0x5c3626;
  sweep(
    lamp,
    bronze,
    [
      [-0.128, 0.134, 0],
      [-0.133, 0.248, 0],
      [0, 0.337, 0],
      [0.133, 0.248, 0],
      [0.128, 0.134, 0],
    ],
    0.014,
  );
  const light = new T.PointLight(0xffa43e, 0, 5.4 * puppetScale);
  lamp.add(light);
  lathe(lamp, glow, [
    [0.092, -0.14],
    [0.134, -0.037],
    [0.113, 0.104],
    [0.09, 0.135],
  ]);
  lathe(lamp, bronze, [
    [0.001, 0.105],
    [0.155, 0.109],
    [0.158, 0.134],
    [0.085, 0.183],
    [0.059, 0.221],
    [0.001, 0.224],
  ]);
  lathe(lamp, bronze, [
    [0.001, -0.185],
    [0.15, -0.167],
    [0.139, -0.132],
    [0.092, -0.113],
  ]);
  for (const h of [-0.145, 0.122]) tube(lamp, brass, 0, h, 0, 0.158, 0.021);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + 0.63;
    tube(lamp, brass, sin(a) * 0.134, 0, cos(a) * 0.134, 0.009, 0.29);
  }
  for (const s of [-1, 1]) {
    sweep(
      lamp,
      bronze,
      [
        [-s * 0.101, -0.129, 0.105],
        [0, -0.025, 0.148],
        [s * 0.102, 0.119, 0.099],
      ],
      0.009,
      6,
    );
    sweep(
      lamp,
      bronze,
      [
        [-s * 0.101, -0.129, -0.105],
        [0, -0.025, -0.148],
        [s * 0.102, 0.119, -0.099],
      ],
      0.009,
      6,
    );
  }
  return { lamp, light };
}
const skins = new Map();
// Bend the original tail in rings. The wave travels from the hips down
// to the tuft. Return the vertices to their exact resting curve on land.
function paddle(shaft, tuft, mamma) {
  const geometry = shaft.geometry;
  const attr = geometry.attributes.position;
  const rest = attr.array.slice();
  const { path, tubularSegments, radialSegments } = geometry.parameters;
  const centers = Array.from({ length: tubularSegments + 1 }, (_, i) =>
    path.getPointAt(i / tubularSegments),
  );
  const tip = vec();
  let bent = false;
  return (w) => {
    if (!w.swim && !bent) return;
    bent = w.swim > 0;
    let prevX = 0,
      prevZ = 0;
    for (let i = 0; i < centers.length; i++) {
      const f = i / tubularSegments;
      const base = centers[i];
      const lateral =
        f * (0.09 + 0.47 * w.effort) * sin(w.phase + 1.9 * (1 - f)) +
        0.34 * f * w.rudder;
      const length = f * 1.08 - 0.44 * lateral * lateral;
      const height =
        f * (mamma ? -0.12 : 0.03) +
        sin(PI * f) * 0.14 +
        0.036 * f * sin(2 * w.phase);
      const dx = w.swim * (lateral - base.x),
        dy = w.swim * (height - base.y),
        dz = w.swim * (length - base.z);
      for (let j = 0; j <= radialSegments; j++) {
        const k = i * (radialSegments + 1) + j;
        attr.setXYZ(
          k,
          rest[k * 3] + dx,
          rest[k * 3 + 1] + dy,
          rest[k * 3 + 2] + dz,
        );
      }
      if (i === tubularSegments) {
        const a = Math.atan2(lateral - prevX, length - prevZ);
        tuft.rotation.y = 0.67 + (a - 0.67) * w.swim;
        tuft.position
          .set(0.198, -0.14, 0.598)
          .lerp(
            tip.set(lateral + 0.065 * sin(a), height, length + 0.065 * cos(a)),
            w.swim,
          );
      }
      prevX = lateral;
      prevZ = length;
    }
    attr.needsUpdate = true;
    geometry.computeVertexNormals();
    tuft.scale.setScalar(1 + 0.36 * w.swim);
    if (w.swim > 0.8 && w.effort > 0.25 && !w.wake && !w.air) {
      tuft.getWorldPosition(tip);
      pond.splash(tip.x, tip.z, 0.24 + 0.12 * w.effort);
      w.wake = 0.17;
    }
  };
}
// Cut and stitch each optional wearable only when someone chooses it. The
// geometry and fabric are reused across players. Even the flower crown is a
// single draw, including all the bent petals, stamens, leaves and stitches.
const wardrobePieces = new Map();
// The sleeve pattern and the shoulders it rotates around share one origin.
const shoulderX = 0.389,
  shoulderY = 1.246;
function tailor(name) {
  if (wardrobePieces.has(name)) return wardrobePieces.get(name).clone();
  const geometry = new T.BufferGeometry(),
    p = [],
    c = [],
    n = [],
    index = [];
  const transform = new T.Object3D(),
    normal = new T.Matrix3(),
    v = vec();
  function add(
    shape,
    color,
    x = 0,
    y = 0,
    z = 0,
    sx = 1,
    sy = 1,
    sz = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    transform.position.set(x, y, z);
    transform.scale.set(sx, sy, sz);
    transform.rotation.set(rx, ry, rz, "YXZ");
    transform.updateMatrix();
    normal.getNormalMatrix(transform.matrix);
    const base = p.length / 3,
      a = shape.attributes,
      paint = rgb(color);
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).applyMatrix4(transform.matrix);
      p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(a.normal, i).applyNormalMatrix(normal);
      n.push(v.x, v.y, v.z);
      const shade = 0.91 + 0.09 * v.y;
      c.push(paint.r * shade, paint.g * shade, paint.b * shade);
    }
    for (const i of shape.index.array) index.push(i + base);
  }
  const bead = new T.SphereGeometry(1, 12, 8),
    pearl = (...args) => add(bead, ...args);
  function piping(color, r, points, closed = false) {
    const path = new T.CatmullRomCurve3(
      points.map((q) => vec(...q)),
      closed,
    );
    add(
      new T.TubeGeometry(path, max(10, points.length * 2), r, 7, closed),
      color,
    );
  }
  function strip(color, cols, rows, point) {
    const g = new T.PlaneGeometry(1, 1, cols, rows);
    const attr = g.attributes.position;
    for (let i = 0; i < attr.count; i++)
      attr.setXYZ(i, ...point(attr.getX(i) + 0.5, 0.5 - attr.getY(i)));
    g.computeVertexNormals();
    add(g, color);
  }
  const around = (count, fn) =>
    Array.from({ length: count }, (_, i) => fn((i * tau) / count, i));
  const cream = 0xffefbf,
    butter = 0xffb637,
    moss = 0x488b56;
  if (name === "rose-skate" || name === "pine-skate") {
    const boot = name === "rose-skate" ? 0xc13e56 : 0x206478;
    pearl(boot, 0, -0.337, -0.062, 0.19, 0.138, 0.263);
    pearl(boot, 0, -0.254, -0.006, 0.186, 0.144, 0.195);
    pearl(cream, 0, -0.174, 0, 0.202, 0.068, 0.209);
    for (const s of [-1, 1]) {
      pearl(butter, 0, -0.481, -0.053 + s * 0.121, 0.04, 0.064, 0.037);
      pearl(cream, 0, -0.238, -0.204, 0.091, 0.017, 0.022, 0, 0, s * 0.48);
    }
    piping(0xd0f5ff, 0.024, [
      [0, -0.43, -0.301],
      [0, -0.533, -0.218],
      [0, -0.543, -0.048],
      [0, -0.535, 0.126],
      [0, -0.509, 0.162],
    ]);
  } else if (name === "sauna-rose" || name === "sauna-spruce") {
    // Six pieces of wool felt, shaped like a little bell. The brim lifts
    // just over the eyebrows and the crown leans toward its hanging loop.
    const rose = name === "sauna-rose",
      trim = rose ? 0xc4445a : 0x237464;
    function wool(a, t) {
      const r =
        (0.465 - 0.18 * t - 0.052 * sin(PI * t)) *
        Math.sqrt(1 - t ** 4) *
        (1 + 0.023 * cos(6 * a));
      const lift =
        (0.059 * cos(a) + 0.016 * cos(6 * a) - 0.02 * sin(a)) * (1 - t);
      return [
        (r + (rose ? 0.061 * sin(PI * t) : 0)) * sin(a) + 0.107 * t * t,
        0.671 + 0.615 * t + lift,
        -0.072 - r * cos(a),
      ];
    }
    for (let i = 0; i < 6; i++) {
      const start = ((i - 0.5) * tau) / 6;
      strip(i % 2 ? 0xf6e3bc : 0xfff1d9, 9, 16, (u, t) =>
        wool(start + (u * tau) / 6, t),
      );
      piping(
        0xd9b781,
        0.008,
        Array.from({ length: 11 }, (_, j) => wool(start, j / 10)),
      );
    }
    // A folded wool cuff with an embroidered running stitch on the fold.
    function cuff(a, t) {
      const [x, y, z] = wool(a, t * 0.12);
      const lo = 0.012 + 0.011 * sin(t * PI);
      return [x + lo * sin(a), y, z - lo * cos(a)];
    }
    strip(trim, 54, 4, (a, t) => cuff(tau * a, t));
    piping(
      trim,
      0.021,
      around(54, (a) => cuff(a, 0)),
      true,
    );
    piping(
      trim,
      0.012,
      around(54, (a) => cuff(a, 1)),
      true,
    );
    piping(trim, 0.026, [
      [0.053, 1.254, -0.072],
      [0.021, 1.375, -0.077],
      [0.098, 1.431, -0.063],
      [0.184, 1.376, -0.039],
      [0.146, 1.25, -0.043],
    ]);
    // Each hat has a little spruce-blue or lingonberry sprig on the front.
    for (const s of [-1, 1]) {
      piping(0x69743b, 0.011, [
        [0.019 + s * 0.051, 0.936, -0.436],
        [0.029 + s * 0.014, 0.997, -0.404],
        [0.032 + s * 0.065, 1.05, -0.372],
      ]);
      pearl(
        moss,
        0.027 + s * 0.073,
        1.043,
        -0.375,
        0.076,
        0.041,
        0.026,
        -0.46,
        0,
        s * 0.56,
      );
      pearl(
        rose ? 0xc3384b : 0x435783,
        0.023 + s * 0.052,
        0.932 + s * 0.012,
        -0.433,
        0.061,
        0.063,
        0.052,
      );
      pearl(
        rose ? 0xffab8d : 0xb1bce9,
        0.036 + s * 0.052,
        0.956 + s * 0.012,
        -0.477,
        0.016,
        0.013,
        0.01,
      );
    }
    for (let i = 0; i < 26; i++) {
      const a = (i * tau) / 26;
      pearl(cream, ...cuff(a, 0.52), 0.027, 0.008, 0.009, 0, -a);
    }
  } else if (name === "beret") {
    // Full slouchy cap with a pinched seam and a tiny sprig of leaves.
    const cap = new T.SphereGeometry(1, 48, 20);
    const attr = cap.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i),
        y = attr.getY(i),
        z = attr.getZ(i);
      const a = Math.atan2(z, x);
      const r =
        0.451 + 0.014 * cos(8 * a + 0.43 * y) + 0.005 * sin(15 * a) - 0.04 * y;
      attr.setXYZ(
        i,
        x * r + 0.069 * y,
        y * 0.222 + 0.962 - 0.07 * x - 0.035 * y * y,
        z * r - 0.085,
      );
    }
    cap.computeVertexNormals();
    add(cap, 0xcd304e);
    piping(
      0x812846,
      0.04,
      around(32, (a) => [
        0.357 * sin(a),
        0.803 - 0.045 * sin(a),
        0.347 * cos(a) - 0.085,
      ]),
      true,
    );
    piping(
      0xfa7e75,
      0.011,
      around(32, (a) => [
        0.383 * sin(a),
        0.814 - 0.05 * sin(a),
        0.379 * cos(a) - 0.085,
      ]),
      true,
    );
    piping(0x655536, 0.025, [
      [0.064, 1.103, -0.074],
      [0.105, 1.204, -0.067],
      [0.177, 1.242, -0.047],
    ]);
    for (const side of [-1, 1]) {
      pearl(
        side > 0 ? moss : 0x7db453,
        0.088 + side * 0.112,
        1.17,
        -0.079,
        0.136,
        0.041,
        0.067,
        0,
        0.2 * side,
        -0.23 * side,
      );
    }
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24;
      const u = 0.177 * (i % 2) - 0.078,
        x = sin(a) * Math.sqrt(1 - u * u),
        z = cos(a) * Math.sqrt(1 - u * u);
      const b = Math.atan2(z, x);
      const r =
        0.45 + 0.014 * cos(8 * b + 0.43 * u) + 0.005 * sin(15 * b) - 0.04 * u;
      pearl(
        0xffcd86,
        r * x + 0.069 * u,
        0.962 + 0.222 * u - 0.07 * x - 0.035 * u * u,
        r * z - 0.085,
        0.012,
        0.021,
        0.014,
        0,
        a,
        0.24,
      );
    }
  } else if (name === "wreath" || name === "wreath-ears") {
    if (name === "wreath-ears")
      for (const side of [-1, 1]) {
        pearl(
          0xfff6e8,
          side * 0.226,
          0.842,
          -0.016,
          0.098,
          0.17,
          0.082,
          0,
          0,
          -side * 0.29,
        );
        pearl(
          0xffc7ba,
          side * 0.24,
          0.89,
          -0.073,
          0.052,
          0.095,
          0.028,
          0,
          0,
          -side * 0.29,
        );
      }
    const ring = (a, dy = 0) => [
      0.337 * sin(a),
      0.793 - 0.016 * cos(a) + 0.019 * sin(a) + dy,
      -0.076 - 0.246 * cos(a),
    ];
    piping(
      moss,
      0.028,
      around(30, (a) => ring(a)),
      true,
    );
    piping(
      0xb3ca64,
      0.014,
      around(48, (a) => ring(a, 0.025 * sin(9 * a))),
      true,
    );
    around(12, (a, i) => {
      const [x, y, z] = ring(a),
        color = [0xfff8d7, 0xf9959c, 0xffcf5a][i % 3];
      const size = i % 2 ? 0.69 : 1;
      const [u, h, w] = ring(a + 0.235);
      pearl(
        i % 2 ? 0x759d4b : 0x9aca70,
        u,
        h + 0.025,
        w,
        0.083,
        0.034,
        0.023,
        0,
        -a,
        0.6 * sin(i * 2),
      );
      around(6, (b) => {
        const l = 0.052 * size * cos(b);
        pearl(
          color,
          x + l * cos(a) + 0.021 * sin(a),
          y + 0.052 * size * sin(b),
          z + l * sin(a) - 0.021 * cos(a),
          0.052 * size,
          0.029 * size,
          0.024,
          0,
          -a,
          b,
        );
      });
      pearl(
        i % 3 === 2 ? 0xa26632 : butter,
        x + 0.038 * sin(a),
        y,
        z - 0.038 * cos(a),
        0.037,
        0.037,
        0.028,
        0,
        -a,
      );
    });
  } else if (name === "mint" || name === "blueberry") {
    // Rise over the shoulders, then dip under the muzzle. Draw the fabric
    // back in toward the nape instead of ending in an open cylinder.
    const mint = name === "mint",
      main = mint ? 0x438b7f : 0x655292,
      trim = mint ? 0x91cfaa : 0xaba2d9;
    function vest(a, u, ease = 0) {
      const front = max(0, cos(a)),
        y =
          0.678 +
          0.776 * u -
          0.27 * u * front ** 4 +
          0.068 * (1 - u) * cos(a * 3);
      // Allow for the plush fibres just below the armholes.
      const room = 0.018 * sin(PI * u);
      const r = 0.541 - 0.125 * smooth((y - 0.82) / 0.618) + room + ease;
      const shoulder =
        sin(a) ** 6 *
        smooth((y - 0.96) / 0.29) *
        (1 - smooth((y - 1.31) / 0.144));
      return [(r + 0.145 * shoulder) * sin(a), y, -0.025 - r * cos(a)];
    }
    strip(main, 72, 16, (v, u) => vest(tau * v, u));
    for (const edge of [0, 1])
      piping(
        trim,
        0.013,
        around(36, (a) => vest(a, edge)),
        true,
      );
    for (const side of [-1, 1]) {
      strip(trim, 16, 10, (v, u) =>
        vest(
          side * (0.035 + 0.516 * u + sin(PI * u) * 0.18 * v),
          0.55 + 0.45 * u,
          0.023,
        ),
      );
      const pocket = Array.from({ length: 9 }, (_, i) =>
        vest(
          side * (0.63 + (0.328 * i) / 8),
          0.353 - 0.03 * sin((PI * i) / 8),
          0.012,
        ),
      );
      piping(trim, 0.021, pocket);
    }
    piping(0x403752, 0.01, [
      vest(0, 0),
      vest(0, 0.3),
      vest(0, 0.57),
      vest(0, 1),
    ]);
    for (const t of [0.18, 0.47, 0.77]) {
      const [x, y, z] = vest(0, t, 0.024);
      pearl(butter, x, y, z, 0.033, 0.033, 0.022);
      pearl(cream, x + 0.008, y + 0.008, z - 0.018, 0.011, 0.011, 0.008);
    }
    strip(trim, 32, 4, (v, u) =>
      vest(PI + (v - 0.5) * 1.57, 0.289 + u * 0.094, 0.008),
    );
    pearl(butter, ...vest(PI, 0.336, 0.018), 0.042, 0.032, 0.018);
    // Set each short sleeve along the slant of the upper arm. Roll the
    // cuff back under the fabric so its edge stays soft as the arm swings.
    const profile = new T.SplineCurve(
      [
        [0.111, -0.313],
        [0.134, -0.337],
        [0.152, -0.338],
        [0.163, -0.316],
        [0.161, -0.291],
        [0.174, -0.221],
        [0.181, -0.131],
        [0.169, -0.038],
        [0.144, 0.046],
        [0.089, 0.1],
        [0.003, 0.133],
      ].map(([r, y]) => new T.Vector2(r, y)),
    );
    const sleeve = new T.LatheGeometry(profile.getPoints(20), 32);
    const cuff = new T.TorusGeometry(0.161, 0.016, 8, 32);
    cuff.rotateX(PI / 2).translate(0, -0.31, 0);
    const starts = [];
    for (const side of [-1, 1]) {
      starts.push(p.length / 3);
      const shoulder = [
        side * shoulderX,
        shoulderY,
        0,
        1,
        1,
        1,
        0.19,
        0,
        side * 0.84,
      ];
      add(sleeve, main, ...shoulder);
      add(cuff, trim, ...shoulder);
    }
    // All the tailoring stays in one mesh. Bind the bodice to the torso
    // and the two sleeve sections to the same bones as the plush arms.
    const count = p.length / 3;
    const joints = new Uint16Array(count * 4);
    const weights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      joints[4 * i] = i < starts[0] ? 0 : i < starts[1] ? 2 : 3;
      weights[4 * i] = 1;
    }
    geometry.setAttribute("skinIndex", new T.BufferAttribute(joints, 4));
    geometry.setAttribute("skinWeight", new T.BufferAttribute(weights, 4));
  } else if (name === "scarf" || name === "scarf-high") {
    const high = name === "scarf-high",
      y = high ? 1.342 : 1.277;
    function ring(a) {
      if (high)
        return [
          0.464 * sin(a),
          y + 0.064 * cos(a) + 0.027 * sin(a),
          0.46 * cos(a) - 0.02,
        ];
      // Hug Pappa's nape and clear the arm sockets on both sides.
      const front = max(0, -cos(a));
      return [
        (0.387 + 0.061 * front ** 2) * sin(a),
        1.478 - 0.256 * front ** 3 + 0.011 * sin(a),
        (0.383 + 0.069 * front ** 2) * cos(a) - 0.016,
      ];
    }
    piping(0xc03c35, 0.082, around(32, ring), true);
    for (const dy of [-0.059, 0.063])
      piping(
        0xff9662,
        0.019,
        around(32, (a) => {
          const [x, h, z] = ring(a);
          return high
            ? [1.124 * x, h + dy, 1.123 * z]
            : [x + 0.054 * sin(a), h + dy, z + 0.054 * cos(a)];
        }),
        true,
      );
    for (const side of [-1, 1]) {
      const edge = (u, v) => [
        0.166 + u * 0.102 + side * 0.143 * v,
        y - 0.035 - v * (0.46 + 0.085 * side),
        -0.538 -
          0.059 * sin(PI * v) +
          0.036 * side * v +
          0.018 * u +
          0.012 * u * u -
          0.047 * v * v,
      ];
      strip(0xde493c, 10, 14, (u, v) => edge(u * 2 - 1, v));
      for (const h of [0.72, 0.85])
        strip(cream, 10, 4, (u, v) => {
          const [x, y, z] = edge(u * 2 - 1, h + 0.064 * v);
          return [x, y, z - 0.006];
        });
      for (let i = -2; i <= 2; i++) {
        const [x, h, z] = edge(i * 0.42, 0.998);
        piping(cream, 0.011, [
          [x, h, z],
          [x + 0.013 * side, h - 0.026, z - 0.01],
          [x + 0.021 * side, h - 0.06, z],
        ]);
      }
    }
    pearl(0xce302e, 0.16, y - 0.064, -0.516, 0.115, 0.118, 0.098, 0, 0, 0.45);
  } else if (name === "bow") {
    for (const s of [-1, 1]) {
      pearl(
        0xf39b3e,
        s * 0.135,
        0.019,
        0.013,
        0.149,
        0.106,
        0.066,
        0,
        s * 0.14,
        s * 0.23,
      );
      pearl(
        0xffbc53,
        s * 0.138,
        0.061,
        0.001,
        0.131,
        0.057,
        0.063,
        0,
        s * 0.137,
        s * 0.32,
      );
      pearl(
        0xfeba62,
        s * 0.141,
        -0.031,
        0.007,
        0.123,
        0.051,
        0.056,
        0,
        s * 0.14,
        -s * 0.2,
      );
      for (const [x, y] of [
        [0.167, 0.077],
        [0.208, -0.008],
        [0.126, -0.034],
      ])
        pearl(cream, s * x, y, -0.057, 0.015, 0.015, 0.011);
      pearl(
        0xdb7239,
        s * 0.097,
        -0.085,
        -0.012,
        0.052,
        0.13,
        0.027,
        -0.13,
        0,
        s * 0.55,
      );
    }
    pearl(0xcb5a35, 0, 0, -0.045, 0.072, 0.077, 0.055);
    pearl(cream, 0, 0, -0.092, 0.034, 0.034, 0.021);
  } else if (name === "paint") {
    piping(0xa04331, 0.023, [
      [0, -0.196, 0.143],
      [0, 0.112, -0.099],
      [0, 0.255, -0.209],
    ]);
    pearl(butter, 0, 0.236, -0.196, 0.033, 0.067, 0.033, -0.68);
    pearl(cream, 0, 0.305, -0.26, 0.044, 0.069, 0.043, -0.68);
    pearl(0xca4153, 0, 0.334, -0.287, 0.038, 0.051, 0.036, -0.65);
  } else if (name === "eat") {
    const mug = new T.LatheGeometry(
      [
        [0.001, -0.09],
        [0.084, -0.088],
        [0.106, -0.065],
        [0.11, 0.105],
        [0.095, 0.105],
        [0.092, 0.04],
        [0.001, 0.04],
      ].map((a) => new T.Vector2(...a)),
      24,
    );
    add(mug, 0xffdca1);
    pearl(0x7e452b, 0, 0.076, 0, 0.092, 0.008, 0.092);
    piping(
      0x498887,
      0.012,
      around(24, (a) => [0.105 * sin(a), 0.083, 0.105 * cos(a)]),
      true,
    );
    piping(cream, 0.021, [
      [0.095, 0.068, 0],
      [0.174, 0.058, 0],
      [0.178, 0.002, 0],
      [0.095, -0.046, 0],
    ]);
  } else if (name === "berry-basket" || name === "berry-bite") {
    // Indigo fruit with a dark blossom end and a little dewy glint.
    function blueberry(x, y, z, r, color) {
      pearl(color, x, y, z, r, 0.96 * r, r);
      pearl(
        0x302963,
        x,
        y + 0.86 * r,
        z - 0.32 * r,
        0.31 * r,
        0.12 * r,
        0.31 * r,
        -0.37,
      );
      pearl(
        0xc9d9ff,
        x - 0.45 * r,
        y + 0.57 * r,
        z - 0.66 * r,
        0.13 * r,
        0.16 * r,
        0.09 * r,
      );
    }
    if (name === "berry-bite") blueberry(0, 0, 0, 0.115, 0x5355bc);
    else {
      // Honey-coloured wicker, a folded cloth and two leaves. The entire
      // basket shares a single mesh, even as it passes between walkers.
      const bowl = new T.LatheGeometry(
        [
          [0.001, -0.123],
          [0.174, -0.123],
          [0.218, -0.094],
          [0.27, 0.051],
          [0.27, 0.072],
          [0.23, 0.08],
          [0.001, 0.073],
        ].map(([r, y]) => new T.Vector2(r, y)),
        32,
      );
      add(bowl, 0xc17a42);
      for (let j = 0; j < 4; j++) {
        const r = 0.212 + 0.016 * j;
        piping(
          j === 3 ? cream : 0xf0b250,
          j === 3 ? 0.026 : 0.014,
          around(24, (a) => [
            r * sin(a),
            -0.09 + j * 0.052 + 0.007 * cos(6 * a + j * PI),
            r * cos(a),
          ]),
          true,
        );
      }
      around(7, (a, i) =>
        blueberry(
          0.183 * sin(a),
          0.108 + 0.01 * sin(4 * a),
          0.183 * cos(a),
          0.091,
          [0x51489c, 0x6469c8, 0x3f57ac][i % 3],
        ),
      );
      blueberry(0, 0.182, -0.03, 0.113, 0x5769ce);
      for (const s of [-1, 1]) {
        pearl(
          0x639854,
          s * 0.119,
          0.217,
          0.085,
          0.058,
          0.128,
          0.032,
          0,
          -0.16,
          -s * 0.95,
        );
        pearl(
          0xf06070,
          s * 0.062,
          0.015,
          -0.265,
          0.075,
          0.055,
          0.041,
          0,
          -s * 0.21,
          s * 0.46,
        );
      }
      pearl(0xff9f9e, 0, 0.013, -0.294, 0.041, 0.041, 0.035);
    }
  } else if (name === "berry-heart") {
    for (const side of [-1, 1])
      pearl(
        0xf45176,
        side * 0.065,
        0,
        0,
        0.113,
        0.184,
        0.092,
        0,
        0,
        -side * 0.62,
      );
    pearl(0xffdfc4, -0.103, 0.107, 0.066, 0.03, 0.018, 0.019, 0, 0, 0.51);
  } else if (name === "feed") {
    for (let i = -1; i <= 1; i++)
      pearl(
        i === 0 ? butter : cream,
        i * 0.047,
        0.107,
        0.068 * i * i,
        0.038,
        0.029,
        0.045,
      );
  } else if (name === "quilt") {
    // Wide over the shoulders, tapering to a rounded tuck at the foot.
    function quiltPoint(a, u, puff = 0) {
      const scallop = 0.012 * cos(12 * a);
      const width = 0.851 - 0.089 * u + 0.014 * sin(PI * u * 7);
      const drop = smooth((u - 0.56) / 0.44);
      const rise = 1.09 + 0.071 * sin(PI * u) - 0.318 * drop + puff;
      return [
        width * cos(a),
        0.026 + rise * sin(a) ** 0.72,
        -0.83 + 1.508 * u + scallop,
      ];
    }
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 7; j++) {
        strip((i + j) % 2 ? 0xffdbac : 0xf18a71, 7, 7, (v, u) =>
          quiltPoint(
            (PI * (i + v)) / 6,
            (j + u) / 7,
            0.052 * sin(PI * u) * sin(PI * v),
          ),
        );
      }
      strip(i % 2 ? 0xf18a71 : 0xffdbac, 7, 6, (v, u) => {
        const [x, y, z] = quiltPoint((PI * (i + v)) / 6, 1);
        return [
          x * (1 + 0.024 * sin(u * PI)),
          y * (1 - u),
          z + 0.138 * sin(u * PI * 0.78),
        ];
      });
    }
    for (const edge of [0, 1])
      piping(
        cream,
        edge ? 0.019 : 0.05,
        Array.from({ length: 25 }, (_, i) => quiltPoint((PI * i) / 24, edge)),
      );
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  geometry.setIndex(index);
  const fabric = velvet(0xffffff, true);
  fabric.side = T.DoubleSide;
  const item = geometry.attributes.skinIndex
    ? new T.SkinnedMesh(geometry, fabric)
    : new T.Mesh(geometry, fabric);
  item.name = name;
  item.castShadow = item.receiveShadow = true;
  wardrobePieces.set(name, item);
  return item.clone();
}

function walker(mamma) {
  const root = group(),
    bones = [];
  function bone(parent, x, y, z) {
    const b = new T.Bone();
    parent.add(b);
    b.position.set(x, y, z);
    bones.push(b);
    return b;
  }
  if (!skins.has(mamma)) skins.set(mamma, puppetGeometry(mamma));
  const skin = new T.SkinnedMesh(skins.get(mamma), velvet(0xfff6e8, true));
  skin.castShadow = skin.receiveShadow = true;
  skin.frustumCulled = false;
  root.add(skin);
  const pelvis = bone(skin, 0, 0, 0),
    head = bone(pelvis, 0, 1.412 + (mamma ? neckRise : 0), 0);
  const arms = [-1, 1].map((s) => bone(pelvis, s * shoulderX, shoulderY, 0));
  const legs = [-1, 1].map((s) => bone(skin, s * 0.235, 0.438, 0));
  let skates;
  skin.bind(new T.Skeleton(bones));
  const nap = plushNap(skin);
  const fullNap = nap.geometry;
  const blink = expression(head, mamma);
  const cloth = mamma ? princessDress(pelvis, arms, head) : null,
    hat = mamma ? null : feltHat(head);
  const tail = group(pelvis);
  tail.position.set(0, 0.445, mamma ? 0.39 : 0.235);
  const ivory = velvet(0xfff2de);
  const shaft = sweep(
    tail,
    ivory,
    [
      [0, 0, 0],
      [0, -0.076, 0.164],
      [0.027, -0.139, 0.368],
      [0.079, -0.152, 0.482],
      [0.158, -0.145, 0.553],
    ],
    0.023,
  );
  // Soft, fluted, tapered tassel swept along the tail's final tangent.
  const tuft = lathe(tail, ivory, [
    [0.001, -0.105],
    [0.055, -0.065],
    [0.085, 0.019],
    [0.059, 0.092],
    [0.001, 0.149],
  ]);
  const p = tuft.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = p.getY(i);
    const w = 1 + 0.061 * sin(Math.atan2(z, x) * 7 - y * 2);
    p.setXYZ(i, x * w + 0.87 * y * y, y, z * w);
  }
  tuft.geometry.computeVertexNormals();
  tuft.position.set(0.198, -0.14, 0.598);
  tuft.rotation.set(PI / 2, 0.67, 0, "YXZ");
  const flexTail = paddle(shaft, tuft, mamma);
  // Pin hanging objects to the palm, then counter-rotate around the grip.
  const grips = arms.map((arm, i) => {
    const g = group(arm);
    g.position.set((i ? 1 : -1) * 0.31, -0.508, -0.152);
    return g;
  });
  // Mamma carries her small leather bag on her free arm.
  if (mamma) {
    const bag = group(grips[0]);
    bag.scale.setScalar(0.78);
    bag.position.set(-0.088, -0.246, -0.017);
    bag.rotation.y = 0.52;
    const hide = new T.MeshStandardMaterial({
      color: 0x923552,
      roughness: 0.55,
    });
    const brass = new T.MeshStandardMaterial({
      color: 0xf8c052,
      roughness: 0.32,
    });
    const leather = lathe(bag, hide, [
      [0.001, -0.17],
      [0.184, -0.169],
      [0.237, -0.113],
      [0.231, -0.028],
      [0.195, 0.132],
      [0.149, 0.161],
      [0.001, 0.162],
    ]);
    leather.scale.x = 0.56;
    // A soft leather flap, accent piping and a round snap.
    ball(bag, 0xc34c70, -0.093, 0.048, 0, 0.047, 0.108, 0.179);
    sweep(
      bag,
      0xfcbb60,
      [
        [-0.092, 0.075, -0.177],
        [-0.117, 0.009, -0.14],
        [-0.13, -0.048, 0],
        [-0.117, 0.009, 0.14],
        [-0.092, 0.075, 0.177],
      ],
      0.007,
    );
    ball(bag, brass, -0.14, -0.014, 0, 0.014, 0.028, 0.028);
    sweep(
      bag,
      hide,
      [
        [0, 0.136, -0.143],
        [0, 0.271, -0.124],
        [0, 0.314, 0],
        [0, 0.271, 0.124],
        [0, 0.136, 0.143],
      ],
      0.023,
    );
    sweep(
      bag,
      brass,
      [
        [0, 0.14, -0.157],
        [0, 0.159, 0],
        [0, 0.14, 0.157],
      ],
      0.012,
    );
    for (const z of [-0.02, 0.02])
      ball(bag, brass, -0.026, 0.176, z, 0.02, 0.025, 0.02);
  }
  const { lamp, light } = lantern(grips[1]);
  const soles = [vec(), vec()];
  let phase = 0,
    amount = 0,
    glance = 0,
    companionSide = 0;
  const crownAnchor = group(hat || head);
  crownAnchor.position.y = hat ? 0.54 : 1.12;
  root.scale.setScalar(puppetScale);
  // Style sits on top of the original gait. All adjustments are in rig units,
  // never in the player's networked position or heading. Keep props attached
  // to the palm rather than trying to animate them independently.
  const signature = hat || cloth.crown;
  const outfits = new Map(),
    props = new Map();
  let headpiece = null,
    neckwear = null,
    jacket = null;
  let previousHat = 0,
    previousNeck = 0,
    previousOutfit = 0;
  let cue = "",
    onset = 0,
    release = -1,
    heart,
    prop;
  const rest = grips.map((g) => g.position.clone().normalize());
  const aim = vec(),
    turn = new T.Quaternion();
  const hand = group(arms[1]);
  hand.position.copy(grips[1].position);
  function fit(name, owner, store = outfits) {
    if (!store.has(name)) {
      const item = tailor(name);
      store.set(name, item);
      owner.add(item);
      if (item.isSkinnedMesh) {
        item.bind(skin.skeleton, skin.bindMatrix);
        item.frustumCulled = false;
      }
    }
    const item = store.get(name);
    item.visible = true;
    return item;
  }
  function choice(key) {
    return key === 1 || key === 2 ? key : 0;
  }
  function dress(costume) {
    // Local to the cabin. Never write the felt hat into the saved outfit.
    const inSauna = root.parent === scene && saunaSite.inside(root.position);
    const top = inSauna ? 3 : choice(costume?.hat),
      collar = choice(costume?.accessory),
      tint = choice(costume?.outfit);
    if (top !== previousHat) {
      if (headpiece) headpiece.visible = false;
      if (inSauna) headpiece = fit(mamma ? "sauna-rose" : "sauna-spruce", head);
      else
        headpiece = top
          ? fit(top === 1 ? "beret" : mamma ? "wreath" : "wreath-ears", head)
          : null;
      if (hat) {
        (top ? head : hat).add(crownAnchor);
        crownAnchor.position.set(
          0,
          top ? (top === 1 ? 1.27 : 1.074) : 0.54,
          top ? -0.085 : 0,
        );
      } else crownAnchor.position.y = top === 1 ? 1.27 : 1.12;
      if (inSauna) crownAnchor.position.y = 1.48;
      previousHat = top;
    }
    if (collar !== previousNeck) {
      if (neckwear) neckwear.visible = false;
      neckwear = collar
        ? fit(collar === 2 ? "bow" : mamma ? "scarf-high" : "scarf", pelvis)
        : null;
      if (collar === 2)
        neckwear.position.set(
          0,
          mamma ? 1.246 : 1.176,
          mamma ? -0.511 : -0.502,
        );
      previousNeck = collar;
    }
    if (tint !== previousOutfit) {
      if (cloth) cloth.dye(tint);
      else {
        if (jacket) jacket.visible = false;
        jacket = tint ? fit(tint === 1 ? "mint" : "blueberry", skin) : null;
        nap.geometry = jacket ? jacketNap(fullNap) : fullNap;
      }
      previousOutfit = tint;
    }
  }
  let blend = 0;
  function reach(i, x, y, z) {
    // Aim the shoulder along the target vector, allowing a little give
    // in the stuffing. Keep the radius bounded at both ends of a stroke.
    const arm = arms[i];
    aim.set(x, y, z).sub(arm.position);
    const stretch = clamp(
      aim.length() / grips[i].position.length(),
      0.855,
      1.151,
    );
    turn.setFromUnitVectors(rest[i], aim.normalize());
    arm.quaternion.slerp(turn, blend);
    arm.scale.setScalar(1 + blend * (stretch - 1));
  }
  // Turn around the centre of the supporting foot. Shift the dancer's
  // weight over that foot before turning, keeping the ball of it planted.
  function pivot(angle, shift) {
    const support = legs[0];
    const x = support.position.x - 0.062 * sin(support.rotation.y);
    const z = -0.062 * cos(support.rotation.y);
    support.position.x += shift;
    skin.rotation.y = angle;
    skin.position.x = x - (x + shift) * cos(angle) - z * sin(angle);
    skin.position.z = z + (x + shift) * sin(angle) - z * cos(angle);
  }
  // Evaluate the step from its elapsed time on every frame. Keep the
  // network position and the camera independent of the dancer's pose.
  let lastStep, lastStepTime;
  function dance(step, t) {
    const u = step ? clamp((t - step.start) / step.duration, 0, 1) : 0;
    const wave = (a, b, c, d) =>
      smooth((u - a) / (b - a)) * (1 - smooth((u - c) / (d - c)));
    const a = blend;
    let bend = 0,
      rise = 0,
      fan = 0,
      free = 0;
    // Both feet turn out on entering ballet. Lower through the hips
    // during the plié without sliding either heel sideways.
    legs[0].rotation.y = 0.35 * a;
    legs[1].rotation.y = -0.35 * a;
    let left = 0.42,
      right = 0.42,
      lh = 0.88 + 0.021 * sin(t * 2.7),
      rh = lh,
      forward = 0.51;
    switch (step?.id) {
      case 0: {
        // Demi-plié with heels down, opening into second position.
        const open = wave(0, 0.35, 0.64, 1);
        bend = wave(0.09, 0.43, 0.58, 0.91);
        left = right = 0.42 + 0.594 * open;
        lh = rh = lh + 0.429 * open;
        forward -= 0.4 * open;
        head.rotation.x += a * (0.065 * open - 0.129 * bend);
        break;
      }
      case 1: {
        // Gather, rise on one foot, spot the audience, open out.
        const gather = wave(0.07, 0.28, 0.761, 0.95);
        const spin = smooth((u - 0.206) / 0.593);
        bend =
          wave(0, 0.127, 0.147, 0.296) * 0.58 +
          wave(0.733, 0.82, 0.836, 1) * 0.43;
        // If interrupted, recover by the shorter arc to the resting pose.
        const angle =
          release < 0 ? tau * spin : tau * (spin - Math.round(spin)) * a;
        pivot(angle, 0.177 * a * gather);
        head.rotation.y +=
          a * 0.73 * (smooth((spin - 0.35) / 0.29) * 2 - 1) * sin(PI * spin);
        free = gather;
        // Tuck the free foot beside the standing ankle, toe pointing down.
        legs[1].position.x -= 0.061 * a * gather;
        legs[1].position.z -= 0.235 * a * gather;
        legs[1].rotation.x -= 0.485 * a * gather;
        rise = gather * 0.065;
        fan = sin(PI * spin);
        // Round both hands below the muzzle before opening to second.
        const open = wave(0.693, 0.822, 0.85, 1);
        left = right = 0.42 - 0.147 * gather + 0.55 * open;
        lh = rh = lh + 0.198 * gather + 0.346 * open;
        forward += 0.106 * gather - 0.302 * open;
        pelvis.rotation.z += a * 0.049 * fan;
        break;
      }
      case 2: {
        // Present the profile, then extend the opposite arm and leg.
        const line = wave(0.12, 0.447, 0.68, 0.964);
        const side = wave(0, 0.299, 0.74, 1);
        pivot(1.21 * a * side, 0.137 * a * line);
        bend =
          0.33 * (wave(0, 0.119, 0.153, 0.32) + wave(0.724, 0.863, 0.9, 1));
        free = line;
        legs[1].position.z += a * 0.32 * line;
        legs[1].rotation.x -= a * 1.43 * line;
        pelvis.rotation.x -= 0.29 * a * line;
        pelvis.position.z = -0.09 * a * line;
        head.rotation.x += 0.405 * a * line;
        left += 0.047 * side;
        right += 0.61 * side;
        lh += 0.476 * line;
        rh += 0.413 * line;
        forward += 0.224 * line;
        tail.rotation.y -= a * 0.67 * line;
        break;
      }
      case 3: {
        // A sauté. Absorb the landing with a second plié.
        const flight = clamp((u - 0.244) / 0.434, 0, 1);
        // Ease the ankles through takeoff and landing on either side
        // of a parabolic flight.
        const air =
          4 * flight * (1 - flight) * smooth(min(flight, 1 - flight) / 0.12);
        const armsUp = wave(0.108, 0.376, 0.558, 0.954);
        bend =
          0.77 * wave(0, 0.14, 0.159, 0.246) +
          0.815 * wave(0.677, 0.764, 0.782, 1);
        skin.position.y += a * 0.732 * air;
        fan = 0.53 * air;
        lh = rh = lh + 0.902 * armsUp;
        left = right = 0.42 + 0.34 * armsUp;
        forward -= 0.336 * armsUp;
        head.rotation.x += a * (0.206 * air - 0.103 * bend);
        for (let i = 0; i < 2; i++) {
          legs[i].rotation.z += (i ? 1 : -1) * 0.27 * air * a;
          legs[i].rotation.x -= 0.396 * air * a;
        }
        break;
      }
      case 4: {
        // Révérence. Sweep a foot behind, lower the gaze and recover.
        const dip = wave(0.164, 0.47, 0.609, 0.927);
        const open = wave(0, 0.227, 0.827, 1);
        bend = 0.775 * dip;
        pelvis.rotation.x -= a * 0.285 * dip;
        pelvis.rotation.z -= a * 0.12 * dip;
        head.rotation.x -= a * 0.457 * dip;
        head.rotation.y += a * 0.3 * open;
        legs[1].position.z += a * 0.263 * open;
        legs[1].position.x -= a * 0.198 * open;
        legs[1].position.y += a * 0.074 * sin(PI * open);
        left += 0.58 * open;
        right += 0.417 * open;
        forward -= 0.34 * open;
        lh += 0.376 * open - 0.377 * dip;
        rh += 0.411 * open - 0.146 * dip;
        if (dip * a > 0.77) blink(t, glance, true);
        break;
      }
    }
    const down = a * bend;
    pelvis.position.y += a * rise - 0.192 * down;
    pelvis.scale.y *= 1 - 0.031 * down;
    legs[1].position.y += a * 0.19 * free;
    reach(0, -left, lh, -forward);
    reach(1, right, rh, step?.id === 2 ? -0.51 + 0.565 * free : -forward);
    tail.rotation.x += a * (0.17 * fan + 0.155 * bend);
    if (cloth) {
      // Gather the long skirt into a soft tutu. Leave room for the raised
      // knee and keep the front hem above the floor during the bow.
      const flare = 1 + a * (0.064 + 0.096 * fan + 0.066 * bend);
      // The forward lean in arabesque drops the hem across the standing
      // foot. Gather more fabric as the back leg extends.
      const gather = (step?.id === 2 ? 0.365 : 0.145) * free;
      cloth.cloth.scale.set(
        flare,
        1 - a * (0.255 + 0.17 * bend + 0.095 * fan + gather),
        flare,
      );
    }
    if (step)
      for (let i = 0; i < 2; i++)
        legs[i].localToWorld(soles[i].set(0, -0.339, -0.062));
  }
  function berryHeart(progress) {
    if (progress <= 0 || progress >= 1) return;
    heart = fit("berry-heart", root, props);
    heart.quaternion.copy(root.quaternion).invert().multiply(camera.quaternion);
    heart.position.set(0, 2.19 + progress * 0.93, 0);
    heart.translateX(0.67 + 0.09 * sin(PI * progress));
    heart.scale.setScalar(
      blend * smooth(progress * 5) * smooth((1 - progress) * 4),
    );
  }
  function shareBerries(giver, elapsed) {
    const receiving = cue === "takeBerries";
    const flight = clamp((elapsed - 0.81) / 0.89, 0, 1);
    const toss = sin(PI * flight);
    const catchDip = receiving
      ? sin(PI * clamp((elapsed - 1.6) / 0.42, 0, 1))
      : 0;
    const lift = receiving ? -0.096 * catchDip : 0.14 * toss;
    const spread = 0.32 + (receiving ? 0.15 * (1 - flight) : 0.23 * flight);
    for (const side of [-1, 1])
      reach(side > 0 ? 1 : 0, side * spread, 0.98 + lift, -0.704);
    head.rotation.x += blend * (0.17 * toss - 0.119 * catchDip);
    head.rotation.y *= 1 - blend;
    if (!receiving) return;
    // The catcher owns the one visible basket. Transform the starting
    // point into their frame so the arc also works across a slope.
    prop = fit("berry-basket", root, props);
    prop.position.set(0, 0.96 + lift, -0.784);
    if (
      flight < 1 &&
      giver?.visible &&
      giver.parent === root.parent &&
      root.position.distanceToSquared(giver.position) < 17
    ) {
      giver.localToWorld(aim.set(0, 0.96, -0.784));
      root.worldToLocal(aim);
      const arc = 0.38 + 0.2 * aim.distanceTo(prop.position);
      prop.position.lerp(aim, 1 - flight);
      prop.position.y += 4 * flight * (1 - flight) * arc;
    }
    prop.rotation.y = PI * smooth(flight);
    prop.rotation.z = 0.13 * sin(2 * PI * flight);
    prop.scale.setScalar(
      blend * smooth((elapsed - 0.16) / 0.32) * smooth((3.22 - elapsed) / 0.43),
    );
    berryHeart((elapsed - 1.69) / 1.52);
  }
  function style(costume, pose, t, step, giver) {
    dress(costume);
    if (previousHat === 3) {
      for (const grip of grips) grip.visible = false;
      light.intensity = 0;
    }
    signature.visible = !headpiece;
    if (headpiece) headpiece.visible = true;
    if (neckwear) neckwear.visible = true;
    if (!pose && !cue) return;
    if (pose && cue !== pose) {
      cue = pose;
      onset = t;
      release = -1;
    } else if (!pose && release < 0) release = t;
    else if (pose && release >= 0) release = -1;
    // The seat anchor changes immediately. Crossfade gestures on standing
    // characters, with a shorter recovery as a new walk begins.
    const sleep = cue === "sleep",
      seat = cue === "sit" || cue === "row";
    blend =
      seat || sleep
        ? +!!pose
        : smooth((t - onset) * 5.7) *
          (release < 0
            ? 1
            : 1 - smooth((t - release) * (cue === "dance" ? 4.2 : 7.5)));
    const a = blend;
    if (prop) prop.visible = false;
    if (heart) heart.visible = false;
    prop = null;
    if (!pose && !blend) {
      cue = "";
      return;
    }
    const pulse = sin(t * 3.1),
      sway = sin(t * 1.98),
      rhythm = sin(t * 4.8);
    if (a > 0.08 || seat || sleep) {
      grips[0].visible = grips[1].visible = false;
      light.intensity = 0;
    }
    if (seat) {
      // The supplied point sits on the cushion, under the hips. Swing
      // both little feet forwards and gather the lace above the knees.
      skin.position.set(0, -0.268, 0);
      pelvis.rotation.x = cue === "row" ? -0.068 * sin(t * 3.6) : 0.061;
      tail.rotation.x = -0.58;
      if (cloth) cloth.cloth.scale.set(1.05, 0.81, 1.02);
      for (let i = 0; i < 2; i++) {
        legs[i].rotation.x = 1.145 + 0.11 * sin(t * 2.7 + i * PI);
        legs[i].position.y = 0.555 + 0.023 * sin(t * 2.7 + i * PI);
        if (cue === "row") {
          const stroke = t * 3.6;
          reach(
            i,
            (i ? 1 : -1) * 0.696,
            0.88 + 0.07 * cos(stroke),
            -0.381 + 0.186 * sin(stroke),
          );
        } else reach(i, (i ? 1 : -1) * 0.476, 0.879, -0.454);
      }
      head.rotation.x += 0.048 * sin(2.4 * t);
      return;
    }
    if (sleep) {
      // Rotate the rig onto its back, head toward local -Z. A soft quilt
      // rests on the sleeping belly and rises a little with each breath.
      skin.rotation.set(PI / 2 - 0.022, 0, PI);
      skin.position.set(0, 0.468, 0.4);
      head.position.z = -0.106;
      head.rotation.y = 0.16 * sin(t * 0.71);
      head.rotation.x = -0.086;
      head.rotation.z = 0.112;
      blink(t, glance, true);
      if (headpiece) headpiece.visible = false;
      signature.visible = false;
      if (cloth) {
        cloth.bow.visible = false;
        cloth.cloth.scale.set(0.795, 0.831, 0.707);
      }
      if (neckwear) neckwear.visible = false;
      tail.visible = false;
      reach(0, -0.459, 0.76, -0.418);
      reach(1, 0.459, 0.76, -0.418);
      prop = fit("quilt", root, props);
      prop.scale.y = 1 + 0.014 * sin(t * 1.68);
      return;
    }
    switch (cue) {
      case "hug":
        // Both noses tuck to their own right as shoulders come together.
        skin.position.z -= 0.072 * a;
        head.position.x += 0.127 * a;
        head.rotation.y += (-0.414 - head.rotation.y) * a;
        head.rotation.z -= 0.151 * a;
        pelvis.rotation.z += 0.039 * sway * a;
        for (let i = 0; i < 2; i++) {
          const side = i ? 1 : -1;
          reach(i, 0.514 * side, 1.174 + 0.119 * side + 0.028 * pulse, -0.669);
        }
        if (a > 0.8) blink(t, glance, true);
        break;
      case "kiss":
        head.rotation.y *= 1 - a;
        head.rotation.z -= 0.074 * a;
        head.rotation.x += (mamma ? -0.079 : 0.075) * a;
        head.position.z -= a * (0.025 + 0.021 * sway);
        reach(0, -0.488, 0.908, -0.461);
        reach(1, 0.488, 0.908, -0.461);
        if (a > 0.74) blink(t, glance, true);
        break;
      case "hold": {
        // Select the arm on the companion's side, including while walking.
        const side = companionSide > 0 ? 1 : -1;
        reach(side > 0 ? 1 : 0, side * 0.916, 0.982, -0.087);
        head.rotation.y -= side * 0.078 * a;
        break;
      }
      case "giveBerries":
      case "takeBerries":
        shareBerries(giver, t - onset);
        break;
      case "eatBerries": {
        const elapsed = t - onset;
        const bite = smooth(elapsed / 0.85) * smooth((1.85 - elapsed) / 0.66);
        reach(
          1,
          0.443 - 0.19 * bite,
          0.88 + (mamma ? 0.47 : 0.31) * bite,
          -0.56 - 0.082 * bite,
        );
        prop = fit("berry-bite", hand, props);
        hand.position.copy(grips[1].position);
        hand.quaternion.copy(arms[1].quaternion).invert();
        hand.position.add(
          aim.set(0, 0.123, -0.028).applyQuaternion(hand.quaternion),
        );
        prop.scale.setScalar(a * smooth((1.06 - elapsed) / 0.24));
        head.rotation.x -=
          a * (0.16 * bite + 0.042 * sin(14 * elapsed) * (1 - bite));
        if (elapsed > 0.85 && elapsed < 1.6) blink(t, glance, true);
        berryHeart((elapsed - 1) / 1.4);
        break;
      }
      case "spin": {
        // Spin just the rig. The camera and travel direction stay steady.
        const f = smooth((t - onset) / 1.22),
          lift = sin(PI * f) * a;
        skin.rotation.y = tau * f;
        pelvis.rotation.z *= 1 - lift;
        for (let i = 0; i < 2; i++) {
          arms[i].rotation.z += (i ? 1 : -1) * lift * (i ? 1.48 : 0.81);
          legs[i].position.x +=
            lift * (0.09 - legs[i].position.x + (i ? 0.1 : -0.1));
          legs[i].position.z += lift * ((i ? 0.27 : 0) - legs[i].position.z);
          legs[i].position.y += lift * ((i ? 0.8 : 0.59) - legs[i].position.y);
          legs[i].rotation.x *= 1 - lift;
          legs[i].localToWorld(soles[i].set(0, -0.567, -0.06));
        }
        break;
      }
      case "dance":
        // Fade out from the pose that was actually on screen, even if
        // Done or walking has already cleared the network action.
        if (pose) {
          lastStep = step;
          lastStepTime = t;
        }
        dance(lastStep, lastStepTime);
        break;
      case "wave":
        reach(
          1,
          0.714 + 0.195 * sin(t * 9),
          1.703 + 0.076 * cos(t * 9),
          -0.212,
        );
        head.rotation.z += 0.095 * a;
        break;
      case "fly":
      case "fish":
        // Match the seed stem and rod at (.325, .445, -.15) in world units.
        reach(1, 0.325 / puppetScale, 0.445 / puppetScale, -0.15 / puppetScale);
        if (cue === "fly") {
          head.rotation.x += 0.21 * a;
          reach(0, -0.96, 1.17 + 0.09 * rhythm, -0.15);
          for (let i = 0; i < 2; i++) {
            legs[i].rotation.x -= a * (0.413 + 0.165 * sin(t * 2.4 + i * PI));
            legs[i].position.y += a * 0.081;
          }
          tail.rotation.x -= 0.33 * a;
        } else {
          head.rotation.x -= a * (0.17 + 0.041 * sway);
          head.rotation.y -= a * 0.24;
          reach(0, -0.512, 0.856, -0.44);
        }
        break;
      case "piano":
        head.rotation.x -= a * (0.14 + 0.036 * pulse);
        for (let i = 0; i < 2; i++) {
          const press = piano.paw(root, i);
          reach(
            i,
            (i ? 1 : -1) * 0.349,
            1.228 + 0.032 * rhythm - 0.12 * press,
            -0.716,
          );
        }
        break;
      case "paint":
      case "feed":
      case "eat":
        head.rotation.y -= 0.162 * a;
        hand.position.copy(grips[1].position);
        if (cue === "paint") {
          reach(1, 0.505 + 0.19 * rhythm, 1.249 + 0.118 * sin(t * 6.7), -0.559);
          head.rotation.x += 0.11 * sin(t * 6.7) * a;
        } else if (cue === "eat") {
          const sip = 0.5 + 0.5 * cos(t * 2.73);
          reach(1, 0.321, 1.009 + 0.147 * sip, -0.504 - 0.107 * sip);
          hand.position.add(
            aim
              .set(0, 0.034, -0.131)
              .applyQuaternion(turn.copy(arms[1].quaternion).invert()),
          );
          head.rotation.x -= a * (0.133 - 0.141 * sip);
        } else {
          reach(1, 0.378, 0.978 + 0.104 * rhythm, -0.497);
          pelvis.rotation.x -= a * 0.049;
          head.rotation.x -= a * 0.184;
        }
        hand.quaternion.copy(arms[1].quaternion).invert();
        if (cue === "paint") hand.rotateZ(0.292 * rhythm);
        if (cue === "eat") hand.rotateX(0.18 + 0.21 * cos(t * 2.73));
        if (a > 0.3) prop = fit(cue, hand, props);
        break;
    }
  }
  return {
    style,
    root,
    water: swimming.make(),
    tailTip: tuft,
    head,
    crownAnchor,
    mamma,
    light,
    soles,
    get plantedFoot() {
      return cos(phase) >= 0 ? 0 : 1;
    },
    move(speed, dt, night, t, companion) {
      // Restore the neutral rig before applying locomotion each frame.
      head.position.x = head.position.z = 0;
      pelvis.rotation.y = 0;
      for (const arm of arms) arm.scale.setScalar(1);
      if (cloth) {
        cloth.cloth.scale.setScalar(1);
        cloth.bow.visible = true;
      }
      tail.visible = true;
      const w = this.water,
        { swim, air } = w;
      const sliding = (this.skating =
        root.parent === scene && !swim && !air && icePond.onIce(root.position));
      if (sliding && !skates) {
        skates = legs.map((leg) => {
          const shoe = tailor(mamma ? "rose-skate" : "pine-skate");
          leg.add(shoe);
          return shoe;
        });
      }
      if (skates) for (const shoe of skates) shoe.visible = sliding;
      const riding = w.pad ? min(1, w.pad.speed / 1.6) : 0;
      const tilt = swim * (1.035 + 0.034 * w.effort * cos(2 * w.phase));
      const clothYaw =
        root.rotation.y +
        (cue === "dance" || cue === "spin" ? skin.rotation.y : 0);
      skin.rotation.y = 0;
      skin.rotation.x = -tilt;
      skin.rotation.z =
        swim * (0.085 * w.rudder + 0.036 * w.effort * sin(w.phase));
      skin.position.set(
        0,
        (0.71 * air) / puppetScale + swim * (-0.46 + 0.031 * sin(t * 3.1)),
        0.465 * swim,
      );
      nap.visible = root.position.distanceToSquared(camera.position) < 70;
      const idle = t + (mamma ? 0 : 1.91);
      const stride = w.pad || w.hop || air || swim ? 0 : speed / walkSpeed;
      amount += (min(1, stride) - amount) * (1 - Math.exp(-dt * 12));
      phase +=
        dt *
        (sliding
          ? (3.15 + speed * 0.66) * min(1, stride * 2)
          : min(stride * 11.1, 16));
      const step = sin(phase) * amount,
        rise = (1 + cos(phase * 2)) * 0.5 * amount;
      // Spring through the weight transfer. Keep the volume and foot contact.
      const stretch = 0.034 * (rise - 0.5 * amount) + 0.006 * sin(idle * 2.4);
      pelvis.scale.set(1 - stretch * 0.68, 1 + stretch, 1 - stretch * 0.68);
      // Rebuild all three coordinates before layering a gesture. A forward
      // lean must never accumulate across frames or carry over into walking.
      pelvis.position.set(step * 0.038, 0.037 * rise - stretch * 0.43, 0);
      pelvis.rotation.z = step * 0.044;
      pelvis.rotation.x = -0.028 * amount - 0.075 * riding;
      if (sliding) {
        pelvis.position.set(-step * 0.083, 0.14 - 0.035 * rise, 0.01);
        pelvis.rotation.x = -0.118 * amount;
        pelvis.rotation.z = step * 0.084;
      }
      // When the two stop side by side, turn and lean a little toward
      // each other. Use the actual positions so either can walk on the left.
      let lean = 0;
      if (companion) {
        const dx = companion.x - root.position.x;
        const dz = companion.z - root.position.z;
        const side = dz * sin(root.rotation.y) - dx * cos(root.rotation.y);
        companionSide = -side;
        lean =
          clamp(side / puppetScale, -1, 1) *
          smooth((2.1 - hypot(dx, dz)) / 1.1);
      }
      glance += (lean * (1 - amount) - glance) * (1 - Math.exp(-dt * 6));
      head.scale.set(
        1 + stretch * 0.56,
        1 - stretch * 0.86,
        1 + stretch * 0.56,
      );
      head.rotation.set(
        tilt +
          0.075 * swim +
          0.035 * cos(phase * 2 - 0.53) * amount +
          0.021 * sin(idle * 2.2),
        (0.155 - 0.088 * abs(glance)) * sin(idle * 1.41) +
          0.055 * step +
          0.27 * glance +
          0.16 * w.rudder * swim,
        -step * 0.047 + 0.025 * cos(idle) + 0.114 * glance,
      );
      blink(t, glance);
      if (hat) hat.rotation.x = 0.003 + 0.043 * rise;
      if (cloth) cloth.sway(dt, t, step, amount, clothYaw);
      tail.position.set(
        0,
        0.445 - 0.14 * swim,
        (mamma ? 0.39 : 0.235) + 0.21 * swim,
      );
      tail.rotation.set(
        tilt + (1 - swim) * (0.049 * sin(idle * 3) - 0.047 * rise),
        (1 - swim) * (0.213 * sin(idle * 2.17) + 0.226 * step),
        0,
      );
      flexTail(w);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        if (sliding) {
          // Carry the weight on one blade while the other sweeps back.
          const push = max(0, step * s),
            lift = push * (0.5 - 0.5 * cos(phase) * s);
          const leg = legs[i];
          leg.position.set(
            s * (0.235 + 0.119 * push),
            0.593 + 0.115 * lift,
            0.151 * push - 0.063 * amount,
          );
          leg.rotation.set(
            -0.42 * lift,
            -s * (0.105 + 0.23 * push),
            s * 0.125 * push,
          );
          leg.localToWorld(soles[i].set(0, -0.567, -0.06));
          arms[i].rotation.set(
            -s * step * 0.38,
            0,
            s * (0.29 + 0.76 * amount + 0.12 * push),
          );
          continue;
        }
        // Roll from heel to toe. The lowest point of each rotated oval foot
        // follows the local slope, with a little lift on the returning step.
        const a = step * 0.69 * s,
          ca = cos(a),
          sa = sin(a);
        const reach = -0.339 * sa - 0.062 * ca;
        const heel = hypot(0.109 * ca, 0.225 * sa);
        const pos = root.position,
          rot = root.rotation.y;
        // Sample the floor in valley units, then pose the leg in rig units.
        const x =
          pos.x + puppetScale * (s * 0.235 * cos(rot) + reach * sin(rot));
        const z =
          pos.z + puppetScale * (-s * 0.235 * sin(rot) + reach * cos(rot));
        const slope =
          w.pad || swim || air || root.parent !== scene
            ? 0
            : clamp((floor(x, z) - pos.y) / puppetScale, -0.097, 0.097);
        const sole = slope - 0.009 + max(0, s * cos(phase)) * amount * 0.11;
        legs[i].position.x = s * 0.235;
        legs[i].position.z = 0;
        legs[i].rotation.set(a + 0.68 * air + 0.35 * swim, 0, 0);
        legs[i].position.y = 0.339 * ca - 0.062 * sa + heel + sole + 0.09 * air;
        soles[i].set(x, pos.y + puppetScale * sole, z);
        arms[i].rotation.y = 0;
        arms[i].rotation.x = -s * step * 0.548 * (i && night > 0.3 ? 0.44 : 1);
        arms[i].rotation.z =
          s *
          (0.038 +
            0.037 * sin(idle * 2.2) +
            0.066 * rise +
            (i ? 0.34 * night * (1 - swim) : 0) +
            0.58 * swim +
            riding * (0.53 + 0.09 * sin(idle * 4)) +
            0.77 * air);
      }
      for (let i = 0; i < 2; i++) {
        const grip = grips[i];
        grip.visible = swim < 0.25;
        grip.quaternion.copy(arms[i].quaternion).invert();
        grip.rotateX(0.143 * amount * cos(phase + i * PI));
        grip.rotateZ(0.036 * sin(idle * 2 + i));
      }
      lamp.visible = night > 0.28;
      // Distance to the lantern shrinks too. Compensate for inverse-square falloff.
      light.intensity =
        night *
        puppetScale ** 2 *
        (3.92 + 0.19 * sin(11 * t) + 0.07 * sin(8 * t));
    },
  };
}
