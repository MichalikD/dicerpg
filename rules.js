"use strict";

const Rules = (() => {
  const maxHealth = { hero: 22, enemy: 21 };
  const initialFaces = ["blade", "fire", "guard", "heal", "blade", "fire"];
  const rewards = ["ember", "ward"];
  const abilities = {
    blade: { name: "Klingenhieb", symbol: "†", impact: [4, 6, 8], effect: "Schaden" },
    fire: { name: "Feuerstoß", symbol: "✦", impact: [3, 6, 9], effect: "Schaden" },
    guard: { name: "Schild", symbol: "◆", impact: [3, 5, 7], effect: "Block" },
    heal: { name: "Heilung", symbol: "+", impact: [2, 4, 6], effect: "Heilung" },
    ember: { name: "Glutlanze", symbol: "✹", impact: [2, 6, 11], effect: "Schaden" },
    ward: { name: "Bollwerk", symbol: "⬟", impact: [4, 6, 8], effect: "Block" },
  };
  const attacks = [
    { name: "Hieb", damage: 4, fallback: { name: "Parieren", effect: "Block", amount: 4 } },
    { name: "Wuchthieb", damage: 7, fallback: { name: "Ausweichen", effect: "Block", amount: 6 } },
    { name: "Ausholen", damage: 0, fallback: { name: "Kurzer Schlag", effect: "Schaden", amount: 3 } },
  ];

  function chooseIntent(previous, random) {
    const choices = attacks.filter(attack => attack !== previous);
    return choices[Math.floor(random() * choices.length)];
  }

  function beginFight(faces = initialFaces, rematch = false, random = Math.random) {
    return {
      faces: [...faces],
      hero: maxHealth.hero,
      enemy: maxHealth.enemy,
      turn: 1,
      phase: "ability",
      face: null,
      rematch,
      intent: chooseIntent(null, random),
    };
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
    let { name, amount, effect } = intent.fallback;
    if (action === "cast") {
      if (!validRoll(roll, 20)) return null;
      const ability = abilities[fight.faces[fight.face - 1]];
      const tier = roll >= 16 ? 2 : roll >= 7 ? 1 : 0;
      name = `${ability.name} (W20: ${roll})`;
      effect = ability.effect;
      amount = ability.impact[tier];
    } else if (action !== "fallback") {
      return null;
    }

    let block = 0;
    let player;
    if (effect === "Schaden") {
      const damage = Math.min(fight.enemy, amount);
      fight.enemy -= damage;
      player = `${name} · ${damage} Schaden`;
    } else if (effect === "Heilung") {
      const restored = Math.min(maxHealth.hero - fight.hero, amount);
      fight.hero += restored;
      player = `${name} · ${restored} LP geheilt`;
    } else {
      block = Math.min(amount, intent.damage);
      player = `${name} · ${block} Schaden abgewehrt`;
    }

    if (!fight.enemy) {
      fight.phase = fight.rematch ? "won" : "reward";
      return { player, enemy: "Steinwächter besiegt" };
    }

    const damage = Math.min(fight.hero, intent.damage - block);
    fight.hero -= damage;
    const enemy = intent.damage === 0 ? "Der Wächter holt aus"
      : damage ? `${intent.name} · Du verlierst ${damage} LP` : `${intent.name} abgewehrt`;
    if (!fight.hero) {
      fight.phase = "lost";
    } else {
      fight.turn++;
      fight.phase = "ability";
      fight.face = null;
      fight.intent = chooseIntent(intent, random);
    }
    return { player, enemy };
  }

  return { maxHealth, initialFaces, rewards, abilities, beginFight, validRoll, reveal, resolve };
})();
