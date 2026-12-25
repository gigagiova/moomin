seed = 316730002;
const squirrelHomes = [];
const nativeGrove = (() => {
  const trees = new Map(),
    defaults = {};
  const patches = new Map();
  function patch(x, z) {
    const id = Math.floor(x / 22) + 32 * Math.floor(z / 22);
    if (!patches.has(id))
      patches.set(id, { id, moved: new Map(), batches: [] });
    return patches.get(id);
  }
  // A tree's address comes from its original root. Inserting a new
  // specimen elsewhere in the forest won't invalidate saved gardens.
  function onLand(x, z) {
    // Leave room for the flare of the trunk, including at high tide.
    return (
      !(x > 45 && x < 52 && z > -14.45 && z < -8) &&
      ground(x, z) > 0.14 &&
      softGround.base(x, z) > 0.14 &&
      !atlas.covers(x, z, 1.55) &&
      !coast.pier(x, z, 1.25) &&
      atlas.distance(x, z) > 1.9
    );
  }
  function register(obstacle, y, pine, shade, coastal) {
    const [x, z, radius] = obstacle;
    if (!inValley(x, z) || !inValley(Math.round(x), Math.round(z))) return;
    const id =
      "tree" +
      (hypot(x, z) < 124
        ? (Math.round(z * 100) + 12500) * 25000 + Math.round(x * 100) + 12500
        : 630000000 +
          (Math.round(z * 10) + 1550) * 3200 +
          Math.round(x * 10) +
          1550);
    obstacle.treeId = id;
    defaults[id] = { kind: "tree", x, z, turn: 0 };
    Object.defineProperties(defaults[id], {
      radius: { value: radius },
      pine: { value: pine },
    });
    const tree = {
      x,
      y,
      z,
      obstacle,
      pin: { ...obstacle.pin },
      pine,
      radius,
      shade,
      parts: [],
      coastal,
      height: y,
    };
    trees.set(id, tree);
    return tree;
  }
  function bind(tree, obj, i) {
    tree.parts.push({ obj, i });
  }
  // Leave the original instance slots in place for exact, inexpensive undo.
  // Removed trees lie below the valley; replanted trees join local batches
  // at their destination to preserve distance culling even on a long move.
  function restore(tree, hidden, height) {
    for (const p of tree.parts) {
      const attr = p.obj.instanceMatrix,
        offset = p.i * 16 + 13;
      p.baseY ??= attr.array[offset];
      const y = hidden ? -40 : Math.fround(p.baseY + (height - tree.y));
      if (attr.array[offset] === y) continue;
      attr.array[offset] = y;
      attr.needsUpdate = true;
    }
  }
  function rebuild({ id, moved, batches }) {
    for (const obj of batches) {
      const i = nearby.indexOf(obj);
      if (i !== -1) nearby.splice(i, 1);
      obj.removeFromParent();
      obj.dispose();
    }
    batches.length = 0;
    if (!moved.size) {
      patches.delete(id);
      return;
    }
    const groups = new Map();
    for (const [tree, transform] of moved)
      for (const { obj, i, baseY } of tree.parts) {
        const mat = new T.Matrix4(),
          c = new T.Color();
        obj.getMatrixAt(i, mat);
        mat.elements[13] = baseY;
        mat.premultiply(transform);
        obj.getColorAt(i, c);
        const geo = obj.full || obj.geometry;
        if (!groups.has(geo))
          groups.set(geo, { geo, material: obj.material, items: [] });
        groups.get(geo).items.push([mat, c]);
      }
    for (const { geo, material, items } of groups.values())
      batches.push(gardenBatch(geo, material, items));
    lastMeadowEye.set(0, 1000, 0);
  }
  // Preview the actual tree, including its branch angles and fruit colours.
  function preview(id) {
    const tree = trees.get(id),
      root = new T.Group(),
      groups = new Map();
    const m = new T.Matrix4(),
      c = new T.Color();
    for (const part of tree.parts) {
      const o = part.obj;
      if (!groups.has(o)) groups.set(o, []);
      groups.get(o).push(part);
    }
    for (const [obj, parts] of groups) {
      const mesh = new T.InstancedMesh(
        obj.full || obj.geometry,
        obj.material,
        parts.length,
      );
      parts.forEach(({ i, baseY }, n) => {
        obj.getMatrixAt(i, m);
        m.elements[12] -= tree.x;
        m.elements[13] = (baseY ?? m.elements[13]) - tree.y;
        m.elements[14] -= tree.z;
        mesh.setMatrixAt(n, m);
        obj.getColorAt(i, c);
        mesh.setColorAt(n, c);
      });
      root.add(mesh);
    }
    return root;
  }
  function apply(objects, cells) {
    meadowRoots.apply(objects, cells);
    const shade = [],
      changed = new Set();
    let relocated = false;
    for (const [id, tree] of trees) {
      const { x, z, turn, kind } = objects[id] || defaults[id];
      const { obstacle, pin } = tree;
      const y = ground(x, z),
        // A newly filled square over an old, submerged grove must stay
        // clear for its builder. Moved trees have their own saved roots.
        hidden =
          kind === "stump" ||
          (!objects[id] &&
            (!onLand(x, z) ||
              (atlas.retained(x, z) &&
                (tree.coastal || softGround.former(x, z) <= 0))));
      const old = tree.placement || defaults[id];
      const shifted = x !== old.x || z !== old.z || hidden !== !!tree.hidden;
      if (!shifted && turn === old.turn && tree.height === y) continue;
      if (shifted) {
        const crown = tree.shade[0];
        if (!crown.hidden) shade.push({ ...crown });
        for (const entry of tree.shade) Object.assign(entry, { x, z, hidden });
        if (!hidden) shade.push(crown);
        relocated = true;
        const i = obstacles.indexOf(obstacle);
        if (hidden && i !== -1) obstacles.splice(i, 1);
        if (!hidden && i === -1) obstacles.push(obstacle);
      }
      tree.placement = objects[id];
      tree.hidden = hidden;
      tree.height = y;
      obstacle[0] = x;
      obstacle[1] = z;
      const a = (turn * PI) / 2,
        u = pin.x - tree.x,
        v = pin.z - tree.z;
      Object.assign(obstacle.pin, {
        x: x + u * cos(a) + v * sin(a),
        z: z + v * cos(a) - u * sin(a),
        y: y + 0.82,
      });
      restore(tree, hidden || !!objects[id], y);
      if (tree.patch) {
        tree.patch.moved.delete(tree);
        changed.add(tree.patch);
        tree.patch = null;
      }
      if (objects[id] && !hidden) {
        const transform = new T.Matrix4().makeRotationY(a);
        transform.setPosition(x, y, z);
        transform.multiply(
          new T.Matrix4().makeTranslation(-tree.x, -tree.y, -tree.z),
        );
        tree.patch = patch(x, z);
        tree.patch.moved.set(tree, transform);
        changed.add(tree.patch);
      }
    }
    for (const p of changed) rebuild(p);
    if (shade.length) refreshTreeShade(shade);
    return relocated;
  }
  return {
    register,
    onLand,
    bind,
    apply,
    preview,
    defaults,
    radius: (id) => trees.get(id)?.radius,
    pine: (id) => trees.get(id)?.pine,
  };
})();
// Sculpt the trees in units of trunk height. Each species shares its meshes
// and vertex shading, so a grove only needs a handful of instance batches.
function woodland() {
  // Loft a closed stack of rings, welding the poles and the longitudinal
  // seam so that even the underside of a turned-up skirt catches soft light.
  function loft(n, steps, surface) {
    const xyz = [],
      colors = [],
      faces = [];
    const vertex = (t, a) => {
      const [x, y, z, shade] = surface(t, a);
      xyz.push(x, y, z);
      colors.push(...shade.toArray());
      return xyz.length / 3 - 1;
    };
    let previous = [vertex(0, 0)];
    for (let i = 1; i <= steps; i++) {
      const ring =
        i === steps
          ? [vertex(1, 0)]
          : Array.from({ length: n }, (_, j) =>
              vertex(i / steps, (tau * j) / n),
            );
      for (let j = 0; j < n; j++) {
        const a = previous[j % previous.length],
          b = previous[(j + 1) % previous.length];
        const c = ring[j % ring.length],
          d = ring[(j + 1) % ring.length];
        if (a !== b) faces.push(a, b, c);
        if (c !== d) faces.push(c, b, d);
      }
      previous = ring;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    return geo;
  }
  // Paint layers of overlapping felt cutouts into a seamless tile. Wrapping
  // the motif over each volume avoids flat alpha cards at grazing angles.
  function leafCloth() {
    const backup = seed;
    const tile = document.createElement("canvas");
    tile.width = tile.height = 512;
    const ctx = tile.getContext("2d");
    ctx.fillStyle = "#8e8e8e";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1200; i++) {
      const x = rand() * 512,
        y = rand() * 512;
      const angle = rand() * tau,
        w = 0.56 + rand() * 0.65;
      const grey = 128 + Math.floor(rand() * 120);
      for (const u of [x, x + (x < 256 ? 512 : -512)])
        for (const v of [y, y + (y < 256 ? 512 : -512)]) {
          if (u < -30 || u > 542 || v < -30 || v > 542) continue;
          ctx.save();
          ctx.translate(u, v);
          ctx.rotate(angle);
          ctx.scale(w, w);
          ctx.beginPath();
          ctx.moveTo(-2, 20);
          ctx.bezierCurveTo(-22, 3, -11, -18, 0, -18);
          ctx.bezierCurveTo(14, -18, 20, -1, -2, 20);
          ctx.fillStyle = "rgb(" + grey + ", " + grey + ", " + grey + ")";
          ctx.fill();
          ctx.strokeStyle = "#40381141";
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-2, 18);
          ctx.quadraticCurveTo(5, 1, 1, -11);
          ctx.strokeStyle = "#fff9d44f";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }
    }
    seed = backup;
    const map = new T.CanvasTexture(tile);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    return map;
  }
  const felt = new T.MeshLambertMaterial({ vertexColors: true });
  const cutouts = leafCloth();
  felt.onBeforeCompile = (s) => {
    s.uniforms.nap = { value: grainMap };
    s.uniforms.cutouts = { value: cutouts };
    s.uniforms.seconds = clockTime;
    s.vertexShader =
      "varying vec3 feltPoint,grainAxes; uniform float seconds;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      feltPoint=(instanceMatrix*vec4(position,1.)).xyz;
      grainAxes=abs(mat3(instanceMatrix)*normal);
      float breeze=seconds*1.1 + dot(feltPoint.xz,vec2(.55,.48));
      transformed.x+=.014*sin(breeze)*clamp(position.y+.53,0.,1.4);
    `,
      );
    s.fragmentShader =
      "varying vec3 feltPoint,grainAxes; uniform sampler2D nap,cutouts;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      vec3 weights=grainAxes*grainAxes;
      weights=weights/max(dot(weights,vec3(1.)),.0001);
      vec3 fiber=feltPoint*.295;
      float cut=dot(weights,vec3(texture2D(cutouts,fiber.yz).r,texture2D(cutouts,fiber.xz).r,texture2D(cutouts,fiber.xy).r));
      vec2 uv=feltPoint.xz+feltPoint.y*vec2(.75,-.995);
      vec3 moss=texture2D(nap,uv*.76).rgb;
      float pile=texture2D(nap,uv*2.7).g;
      diffuseColor.rgb*=.15+.625*cut+.30*moss.r+.136*moss.g+.15*pile+.28*smoothstep(.57,.84,cut);
      diffuseColor.g+=max(0.,cut-.78)*.11;
      diffuseColor.rgb=clamp(diffuseColor.rgb,0.,1.);
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
      outgoingLight+=hemisphereLights[0].skyColor*sqrt(diffuseColor.rgb)*(.023+edge*(.106+.056*pile));
      #include <opaque_fragment>
    `,
        );
  };
  function softShape(n, k, fn) {
    const g = loft(n, k, fn);
    g.finish = felt;
    g.distant = loft(Math.ceil(n * 0.43), 7, fn);
    g.horizon = loft(Math.ceil(n * 0.28), 5, fn);
    return g;
  }

  // Winding, fluted tree bases. The root ridges spread out into the ground
  // and taper off as the trunk swells into its crown.
  const trunkX = (t) => 0.029 * sin(t * 5.7) - 0.011 * t;
  const trunkZ = (t) => 0.012 * sin(t * 7);
  function woodShape(n, steps, fork) {
    const g = loft(n, steps, (t, a) => {
      const u = fork ? t : t - 0.15;
      const groove = 0.48 * cos(5 * a + 2 * t) + 0.21 * cos(8 * a - 3 * t);
      const foot = Math.exp(-Math.abs(u) * 17);
      const rad = fork
        ? 0.046 * (1 - 0.69 * t) * (0.77 + 0.35 * smooth(t * 9))
        : (0.055 - 0.028 * t + 0.032 * foot) *
          (1 + 0.058 * groove + foot * 0.61 * groove);
      const x = (fork ? 0.033 * sin(t * PI) : trunkX(u)) + sin(a) * rad;
      const z = (fork ? 0.31 * smooth(t) : trunkZ(u)) + cos(a) * rad;
      const shade = rgb(0xfff8ef).multiplyScalar(
        (0.91 + 0.14 * groove) *
          (fork ? 0.67 + 0.26 * sin(t * PI) : 0.55 + 0.45 * smooth(t * 3.35)),
      );
      if (!fork) shade.lerp(rgb(0x697434), 0.81 * (1 - smooth(u / 0.225)));
      return [x, fork ? t * 0.475 : u, z, shade];
    });
    // UVs wrap twice around the bark. The seam follows the shaded side.
    const uv = [0.5, 0];
    for (let j = 1; j < steps; j++)
      for (let i = 0; i < n; i++) uv.push((i * 2) / n, j / steps);
    uv.push(0.5, 1);
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    return g;
  }
  function barkCloth() {
    const tile = document.createElement("canvas");
    tile.width = 256;
    tile.height = 768;
    const paint = tile.getContext("2d");
    paint.fillStyle = "#fffbf0";
    paint.fillRect(0, 0, 256, 768);
    for (let i = 0; i < 360; i++) {
      const x = rand() * 256,
        y = rand() * 768;
      paint.beginPath();
      paint.moveTo(x, y);
      paint.bezierCurveTo(x - 3, y + 22, x + 6, y + 65, x + 2, y + 125);
      paint.lineWidth = rand() * 3;
      paint.strokeStyle = "rgba(117,64,43," + rand() * 0.16 + ")";
      paint.stroke();
    }
    for (let i = 0; i < 50; i++) {
      const x = rand() * 256,
        y = rand() * 768,
        w = 5 + rand() ** 3 * 40;
      paint.beginPath();
      paint.ellipse(x, y, w, 1 + w * 0.13, rand() * 0.28 - 0.14, 0, tau);
      paint.fillStyle = i % 4 ? "#7b55467c" : "#583b36cc";
      paint.fill();
    }
    const map = new T.CanvasTexture(tile);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = T.RepeatWrapping;
    return new T.MeshLambertMaterial({ map, vertexColors: true });
  }
  const trunk = woodShape(24, 16, false),
    branch = woodShape(12, 10, true);
  trunk.distant = woodShape(10, 9, false);
  branch.distant = woodShape(7, 6, true);
  trunk.horizon = woodShape(6, 5, false);
  branch.horizon = woodShape(5, 4, true);
  trunk.finish = branch.finish = barkCloth();

  // A spruce is made of plump, overlapping mantles. Both the hem height
  // and profile vary around every ring, curling downward at the lobe tips.
  const spruce = softShape(30, 10, (t, a) => {
    const scallop =
      0.68 * sin(a * 6 + t * 1.17) +
      0.29 * sin(4 * a - 1.6) +
      0.17 * cos(3 * a);
    const lip = Math.exp(-((t - 0.35) ** 2) * 22);
    const fold = lip * scallop;
    const radius =
      sin(PI * t) ** 0.49 *
      (1.223 - 0.75 * t) *
      (1 + 0.146 * fold + 0.041 * cos(3 * a)) *
      (1 - 0.38 * smooth((t - 0.352) / 0.33));
    const y = 0.5 - 0.51 * cos(PI * t) - 0.302 * lip - 0.099 * fold;
    const c = rgb(0x54637b).lerp(rgb(0xfff6d2), smooth((t - 0.08) / 0.37));
    c.multiplyScalar(0.94 + 0.128 * fold - 0.32 * smooth((t - 0.49) / 0.27));
    return [sin(a) * radius + 0.143 * t * t * t, y, cos(a) * radius, c];
  });

  // Lopsided soft cushions of foliage with a cooler, shadowed underside.
  function cushion(t, a) {
    const f = PI * t,
      c = sin(f),
      s = -cos(f);
    const lobe =
      sin(4.0 * a + 0.96 * s) +
      0.58 * cos(5 * a - 2 * s) +
      0.59 * sin(3 * a + 3 * s);
    const r =
      c ** 0.89 * (1 + 0.084 * lobe * c + 0.062 * cos(f * 6 + sin(a) * 2));
    const col = rgb(0x536e70).lerp(rgb(0xfff5cf), smooth(t * 1.46));
    col.multiplyScalar(0.86 + 0.18 * t + 0.057 * lobe * c);
    return [r * sin(a), s + 0.084 * c * lobe, r * cos(a), col];
  }
  const mound = softShape(20, 12, cushion);
  const bud = loft(7, 5, (t, a) => {
    const r = sin(t * PI);
    return [
      r * sin(a),
      -cos(t * PI),
      r * cos(a),
      rgb(0xfff7f1).multiplyScalar(0.42 + 1.01 * t),
    ];
  });
  bud.cullRange = 27;
  bud.spray = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.67,
  });
  // Double-curved leaflets, thicker at the midrib. They fan out from a
  // common attachment sunk under the surface of the crown.
  function sprig() {
    const b = botany();
    const bark = rgb(0x766046);
    const at = (t) => [0.058 * sin(6 * t), -0.438 * t * t, 0.61 * t];
    b.strip(8, (t) => [...at(t), 0.012 * (1 - t), 0, 0, bark]);
    for (let i = 0; i < 7; i++) {
      const t = 0.19 + 0.132 * i;
      const a = i % 2 ? 0.24 + t * 0.72 : PI - 0.25 - t * 0.59;
      const l = 0.232 + 0.068 * sin(PI * t);
      b.plush(
        a,
        at(t),
        l,
        l * 0.436,
        l * 0.19,
        -0.103 - 0.17 * t,
        0.058,
        rgb(0x3c6b37),
        rgb(0xabc96f),
        6,
      );
    }
    const leaves = b.finish(0.056, true);
    // Keep a stem between the distant petals, too.
    b.distant.push(...leaves.index.array.slice(0, 8 * 6 - 3));
    leaves.distant = leaves.clone();
    leaves.distant.setIndex(b.distant);
    leaves.lodRange = 15;
    leaves.cullRange = 39;
    return leaves;
  }
  const spray = sprig();
  let activeTree;
  function twig(...args) {
    stamp(...args);
    if (activeTree) batches.get(args[0]).at(-1)[2] = activeTree;
  }
  function crown(x, y, z, r, hue, shrub = false, decorated = false) {
    const owner = activeTree;
    if (shrub) activeTree = { shrub: true, x, z };
    const spin = rand() * tau;
    const sy = shrub ? 0.76 : 0.84;
    // Keep consuming the same seed sequence for the next grove.
    const submerged =
      shrub &&
      (ground(x, z) < 0.14 ||
        atlas.covers(x, z, r) ||
        atlas.distance(x, z) < 1.2 + r ||
        icePond.covers(x, z, 1.9 + r) ||
        saunaSite.covers(x, z, 0.9 + r) ||
        bankDistance(x, z) < r * 0.62 ||
        hypot(x - 2.7, z - 14.4) < 1.36);
    if (!submerged) {
      if (shrub && r > 0.41) {
        const entry = [x, z, r, y + r * sy];
        entry.rooted = entry.shrub = true;
        lowObstacles.push(entry);
      }
      twig(mound, hue, x, y, z, r, r * sy, r, 0, spin);
    }
    if (!decorated) {
      activeTree = owner;
      return;
    }
    for (let k = 0; k < (shrub ? 7 : 13); k++) {
      const a = k * 2.4,
        t = 0.288 + rand() * 0.426;
      const [u, v, w] = cushion(t, a);
      const X = x + (u * cos(spin) + w * sin(spin)) * r * 0.88,
        Y = y + v * r * sy,
        Z = z + (w * cos(spin) - u * sin(spin)) * r * 0.88;
      const width = 0.579 + rand() * 0.237;
      const scale = shrub ? 0.48 : width * min(r, 1.48);
      const tint = pick([0xfef1bf, 0xc0e5b3, 0xe7eea5]);
      if (submerged) continue;
      twig(
        spray,
        tint,
        X,
        Y,
        Z,
        scale,
        scale,
        scale,
        0.058 - 0.28 * cos(k * 4.4),
        a + spin,
        0.62 * sin(a),
      );
      if (shrub ? k % 3 === 0 && t > 0.44 : k % 6 === 0 && t < 0.466) {
        for (let j = 0; j < 3; j++) {
          const angle = a + spin + 0.445 * (j - 1),
            d = 0.178 * scale + 0.073 * r;
          const size = shrub ? 0.068 : 0.092;
          twig(
            bud,
            j === 1 ? 0xfe8a49 : 0xd73d47,
            X + sin(angle) * d,
            Y - size * (j % 2),
            Z + cos(angle) * d,
            size,
            size * 1.07,
            size,
          );
        }
      }
    }
    activeTree = owner;
  }

  const occupied = [];
  // A low branch with a flat, mossy saddle. Its top surface supplies the
  // landing point used by both the squirrel's feet and its contact shadow.
  function branchProfile(t) {
    const r =
      (0.24 - 0.119 * t) *
      smooth(t * 8) *
      Math.sqrt(1 - smooth((t - 0.86) / 0.14));
    return {
      r,
      top: 1.04 + 0.48 * smooth(t / 0.64) + 0.09 * smooth((t - 0.78) / 0.22),
    };
  }
  const perchBranch = loft(16, 24, (t, a) => {
    const { r, top } = branchProfile(t);
    const c = rgb(0xfff6df).multiplyScalar(0.89 - 0.21 * cos(a));
    c.lerp(rgb(0x9aaa4b), 0.86 * smooth((-cos(a) - 0.36) * 2));
    return [sin(a) * r, top - r * (1 + cos(a)), 1.6 * t, c];
  });
  perchBranch.finish = new T.MeshLambertMaterial({ vertexColors: true });
  let coastal = false;
  function tree(x, z, size, pine, squirrelAngle) {
    if (bankDistance(x, z) < 0.56) return;
    const y = ground(x, z),
      twist = tau * rand();
    if (occupied.some(([u, v, r]) => hypot(x - u, z - v) < 0.154 * (size + r)))
      return;
    occupied.push([x, z, size]);
    // Let mature crowns climb without swallowing the lanes. Keep branch
    // roots on the curved trunk and leaf clusters at the raised tips.
    const h = size * 1.12 + 0.45;
    const height = h * 1.26 + 0.68;
    const obstacle = [x, z, h * 0.055 + 0.28];
    obstacles.push(obstacle);
    const shade = [
      pool(x, z, h * (pine ? 0.29 : 0.46), 0.68),
      pool(x, z, h * 0.133, 0.92),
    ];
    const birch = abs(z) < 16 && abs(x) < 11 && !pine;
    const wood = birch ? 0xffead1 : pine ? 0xa57453 : 0xc38d64;
    const scale = pine ? 0.81 : 1;
    // Keep a cross-section at paw height for papers pinned to this trunk.
    const u = 0.82 / (height * scale);
    obstacle.pin = {
      x: x + h * scale * trunkX(u),
      z: z + h * scale * trunkZ(u),
      y: y + 0.82,
      r: h * scale * (0.055 - 0.028 * (u + 0.15) + 0.032 * Math.exp(-17 * u)),
    };
    const first = x === -5.22 && z === 10.45;
    const squirrel =
      first ||
      (!coastal &&
        x < 26 &&
        !pine &&
        abs(z) > 6 &&
        road(x, z) < 6.6 &&
        abs(sin(x * 9 + z)) > 0.935);
    activeTree = squirrel
      ? null
      : nativeGrove.register(obstacle, y, pine, shade, coastal);
    twig(trunk, wood, x, y, z, h * scale, height * scale, h * scale);
    if (squirrel) {
      const a =
        squirrelAngle ?? (first ? 1.06 : Math.atan2(-x, -z) + sin(x) * 0.68);
      const reach = first ? 3.15 : 2.04;
      const branchAngle = a + 0.79;
      const tx = x + trunkX(1.2 / height) * h,
        tz = z + trunkZ(1.2 / height) * h;
      twig(perchBranch, wood, tx, y, tz, 1, 1, 1, 0, branchAngle);
      twig(
        spray,
        0x93bd53,
        tx + 1.47 * sin(branchAngle),
        y + 1.53,
        tz + 1.47 * cos(branchAngle),
        0.66,
        0.68,
        0.67,
        -0.29,
        branchAngle,
      );
      squirrelHomes.push({
        x: x + reach * sin(a),
        z: z + reach * cos(a),
        a,
        tx: tx + 1.11 * sin(branchAngle),
        ty: y + branchProfile(1.11 / 1.6).top,
        tz: tz + 1.11 * cos(branchAngle),
      });
    }
    if (pine) {
      const base = pick([0x286657, 0x29685a, 0x2d7371, 0x25565b, 0x337c6d]);
      const end = pick([0x84b470, 0x80c297, 0x70b69b]);
      const breadth = 0.174 + rand() * 0.091;
      for (let j = 0; j < 4; j++) {
        const t = j / 3,
          a = twist + j * 2.3;
        const r = h * breadth * (1 - 0.546 * t ** 1.13);
        const px = x + h * (0.029 * sin(t * 4) + 0.036 * t * sin(twist));
        const pz = z + h * 0.053 * t * cos(twist);
        const col = rgb(base).lerp(rgb(end), t * 0.72 + rand() * 0.057);
        twig(
          spruce,
          col,
          px,
          y + height * (0.298 + 0.465 * t),
          pz,
          r,
          height * (0.318 - 0.077 * t),
          r * 0.969,
          0.066 * cos(a),
          a,
          0.094 * sin(a),
        );
      }
      activeTree = null;
      return;
    }
    const blossom =
      (z < -42 && x < -8) ||
      (x > 25 &&
        (z < -90 ||
          (z > -32 && z < 22 && (x < 46 || sin(x * 0.23 + z * 0.44) > 0.24))));
    const autumn = z > 45 && x < 82;
    const hue = rgb(
      pick(
        blossom
          ? [0xf584aa, 0xe68bb4, 0xffa3ba]
          : autumn
            ? [0xdf6538, 0xe9a33b, 0xe98246]
            : [0x549334, 0x659939, 0x579e58, 0x6da643],
      ),
    );
    const light = rgb(blossom ? 0xffeee0 : autumn ? 0xffdf78 : 0xcad857);
    // Low sweeping boughs frame the first crossing under the high canopy.
    if (birch) {
      const saved = seed;
      const a = x < 0 ? 1.53 : -1.35;
      const base = y + 2.32;
      const X = x + trunkX(2.32 / height) * h,
        Z = z + trunkZ(2.32 / height) * h;
      twig(branch, wood, X, base, Z, 2.95, 4.52, 4.82, 0, a);
      crown(
        X + 1.49 * sin(a),
        base + 2.1,
        Z + 1.49 * cos(a),
        1.43,
        hue,
        false,
        true,
      );
      crown(
        X,
        base + 2.08,
        Z + 0.38,
        1.56,
        hue.clone().lerp(light, 0.24),
        false,
        true,
      );
      seed = saved;
    }
    for (let j = 0; j < 7; j++) {
      const a = twist + j * 2.4;
      const u = 0.204 + j * 0.044;
      const X = x + trunkX(u) * h,
        Z = z + trunkZ(u) * h;
      const depth = 0.65 + rand() * 0.26 - j * 0.037;
      const len = 0.537 + rand() * 0.145;
      twig(
        branch,
        wood,
        X,
        y + u * height,
        Z,
        h * 0.355,
        height * len,
        h * depth,
        0,
        a,
      );
      const px = X + 0.31 * h * depth * sin(a),
        py = y + height * (u + 0.46 * len),
        pz = Z + 0.31 * h * depth * cos(a);
      const col = hue.clone().lerp(light, 0.095 + j * 0.052);
      const r = h * (0.144 + 0.035 * rand());
      crown(px, py, pz, r, col, false, birch);
      crown(
        px - 0.64 * r * cos(a),
        py + 0.47 * r,
        pz + 0.64 * r * sin(a),
        r * 0.76,
        col,
        false,
        birch,
      );
    }
    crown(
      x + trunkX(0.84) * h,
      y + 0.849 * height,
      z + trunkZ(0.84) * h,
      h * 0.194,
      hue.clone().lerp(light, 0.56),
    );
    activeTree = null;
  }
  for (const [x, z, h] of [
    [-5.22, 10.45, 8.52],
    [9.89, 7.28, 7.2],
    [-13.65, -4.75, 8],
    [-8.75, -10.51, 7.55],
    [13.2, -28.3, 6],
    [-9, 21, 10],
  ])
    tree(x, z, h, false);
  for (let i = 0; i < 263; i++) {
    const x = rand() * 66 - 48,
      z = rand() * 90 - 45;
    if (
      softGround.heritage(x, z) < 0.78 ||
      road(x, z) < 4 ||
      hypot(x - 11, z + 22) < 6 ||
      (x > 14 && z < -7) ||
      (abs(x) < 16 && abs(z) < 25) ||
      (abs(x) < 7 && z < -24)
    )
      continue;
    tree(x, z, 3 + rand() * 7, rand() < 0.81);
  }
  for (let i = 0; i < 70; i++) {
    const x = rand() * 46 - 31,
      z = -17 - rand() * 26;
    if (hypot(x - 11, z + 22) < 7 || road(x, z) < 3) continue;
    tree(x, z, 2.1 + rand() * 4.3, true);
  }
  for (let i = 0; i < 147; i++) {
    const x = rand() * 44 - 25,
      z = rand() * 65 - 32,
      y = ground(x, z);
    if (
      road(x, z) < 3.05 ||
      softGround.heritage(x, z) < 0.83 ||
      (abs(x - bridgeX(z)) < 3.12 && abs(z) < 7)
    )
      continue;
    const r = 0.41 + rand() * 0.69,
      hue = rgb(0x337f4d).lerp(rgb(0x99c549), rand() * 0.66);
    if (y >= 0.14 && bankDistance(x, z) > 0) pool(x, z, r * 1.52, 0.83);
    crown(x, y + 0.21 * r, z, r, hue, true, true);
    for (const s of [-1, 1]) {
      const X = x + s * 0.76 * r,
        Z = z + 0.47 * r * sin(x * z);
      crown(
        X,
        ground(X, Z) + 0.08 * r,
        Z,
        r * (0.58 + rand() * 0.16),
        hue.clone().multiplyScalar(0.85),
        true,
      );
    }
  }
  for (const [x, z, r] of [
    [-3.69, 12.75, 0.65],
    [-4.42, 12.24, 0.55],
    [6.67, 9.52, 0.62],
  ]) {
    const y = ground(x, z);
    pool(x, z, r * 1.35, 0.67);
    crown(x, y + 0.08 * r, z, r, rgb(0x739c40), true, true);
  }
  seed = 1021461455;
  for (let i = 0; i < 53; i++) {
    const z = -37 - rand() * 16,
      x = 2 + rand() * 16;
    if (road(x, z) < 2.75) continue;
    tree(x, z, (3.7 + rand() * 5.6) * (1 - 0.75 * smooth((x - 10) / 8)), true);
  }
  // Broad openings separate the glades. The cold north gets cherry
  // blossom, the south a grove of copper and honey-coloured maples.
  seed = 739851;
  for (let i = 0; i < 1650; i++) {
    const x = -137 + rand() * 155,
      z = rand() * 270 - 135,
      r = hypot(x, z);
    if (
      !beyond(x, z) ||
      r > 137 ||
      softGround.heritage(x, z) < 1.1 ||
      road(x, z) < 3.15 ||
      millSites.some(([a, b]) => hypot(a - x, b - z) < 6)
    )
      continue;
    if (r < 116 && noise(x * 0.061, z * 0.061) < 0.48 && rand() < 0.78)
      continue;
    tree(
      x,
      z,
      (3.4 + rand() * 5.6) * (1 + 0.53 * smooth((r - 109) / 18)),
      rand() < (abs(z) > 42 && r < 116 ? 0.27 : 0.84),
    );
  }
  for (let i = 0; i < 430; i++) {
    const x = rand() * 136 - 116,
      z = rand() * 236 - 118,
      y = ground(x, z);
    if (
      !beyond(x, z) ||
      !plantable(x, softGround.heritage(x, z), z) ||
      road(x, z) < 2.3 ||
      hypot(x, z) > 125
    )
      continue;
    const r = 0.42 + rand() * 0.84;
    if (y >= 0.14) pool(x, z, r * 1.7, 0.7);
    crown(
      x,
      y + r * 0.24,
      z,
      r,
      rgb(pick([0x779b43, 0x68a451, 0x387652])),
      true,
    );
  }
  // Frame the new water from the far shore, beyond the last landing.
  tree(18.47, 10.48, 7.7, false);
  // Face the squirrel's run along the dry bank toward the south trail.
  tree(19.75, 18.33, 6.6, false, -0.57);
  tree(4.44, 22.02, 6.2, false);
  // The new seaward groves come last so none of the established valley
  // trees change their identity or the shape of their crown.
  seed = 437388;
  for (const [x, z, r] of [
    [34, -13, 4],
    [51, -16, 5],
    [62, -18, 3],
    [35, 20, 5],
    [49, 22, 6],
    [73, 4, 10],
    [85, 4, 9],
    [92, 11, 4],
    [75, -41, 12],
    [92, -38, 7],
    [66, -49, 5],
    [50, -86, 8],
    [36, -89, 4],
    [72, -69, 3],
    [42, 56, 10],
    [52, 50, 5],
    [33, 63, 3],
    [76, 59, 7],
    [83, 64, 3],
    [48, 88, 7],
    [109, -10, 3],
    [101, 28, 3],
  ]) {
    for (let i = 0; i < r * 1.6; i++) {
      const a = i * 2.4 + x,
        b = r * Math.sqrt(i / (r * 1.6));
      const u = x + b * cos(a),
        v = z + b * sin(a);
      if (
        softGround.former(u, v) < 0.2 ||
        coast.pier(u, v, 2.4) ||
        hypot(u, v) >= 124 ||
        hypot(u - 42, v - 19) < 5.35 ||
        hypot(u - 79, v - 4) < 6.65 ||
        hypot(u - 81, v + 40) < 7.0
      )
        continue;
      tree(
        u,
        v,
        3.8 + 3.6 * rand() + 1.8 * (1 - b / r),
        rand() < (z < 0 ? 0.65 : 0.3),
      );
    }
  }
  // Group trees around ridges, leaving intervals of open hillside and
  // sight lines along the approach from each boat. Use an independent
  // seed so additions here can never displace a saved valley tree.
  coastal = true;
  seed = 2719322;
  for (const [x, z, r, n, conifers] of [
    [29, -12, 4, 10, 0.12],
    [34, -25, 4, 7, 0.21],
    [60, -16, 5, 11, 0.45],
    [58, -32, 7, 18, 0.73],
    [67, -37, 5, 11, 0.38],
    [73, -53, 8, 19, 0.78],
    [80, -71, 9, 20, 0.62],
    [89, -87, 9, 17, 0.75],
    [87, -94, 8, 13, 0.4],
    [94, -55, 9, 16, 0.22],
    [43, -114, 12, 24, 0.12],
    [21, -117, 9, 19, 0.2],
    [20, -100, 9, 12, 0.32],
    [85, -13, 7, 11, 0.08],
    [73, -11, 6, 9, 0.21],
    [105, -10, 11, 26, 0.1],
    [119, -35, 11, 17, 0.47],
    [123, -13, 10, 19, 0.26],
    [130, -9, 7, 14, 0.18],
    [120, 11, 10, 21, 0.14],
    [108, 27, 9, 14, 0.07],
    [37, 17, 5, 7, 0.14],
    [55, 17, 5, 7, 0.4],
    [30, 53, 6, 9, 0.53],
    [61, 54, 9, 13, 0.27],
    [84, 50, 8, 13, 0.56],
    [105, 60, 8, 17, 0.23],
    [73, 69, 7, 10, 0.22],
    [43, 75, 9, 15, 0.39],
    [35, 96, 9, 17, 0.47],
    [48, 108, 8, 14, 0.36],
    [64, 100, 8, 12, 0.23],
    [-9, 130, 7, 10, 0.87],
    [13, 125, 9, 14, 0.88],
    [19, 96, 7, 10, 0.88],
    [-18, 94, 6, 8, 0.95],
    [-40, 111, 8, 9, 0.7],
    [-88, 56, 11, 9, 0.15],
    [-81, 88, 10, 12, 0.07],
    [-74, -98, 8, 8, 0.22],
  ])
    for (let i = 0; i < n; i++) {
      const a = 2.4 * i + rand() * 0.65,
        b = r * Math.sqrt(i / n),
        u = x + b * sin(a),
        v = z + b * cos(a);
      if (
        ground(u, v) < 0.26 ||
        atlas.covers(u, v, 2.1) ||
        atlas.distance(u, v) < 2.6 ||
        icePond.covers(u, v, 3) ||
        saunaSite.covers(u, v, 3) ||
        coast.pier(u, v, 2.6) ||
        (x < 24 && road(u, v) < 2.4)
      )
        continue;
      tree(u, v, 3.8 + 3.1 * rand() + 2.55 * (1 - b / r), rand() < conifers);
    }
}
woodland();
