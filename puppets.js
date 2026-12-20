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
      const arm = u - 0.409 - 0.274 * a - 0.079 * sin(PI * a);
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
    const arm =
      smooth((u - 0.35 - 0.174 * smooth((1.28 - y) / 0.37)) / 0.069) *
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

// A soft grazing light on the nap of the fabric, with fine, surface-locked
// flecks. The light changes color with the sun and the lanterns.
function velvet(color, skin = false, nap = false) {
  const mat = new T.MeshStandardMaterial({
    color,
    roughness: 0.92,
    vertexColors: skin,
    side: nap ? T.DoubleSide : T.FrontSide,
  });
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
  const wash = ctx.createLinearGradient(0, 0, 0, 256);
  wash.addColorStop(0, "#df4677");
  wash.addColorStop(0.71, "#fa8aac");
  wash.addColorStop(1, "#e35e91");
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
  ink.fillStyle = "#ca3262";
  ink.fillRect(0, 0, 128, 16);
  ink.fillStyle = "#ffe9c9";
  ink.fillRect(46, 0, 36, 16);
  ink.fillRect(7, 0, 3, 16);
  ink.fillRect(118, 0, 3, 16);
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
  return function sway(dt, t, step, amount, angle) {
    const trail = drape.move(dt, t, step, amount, angle);
    bow.rotation.z = 0.035 * step - 0.28 * trail.y;
    for (let i = 0; i < 2; ++i) {
      ends[i].rotation.x = -0.077 - 0.048 * sin(t * 3 + i) + trail.x;
      ends[i].rotation.z = 0.082 * step + 0.42 * trail.y;
    }
  };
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
    eyes.push({ eye, gaze, s, brow });
  }
  return function blink(t, glance) {
    const phase = (t + (mamma ? 1.57 : 3.1)) % 5.77;
    const blink = Math.exp(-(((phase - 0.12) / 0.063) ** 2));
    for (const { eye, gaze, s, brow } of eyes) {
      eye.scale.y = 1 - 0.96 * blink;
      gaze.position.x = -s * 0.022 - 0.015 * glance + 0.003 * sin(t * 1.52);
      gaze.position.y = -0.011 + 0.005 * cos(t * 1.3);
      brow.position.y = -0.006 * blink + 0.003 * sin(t * 2.7 + s);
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
  const arms = [-1, 1].map((s) => bone(pelvis, s * 0.389, 1.246, 0));
  const legs = [-1, 1].map((s) => bone(skin, s * 0.235, 0.438, 0));
  skin.bind(new T.Skeleton(bones));
  const nap = plushNap(skin);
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
    glance = 0;
  const crownAnchor = group(hat || head);
  crownAnchor.position.y = hat ? 0.54 : 1.12;
  root.scale.setScalar(puppetScale);
  return {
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
      const w = this.water,
        { swim, air } = w;
      const riding = w.pad ? min(1, w.pad.speed / 1.6) : 0;
      const tilt = swim * (1.035 + 0.034 * w.effort * cos(2 * w.phase));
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
      phase += dt * min(stride * 11.1, 16);
      const step = sin(phase) * amount,
        rise = (1 + cos(phase * 2)) * 0.5 * amount;
      // Spring through the weight transfer. Keep the volume and foot contact.
      const stretch = 0.034 * (rise - 0.5 * amount) + 0.006 * sin(idle * 2.4);
      pelvis.scale.set(1 - stretch * 0.68, 1 + stretch, 1 - stretch * 0.68);
      pelvis.position.y = 0.037 * rise - stretch * 0.43;
      pelvis.position.x = step * 0.038;
      pelvis.rotation.z = step * 0.044;
      pelvis.rotation.x = -0.028 * amount - 0.075 * riding;
      // When the two stop side by side, turn and lean a little toward
      // each other. Use the actual positions so either can walk on the left.
      let lean = 0;
      if (companion) {
        const dx = companion.x - root.position.x;
        const dz = companion.z - root.position.z;
        const side = dz * sin(root.rotation.y) - dx * cos(root.rotation.y);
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
      if (cloth) cloth(dt, t, step, amount, root.rotation.y);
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
          w.pad || swim || air
            ? 0
            : clamp((floor(x, z) - pos.y) / puppetScale, -0.097, 0.097);
        const sole = slope - 0.009 + max(0, s * cos(phase)) * amount * 0.11;
        legs[i].rotation.x = a + 0.68 * air + 0.35 * swim;
        legs[i].position.y = 0.339 * ca - 0.062 * sa + heel + sole + 0.09 * air;
        soles[i].set(x, pos.y + puppetScale * sole, z);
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
