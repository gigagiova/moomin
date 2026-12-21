// The valley sun loops in minutes. The holiday follows the device calendar,
// independently of the walk clock, party host, or saved furniture plan.
const christmas = (() => {
  function inSeason(date) {
    const m = date.getMonth(),
      d = date.getDate();
    return (m === 11 && d >= 15) || (m === 0 && d <= 5);
  }
  let outdoors = null,
    last = -Infinity,
    next = -Infinity;
  function refresh(now = Date.now()) {
    if (now >= last && now < next) return false;
    const date = new Date(now);
    last = now;
    // Also notice time zone changes and resumes after the phone sleeps.
    next = min(
      now + 60000,
      new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + 1,
      ).getTime(),
    );
    if (inSeason(date) === !!outdoors) return false;
    if (outdoors) {
      outdoors.dispose();
      outdoors = null;
    } else outdoors = decorateValley();
    return true;
  }
  function light(night) {
    if (outdoors) outdoors.light(night);
  }

  // One palette and one set of moulds for the outdoor and indoor ornaments.
  function trim(kit, halos) {
    const { at, unit, add, rod, ring, curve, box, lamp } = kit;
    // Leave the full rounded silhouette for the larger shapes. A bead or a
    // fairy light is only a few pixels wide, even near the camera.
    function oval(c, x, y, z, w, h, d) {
      if (max(w, h, d) > 0.068) return kit.oval(c, x, y, z, w, h, d);
      add(
        unit("bead", () => new T.SphereGeometry(1, 6, 4)),
        c,
        x,
        y,
        z,
        w,
        h,
        d,
      );
    }
    const spruce = 0x23604e,
      firGreen = 0x308065,
      sage = 0x68a17a,
      dark = 0x183f39,
      velvet = 0xbc3040,
      red = 0xe34c49,
      honey = 0xe69d39,
      gold = 0xffce65,
      cream = 0xffefd1;
    const sides = [-1, 1];
    function bulb(x, y, z, r = 0.035) {
      oval(lamp, x, y, z, r, r * 1.1, r);
      if (halos) halos.push(...vec(x, y, z).applyMatrix4(kit.frame).toArray());
    }
    function bauble(x, y, z, r, c) {
      oval(c, x, y, z, r, r * 1.04, r);
      oval(
        cream,
        x - r * 0.34,
        y + r * 0.48,
        z + r * 0.78,
        r * 0.2,
        r * 0.18,
        r * 0.16,
      );
      oval(honey, x, y + r, z, r * 0.32, r * 0.22, r * 0.32);
    }
    // A rounded, bevelled biscuit star with a smaller luminous centre.
    function star(x, y, z, r) {
      const g = unit("star", () => {
        const shape = new T.Shape();
        for (let i = 0; i < 10; i++) {
          const a = (i * PI) / 5,
            k = i % 2 ? 0.46 : 0.9;
          shape[i ? "lineTo" : "moveTo"](sin(a) * k, cos(a) * k);
        }
        shape.closePath();
        return new T.ExtrudeGeometry(shape, {
          depth: 0.23,
          bevelSegments: 3,
          bevelSize: 0.093,
          bevelThickness: 0.11,
        }).translate(0, 0, -0.115);
      });
      add(g, honey, x, y, z, r, r, r);
      add(g, lamp, x, y, z + r * 0.1, r * 0.8, r * 0.8, r);
    }
    function bow(x, y, z, s = 1, yaw = 0) {
      at(
        x,
        y,
        z,
        () => {
          for (const sign of sides) {
            at(
              sign * 0.126,
              0.037,
              0,
              () => {
                oval(velvet, 0, 0, 0, 0.146, 0.1, 0.065);
                oval(red, 0.012 * sign, 0.016, 0.02, 0.132, 0.086, 0.061);
                oval(
                  0xa32a37,
                  -0.014 * sign,
                  -0.023,
                  0.074,
                  0.08,
                  0.026,
                  0.014,
                );
              },
              0,
              0,
              0.31 * sign,
            );
            at(
              0.078 * sign,
              -0.112,
              -0.004,
              () => {
                box(velvet, 0, 0, 0, 0.102, 0.289, 0.047, 0.021);
                box(red, 0, 0, 0.021, 0.082, 0.269, 0.02, 0.01);
              },
              0,
              0,
              sign * 0.46,
            );
          }
          oval(red, 0, 0, 0.068, 0.078, 0.082, 0.064);
          oval(gold, 0, 0, 0.124, 0.045, 0.045, 0.027);
        },
        yaw,
        0,
        0,
        s,
      );
    }
    function wreath(x, y, z, s) {
      at(
        x,
        y,
        z,
        () => {
          ring(dark, 0, 0, 0, 0.34, 0.089);
          for (let i = 0; i < 24; i++) {
            const a = (tau * i) / 24;
            at(
              0.34 * sin(a),
              0.34 * cos(a),
              0,
              () => {
                at(
                  0.017,
                  0.041,
                  0.039,
                  () =>
                    oval(
                      i % 2 ? spruce : firGreen,
                      0,
                      0,
                      0,
                      0.103,
                      0.071,
                      0.074,
                    ),
                  0,
                  0,
                  0.47,
                );
                at(
                  -0.012,
                  -0.048,
                  0.052,
                  () =>
                    oval(i % 3 ? sage : firGreen, 0, 0, 0, 0.101, 0.054, 0.058),
                  0,
                  0,
                  -0.47,
                );
                if (i % 4 === 0) {
                  oval(velvet, -0.033, 0.02, 0.111, 0.044, 0.044, 0.044);
                  oval(red, 0.025, -0.022, 0.123, 0.039, 0.039, 0.039);
                  oval(red, 0.043, 0.041, 0.101, 0.033, 0.033, 0.033);
                } else if (i % 2 === 0) bulb(0, 0, 0.106, 0.031);
              },
              0,
              0,
              -a,
            );
          }
          bow(0, -0.315, 0.138, 1.3);
        },
        0,
        0,
        0,
        s,
      );
    }
    function parcel(x, y, z, w, c, ribbon, rotation) {
      at(
        x,
        y,
        z,
        () => {
          box(c, 0, 0.37, 0, 1, 0.74, 0.9, 0.09);
          box(c, 0, 0.718, 0, 1.036, 0.19, 0.934, 0.069);
          box(ribbon, 0, 0.406, 0, 0.154, 0.83, 0.956, 0.032);
          box(ribbon, 0, 0.406, 0, 1.06, 0.827, 0.154, 0.028);
          for (const sign of sides)
            at(
              0.118 * sign,
              0.894,
              0,
              () => ring(ribbon, 0, 0, 0, 0.1, 0.033, false, 1.37, 0.7),
              0,
              0,
              sign * 0.54,
            );
        },
        rotation,
        0,
        0,
        w,
      );
    }
    // A turned profile with soft, drooping scallops around each skirt.
    function fir(presents = true) {
      rod(0x9e503d, [0, 0.008, 0], [0, 0.369, 0], 0.168, 0.242, 16);
      ring(honey, 0, 0.321, 0, 0.23, 0.033, true);
      rod(0x7d4630, [0, 0.341, 0], [0, 0.701, 0], 0.086);
      const skirt = unit("fir skirt", () => {
        const points = [
          [0, 0.04],
          [0.6, 0.01],
          [0.89, -0.035],
          [0.98, 0],
          [1, 0.09],
          [0.95, 0.2],
          [0.76, 0.39],
          [0.57, 0.69],
          [0.37, 1.08],
          [0.2, 1.42],
          [0.1, 1.54],
          [0, 1.57],
        ];
        const g = new T.LatheGeometry(
          points.map((p) => new T.Vector2(...p)),
          48,
        );
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i),
            z = pos.getZ(i),
            a = Math.atan2(x, z);
          const wave = cos(8 * a) * hypot(x, z) ** 2;
          pos.setXYZ(
            i,
            x * (1 + 0.052 * wave),
            pos.getY(i) - 0.084 * wave,
            z * (1 + 0.052 * wave),
          );
        }
        g.computeVertexNormals();
        return g;
      });
      for (let j = 0; j < 4; j++) {
        const r = [0.476, 0.411, 0.337, 0.249][j],
          y = [0.487, 0.815, 1.117, 1.389][j],
          count = 16 - j * 2;
        at(
          0,
          y,
          0,
          () => {
            add(
              skirt,
              [spruce, 0x297558, 0x348263, 0x47946b][j],
              0,
              0,
              0,
              r,
              r,
              r,
            );
            const points = [];
            for (let k = 0; k <= 64; k++) {
              const angle = (tau * k) / 64,
                height = 0.212 - 0.086 * cos(4 * angle);
              const reach = r * (1.076 - 0.67 * height + 0.03 * cos(8 * angle));
              points.push([reach * sin(angle), r * height, reach * cos(angle)]);
            }
            curve(honey, points, 0.009, 56);
            for (let k = 0; k < count; k++) {
              const [x, h, z] = points[Math.round((k * 64) / count)];
              if (k % 2 === 0) bulb(x, h, z, 0.024);
              else
                bauble(
                  x * 1.025,
                  h - 0.047,
                  z * 1.025,
                  0.052 - j * 0.004,
                  [red, gold, cream, velvet][(j + (k >> 1)) % 4],
                );
            }
          },
          j * 0.41,
        );
      }
      rod(honey, [0, 1.71, 0], [0, 1.917, 0], 0.018);
      star(0, 1.89, 0, 0.179);
      if (!presents) return;
      parcel(-0.232, 0, 0.224, 0.247, velvet, cream, -0.28);
      parcel(0.19, 0, 0.284, 0.221, 0x69a899, gold, 0.17);
      parcel(0.019, 0, 0.335, 0.164, 0xffd095, velvet, -0.053);
    }
    function mantel() {
      curve(
        spruce,
        [
          [-0.959, 1.7, 0.67],
          [-0.568, 1.602, 0.7],
          [0, 1.683, 0.69],
          [0.568, 1.602, 0.7],
          [0.959, 1.7, 0.67],
        ],
        0.052,
        22,
      );
      for (let i = -9; i <= 9; i++) {
        const y = 1.69 - 0.08 * abs(sin(i * 0.32));
        oval(i % 2 ? firGreen : spruce, i * 0.1, y, 0.711, 0.086, 0.064, 0.067);
        if (i % 2) bulb(i * 0.1, y - 0.045, 0.766, 0.03);
      }
      bow(0, 1.663, 0.791, 0.71);
      for (const sign of sides) {
        const color = sign === 1 ? velvet : 0x378574;
        at(
          sign * 0.593,
          1.592,
          0.761,
          () => {
            ring(gold, 0, -0.028, 0, 0.053, 0.013);
            curve(
              color,
              [
                [0, -0.079, 0],
                [0, -0.273, 0],
                [0, -0.424, 0],
                [0.088 * sign, -0.475, 0],
                [0.159 * sign, -0.475, 0],
              ],
              0.102,
            );
            oval(cream, 0.168 * sign, -0.475, 0, 0.099, 0.098, 0.103);
            box(cream, 0, -0.104, 0, 0.252, 0.117, 0.228, 0.046);
            for (let i = -2; i <= 2; i++)
              oval(cream, i * 0.047, -0.134, 0.073, 0.04, 0.043, 0.044);
            star(0, -0.282, 0.103, 0.063);
          },
          0,
          0,
          sign * 0.134,
        );
      }
    }
    function windowTrim(room, line) {
      // The even sockets keep the odd ones free for anniversary hearts.
      for (let i = 2; i < 24; i += 2) {
        const [x, y, z] = line[i],
          len = i % 4 ? 0.165 : 0.242;
        rod(honey, [x, y - 0.068, z], [x, y - len, z], 0.007);
        bauble(x, y - len - 0.081, z, 0.083, i % 4 ? velvet : gold);
      }
      if (room === "lounge" || room === "kitchen") {
        const [x, y, z] = line[8];
        rod(velvet, [x, y, z], [x, 2.699, z], 0.022);
        wreath(x, 2.357, z, 1.077);
      }
    }
    return { fir, mantel, window: windowTrim, bow, wreath, bulb, bauble, star };
  }

  function bridge(kit, ornaments) {
    const { at, oval, curve } = kit,
      { bow, bulb, bauble, fir } = ornaments;
    // Match the eight arched spans and the angle of the real bridge posts.
    const spacing = (6 * bridgeEnd) / 24.5,
      angle = -Math.atan(0.3);
    for (const side of [-1, 1]) {
      function rail(t, y, inset = 0.14) {
        const x = side * (1.63 - inset);
        return [bridgeX(t) + x, span(t) + y, t + 0.3 * x];
      }
      for (let spanIndex = -4; spanIndex < 4; spanIndex++) {
        const point = (u) =>
          rail((spanIndex + u) * spacing, 1.016 - 0.312 * sin(PI * u));
        curve(
          0x225342,
          Array.from({ length: 9 }, (_, i) => point(i / 8)),
          0.055,
        );
        for (let i = 1; i < 16; i++) {
          const [x, y, z] = point(i / 16);
          at(
            x,
            y,
            z,
            () => {
              oval(i % 2 ? 0x32755b : 0x3e8661, 0, 0, 0, 0.063, 0.071, 0.104);
              if (i % 4 === 2) bulb(-side * 0.047, -0.045, 0, 0.041);
              if (i === 8) bauble(-side * 0.041, -0.093, 0, 0.065, 0xe54445);
            },
            angle,
            (i - 8) * 0.047,
          );
        }
      }
      for (const i of [-4, 0, 4]) {
        const end = i === 4 ? 1 : -1;
        const t = i * spacing;
        at(
          ...rail(t, 0, 0),
          () => {
            bow(0, 0.965, end * 0.182, 1.12, end === 1 ? 0 : PI);
            if (i !== 0) {
              bow(0, 0.951, -end * 0.18, 0.88, end === 1 ? PI : 0);
              at(side * 0.37, 0.41, 0, () => fir(false), 0, 0, 0, 0.814);
            }
          },
          angle,
        );
      }
    }
  }

  function porch(kit, ornaments) {
    const { at, oval, curve, rod } = kit,
      { bow, wreath, bulb, fir, star } = ornaments;
    const floorY = -0.39;
    at(0, floorY, 0, () => {
      // Follow the curved canopy and the eaves of the blue tower.
      const eave = (u) => [1.68 * u, 3.223 + 0.916 * (1 - u * u), 5.51];
      curve(
        0x1e5143,
        Array.from({ length: 21 }, (_, j) => eave(j / 10 - 1)),
        0.085,
        30,
      );
      for (let i = -20; i <= 20; i++) {
        const [x, y, z] = eave(i / 20);
        oval(i % 2 ? 0x397457 : 0x478c64, x, y, z, 0.093, 0.092, 0.093);
        if (i % 3 === 0) bulb(x, y - 0.07, z + 0.061, 0.059);
        else if (abs(i % 3) === 1)
          oval(0xd44042, x, y, z + 0.085, 0.046, 0.046, 0.046);
      }
      for (const s of [-1, 1]) {
        bow(s * 1.35, 2.833, 5.003, 1.59);
        const strand = Array.from({ length: 48 }, (_, i) => {
          const a = i * 0.483;
          return [
            s * 1.348 + 0.121 * cos(a),
            1.122 + i * 0.036,
            4.87 + 0.121 * sin(a),
          ];
        });
        curve(0x265b4d, strand, 0.041, 64);
        for (let j = 2; j < 48; j += 5) bulb(...strand[j], 0.041);
      }
      wreath(0, 2.84, 3.692, 1.491);
      star(0, 3.971, 5.622, 0.313);
      const points = [];
      for (let i = 0; i <= 108; i++) {
        const a = (tau * (i - 6)) / 108;
        const x = 3.71 * sin(a),
          y = 7.269 - 0.534 * sin((PI * (i % 12)) / 12),
          z = 3.71 * cos(a);
        points.push([x, y, z]);
        if (i < 108 && i % 2 === 0) {
          rod(0x986837, [x, y, z], [x, y - 0.087, z], 0.024);
          bulb(x, y - 0.129, z, 0.078);
        }
        if (i % 12 === 0)
          rod(0x825534, [x * 0.87, y, z * 0.87], [x, y, z], 0.029);
      }
      curve(0x244e42, points, 0.035, 112);
    });
    // The porch corners are already outside the walking area. Nothing gets
    // added to the collision grid or to the editable garden.
    for (const side of [-1, 1]) {
      const x = 2.056 * side,
        z = 4.541;
      // Extend the fir's parcel stand into the ground on sloping plots.
      rod(0x986837, [x, -0.95, z], [x, -0.058, z], 0.734, 0.747, 20);
      at(x, -0.058, z, fir, side * 0.126, 0, 0, side < 0 ? 1.612 : 1.291);
    }
  }

  function decorateValley() {
    const root = group(),
      lights = [];
    root.name = "Christmas in the valley";
    // One point pass per landmark gives the bulbs a soft halo. Reuse the
    // firefly falloff texture, without a new light or shadow map per bulb.
    const halo = new T.PointsMaterial({
      map: fireMat.map,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      color: 0xffae51,
      size: 0.48,
    });
    halo.onBeforeCompile = (shader) => {
      shader.uniforms.seconds = clockTime;
      shader.vertexShader =
        "uniform float seconds;\n" +
        shader.vertexShader.replace(
          "gl_PointSize = size;",
          `
        mvPosition.z+=.084;
        gl_Position=projectionMatrix*mvPosition;
        gl_PointSize=size*(1.+.117*sin(seconds*1.7+position.z*4.3+position.x*5.7));
      `,
        );
    };
    function bake(location) {
      const obj = new T.Group(),
        kit = miniatureKit(obj),
        points = [];
      location(kit, trim(kit, points));
      kit.finish();
      // The tree, porch and bridge underneath still shade the ground.
      if (phoneGraphics)
        obj.traverse((part) => {
          part.castShadow = false;
        });
      lights.push(kit.lamp);
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      obj.add(new T.Points(geo, halo));
      return obj;
    }
    const crossing = bake(bridge);
    for (const dx of bridgeOffsets) {
      const obj = dx === 0 ? crossing : crossing.clone();
      obj.name = "Christmas bridge";
      obj.position.x = dx;
      root.add(obj);
    }
    const house = bake(porch);
    house.name = "Christmas porch";
    house.scale.copy(cottageShell.scale);
    root.add(house);
    return {
      light(night) {
        house.position.copy(cottageShell.position);
        house.rotation.y = cottageShell.rotation.y;
        halo.opacity = 0.31 + night * 0.53;
        for (const lamp of lights)
          lamp.color.setRGB(1.8 + 1.6 * night, 1.06 + 0.6 * night, 0.345);
        for (const obj of root.children) {
          const distanceSq = obj.position.distanceToSquared(camera.position);
          obj.visible =
            (obj !== house || cottageShell.visible) &&
            distanceSq < (obj === house ? 58 : 32) ** 2;
        }
      },
      dispose() {
        root.removeFromParent();
        const resources = new Set();
        root.traverse((obj) => {
          if (obj.geometry) resources.add(obj.geometry);
          if (obj.material) resources.add(obj.material);
        });
        for (const res of resources) res.dispose();
      },
    };
  }
  return {
    trim,
    refresh,
    light,
    get active() {
      return !!outdoors;
    },
  };
})();
