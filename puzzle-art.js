// Reuse painted shapes for the box lids, game pieces and the small legend.
const puzzleArt = (() => {
  const art = {
    sun: '<g stroke="#ffca55" stroke-width="4" stroke-linecap="round"><path d="M20 3v4m0 26v4M3 20h4m26 0h4M8 8l3 3m18 18 3 3M8 32l3-3m18-18 3-3"/></g><circle cx="20" cy="21" r="11.7" fill="#e4862a"/><circle cx="20" cy="19.8" r="11.3" fill="#ffce47"/><ellipse cx="17" cy="14" rx="6" ry="3" fill="#fff49e"/><path d="M15 20v1m10-1v1" stroke="#743e25" stroke-width="2.8" stroke-linecap="round"/><path d="M18 23q2 3 4 0" fill="none" stroke="#884322" stroke-width="1.5"/>',
    moon: '<path d="M30 7A17 17 0 1 0 37 28Q12 33 30 7" fill="#5486bc"/><path d="M28 4A17 17 0 1 0 37 25Q13 30 28 4" fill="#acd9ff" stroke="#e1faff" stroke-width="1.4"/><path d="M7 17q2-9 12-11" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M29 9l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#fff4b1"/><path d="M10 22q3 4 6 0" stroke="#435383" stroke-width="2" fill="none" stroke-linecap="round"/>',
    drop: '<path d="M20 2C15 10 5 19 6 26c2 17 29 15 28-2C33 18 26 10 20 2Z" fill="#369cb8" stroke="#2f849b" stroke-width="1.5"/><path d="M20 4C14 14 7 19 8 25c1 11 22 13 24-1C31 18 25 11 20 4" fill="#7ee5f5"/><path d="M13 24q0-5 6-10" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/>',
    flower:
      Array.from(
        { length: 6 },
        (_, i) =>
          '<ellipse cx="20" cy="10" rx="6.4" ry="8.6" transform="rotate(' +
          60 * i +
          ' 20 20)" fill="#fff9dc" stroke="#e6c496" stroke-width=".9"/>',
      ).join("") +
      '<circle cx="20" cy="20" r="7" fill="#ffb632"/><circle cx="18" cy="18" r="3" fill="#ffe58c"/>',
    berry:
      '<path d="M6 22C1 8 13 8 20 12 29 6 40 14 33 25Q20 51 6 22" fill="#c94d49"/><path d="M6 18C7 9 15 12 21 13 31 8 37 14 32 23Q20 45 6 18" fill="#ff7664"/><path d="M21 13Q9 17 8 6q6-1 10 4Q16 3 20 1q5 3 4 8 7-5 10-2-2 8-11 6l-3 5Z" fill="#639756"/><path d="M11 18l1 2m4 3 1 2m10-7-1 2m-5 7v2" stroke="#ffdd94" stroke-width="2.3" stroke-linecap="round"/>',
    plum: '<ellipse cx="20" cy="23" rx="15" ry="15" fill="#544e90"/><ellipse cx="19" cy="21" rx="14" ry="13" fill="#8b8ccc"/><path d="M20 11Q16 1 8 3q2 9 12 8M20 11Q25 0 33 5q-5 8-13 6" fill="#709750"/><path d="M12 20q0-4 5-4" stroke="#e9daff" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M22 10q5 12 0 22" fill="none" stroke="#7169a4" stroke-width="1.5"/>',
    pear: '<path d="M19 11Q16 4 22 2" stroke="#784b2c" fill="none" stroke-width="3" stroke-linecap="round"/><path d="M18 10Q11 2 4 6q5 8 14 4" fill="#47764a"/><path d="M11 16C14 5 25 6 28 15S42 36 22 38C2 39 3 27 11 16" fill="#729738"/><path d="M11 16C14 6 24 6 26 16S40 32 19 35C4 35 5 25 11 16" fill="#b9d963"/><ellipse cx="13" cy="24" rx="3" ry="5" fill="#e9ef9c"/>',
    lemon:
      '<g transform="rotate(32 20 20)"><path d="M18 6Q13-1 21 0q5 1 3 6" fill="#548546"/><path d="M16 5Q-4 21 16 34q5 9 9 0Q42 18 24 5q-5-7-8 0" fill="#e2a235"/><ellipse cx="19" cy="18" rx="12" ry="14" fill="#ffdd51"/><ellipse cx="15" cy="13" rx="4" ry="5" fill="#fff7a6"/></g>',
    orange:
      '<ellipse cx="20" cy="24" rx="16" ry="15" fill="#c56427"/><ellipse cx="20" cy="22" rx="16" ry="14" fill="#ff9b37"/><ellipse cx="13" cy="17" rx="5" ry="3" fill="#ffd68a" transform="rotate(-35 13 17)"/><path d="M20 10Q23 0 36 4Q31 13 20 10" fill="#537b48"/><path d="M21 11Q14 10 14 2Q21 3 21 11" fill="#88a852"/><path d="M26 27h.5m-6 3h.5m6-10h.5" stroke="#dc7531" stroke-width="2.6" stroke-linecap="round"/>',
    cherries:
      '<path d="M11 23Q12 11 25 4Q23 12 30 25" stroke="#6e7636" stroke-width="2.8" stroke-linecap="round" fill="none"/><path d="M24 4Q10 1 4 9Q14 13 24 4" fill="#598448"/><circle cx="11" cy="27" r="10" fill="#982d51"/><circle cx="11" cy="25" r="10" fill="#e24f67"/><circle cx="29" cy="29" r="10" fill="#90264e"/><circle cx="29" cy="27" r="10" fill="#c13862"/><path d="M6 23l2-2m16 4 2-2" stroke="#ffb5bb" stroke-width="4" stroke-linecap="round"/>',
  };
  const fruit = ["berry", "plum", "pear", "lemon", "orange", "cherries"];
  const icon = (name) =>
    '<svg aria-hidden="true" viewBox="0 0 40 40" class="toy-icon">' +
    art[name] +
    "</svg>";
  function lid(kind) {
    function piece(name, x, y, r) {
      return (
        '<svg x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        r +
        '" height="' +
        r +
        '" viewBox="0 0 40 40">' +
        art[name] +
        "</svg>"
      );
    }
    let drawing = "";
    switch (kind) {
      case 0:
        drawing =
          '<path d="M16 65H45V48H83V23H110M47 13v13h14M80 48v15h27" stroke="#fdd39b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M10 12l2 5 5 2-5 2-2 5-2-5-5-2 5-2ZM115 37l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#fff8d3"/>' +
          piece("sun", 11, 15, 41) +
          piece("moon", 76, 18, 40);
        break;
      case 1:
        drawing =
          '<path d="M63 15v31H35v14H14m49-14h28V25h13M63 46v20" stroke="#2d6f65" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M63 15v31H35v14H14m49-14h28V25h13M63 46v20" stroke="#91eced" stroke-width="6" stroke-linecap="round" fill="none"/>' +
          piece("flower", 8, 22, 32) +
          piece("drop", 44, 4, 36) +
          piece("flower", 80, 9, 38) +
          piece("flower", 48, 44, 31);
        break;
      case 2:
        drawing =
          '<g transform="rotate(-8,64,40)"><rect x="24" y="3" width="80" height="72" rx="10" fill="#ffe5c4" stroke="#aa5451" stroke-width="3"/>';
        for (let i = 0; i < 36; i++)
          drawing +=
            '<rect x="' +
            (31 + (i % 6) * 11) +
            '" y="' +
            (9 + Math.floor(i / 6) * 10) +
            '" width="10" height="9" rx="2" fill="' +
            (["010010", "111111", "111111", "011110", "001100", "001100"][
              Math.floor(i / 6)
            ][i % 6] === "1"
              ? "#d55d5a"
              : "#f4bb8f") +
            '"/>';
        drawing += "</g>" + piece("flower", 12, 40, 26);
        break;
      case 3:
        drawing =
          '<path d="M42 35V22a22 18 0 1 1 44 0v13" stroke="#8c563d" stroke-width="11" fill="none"/><path d="M42 35V22a22 18 0 1 1 44 0v13" stroke="#ffdb83" stroke-width="6" fill="none"/><rect x="16" y="26" width="96" height="46" rx="13" fill="#975040"/><rect x="16" y="22" width="96" height="44" rx="12" fill="#ffe2a0"/>' +
          piece("plum", 22, 31, 26) +
          piece("berry", 48, 27, 32) +
          piece("pear", 79, 30, 27);
    }
    return (
      '<svg class="toy-lid" viewBox="0 0 128 78" aria-hidden="true">' +
      drawing +
      "</svg>"
    );
  }
  return { icon, fruit, lid };
})();
