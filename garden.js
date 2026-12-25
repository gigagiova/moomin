story.bake();
// Cut back the undergrowth at the actual footprints, leaving the seeded
// planting sequence (and every other stretch of meadow) undisturbed.
{
  const clearings = [
    [-5.66, 5.86, 1.53],
    [-5.01, 7.98, 0.77],
    [-4.65, 7.02, 0.71],
    [1.75, -9.48, 0.89],
    [2.57, -10.0, 0.62],
    [5.09, -14.45, 0.49],
    [6.2, -14.9, 1.18],
    [-52.1, -18.7, 2.45],
    [-91.5, 11.45, 2.3],
    [-53.4, 54.2, 1.34],
  ];
  function clear(x, z) {
    if (ground(x, z) < 0.055) return true;
    if (saunaSite.covers(x, z, 0.82)) return true;
    if (icePond.covers(x, z, 1.7)) return true;
    if (bankDistance(x, z) < 0.13) return true;
    if (x > 1.3 && x < 4.8 && abs(z - 13.72) < 0.61) return true;
    for (const [u, v, r] of clearings)
      if ((u - x) ** 2 + (v - z) ** 2 < r * r) return true;
    return false;
  }
  for (const geo of new Set([
    grass,
    foliagePlant,
    ...palette,
    sunHead,
    mushroom,
  ])) {
    const plants = batches.get(geo);
    if (plants)
      batches.set(
        geo,
        plants.filter(([m]) => !clear(m.elements[12], m.elements[14])),
      );
  }
  for (let i = blossoms.length - 1; i >= 0; i--)
    if (clear(blossoms[i].x, blossoms[i].z)) blossoms.splice(i, 1);
}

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
  for (const items of chunks.values()) gardenBatch(geo, material, items);
}
function gardenBatch(geo, material, items) {
  const obj = new T.InstancedMesh(geo, material, items.length);
  const rooted =
    geo.blades || geo === mushroom || geo === rock || geo === stone;
  items.forEach(([mat, c, owner], i) => {
    obj.setMatrixAt(i, mat);
    obj.setColorAt(i, c);
    if (owner?.shrub) meadowRoots.attach(owner, obj, i);
    else if (owner) nativeGrove.bind(owner, obj, i);
  });
  obj.castShadow = !geo.spray && geo !== rock && geo !== stone;
  obj.receiveShadow = true;
  if (geo.distant || geo === mushroom || geo.cullRange) {
    obj.computeBoundingSphere();
    obj.full = geo;
    nearby.push(obj);
  }
  if (rooted) meadowRoots.bind(obj, geo);
  scene.add(obj);
  return obj;
}
batches.clear();
meadowRoots.rootObstacles();

// These are whole patches, so most footsteps do not change their detail.
const lastMeadowEye = vec(0, 1000, 0);
function cullMeadow(eye) {
  if (eye.distanceToSquared(lastMeadowEye) < 0.04) return;
  lastMeadowEye.copy(eye);
  for (const item of nearby) {
    const bounds = item.boundingSphere;
    const d = bounds.center.distanceTo(eye);
    const range =
      item.full.cullRange ??
      (item.full.blades || item.full === mushroom
        ? phoneGraphics
          ? 24
          : 34
        : item.full === stone
          ? 57
          : 116);
    item.visible = d < bounds.radius + range;
    if (!item.visible || !item.full.distant) continue;
    // Keep silhouettes in the mist without paying for every leaf and
    // ring of bark. Use the closest edge of the batch to hide LOD changes.
    if (item.full.horizon && d > bounds.radius + (phoneGraphics ? 34 : 49)) {
      item.geometry = item.full.horizon;
      continue;
    }
    item.geometry =
      d <
      (phoneGraphics ? 0.77 : 1) *
        (item.full.lodRange || (item.full.blades ? 11 : 21))
        ? item.full
        : item.full.distant;
  }
}

seed = 1879066967;
