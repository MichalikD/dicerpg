"use strict";

const Rules = (() => {
  const baseStats = { life: 22, damage: 0, initiative: 1 };
  const initialFaces = ["blade", "fire", "shield", "heal", "blade", "fire"];
  const dice = { w6: 6, w20: 20 };
  const effects = { armorTurns: 2, maxArmor: 6, burnTurns: 2, burnDamage: 2, stagger: 3 };
  const abilities = {
    blade: { name: "Klingenhieb", symbol: "†", impact: [4, 6, 8], effect: "Schaden",
      trait: "Brechen ab W20 16",
      detail: "Ab W20 16: Brechen schwächt die nächste Gegneraktion um bis zu 3 Schaden." },
    fire: { name: "Feuerstoß", symbol: "✦", impact: [1, 3, 5], effect: "Schaden",
      trait: "Brand · 2 Schaden × 2",
      detail: "Brand verursacht nach jeder der nächsten zwei Gegneraktionen 2 Schaden. Erneutes Feuer verlängert die Dauer." },
    shield: { name: "Schild", symbol: "◆", impact: [2, 4, 6], effect: "Rüstung",
      trait: "Hält 2 Gegneraktionen",
      detail: "Rüstung fängt Schaden ab und hält zwei Gegneraktionen, einschließlich der laufenden. Ein neuer Schild verwendet den höheren Wert aus übriger und neu gewürfelter Rüstung und startet die Dauer neu." },
    iron: { name: "Eisenschild", symbol: "◆", impact: [2, 4, 6], effect: "Rüstung", armorTurns: 3,
      trait: "Hält 3 Gegneraktionen",
      detail: "Rüstung fängt Schaden ab und hält drei Gegneraktionen, einschließlich der laufenden. Ein neuer Schild verwendet den höheren Rüstungswert und startet seine eigene Dauer." },
    heal: { name: "Heilung", symbol: "+", impact: [2, 4, 6], effect: "Heilung",
      detail: "Stellt sofort LP bis zum Maximum wieder her." },
    ember: { name: "Glutlanze", symbol: "✹", impact: [2, 6, 11], effect: "Schaden",
      detail: "Verursacht sofort Schaden. Ein hoher W20-Wurf entfaltet die volle Wirkung." },
    renew: { name: "Lebensquell", symbol: "✚", impact: [3, 5, 8], effect: "Heilung",
      detail: "Stellt sofort LP bis zum Maximum wieder her." },
  };
  const items = {
    potion: { name: "Heiltrank", heal: 8, price: 4, summary: "+8 LP" },
    bomb: { name: "Glutbombe", damage: 4, price: 3, summary: "4 Schaden und 2 Brandschaden" },
  };

  function canUseItem(id, health, maxHealth, inCombat) {
    return id === "potion" ? health < maxHealth : id === "bomb" && inCombat;
  }

  function potionRecovery(health, maxHealth) {
    return Math.min(maxHealth - health, items.potion.heal);
  }

  const attacks = {
    light: { name: "Hieb", damage: 4 },
    heavy: { name: "Wuchthieb", damage: 7 },
    wait: { name: "Ausholen", damage: 0 },
  };
  const defaultAttacks = Object.keys(attacks);

  function chooseIntent(opponent, random) {
    const choices = opponent.attacks ?? defaultAttacks;
    return attacks[choices[Math.floor(random() * choices.length)]];
  }

  function impact(ability, stats) {
    const bonus = ability.effect === "Schaden" ? stats.damage : 0;
    return ability.impact.map(amount => amount + bonus);
  }

  function beginFight({ faces, hero, stats, opponent }, random = Math.random) {
    return {
      faces,
      hero,
      stats,
      opponent,
      enemy: opponent.health,
      turn: 1,
      phase: "ability",
      roll: null,
      veto: 1,
      armor: 0,
      armorTurns: 0,
      burnTurns: 0,
      intent: stats.initiative > opponent.initiative
        ? { name: "Eröffnungszug", damage: 0 }
        : chooseIntent(opponent, random),
    };
  }

  function validRoll(value, sides) {
    return Number.isInteger(value) && value >= 1 && value <= sides;
  }

  function commitRoll(fight, values) {
    if (fight.phase !== "ability" || !Object.keys(dice).every(key => validRoll(values[key], dice[key]))) return false;
    fight.roll = { w6: values.w6, w20: values.w20 };
    fight.phase = "action";
    return true;
  }

  function reroll(fight, target, values) {
    if (fight.phase !== "action" || !fight.veto) return false;
    const keys = target === "both" ? Object.keys(dice) : [target];
    if (!keys.every(key => Object.hasOwn(dice, key) && validRoll(values[key], dice[key]))) return false;
    for (const key of keys) fight.roll[key] = values[key];
    fight.veto--;
    return true;
  }

  function abilityFor(fight) {
    return abilities[fight.faces[fight.roll.w6 - 1]];
  }

  function rolledAmount(fight) {
    const { w20 } = fight.roll;
    const tier = w20 >= 16 ? 2 : w20 >= 7 ? 1 : 0;
    return impact(abilityFor(fight), fight.stats)[tier];
  }

  function applyAbility(fight) {
    const id = fight.faces[fight.roll.w6 - 1];
    const ability = abilityFor(fight);
    const amount = rolledAmount(fight);
    switch (ability.effect) {
      case "Heilung": {
        const restored = Math.min(fight.stats.life - fight.hero, amount);
        fight.hero += restored;
        return `${restored} LP geheilt`;
      }
      case "Rüstung":
        fight.armor = Math.min(effects.maxArmor, Math.max(fight.armor, amount));
        fight.armorTurns = ability.armorTurns ?? effects.armorTurns;
        return `${fight.armor} Rüstung für ${fight.armorTurns} Gegneraktionen`;
      default: {
        const damage = Math.min(fight.enemy, amount);
        fight.enemy -= damage;
        if (id === "fire" && fight.enemy) {
          fight.burnTurns = effects.burnTurns;
          return `${damage} Schaden · Brand`;
        }
        return `${damage} Schaden`;
      }
    }
  }

  function enemyTurn(fight, stagger) {
    const { intent } = fight;
    const incoming = intent.damage ? intent.damage + fight.opponent.power : 0;
    const weakened = Math.min(stagger, incoming);
    const absorbed = Math.min(fight.armor, incoming - weakened);
    fight.armor -= absorbed;
    if (fight.armorTurns > 0) {
      fight.armorTurns--;
      if (!fight.armorTurns || !fight.armor) {
        fight.armorTurns = 0;
        fight.armor = 0;
      }
    }
    const damage = Math.min(fight.hero, incoming - weakened - absorbed);
    fight.hero -= damage;
    const result = incoming ? `${intent.name} · ${damage} LP verloren`
      : intent.name === "Eröffnungszug" ? "Du bist zuerst am Zug" : `${fight.opponent.name} holt aus`;
    return [
      result,
      weakened ? `Brechen: −${weakened} Schaden` : "",
      absorbed ? `Rüstung blockt ${absorbed}` : "",
    ].filter(Boolean);
  }

  function frame(fight, text, actor, target, impactText, tone) {
    const { hero, enemy, armor, armorTurns, burnTurns } = fight;
    return { hero, enemy, armor, armorTurns, burnTurns, text, actor, target, impactText, tone };
  }

  function resolve(fight, random = Math.random, itemId = null) {
    if (fight.phase !== "action" && !(itemId && fight.phase === "ability")) return null;
    if (itemId && !canUseItem(itemId, fight.hero, fight.stats.life, true)) return null;

    const { w6, w20 } = fight.roll ?? {};
    const round = fight.turn;
    const ability = itemId ? null : abilityFor(fight);
    const stagger = !itemId && fight.faces[w6 - 1] === "blade" && w20 >= 16 ? effects.stagger : 0;
    const before = { hero: fight.hero, enemy: fight.enemy };
    let player;
    let actionText;
    const skipped = itemId && fight.roll ? " · Wurf aufgegeben" : "";
    if (itemId === "potion") {
      const restored = potionRecovery(fight.hero, fight.stats.life);
      fight.hero += restored;
      player = `Heiltrank · ${restored} LP geheilt${skipped}`;
      actionText = "Du trinkst einen Heiltrank";
    } else if (itemId === "bomb") {
      const damage = Math.min(fight.enemy, items.bomb.damage);
      fight.enemy -= damage;
      if (fight.enemy) fight.burnTurns = Math.max(1, fight.burnTurns);
      player = `Glutbombe · ${damage} Schaden${skipped}`;
      actionText = "Du wirfst eine Glutbombe";
    } else {
      actionText = ability.name;
      player = `W6 ${w6} · W20 ${w20} · ${ability.name}: ${applyAbility(fight)}`;
    }

    const attacked = before.enemy !== fight.enemy;
    const healed = fight.hero - before.hero;
    const shielded = !itemId && ability.effect === "Rüstung";
    const impactText = attacked ? `−${before.enemy - fight.enemy} LP`
      : shielded ? `${fight.armor} Rüstung` : `+${healed} LP`;
    const frames = [frame(fight, actionText, attacked ? "hero" : null,
      attacked ? "enemy" : "hero", impactText, attacked ? "damage" : "support")];

    const events = [];
    if (fight.enemy) {
      const previousHealth = fight.hero;
      const previousArmor = fight.armor;
      const attackedHero = fight.intent.damage > 0;
      const response = enemyTurn(fight, stagger);
      const lost = previousHealth - fight.hero;
      events.push(...response);
      frames.push(frame(fight, attackedHero ? fight.intent.name : response[0],
        attackedHero ? "enemy" : null, "hero", lost ? `−${lost} LP`
          : attackedHero ? (previousArmor ? "Geblockt" : "Abgewehrt") : "", lost ? "damage" : "support"));
    }
    if (fight.hero && fight.enemy && fight.burnTurns) {
      fight.burnTurns--;
      const burn = Math.min(fight.enemy, effects.burnDamage);
      fight.enemy -= burn;
      events.push(`Brand: ${burn} Schaden`);
      frames.push(frame(fight, "Brand", null, "enemy", `−${burn} LP`, "burn"));
    }

    if (!fight.enemy) {
      fight.phase = "reward";
      events.push(`${fight.opponent.name} besiegt`);
    } else if (!fight.hero) {
      fight.phase = "lost";
    } else {
      fight.turn++;
      fight.phase = "ability";
      fight.roll = null;
      fight.intent = chooseIntent(fight.opponent, random);
    }
    return { player, enemy: events.join(" · "), face: itemId ? null : w6, round, frames };
  }

  return { baseStats, initialFaces, dice, abilities, beginFight, validRoll, commitRoll,
    reroll, abilityFor, rolledAmount, resolve, impact, items, canUseItem, potionRecovery };
})();
