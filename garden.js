const nearby = [];
// Keep nearby instances together so the frustum can discard whole groves.
for (let [geo, all] of batches) {
  const material = geo.finish || geo.spray || new T.MeshLambertMaterial();
  const chunks = new Map();
  for (const entry of all) {
    const m = entry[0].elements;
    const size =
      geo.blades || geo === rock ? (beyond(m[12], m[14]) ? 12 : 8) : 22;
    // The few detailed mushrooms are scattered across the entire map.
    // Cull the distant rings together just like the surrounding flowers.
    const key =
      !geo.distant && geo !== mushroom && all.length < 500
        ? "one"
        : size +
          ":" +
          Math.floor(m[12] / size) +
          "," +
          Math.floor(m[14] / size);
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(entry);
  }
  for (const items of chunks.values()) {
    const obj = new T.InstancedMesh(geo, material, items.length);
    items.forEach(([mat, c], i) => {
      obj.setMatrixAt(i, mat);
      obj.setColorAt(i, c);
    });
    obj.castShadow = !geo.spray && geo !== rock && geo !== stone;
    obj.receiveShadow = true;
    if (geo.distant || geo === mushroom) {
      obj.computeBoundingSphere();
      obj.full = geo;
      nearby.push(obj);
    }
    scene.add(obj);
  }
}
batches.clear();

function cullMeadow(eye) {
  for (const item of nearby) {
    const bounds = item.boundingSphere;
    const d = bounds.center.distanceTo(eye);
    const range =
      item.full.blades || item.full === mushroom
        ? 34
        : item.full === stone
          ? 57
          : 116;
    item.visible = d < bounds.radius + range;
    if (!item.visible || !item.full.distant) continue;
    item.geometry =
      d < (item.full.lodRange || (item.full.blades ? 11 : 21))
        ? item.full
        : item.full.distant;
  }
}

seed = 1879066967;
