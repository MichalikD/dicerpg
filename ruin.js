"use strict";

const Ruin = (() => {
  const size = 16;
  const sightRadius = 4;
  const ranks = {
    standard: { name: "Standard", milestones: [5, 10, 20] },
    elite: { name: "Elite", milestones: [2, 4, 8] },
    boss: { name: "Boss", milestones: [1, 2, 3] },
  };
  const hues = { moss: "Moos", stone: "Stein", basalt: "Basalt", ember: "Glut", deep: "Schiefer" };
  const enemies = {
    mossling: { name: "Moosling", health: 13, initiative: 0, power: -1, hue: "moss", gold: 3, attacks: ["strike", "strike", "powerStrike", "windUp"] },
    stoneSentinel: { rank: "elite", name: "Steinwächter", health: 21, initiative: 2, power: 0, hue: "stone", gold: 6, attacks: ["strike", "powerStrike", "windUp", "windUp"] },
    cinderWalker: { name: "Glutläufer", health: 14, initiative: 1, power: -1, hue: "ember", gold: 4, attacks: ["emberStrike", "emberStrike", "strike", "windUp"] },
    basaltBreaker: { rank: "elite", name: "Basaltbrecher", health: 19, initiative: 1, power: 0, hue: "basalt", gold: 5, attacks: ["prepareBreakingStrike", "strike", "strike", "powerStrike"] },
    slateCreeper: { name: "Schieferkriecher", health: 17, initiative: 0, power: -1, hue: "deep", gold: 4, attacks: ["strike", "strike", "powerStrike", "armoredStance"] },
    flameSentinel: { rank: "elite", name: "Glutwächter", health: 20, initiative: 2, power: 0, hue: "ember", gold: 6, attacks: ["emberStrike", "emberStrike", "windUp", "strike"], rewards: ["coolingBlast"] },
    depthSentinel: { rank: "elite", name: "Tiefenwächter", health: 26, initiative: 2, power: 1, hue: "deep", gold: 7, attacks: ["armoredStance", "powerStrike", "strike"], rewards: ["lifeSpring"] },
    rootColossus: { rank: "boss", name: "Wurzelkoloss", health: 30, initiative: 2, power: 1, hue: "stone", gold: 10, attacks: ["strike", "emberStrike", "powerStrike", "windUp"] },
    mob: { rank: "boss", name: "Mob", health: 20, initiative: 2, power: 1, hue: "moss", gold: 10, attacks: ["strike", "strike", "strike", "strike"] },
  };

  function enemy(kind, fields) {
    const profile = fields?.profile ?? enemies[kind];
    const rank = profile.rank ?? "standard";
    return { type: "enemy", ...profile, rank, milestones: profile.milestones ?? ranks[rank].milestones,
      profileId: profile.id ?? kind, boss: rank === "boss", ...fields };
  }

  const firstFloor = {
    entry: "hall",
    rooms: {
      hall: {
        name: "Mooshallen",
        start: { x: 2, y: 5 },
        tiles: [
          "##################",
          "#mmm#mmm##mm#mmm##",
          "#...............m#",
          "#...o.....o......#",
          "#................#",
          "#......~~........#",
          "#m.....~~........#",
          "#................#",
          "#....oo....o.....#",
          "#m..............m#",
          "#m..............m#",
          "##################",
        ],
        objects: [
          { type: "door", x: 4, y: 10, to: "alcove", label: "Seitengang · Nasskammer" },
          { type: "fork", x: 15, y: 5, choices: [
            { to: "store", label: "Schiefergang", theme: "deep" },
            { to: "kiln", label: "Aschegang", theme: "ember" },
          ] },
        ],
      },
      alcove: {
        name: "Nasskammer",
        start: { x: 3, y: 2 },
        tiles: [
          "##################",
          "##mm#mmm##mm#mmm##",
          "#................#",
          "#....~~.....o....#",
          "#....~~~~........#",
          "#...~~~~~........#",
          "#....~~~~........#",
          "#m....~~....o....#",
          "#m..............m#",
          "##################",
        ],
        objects: [
          { type: "door", x: 2, y: 2, to: "hall", arrival: { x: 4, y: 9 }, label: "Zurück zu den Mooshallen" },
          { type: "chest", x: 12, y: 5, item: "bomb" },
        ],
      },
      store: {
        name: "Schiefergang",
        theme: "deep",
        start: { x: 2, y: 5 },
        tiles: [
          "##################",
          "##mm#mmm##mm#mmm##",
          "#................#",
          "#....o...........#",
          "#..........o.....#",
          "#................#",
          "#.....o..........#",
          "#m...............#",
          "#m..............m#",
          "##################",
        ],
        objects: [
          enemy("slateCreeper", { x: 8, y: 5, guardian: true }),
          { type: "cache", x: 12, y: 5, rewards: ["ironShield", "bladeFeint"] },
          { type: "door", x: 13, y: 7, to: "spring", guarded: true, label: "Moosquelle" },
          { type: "door", x: 15, y: 5, to: "gate", guarded: true, label: "Zum Osttor" },
        ],
      },
      spring: {
        name: "Moosquelle",
        start: { x: 2, y: 5 },
        tiles: [
          "##################",
          "#mmmmmmm##mmmmmm##",
          "#................#",
          "#.........~~~~...#",
          "#...~~~..~~~~~...#",
          "#...~~~..~~~~....#",
          "#.....~~~~~~~....#",
          "#m.....~~~~~.....#",
          "#m..............m#",
          "##################",
        ],
        objects: [
          { type: "spring", x: 8, y: 5 },
          { type: "door", x: 15, y: 5, to: "gate", label: "Zum Osttor" },
        ],
      },
      gate: {
        name: "Osttor",
        start: { x: 2, y: 5 },
        tiles: [
          "##################",
          "##mm#mmm##mm#mmm##",
          "#................#",
          "#....o.....o.....#",
          "#................#",
          "#................#",
          "#................#",
          "#m...o.....o.....#",
          "#m..............m#",
          "##################",
        ],
        objects: [
          enemy("stoneSentinel", { x: 11, y: 5, guardian: true }),
          { type: "exit", x: 16, y: 5 },
        ],
      },
    },
  };
  const lowerLevels = [
    {
      name: "Versunkene Kammern",
      start: { x: 2, y: 2 },
      tiles: [
        "##################",
        "##mm#mmm##mm#mmm##",
        "#.......#........#",
        "#......o#..~~~...#",
        "#...~...#...~~...#",
        "#####...#........#",
        "#m......###.....m#",
        "#................#",
        "#m...~~...#.....m#",
        "#....~~...#......#",
        "##mm##m##mmm##mm##",
        "##################",
      ],
      objects: [
        { type: "chest", x: 2, y: 8 },
        enemy("depthSentinel", { x: 13, y: 7, guardian: true }),
        { type: "exit", x: 16, y: 3 },
      ],
    },
  ];
  const bossLevel = {
    name: "Herz der Ruine",
    start: { x: 2, y: 8 },
    tiles: [
      "##################",
      "##mm#mmm##mm#mmm##",
      "#m.....m.........#",
      "#...o.........o..#",
      "#.......##.......#",
      "#m......##......m#",
      "#................#",
      "#.....~~.........#",
      "#m..............m#",
      "#...........o....#",
      "##mm##m##mmm##mm##",
      "##################",
    ],
    objects: [
      { type: "chest", x: 4, y: 8, loot: { mode: "fixed", kind: "item", id: "potion" } },
      enemy("rootColossus", { x: 13, y: 5, guardian: true }),
      { type: "exit", x: 16, y: 2 },
    ],
  };

  const sideRooms = [
    firstFloor.rooms.alcove,
    {
      name: "Glutgang",
      start: { x: 2, y: 2 },
      tiles: [
        "##################",
        "#m...............#",
        "#...........~~...#",
        "#####.#####.######",
        "#...#.#...#......#",
        "#...#.#...#..~~..#",
        "#.....#..........#",
        "#.....#..........#",
        "#................#",
        "##################",
      ],
      objects: [
        enemy("cinderWalker", { x: 5, y: 5 }),
        { type: "chest", x: 3, y: 5, item: "potion" },
        { type: "door", x: 1, y: 2, to: "hall", arrival: { x: 4, y: 9 }, label: "Zurück zu den Mooshallen" },
      ],
    },
    {
      name: "Schieferpass",
      start: { x: 2, y: 2 },
      tiles: [
        "##################",
        "#.........#......#",
        "#.........#......#",
        "#..o..o...#..o...#",
        "#.........#......#",
        "#....~~~.........#",
        "#.........#......#",
        "#.........#...o..#",
        "#.........#......#",
        "##################",
      ],
      objects: [
        enemy("slateCreeper", { x: 12, y: 5 }),
        { type: "chest", x: 15, y: 6, item: "bomb", rewards: ["coldCrystal"] },
        { type: "door", x: 1, y: 2, to: "hall", arrival: { x: 4, y: 9 }, label: "Zurück zu den Mooshallen" },
      ],
    },
    {
      name: "Schlackengrotte",
      start: { x: 2, y: 2 },
      tiles: [
        "##################",
        "#....o...........#",
        "#................#",
        "#.......^^^^.....#",
        "#....o..^^^^..o..#",
        "#.......^^^^.....#",
        "#..^^...^^^^.....#",
        "#..^^............#",
        "#...........o....#",
        "#................#",
        "##################",
      ],
      objects: [
        { type: "door", x: 1, y: 2, to: "hall", arrival: { x: 4, y: 9 }, label: "Zurück zu den Mooshallen" },
        { type: "inscription", x: 6, y: 5, text: "Jedes Glutfeld kostet 1 LP. Am Rand führt ein sicherer Weg um die Glut." },
        enemy("basaltBreaker", { x: 13, y: 6 }),
        { type: "chest", x: 15, y: 5, item: "salt", rewards: ["coolingBlast"] },
      ],
    },
  ];

  const kiln = {
    name: "Aschegang", theme: "ember", start: { x: 2, y: 4 },
    tiles: [
      "##################", "##mmm##########m##", "#....o.........o.#", "#.......^^.......#",
      "#.......^^.......#", "#.......^^.......#", "#...o........o...#", "#................#",
      "##################",
    ],
    objects: [
      { type: "chest", x: 3, y: 4, loot: { mode: "fixed", kind: "item", id: "potion" } },
      enemy("cinderWalker", { x: 8, y: 6, guardian: true }),
      { type: "chest", x: 12, y: 6, loot: { mode: "random", pool: "mixed" } },
      { type: "door", x: 15, y: 4, to: "gate", guarded: true, label: "Zum Osttor" },
    ],
  };

  const court = {
    ...firstFloor.rooms.hall, name: "Säulenhof", start: { x: 2, y: 8 },
    tiles: [
      "##################", "#m..............m#", "#....#######.....#", "#....#.....#.....#",
      "#....#..o..#.....#", "#....#.....#.....#", "#....#.....#.....#", "#..........#.....#",
      "#...o............#", "#.........o......#", "#m..............m#", "##################",
    ],
  };

  const furnace = {
    name: "Glutgewölbe", theme: "ember", start: { x: 2, y: 6 },
    tiles: [
      "##################", "#................#", "#..o..^^^^..o....#", "#.....^^^^.......#",
      "#.............#..#", "#.....o.......#..#", "#.............#..#", "#...^^^^.........#",
      "#...^^^^....o....#", "#................#", "##################",
    ],
    objects: [
      { type: "chest", x: 3, y: 4, loot: { mode: "random", pool: "items" } },
      enemy("cinderWalker", { x: 9, y: 3, options: [{ kind: "cinderWalker" }, { kind: "flameSentinel" }] }),
      enemy("flameSentinel", { x: 13, y: 7, guardian: true }),
      { type: "exit", x: 16, y: 8 },
    ],
  };

  function pickEnemies(levels, random) {
    const pickRoom = room => ({
      ...room,
      objects: room.objects.map(object => {
        if (!object.options) return object;
        const { x, y, guardian, options } = object;
        const { kind, profile } = options[Math.floor(random() * options.length)];
        return enemy(kind, { x, y, guardian, ...(profile ? { profile } : {}) });
      }),
    });
    return levels.map(floor => floor.rooms
      ? { ...floor, rooms: Object.fromEntries(Object.entries(floor.rooms).map(([id, room]) => [id, pickRoom(room)])) }
      : pickRoom(floor));
  }

  function createRun(random = () => 0, communityRooms = []) {
    const pool = [...sideRooms, ...communityRooms.filter(room => !room.stage).map(room => ({
      ...room,
      objects: room.objects.map(object => object.type === "exit"
        ? { ...object, type: "door", to: "hall", arrival: { x: 4, y: 9 }, label: "Zurück zu den Mooshallen" }
        : object),
    }))];
    const alcove = pool[Math.floor(random() * pool.length)];
    const template = random() < .5 ? firstFloor.rooms.hall : court;
    const hall = {
      ...template,
      objects: template.objects.map(object => object.to === "alcove"
        ? { ...object, label: `Seitengang · ${alcove.name}` }
        : object),
    };
    const first = { ...firstFloor, rooms: { ...firstFloor.rooms, hall, alcove, kiln } };
    const poolFor = (stage, builtIn) => {
      const rooms = [...builtIn, ...communityRooms.filter(room => room.stage === stage)];
      return rooms[Math.floor(random() * rooms.length)];
    };
    return [poolFor(1, [first]), poolFor(2, [...lowerLevels, furnace]), bossLevel];
  }

  const floors = {
    moss: ["#394b43", "#3e5045", "#445347", "#435348", "#4a5749"],
    ember: ["#574039", "#573d37", "#67483e", "#624338", "#5b4940"],
    deep: ["#34464a", "#38494d", "#405257", "#3b4e54", "#425053"],
  };

  const guardians = {
    moss: { A: "#94ad78", B: "#587449", R: "#ffe59d", C: "#2b3733" },
    stone: { A: "#98a68b", B: "#5e735f", R: "#ff9761", C: "#2b3733" },
    basalt: { A: "#8e8792", B: "#55505d", R: "#f1ab6b", C: "#36323a" },
    ember: { A: "#c08665", B: "#965742", R: "#ffe19c", C: "#3d302b" },
    deep: { A: "#8ba6a8", B: "#4b6873", R: "#a6f1ed", C: "#29343a" },
  };
  const enemyPixels = [
    ".....CCCC.....", "....CAAAAC....", "...CAAAAABC...",
    "...CARBBRBC...", ".CCCAAAAAACCC.", "CAABCAAAAACBAC",
    "CABBCAABAACBAC", "CBBBCAABBACBBC", "CBBCBBBBBBCCBC",
    ".CC.CBCCCBC.C.", "....CBC.CBC...", "...CCCC.CCCC..",
  ];
  const heroPixels = [
    "...OOO....", "..OHHHO...", ".OHMMHHO..", ".OHHHHHO..",
    ".OHSPSO...", "..OSSO....", "..OCCO..T.", ".OCCCCOT..",
    ".OCCCCOT..", "..OBBO....", "..OO.OO...",
  ];
  const heroColors = {
    O: "#25332b", H: "#cb915b", M: "#eac783", S: "#ddaf85",
    P: "#302a23", C: "#8cc29e", T: "#c5d8bb", B: "#5d755d",
  };
  const key = (x, y) => `${x},${y}`;

  function walkable(level, x, y) {
    return [".", "~", "^"].includes(level.tiles[y]?.[x]);
  }

  function visibleTiles(level, hero) {
    const lit = new Set();
    level.tiles.forEach((row, y) => [...row].forEach((_, x) => {
      const dx = x - hero.x;
      const dy = y - hero.y;
      if (Math.abs(dx) + Math.abs(dy) > sightRadius) return;
      const length = Math.max(Math.abs(dx), Math.abs(dy));
      for (let step = 1; step < length; step++) {
        const col = hero.x + Math.round(dx * step / length);
        const row = hero.y + Math.round(dy * step / length);
        if (!walkable(level, col, row)) return;
      }
      lit.add(key(x, y));
    }));
    return lit;
  }

  function nearbyEnemies(level, position, cleared) {
    const visible = visibleTiles(level, position);
    const distance = object => Math.abs(object.x - position.x) + Math.abs(object.y - position.y);
    return level.objects.filter(object =>
      object.type === "enemy" && !cleared.has(object) &&
      distance(object) <= 2 && visible.has(key(object.x, object.y)))
      .sort((a, b) => distance(a) - distance(b));
  }

  function drawTools(canvas) {
    const ctx = canvas.getContext("2d");
    function box(color, x, y, width, height) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width, height);
    }
    function sprite(pixels, palette, x, y, scale = 1) {
      pixels.forEach((row, dy) => [...row].forEach((pixel, dx) => {
        if (palette[pixel]) box(palette[pixel], x + dx * scale, y + dy * scale, scale, scale);
      }));
    }
    function ellipse(color, x, y, rx, ry) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return { ctx, box, sprite, ellipse };
  }

  function paint(canvas, level, hero, known, lit, cleared, unlocked, view, time) {
    const { ctx, box, sprite } = drawTools(canvas);
    const { tiles } = level;
    box("#131b18", 0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(-view.x, -view.y);
    const stone = floors[level.theme] ?? floors.moss;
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
        box("#68928a", px + 3 + (variation + time) % 4, py + 5, 5, 1);
        box("#577b75", px + 7, py + 10, 5, 1);
      } else if (tile === "^") {
        box("#63372a", px + 1, py + 1, 15, 15);
        box("#a94929", px + 2, py + 3, 12, 10);
        box("#df7438", px + 3 + (time + variation) % 4, py + 5, 6, 2);
        box("#f3b767", px + 8, py + 10, 4, 1);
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

    for (const x of [3, 8, 14]) {
      const px = x * size + 8;
      if (!lit.has(key(x, 1))) continue;
      const radius = 37 + (x + time) % 4;
      const glow = ctx.createRadialGradient(px, 28, 1, px, 28, radius);
      glow.addColorStop(0, "#ffb8605e");
      glow.addColorStop(1, "#ffb86000");
      box(glow, px - radius, 0, radius * 2, 70);
      box("#764f37", px - 2, 29, 4, 5);
      box("#ec9855", px - 2, 25, 4, 5);
      box("#ffd582", px, 23 + time % 2, 2, 4);
    }

    for (const object of level.objects) {
      if (cleared.has(object) || !lit.has(key(object.x, object.y))) continue;
      const x = object.x * size;
      const y = object.y * size;
      if (object.type === "enemy") {
        sprite(enemyPixels, guardians[object.hue], x + 1, y + 3);
        if (object.rank !== "standard") box(object.rank === "boss" ? "#ff9472" : "#f1c97e", x + 6, y + 2, 4, 2);
      } else if (object.type === "chest" || object.type === "cache") {
        box("#212720", x + 2, y + 7, 12, 8);
        box(object.type === "cache" ? "#8faca6" : "#a47c51", x + 3, y + 6, 10, 4);
        box("#765135", x + 3, y + 10, 10, 4);
        box("#efbe72", x + 7, y + 9, 2, 4);
      } else if (object.type === "spring") {
        box("#1b3039", x + 1, y + 6, 14, 8);
        box("#70b7ab", x + 3, y + 7, 10, 4);
        box("#bdf4d4", x + 6, y + 4 + time % 3, 4, 2);
      } else if (object.type === "door" || object.type === "fork") {
        box("#1a2821", x + 2, y + 1, 12, 14);
        box("#e7bb72", x + 2, y + 1, 12, 2);
        box("#73826b", x + 2, y + 3, 2, 11);
        box("#73826b", x + 12, y + 3, 2, 11);
        box("#b19368", x + 4, y + 12, 8, 2);
      } else if (object.type === "inscription") {
        box("#2d3932", x + 4, y + 4, 9, 10);
        box("#a4b09a", x + 4, y + 3, 8, 8);
        box("#526452", x + 6, y + 5, 4, 1);
        box("#526452", x + 6, y + 7, 3, 1);
      } else {
        box("#1b2724", x + 2, y + 2, 12, 13);
        for (let stair = 0; stair < 3; stair++) {
          box(unlocked ? "#a7d6bb" : "#877967", x + 4, y + 5 + stair * 3, 8, 2);
        }
      }
    }

    const x = hero.x * size + 8;
    const y = hero.y * size + 10;
    box("#25322e", x - 6, y + 5, 12, 3);
    sprite(heroPixels, heroColors, x - 5, y - 5);

    tiles.forEach((row, y) => [...row].forEach((_, x) => {
      const tile = key(x, y);
      if (!lit.has(tile)) box(known.has(tile) ? "#1019159e" : "#141918", x * size, y * size, size, size);
    }));
    ctx.restore();
  }

  function paintBattle(canvas, opponent, defeated, theme, pose = {}) {
    const { ctx, box, sprite, ellipse } = drawTools(canvas);
    const { width, height } = canvas;
    const palettes = {
      moss: ["#222e25", "#3b4b37", "#2c392b"],
      deep: ["#182a34", "#33454b", "#25393d"],
      ember: ["#301b22", "#754131", "#4b2b2b"],
    };
    const mood = palettes[theme] ?? palettes.moss;
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, mood[0]);
    background.addColorStop(1, mood[1]);
    box(background, 0, 0, width, height);
    for (let column = 0; column < 10; column++) {
      const x = column * 43 - 12;
      box(mood[0], x, 12 + column % 2 * 8, 15, 105);
      box(mood[1], x + 12, 15 + column % 2 * 8, 3, 94);
    }
    box(mood[2], 0, 103, width, height - 103);
    ellipse("#18221d", 100, 148, 67, 14);
    ellipse("#18221d", 284, 115, 58, 12);
    ellipse(mood[1], 100, 143, 67, 13);
    ellipse(mood[1], 284, 111, 58, 12);
    sprite(heroPixels, heroColors, 63 + (pose.hero ?? 0), 67, 7);
    if (!defeated) {
      const scale = opponent.rank === "boss" ? 7 : 6;
      const x = 284 - 7 * scale + (pose.enemy ?? 0);
      sprite(enemyPixels, guardians[opponent.hue], x, 114 - 12 * scale, scale);
      if (opponent.rank !== "standard") box(opponent.rank === "boss" ? "#ff9472" : "#f1c97e", x + 6 * scale, 114 - 12 * scale, 2 * scale, scale / 2);
    }
  }

  return { size, sightRadius, ranks, hues, enemies, enemy, createRun, pickEnemies, walkable, visibleTiles, nearbyEnemies, paint, paintBattle };
})();
