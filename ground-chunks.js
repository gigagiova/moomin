// One set of graded vertices for physics, painting and drawing. Re-index
// 16-square chunks in 4x4 batches so the shore doesn't cost a call per tile.
function groundChunks(geometry, material, x0, z0) {
  const { size } = worldPlan,
    n = size * 2,
    stride = geometry.parameters.widthSegments + 1;
  const pos = geometry.attributes.position;
  const pages = new Map(),
    chunks = new Map(),
    dirty = new Set();
  const at = (x, z) => 2 * (x - x0 + (z - z0) * stride);
  // Fine and distant tiles share *all* boundary vertices. The far mesh
  // connects each 2m square to a centre vertex, adding the extra edge
  // samples only on its outer perimeter. No stitching mesh or crack.
  const fine = [],
    coarse = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * stride + i;
      fine.push(k, k + stride, k + 1, k + stride, k + stride + 1, k + 1);
      if (i % 4 || j % 4) continue;
      const mid = k + 2 + 2 * stride;
      function edge(start, step, border) {
        for (let d = 0, s = border ? 1 : 4; d < 4; d += s)
          coarse.push(mid, start + d * step, start + (d + s) * step);
      }
      edge(k, stride, i === 0);
      edge(k + 4 * stride, 1, j === n - 4);
      edge(k + 4 * stride + 4, -stride, i === n - 4);
      edge(k + 4, -1, j === 0);
    }
  // The authored index was only needed for the initial vertex normals.
  geometry.setIndex(null);
  function aboveWater(c) {
    for (let j = 0; j <= n; j++) {
      const end = c.start + j * stride + n;
      for (let i = end - n; i <= end; i++) if (pos.getY(i) > -0.14) return true;
    }
    return false;
  }
  for (let z = z0; z < -z0; z += size)
    for (let x = x0; x < -x0; x += size) {
      const id = worldPlan.chunk(x, z);
      const key = worldPlan.chunk(x / 4, z / 4);
      let page = pages.get(key);
      if (!page) {
        page = { tiles: [], bounds: new T.Box3() };
        pages.set(key, page);
      }
      const c = { x, z, start: at(x, z), page, near: false };
      c.land = aboveWater(c);
      chunks.set(id, c);
      page.tiles.push(c);
      page.bounds.expandByPoint(vec(x, -18, z));
      page.bounds.expandByPoint(vec(x + size, 10, z + size));
      dirty.add(page);
    }
  function flush() {
    for (const page of dirty) {
      const { tiles } = page;
      if (!page.obj && tiles.every((t) => !t.land)) continue;
      if (!page.obj) {
        const geo = new T.BufferGeometry();
        for (const [name, attr] of Object.entries(geometry.attributes))
          geo.setAttribute(name, attr);
        geo.boundingSphere = page.bounds.getBoundingSphere(new T.Sphere());
        page.obj = mesh(scene, geo, material, 0, 0, 0);
        page.obj.name = "Valley ground";
        page.obj.castShadow = false;
        geo.setIndex(
          new T.BufferAttribute(
            new Uint32Array(tiles.length * fine.length),
            1,
          ).setUsage(T.DynamicDrawUsage),
        );
      }
      const geo = page.obj.geometry,
        index = geo.index;
      let count = 0;
      for (const tile of tiles)
        if (tile.land) {
          const shape = tile.near ? fine : coarse;
          for (let i = 0; i < shape.length; i++)
            index.array[count++] = tile.start + shape[i];
        }
      page.obj.visible = count > 0;
      geo.setDrawRange(0, count);
      index.clearUpdateRanges();
      if (count) index.addUpdateRange(0, count);
      index.needsUpdate = true;
    }
    dirty.clear();
  }
  let last;
  function focus(x, z) {
    const id = worldPlan.chunk(x, z);
    if (last === id) return;
    last = id;
    const cx = Math.floor(x / size) * size,
      cz = Math.floor(z / size) * size;
    for (const c of chunks.values()) {
      const near = abs(c.x - cx) <= size * 2 && abs(c.z - cz) <= size * 2;
      if (near !== c.near) {
        c.near = near;
        if (c.land) dirty.add(c.page);
      }
    }
    flush();
  }
  function update(rows) {
    const touched = new Set();
    for (const { x, end, z } of rows) {
      for (
        let i = Math.floor((x - 0.5) / size);
        i <= Math.floor(end / size);
        i++
      ) {
        touched.add(i + "," + Math.floor(z / size));
        if (z % size === 0) touched.add(i + "," + (z / size - 1));
      }
    }
    for (const id of touched) {
      const c = chunks.get(id);
      if (!c) continue;
      const land = aboveWater(c);
      if (land !== c.land) {
        c.land = land;
        dirty.add(c.page);
      }
    }
    flush();
  }
  focus(0, 0);
  return { focus, update };
}
