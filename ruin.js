"use strict";

const Ruin = (() => {
  const size = 16;
  const sightRadius = 4;
  const tiles = {
    "#": { name: "Wand", art: "wall" },
    ".": { name: "Boden", walkable: true },
    "~": { name: "Wasser", walkable: true, art: "water" },
    "^": { name: "Glut", walkable: true, art: "embers", damage: 1 },
    i: { name: "Glatteis", walkable: true, art: "ice", slippery: true },
    m: { name: "Mooswand", art: "moss-wall" },
    o: { name: "Säule", art: "pillar" },
  };
  function enemy(kind, fields) {
    const { overrides, ...placement } = fields ?? {};
    const { id, ...definition } = Rules.enemyProfile({ kind, overrides });
    return { type: "enemy", ...definition, profileId: id, boss: definition.rank === "boss", ...placement };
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
        const { kind, overrides } = options[Math.floor(random() * options.length)];
        return enemy(kind, { x, y, guardian, overrides });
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

  const themes = {
    moss: { name: "Moos", battle: ["#222e25", "#3b4b37", "#2c392b"] },
    deep: { name: "Schiefer", battle: ["#182a34", "#33454b", "#25393d"] },
    ember: { name: "Glut", battle: ["#301b22", "#754131", "#4b2b2b"] },
    frost: { name: "Frost", battle: ["#172c40", "#3c6881", "#2c4c64"], wall: "wall-frost", floorDetail: "floor-frost-detail" },
  };
  const slideStops = new Set(["chest", "cache", "door", "exit", "fork"]);
  const floorVariants = 5;
  const objectSprites = {
    chest: "chest", cache: "cache", spring: "spring", door: "door", fork: "door", inscription: "inscription",
  };
  const heroWalk = ["hero", "hero-walk-1", "hero-walk-2"];
  const heroSlide = "hero-slide";
  const heroStrike = "hero-strike";
  const heroThrow = "hero-throw";
  const projectiles = {
    fire: { glow: "#ff883866", edge: "#f66a32", core: "#fff5c2", spark: "#ffb953" },
    ice: { glow: "#70ccff66", edge: "#62bceb", core: "#eafcff", spark: "#a7eaff" },
    bomb: { glow: "#f8733266", edge: "#e96437", core: "#fff0ad", spark: "#ffa747" },
  };
  const sprites = new Map();
  let artLoad;

  function loadArt() {
    const files = {
      sprites: [...heroWalk, heroSlide, heroStrike, heroThrow, ...new Set(Object.values(Rules.enemies).map(monsterSprite))],
      tiles: ["floor-moss-detail", ...Object.values(tiles).flatMap(tile => tile.art ? [tile.art] : []),
        ...Object.entries(themes).flatMap(([theme, { wall, floorDetail }]) => [
          ...Array.from({ length: floorVariants }, (_, i) => `floor-${theme}-${i + 1}`), ...[wall, floorDetail].filter(Boolean),
        ])],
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
    return tiles[level.tiles[y]?.[x]]?.walkable ?? false;
  }

  function movementPath(level, origin, next) {
    const dx = next.x - origin.x;
    const dy = next.y - origin.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return [];
    const path = [];
    let { x, y } = next;
    while (walkable(level, x, y)) {
      path.push({ x, y });
      if (!tiles[level.tiles[y][x]].slippery ||
        level.objects.some(object => object.x === x && object.y === y && slideStops.has(object.type))) break;
      x += dx;
      y += dy;
    }
    return path;
  }

  function monsterSprite({ family, hue, rank = "standard" }) {
    const suffix = rank === "standard" ? "" : `-${rank}`;
    return `monster-${family ?? hue}${suffix}`;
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
    function sprite(name, x, y, scale = 1, mirrored = false) {
      const image = sprites.get(name);
      if (!image) return;
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      if (!mirrored) {
        ctx.drawImage(image, x, y, width, height);
        return;
      }
      ctx.save();
      ctx.translate(x + width, y);
      ctx.scale(-1, 1);
      ctx.drawImage(image, 0, 0, width, height);
      ctx.restore();
    }
    function ellipse(color, x, y, rx, ry) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    function polygon(color, points) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
      ctx.closePath();
      ctx.fill();
    }
    return { ctx, box, sprite, ellipse, polygon };
  }

  function paint(canvas, level, hero, known, lit, cleared, unlocked, view, time) {
    const { ctx, box, sprite } = drawTools(canvas);
    box("#131b18", 0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(-view.x, -view.y);
    const theme = Object.hasOwn(themes, level.theme) ? level.theme : "moss";
    level.tiles.forEach((row, y) => [...row].forEach((tile, x) => {
      const px = x * size;
      const py = y * size;
      const variation = (x * 41 + y * 67 + x * y * 31) % 97;
      if (tile === "#" || tile === "m") {
        const wall = tile === "#" ? themes[theme].wall : null;
        sprite(wall ?? tiles[tile === "#" && variation > 60 ? "m" : tile].art, px, py);
        return;
      }

      sprite(`floor-${theme}-${variation % floorVariants + 1}`, px, py);
      const overlay = tiles[tile]?.art ?? (variation > 78 ? themes[theme].floorDetail ?? "floor-moss-detail" : null);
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
        sprite(monsterSprite(object), x + 1, y + 3);
        if (object.rank !== "standard") box(object.rank === "boss" ? "#ff9472" : "#f1c97e", x + 6, y + 2, 4, 2);
      } else {
        sprite(objectSprites[object.type] ?? (unlocked ? "exit-open" : "exit-locked"), x, y);
        if (object.type === "spring") box("#bdf4d4", x + 6, y + 4 + time % 3, 4, 2);
      }
    }

    if (hero) {
      const x = Math.round(hero.x * size) + 8;
      const y = Math.round(hero.y * size) + 10;
      if (hero.sliding) {
        box("#bfe9eca8", x - hero.dx * 8, y + 3 - hero.dy * 8, 2, 1);
        box("#bfe9ec70", x - hero.dx * 12 - hero.dy * 3, y + 5 - hero.dy * 12, 1, 1);
        box("#e5f5ecb0", x - hero.dx * 5 + hero.dy * 4, y + 5 - hero.dy * 5, 1, 1);
      }
      box("#25322e", x - 6, y + 5, 12, 3);
      const pose = hero.sliding ? heroSlide : heroWalk[hero.stride ?? 0];
      sprite(pose, x - 5, y - 5 - (!hero.sliding && hero.stride ? 1 : 0), 1, hero.facing === -1);
    }

    if (lit) {
      level.tiles.forEach((row, y) => [...row].forEach((_, x) => {
        const tile = key(x, y);
        if (!lit.has(tile)) box(known.has(tile) ? "#1019159e" : "#141918", x * size, y * size, size, size);
      }));
    }
    ctx.restore();
  }

  function fighterPose(side, center, feet, scale, state, motion) {
    const direction = side === "hero" ? 1 : -1;
    const hit = motion?.hits.includes(side);
    const attacking = motion?.actor === side && !motion.projectile;
    const progress = motion?.progress ?? 0;
    const impactAt = motion?.impactAt ?? 0;
    const after = progress < impactAt ? 0 : (progress - impactAt) / (1 - impactAt);
    let advance = 0;
    if (attacking) {
      const windup = .16;
      const reach = 118;
      if (progress < windup) {
        advance = -11 * (progress / windup);
      } else if (progress < impactAt) {
        const swing = (progress - windup) / (impactAt - windup);
        advance = -11 + (reach + 11) * swing ** 2;
      } else {
        advance = reach * (1 - after) ** 2;
        if (motion.blocked && !motion.hits.includes(motion.target)) {
          advance -= 20 * Math.sin(Math.PI * Math.min(1, after * 2.8));
        }
      }
    }
    const recoil = hit ? 16 * Math.sin(Math.PI * Math.min(1, after * 3)) : 0;
    const lift = attacking ? Math.max(0, advance) / 8 : recoil / 3;
    const alpha = state[side] > 0 ? 1 : hit ? Math.max(0, 1 - after * 1.55) : 0;
    return {
      x: Math.round(center + direction * (advance - recoil)),
      feet: Math.round(feet - lift + (alpha < 1 ? after * 18 : 0)),
      scale, alpha, attacking: attacking && progress >= .16 && after < .32,
    };
  }

  function flames({ box, ellipse }, x, feet, flare, tick) {
    ellipse("#f7672c50", x, feet - 7, 22 + 15 * flare, 10 + 7 * flare);
    for (let i = 0; i < 5; i++) {
      const offset = (i - 2) * 7;
      const height = 8 + (i * 3 + tick) % 8 + Math.round(flare * 21);
      box("#ad3e33", x + offset - 2, feet - height + 3, 5, height - 2);
      box("#f67936", x + offset - 1, feet - height, 3, height - 1);
      box("#ffce78", x + offset, feet - height + 4, 2, Math.max(2, height - 8));
    }
  }

  function iceShell({ box, polygon }, x, feet, height) {
    polygon("#75d2e150", [[x - 26, feet], [x - 29, feet - height * .63],
      [x - 11, feet - height * .88], [x + 24, feet - height * .73], [x + 28, feet - 10], [x + 17, feet + 3]]);
    polygon("#87cfe3", [[x - 27, feet], [x - 30, feet - 26], [x - 19, feet - 11], [x - 11, feet + 3]]);
    polygon("#b9ecf6", [[x + 5, feet + 3], [x + 20, feet - 28], [x + 25, feet - 16], [x + 23, feet + 1]]);
    box("#e3fbff", x + 17, feet - 19, 3, 9);
  }

  function healingPulse({ box, ellipse }, { x, feet }, progress) {
    const radius = 16 + progress * 35;
    ellipse("#65d99555", x, feet - 3, radius, 6 + progress * 5);
    ellipse("#a6f07b4d", x, feet - 4, radius * .62, 4 + progress * 3);
    for (let i = 0; i < 5; i++) {
      const px = Math.round(x + (i - 2) * (8 + 5 * progress));
      const py = Math.round(feet - 11 - (i % 3) * 9 - progress * (41 + i * 4));
      const color = i % 2 ? "#9de876" : "#dcffaa";
      box(color, px - 4, py - 1, 9, 3);
      box(color, px - 1, py - 4, 3, 9);
    }
  }

  function armorPulse({ box, polygon }, { x, feet }, progress) {
    const spread = 12 * (1 - Math.min(1, progress * 4));
    const top = Math.round(feet - 60 - 9 * progress);
    polygon("#515b6d", [[x - 24, top + 8], [x, top], [x + 24, top + 8],
      [x + 21, top + 29], [x, top + 45], [x - 21, top + 29]]);
    for (const direction of [-1, 1]) {
      const edge = x + direction * spread;
      polygon(direction < 0 ? "#a3b3c9" : "#73849d", [[edge, top + 4], [edge + direction * 19, top + 10],
        [edge + direction * 16, top + 26], [edge, top + 39]]);
    }
    box("#e7e9ef", x - 1, top + 9, 3, 23);
    box("#f2cc87", x - 6, top + 17, 12, 3);
    box("#f5e4bd", x - 2, top + 14, 4, 9);
  }

  function blockImpact({ ctx, box, polygon }, { x, feet }, facing, progress) {
    if (progress >= .52) return;
    ctx.save();
    ctx.globalAlpha = 1 - progress / .52;
    const rim = x + facing * 27;
    const y = feet - 39;
    polygon("#d18a4d", [[rim, y - 25], [rim + facing * 9, y - 12],
      [rim + facing * 12, y + 6], [rim + facing * 2, y + 23],
      [rim - facing * 3, y + 12], [rim + facing * 3, y - 1]]);
    polygon("#ffe294", [[rim, y - 24], [rim + facing * 5, y - 11],
      [rim + facing * 8, y + 6], [rim + facing * 2, y + 17], [rim + facing * 2, y + 3]]);
    for (let i = 0; i < 5; i++) {
      const px = Math.round(rim + facing * (9 + progress * (42 + (i % 2) * 25)));
      const py = Math.round(y + (i - 2) * (4 + progress * 15));
      box(i % 2 ? "#f5ab5b" : "#fff3c1", px, py, 5, 2);
    }
    ctx.restore();
  }

  function projectileFlight({ box, ellipse, polygon }, motion, fighters) {
    if (!motion?.projectile || motion.progress >= motion.impactAt) return;
    const colors = projectiles[motion.projectile];
    const actor = fighters[motion.actor];
    const target = fighters[motion.target];
    const direction = motion.actor === "hero" ? 1 : -1;
    const launchAt = .17;
    const travel = Math.max(0, (motion.progress - launchAt) / (motion.impactAt - launchAt));
    const startX = actor.x + direction * 34;
    const startY = actor.feet - 43;
    const endX = target.x - direction * 22;
    const endY = target.feet - 39;
    const x = Math.round(startX + (endX - startX) * travel);
    const bomb = motion.projectile === "bomb";
    const y = Math.round(startY + (endY - startY) * travel - Math.sin(Math.PI * travel) * (bomb ? 43 : 11));
    if (bomb) {
      ellipse(colors.glow, x, y - 6, 12, 12);
      ellipse("#301f26", x, y, 9, 8);
      ellipse("#723c3c", x - direction * 2, y - 2, 5, 4);
      box("#a47c51", x + direction * 2, y - 10, 4, 5);
      box(colors.spark, x + direction * 5, y - 13, 4, 4);
      box(colors.core, x + direction * 6, y - 14, 2, 2);
      return;
    }
    const size = Math.round(4 + 8 * Math.min(1, motion.progress / launchAt));
    ellipse(colors.glow, x, y, size + 8, size + 3);
    if (travel > 0) {
      for (let i = 1; i <= 4; i++) {
        const trail = Math.min(travel * 70, i * 7);
        const tx = Math.round(x - direction * (size + trail));
        const ty = y + ((Math.floor(travel * 12) + i * 3) % 7) - 3;
        box(i % 2 ? colors.edge : colors.spark, tx, ty, 6 - i, 4 - Math.floor(i / 2));
      }
    }
    if (motion.projectile === "fire") {
      polygon(colors.edge, [[x - direction * (size + 8), y + 3], [x - direction * size, y - 5],
        [x + direction * 2, y - size], [x + direction * size, y - 2],
        [x + direction * (size - 3), y + size - 2], [x - direction * 3, y + size - 4]]);
      ellipse(colors.core, x + direction * 3, y, size * .5, size * .46);
    } else {
      polygon(colors.edge, [[x - direction * size, y + 2], [x - direction * 5, y - size],
        [x + direction * (size + 3), y - 1], [x + direction * 4, y + size], [x - direction * 5, y + 8]]);
      polygon(colors.core, [[x - direction * 4, y - size + 3],
        [x + direction * size, y - 1], [x - direction * 3, y + 3]]);
    }
  }

  function bombExplosion({ ctx, box, ellipse }, x, y, colors, progress) {
    if (progress >= .77) return;
    ctx.save();
    ctx.globalAlpha = 1 - progress / .77;
    const radius = 11 + 50 * progress;
    ellipse(colors.glow, x, y, radius + 16, radius + 9);
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      const px = x + Math.cos(angle) * radius * .59;
      const py = y + Math.sin(angle) * radius * .5;
      ellipse(progress < .22 ? colors.edge : "#6e555e", px, py, radius * .48, radius * .36);
    }
    if (progress < .23) ellipse(colors.core, x, y, 15 - 29 * progress, 12 - 23 * progress);
    for (let i = 0; i < 9; i++) {
      const angle = (i + .3) * Math.PI * 2 / 9;
      const spread = radius + 8 + (i % 3) * 7;
      const px = Math.round(x + Math.cos(angle) * spread);
      const py = Math.round(y + Math.sin(angle) * spread + 23 * progress ** 2);
      box(i % 2 ? colors.edge : colors.spark, px, py, 5, 3);
    }
    ctx.restore();
  }

  function projectileImpact({ ctx, box, ellipse, polygon }, motion, { x, feet }, after) {
    const direction = motion.actor === "hero" ? 1 : -1;
    const center = x - direction * 22;
    const y = feet - 39;
    const colors = projectiles[motion.projectile];
    if (motion.projectile === "bomb") {
      bombExplosion({ ctx, box, ellipse }, center, y, colors, after);
      return;
    }
    if (after >= .46) return;
    const { glow, edge, core, spark } = colors;
    const radius = 6 + after * 53;
    ctx.save();
    ctx.globalAlpha = 1 - after / .46;
    ellipse(glow, center, y, radius + 12, radius);
    if (after < .16) ellipse(core, center, y, 11 - after * 32, 9 - after * 32);
    for (let i = 0; i < 7; i++) {
      const angle = i * 2 * Math.PI / 7;
      const px = Math.round(center + Math.cos(angle) * radius - (motion.blocked ? direction * after * 24 : 0));
      const py = Math.round(y + Math.sin(angle) * radius);
      if (motion.projectile === "fire") box(i % 2 ? edge : spark, px, py, 5, 4);
      else polygon(i % 2 ? edge : core, [[px, py - 5], [px + 4, py + 1], [px - 3, py + 4]]);
    }
    ctx.restore();
  }

  function battleImpact(tools, motion, fighters) {
    const { ctx, box, polygon } = tools;
    if (!motion || motion.progress < motion.impactAt) return;
    const after = (motion.progress - motion.impactAt) / (1 - motion.impactAt);
    const target = fighters[motion.target];
    const frost = motion.effect === "freeze" || motion.effect === "thaw";
    const fire = motion.effect === "burn";
    if (motion.projectile && target) {
      projectileImpact(tools, motion, target, after);
    } else if (motion.actor && target && after < .5) {
      const direction = motion.actor === "hero" ? 1 : -1;
      const x = target.x + Math.round(direction * (after * 48 - 22));
      const y = target.feet - 39;
      ctx.save();
      ctx.globalAlpha = 1 - after * 2;
      const edge = fire ? "#ff974d" : frost ? "#9deaff" : motion.blocked ? "#97a9b5" : "#ffd291";
      polygon(edge, [[x - 29 * direction, y + 22], [x + 9 * direction, y - 25],
        [x + 19 * direction, y - 25], [x + 14 * direction, y - 8]]);
      polygon("#fff2d6", [[x - 20 * direction, y + 12], [x + 13 * direction, y - 22],
        [x + 12 * direction, y - 14]]);
      ctx.restore();
    }
    if (motion.blocked && target) blockImpact(tools, target, motion.actor === "hero" ? -1 : 1, after);

    if (!motion.projectile && !fire && !frost && after < .4) {
      ctx.save();
      ctx.globalAlpha = 1 - after / .4;
      for (const side of motion.hits) {
        const hit = fighters[side];
        const radius = 8 + after * 75;
        for (let i = 0; i < 6; i++) {
          const angle = i * Math.PI / 3;
          const x = Math.round(hit.x + Math.cos(angle) * radius);
          const y = Math.round(hit.feet - 38 + Math.sin(angle) * radius);
          box(i % 2 ? "#ffc479" : "#ffeacc", x, y, 4, 3);
        }
      }
      ctx.restore();
    }

    const affected = fighters[motion.effectTarget];
    if (!affected || after >= .85) return;
    ctx.save();
    ctx.globalAlpha = 1 - after / .85;
    if (fire) {
      flames(tools, affected.x, affected.feet, 1 - after, Math.floor(after * 21));
      for (let i = 0; i < 6; i++) {
        const x = affected.x + Math.round((i - 2.5) * (8 + 14 * after));
        box(i % 2 ? "#ff974d" : "#ffd98e", x, affected.feet - 14 - i * 4 - Math.round(after * 62), 3, 3);
      }
    } else if (frost) {
      for (let i = 0; i < 7; i++) {
        const x = affected.x + Math.round((i - 3) * (8 + after * 9));
        const y = affected.feet + 2 - Math.round(after * (8 + (i % 3) * 12));
        polygon(i % 2 ? "#c9faff" : "#67c3dd", [[x - 5, y], [x + (i - 3) * 2, y - 11 - (i % 3) * 7], [x + 5, y - 3]]);
      }
    } else if (motion.effect === "heal") {
      healingPulse(tools, affected, after);
    } else if (motion.effect === "armor") {
      armorPulse(tools, affected, after);
    } else if (motion.effect === "extinguish") {
      for (let i = 0; i < 4; i++) box("#c3d4d7", affected.x + i * 9 - 14, affected.feet - i * 7 - Math.round(after * 42), 5, 4);
    }
    ctx.restore();
  }

  function paintBattle(canvas, opponent, theme, state, motion = null) {
    const tools = drawTools(canvas);
    const { ctx, box, sprite, ellipse } = tools;
    const { width, height } = canvas;
    const mood = themes[theme]?.battle ?? themes.moss.battle;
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
    const fighters = {
      hero: fighterPose("hero", 98, 144, 7, state, motion),
      enemy: fighterPose("enemy", 284, 114, opponent.rank === "boss" ? 7 : 6, state, motion),
    };
    ellipse("#18221d", 100, 148, 67, 14);
    ellipse("#18221d", 284, 115, 58, 12);
    ellipse(mood[1], 100, 143, 67, 13);
    ellipse(mood[1], 284, 111, 58, 12);
    for (const [side, fighter] of Object.entries(fighters)) {
      if (!fighter.alpha) continue;
      const { x, feet, scale, attacking, alpha } = fighter;
      const hero = side === "hero";
      const top = feet - (hero ? 11 : 12) * scale;
      const throwing = motion?.actor === side && motion.projectile === "bomb" && motion.progress < .35;
      const heroPose = throwing ? heroThrow : attacking ? heroStrike : "hero";
      ctx.save();
      ctx.globalAlpha = alpha;
      sprite(hero ? heroPose : monsterSprite(opponent), x - (hero ? 5 : 7) * scale, top, scale);
      if (!hero && opponent.rank !== "standard") {
        box(opponent.rank === "boss" ? "#ff9472" : "#f1c97e", x - scale, top, 2 * scale, scale / 2);
      }
      if (state[`${side}Frozen`]) iceShell(tools, x, feet, feet - top);
      if (state[`${side}Burning`]) flames(tools, x, feet, 0, Math.floor((motion?.progress ?? 0) * 19));
      ctx.restore();
    }
    projectileFlight(tools, motion, fighters);
    battleImpact(tools, motion, fighters);
  }

  return { size, sightRadius, tiles, themes, enemy, createRun, pickEnemies, walkable, movementPath, visibleTiles, nearbyEnemies, loadArt, paint, paintBattle };
})();
