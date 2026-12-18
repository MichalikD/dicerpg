"use strict";

const Rules = (() => {
  const baseStats = { life: 22, damage: 0, initiative: 1 };
  const initialFaces = ["blade", "fire", "shield", "heal", "blade", "fire"];
  const dice = { w6: 6, w20: 20 };
  const effects = { armorTurns: 2, maxArmor: 6, burnDamage: 2, stagger: 3, extinguishAt: 11 };
  const guard = { cost: 2, block: 2 };
  const abilities = {
    blade: { name: "Klingenhieb", symbol: "⚔", impact: [4, 6, 8], effect: "Schaden",
      trait: "Brechen ab W20 16",
      detail: "Ab W20 16: Der Gegner ist gebrochen. Sein nächster Schadensangriff ist um bis zu 3 schwächer." },
    fire: { name: "Feuerstoß", symbol: "🔥", impact: [1, 3, 5], effect: "Schaden",
      trait: "Brand ab W20 7",
      detail: "Ab W20 7 setzt der Feuerstoß den Gegner in Brand. Nach seinem Zug würfelt er auf Löschen. Ab W20 11 erlischt der Brand, sonst verliert er 2 LP." },
    frost: { name: "Kältekristall", symbol: "❄", impact: [1, 3, 5], effect: "Schaden",
      trait: "Einfrieren ab W20 16",
      detail: "Ab W20 16 friert der Gegner ein und setzt seine nächste Aktion aus. Ein bestehender Brand kann weiterwirken." },
    cool: { name: "Kühlstoß", symbol: "❄", impact: [1, 3, 5], effect: "Schaden",
      trait: "Löscht deinen Brand ab W20 7",
      detail: "Ab W20 7 löscht der Kühlstoß deinen Brand, bevor ein Löschwurf nötig wird." },
    feint: { name: "Klingenfinte", symbol: "↗", impact: [1, 3, 5], effect: "Schaden",
      trait: "Entfernt Panzer ab W20 7",
      detail: "Ab W20 7 entfernt die Finte den aktuellen Panzer des Gegners, bevor sie Schaden verursacht." },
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
    salt: { name: "Löschsalz", price: 3, summary: "Löscht deinen Brand sofort" },
  };

  function canUseItem(id, health, maxHealth, inCombat, burning = false) {
    return id === "potion" ? health < maxHealth : inCombat && (id === "bomb" || (id === "salt" && burning));
  }

  function potionRecovery(health, maxHealth) {
    return Math.min(maxHealth - health, items.potion.heal);
  }

  const attacks = {
    light: { name: "Hieb", damage: 4 },
    heavy: { name: "Wuchthieb", damage: 6 },
    wait: { name: "Ausholen", damage: 0, prepares: "charged" },
    breakPrep: { name: "Brechhieb vorbereiten", damage: 0, prepares: "breaker" },
    breaker: { name: "Brechhieb", damage: 6, breaks: true },
    ward: { name: "Panzerhaltung", damage: 0, wards: true },
    charged: { name: "Schwerer Schlag", damage: 9 },
    ember: { name: "Gluthieb", damage: 4, ignites: true },
  };
  const defaultAttacks = ["light", "heavy", "wait"];

  function chooseIntent(opponent, random, previous) {
    const moves = opponent.attacks ?? defaultAttacks;
    const choices = previous?.wards && moves.some(key => !attacks[key].wards)
      ? moves.filter(key => !attacks[key].wards) : moves;
    return attacks[choices[Math.floor(random() * choices.length)]];
  }

  function attackDamage(intent, opponent, tier) {
    return Math.max(1, intent.damage + opponent.power + tier - 1);
  }

  const enemyMoves = Object.fromEntries(Object.entries(attacks)
    .filter(([id]) => !["charged", "breaker"].includes(id)).map(([id, action]) => [id, action.name]));

  function enemyActions(opponent, { damage = true, seen } = {}) {
    const choices = opponent.attacks ?? defaultAttacks;
    return [...new Set(choices)].flatMap(id => {
      if (seen && !Object.hasOwn(seen, id)) return [];
      const action = attacks[id];
      const attack = action.prepares ? attacks[action.prepares] : action;
      const parts = [];
      if (action.prepares) parts.push(`Kündigt ${attack.name} für den nächsten Zug an.`);
      if (damage && attack.damage) parts.push(`${attackDamage(attack, opponent, 0)}–${attackDamage(attack, opponent, 2)} Schaden vor Rüstung.`);
      if (attack.ignites && (!seen || seen[id].includes("burn"))) parts.push(damage ? "Setzt beim Treffer ab W20 7 in Brand." : "Kann Brand auslösen.");
      if (attack.breaks && (!seen || seen[id].includes("break"))) parts.push("Kann dich brechen, wenn der Treffer LP kostet.");
      if (action.wards) parts.push(damage ? "Baut 3 Panzer auf." : "Baut Panzer auf.");
      return [{ name: action.name, detail: parts.join(" ") }];
    });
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
      charged: null,
      enemyArmor: 0,
      armor: 0,
      armorTurns: 0,
      enemyBurning: false,
      heroBurning: false,
      heroBroken: false,
      enemyBroken: false,
      intent: chooseIntent(opponent, random),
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
    return impact(ability, fight.stats)[tier];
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
    const strength = damageStrength(fight, rolled);
    const stripArmor = !guarded && id === "feint" && w20 >= 7;
    const armor = stripArmor ? fight.enemyArmor : Math.min(fight.enemyArmor, strength);
    const amount = Math.min(fight.enemy, stripArmor ? strength : strength - armor);
    const extras = [];
    if (fight.heroBroken) extras.push("Gebrochen · bis zu 3 weniger Schaden");
    if (armor) extras.push(`Panzer −${armor}`);
    const effect = guarded ? null : attackEffect(fight, id, w20, amount);
    const descriptions = { extinguish: "Eigener Brand erlischt", burn: "Brand", break: "Brechen", freeze: "Einfrieren" };
    if (effect) extras.push(descriptions[effect]);
    return { amount, armor, effect, extra: extras.join(" · ") };
  }

  function attackEffect(fight, id, w20, damage) {
    if (id === "cool" && w20 >= 7 && fight.heroBurning) return "extinguish";
    if (damage >= fight.enemy) return null;
    if (id === "fire" && w20 >= 7) return "burn";
    if (id === "blade" && w20 >= 16) return "break";
    if (id === "frost" && w20 >= 16) return "freeze";
    return null;
  }

  function damageStrength(fight, strength) {
    return Math.max(0, strength - (fight.heroBroken ? effects.stagger : 0));
  }

  function applyAbility(fight, outcome) {
    const ability = abilityFor(fight);
    const { amount, armor, effect } = outcome;
    if (ability.effect === "Heilung") {
      fight.hero += amount;
    } else if (ability.effect === "Rüstung") {
      fight.armor = amount;
      fight.armorTurns = ability.armorTurns ?? effects.armorTurns;
    } else {
      fight.heroBroken = false;
      fight.enemyArmor -= armor;
      fight.enemy -= amount;
      if (effect === "extinguish") fight.heroBurning = false;
      if (effect === "burn") fight.enemyBurning = true;
      if (effect === "break") fight.enemyBroken = true;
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

  function enemyTurn(fight, w20, guarded) {
    const { intent } = fight;
    const incoming = intent.damage ? attackDamage(intent, fight.opponent, rollTier(w20)) : 0;
    const weakened = fight.enemyBroken ? Math.min(effects.stagger, incoming) : 0;
    if (intent.damage) fight.enemyBroken = false;
    const blocked = guarded ? Math.min(guard.block, incoming - weakened) : 0;
    const absorbed = Math.min(fight.armor, incoming - weakened - blocked);
    fight.armor -= absorbed;
    advanceArmor(fight);
    const damage = Math.min(fight.hero, incoming - weakened - blocked - absorbed);
    fight.hero -= damage;
    const ignited = fight.hero && damage && intent.ignites && w20 >= 7;
    if (ignited) fight.heroBurning = true;
    const broken = fight.hero && damage && intent.breaks;
    if (broken) fight.heroBroken = true;
    const impact = damage ? `−${damage} LP` : incoming ? "Geblockt" : "";
    const detail = [
      weakened ? `Brechen: −${weakened}` : "",
      blocked ? `Abfangen blockt ${blocked}` : "",
      absorbed ? `Rüstung blockt ${absorbed}` : "",
      ignited ? "Brand" : "",
      broken ? "Gebrochen" : "",
    ].filter(Boolean).join(" · ");
    return { impact, detail, effects: [ignited ? "burn" : "", broken ? "break" : ""].filter(Boolean) };
  }

  function frame(fight, text, actor, target, impactText, tone, roll = null, detail = "") {
    const { hero, enemy, armor, armorTurns, enemyBurning, heroBurning, heroBroken, enemyBroken, charged, enemyArmor } = fight;
    return { hero, enemy, armor, armorTurns, enemyBurning, heroBurning, heroBroken, enemyBroken, charged, enemyArmor, text, actor, target, impactText, tone, roll, detail };
  }

  function resolveBurn(fight, target, w20, frames, animate) {
    const burning = w20 < effects.extinguishAt;
    fight[`${target}Burning`] = burning;
    frames.push(frame(fight, animate ? "Löschwurf" : `Löschwurf · W20 ${w20}`, null, target, "", "burn",
      animate ? { w20 } : null, burning ? "Brand bleibt" : "Brand erlischt"));
    if (!burning) return;
    const damage = Math.min(fight[target], effects.burnDamage);
    fight[target] -= damage;
    const name = target === "hero" ? "Du brennst" : `${fight.opponent.name} brennt`;
    frames.push(frame(fight, name, null, target, `−${damage} LP`, "burn"));
  }

  function initiative(fight, heroRoll, enemyRoll) {
    const heroTotal = heroRoll + fight.stats.initiative;
    const enemyTotal = enemyRoll + fight.opponent.initiative;
    return { heroRoll, enemyRoll, heroTotal, enemyTotal, heroFirst: heroTotal >= enemyTotal };
  }

  function advanceIntent(fight, random) {
    fight.intent = fight.charged ? attacks[fight.charged] : chooseIntent(fight.opponent, random, fight.intent);
  }

  function performEnemyAction(fight, random, guarded) {
    const { intent } = fight;
    const attackedHero = intent.damage > 0;
    const enemyRoll = attackedHero ? 1 + Math.floor(random() * dice.w20) : null;
    const previousHealth = fight.hero;
    const response = enemyTurn(fight, enemyRoll, guarded);
    fight.charged = intent.prepares ?? null;
    if (intent.wards) fight.enemyArmor = 3;
    const move = intent.prepares ? `${fight.opponent.name} holt aus` : `${fight.opponent.name} setzt ${intent.name} ein`;
    const detail = intent.prepares ? `${attacks[intent.prepares].name} vorbereitet` : intent.wards ? "3 Panzer" : response.detail;
    const id = Object.keys(attacks).find(key => attacks[key] === intent);
    const observed = id === "charged" ? "wait" : id === "breaker" ? "breakPrep" : id;
    return { ...frame(fight, move, attackedHero ? "enemy" : null, "hero", response.impact,
      previousHealth > fight.hero ? "damage" : "support", attackedHero ? { w20: enemyRoll } : null, detail),
      observation: { move: observed, effects: response.effects } };
  }

  function enemyOpening(fight, random) {
    const before = frame(fight);
    const action = performEnemyAction(fight, random, false);
    if (!fight.hero) fight.phase = "lost";
    else advanceIntent(fight, random);
    return { round: fight.turn, before, frames: [action], reactionIndex: null };
  }

  function resolve(fight, random = Math.random, itemId = null, guarded = false, statusRandom = random) {
    if (fight.phase !== "action" && !(itemId && fight.phase === "ability")) return null;
    if (itemId && (guarded || !canUseItem(itemId, fight.hero, fight.stats.life, true, fight.heroBurning))) return null;

    const round = fight.turn;
    const ability = itemId ? null : abilityFor(fight);
    const before = frame(fight);
    const outcome = itemId ? null : preview(fight, guarded);
    const frozen = outcome?.effect === "freeze";
    let actionText;
    let abilityDetail;
    if (itemId === "potion") {
      const restored = potionRecovery(fight.hero, fight.stats.life);
      fight.hero += restored;
      actionText = "Du trinkst einen Heiltrank";
    } else if (itemId === "salt") {
      fight.heroBurning = false;
      actionText = "Du setzt Löschsalz ein";
      abilityDetail = "Brand erlischt";
    } else if (itemId === "bomb") {
      const strength = damageStrength(fight, items.bomb.damage);
      if (fight.heroBroken) abilityDetail = "Gebrochen · weniger Schaden";
      fight.heroBroken = false;
      const damage = Math.min(fight.enemy, Math.max(0, strength - fight.enemyArmor));
      fight.enemyArmor = Math.max(0, fight.enemyArmor - strength);
      fight.enemy -= damage;
      if (fight.enemy) fight.enemyBurning = true;
      actionText = "Du wirfst eine Glutbombe";
    } else {
      actionText = ability.name;
      abilityDetail = outcome.extra;
      applyAbility(fight, outcome);
    }

    const attacked = before.enemy !== fight.enemy;
    const healed = fight.hero - before.hero;
    const shielded = !itemId && ability.effect === "Rüstung";
    const impactText = attacked || itemId === "bomb" || ability?.effect === "Schaden" ? `−${before.enemy - fight.enemy} LP`
      : shielded ? `${fight.armor} Rüstung` : itemId === "salt" ? "" : `+${healed} LP`;
    const damageAction = attacked || itemId === "bomb" || ability?.effect === "Schaden";
    const frames = [frame(fight, guarded ? `Abfangen · ${actionText}` : actionText, attacked ? "hero" : null,
      damageAction ? "enemy" : "hero", impactText, damageAction ? "damage" : "support", null, abilityDetail)];

    function enemyResponse() {
      const reactionIndex = fight.hero && fight.enemy ? frames.length : null;
      if (reactionIndex !== null) {
        if (frozen) {
          advanceArmor(fight);
          frames.push(frame(fight, "Eingefroren · Gegner setzt aus", null, "enemy", "Frost", "frost"));
        } else {
          frames.push(performEnemyAction(fight, random, guarded));
        }
        if (fight.hero && fight.enemy && fight.enemyBurning) {
          resolveBurn(fight, "enemy", 1 + Math.floor(statusRandom() * dice.w20), frames, true);
        }
      }

      if (!fight.enemy) {
        fight.phase = "reward";
      } else if (!fight.hero) {
        fight.phase = "lost";
      } else {
        fight.turn++;
        fight.phase = "ability";
        fight.roll = null;
        advanceIntent(fight, random);
      }
      return reactionIndex;
    }

    if (fight.hero && fight.enemy && fight.heroBurning) {
      // The opponent's reaction is resolved only after the player accepts the final W20.
      let resolved = false;
      const acceptExtinguish = w20 => {
        if (resolved || !validRoll(w20, dice.w20)) return null;
        resolved = true;
        resolveBurn(fight, "hero", w20, frames, false);
        return { reactionIndex: enemyResponse() };
      };
      return { round, before, frames, reactionIndex: null, acceptExtinguish };
    }
    return { round, before, frames, reactionIndex: enemyResponse() };
  }

  return { baseStats, initialFaces, dice, guard, effects, abilities, beginFight, validRoll, commitRoll,
    reroll, abilityFor, rolledAmount, preview, resolve, impact, enemyActions, enemyMoves, initiative, enemyOpening, items, canUseItem, potionRecovery, rollTier };
})();
