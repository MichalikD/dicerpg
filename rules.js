"use strict";

const Rules = (() => {
  const maxHealth = { hero: 18, enemy: 19 };
  const initialFaces = ["blade", "fire", "guard", "heal", "blade", "fire"];
  const rewards = ["ember", "ward"];
  const abilities = {
    blade: { name: "Klingenhieb", symbol: "†", impact: [2, 4, 6], effect: "Schaden" },
    fire: { name: "Feuerstoß", symbol: "✦", impact: [3, 5, 7], effect: "Schaden" },
    guard: { name: "Schild", symbol: "◆", impact: [3, 5, 7], effect: "Block" },
    heal: { name: "Heilung", symbol: "+", impact: [2, 4, 6], effect: "Heilung" },
    ember: { name: "Glutlanze", symbol: "✹", impact: [2, 6, 9], effect: "Schaden" },
    ward: { name: "Bollwerk", symbol: "⬟", impact: [4, 6, 8], effect: "Block" },
  };
  const attacks = [
    { name: "Schwerer Hieb", hint: "Trifft ohne Ausweichen für 6 Schaden.", damage: 6, dodge: 0 },
    { name: "Weite Kehrung", hint: "Trifft für 4 Schaden. Beim Ausweichen bleiben 2.", damage: 4, dodge: 2 },
    { name: "Ausholen", hint: "In dieser Runde greift der Wächter nicht an.", damage: 0, dodge: 0 },
  ];

  function beginFight(faces = initialFaces, rematch = false) {
    return {
      faces: [...faces],
      hero: maxHealth.hero,
      enemy: maxHealth.enemy,
      turn: 1,
      phase: "ability",
      face: null,
      rematch,
    };
  }

  function intent(fight) {
    return attacks[(fight.turn - 1) % attacks.length];
  }

  function reveal(fight, roll) {
    if (fight.phase !== "ability" || !validRoll(roll, 6)) return false;
    fight.face = roll;
    fight.phase = "action";
    return true;
  }

  function validRoll(value, sides) {
    return Number.isInteger(value) && value >= 1 && value <= sides;
  }

  function resolve(fight, action, roll) {
    if (fight.phase !== "action") return [];
    if (action === "cast" && !validRoll(roll, 20)) return [];
    if (!["cast", "dodge", "jab"].includes(action)) return [];

    const report = [];
    let block = 0;
    if (action === "cast") {
      const ability = abilities[fight.faces[fight.face - 1]];
      const tier = roll >= 16 ? 2 : roll >= 7 ? 1 : 0;
      const amount = ability.impact[tier];
      if (ability.effect === "Schaden") {
        const damage = Math.min(fight.enemy, amount);
        fight.enemy -= damage;
        report.push(`W20: ${roll} · ${ability.name} verursacht ${damage} Schaden.`);
      } else if (ability.effect === "Block") {
        block = amount;
        report.push(`W20: ${roll} · ${ability.name} schützt vor bis zu ${amount} Schaden.`);
      } else {
        const restored = Math.min(maxHealth.hero - fight.hero, amount);
        fight.hero += restored;
        report.push(`W20: ${roll} · ${ability.name} stellt ${restored} LP wieder her.`);
      }
    } else if (action === "jab") {
      const damage = Math.min(fight.enemy, 2);
      fight.enemy -= damage;
      report.push(`Schneller Schlag verursacht ${damage} Schaden.`);
    } else {
      report.push("Du weichst aus.");
    }

    if (fight.enemy === 0) {
      fight.phase = fight.rematch ? "won" : "reward";
      report.push("Der Steinwächter fällt in sich zusammen.");
      return report;
    }

    const attack = intent(fight);
    const damage = Math.min(fight.hero, action === "dodge" ? attack.dodge : Math.max(0, attack.damage - block));
    fight.hero -= damage;
    if (damage) report.push(`${attack.name} trifft dich für ${damage} Schaden.`);
    else if (!attack.damage) report.push("Der Wächter holt für seinen nächsten Angriff aus.");
    else report.push("Du erleidest keinen Schaden.");

    if (!fight.hero) {
      fight.phase = "lost";
      return report;
    }
    fight.turn++;
    fight.phase = "ability";
    fight.face = null;
    return report;
  }

  return { maxHealth, initialFaces, rewards, abilities, beginFight, intent, validRoll, reveal, resolve };
})();
