"use strict";

const Ruin = (() => {
  const size = 16;
  const tiles = [
    "##################",
    "##mm#mmm##mm#mmm##",
    "#m.....m...m....m#",
    "#...o.........o..#",
    "#................#",
    "#m......o.......m#",
    "#................#",
    "#.....~..........#",
    "#m.~~~.~........m#",
    "#..~~.......o....#",
    "##mm##m##mmm##mm##",
    "##################",
  ];
  const start = { x: 2, y: 8 };
  const enemy = { x: 13, y: 5 };
  const stone = ["#394b43", "#3e5045", "#445347", "#435348", "#4a5749"];

  function walkable(x, y) {
    return [".", "~"].includes(tiles[y]?.[x]);
  }

  function paint(canvas, hero, enemyCell, marks = {}) {
    const ctx = canvas.getContext("2d");
    function box(color, x, y, width, height) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width, height);
    }
    function sprite(pixels, palette, x, y) {
      pixels.forEach((row, dy) => [...row].forEach((pixel, dx) => {
        if (palette[pixel]) box(palette[pixel], x + dx, y + dy, 1, 1);
      }));
    }

    tiles.forEach((row, y) => [...row].forEach((tile, x) => {
      const px = x * size;
      const py = y * size;
      const variation = (x * 41 + y * 67 + x * y * 31) % 97;
      box("#293832", px, py, size, size);
      box(stone[variation % stone.length], px + 1, py + 1, 15, 15);
      box("#63715a", px + 2, py + 2, 9, 1);
      box("#314039", px + 8, py + 11, 6, 1);
      box("#52604d", px + 5, py + 6 + variation % 5, 2, 1);

      if (tile === "#" || tile === "m") {
        box("#202d2a", px, py, size, size);
        box("#354740", px + 1, py + 1, 14, 6);
        box("#3d5147", px + 1, py + 2, 14, 1);
        box("#263831", px + 6, py + 8, 9, 6);
        if (tile === "m" || variation > 60) {
          box("#405747", px + 2, py + 5, 9, 5);
          box("#567458", px + 5, py + 6, 8, 2);
          box("#77916a", px + 3, py + 7, 2, 1);
          box("#4c6a51", px + 7, py + 10, 4, 3);
        }
      } else if (tile === "~") {
        box("#2d4548", px + 2, py + 3, 12, 12);
        box("#33565a", px + 4, py + 4, 9, 9);
        box("#68928a", px + 5, py + 5, 5, 1);
        box("#577b75", px + 7, py + 10, 5, 1);
      } else if (tile === "o") {
        box("#26342e", px + 2, py + 11, 13, 5);
        box("#5c6757", px + 4, py + 3, 8, 11);
        box("#7d8772", px + 4, py + 3, 8, 3);
        box("#a6aa87", px + 5, py + 3, 4, 1);
        box("#3f5145", px + 5, py + 10, 6, 2);
      } else if (variation > 78) {
        box("#6c8561", px + 1, py + 12, 5, 2);
        box("#80946c", px + 3, py + 10, 1, 3);
      }
    }));

    for (const x of [3, 14]) {
      const px = x * size + 8;
      const glow = ctx.createRadialGradient(px, 28, 1, px, 28, 48);
      glow.addColorStop(0, "#ffb8604a");
      glow.addColorStop(1, "#ffb86000");
      box(glow, px - 48, 0, 96, 76);
      box("#764f37", px - 2, 29, 4, 5);
      box("#ec9855", px - 2, 25, 4, 5);
      box("#ffd582", px, 24, 2, 4);
    }

    for (const cell of marks.steps ?? []) {
      box("#a7d6bb", cell.x * size + 6, cell.y * size + 12, 4, 2);
    }
    for (const cell of marks.path ?? []) {
      box("#efbe72", cell.x * size + 4, cell.y * size + 4, 2, 2);
      box("#efbe72", cell.x * size + 10, cell.y * size + 10, 2, 2);
    }
    for (const cell of marks.danger ?? []) {
      const x = cell.x * size + 1;
      const y = cell.y * size + 1;
      box(marks.impact ? "#ffae6cb0" : "#c5544277", x, y, 14, 14);
      ctx.strokeStyle = marks.impact ? "#ffc180" : "#f28a71";
      ctx.strokeRect(x + 0.5, y + 0.5, 13, 13);
    }

    if (enemyCell) {
      const x = enemyCell.x * size + 8;
      const y = enemyCell.y * size + 10;
      box("#25322e", x - 10, y + 6, 20, 3);
      sprite([
        ".....CCCC.....", "....CAAAAC....", "...CAAAAABC...",
        "...CARBBRBC...", ".CCCAAAAAACCC.", "CAABCAAAAACBAC",
        "CABBCAABAACBAC", "CBBBCAABBACBBC", "CBBCBBBBBBCCBC",
        ".CC.CBCCCBC.C.", "....CBC.CBC...", "...CCCC.CCCC..",
      ], { C: "#2b3733", A: "#98a68b", B: "#5e735f", R: "#ff9761" }, x - 7, y - 6);
    }

    const x = hero.x * size + 8;
    const y = hero.y * size + 10;
    box("#25322e", x - 6, y + 5, 12, 3);
    sprite([
      "...OOO....", "..OHHHO...", ".OHMMHHO..", ".OHHHHHO..",
      ".OHSPSO...", "..OSSO....", "..OCCO..T.", ".OCCCCOT..",
      ".OCCCCOT..", "..OBBO....", "..OO.OO...",
    ], { O: "#25332b", H: "#cb915b", M: "#eac783", S: "#ddaf85", P: "#302a23", C: "#8cc29e", T: "#c5d8bb", B: "#5d755d" }, x - 5, y - 5);

    const shade = ctx.createRadialGradient(144, 94, 64, 144, 94, 178);
    shade.addColorStop(0, "#101c1800");
    shade.addColorStop(1, "#101c188d");
    box(shade, 0, 0, canvas.width, canvas.height);

    if (marks.feedback) {
      const { target, indicator, kind } = marks.feedback;
      const x = target.x * size + 8;
      const y = target.y * size - 2;
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#18201b";
      ctx.strokeText(indicator, x, y);
      ctx.fillStyle = kind === "hit" ? "#ffa984" : "#c3ebc8";
      ctx.fillText(indicator, x, y);
    }
  }

  return { size, start, enemy, walkable, paint };
})();
