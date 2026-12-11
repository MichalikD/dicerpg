"use strict";

const Rules = (() => {
  const maxHealth = { hero: 22, enemy: 21 };
  const initialFaces = ["blade", "fire", "guard", "heal", "blade", "fire"];
  const rewards = ["ember", "ward"];
  const abilities = {
    blade: { name: "Klingenhieb", symbol: "†", impact: [4, 6, 8], effect: "Schaden", range: 1 },
    fire: { name: "Feuerstoß", symbol: "✦", impact: [2, 4, 6], effect: "Schaden", range: 4 },
    guard: { name: "Schild", symbol: "◆", impact: [3, 5, 7], effect: "Block" },
    heal: { name: "Heilung", symbol: "+", impact: [2, 4, 6], effect: "Heilung" },
    ember: { name: "Glutlanze", symbol: "✹", impact: [1, 5, 8], effect: "Schaden", range: 5 },
    ward: { name: "Bollwerk", symbol: "⬟", impact: [4, 6, 8], effect: "Block" },
  };
  const jab = { range: 1 };
  const sling = { range: 3 };
  const offsets = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

  const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const same = (a, b) => distance(a, b) === 0;
  const neighbors = cell => offsets.map(offset => ({ x: cell.x + offset.x, y: cell.y + offset.y }));
  const floor = cell => Ruin.walkable(cell.x, cell.y);

  function hasSight(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let step = 1; step <= steps; step++) {
      const current = { x: from.x + Math.round(dx * step / steps), y: from.y + Math.round(dy * step / steps) };
      const previous = { x: from.x + Math.round(dx * (step - 1) / steps), y: from.y + Math.round(dy * (step - 1) / steps) };
      if (!floor(current)) return false;
      if (distance(current, previous) === 2 &&
          !floor({ x: current.x, y: previous.y }) && !floor({ x: previous.x, y: current.y })) return false;
    }
    return true;
  }

  function approach(from, target) {
    const queue = [{ cell: from, path: [] }];
    const visited = new Set([`${from.x},${from.y}`]);
    for (const { cell, path } of queue) {
      if (distance(cell, target) === 1) return path.slice(0, 2);
      for (const next of neighbors(cell)) {
        const key = `${next.x},${next.y}`;
        if (!floor(next) || visited.has(key)) continue;
        visited.add(key);
        queue.push({ cell: next, path: [...path, next] });
      }
    }
    return [];
  }

  function chooseIntent(fight, random) {
    const { heroCell, enemyCell } = fight;
    const gap = distance(heroCell, enemyCell);
    const horizontal = Math.abs(enemyCell.x - heroCell.x) <= Math.abs(enemyCell.y - heroCell.y);
    const line = [-2, -1, 0, 1, 2].map(n => ({
      x: heroCell.x + (horizontal ? n : 0),
      y: heroCell.y + (horizontal ? 0 : n),
    })).filter(floor);
    const path = approach(enemyCell, heroCell);
    const landing = path.at(-1) ?? enemyCell;
    const sweep = { id: "sweep", name: "Rundumschlag", damage: 6, cells: neighbors(enemyCell).filter(floor) };
    const quake = { id: "quake", name: "Steinriss", damage: 5, cells: line };
    const rush = { id: "rush", name: "Ansturm", damage: 4, cells: neighbors(landing).filter(floor), path };
    const shard = { id: "shard", name: "Steinsplitter", damage: 4, cells: [heroCell] };
    const closeAttacks = gap === 1 ? [sweep, quake, shard] : [rush, quake, shard];
    const choices = gap <= 3 ? closeAttacks : gap <= 5 && hasSight(enemyCell, heroCell) ? [rush, rush, shard] : [rush];
    return choices[Math.floor(random() * choices.length)];
  }

  function beginFight(heroCell, faces = initialFaces, rematch = false, random = Math.random) {
    const fight = {
      faces: [...faces],
      hero: maxHealth.hero,
      enemy: maxHealth.enemy,
      heroCell,
      startCell: heroCell,
      enemyCell: { ...Ruin.enemy },
      turn: 1,
      phase: "ability",
      face: null,
      stepped: false,
      block: 0,
      rematch,
    };
    fight.intent = chooseIntent(fight, random);
    return fight;
  }

  function validRoll(value, sides) {
    return Number.isInteger(value) && value >= 1 && value <= sides;
  }

  function reveal(fight, roll) {
    if (fight.phase !== "ability" || !validRoll(roll, 6)) return false;
    fight.face = roll;
    fight.phase = "action";
    return true;
  }

  function canMove(fight, cell) {
    return fight.phase === "action" && !fight.stepped && distance(fight.heroCell, cell) === 1 &&
      floor(cell) && !same(cell, fight.enemyCell);
  }

  function move(fight, cell) {
    if (!canMove(fight, cell)) return false;
    fight.heroCell = cell;
    fight.stepped = true;
    return true;
  }

  function targeting(fight, ability) {
    if (!ability.range) return "";
    if (distance(fight.heroCell, fight.enemyCell) > ability.range) return "Außer Reichweite";
    if (!hasSight(fight.heroCell, fight.enemyCell)) return "Sicht versperrt";
    return "";
  }

  function playerAction(fight, action, roll) {
    if (fight.phase !== "action") return null;
    const ability = abilities[fight.faces[fight.face - 1]];
    let effect;
    let amount;
    let label;
    switch (action) {
      case "cast": {
        if (!validRoll(roll, 20) || targeting(fight, ability)) return null;
        const tier = roll >= 16 ? 2 : roll >= 7 ? 1 : 0;
        effect = ability.effect;
        amount = ability.impact[tier];
        label = `W20 ${roll} · ${ability.name}`;
        break;
      }
      case "jab":
      case "sling": {
        const melee = action === "jab";
        if (targeting(fight, melee ? jab : sling)) return null;
        effect = "Schaden";
        amount = melee ? 3 : 1;
        label = melee ? "Schneller Schlag" : "Kieselwurf";
        break;
      }
      case "brace":
        effect = "Block";
        amount = 2;
        label = "Deckung";
        break;
      default:
        return null;
    }

    fight.phase = "respond";
    if (effect === "Schaden") {
      const damage = Math.min(fight.enemy, amount);
      fight.enemy -= damage;
      if (!fight.enemy) fight.phase = fight.rematch ? "won" : "reward";
      return { label, indicator: `−${damage}`, target: fight.enemyCell, kind: "hit", report: `${label}: ${damage} Schaden.` };
    }
    if (effect === "Heilung") {
      const restored = Math.min(maxHealth.hero - fight.hero, amount);
      fight.hero += restored;
      return { label, indicator: `+${restored}`, target: fight.heroCell, kind: "heal", report: `${label}: ${restored} LP geheilt.` };
    }
    fight.block = amount;
    return { label, indicator: `+${amount}`, target: fight.heroCell, kind: "guard", report: `${label}: blockt bis zu ${amount} Schaden.` };
  }

  function enemyAction(fight) {
    if (fight.phase !== "respond") return null;
    const attack = fight.intent;
    let cells = attack.cells;
    for (const cell of attack.path ?? []) {
      if (same(cell, fight.heroCell)) {
        cells = neighbors(fight.enemyCell).filter(floor);
        break;
      }
      fight.enemyCell = cell;
    }
    const hit = cells.some(cell => same(cell, fight.heroCell));
    const damage = hit ? Math.min(fight.hero, Math.max(0, attack.damage - fight.block)) : 0;
    fight.hero -= damage;
    fight.phase = fight.hero ? "result" : "lost";
    return {
      label: attack.name,
      target: fight.heroCell,
      indicator: damage ? `−${damage}` : hit ? "Geblockt" : "Verfehlt",
      kind: damage ? "hit" : "guard",
      cells,
      report: damage ? `${attack.name}: Der Wächter trifft für ${damage} Schaden.`
        : hit ? `${attack.name}: Du blockst den Treffer.` : `${attack.name}: Du bleibst unverletzt.`,
    };
  }

  function nextTurn(fight, random = Math.random) {
    if (fight.phase !== "result") return;
    fight.turn++;
    fight.phase = "ability";
    fight.stepped = false;
    fight.block = 0;
    fight.face = null;
    fight.intent = chooseIntent(fight, random);
  }

  return { maxHealth, initialFaces, rewards, abilities, jab, sling, distance, beginFight, validRoll, reveal,
    canMove, move, targeting, playerAction, enemyAction, nextTurn };
})();
