// Bake each landing into the same distance-culled layers as the story props.
// The moored skiffs share the player's hull, oars and fabrics.
{
  const { oval, post, turn, solid, patch, cord } = story;
  const sea = 0x217173,
    brass = 0xffb83b,
    cream = 0xffe6ae,
    red = 0xe34c41,
    ink = 0x244662;
  const plank = roundedBoard(3.08, 0.14, 0.417, 0.036);
  const peg = roundedBoard(0.18, 0.22, 7.42, 0.032);
  const ring = new T.TorusGeometry(0.278, 0.075, 10, 40);
  const band = new T.TorusGeometry(0.278, 0.078, 10, 6, 0.47);
  for (const [index, pier] of coast.piers.entries()) {
    const { x, z, yaw, name, boat } = pier;
    const site = story.site(name, x, z, 52);
    site.pier = pier;
    const { root, layer, respond } = site;
    root.position.y = 0.34;
    root.rotation.y = yaw;
    const light = layer(root, true);
    const accent = [red, sea, 0x679adb, 0xea7347, 0x996c98][index];
    for (let i = 0; i < 18; i++) {
      const v = 0.42 * (i - 8.5);
      const tone = [0xc37d48, 0xe39c57, 0xd78c4a, 0xe6a765, 0xd6985b][i % 5];
      solid(root, plank, tone, 0.017 * sin(i * 4), -0.07, v).rotation.y =
        0.003 * sin(i * 13);
      for (const s of [-1, 1])
        oval(root, 0x935032, 1.08 * s, 0, v, 0.028, 0.007, 0.028, 8, 4);
    }
    for (const s of [-1, 1]) {
      solid(root, peg, 0x7d4227, 1.12 * s, -0.234, 0);
      for (let j = 0; j <= 3; j++) {
        const u = s * 1.41,
          v = (j - 1.5) * 2.34;
        const h = j === 0 ? 0.73 : 0.51;
        post(root, 0x885032, u, (h - 1.62) / 2, v, 0.153, h + 1.62, 0.135, 14);
        post(root, sea, u, h - 0.058, v, 0.15, 0.13, 0.15);
        oval(root, brass, u, h + 0.012, v, 0.16, 0.052, 0.16);
        for (let i = 0; i < 3; i++) {
          post(
            root,
            i === 1 ? 0xcf8741 : cream,
            u,
            h - 0.19 - i * 0.035,
            v,
            0.154,
            0.038,
            0.154,
          );
        }
        if (j === 0) {
          // Enamel lantern with a fluted cap and warm frosted panes.
          post(root, ink, u, h + 0.096, v, 0.189, 0.065, 0.185);
          oval(light, 0xffefa8, u, h + 0.303, v, 0.163, 0.222, 0.163);
          for (let k = 0; k < 4; k++) {
            const a = (k * PI) / 2 + PI / 4;
            post(
              root,
              ink,
              u + 0.158 * sin(a),
              h + 0.29,
              v + 0.158 * cos(a),
              0.018,
              0.37,
            );
          }
          turn(root, accent, u, h + 0.467, v, [
            [0, 0],
            [0.22, 0],
            [0.23, 0.04],
            [0.18, 0.068],
            [0.123, 0.176],
            [0.06, 0.207],
            [0, 0.21],
          ]);
          oval(root, brass, u, h + 0.7, v, 0.065, 0.05, 0.065);
        }
        if (j === 3 || (j === 0 && s === 1)) continue;
        const sag = (t) => [
          u,
          h - 0.23 - 0.18 * sin(PI * t) - (j === 0 ? 0.22 * t : 0),
          v + t * 2.34,
        ];
        cord(root, cream, 0.027, [0, 0.25, 0.5, 0.75, 1].map(sag), 12);
        for (let i = 1; i <= 5; i++) {
          const [a, b, c] = sag(i / 6);
          patch(
            root,
            [cream, accent, brass, sea, cream][i - 1],
            4,
            2,
            (t, f) => [
              a + 0.044 * sin(t * PI) + 0.028 * f,
              b - 0.25 * f,
              c + 0.31 * (t - 0.5) * (1 - 0.96 * f),
            ],
          );
        }
      }
    }
    const buoy = group(root);
    buoy.position.set(-1.25, 0.408, -2.5);
    buoy.rotation.set(-0.04, 1.18, 0.02);
    solid(buoy, ring, 0xfff0ce);
    for (let i = 0; i < 4; i++)
      solid(buoy, band, red).rotation.z = (i * PI) / 2 + 0.5;
    // Inlaid compass rose, north pointing down the pier.
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4,
        len = i % 2 ? 0.32 : 0.54;
      for (const s of [-1, 1])
        patch(root, s > 0 ? cream : sea, 1, 1, (t, f) => {
          const u = (1 - f) * t * s * 0.091;
          return [
            cos(a) * u + sin(a) * len * f,
            0.006,
            -2.26 + sin(a) * u - cos(a) * len * f,
          ];
        });
    }
    oval(root, brass, 0, 0.012, -2.26, 0.092, 0.03, 0.092);
    const flag = layer(root);
    flag.position.set(-1.41, 2.42, -1.17);
    post(root, sea, -1.41, 1.32, -1.17, 0.042, 2.5, 0.034);
    oval(root, brass, -1.41, 2.59, -1.17, 0.083, 0.086, 0.083);
    for (const [col, lo, hi] of [
      [cream, 0, 0.14],
      [accent, 0.14, 1],
    ]) {
      patch(flag, col, 11, 4, (a, b) => {
        const t = lo + (hi - lo) * a;
        return [
          -t * (1.12 - 0.29 * sin(PI * b)),
          b * 0.51 - 0.51 + 0.095 * sin(t * 5),
          0.115 * sin(8 * t + b),
        ];
      });
    }
    let moored;
    respond((t, d) => {
      flag.rotation.y = 0.54 + 0.14 * sin(2 * t + x);
      if (!moored) {
        moored = makeKeepsake("boat");
        moored.root.rotation.y = 0.06;
        root.add(moored.root);
      }
      let taken = life.mode === "row" && d < 8;
      if (!taken && d < 8)
        for (const { state } of guests.values())
          if (
            state?.h?.mode === "row" &&
            hypot(state.x - boat.x, state.z - boat.z) < 5
          )
            taken = true;
      moored.root.visible =
        !taken &&
        d < 26 &&
        ground(boat.x, boat.z) < -0.045 &&
        !voxels.stack(boat.x, boat.z);
      if (moored.root.visible) {
        moored.root.position.set(2.42, -0.266 + 0.017 * sin(2.3 * t), -1.7);
        moored.move(t, 0);
      }
    });
  }
}

// Draw a fresh chart only on request. Sample the edited surface, including
// canals and filled-in beaches. No extra scene, camera or per-frame texture.
function drawIslandChart(canvas, destination) {
  canvas.width = canvas.height = 672;
  const c = canvas.getContext("2d");
  const paper = c.createImageData(672, 672);
  for (let j = 0, k = 0; j < 672; j++) {
    const z = (j - 336) / 2;
    for (let i = 0; i < 672; i++, k += 4) {
      const x = (i - 336) / 2;
      const y = ground(x, z);
      const rim = x * x + z * z >= valleyRadius ** 2;
      const col = rim
        ? 0x77c0c6
        : y < -0.78
          ? 0x58b2c2
          : y < -0.46
            ? 0x69c4cb
            : y < -0.2
              ? 0x7ad4d1
              : y < -0.055
                ? 0x9fe5d6
                : y <= 0
                  ? 0xfffce0
                  : y < 0.11
                    ? 0xf9d795
                    : y < 0.38
                      ? 0xc0db78
                      : y < 0.97
                        ? 0x90c975
                        : 0x68ad77;
      const grain = ((((i + j * 677) * 1753) ^ (i * 13)) & 7) - 3;
      paper.data[k] = (col >> 16) + grain;
      paper.data[k + 1] = ((col >> 8) & 255) + grain;
      paper.data[k + 2] = (col & 255) + grain;
      paper.data[k + 3] = 255;
    }
  }
  c.putImageData(paper, 0, 0);
  c.translate(336, 336);
  c.scale(2, 2);
  c.lineCap = c.lineJoin = "round";
  function circle(x, z, r, color, width = 0) {
    c.beginPath();
    c.arc(x, z, r, 0, tau);
    if (width) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  const ink = "#275455",
    cream = "#fff7d6";
  c.setLineDash([2, 4]);
  circle(0, 0, valleyRadius, "#ecfff7b0", 0.9);
  c.setLineDash([]);
  for (let z = -154; z < 156; z += 11)
    for (let x = -153 + ((z * 13) % 27); x < 155; x += 28) {
      if (ground(x, z) > -0.69) continue;
      c.strokeStyle = "#e0fff558";
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(x - 3, z);
      for (let i = 0; i < 2; i++)
        c.quadraticCurveTo(x - 1.5 + 3 * i, z + 1.6, x + 3 * i, z);
      c.stroke();
    }
  // Show the same winding paths on the chart. Stop the ink at canals.
  for (const trail of atlas.trails) {
    c.beginPath();
    let down = false;
    atlas.trace(trail, false, 0.8, (x, z) => {
      if (ground(x, z) < 0.085) {
        down = false;
        return;
      }
      if (down) c.lineTo(x, z);
      else c.moveTo(x, z);
      down = true;
    });
    c.strokeStyle = "#f5da99";
    c.lineWidth = 1.44;
    c.stroke();
  }
  // Tiny stands of trees, the three wooden bridges and the skating pond.
  for (const tree of obstacles)
    if (tree.treeId && tree[2] > 0.73) {
      circle(tree[0], tree[1], 1.53, "#317963a8");
      circle(tree[0] - 0.35, tree[1] - 0.65, 1.04, "#76af69");
    }
  circle(icePond.x, icePond.z, 8, "#bbe9f0");
  for (const dx of bridgeOffsets) {
    c.beginPath();
    c.moveTo(dx + bridgeX(-7), -7);
    c.lineTo(dx + bridgeX(7), 7);
    c.lineWidth = 2.7;
    c.strokeStyle = "#b37447";
    c.stroke();
    c.lineWidth = 1.6;
    c.strokeStyle = "#ffe1a3";
    c.stroke();
  }
  // Miniatures keep the tiny islands readable between labels.
  function badge(x, z, draw) {
    c.save();
    c.translate(x, z);
    circle(0, 0, 6.6, ink);
    circle(0, 0, 5.6, cream);
    draw();
    c.restore();
  }
  for (const [x, z] of [...millSites, atlas.lots.mill]) {
    if (x === atlas.lots.mill[0] && !atlas.lots.mill.active) continue;
    badge(x, z, () => {
      c.rotate(0.68);
      for (let i = 0; i < 4; i++) {
        c.rotate(PI / 2);
        c.fillStyle = "#c84b35";
        c.fillRect(1, -0.77, 3.54, 1.8);
      }
      circle(0, 0, 1.32, ink);
    });
  }
  const { honey, press, basket, tent } = atlas.lots;
  if (honey.active)
    badge(honey[0], honey[1], () => {
      for (let i = 0; i < 8; i++) {
        c.rotate(PI / 4);
        circle(0, 3.1, 1.53, "#efa322");
      }
      circle(0, 0, 2.4, "#804830");
    });
  if (press.active)
    badge(press[0], press[1], () => {
      for (const x of [-1.23, 1.23]) circle(x, 0.6, 2.83, "#d74646");
      circle(1.09, -2.5, 1.55, ink);
    });
  if (basket.active)
    badge(basket[0], basket[1], () => {
      circle(0, -1.28, 3.52, "#db5648");
      circle(-1.3, -2.45, 0.78, cream);
      c.fillStyle = ink;
      c.fillRect(-1.49, 2.31, 2.98, 2.12);
    });
  if (tent.active)
    badge(tent[0], tent[1], () => {
      c.beginPath();
      c.moveTo(0, -4.7);
      c.lineTo(-3.2, 0);
      c.lineTo(0, 4.7);
      c.lineTo(3.2, 0);
      c.fillStyle = "#389396";
      c.fill();
    });
  c.font = "900 10px Nunito, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = ink;
  c.fillText("N", 115, -126);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(115, -106);
    c.rotate((i * PI) / 2);
    for (const s of [-1, 1]) {
      c.fillStyle = s === 1 ? cream : i === 0 ? "#dc5355" : ink;
      c.beginPath();
      c.moveTo(0, -12);
      c.lineTo(s * 3, 0);
      c.lineTo(0, 3);
      c.fill();
    }
    c.restore();
  }
  for (const p of coast.piers)
    if (p.active) {
      circle(p.x, p.z, 4.7, ink);
      circle(p.x, p.z, 3.8, cream);
      circle(p.x, p.z, 2.5, "#f1a22f");
      circle(p.x, p.z, 1.25, ink);
    }
  function label({ x, z }, name, dx, dz, illustrated = false) {
    const w = c.measureText(name).width + 11;
    const u = clamp(x + dx, -164 + w / 2, 164 - w / 2),
      v = clamp(z + dz, -152, 152);
    c.lineWidth = 1.4;
    c.strokeStyle = ink;
    c.beginPath();
    const start = illustrated ? 6.4 / hypot(u - x, v - z) : 0;
    c.moveTo(x + (u - x) * start, z + (v - z) * start);
    c.lineTo(u, v);
    c.stroke();
    if (!illustrated) {
      circle(x, z, 3.1, ink);
      circle(x, z, 2.1, cream);
    }
    c.beginPath();
    c.roundRect(u - w / 2, v - 7.5, w, 15, 7.5);
    c.fillStyle = cream;
    c.fill();
    c.stroke();
    c.fillStyle = ink;
    c.fillText(name, u, v + 0.6);
  }
  label(valleyPlots.get("house"), "Home", -19, -13);
  label(valleyPlots.get("lighthouse"), "Lighthouse", 23, -13);
  label(saunaSite, "Sauna", 29, -6);
  label({ x: -52, z: -19 }, "Observatory", -45, -23);
  label({ x: -53, z: 54 }, "Herbarium", -18, 26);
  if (basket.active)
    label({ x: basket[0], z: basket[1] }, "Pine pass", 30, 18, true);
  if (press.active)
    label({ x: press[0], z: press[1] }, "Orchard", 30, 13, true);
  if (honey.active)
    label({ x: honey[0], z: honey[1] }, "Honey fields", 32, 26, true);
  if (coast.piers[0].active) label(coast.piers[0], "Harbour", -38, 21);
  for (const { state: g } of guests.values()) {
    if (!g || g.h?.room) continue;
    circle(g.x, g.z, 5.6, cream);
    circle(g.x, g.z, 4.25, "#754ea0");
  }
  if (destination) {
    c.save();
    c.translate(destination.x, destination.z);
    circle(0, 0, 13, ink);
    circle(0, 0, 11.8, cream);
    c.beginPath();
    c.moveTo(0, 7);
    c.bezierCurveTo(-17, -5, -5, -12, 0, -5);
    c.bezierCurveTo(5, -12, 17, -5, 0, 7);
    c.fillStyle = "#d64757";
    c.fill();
    c.restore();
  }
  const { x, z } = me.root.position;
  c.translate(x, z);
  c.rotate(-yaw);
  circle(0, 0, 11, "#ef535441");
  c.beginPath();
  c.moveTo(0, -10);
  c.lineTo(6.7, 6);
  c.lineTo(0, 3.4);
  c.lineTo(-6.7, 6);
  c.closePath();
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.stroke();
  c.strokeStyle = cream;
  c.lineWidth = 2.7;
  c.stroke();
  c.fillStyle = "#e74462";
  c.fill();
}
