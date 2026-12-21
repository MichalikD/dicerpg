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

  const floorThemes = ["moss", "ember", "deep"];
  const floorVariants = 5;
  const tileOverlays = { "~": "water", "^": "embers", o: "pillar" };
  const objectSprites = {
    chest: "chest", cache: "cache", spring: "spring", door: "door", fork: "door", inscription: "inscription",
  };
  const sprites = new Map();
  let artLoad;

  function loadArt() {
    const files = {
      sprites: ["hero", ...Object.keys(hues).map(hue => `monster-${hue}`)],
      tiles: ["wall", "moss-wall", "floor-moss-detail", ...Object.values(tileOverlays),
        ...floorThemes.flatMap(theme => Array.from({ length: floorVariants }, (_, i) => `floor-${theme}-${i + 1}`))],
      objects: [...new Set(Object.values(objectSprites)), "exit-open", "exit-locked", "torch"],
    };
    artLoad ??= Promise.all(Object.entries(files).flatMap(([folder, names]) => names.map(async name => {
      const path = `assets/${folder}/${name}.png`;
      const image = new Image();
      image.src = path;
      try {
        await image.decode();
        sprites.set(name, image);
      } catch {
        console.warn(`Grafik konnte nicht geladen werden: ${path}`);
      }
    })));
    return artLoad;
  }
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
    ctx.imageSmoothingEnabled = false;
    function box(color, x, y, width, height) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width, height);
    }
    function sprite(name, x, y, scale = 1) {
      const image = sprites.get(name);
      if (image) ctx.drawImage(image, x, y, image.naturalWidth * scale, image.naturalHeight * scale);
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
    const theme = floorThemes.includes(level.theme) ? level.theme : "moss";
    tiles.forEach((row, y) => [...row].forEach((tile, x) => {
      const px = x * size;
      const py = y * size;
      const variation = (x * 41 + y * 67 + x * y * 31) % 97;
      if (tile === "#" || tile === "m") {
        sprite(tile === "m" || variation > 60 ? "moss-wall" : "wall", px, py);
        return;
      }

      sprite(`floor-${theme}-${variation % floorVariants + 1}`, px, py);
      const overlay = tileOverlays[tile] ?? (variation > 78 ? "floor-moss-detail" : null);
      if (overlay) sprite(overlay, px, py);
      if (tile === "~") {
        box("#68928a", px + 3 + (variation + time) % 4, py + 5, 5, 1);
      } else if (tile === "^") {
        box("#df7438", px + 3 + (time + variation) % 4, py + 5, 6, 2);
      }
    }));

    for (const x of [3, 8, 14]) {
      const px = x * size + 8;
      if (lit && !lit.has(key(x, 1))) continue;
      const radius = 37 + (x + time) % 4;
      const glow = ctx.createRadialGradient(px, 28, 1, px, 28, radius);
      glow.addColorStop(0, "#ffb8605e");
      glow.addColorStop(1, "#ffb86000");
      box(glow, px - radius, 0, radius * 2, 70);
      sprite("torch", px - 8, 20);
      box("#ffd582", px, 23 + time % 2, 2, 4);
    }

    for (const object of level.objects) {
      if (cleared.has(object) || (lit && !lit.has(key(object.x, object.y)))) continue;
      const x = object.x * size;
      const y = object.y * size;
      if (object.type === "enemy") {
        sprite(`monster-${object.hue}`, x + 1, y + 3);
        if (object.rank !== "standard") box(object.rank === "boss" ? "#ff9472" : "#f1c97e", x + 6, y + 2, 4, 2);
      } else {
        sprite(objectSprites[object.type] ?? (unlocked ? "exit-open" : "exit-locked"), x, y);
        if (object.type === "spring") box("#bdf4d4", x + 6, y + 4 + time % 3, 4, 2);
      }
    }

    if (hero) {
      const x = hero.x * size + 8;
      const y = hero.y * size + 10;
      box("#25322e", x - 6, y + 5, 12, 3);
      sprite("hero", x - 5, y - 5);
    }

    if (lit) {
      tiles.forEach((row, y) => [...row].forEach((_, x) => {
        const tile = key(x, y);
        if (!lit.has(tile)) box(known.has(tile) ? "#1019159e" : "#141918", x * size, y * size, size, size);
      }));
    }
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
    sprite("hero", 63 + (pose.hero ?? 0), 67, 7);
    if (!defeated) {
      const scale = opponent.rank === "boss" ? 7 : 6;
      const x = 284 - 7 * scale + (pose.enemy ?? 0);
      sprite(`monster-${opponent.hue}`, x, 114 - 12 * scale, scale);
      if (opponent.rank !== "standard") box(opponent.rank === "boss" ? "#ff9472" : "#f1c97e", x + 6 * scale, 114 - 12 * scale, 2 * scale, scale / 2);
    }
  }

  return { size, sightRadius, ranks, hues, enemies, enemy, createRun, pickEnemies, walkable, visibleTiles, nearbyEnemies, loadArt, paint, paintBattle };
})();
