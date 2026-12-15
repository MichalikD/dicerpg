"use strict";

const Rules = (() => {
  const baseStats = { life: 22, damage: 0, initiative: 1 };
  const initialFaces = ["blade", "fire", "shield", "heal", "blade", "fire"];
  const dice = { w6: 6, w20: 20 };
  const effects = { armorTurns: 2, maxArmor: 6, burnDamage: 2, stagger: 3, focus: 3 };
  const guard = { cost: 2, block: 3 };
  const abilities = {
    blade: { name: "Klingenhieb", symbol: "⚔", impact: [4, 6, 8], effect: "Schaden",
      trait: "Brechen ab W20 16",
      detail: "Ab W20 16: Brechen schwächt die nächste Gegneraktion um bis zu 3 Schaden." },
    fire: { name: "Feuerstoß", symbol: "🔥", impact: [1, 3, 5], effect: "Schaden",
      trait: "Brand ab W20 7",
      detail: "Ab W20 7 setzt der Feuerstoß den Gegner in Brand. Nach seinem Zug verliert er 2 LP. Ein W20 von 11 bis 20 löscht den Brand danach." },
    frost: { name: "Kältekristall", symbol: "❄", impact: [1, 3, 5], effect: "Schaden",
      trait: "Einfrieren ab W20 16",
      detail: "Ab W20 16 friert der Gegner ein und setzt seine nächste Aktion aus. Ein bestehender Brand kann weiterwirken." },
    feint: { name: "Klingenfinte", symbol: "↗", impact: [1, 2, 4], effect: "Schaden",
      trait: "Nächste Schadensfähigkeit +3 ab 7",
      detail: "Ab W20 7 bereitest du den nächsten Treffer einer Schadensfähigkeit vor. Er verursacht 3 zusätzlichen Schaden. Heilung und Rüstung lassen die Vorbereitung bestehen." },
    shield: { name: "Schild", symbol: "🛡", impact: [2, 4, 6], effect: "Rüstung",
      trait: "Hält 2 Gegneraktionen",
      detail: "Rüstung fängt Schaden ab und hält zwei Gegneraktionen, einschließlich der laufenden. Ein neuer Schild verwendet den höheren Wert aus übriger und neu gewürfelter Rüstung und startet die Dauer neu." },
    iron: { name: "Eisenschild", symbol: "🛡", impact: [2, 4, 6], effect: "Rüstung", armorTurns: 3,
      trait: "Hält 3 Gegneraktionen",
      detail: "Rüstung fängt Schaden ab und hält drei Gegneraktionen, einschließlich der laufenden. Ein neuer Schild verwendet den höheren Rüstungswert und startet seine eigene Dauer." },
    heal: { name: "Heilung", symbol: "✚", impact: [2, 4, 6], effect: "Heilung",
      detail: "Stellt sofort LP bis zum Maximum wieder her." },
    ember: { name: "Glutlanze", symbol: "✹", impact: [2, 6, 11], effect: "Schaden",
      detail: "Verursacht sofort Schaden. Ein hoher W20-Wurf entfaltet die volle Wirkung." },
    renew: { name: "Lebensquell", symbol: "✚", impact: [3, 5, 8], effect: "Heilung",
      detail: "Stellt sofort LP bis zum Maximum wieder her." },
  };
  const items = {
    potion: { name: "Heiltrank", heal: 8, price: 4, summary: "+8 LP" },
    bomb: { name: "Glutbombe", damage: 4, price: 3, summary: "4 Schaden und Brand" },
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
    wait: { name: "Ausholen", damage: 0, prepares: true },
    ward: { name: "Panzerhaltung", damage: 0, wards: true },
    charged: { name: "Schwerer Schlag", damage: 9 },
    ember: { name: "Gluthieb", damage: 4, ignites: true },
  };
  const defaultAttacks = ["light", "heavy", "wait"];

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
      charged: false,
      enemyArmor: 0,
      armor: 0,
      armorTurns: 0,
      enemyBurning: false,
      heroBurning: false,
      focus: 0,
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

  function rollTier(w20) {
    return w20 >= 16 ? 2 : w20 >= 7 ? 1 : 0;
  }

  function rolledAmount(fight) {
    const tier = rollTier(fight.roll.w20);
    const ability = abilityFor(fight);
    return impact(ability, fight.stats)[tier] + (ability.effect === "Schaden" ? fight.focus : 0);
  }

  function preview(fight, guarded = false) {
    const { w6, w20 } = fight.roll;
    const id = fight.faces[w6 - 1];
    const ability = abilities[id];
    const rolled = Math.max(0, rolledAmount(fight) - (guarded ? guard.cost : 0));
    if (ability.effect === "Heilung") return { amount: Math.min(fight.stats.life - fight.hero, rolled) };
    if (ability.effect === "Rüstung") {
      const turns = ability.armorTurns ?? effects.armorTurns;
      return { amount: Math.min(effects.maxArmor, Math.max(fight.armor, rolled)), extra: `${turns} Gegneraktionen` };
    }
    const amount = Math.min(fight.enemy, Math.max(0, rolled - fight.enemyArmor));
    if (amount === fight.enemy) return { amount };
    if (id === "fire" && w20 >= 7) {
      return { amount, extra: "Brand" };
    }
    if (id === "blade" && w20 >= 16) return { amount, extra: "Brechen" };
    if (id === "frost" && w20 >= 16 && fight.intent.name !== "Eröffnungszug") return { amount, extra: "Einfrieren" };
    if (id === "feint" && w20 >= 7) return { amount, extra: `Nächster Treffer +${effects.focus}` };
    return { amount };
  }

  function applyAbility(fight, guarded) {
    const id = fight.faces[fight.roll.w6 - 1];
    const ability = abilityFor(fight);
    const { amount } = preview(fight, guarded);
    switch (ability.effect) {
      case "Heilung":
        fight.hero += amount;
        break;
      case "Rüstung":
        fight.armor = amount;
        fight.armorTurns = ability.armorTurns ?? effects.armorTurns;
        break;
      default:
        const strength = Math.max(0, rolledAmount(fight) - (guarded ? guard.cost : 0));
        fight.enemyArmor = Math.max(0, fight.enemyArmor - strength);
        fight.enemy -= amount;
        fight.focus = 0;
        if (fight.enemy && fight.roll.w20 >= 7) {
          if (id === "fire") fight.enemyBurning = true;
          if (id === "feint") fight.focus = effects.focus;
        }
    }
  }

  function advanceArmor(fight) {
    if (fight.armorTurns > 0) {
      fight.armorTurns--;
      if (!fight.armorTurns || !fight.armor) {
        fight.armorTurns = 0;
        fight.armor = 0;
      }
    }
  }

  function enemyTurn(fight, stagger, w20, guarded) {
    const { intent } = fight;
    const incoming = intent.damage ? Math.max(1, intent.damage + fight.opponent.power + rollTier(w20) - 1) : 0;
    const weakened = Math.min(stagger, incoming);
    const blocked = guarded ? Math.min(guard.block, incoming - weakened) : 0;
    const absorbed = Math.min(fight.armor, incoming - weakened - blocked);
    fight.armor -= absorbed;
    advanceArmor(fight);
    const damage = Math.min(fight.hero, incoming - weakened - blocked - absorbed);
    fight.hero -= damage;
    const ignited = fight.hero && damage && intent.ignites && w20 >= 7;
    if (ignited) fight.heroBurning = true;
    const impact = damage ? `−${damage} LP` : incoming ? "Geblockt" : "";
    const detail = [
      weakened ? `Brechen: −${weakened}` : "",
      blocked ? `Abfangen blockt ${blocked}` : "",
      absorbed ? `Rüstung blockt ${absorbed}` : "",
      ignited ? "Brand" : "",
    ].filter(Boolean).join(" · ");
    return { impact, detail };
  }

  function frame(fight, text, actor, target, impactText, tone, roll = null, detail = "") {
    const { hero, enemy, armor, armorTurns, enemyBurning, heroBurning, focus, charged, enemyArmor } = fight;
    return { hero, enemy, armor, armorTurns, enemyBurning, heroBurning, focus, charged, enemyArmor, text, actor, target, impactText, tone, roll, detail };
  }

  function burnDamage(fight, target, frames) {
    if (!fight.hero || !fight.enemy || !fight[`${target}Burning`]) return false;
    const damage = Math.min(fight[target], effects.burnDamage);
    fight[target] -= damage;
    const name = target === "hero" ? "Du brennst" : `${fight.opponent.name} brennt`;
    frames.push(frame(fight, name, null, target, `−${damage} LP`, "burn"));
    return fight[target] > 0;
  }

  function extinguish(fight, target, w20, frames, animate) {
    fight[`${target}Burning`] = w20 < 11;
    frames.push(frame(fight, animate ? "Löschwurf" : `Löschwurf · W20 ${w20}`, null, target, "", "burn",
      animate ? { w20 } : null, w20 < 11 ? "Brand bleibt" : "Brand erlischt"));
  }

  function resolve(fight, random = Math.random, itemId = null, guarded = false, statusRandom = random) {
    if (fight.phase !== "action" && !(itemId && fight.phase === "ability")) return null;
    if (itemId && (guarded || !canUseItem(itemId, fight.hero, fight.stats.life, true))) return null;

    const { w6, w20 } = fight.roll ?? {};
    const round = fight.turn;
    const ability = itemId ? null : abilityFor(fight);
    const stagger = !itemId && fight.faces[w6 - 1] === "blade" && w20 >= 16 ? effects.stagger : 0;
    const before = frame(fight);
    const frozen = !itemId && fight.faces[w6 - 1] === "frost" && w20 >= 16 &&
      fight.intent.name !== "Eröffnungszug";
    let actionText;
    let abilityDetail;
    if (itemId === "potion") {
      const restored = potionRecovery(fight.hero, fight.stats.life);
      fight.hero += restored;
      actionText = "Du trinkst einen Heiltrank";
    } else if (itemId === "bomb") {
      const damage = Math.min(fight.enemy, Math.max(0, items.bomb.damage - fight.enemyArmor));
      fight.enemyArmor = Math.max(0, fight.enemyArmor - items.bomb.damage);
      fight.enemy -= damage;
      if (fight.enemy) fight.enemyBurning = true;
      actionText = "Du wirfst eine Glutbombe";
    } else {
      actionText = ability.name;
      abilityDetail = preview(fight, guarded).extra;
      applyAbility(fight, guarded);
    }

    const attacked = before.enemy !== fight.enemy;
    const healed = fight.hero - before.hero;
    const shielded = !itemId && ability.effect === "Rüstung";
    const impactText = attacked || itemId === "bomb" || ability?.effect === "Schaden" ? `−${before.enemy - fight.enemy} LP`
      : shielded ? `${fight.armor} Rüstung` : `+${healed} LP`;
    const damageAction = attacked || itemId === "bomb" || ability?.effect === "Schaden";
    const frames = [frame(fight, guarded ? `Abfangen · ${actionText}` : actionText, attacked ? "hero" : null,
      damageAction ? "enemy" : "hero", impactText, damageAction ? "damage" : "support", null, abilityDetail)];

    function enemyResponse() {
      const opening = fight.intent.name === "Eröffnungszug";
      const reactionIndex = fight.hero && fight.enemy && !opening ? frames.length : null;
      if (reactionIndex !== null) {
        if (frozen) {
          advanceArmor(fight);
          frames.push(frame(fight, "Eingefroren · Gegner setzt aus", null, "enemy", "Frost", "frost"));
        } else {
          const { intent } = fight;
          const attackedHero = intent.damage > 0;
          const enemyRoll = attackedHero ? 1 + Math.floor(random() * dice.w20) : null;
          const previousHealth = fight.hero;
          const response = enemyTurn(fight, stagger, enemyRoll, guarded);
          fight.charged = Boolean(intent.prepares);
          if (intent.wards) fight.enemyArmor = 3;
          const move = intent.prepares ? `${fight.opponent.name} holt aus` : `${fight.opponent.name} setzt ${intent.name} ein`;
          const detail = intent.prepares ? "Schwerer Schlag vorbereitet" : intent.wards ? "3 Panzer" : response.detail;
          frames.push(frame(fight, move, attackedHero ? "enemy" : null, "hero", response.impact,
            previousHealth > fight.hero ? "damage" : "support", attackedHero ? { w20: enemyRoll } : null, detail));
        }
        if (burnDamage(fight, "enemy", frames)) {
          extinguish(fight, "enemy", 1 + Math.floor(statusRandom() * dice.w20), frames, true);
        }
      } else if (opening) {
        advanceArmor(fight);
      }

      if (!fight.enemy) {
        fight.phase = "reward";
      } else if (!fight.hero) {
        fight.phase = "lost";
      } else {
        fight.turn++;
        fight.phase = "ability";
        fight.roll = null;
        fight.intent = fight.charged ? attacks.charged : chooseIntent(fight.opponent, random);
      }
      return reactionIndex;
    }

    const playerBurning = burnDamage(fight, "hero", frames);
    if (playerBurning) {
      // The opponent's reaction is resolved only after the player accepts the final W20.
      let resolved = false;
      const acceptExtinguish = w20 => {
        if (resolved || !validRoll(w20, dice.w20)) return null;
        resolved = true;
        extinguish(fight, "hero", w20, frames, false);
        return { reactionIndex: enemyResponse() };
      };
      return { round, before, frames, reactionIndex: null, acceptExtinguish };
    }
    return { round, before, frames, reactionIndex: enemyResponse() };
  }

  return { baseStats, initialFaces, dice, guard, abilities, beginFight, validRoll, commitRoll,
    reroll, abilityFor, rolledAmount, preview, resolve, impact, items, canUseItem, potionRecovery, rollTier };
})();
