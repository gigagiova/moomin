// Each discovery is one static drawing plus a few moving pieces. Compose in
// local coordinates, then bake the scenery so tiny props don't cost a draw each.
const story = (() => {
  const sites = [];
  const paint = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shadowSide: T.DoubleSide,
  });
  const enamel = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.fiber = { value: grainMap };
    shader.vertexShader =
      "varying vec3 nap;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nnap = position;",
      );
    shader.fragmentShader =
      "varying vec3 nap; uniform sampler2D fiber;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec2 uvNap=nap.xy+nap.z*vec2(.31,.77);
      float fuzz=texture2D(fiber,.54*uvNap).g;
      float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight*=.92+.135*fuzz;
      outgoingLight+=hemisphereLights[0].skyColor*sqrt(max(vec3(0.),diffuseColor.rgb))*
        (.045+.185*rim*rim*(.55+fuzz));
      #include <opaque_fragment>`,
      );
  };

  function site(name, x, z, range = 34, sound, finish = paint) {
    const root = group(),
      y = wildlifeGround(x, z);
    root.name = "story-" + name;
    root.position.set(x, y, z);
    const layers = new Map();
    const item = {
      name,
      root,
      layers,
      finish,
      range,
      x,
      z,
      sound,
      groundAt: (u, v) => wildlifeGround(x + u, z + v) - y,
      block: (u, v, r, top) => lowObstacles.push([x + u, z + v, r, y + top]),
      layer(parent, unlit = false) {
        const part = group(parent);
        layers.set(part, unlit ? enamel : finish);
        return part;
      },
      respond(fn) {
        item.animate = fn;
      },
    };
    sites.push(item);
    return item;
  }
  // Transient construction meshes share their material and common geometry.
  const shapes = new Map();
  function solid(parent, geometry, color, x = 0, y = 0, z = 0) {
    const prop = mesh(parent, geometry, paint, x, y, z);
    prop.userData.tint = color;
    return prop;
  }
  function oval(parent, c, x, y, z, w, h, d, segments = 12, rings = 8) {
    const key = segments + ":" + rings;
    if (!shapes.has(key))
      shapes.set(key, new T.SphereGeometry(1, segments, rings));
    const obj = solid(parent, shapes.get(key), c, x, y, z);
    obj.scale.set(w, h, d);
    return obj;
  }
  function post(parent, c, x, y, z, bottom, h, top = bottom, n = 12) {
    return solid(parent, new T.CylinderGeometry(top, bottom, h, n), c, x, y, z);
  }
  function turn(parent, c, x, y, z, profile, n = 16) {
    return solid(
      parent,
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        n,
      ),
      c,
      x,
      y,
      z,
    );
  }
  function cord(
    parent,
    c,
    r,
    points,
    steps = max(6, points.length * 3),
    sides = 6,
    closed = false,
  ) {
    const path = new T.CatmullRomCurve3(
      points.map((p) => vec(...p)),
      closed,
    );
    return solid(parent, new T.TubeGeometry(path, steps, r, sides, closed), c);
  }
  function patch(parent, c, width, height, sample) {
    const positions = [],
      indices = [];
    for (let j = 0; j <= height; j++)
      for (let i = 0; i <= width; i++) {
        positions.push(...sample(i / width, j / height));
        if (i < width && j < height) {
          const a = j * (width + 1) + i,
            b = a + width + 1;
          indices.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return solid(parent, geo, c);
  }

  function merge(parent, material, parts) {
    // Bake relative to this group's own origin, including when a moving
    // layer starts hidden or scaled to zero.
    const vertices = [],
      colors = [],
      normals = [],
      indices = [],
      fine = [];
    const box = new T.Box3(),
      dimensions = vec();
    const pos = vec(),
      normal = vec(),
      normalMatrix = new T.Matrix3();
    function collect(obj, matrix) {
      obj.updateMatrix();
      const transform = matrix.clone().multiply(obj.matrix);
      if (obj.isMesh) {
        const geo = obj.geometry;
        if (!geo.attributes.normal) geo.computeVertexNormals();
        const { position: p, normal: n, color: t } = geo.attributes;
        const base = vertices.length / 3,
          col = rgb(obj.userData.tint ?? 0xffffff);
        normalMatrix.getNormalMatrix(transform);
        box.makeEmpty();
        for (let i = 0; i < p.count; i++) {
          pos.fromBufferAttribute(p, i).applyMatrix4(transform);
          normal.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix);
          box.expandByPoint(pos);
          vertices.push(pos.x, pos.y, pos.z);
          normals.push(normal.x, normal.y, normal.z);
          if (t)
            colors.push(
              col.r * t.getX(i),
              col.g * t.getY(i),
              col.b * t.getZ(i),
            );
          else colors.push(col.r, col.g, col.b);
        }
        // Keep the large pieces first. One index buffer can then skip the
        // stitching, clasps and buttons when the group is far from the lens.
        box.getSize(dimensions);
        const dst =
          max(dimensions.x, dimensions.y, dimensions.z) < 0.146
            ? fine
            : indices;
        for (let i = 0; i < (geo.index?.count ?? p.count); i++)
          dst.push(base + (geo.index ? geo.index.getX(i) : i));
      }
      for (const child of obj.children) collect(child, transform);
    }
    const identity = new T.Matrix4();
    for (const obj of parent.children) collect(obj, identity);
    parent.clear();
    if (!indices.length && !fine.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices.concat(fine));
    g.computeBoundingSphere();
    const model = mesh(parent, g, material, 0, 0, 0);
    model.castShadow = model.receiveShadow =
      material.isMeshLambertMaterial === true;
    parts.push({ model, coarse: indices.length });
  }
  function bake() {
    for (const site of sites) {
      const { root, layers } = site;
      const parts = (site.parts = []);
      for (const part of layers.keys()) root.remove(part);
      merge(root, site.finish, parts);
      for (const [part, material] of layers) {
        merge(part, material, parts);
        root.add(part);
      }
    }
    shapes.clear();
  }

  function move(dt, night) {
    const time = cycle() * 1800,
      p = me.root.position;
    for (const s of sites) {
      const dx = p.x - s.x,
        dz = p.z - s.z;
      const d2 = dx * dx + dz * dz;
      if (s.sound) valleySounds.visit(s.sound, Math.sqrt(d2), dt, s.x, s.z);
      const visibleFrom = valleyEditor.active ? valleyView.centre : p;
      s.root.visible =
        (!s.pier || s.pier.active) &&
        (!s.plot || s.plot.active) &&
        (visibleFrom.x - s.x) ** 2 + (visibleFrom.z - s.z) ** 2 <
          s.range * s.range;
      if (!s.root.visible) continue;
      // The flotilla travels independently from the river's centre.
      if (!s.roaming) {
        const far =
          s.root.position.distanceToSquared(camera.position) >
          (phoneGraphics || drawScale < 0.9 ? 12 : 17) ** 2;
        if (far !== s.far) {
          s.far = far;
          for (const { model, coarse } of s.parts) {
            model.castShadow = model.receiveShadow && !far;
            model.visible = !far || coarse > 0;
            model.geometry.setDrawRange(0, far ? coarse : Infinity);
          }
        }
      }
      if (!s.animate) continue;
      let nearest = d2;
      for (const g of guests.values()) {
        if (!g.state) continue;
        nearest = min(nearest, (g.state.x - s.x) ** 2 + (g.state.z - s.z) ** 2);
      }
      s.animate(time, Math.sqrt(nearest), night, dt);
    }
  }
  return { sites, site, solid, oval, post, cord, turn, patch, bake, move };
})();
