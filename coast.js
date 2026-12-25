// Hand-drawn headlands in the same coordinates as the valley editor. Each
// brush is a patch of soil, not a zone. Everything shares one water level.
const coast = (() => {
  // Overlapping lobes keep quiet coves and wider, sailable sounds between
  // the existing walks. A river runs through all three bridge crossings.
  const west = [
    // The village, the two approaches to its bridge and the lily pond
    [0, -19, 25, 22],
    [8, -11, 19, 17],
    [-20, -13, 10, 10],
    [0, 15, 19, 20],
    [-13, 12, 10, 9],
    [12, 22, 12, 15],
    [2, 0, 13, 16],
    // Windmill wood and the north headland
    [-3, -60, 18, 12],
    [-13, -56, 10, 9],
    [1, -93, 22, 20],
    [12, -84, 10, 12],
    // Observatory and orchard, beyond the first sound
    [-51, -22, 19, 28],
    [-37, -33, 16, 15],
    [-47, 5, 16, 23],
    [-54, 18, 13, 15],
    [-67, -53, 22, 17],
    [-77, -52, 11, 15],
    [-55, -60, 15, 20],
    [-40, -51, 12, 17],
    [-69, -35, 12, 12],
    // Theatre, high meadows and the western crossing
    [-96, -15, 17, 28],
    [-95, 13, 20, 20],
    [-80, 24, 12, 8],
    [-94, -43, 12, 13],
    [-89, 49, 11, 10],
    // Summer garden, the kite, winter lake and sauna
    [-53, 60, 21, 22],
    [-46, 72, 17, 13],
    [-40, 55, 14, 12],
    [-9, 56, 13, 12],
    [5, 58, 11, 10],
    [-3, 105, 24, 26],
    [13, 95, 10, 10],
    [-38, 95, 8, 7],
    [-28, -90, 7, 9],
  ];
  // Low shoals, a long harbour spit, fruit orchards and northern skerries.
  // Leave the original tower island and its approach to the west open.
  const east = [
    [42, 19, 12, 10],
    [50, 20, 8, 7],
    [39, 23, 9, 8],
    [33, -11, 5.8, 6.4],
    [34, -17, 4.4, 4.6],
    [54, -15, 7.8, 8.4],
    [60, -18, 6.2, 5.1],
    [50, -17, 4.7, 4.6],
    [75, 4, 14, 15],
    [87, 9, 11, 10],
    [81, -6, 9, 11],
    [80, -40, 17, 16],
    [68, -48, 10, 10],
    [92, -38, 11, 8],
    [49, -85, 14, 10],
    [35, -89, 8, 7],
    [72, -69, 5, 5],
    [44, 57, 15, 14],
    [52, 49, 11, 8],
    [34, 62, 7, 9],
    [76, 59, 9, 12],
    [84, 64, 7, 7],
    [48, 88, 10, 9],
    [101, 28, 5, 6],
    [109, -10, 5, 5],
  ];
  function sculpt(field, width, height, x0, z0, step) {
    const stride = width + 1;
    const fieldEdge = new Float32Array(field.length);
    // Evaluate a brush only inside its bounds, once at startup.
    function dab([x, z, rx, rz]) {
      const bleed = 11 / min(rx, rz) + 1;
      const l = max(0, Math.floor((x - rx * bleed - x0) / step)),
        r = min(width, Math.ceil((x + rx * bleed - x0) / step));
      for (
        let j = max(0, Math.floor((z - rz * bleed - z0) / step));
        j <= min(height, (z + rz * bleed - z0) / step);
        j++
      ) {
        const b = ((z0 + j * step - z) / rz) ** 2;
        for (let i = l; i <= r; i++) {
          const k = j * stride + i;
          const d =
            min(rx, rz) * (1 - Math.sqrt(((x0 + i * step - x) / rx) ** 2 + b));
          fieldEdge[k] = max(fieldEdge[k], d);
        }
      }
    }
    const result = field.slice();
    fieldEdge.fill(-10);
    for (const brush of west) dab(brush);
    for (let k = 0; k < field.length; k++) {
      const x = x0 + (k % stride) * step,
        z = z0 + Math.floor(k / stride) * step;
      if (x > 24) continue;
      const edge = fieldEdge[k] + rim(x, z);
      result[k] = min(field[k], max(-1.22, edge * 0.139));
    }
    fieldEdge.fill(-10);
    for (const brush of east) dab(brush);
    for (let k = 0; k < field.length; k++) {
      if (fieldEdge[k] <= -10) continue;
      const x = x0 + (k % stride) * step,
        z = z0 + Math.floor(k / stride) * step;
      result[k] = max(result[k], min(1.34, 0.138 * (fieldEdge[k] + rim(x, z))));
    }
    // Broad, nearly flat uplands leave space for the largest footprints,
    // and for hand-made terraces without a steep edge facing the sea.
    for (const [x, z, r, h] of [
      [-32, -32, 9, 0.88],
      [-76, -58, 7, 0.82],
      [-97, -34, 5, 0.64],
      [-2, -58, 6, 0.68],
      [4, -91, 6, 0.82],
      [-51, 57, 6, 1],
      [42, 20, 5, 0.62],
      [79, 4, 8, 0.74],
      [81, -40, 8, 1],
      [43, 56, 6, 0.8],
      [48, -86, 5, 0.61],
    ]) {
      const pad = (r + 16) / step;
      const a = (x - x0) / step,
        b = (z - z0) / step;
      for (let j = b - pad; j <= b + pad; j++)
        for (let i = a - pad; i <= a + pad; i++) {
          const k = j * stride + i;
          const d = hypot(i - a, j - b) * step;
          const rise = 0.139 * max(0, d - r);
          result[k] = clamp(result[k], h - rise, h + rise);
        }
    }
    // Preserve the ice sheet and the sauna's level floor up to the rim.
    for (let j = 0; j <= height; j++) {
      const z = z0 + j * step;
      if (z < 76) continue;
      for (let i = 0; i <= width; i++) {
        const x = x0 + i * step;
        if (abs(x) > 32) continue;
        const apron = max(
          icePond.y - 0.139 * (hypot(x - icePond.x, z - icePond.z) - 11.8),
          saunaSite.y - 0.139 * (hypot(x - saunaSite.x, z - saunaSite.z) - 5.8),
        );
        const k = j * stride + i;
        result[k] = max(result[k], min(field[k], apron));
      }
    }
    return result;
  }
  function rim(x, z) {
    return (
      0.85 * sin(x * 0.53 + z * 0.17) +
      0.62 * cos(z * 0.65 - x * 0.24) +
      0.34 * sin(x * 1.14 - z * 0.83) +
      0.18 * cos(z * 1.43 + x * 0.88)
    );
  }
  // Old saves name places using the original square grid. Keep the land
  // (or open water) they stood on, blending the edges into the new coast.
  // Two slope envelopes let even a little raised garden keep its footing.
  function preserve(heights, original, sites, stride, x0, z0, step, grade) {
    if (!sites.length) return;
    const lo = new Float32Array(original.length).fill(-20);
    const hi = new Float32Array(original.length).fill(20);
    for (const code of sites) {
      const x = (code & 255) - 128,
        z = ((code >> 8) & 255) - 128;
      const r = code >> 16;
      const a = (x - x0) / step,
        b = (z - z0) / step,
        d = r / step;
      for (let j = b - d; j <= b + d; j++)
        for (let i = a - d; i <= a + d; i++) {
          if ((j - b) ** 2 + (i - a) ** 2 > d * d) continue;
          const k = j * stride + i;
          lo[k] = hi[k] = original[k];
        }
    }
    // Use the editor's exact diagonal constraint too, or grading a later
    // stroke shaves a little off the corners of old foundations.
    const bottom = heights.length / stride - 2;
    grade(lo, true, 1, stride - 2, 1, bottom);
    grade(hi, false, 1, stride - 2, 1, bottom);
    for (let i = 0; i < heights.length; i++)
      heights[i] = clamp(heights[i], lo[i], hi[i]);
  }
  // A jetty is ordinary scenery with a walkable surface. The launch,
  // feet and chart all use the same local axes as the planks.
  const piers = [
    ["Bluebell Harbour", 42, 8, 0],
    ["Home landing", 24, -22, -1],
    ["Pine landing", 55, -6, 2],
    ["Apple landing", 76, 20, 2],
    ["Sunflower landing", 44, 43, 0],
  ].map(([name, x, z, turn]) => {
    const yaw = (turn * Math.PI) / 2,
      u = Math.round(Math.cos(yaw)),
      v = Math.round(Math.sin(yaw));
    const point = (side, along) => ({
      x: x + side * u + along * v,
      z: z - side * v + along * u,
    });
    return {
      name,
      x,
      z,
      yaw,
      active: true,
      boat: point(2.42, -1.7),
      point,
      covers(a, b, margin) {
        return (
          abs((a - x) * u - (b - z) * v) <= 1.53 + margin &&
          abs((a - x) * v + (b - z) * u) <= 3.78 + margin
        );
      },
    };
  });
  function pier(x, z, margin = 0) {
    for (const p of piers)
      if (
        p.active &&
        abs(p.x - x) < 4 + margin &&
        abs(p.z - z) < 4 + margin &&
        p.covers(x, z, margin)
      )
        return p;
  }
  function protect(sites) {
    for (const p of piers)
      p.active = !sites.some((code) =>
        p.covers(
          (code & 255) - 128,
          ((code >> 8) & 255) - 128,
          (code >> 16) + 1.5,
        ),
      );
  }
  return { sculpt, preserve, piers, pier, protect };
})();
