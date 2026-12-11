"use strict";

const Rules = (() => {
  const baseStats = { life: 22, damage: 0, initiative: 1 };
  const initialFaces = ["blade", "fire", "spark", "heal", "blade", "fire"];
  const rewards = ["ember", "renew"];
  const abilities = {
    blade: { name: "Klingenhieb", symbol: "†", impact: [4, 6, 8], effect: "Schaden" },
    fire: { name: "Feuerstoß", symbol: "✦", impact: [3, 6, 9], effect: "Schaden" },
    spark: { name: "Funke", symbol: "◆", impact: [5, 5, 6], effect: "Schaden" },
    heal: { name: "Heilung", symbol: "+", impact: [2, 4, 6], effect: "Heilung" },
    ember: { name: "Glutlanze", symbol: "✹", impact: [2, 6, 11], effect: "Schaden" },
    renew: { name: "Lebensquell", symbol: "✚", impact: [3, 5, 8], effect: "Heilung" },
  };
  const cautious = { name: "Vorsichtiger Schlag", damage: 1, block: 3 };
  const attacks = [
    { name: "Hieb", damage: 4 },
    { name: "Wuchthieb", damage: 7 },
    { name: "Ausholen", damage: 0 },
  ];

  function chooseIntent(random) {
    return attacks[Math.floor(random() * attacks.length)];
  }

  function impact(ability, stats) {
    const bonus = ability.effect === "Schaden" ? stats.damage : 0;
    return ability.impact.map(amount => amount + bonus);
  }

  function beginFight({ faces, hero, stats, opponent }, random = Math.random) {
    const opens = stats.initiative > opponent.initiative;
    return {
      faces,
      hero,
      stats,
      opponent,
      enemy: opponent.health,
      turn: 1,
      phase: "ability",
      face: null,
      intent: opens
        ? { name: "Eröffnungszug", damage: 0 }
        : chooseIntent(random),
    };
  }

  function enemyDamage(fight) {
    return fight.intent.damage ? fight.intent.damage + fight.opponent.power : 0;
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

  function resolve(fight, action, roll, random = Math.random) {
    if (fight.phase !== "action") return null;
    const { intent } = fight;
    let name = cautious.name;
    let amount = cautious.damage + fight.stats.damage;
    let effect = "Schaden";
    let block = 0;
    if (action === "cast") {
      if (!validRoll(roll, 20)) return null;
      const ability = abilities[fight.faces[fight.face - 1]];
      const tier = roll >= 16 ? 2 : roll >= 7 ? 1 : 0;
      name = `${ability.name} (W20: ${roll})`;
      effect = ability.effect;
      amount = impact(ability, fight.stats)[tier];
    } else if (action === "fallback") {
      block = cautious.block;
    } else {
      return null;
    }

    const incoming = enemyDamage(fight);
    let player;
    if (effect === "Schaden") {
      const damage = Math.min(fight.enemy, amount);
      fight.enemy -= damage;
      player = `${name} · ${damage} Schaden`;
    } else {
      const restored = Math.min(fight.stats.life - fight.hero, amount);
      fight.hero += restored;
      player = `${name} · ${restored} LP geheilt`;
    }
    const blocked = Math.min(block, incoming);
    if (blocked && fight.enemy) player += ` · ${blocked} Schaden abgewehrt`;

    if (!fight.enemy) {
      fight.phase = "reward";
      return { player, enemy: `${fight.opponent.name} besiegt` };
    }

    const damage = Math.min(fight.hero, incoming - blocked);
    fight.hero -= damage;
    const enemy = incoming === 0
      ? (intent.name === "Eröffnungszug" ? "Du bist zuerst am Zug" : `${fight.opponent.name} holt aus`)
      : damage ? `${intent.name} · Du verlierst ${damage} LP` : `${intent.name} abgewehrt`;
    if (!fight.hero) {
      fight.phase = "lost";
    } else {
      fight.turn++;
      fight.phase = "ability";
      fight.face = null;
      fight.intent = chooseIntent(random);
    }
    return { player, enemy };
  }

  return { baseStats, initialFaces, rewards, abilities, beginFight, enemyDamage, validRoll, reveal, resolve, cautious, impact };
})();
